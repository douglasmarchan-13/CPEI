/**
 * Corte de caja por turno. Las reglas de cuadre son las mismas de
 * backend/src/modules/caja/caja.calculos.ts (el backend vuelve a calcular al cerrar).
 */
import { fCorta, fHora, r2 } from '../utils/formato'
import type { MetodoPago } from './tipos'

export type CategoriaMovimiento = 'compra' | 'taller' | 'otra-entrada' | 'ajuste' | 'entrega' | 'devolucion'

export interface ResumenTurno {
  cobros: {
    cantidad: number
    total: number
    efectivo: number
    transferencia: number
    tarjeta: number
    lista: {
      folio: string
      pedido: string
      alumno: string
      escuela: string
      metodo: MetodoPago
      monto: number
      fecha: string
      usuario: string | null
    }[]
  }
  ventas: {
    pedidos: number
    importe: number
    piezas: number
    lista: { folio: string; alumno: string; escuela: string; total: number; piezas: number; fecha: string; usuario: string | null }[]
  }
  porVendedor: { nombre: string; efectivo: number; transferencia: number; tarjeta: number; pedidos: number; ventas: number }[]
  inventario: {
    compra: number
    taller: number
    otraEntrada: number
    entrega: number
    devolucion: number
    ajusteMas: number
    ajusteMenos: number
    lista: {
      fecha: string
      categoria: CategoriaMovimiento
      escuela: string
      prenda: string
      talla: number
      cantidad: number
      existencia: number
      motivo: string
      referencia: string | null
      usuario: string | null
    }[]
  }
  compras: {
    folio: string
    proveedor: string
    factura: string
    total: number
    pago: 'contado' | 'credito'
    piezas: number
    registrada: boolean
    cancelada: boolean
    usuario: string | null
  }[]
  entregas: { folio: string; pedido: string; alumno: string; piezas: number; fecha: string; usuario: string | null }[]
  /** Dinero devuelto en el turno por abonos de turnos ya cerrados que se anularon (los cortes viejos no lo traen) */
  devoluciones?: PorMetodo & { cantidad: number; total: number }
  /** Abonos anulados en el turno */
  anulaciones?: {
    folio: string
    pedido: string
    alumno: string
    metodo: MetodoPago
    monto: number
    fecha: string
    anuladoEn: string
    motivo: string
    usuario: string | null
    /** Se cobró en un turno ya cerrado: sale de la caja de este turno */
    devolucion: boolean
  }[]
  /** Pedidos cancelados en el turno */
  cancelaciones?: { folio: string; alumno: string; total: number; motivo: string; fecha: string; usuario: string | null }[]
  /** Pagos a proveedores con el efectivo de la caja (los cortes viejos no lo traen) */
  pagosProveedor?: { cantidad: number; total: number; lista: PagoProveedorCaja[] }
  /** Pagos de turnos cerrados que se anularon en este: el efectivo regresa a la caja */
  reintegros?: { cantidad: number; total: number; lista: (PagoProveedorCaja & { anuladoEn: string; motivo: string })[] }
}

export interface PagoProveedorCaja {
  cuenta: string
  proveedor: string
  concepto: string
  monto: number
  /** Cuándo se registró */
  fecha: string
  referencia: string | null
  usuario: string | null
}

/** GET /caja/actual */
export interface TurnoAbierto {
  desde: string
  hasta: string
  ultimoCorte: { folio: string; hasta: string; usuario: string; fondoSiguiente: number } | null
  fondoInicial: number
  fondoEditable: boolean
  resumen: ResumenTurno
}

export interface PorMetodo {
  efectivo: number
  transferencia: number
  tarjeta: number
}

export interface SalidaCaja {
  concepto: string
  monto: number
}

export interface Corte {
  id: string
  folio: string
  turno: string
  desde: string
  hasta: string
  usuarioId: string | null
  usuario: string
  fondoInicial: number
  esperado: PorMetodo
  declarado: PorMetodo
  diferencia: PorMetodo
  salidas: SalidaCaja[]
  totalSalidas: number
  fondoSiguiente: number
  retiro: number
  notasInventario: string
  observaciones: string
  creadoEn: string
}

/** Fila de GET /caja/cortes */
export interface CorteListado extends Corte {
  cobrado: number
  pedidos: number
}

/** GET /caja/cortes/:folio */
export interface CorteDetalle extends Corte {
  resumen: ResumenTurno
}

export const TURNOS = ['Matutino', 'Vespertino'] as const

/** Turno que se sugiere según la hora: antes de las 3 p.m., matutino */
export const turnoSugerido = (d = new Date()) => (d.getHours() < 15 ? 'Matutino' : 'Vespertino')

export interface Declaracion {
  fondoInicial: number
  efectivo: number
  transferencia: number
  tarjeta: number
  salidas: readonly SalidaCaja[]
  fondoSiguiente: number
}

/** Lo devuelto a clientes en el turno por abonos anulados de turnos cerrados (0 en cortes viejos) */
export const devueltoEnTurno = (r: Pick<ResumenTurno, 'devoluciones'>): PorMetodo =>
  r.devoluciones ?? { efectivo: 0, transferencia: 0, tarjeta: 0 }

/** Efectivo de la caja que salió a proveedores en el turno, y lo que regresó por pagos anulados (0 en cortes viejos) */
export const proveedoresEnTurno = (r: Pick<ResumenTurno, 'pagosProveedor' | 'reintegros'>) => ({
  pagado: r.pagosProveedor?.total ?? 0,
  reintegrado: r.reintegros?.total ?? 0,
})

/** Efectivo que debe haber antes de las salidas capturadas a mano */
export const efectivoDelSistema = (r: Pick<ResumenTurno, 'cobros' | 'devoluciones' | 'pagosProveedor' | 'reintegros'>, fondo: number) => {
  const prov = proveedoresEnTurno(r)
  return r2(fondo + r.cobros.efectivo - devueltoEnTurno(r).efectivo - prov.pagado + prov.reintegrado)
}

/** Compara lo contado con lo que dice el sistema */
export function cuadrarCaja(r: Pick<ResumenTurno, 'cobros' | 'devoluciones' | 'pagosProveedor' | 'reintegros'>, d: Declaracion) {
  const totalSalidas = r2(d.salidas.reduce((s, x) => s + x.monto, 0))
  const dev = devueltoEnTurno(r)
  const prov = proveedoresEnTurno(r)
  const esperado: PorMetodo = {
    efectivo: r2(efectivoDelSistema(r, d.fondoInicial) - totalSalidas),
    transferencia: r2(r.cobros.transferencia - dev.transferencia),
    tarjeta: r2(r.cobros.tarjeta - dev.tarjeta),
  }
  const diferencia: PorMetodo = {
    efectivo: r2(d.efectivo - esperado.efectivo),
    transferencia: r2(d.transferencia - esperado.transferencia),
    tarjeta: r2(d.tarjeta - esperado.tarjeta),
  }
  return {
    totalSalidas,
    pagosProveedor: prov.pagado,
    reintegros: prov.reintegrado,
    esperado,
    diferencia,
    retiro: r2(Math.max(0, d.efectivo - d.fondoSiguiente)),
    cuadra: diferencia.efectivo === 0 && diferencia.transferencia === 0 && diferencia.tarjeta === 0,
  }
}

/** Nombre y signo de cada tipo de movimiento de inventario */
export const NOMBRE_CATEGORIA: Record<CategoriaMovimiento, string> = {
  compra: 'Compra a proveedor',
  taller: 'Llegó del taller',
  'otra-entrada': 'Otra entrada',
  ajuste: 'Ajuste',
  entrega: 'Entrega a cliente',
  devolucion: 'Entrega deshecha',
}

/** Del 17 dic, 8:02 a.m. al 17 dic, 3:10 p.m. */
export const textoPeriodo = (desde: string, hasta: string) => {
  const mismoDia = fCorta(desde) === fCorta(hasta)
  return mismoDia
    ? `${fCorta(desde)}, ${fHora(desde)} a ${fHora(hasta)}`
    : `${fCorta(desde)}, ${fHora(desde)} al ${fCorta(hasta)}, ${fHora(hasta)}`
}
