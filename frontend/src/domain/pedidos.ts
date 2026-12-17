import { r2 } from '../utils/formato'
import type { Abono, ItemPedido, Pedido } from './tipos'

/* ---------- Dinero ---------- */

export const totalPedido = (p: Pedido) => r2(p.items.reduce((s, i) => s + i.cantidad * i.precioUnitario, 0))
/** Abonos que cuentan (los anulados no) */
export const abonosVigentes = (p: Pedido) => p.abonos.filter((a) => !a.anulado)
export const abonadoPedido = (p: Pedido) => r2(abonosVigentes(p).reduce((s, a) => s + a.monto, 0))
/** Un pedido cancelado no tiene saldo */
export const saldoPedido = (p: Pedido) => (p.cancelado ? 0 : r2(totalPedido(p) - abonadoPedido(p)))
export const estaPagado = (p: Pedido) => saldoPedido(p) <= 0
/** Valor (a precio de venta) de las prendas que el cliente ya se llevó */
export const valorEntregado = (p: Pedido) => r2(p.items.reduce((s, i) => s + i.entregadas * i.precioUnitario, 0))
/**
 * Cuánto excede la mercancía entregada (lo ya entregado + lo que se entrega ahora)
 * a lo que el cliente ha abonado. 0 si no lo excede.
 */
export const excesoSobreAbonado = (p: Pedido, cantidades: readonly number[]) => {
  const ahora = p.items.reduce((s, i, k) => s + (cantidades[k] ?? 0) * i.precioUnitario, 0)
  return Math.max(0, r2(valorEntregado(p) + ahora - abonadoPedido(p)))
}

export type EstadoPago = 'pagado' | 'abonando' | 'sin-abono' | 'cancelado'
export function estadoPago(p: Pedido): EstadoPago {
  if (p.cancelado) return 'cancelado'
  if (estaPagado(p)) return 'pagado'
  return abonosVigentes(p).length ? 'abonando' : 'sin-abono'
}

/* ---------- Entregas y taller (por renglón) ----------
 * cantidad = entregadas + listas (apartadas en tienda) + enTaller (por surtir)
 */

/** Piezas que el cliente todavía no se lleva */
export const pendientes = (i: ItemPedido) => i.cantidad - i.entregadas
/** Piezas que se mandaron hacer y aún no llegan */
export const piezasEnTaller = (i: ItemPedido) => Math.min(i.enTaller, pendientes(i))
/** Piezas apartadas en tienda, listas para entregar */
export const piezasListas = (i: ItemPedido) => pendientes(i) - piezasEnTaller(i)

/* ---------- Entregas y taller (por pedido) ---------- */

/** Un pedido cancelado ya no tiene piezas por entregar ni por surtir */
const sumar = (p: Pedido, f: (i: ItemPedido) => number) => (p.cancelado ? 0 : p.items.reduce((s, i) => s + f(i), 0))
export const porRetirar = (p: Pedido) => sumar(p, pendientes)
export const listasParaEntregar = (p: Pedido) => sumar(p, piezasListas)
export const porSurtir = (p: Pedido) => sumar(p, piezasEnTaller)

const describir = (n: number, i: ItemPedido) => `${n}× ${i.prenda} T${i.talla}`
export const textoEntregadas = (p: Pedido) => p.items.filter((i) => i.entregadas > 0).map((i) => describir(i.entregadas, i))
export const textoListas = (p: Pedido) => p.items.filter((i) => piezasListas(i) > 0).map((i) => describir(piezasListas(i), i))
export const textoTaller = (p: Pedido) => p.items.filter((i) => piezasEnTaller(i) > 0).map((i) => describir(piezasEnTaller(i), i))

/* ---------- Recibos ---------- */

export interface DatosRecibo {
  pedido: Pedido
  abono: Abono
  saldoAnterior: number
  saldoRestante: number
  /** Número de abono (1, 2, 3…) */
  numero: number
  de: number
}

const porFecha = (a: Abono, b: Abono) => new Date(a.fecha).getTime() - new Date(b.fecha).getTime()

/** Ticket de un abono vigente (null si no existe o está anulado) */
export function datosRecibo(p: Pedido, folio: string): DatosRecibo | null {
  const orden = abonosVigentes(p).sort(porFecha)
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

/** Todos los abonos vigentes de todos los pedidos, del más reciente al más antiguo */
export function todosLosRecibos(pedidos: readonly Pedido[]) {
  return pedidos.flatMap((pedido) => abonosVigentes(pedido).map((abono) => ({ pedido, abono }))).sort((x, y) => porFecha(y.abono, x.abono))
}

export function ultimoAbono(p: Pedido): Abono | undefined {
  return abonosVigentes(p).sort(porFecha).at(-1)
}
