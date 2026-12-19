import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common'
import { InjectDataSource } from '@nestjs/typeorm'
import type { DataSource, EntityManager } from 'typeorm'
import { DIAS_AVISO, r2, type MetodoPagoProveedor, type TipoCompra } from '../../common/dominio'
import { diasHasta, leerFecha, mxn2 } from '../../common/fechas'
import { anotarAntes, type Sesion } from '../../common/sesion'
import { CuentaPorPagar, PagoProveedor, Proveedor } from '../../database/entities'
import { siguienteFolio } from '../../database/folios'
import { bloquearCaja, inicioTurnoAbierto } from '../caja/caja.turno'
import type { Autor } from '../inventario/kardex.service'
import type {
  ActualizarCuentaDto,
  ActualizarProveedorDto,
  ContactoBasicoDto,
  CrearProveedorDto,
  FiltroCuentasDto,
  MarcarCuentaDto,
  NuevaCuentaDto,
  NuevoPagoDto,
} from './proveedores.dto'
import { abonadoCuenta, mapCuenta, mapCuentaConEstado, mapProveedor } from './proveedores.mapper'

/** Datos para registrar una cuenta (desde la pantalla o desde una compra) */
export interface NuevaCuenta {
  proveedor: string
  tipo: TipoCompra
  concepto: string
  factura: string
  monto: number
  compra: Date
  vence: Date
  notas?: string | null
  info?: ContactoBasicoDto
}

const CAMPOS_CONTACTO = ['contacto', 'tel', 'ciudad', 'rfc', 'banco', 'clabe', 'credito'] as const
/** Lo que se puede capturar de paso al registrar una cuenta o una compra */
const CAMPOS_BASICOS = ['contacto', 'tel', 'ciudad'] as const

@Injectable()
export class ProveedoresService {
  constructor(@InjectDataSource() private readonly db: DataSource) {}

  /* =========================================================
     CATÁLOGO DE PROVEEDORES
     ========================================================= */

  /** Proveedores con lo que se les debe */
  async listar(s: Sesion) {
    const proveedores = await this.db.getRepository(Proveedor).find({ where: { empresaId: s.empresaId }, order: { nombre: 'ASC' } })
    const filas: { proveedor_id: string; pendiente: string; vencido: string; cuentas: number }[] = await this.db.query(
      `select proveedor_id,
              coalesce(sum(saldo) filter (where not pagado), 0) as pendiente,
              coalesce(sum(saldo) filter (where not pagado and vence < now()), 0) as vencido,
              count(*)::int as cuentas
         from (select c.proveedor_id, c.pagado, c.vence,
                      greatest(c.monto - coalesce((select sum(p.monto) from pagos_proveedor p
                                                    where p.cuenta_id = c.id and p.anulado_en is null), 0), 0) as saldo
                 from cuentas_por_pagar c
                where c.empresa_id = $1) x
        group by proveedor_id`,
      [s.empresaId],
    )
    const resumen = new Map(filas.map((f) => [f.proveedor_id, f]))
    return proveedores.map((p) => {
      const r = resumen.get(p.id)
      return { ...mapProveedor(p), pendiente: Number(r?.pendiente ?? 0), vencido: Number(r?.vencido ?? 0), cuentas: r?.cuentas ?? 0 }
    })
  }

  async crear(s: Sesion, dto: CrearProveedorDto) {
    const repo = this.db.getRepository(Proveedor)
    const nombre = dto.nombre.trim()
    if (await repo.existsBy({ empresaId: s.empresaId, nombre })) throw new ConflictException(`Ya existe el proveedor "${nombre}"`)
    const p = repo.create({ empresaId: s.empresaId, nombre, activo: true, ...contactoLimpio(dto, CAMPOS_CONTACTO) })
    return mapProveedor(await repo.save(p))
  }

  async actualizar(s: Sesion, id: string, dto: ActualizarProveedorDto) {
    const repo = this.db.getRepository(Proveedor)
    const p = await repo.findOneBy({ empresaId: s.empresaId, id })
    if (!p) throw new NotFoundException('No existe ese proveedor')
    anotarAntes(s, { ...mapProveedor(p) })
    if (dto.nombre !== undefined) {
      const nombre = dto.nombre.trim()
      if (nombre !== p.nombre && (await repo.existsBy({ empresaId: s.empresaId, nombre }))) {
        throw new ConflictException(`Ya existe el proveedor "${nombre}"`)
      }
      p.nombre = nombre
    }
    for (const k of CAMPOS_CONTACTO) if (dto[k] !== undefined) p[k] = dto[k]!.trim() || null
    if (dto.activo !== undefined) p.activo = dto.activo
    return mapProveedor(await repo.save(p))
  }

  /** Catálogo de proveedores de la empresa (para /datos), activos primero */
  async catalogo(m: EntityManager, empresaId: string) {
    const lista = await m.find(Proveedor, { where: { empresaId }, order: { activo: 'DESC', nombre: 'ASC' } })
    return lista.map(mapProveedor)
  }

  /**
   * Busca el proveedor por nombre; si no existe lo da de alta.
   * Del contacto básico que se mande (contacto, teléfono, ciudad) solo se llena lo que le falte:
   * nunca sobrescribe lo que ya está en el catálogo. Los datos bancarios no se tocan aquí.
   */
  async resolver(m: EntityManager, empresaId: string, nombre: string, info?: ContactoBasicoDto): Promise<Proveedor> {
    const limpio = nombre.trim()
    if (!limpio) throw new BadRequestException('Indica el proveedor')
    const datos = contactoLimpio(info, CAMPOS_BASICOS)
    const existente = await m.findOneBy(Proveedor, { empresaId, nombre: limpio })
    if (!existente) return m.save(m.create(Proveedor, { empresaId, nombre: limpio, activo: true, ...datos }))
    const faltantes = Object.fromEntries(Object.entries(datos).filter(([k]) => !existente[k as (typeof CAMPOS_BASICOS)[number]]))
    if (Object.keys(faltantes).length) {
      Object.assign(existente, faltantes)
      return m.save(existente)
    }
    return existente
  }

  /* =========================================================
     CUENTAS POR PAGAR
     ========================================================= */

  async cuentas(s: Sesion, f: FiltroCuentasDto) {
    const hoy = new Date()
    const lista = await this.db.getRepository(CuentaPorPagar).find({
      where: {
        empresaId: s.empresaId,
        ...(f.tipo ? { tipo: f.tipo } : {}),
        ...(f.proveedor ? { proveedor: { nombre: f.proveedor } } : {}),
      },
      relations: { proveedor: true, pagos: true },
      order: { vence: 'ASC', folio: 'ASC' },
    })
    return lista
      .filter((c) => {
        if (!f.estado) return true
        if (f.estado === 'pagadas') return c.pagado
        if (c.pagado) return false
        const dias = diasHasta(c.vence, hoy, s.zona)
        if (f.estado === 'vencidas') return dias <= 0
        if (f.estado === 'por-vencer') return dias > 0 && dias <= DIAS_AVISO
        return true
      })
      .map((c) => mapCuentaConEstado(c, hoy, s.zona))
  }

  async cuenta(s: Sesion, folio: string) {
    return mapCuentaConEstado(await this.cargarCuenta(this.db.manager, s.empresaId, folio), new Date(), s.zona)
  }

  async crearCuenta(s: Sesion, dto: NuevaCuentaDto) {
    const compra = leerFecha(dto.compra, s.zona)
    const vence = leerFecha(dto.vence, s.zona)
    if (vence < compra) throw new BadRequestException('La fecha límite no puede ser antes de la fecha de compra')
    const folio = await this.db.transaction(async (m) => {
      const c = await this.agregarCuenta(m, s, { ...dto, compra, vence })
      return c.folio
    })
    return this.cuenta(s, folio)
  }

  /**
   * Corrige una cuenta. El monto no puede quedar abajo de lo ya pagado y, si ya
   * tiene pagos, solo el gerente lo cambia. Las cuentas de una compra de mercancía
   * no cambian de monto, proveedor ni tipo (se cancela la compra y se captura otra).
   */
  async actualizarCuenta(s: Sesion, folio: string, dto: ActualizarCuentaDto) {
    await this.db.transaction(async (m) => {
      const c = await this.cargarCuenta(m, s.empresaId, folio, true)
      anotarAntes(s, JSON.parse(JSON.stringify(mapCuenta(c))))
      const deCompra = c.tipo === 'Prendas'
      if (deCompra && (dto.monto !== undefined || dto.proveedor !== undefined || dto.tipo !== undefined)) {
        throw new BadRequestException(
          'El monto, el proveedor y el tipo de una compra de mercancía se corrigen cancelando la compra y volviéndola a capturar',
        )
      }
      const abonado = abonadoCuenta(c)
      if (dto.monto !== undefined && r2(dto.monto) !== c.monto) {
        if (abonado > 0 && s.rol !== 'gerente') {
          throw new ForbiddenException('Esta cuenta ya tiene pagos: solo el gerente puede cambiar el monto')
        }
        if (r2(dto.monto) < abonado) {
          throw new BadRequestException(
            `Ya se pagaron ${mxn2(abonado)}: el monto no puede ser menor. Si un pago estuvo mal, anúlalo primero.`,
          )
        }
        c.monto = r2(dto.monto)
      }
      if (dto.proveedor !== undefined && dto.proveedor.trim() !== c.proveedor.nombre) {
        const p = await m.findOneBy(Proveedor, { empresaId: s.empresaId, nombre: dto.proveedor.trim() })
        if (!p) throw new BadRequestException(`No existe el proveedor "${dto.proveedor.trim()}". Dalo de alta en el directorio.`)
        c.proveedorId = p.id
        c.proveedor = p
      }
      if (dto.tipo !== undefined) c.tipo = dto.tipo
      if (dto.concepto !== undefined) c.concepto = dto.concepto.trim()
      if (dto.factura !== undefined) c.factura = dto.factura.trim() || 'S/N'
      if (dto.compra !== undefined) c.fechaCompra = leerFecha(dto.compra, s.zona)
      if (dto.vence !== undefined) c.vence = leerFecha(dto.vence, s.zona)
      if (c.vence < c.fechaCompra) throw new BadRequestException('La fecha límite no puede ser antes de la fecha de compra')
      if (dto.notas !== undefined) c.notas = dto.notas.trim() || null
      this.recalcular(c)
      await m.save(CuentaPorPagar, { ...c, pagos: undefined })
    })
    return this.cuenta(s, folio)
  }

  /* ---------- Pagos ---------- */

  /**
   * Registra un pago (total o parcial). Sin monto, paga lo que falta.
   * Con deCaja, el efectivo sale de la caja: cuenta en el turno abierto, así que
   * solo se permite con fecha de hoy.
   */
  async registrarPago(s: Sesion, folio: string, dto: NuevoPagoDto) {
    const fecha = dto.fecha ? leerFecha(dto.fecha, s.zona) : new Date()
    const dias = diasHasta(fecha, new Date(), s.zona)
    if (dias > 0) throw new BadRequestException('La fecha del pago no puede ser futura')
    if (dto.deCaja && dto.metodo !== 'Efectivo') throw new BadRequestException('Solo un pago en efectivo puede salir de la caja')
    if (dto.deCaja && dias !== 0) {
      throw new BadRequestException('Un pago con el dinero de la caja se registra el mismo día: la caja de otro día ya se contó')
    }
    await this.db.transaction(async (m) => {
      // Que el pago no quede a medias entre dos cortes
      if (dto.deCaja) await bloquearCaja(m, s.empresaId)
      const c = await this.cargarCuenta(m, s.empresaId, folio, true)
      await this.agregarPago(m, s, c, { monto: dto.monto, metodo: dto.metodo, fecha, referencia: dto.referencia, deCaja: dto.deCaja })
    })
    return this.cuenta(s, folio)
  }

  /**
   * Agrega un pago a la cuenta (ya bloqueada) y actualiza si quedó pagada.
   * Lo usa también Compras para las compras de contado.
   */
  async agregarPago(
    m: EntityManager,
    autor: Autor,
    c: CuentaPorPagar,
    p: { monto?: number; metodo: MetodoPagoProveedor; fecha: Date; referencia?: string | null; deCaja?: boolean },
  ) {
    const saldo = r2(c.monto - abonadoCuenta(c))
    if (saldo <= 0) throw new BadRequestException(`La cuenta ${c.folio} ya está pagada`)
    const monto = r2(p.monto ?? saldo)
    if (monto > saldo) throw new BadRequestException(`Solo faltan ${mxn2(saldo)} por pagar en esta cuenta`)
    const pago = await m.save(
      m.create(PagoProveedor, {
        empresaId: autor.empresaId,
        cuentaId: c.id,
        monto,
        fecha: p.fecha,
        metodo: p.metodo,
        referencia: p.referencia?.trim() || null,
        deCaja: !!p.deCaja,
        usuarioId: autor.usuarioId,
        anuladoEn: null,
        anuladoPor: null,
        motivoAnulacion: null,
      }),
    )
    c.pagos = [...(c.pagos ?? []), pago]
    this.recalcular(c)
    await m.update(CuentaPorPagar, c.id, { pagado: c.pagado, fechaPago: c.fechaPago })
    return pago
  }

  /**
   * Anula un pago equivocado (no se borra). El gerente, cualquiera; el vendedor,
   * solo los que registró él mismo hoy y, si salieron de la caja, en el turno abierto.
   * Si el pago salió de la caja en un turno ya cerrado, el dinero regresa a la caja
   * del turno actual (reintegro).
   */
  async anularPago(s: Sesion, folio: string, pagoId: string, motivo: string) {
    await this.db.transaction(async (m) => {
      await bloquearCaja(m, s.empresaId)
      const c = await this.cargarCuenta(m, s.empresaId, folio, true)
      const p = c.pagos?.find((x) => x.id === pagoId)
      if (!p) throw new NotFoundException('Ese pago no es de esta cuenta')
      if (p.anuladoEn) throw new BadRequestException('Ese pago ya estaba anulado')
      await this.puedeAnular(m, s, p)
      await this.anular(m, s, c, [p], motivo)
    })
    return this.cuenta(s, folio)
  }

  private async puedeAnular(m: EntityManager, s: Sesion, p: PagoProveedor) {
    if (s.rol === 'gerente') return
    if (p.usuarioId !== s.usuarioId || diasHasta(p.creadoEn, new Date(), s.zona) !== 0) {
      throw new ForbiddenException('Solo puedes anular los pagos que registraste hoy. Pídele al gerente que lo anule.')
    }
    if (p.deCaja && p.creadoEn < (await inicioTurnoAbierto(m, s.empresaId, s.zona))) {
      throw new ForbiddenException('Ese pago salió de la caja en un turno que ya se cerró. Pídele al gerente que lo anule.')
    }
  }

  private async anular(m: EntityManager, s: Sesion, c: CuentaPorPagar, pagos: PagoProveedor[], motivo: string) {
    const ahora = new Date()
    for (const p of pagos) {
      Object.assign(p, { anuladoEn: ahora, anuladoPor: s.usuarioId, motivoAnulacion: motivo.trim() })
      await m.update(PagoProveedor, p.id, { anuladoEn: ahora, anuladoPor: s.usuarioId, motivoAnulacion: motivo.trim() })
    }
    this.recalcular(c)
    await m.update(CuentaPorPagar, c.id, { pagado: c.pagado, fechaPago: c.fechaPago })
  }

  /**
   * Forma anterior: pagado = true paga lo que falta (por transferencia);
   * pagado = false anula todos sus pagos vigentes.
   */
  async marcar(s: Sesion, folio: string, dto: MarcarCuentaDto) {
    if (dto.pagado) return this.registrarPago(s, folio, { metodo: 'Transferencia', fecha: dto.fechaPago })
    await this.db.transaction(async (m) => {
      await bloquearCaja(m, s.empresaId)
      const c = await this.cargarCuenta(m, s.empresaId, folio, true)
      const vigentes = (c.pagos ?? []).filter((p) => !p.anuladoEn)
      if (!vigentes.length) throw new BadRequestException(`La cuenta ${c.folio} no tiene pagos`)
      for (const p of vigentes) await this.puedeAnular(m, s, p)
      await this.anular(m, s, c, vigentes, 'Se regresó a pendiente')
    })
    return this.cuenta(s, folio)
  }

  /** pagado y fecha de pago según los pagos vigentes */
  private recalcular(c: CuentaPorPagar) {
    const vigentes = (c.pagos ?? []).filter((p) => !p.anuladoEn)
    c.pagado = vigentes.length > 0 && abonadoCuenta(c) >= c.monto
    c.fechaPago = c.pagado ? new Date(Math.max(...vigentes.map((p) => p.fecha.getTime()))) : null
  }

  /** Crea una cuenta por pagar dentro de la transacción en curso (lo usa también Compras) */
  async agregarCuenta(m: EntityManager, autor: Autor, n: NuevaCuenta): Promise<CuentaPorPagar> {
    const proveedor = await this.resolver(m, autor.empresaId, n.proveedor, n.info)
    const notas = n.notas?.trim()
    return m.save(
      m.create(CuentaPorPagar, {
        empresaId: autor.empresaId,
        folio: await siguienteFolio(m, autor.empresaId, 'cuenta'),
        proveedorId: proveedor.id,
        proveedor,
        tipo: n.tipo,
        concepto: n.concepto.trim(),
        factura: n.factura.trim() || 'S/N',
        monto: r2(n.monto),
        fechaCompra: n.compra,
        vence: n.vence,
        pagado: false,
        fechaPago: null,
        notas: notas || null,
        usuarioId: autor.usuarioId,
      }),
    )
  }

  /** Con bloquear = true, nadie más registra pagos a esta cuenta hasta terminar la transacción */
  private async cargarCuenta(m: EntityManager, empresaId: string, folio: string, bloquear = false) {
    if (bloquear) await m.query('select 1 from cuentas_por_pagar where empresa_id = $1 and folio = $2 for update', [empresaId, folio])
    const c = await m.findOne(CuentaPorPagar, { where: { empresaId, folio }, relations: { proveedor: true, pagos: true } })
    if (!c) throw new NotFoundException(`No existe la cuenta ${folio}`)
    return c
  }
}

/** Solo los campos con valor, sin espacios de sobra */
function contactoLimpio<K extends (typeof CAMPOS_CONTACTO)[number]>(
  info: Partial<Record<K, string>> | undefined,
  campos: readonly K[],
): Partial<Record<K, string>> {
  const r: Partial<Record<K, string>> = {}
  for (const k of campos) {
    const v = info?.[k]?.trim()
    if (v) r[k] = v
  }
  return r
}
