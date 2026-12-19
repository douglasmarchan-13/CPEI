import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common'
import { InjectDataSource } from '@nestjs/typeorm'
import { In, type DataSource, type EntityManager } from 'typeorm'
import { precioDe, r2, type Talla } from '../../common/dominio'
import { anotarAntes, type Sesion } from '../../common/sesion'
import { Abono, Empresa, Entrega, EntregaItem, InventarioItem, Pedido, PedidoItem } from '../../database/entities'
import { siguienteFolio } from '../../database/folios'
import { bloquearCaja, inicioTurnoAbierto } from '../caja/caja.turno'
import { CatalogoService } from '../catalogo/catalogo.service'
import { clienteDelPedido } from '../clientes/clientes.service'
import { KardexService } from '../inventario/kardex.service'
import type {
  AbonoDto,
  EntregaDto,
  FiltroPedidosDto,
  LineaNuevaDto,
  NuevoPedidoDto,
  PlanearPedidoDto,
  RecibirTallerDto,
} from './pedidos.dto'
import { datosRecibo, estadoPago, listasParaEntregar, piezasEnTaller, piezasListas, porRetirar, saldoPedido } from './pedidos.calculos'
import { mapPedido, mapPedidoConResumen } from './pedidos.mapper'
import { enlaceWhatsApp, mensajeRecibo } from './whatsapp'

export interface ResultadoEntrega {
  entregaId: string
  piezas: number
  /** Prendas que no tenían existencia suficiente en el inventario */
  faltantes: string[]
}

export interface LineaPlaneada {
  prenda: string
  talla: Talla
  cantidad: number
  precioUnitario: number
  /** Piezas que no hay en tienda y se mandan hacer */
  enTaller: number
  /** Item del inventario (uso interno) */
  itemId: string
}

const RELACIONES = { escuela: true, items: true, abonos: true, entregas: { items: true } } as const

/** Minúsculas y sin acentos, para buscar */
const normalizar = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')

/** A un pedido cancelado ya no se le cobra, entrega ni surte */
function noCancelado(p: Pedido) {
  if (p.canceladoEn) throw new BadRequestException(`El pedido ${p.folio} está cancelado`)
}

@Injectable()
export class PedidosService {
  constructor(
    @InjectDataSource() private readonly db: DataSource,
    private readonly kardex: KardexService,
    private readonly catalogo: CatalogoService,
  ) {}

  /* =========================================================
     CONSULTAS
     ========================================================= */

  async listar(s: Sesion, f: FiltroPedidosDto) {
    const pedidos = await this.db.manager.find(Pedido, {
      where: { empresaId: s.empresaId, ...(f.escuela ? { escuela: { clave: f.escuela } } : {}) },
      relations: RELACIONES,
      order: { fecha: 'DESC', folio: 'DESC' },
    })
    const q = f.buscar ? normalizar(f.buscar.trim()) : ''
    return pedidos.map(mapPedidoConResumen).filter((p) => {
      if (f.estado === 'con-saldo' && p.resumen.saldo <= 0) return false
      if (f.estado && f.estado !== 'con-saldo' && p.resumen.estado !== f.estado) return false
      if (f.pendientes && porRetirar(p) === 0) return false
      if (q && !normalizar(`${p.id} ${p.alumno} ${p.tutor} ${p.tel}`).includes(q)) return false
      return true
    })
  }

  async obtener(s: Sesion, folio: string) {
    return mapPedidoConResumen(await this.cargar(this.db.manager, s.empresaId, folio))
  }

  /** Calcula precio por talla y cuántas piezas de cada línea quedan "por surtir" (sin guardar nada) */
  async planear(s: Sesion, dto: PlanearPedidoDto) {
    const escuela = await this.catalogo.escuelaPorClave(this.db.manager, s.empresaId, dto.escuela)
    const lineas = await this.planearLineas(this.db.manager, s.empresaId, escuela.id, dto.lineas, false)
    return lineas.map(({ itemId: _, ...l }) => l)
  }

  /* =========================================================
     PEDIDOS NUEVOS
     ========================================================= */

  async crear(s: Sesion, dto: NuevoPedidoDto) {
    const resultado = await this.db.transaction(async (m) => {
      // El anticipo entra a la caja: que no quede a medias entre dos cortes
      if ((dto.anticipo ?? 0) > 0) await bloquearCaja(m, s.empresaId)
      const ahora = new Date()
      const escuela = await this.catalogo.escuelaPorClave(m, s.empresaId, dto.escuela)
      if (!escuela.activa) throw new BadRequestException(`La escuela ${escuela.corto} está dada de baja`)
      const lineas = await this.planearLineas(m, s.empresaId, escuela.id, dto.lineas, true)
      const total = r2(lineas.reduce((t, l) => t + l.cantidad * l.precioUnitario, 0))
      const anticipo = r2(dto.anticipo ?? 0)
      if (anticipo > total) throw new BadRequestException('El anticipo no puede ser mayor al total del pedido')

      const cliente = await clienteDelPedido(m, s.empresaId, { nombre: dto.tutor, parentesco: dto.parentesco, tel: dto.tel })
      const pedido = await m.save(
        m.create(Pedido, {
          clienteId: cliente.id,
          empresaId: s.empresaId,
          folio: await siguienteFolio(m, s.empresaId, 'pedido'),
          alumno: dto.alumno.trim(),
          tutor: dto.tutor.trim(),
          parentesco: dto.parentesco.trim(),
          tel: dto.tel,
          escuelaId: escuela.id,
          grado: dto.grado.trim(),
          fecha: ahora,
          usuarioId: s.usuarioId,
        }),
      )
      await m.insert(
        PedidoItem,
        lineas.map((l, indice) => ({
          pedidoId: pedido.id,
          indice,
          itemId: l.itemId,
          prenda: l.prenda,
          talla: l.talla,
          cantidad: l.cantidad,
          precioUnitario: l.precioUnitario,
          entregadas: 0,
          enTaller: l.enTaller,
        })),
      )

      let folio: string | null = null
      if (anticipo > 0) {
        folio = await siguienteFolio(m, s.empresaId, 'recibo')
        await m.insert(Abono, {
          empresaId: s.empresaId,
          pedidoId: pedido.id,
          folio,
          fecha: ahora,
          monto: anticipo,
          metodo: dto.metodo,
          usuarioId: s.usuarioId,
        })
      }

      const completo = await this.cargar(m, s.empresaId, pedido.folio)
      let entrega: ResultadoEntrega | null = null
      if (saldoPedido(completo) <= 0 && dto.seLleva) {
        entrega = await this.entregar(m, s, completo, completo.items.map(piezasListas), 'Pagado al contado', ahora)
      }
      return { pedidoId: pedido.folio, folio, porSurtir: lineas.reduce((t, l) => t + l.enTaller, 0), entrega }
    })
    return { ...resultado, pedido: await this.obtener(s, resultado.pedidoId) }
  }

  async actualizarTelefono(s: Sesion, folio: string, tel: string) {
    await this.db.transaction(async (m) => {
      const p = await m.findOneBy(Pedido, { empresaId: s.empresaId, folio })
      if (!p) throw new NotFoundException(`No existe el pedido ${folio}`)
      anotarAntes(s, { tel: p.tel })
      // El pedido pasa al cliente con ese WhatsApp (se crea si no existe)
      const cliente = await clienteDelPedido(m, s.empresaId, { nombre: p.tutor, parentesco: p.parentesco, tel }, false)
      await m.update(Pedido, { id: p.id }, { tel, clienteId: cliente.id })
    })
    return this.obtener(s, folio)
  }

  /* =========================================================
     ABONOS
     ========================================================= */

  /**
   * Registra un abono. Si liquida el pedido y el cliente se lleva lo que hay en tienda
   * (seLleva = true), se entrega y se descuenta del inventario en ese momento.
   */
  async registrarAbono(s: Sesion, folioPedido: string, dto: AbonoDto) {
    const resultado = await this.db.transaction(async (m) => {
      await bloquearCaja(m, s.empresaId)
      const ahora = new Date()
      const p = await this.cargar(m, s.empresaId, folioPedido, true)
      noCancelado(p)
      const monto = r2(dto.monto)
      if (monto <= 0) throw new BadRequestException('El abono debe ser mayor a $0')
      if (monto > saldoPedido(p)) throw new BadRequestException('El abono no puede ser mayor al saldo')

      const folio = await siguienteFolio(m, s.empresaId, 'recibo')
      const abono = await m.save(
        m.create(Abono, { empresaId: s.empresaId, pedidoId: p.id, folio, fecha: ahora, monto, metodo: dto.metodo, usuarioId: s.usuarioId }),
      )
      p.abonos.push(abono)

      const liquidado = saldoPedido(p) <= 0
      const entrega =
        liquidado && dto.seLleva && listasParaEntregar(p) > 0
          ? await this.entregar(m, s, p, p.items.map(piezasListas), 'Al liquidar', ahora)
          : null
      return { folio, liquidado, entrega }
    })
    return { ...resultado, pedido: await this.obtener(s, folioPedido) }
  }

  /* =========================================================
     CORRECCIONES: ANULAR ABONO Y CANCELAR PEDIDO
     Nada se borra: queda la fecha, quién lo hizo y el motivo.
     ========================================================= */

  /**
   * Anula un abono capturado por error: se devuelve el dinero y deja de contar para el saldo.
   * Si el abono ya está en un corte de caja cerrado, solo el gerente puede anularlo
   * y el corte del turno actual lo resta como devolución.
   */
  async anularAbono(s: Sesion, folioPedido: string, folioRecibo: string, motivo: string) {
    const resultado = await this.db.transaction(async (m) => {
      await bloquearCaja(m, s.empresaId)
      const p = await this.cargar(m, s.empresaId, folioPedido, true)
      if (p.canceladoEn) throw new BadRequestException('El pedido está cancelado: sus abonos ya se anularon')
      const a = p.abonos.find((x) => x.folio === folioRecibo)
      if (!a) throw new NotFoundException(`El pedido ${folioPedido} no tiene el recibo ${folioRecibo}`)
      if (a.anuladoEn) throw new BadRequestException(`El recibo ${folioRecibo} ya estaba anulado`)

      const inicio = await inicioTurnoAbierto(m, s.empresaId, s.zona)
      const enCorteCerrado = a.fecha < inicio
      if (enCorteCerrado && s.rol !== 'gerente') {
        throw new ForbiddenException(`El recibo ${folioRecibo} ya está en un corte de caja cerrado. Pídele al gerente que lo anule.`)
      }
      await m.update(Abono, { id: a.id }, { anuladoEn: new Date(), anuladoPor: s.usuarioId, motivoAnulacion: motivo })
      return { folio: a.folio, monto: a.monto, metodo: a.metodo, enCorteCerrado }
    })
    return { ...resultado, pedido: await this.obtener(s, folioPedido) }
  }

  /**
   * Cancela el pedido: anula sus abonos vigentes (se devuelve el dinero) y libera lo apartado.
   * Si el cliente ya se llevó prendas, primero hay que deshacer esas entregas.
   * Un vendedor solo cancela pedidos del turno abierto; los anteriores, el gerente.
   */
  async cancelar(s: Sesion, folioPedido: string, motivo: string) {
    const resultado = await this.db.transaction(async (m) => {
      await bloquearCaja(m, s.empresaId)
      const p = await this.cargar(m, s.empresaId, folioPedido, true)
      if (p.canceladoEn) throw new BadRequestException(`El pedido ${folioPedido} ya estaba cancelado`)
      if (p.items.some((i) => i.entregadas > 0)) {
        throw new BadRequestException(
          'El cliente ya se llevó prendas de este pedido. Primero deshaz esas entregas (las prendas regresan al inventario) y luego cancela.',
        )
      }
      const vigentes = p.abonos.filter((a) => !a.anuladoEn)
      const inicio = await inicioTurnoAbierto(m, s.empresaId, s.zona)
      if (s.rol !== 'gerente' && (p.fecha < inicio || vigentes.some((a) => a.fecha < inicio))) {
        throw new ForbiddenException('Este pedido o sus abonos ya están en un corte de caja cerrado. Pídele al gerente que lo cancele.')
      }

      const ahora = new Date()
      if (vigentes.length) {
        await m.update(
          Abono,
          { id: In(vigentes.map((a) => a.id)) },
          { anuladoEn: ahora, anuladoPor: s.usuarioId, motivoAnulacion: `Pedido cancelado: ${motivo}` },
        )
      }
      await m.update(Pedido, { id: p.id }, { canceladoEn: ahora, canceladoPor: s.usuarioId, motivoCancelacion: motivo })
      return {
        /** Lo que hay que devolverle al cliente */
        devolver: r2(vigentes.reduce((t, a) => t + a.monto, 0)),
        abonosAnulados: vigentes.map((a) => a.folio),
        /** Piezas que se habían mandado hacer: si llegan, entran al inventario como mercancía libre */
        enTaller: p.items.reduce((t, i) => t + piezasEnTaller(i), 0),
      }
    })
    return { ...resultado, pedido: await this.obtener(s, folioPedido) }
  }

  /* =========================================================
     ENTREGAS Y TALLER
     ========================================================= */

  /** Entrega piezas listas (cantidad por renglón) y las descuenta del inventario */
  async registrarEntrega(s: Sesion, folioPedido: string, dto: EntregaDto) {
    const entrega = await this.db.transaction(async (m) => {
      const p = await this.cargar(m, s.empresaId, folioPedido, true)
      noCancelado(p)
      if (dto.cantidades.length > p.items.length) throw new BadRequestException('Hay más cantidades que renglones en el pedido')
      const r = await this.entregar(m, s, p, dto.cantidades, dto.nota?.trim() || 'Entrega parcial', new Date())
      if (!r) throw new BadRequestException('No hay piezas listas para entregar con esas cantidades')
      return r
    })
    return { entrega, pedido: await this.obtener(s, folioPedido) }
  }

  /** Revierte una entrega: las piezas regresan al inventario y al pedido */
  async deshacerEntrega(s: Sesion, folioPedido: string, folioEntrega: string) {
    await this.db.transaction(async (m) => {
      const ahora = new Date()
      const p = await this.cargar(m, s.empresaId, folioPedido, true)
      const e = p.entregas.find((x) => x.folio === folioEntrega)
      if (!e) throw new NotFoundException(`El pedido ${folioPedido} no tiene la entrega ${folioEntrega}`)
      for (const x of e.items) {
        const it = p.items.find((i) => i.id === x.pedidoItemId)
        if (!it) continue
        it.entregadas = Math.max(0, it.entregadas - x.cantidad)
        await m.update(PedidoItem, it.id, { entregadas: it.entregadas })
        if (it.itemId && x.descontadas > 0) {
          await this.kardex.mover(m, s, it.itemId, it.talla, 'devolucion', x.descontadas, `Entrega deshecha · ${p.alumno}`, ahora, p.folio)
        }
      }
      await m.delete(Entrega, { id: e.id })
    })
    return this.obtener(s, folioPedido)
  }

  /** Llegaron piezas del taller: entran al inventario y quedan apartadas para el pedido */
  async recibirDelTaller(s: Sesion, folioPedido: string, dto: RecibirTallerDto) {
    const recibidas = await this.db.transaction(async (m) => {
      const p = await this.cargar(m, s.empresaId, folioPedido, true)
      noCancelado(p)
      const it = p.items.find((i) => i.indice === dto.indice)
      if (!it) throw new BadRequestException(`El pedido no tiene el renglón ${dto.indice}`)
      const n = Math.min(dto.cantidad, piezasEnTaller(it))
      if (n <= 0) throw new BadRequestException('Ese renglón no tiene piezas en taller')
      it.enTaller = piezasEnTaller(it) - n
      await m.update(PedidoItem, it.id, { enTaller: it.enTaller })
      if (it.itemId) await this.kardex.mover(m, s, it.itemId, it.talla, 'entrada', n, `Llegó del taller · ${p.alumno}`, new Date(), p.folio)
      return n
    })
    return { recibidas, pedido: await this.obtener(s, folioPedido) }
  }

  /* =========================================================
     RECIBOS
     ========================================================= */

  /** Todos los abonos, del más reciente al más antiguo */
  async recibos(s: Sesion, escuela?: string, limite = 200) {
    const q = this.db
      .getRepository(Abono)
      .createQueryBuilder('a')
      .innerJoinAndSelect('a.pedido', 'p')
      .innerJoinAndSelect('p.escuela', 'e')
      .where('a.empresa_id = :empresa', { empresa: s.empresaId })
      .orderBy('a.fecha', 'DESC')
      .addOrderBy('a.folio', 'DESC')
      .take(Math.min(Math.max(limite, 1), 2000))
    if (escuela) q.andWhere('e.clave = :escuela', { escuela })
    const abonos = await q.getMany()
    return abonos.map((a) => ({
      folio: a.folio,
      fecha: a.fecha,
      monto: a.monto,
      metodo: a.metodo,
      pedido: a.pedido!.folio,
      alumno: a.pedido!.alumno,
      escuela: a.pedido!.escuela.clave,
      anulado: a.anuladoEn ? { fecha: a.anuladoEn, motivo: a.motivoAnulacion ?? '' } : null,
    }))
  }

  /** Ticket de un abono: saldos, mensaje de WhatsApp y enlace wa.me */
  async recibo(s: Sesion, folio: string) {
    const abono = await this.db.getRepository(Abono).findOne({ where: { empresaId: s.empresaId, folio }, relations: { pedido: true } })
    if (!abono) throw new NotFoundException(`No existe el recibo ${folio}`)
    if (abono.anuladoEn) throw new BadRequestException(`El recibo ${folio} está anulado: ${abono.motivoAnulacion ?? ''}`.trim())
    const p = await this.cargar(this.db.manager, s.empresaId, abono.pedido!.folio)
    const empresa = await this.db.getRepository(Empresa).findOneByOrFail({ id: s.empresaId })
    const vista = mapPedido(p)
    const datos = datosRecibo({ ...vista, folio: vista.id, escuelaNombre: p.escuela.nombre }, folio)
    if (!datos) throw new NotFoundException(`No existe el recibo ${folio}`)
    const mensaje = mensajeRecibo(datos, {
      nombre: empresa.nombre,
      direccion: empresa.direccion,
      telefono: empresa.telefono,
      zona: empresa.zonaHoraria,
    })
    return {
      pedido: mapPedidoConResumen(p),
      abono: datos.abono,
      saldoAnterior: datos.saldoAnterior,
      saldoRestante: datos.saldoRestante,
      numero: datos.numero,
      de: datos.de,
      estado: estadoPago(vista),
      mensaje,
      enlaceWhatsApp: enlaceWhatsApp(mensaje, p.tel || undefined),
    }
  }

  /* =========================================================
     INTERNOS
     ========================================================= */

  /**
   * Carga el pedido con renglones, abonos y entregas.
   * Con bloquear = true reserva la fila del pedido hasta que termine la transacción,
   * para que dos personas no abonen o entreguen el mismo pedido a la vez.
   */
  private async cargar(m: EntityManager, empresaId: string, folio: string, bloquear = false): Promise<Pedido> {
    if (bloquear) {
      const fila = await m
        .createQueryBuilder(Pedido, 'p')
        .setLock('pessimistic_write')
        .where('p.empresa_id = :empresaId and p.folio = :folio', { empresaId, folio })
        .getOne()
      if (!fila) throw new NotFoundException(`No existe el pedido ${folio}`)
    }
    const p = await m.findOne(Pedido, { where: { empresaId, folio }, relations: RELACIONES })
    if (!p) throw new NotFoundException(`No existe el pedido ${folio}`)
    p.items.sort((a, b) => a.indice - b.indice)
    p.abonos.sort((a, b) => a.fecha.getTime() - b.fecha.getTime() || a.folio.localeCompare(b.folio))
    p.entregas.sort((a, b) => a.fecha.getTime() - b.fecha.getTime() || a.folio.localeCompare(b.folio))
    return p
  }

  /**
   * Precio por talla y piezas por surtir de cada línea: lo que no alcanza con la
   * existencia libre (sin contar lo ya apartado para otros pedidos).
   * Con bloquear = true reserva las existencias para que otro pedido simultáneo no tome las mismas piezas.
   */
  private async planearLineas(
    m: EntityManager,
    empresaId: string,
    escuelaId: string,
    lineas: readonly LineaNuevaDto[],
    bloquear: boolean,
  ): Promise<LineaPlaneada[]> {
    const usado = new Map<string, number>()
    const resultado: LineaPlaneada[] = []
    for (const l of lineas) {
      const prenda = await this.catalogo.prendaPorClaveONombre(m, empresaId, l.prenda)
      const inv = await m.findOneBy(InventarioItem, { empresaId, escuelaId, prendaId: prenda.id })
      if (!inv || !inv.activo || !prenda.activa) throw new BadRequestException(`${prenda.nombre} no está a la venta en esa escuela`)
      const clave = `${inv.id}|${l.talla}`
      const existencia = await this.kardex.existencia(m, inv.id, l.talla, bloquear)
      const libre = Math.max(0, existencia - (await this.kardex.apartadas(m, inv.id, l.talla)) - (usado.get(clave) ?? 0))
      const enTaller = Math.max(0, l.cantidad - libre)
      usado.set(clave, (usado.get(clave) ?? 0) + l.cantidad - enTaller)
      resultado.push({
        prenda: prenda.nombre,
        talla: l.talla,
        cantidad: l.cantidad,
        precioUnitario: precioDe(inv.precio, prenda.aumentoPorTalla, l.talla),
        enTaller,
        itemId: inv.id,
      })
    }
    return resultado
  }

  /**
   * Entrega piezas (cantidad por renglón) y las descuenta del inventario en ese momento.
   * Solo se pueden entregar piezas listas (no las que siguen en taller).
   */
  private async entregar(
    m: EntityManager,
    s: Sesion,
    p: Pedido,
    cantidades: readonly number[],
    nota: string,
    ahora: Date,
  ): Promise<ResultadoEntrega | null> {
    const faltantes: string[] = []
    const renglones: Omit<EntregaItem, 'id' | 'entregaId' | 'entrega'>[] = []

    for (const it of p.items) {
      const n = Math.min(Math.trunc(cantidades[it.indice] ?? 0), piezasListas(it))
      if (n <= 0) continue
      const descontadas = it.itemId
        ? -(await this.kardex.mover(m, s, it.itemId, it.talla, 'salida', -n, `Entrega a ${p.alumno}`, ahora, p.folio))
        : 0
      if (descontadas < n) faltantes.push(`${it.prenda} T${it.talla}`)
      it.entregadas += n
      await m.update(PedidoItem, it.id, { entregadas: it.entregadas })
      renglones.push({ pedidoItemId: it.id, indice: it.indice, prenda: it.prenda, talla: it.talla, cantidad: n, descontadas })
    }
    if (!renglones.length) return null

    const entrega = await m.save(
      m.create(Entrega, {
        empresaId: s.empresaId,
        pedidoId: p.id,
        folio: await siguienteFolio(m, s.empresaId, 'entrega'),
        fecha: ahora,
        nota,
        usuarioId: s.usuarioId,
      }),
    )
    await m.insert(
      EntregaItem,
      renglones.map((r) => ({ ...r, entregaId: entrega.id })),
    )
    return { entregaId: entrega.folio, piezas: renglones.reduce((t, r) => t + r.cantidad, 0), faltantes }
  }
}
