/**
 * Reglas de dinero y entregas de un pedido. Son las mismas de
 * frontend/src/domain/pedidos.ts y no dependen de la base de datos.
 */
import { r2, type MetodoPago, type Talla } from '../../common/dominio'

export interface RenglonCalculo {
  prenda: string
  talla: Talla
  cantidad: number
  precioUnitario: number
  entregadas: number
  enTaller: number
}

export interface AbonoCalculo {
  folio: string
  fecha: Date | string
  monto: number
  metodo: MetodoPago
  /** Si se anuló, deja de contar (se devolvió el dinero) */
  anulado?: unknown
}

export interface PedidoCalculo {
  items: RenglonCalculo[]
  abonos: AbonoCalculo[]
  /** Si se canceló, ya no se cobra ni se entrega nada */
  cancelado?: unknown
}

/** Abonos que cuentan (los anulados no) */
export const abonosVigentes = <A extends AbonoCalculo>(abonos: readonly A[]) => abonos.filter((a) => !a.anulado)

/* ---------- Dinero ---------- */

export const totalPedido = (p: PedidoCalculo) => r2(p.items.reduce((s, i) => s + i.cantidad * i.precioUnitario, 0))
export const abonadoPedido = (p: PedidoCalculo) => r2(abonosVigentes(p.abonos).reduce((s, a) => s + a.monto, 0))
/** Un pedido cancelado no tiene saldo */
export const saldoPedido = (p: PedidoCalculo) => (p.cancelado ? 0 : r2(totalPedido(p) - abonadoPedido(p)))
export const estaPagado = (p: PedidoCalculo) => saldoPedido(p) <= 0

export type EstadoPago = 'pagado' | 'abonando' | 'sin-abono' | 'cancelado'
export function estadoPago(p: PedidoCalculo): EstadoPago {
  if (p.cancelado) return 'cancelado'
  if (estaPagado(p)) return 'pagado'
  return abonosVigentes(p.abonos).length ? 'abonando' : 'sin-abono'
}

/* ---------- Entregas y taller (por renglón) ---------- */

/** Piezas que el cliente todavía no se lleva */
export const pendientes = (i: RenglonCalculo) => i.cantidad - i.entregadas
/** Piezas que se mandaron hacer y aún no llegan */
export const piezasEnTaller = (i: RenglonCalculo) => Math.min(i.enTaller, pendientes(i))
/** Piezas apartadas en tienda, listas para entregar */
export const piezasListas = (i: RenglonCalculo) => pendientes(i) - piezasEnTaller(i)

/* ---------- Entregas y taller (por pedido) ---------- */

/** Un pedido cancelado ya no tiene piezas por entregar ni por surtir */
const sumar = (p: PedidoCalculo, f: (i: RenglonCalculo) => number) => (p.cancelado ? 0 : p.items.reduce((s, i) => s + f(i), 0))
export const porRetirar = (p: PedidoCalculo) => sumar(p, pendientes)
export const listasParaEntregar = (p: PedidoCalculo) => sumar(p, piezasListas)
export const porSurtir = (p: PedidoCalculo) => sumar(p, piezasEnTaller)

const describir = (n: number, i: RenglonCalculo) => `${n}× ${i.prenda} T${i.talla}`
export const textoEntregadas = (p: PedidoCalculo) => p.items.filter((i) => i.entregadas > 0).map((i) => describir(i.entregadas, i))
export const textoListas = (p: PedidoCalculo) => p.items.filter((i) => piezasListas(i) > 0).map((i) => describir(piezasListas(i), i))
export const textoTaller = (p: PedidoCalculo) => p.items.filter((i) => piezasEnTaller(i) > 0).map((i) => describir(piezasEnTaller(i), i))

/** Resumen que acompaña a cada pedido en la API */
export const resumenPedido = (p: PedidoCalculo) => ({
  total: totalPedido(p),
  abonado: abonadoPedido(p),
  saldo: saldoPedido(p),
  estado: estadoPago(p),
  porRetirar: porRetirar(p),
  listasParaEntregar: listasParaEntregar(p),
  porSurtir: porSurtir(p),
})

/* ---------- Recibos ---------- */

const ms = (f: Date | string) => new Date(f).getTime()
const porFecha = (a: AbonoCalculo, b: AbonoCalculo) => ms(a.fecha) - ms(b.fecha) || a.folio.localeCompare(b.folio)

export interface DatosRecibo<P extends PedidoCalculo> {
  pedido: P
  abono: P['abonos'][number]
  saldoAnterior: number
  saldoRestante: number
  /** Número de abono (1, 2, 3…) */
  numero: number
  de: number
}

/** Datos del ticket de un abono vigente (null si no existe o está anulado) */
export function datosRecibo<P extends PedidoCalculo>(p: P, folio: string): DatosRecibo<P> | null {
  const orden = abonosVigentes(p.abonos).sort(porFecha)
  const total = totalPedido(p)
  let acumulado = 0
  for (let i = 0; i < orden.length; i++) {
    const abono = orden[i]
    const saldoAnterior = r2(total - acumulado)
    acumulado += abono.monto
    if (abono.folio === folio) {
      return { pedido: p, abono, saldoAnterior, saldoRestante: r2(total - acumulado), numero: i + 1, de: orden.length }
    }
  }
  return null
}

/**
 * Cuánto excede la mercancía entregada (lo ya entregado + lo que se entrega ahora)
 * a lo que el cliente ha abonado. 0 si no lo excede.
 */
export function excesoSobreAbonado(p: PedidoCalculo, cantidades: readonly number[]) {
  const entregado = p.items.reduce((s, i) => s + i.entregadas * i.precioUnitario, 0)
  const ahora = p.items.reduce((s, i, k) => s + (cantidades[k] ?? 0) * i.precioUnitario, 0)
  return Math.max(0, r2(entregado + ahora - abonadoPedido(p)))
}
