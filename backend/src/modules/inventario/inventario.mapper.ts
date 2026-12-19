import { precioDe, stockVacio, TALLAS, type Talla } from '../../common/dominio'
import type { InventarioItem, Movimiento } from '../../database/entities'

/** Igual que ItemInventario del frontend (id = clave 'I01', escuela = 'bj', prenda = nombre) */
export function mapItem(i: InventarioItem) {
  const stock = stockVacio()
  for (const e of i.existencias ?? []) stock[e.talla] = e.existencia
  return {
    id: i.clave,
    escuela: i.escuela.clave,
    prenda: i.prenda.nombre,
    precio: i.precio,
    activo: i.activo,
    /** Mínimo propio para el aviso de poco inventario (null = el de la tienda) */
    minimo: i.minimo,
    ...(i.costo !== null ? { costo: i.costo } : {}),
    stock,
  }
}

export type ItemVista = ReturnType<typeof mapItem>

export interface Reservas {
  /** Piezas apartadas en tienda para pedidos, por talla */
  apartadas: Record<Talla, number>
  /** Piezas que se mandaron hacer al taller para pedidos, por talla */
  enTaller: Record<Talla, number>
}

/** Piezas libres para vender: existencia menos lo apartado para pedidos */
export function disponiblePorTalla(i: InventarioItem, r: Reservas): Record<Talla, number> {
  const d = stockVacio()
  for (const e of i.existencias ?? []) d[e.talla] = e.existencia
  for (const t of TALLAS) d[t] = Math.max(0, d[t] - r.apartadas[t])
  return d
}

/** Tallas por resurtir: con el mínimo de piezas libres o menos (el del artículo o, si no tiene, el de la tienda) */
export function tallasPorResurtir(i: InventarioItem, r: Reservas, minimoTienda: number): Talla[] {
  const minimo = i.minimo ?? minimoTienda
  const d = disponiblePorTalla(i, r)
  return TALLAS.filter((t) => d[t] <= minimo)
}

/** Item con todo lo que necesita la pantalla de inventario */
export function mapItemDetallado(i: InventarioItem, r: Reservas, minimoTienda: number) {
  const base = mapItem(i)
  const precios = stockVacio()
  const disponible = disponiblePorTalla(i, r)
  for (const t of TALLAS) precios[t] = precioDe(i.precio, i.prenda.aumentoPorTalla, t)
  return {
    ...base,
    prendaClave: i.prenda.clave,
    aumentoPorTalla: i.prenda.aumentoPorTalla,
    activo: i.activo,
    precios,
    apartadas: r.apartadas,
    enTaller: r.enTaller,
    disponible,
    piezas: TALLAS.reduce((s, t) => s + base.stock[t], 0),
    /** El mínimo que aplica (el del artículo o el de la tienda) */
    minimoAplicado: i.minimo ?? minimoTienda,
    /** Tallas con el mínimo de piezas libres o menos */
    tallasConPocas: tallasPorResurtir(i, r, minimoTienda),
  }
}

/** Igual que MovimientoInventario del frontend */
export const mapMovimiento = (m: Movimiento, claveItem: string) => ({
  id: m.id,
  fecha: m.fecha,
  itemId: claveItem,
  talla: m.talla,
  tipo: m.tipo,
  cantidad: m.cantidad,
  existencia: m.existencia,
  motivo: m.motivo,
  ...(m.referencia ? { referencia: m.referencia } : {}),
})
