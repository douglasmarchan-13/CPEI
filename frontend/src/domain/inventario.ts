import { POCAS_PIEZAS, TALLAS } from './catalogo'
import { piezasEnTaller, piezasListas } from './pedidos'
import type { Datos, EscuelaId, ItemInventario, Talla } from './tipos'

export function itemInventarioDe(d: Datos, escuela: EscuelaId, prenda: string): ItemInventario | undefined {
  return d.inventario.find((x) => x.escuela === escuela && x.prenda === prenda)
}

function sumarPedidos(d: Datos, escuela: EscuelaId, prenda: string, talla: Talla, f: typeof piezasListas) {
  return d.pedidos
    .filter((p) => p.escuela === escuela && !p.cancelado)
    .flatMap((p) => p.items)
    .filter((i) => i.prenda === prenda && i.talla === talla)
    .reduce((s, i) => s + f(i), 0)
}

/** Piezas en tienda ya apartadas para pedidos (listas para retirar) */
export const apartadas = (d: Datos, escuela: EscuelaId, prenda: string, talla: Talla) =>
  sumarPedidos(d, escuela, prenda, talla, piezasListas)

/** Piezas que se mandaron hacer al taller para pedidos */
export const enTallerPara = (d: Datos, escuela: EscuelaId, prenda: string, talla: Talla) =>
  sumarPedidos(d, escuela, prenda, talla, piezasEnTaller)

/** Piezas libres para vender: existencia física menos lo apartado */
export const disponible = (d: Datos, item: ItemInventario, talla: Talla) =>
  Math.max(0, item.stock[talla] - apartadas(d, item.escuela, item.prenda, talla))

export const piezasTotales = (item: ItemInventario) => TALLAS.reduce((s, t) => s + item.stock[t], 0)

/** Kárdex de una prenda, del movimiento más reciente al más antiguo */
export const movimientosDe = (d: Datos, itemId: string) =>
  d.movimientos
    .filter((m) => m.itemId === itemId)
    .reverse() // se registran en orden; así los empates de fecha quedan del último al primero
    .sort((a, b) => b.fecha.localeCompare(a.fecha))

export const tallasConPocas = (item: ItemInventario) => TALLAS.filter((t) => item.stock[t] <= POCAS_PIEZAS)
