import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common'
import { InjectDataSource } from '@nestjs/typeorm'
import type { DataSource, EntityManager } from 'typeorm'
import { r2, type MetodoPago } from '../../common/dominio'
import { inicioDeHoy } from '../../common/fechas'
import type { Sesion } from '../../common/sesion'
import { siguienteFolio } from '../../database/folios'
import { categoriaDe, cuadrarCaja, resumirPeriodo, type DatosPeriodo, type ResumenPeriodo } from './caja.calculos'
import type { FiltroCortesDto, NuevoCorteDto } from './caja.dto'
import { bloquearCaja } from './caja.turno'

const n = (v: unknown) => Number(v ?? 0)
type Fila = Record<string, unknown>

/** Columnas del corte que se muestran en la lista (sin la foto del periodo) */
const COLUMNAS = `
  id, folio, turno, desde, hasta, usuario_id, usuario_nombre, fondo_inicial,
  esperado_efectivo, esperado_transferencia, esperado_tarjeta,
  declarado_efectivo, declarado_transferencia, declarado_tarjeta,
  salidas, total_salidas, fondo_siguiente, retiro, diferencia_efectivo,
  notas_inventario, observaciones, creado_en`

function mapCorte(r: Fila) {
  const dif = (a: unknown, b: unknown) => r2(n(a) - n(b))
  return {
    id: r.id as string,
    folio: r.folio as string,
    turno: r.turno as string,
    desde: r.desde as Date,
    hasta: r.hasta as Date,
    usuarioId: (r.usuario_id as string | null) ?? null,
    usuario: r.usuario_nombre as string,
    fondoInicial: n(r.fondo_inicial),
    esperado: { efectivo: n(r.esperado_efectivo), transferencia: n(r.esperado_transferencia), tarjeta: n(r.esperado_tarjeta) },
    declarado: { efectivo: n(r.declarado_efectivo), transferencia: n(r.declarado_transferencia), tarjeta: n(r.declarado_tarjeta) },
    diferencia: {
      efectivo: n(r.diferencia_efectivo),
      transferencia: dif(r.declarado_transferencia, r.esperado_transferencia),
      tarjeta: dif(r.declarado_tarjeta, r.esperado_tarjeta),
    },
    salidas: (r.salidas as { concepto: string; monto: number }[]) ?? [],
    totalSalidas: n(r.total_salidas),
    fondoSiguiente: n(r.fondo_siguiente),
    retiro: n(r.retiro),
    notasInventario: r.notas_inventario as string,
    observaciones: r.observaciones as string,
    creadoEn: r.creado_en as Date,
  }
}

/**
 * Cierre (corte) de caja por turno.
 * Cada corte cubre desde donde terminó el anterior hasta el momento de cerrar,
 * así los dos turnos del día no se enciman ni dejan huecos. El primer corte de
 * la empresa empieza al inicio del día.
 */
@Injectable()
export class CajaService {
  constructor(@InjectDataSource() private readonly db: DataSource) {}

  private async ultimoCorte(m: EntityManager, empresaId: string) {
    const filas: Fila[] = await m.query(
      `select folio, hasta, usuario_nombre, fondo_siguiente from cortes_caja
        where empresa_id = $1 order by hasta desc limit 1`,
      [empresaId],
    )
    if (!filas.length) return null
    const r = filas[0]
    return { folio: r.folio as string, hasta: r.hasta as Date, usuario: r.usuario_nombre as string, fondoSiguiente: n(r.fondo_siguiente) }
  }

  /** Ventas, cobros y movimientos de inventario de la empresa en [desde, hasta) */
  private async datosPeriodo(m: EntityManager, empresaId: string, desde: Date, hasta: Date): Promise<DatosPeriodo> {
    const p = [empresaId, desde, hasta]
    const proveedor = `
      select pp.monto, pp.referencia, pp.creado_en, pp.anulado_en, pp.motivo_anulacion,
             c.folio as cuenta, c.concepto, pv.nombre as proveedor, u.nombre as usuario
        from pagos_proveedor pp
        join cuentas_por_pagar c on c.id = pp.cuenta_id
        join proveedores pv on pv.id = c.proveedor_id`
    const [cobros, ventas, movimientos, compras, entregas, anulaciones, cancelaciones, pagosProveedor, reintegros]: Fila[][] =
      await Promise.all([
        // Un abono anulado dentro del periodo no cuenta (se devolvió en el mismo turno)
        m.query(
          `select a.folio, a.fecha, a.monto, a.metodo, pe.folio as pedido, pe.alumno, es.corto as escuela, u.nombre as usuario
           from abonos a
           join pedidos pe on pe.id = a.pedido_id
           join escuelas es on es.id = pe.escuela_id
           left join usuarios u on u.id = a.usuario_id
          where a.empresa_id = $1 and a.fecha >= $2 and a.fecha < $3
            and (a.anulado_en is null or a.anulado_en >= $3)
          order by a.fecha, a.folio`,
          p,
        ),
        m.query(
          `select pe.folio, pe.alumno, pe.fecha, es.corto as escuela, u.nombre as usuario,
                coalesce(sum(i.cantidad * i.precio_unitario), 0) as total, coalesce(sum(i.cantidad), 0) as piezas
           from pedidos pe
           join escuelas es on es.id = pe.escuela_id
           left join usuarios u on u.id = pe.usuario_id
           left join pedido_items i on i.pedido_id = pe.id
          where pe.empresa_id = $1 and pe.fecha >= $2 and pe.fecha < $3
            and (pe.cancelado_en is null or pe.cancelado_en >= $3)
          group by pe.id, es.corto, u.nombre
          order by pe.fecha`,
          p,
        ),
        m.query(
          `select mv.fecha, mv.tipo, mv.cantidad, mv.existencia, mv.motivo, mv.referencia, mv.talla,
                pr.nombre as prenda, es.corto as escuela, u.nombre as usuario
           from movimientos_inventario mv
           join inventario_items ii on ii.id = mv.item_id
           join prendas pr on pr.id = ii.prenda_id
           join escuelas es on es.id = ii.escuela_id
           left join usuarios u on u.id = mv.usuario_id
          where mv.empresa_id = $1 and mv.fecha >= $2 and mv.fecha < $3
          order by mv.fecha, mv.secuencia`,
          p,
        ),
        // Por fecha de registro (la fecha de la compra la captura el usuario y puede ser de otro día)
        m.query(
          `select c.folio, c.factura, c.total, c.pago, pv.nombre as proveedor, u.nombre as usuario,
                (c.creado_en >= $2 and c.creado_en < $3) as registrada,
                (c.cancelada is not null) as cancelada,
                (select coalesce(sum(r.cantidad), 0) from compra_renglones r where r.compra_id = c.id) as piezas
           from compras c
           join proveedores pv on pv.id = c.proveedor_id
           left join usuarios u on u.id = c.usuario_id
          where c.empresa_id = $1
            and ((c.creado_en >= $2 and c.creado_en < $3) or (c.cancelada >= $2 and c.cancelada < $3))
          order by c.creado_en`,
          p,
        ),
        m.query(
          `select e.folio, e.fecha, pe.folio as pedido, pe.alumno, u.nombre as usuario,
                (select coalesce(sum(ei.cantidad), 0) from entrega_items ei where ei.entrega_id = e.id) as piezas
           from entregas e
           join pedidos pe on pe.id = e.pedido_id
           left join usuarios u on u.id = e.usuario_id
          where e.empresa_id = $1 and e.fecha >= $2 and e.fecha < $3
          order by e.fecha`,
          p,
        ),
        m.query(
          `select a.folio, a.fecha, a.monto, a.metodo, a.anulado_en, a.motivo_anulacion, pe.folio as pedido, pe.alumno,
                u.nombre as usuario, (a.fecha < $2) as devolucion
           from abonos a
           join pedidos pe on pe.id = a.pedido_id
           left join usuarios u on u.id = a.anulado_por
          where a.empresa_id = $1 and a.anulado_en >= $2 and a.anulado_en < $3
          order by a.anulado_en, a.folio`,
          p,
        ),
        m.query(
          `select pe.folio, pe.alumno, pe.cancelado_en, pe.motivo_cancelacion, u.nombre as usuario,
                (select coalesce(sum(i.cantidad * i.precio_unitario), 0) from pedido_items i where i.pedido_id = pe.id) as total
           from pedidos pe
           left join usuarios u on u.id = pe.cancelado_por
          where pe.empresa_id = $1 and pe.cancelado_en >= $2 and pe.cancelado_en < $3
          order by pe.cancelado_en`,
          p,
        ),
        // Por cuándo se registró (la fecha del pago la captura el usuario). Anulado en el mismo turno: no salió.
        m.query(
          `${proveedor}
           left join usuarios u on u.id = pp.usuario_id
          where pp.empresa_id = $1 and pp.de_caja and pp.creado_en >= $2 and pp.creado_en < $3
            and (pp.anulado_en is null or pp.anulado_en >= $3)
          order by pp.creado_en`,
          p,
        ),
        // Salió en un turno ya cerrado y se anuló en este: regresa a la caja
        m.query(
          `${proveedor}
           left join usuarios u on u.id = pp.anulado_por
          where pp.empresa_id = $1 and pp.de_caja and pp.creado_en < $2 and pp.anulado_en >= $2 and pp.anulado_en < $3
          order by pp.anulado_en`,
          p,
        ),
      ])
    const usuario = (r: Fila) => (r.usuario as string | null) ?? null
    const pagoProveedor = (r: Fila) => ({
      cuenta: r.cuenta as string,
      proveedor: r.proveedor as string,
      concepto: r.concepto as string,
      monto: n(r.monto),
      fecha: r.creado_en as Date,
      referencia: (r.referencia as string | null) ?? null,
      usuario: usuario(r),
    })
    return {
      pagosProveedor: pagosProveedor.map(pagoProveedor),
      reintegros: reintegros.map((r) => ({
        ...pagoProveedor(r),
        anuladoEn: r.anulado_en as Date,
        motivo: (r.motivo_anulacion as string | null) ?? '',
      })),
      cobros: cobros.map((r) => ({
        folio: r.folio as string,
        pedido: r.pedido as string,
        alumno: r.alumno as string,
        escuela: r.escuela as string,
        metodo: r.metodo as MetodoPago,
        monto: n(r.monto),
        fecha: r.fecha as Date,
        usuario: usuario(r),
      })),
      ventas: ventas.map((r) => ({
        folio: r.folio as string,
        alumno: r.alumno as string,
        escuela: r.escuela as string,
        total: n(r.total),
        piezas: n(r.piezas),
        fecha: r.fecha as Date,
        usuario: usuario(r),
      })),
      movimientos: movimientos.map((r) => ({
        fecha: r.fecha as Date,
        categoria: categoriaDe(r.tipo as string, r.motivo as string),
        escuela: r.escuela as string,
        prenda: r.prenda as string,
        talla: n(r.talla),
        cantidad: n(r.cantidad),
        existencia: n(r.existencia),
        motivo: r.motivo as string,
        referencia: (r.referencia as string | null) ?? null,
        usuario: usuario(r),
      })),
      compras: compras.map((r) => ({
        folio: r.folio as string,
        proveedor: r.proveedor as string,
        factura: r.factura as string,
        total: n(r.total),
        pago: r.pago as 'contado' | 'credito',
        piezas: n(r.piezas),
        registrada: Boolean(r.registrada),
        cancelada: Boolean(r.cancelada),
        usuario: usuario(r),
      })),
      entregas: entregas.map((r) => ({
        folio: r.folio as string,
        pedido: r.pedido as string,
        alumno: r.alumno as string,
        piezas: n(r.piezas),
        fecha: r.fecha as Date,
        usuario: usuario(r),
      })),
      anulaciones: anulaciones.map((r) => ({
        folio: r.folio as string,
        pedido: r.pedido as string,
        alumno: r.alumno as string,
        metodo: r.metodo as MetodoPago,
        monto: n(r.monto),
        fecha: r.fecha as Date,
        anuladoEn: r.anulado_en as Date,
        motivo: (r.motivo_anulacion as string | null) ?? '',
        usuario: usuario(r),
        devolucion: Boolean(r.devolucion),
      })),
      cancelaciones: cancelaciones.map((r) => ({
        folio: r.folio as string,
        alumno: r.alumno as string,
        total: n(r.total),
        motivo: (r.motivo_cancelacion as string | null) ?? '',
        fecha: r.cancelado_en as Date,
        usuario: usuario(r),
      })),
    }
  }

  /** Inicio del turno abierto: donde terminó el último corte, o el inicio de hoy si nunca se ha cerrado */
  private inicioDelTurno(ultimo: { hasta: Date } | null, ahora: Date, zona: string) {
    return ultimo ? new Date(ultimo.hasta) : inicioDeHoy(ahora, zona)
  }

  /** El turno abierto: lo vendido y cobrado desde el último corte, y con qué fondo empezó */
  async actual(s: Sesion) {
    const ahora = new Date()
    const m = this.db.manager
    const ultimo = await this.ultimoCorte(m, s.empresaId)
    const desde = this.inicioDelTurno(ultimo, ahora, s.zona)
    const resumen = resumirPeriodo(await this.datosPeriodo(m, s.empresaId, desde, ahora))
    return {
      desde,
      hasta: ahora,
      ultimoCorte: ultimo,
      /** Fondo con que empezó el turno (el que dejó el corte anterior) */
      fondoInicial: ultimo?.fondoSiguiente ?? 0,
      /** Solo en el primer corte se captura el fondo a mano */
      fondoEditable: !ultimo,
      resumen,
    }
  }

  /** Cierra el turno: guarda lo contado, lo que debía haber y la foto del periodo */
  async cerrar(s: Sesion, dto: NuevoCorteDto) {
    const salidas = (dto.salidas ?? []).map((x) => ({ concepto: x.concepto.trim(), monto: r2(x.monto) })).filter((x) => x.concepto)
    const efectivo = r2(dto.efectivo)
    const fondoSiguiente = r2(dto.fondoSiguiente)
    if (fondoSiguiente > efectivo) throw new BadRequestException('El fondo que dejas no puede ser mayor al efectivo que contaste')

    const folio = await this.db.transaction(async (m) => {
      // Un solo cierre a la vez por empresa, y nadie cobra ni anula mientras se calcula
      await bloquearCaja(m, s.empresaId, true)
      const ahora = new Date()
      const ultimo = await this.ultimoCorte(m, s.empresaId)
      const desde = this.inicioDelTurno(ultimo, ahora, s.zona)
      if (new Date(dto.desde).getTime() !== desde.getTime()) {
        throw new ConflictException(
          ultimo
            ? `${ultimo.usuario} acaba de cerrar la caja (${ultimo.folio}). Revisa el turno otra vez antes de cerrar.`
            : 'El turno cambió mientras capturabas. Revisa los datos otra vez antes de cerrar.',
        )
      }
      if (ahora <= desde) throw new BadRequestException('Todavía no hay un turno que cerrar')

      const fondoInicial = ultimo ? ultimo.fondoSiguiente : r2(dto.fondoInicial ?? 0)
      const resumen: ResumenPeriodo = resumirPeriodo(await this.datosPeriodo(m, s.empresaId, desde, ahora))
      const c = cuadrarCaja(resumen, {
        fondoInicial,
        efectivo,
        transferencia: r2(dto.transferencia),
        tarjeta: r2(dto.tarjeta),
        salidas,
        fondoSiguiente,
      })

      const folio = await siguienteFolio(m, s.empresaId, 'corte')
      await m.query(
        `insert into cortes_caja (
           empresa_id, folio, turno, desde, hasta, usuario_id, usuario_nombre, fondo_inicial,
           esperado_efectivo, esperado_transferencia, esperado_tarjeta,
           declarado_efectivo, declarado_transferencia, declarado_tarjeta,
           salidas, total_salidas, fondo_siguiente, retiro, diferencia_efectivo,
           notas_inventario, observaciones, resumen)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22)`,
        [
          s.empresaId,
          folio,
          dto.turno?.trim() ?? '',
          desde,
          ahora,
          s.usuarioId,
          s.nombre,
          fondoInicial,
          c.esperadoEfectivo,
          c.esperadoTransferencia,
          c.esperadoTarjeta,
          efectivo,
          r2(dto.transferencia),
          r2(dto.tarjeta),
          JSON.stringify(salidas),
          c.totalSalidas,
          fondoSiguiente,
          c.retiro,
          c.difEfectivo,
          dto.notasInventario?.trim() ?? '',
          dto.observaciones?.trim() ?? '',
          JSON.stringify(resumen),
        ],
      )
      return folio
    })
    return this.obtener(s, folio)
  }

  /** Cortes de la empresa en un rango de días, del más reciente al más antiguo */
  async listar(s: Sesion, f: FiltroCortesDto) {
    const [{ hoy, hace30 }]: { hoy: string; hace30: string }[] = await this.db.query(
      `select to_char((now() at time zone $1)::date, 'YYYY-MM-DD') as hoy,
              to_char((now() at time zone $1)::date - 30, 'YYYY-MM-DD') as hace30`,
      [s.zona],
    )
    const desde = f.desde ?? hace30
    const hasta = f.hasta ?? hoy
    if (desde > hasta) throw new BadRequestException('La fecha inicial no puede ser posterior a la final')
    const filas: Fila[] = await this.db.query(
      `select ${COLUMNAS},
              (resumen -> 'cobros' ->> 'total')::numeric as cobrado,
              (resumen -> 'ventas' ->> 'pedidos')::int as pedidos
         from cortes_caja
        where empresa_id = $1 and (hasta at time zone $2)::date between $3::date and $4::date
        order by hasta desc
        limit 500`,
      [s.empresaId, s.zona, desde, hasta],
    )
    return { rango: { desde, hasta }, cortes: filas.map((r) => ({ ...mapCorte(r), cobrado: n(r.cobrado), pedidos: n(r.pedidos) })) }
  }

  /** Corte con la foto completa de su periodo */
  async obtener(s: Sesion, folio: string) {
    const filas: Fila[] = await this.db.query(`select ${COLUMNAS}, resumen from cortes_caja where empresa_id = $1 and folio = $2`, [
      s.empresaId,
      folio,
    ])
    if (!filas.length) throw new NotFoundException('No existe ese corte de caja')
    return { ...mapCorte(filas[0]), resumen: filas[0].resumen as ResumenPeriodo }
  }
}
