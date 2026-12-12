import { POCAS_PIEZAS, precioDe, stockVacio, TALLAS, type Talla } from '../../common/dominio'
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

/** Item con todo lo que necesita la pantalla de inventario */
export function mapItemDetallado(i: InventarioItem, r: Reservas) {
  const base = mapItem(i)
  const precios = stockVacio()
  const disponible = stockVacio()
  for (const t of TALLAS) {
    precios[t] = precioDe(i.precio, i.prenda.aumentoPorTalla, t)
    disponible[t] = Math.max(0, base.stock[t] - r.apartadas[t])
  }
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
    tallasConPocas: TALLAS.filter((t) => base.stock[t] <= POCAS_PIEZAS),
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
