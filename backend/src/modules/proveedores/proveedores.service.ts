import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common'
import { InjectDataSource } from '@nestjs/typeorm'
import type { DataSource, EntityManager } from 'typeorm'
import { DIAS_AVISO, r2, type TipoCompra } from '../../common/dominio'
import { diasHasta, leerFecha } from '../../common/fechas'
import type { Sesion } from '../../common/sesion'
import { CuentaPorPagar, Proveedor } from '../../database/entities'
import { siguienteFolio } from '../../database/folios'
import type { Autor } from '../inventario/kardex.service'
import type {
  ActualizarCuentaDto,
  ActualizarProveedorDto,
  ContactoProveedorDto,
  CrearProveedorDto,
  FiltroCuentasDto,
  MarcarCuentaDto,
  NuevaCuentaDto,
} from './proveedores.dto'
import { contactoDe, mapCuentaConEstado, mapProveedor, type ContactoProveedor } from './proveedores.mapper'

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
  info?: ContactoProveedorDto
}

const CAMPOS_CONTACTO = ['contacto', 'tel', 'ciudad', 'rfc', 'banco', 'clabe', 'credito'] as const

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
              coalesce(sum(monto) filter (where not pagado), 0) as pendiente,
              coalesce(sum(monto) filter (where not pagado and vence < now()), 0) as vencido,
              count(*)::int as cuentas
         from cuentas_por_pagar
        where empresa_id = $1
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
    const p = repo.create({ empresaId: s.empresaId, nombre, activo: true, ...contactoLimpio(dto) })
    return mapProveedor(await repo.save(p))
  }

  async actualizar(s: Sesion, id: string, dto: ActualizarProveedorDto) {
    const repo = this.db.getRepository(Proveedor)
    const p = await repo.findOneBy({ empresaId: s.empresaId, id })
    if (!p) throw new NotFoundException('No existe ese proveedor')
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

  /** Contactos por nombre, como CONTACTOS_PROVEEDORES del frontend */
  async contactos(m: EntityManager, empresaId: string): Promise<Record<string, ContactoProveedor>> {
    const lista = await m.find(Proveedor, { where: { empresaId }, order: { nombre: 'ASC' } })
    return Object.fromEntries(lista.map((p) => [p.nombre, contactoDe(p)]))
  }

  /**
   * Busca el proveedor por nombre; si no existe lo da de alta.
   * Los datos de contacto que se manden completan o actualizan los del catálogo.
   */
  async resolver(m: EntityManager, empresaId: string, nombre: string, info?: ContactoProveedorDto): Promise<Proveedor> {
    const limpio = nombre.trim()
    if (!limpio) throw new BadRequestException('Indica el proveedor')
    const datos = contactoLimpio(info)
    const existente = await m.findOneBy(Proveedor, { empresaId, nombre: limpio })
    if (!existente) return m.save(m.create(Proveedor, { empresaId, nombre: limpio, activo: true, ...datos }))
    if (Object.keys(datos).length) {
      Object.assign(existente, datos)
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
      relations: { proveedor: true },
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

  async actualizarCuenta(s: Sesion, folio: string, dto: ActualizarCuentaDto) {
    const repo = this.db.getRepository(CuentaPorPagar)
    const c = await this.cargarCuenta(this.db.manager, s.empresaId, folio)
    if (dto.monto !== undefined && c.tipo === 'Prendas') {
      throw new BadRequestException('El monto de una compra de mercancía se cambia cancelando y volviendo a capturar la compra')
    }
    if (dto.concepto !== undefined) c.concepto = dto.concepto.trim()
    if (dto.factura !== undefined) c.factura = dto.factura.trim() || 'S/N'
    if (dto.monto !== undefined) c.monto = r2(dto.monto)
    if (dto.vence !== undefined) c.vence = leerFecha(dto.vence, s.zona)
    if (dto.notas !== undefined) c.notas = dto.notas.trim() || null
    await repo.save(c)
    return this.cuenta(s, folio)
  }

  /** Marca la cuenta como pagada o la regresa a pendiente */
  async marcar(s: Sesion, folio: string, dto: MarcarCuentaDto) {
    await this.db.transaction(async (m) => {
      const c = await this.cargarCuenta(m, s.empresaId, folio)
      this.aplicarPago(c, dto.pagado, dto.fechaPago ? leerFecha(dto.fechaPago, s.zona) : new Date())
      await m.save(c)
    })
    return this.cuenta(s, folio)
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

  aplicarPago(c: CuentaPorPagar, pagado: boolean, fecha: Date) {
    c.pagado = pagado
    c.fechaPago = pagado ? fecha : null
  }

  private async cargarCuenta(m: EntityManager, empresaId: string, folio: string) {
    const c = await m.findOne(CuentaPorPagar, { where: { empresaId, folio }, relations: { proveedor: true } })
    if (!c) throw new NotFoundException(`No existe la cuenta ${folio}`)
    return c
  }
}

/** Solo los campos de contacto con valor, sin espacios de sobra */
function contactoLimpio(info?: ContactoProveedorDto): Partial<Record<(typeof CAMPOS_CONTACTO)[number], string>> {
  const r: Partial<Record<(typeof CAMPOS_CONTACTO)[number], string>> = {}
  for (const k of CAMPOS_CONTACTO) {
    const v = info?.[k]?.trim()
    if (v) r[k] = v
  }
  return r
}
