import { TALLAS, minimoDe, seOfrece } from './catalogo'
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

/* ---------- Aviso de poco inventario ----------
 * Una talla está "por resurtir" cuando sus piezas libres (existencia menos lo apartado
 * para pedidos) son el mínimo o menos. El mínimo es el del artículo o, si no tiene, el de la tienda.
 */

export interface RenglonResurtir {
  item: ItemInventario
  talla: Talla
  existencia: number
  apartadas: number
  /** Piezas libres para vender */
  disponible: number
  minimo: number
  /** Piezas sugeridas para comprar: lo que falta para tener el doble del mínimo (al menos 1) */
  sugerido: number
}

/** Piezas apartadas de todos los pedidos de una vez (clave escuela|prenda|talla) */
function mapaApartadas(d: Datos): Map<string, number> {
  const mapa = new Map<string, number>()
  for (const p of d.pedidos) {
    if (p.cancelado) continue
    for (const i of p.items) {
      const n = piezasListas(i)
      if (n > 0) {
        const k = `${p.escuela}|${i.prenda}|${i.talla}`
        mapa.set(k, (mapa.get(k) ?? 0) + n)
      }
    }
  }
  return mapa
}

export const sugeridoResurtir = (disponible: number, minimo: number) => Math.max(1, minimo * 2 - disponible)

/** Tallas por resurtir de los artículos a la venta: primero las que no tienen piezas libres */
export function porResurtir(d: Datos, items: readonly ItemInventario[] = d.inventario.filter(seOfrece)): RenglonResurtir[] {
  const apartadasDe = mapaApartadas(d)
  const lista: RenglonResurtir[] = []
  for (const item of items) {
    const minimo = minimoDe(item)
    for (const talla of TALLAS) {
      const apartadas = apartadasDe.get(`${item.escuela}|${item.prenda}|${talla}`) ?? 0
      const disponible = Math.max(0, item.stock[talla] - apartadas)
      if (disponible <= minimo) {
        lista.push({
          item,
          talla,
          existencia: item.stock[talla],
          apartadas,
          disponible,
          minimo,
          sugerido: sugeridoResurtir(disponible, minimo),
        })
      }
    }
  }
  return lista.sort((a, b) => a.disponible - b.disponible || a.item.prenda.localeCompare(b.item.prenda, 'es') || a.talla - b.talla)
}

/** Tallas de un artículo por resurtir */
export const tallasPorResurtir = (d: Datos, item: ItemInventario) =>
  porResurtir(d, [item])
    .map((r) => r.talla)
    .sort((a, b) => a - b)
