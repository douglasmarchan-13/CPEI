import { estadoCuenta, type EstadoCuenta } from './proveedores'
import type { Compra, Datos } from './tipos'

export const piezasCompra = (c: Compra) => c.renglones.reduce((s, r) => s + r.cantidad, 0)

/** Estado de pago de la compra según su cuenta por pagar */
export function estadoPagoCompra(d: Datos, c: Compra, hoy: Date = new Date()): EstadoCuenta | null {
  const cuenta = d.proveedores.find((x) => x.id === c.cuentaId)
  return cuenta ? estadoCuenta(cuenta, hoy) : null
}

/** Renglones agrupados por prenda (para mostrar "Playera BJ: T6 ×5, T8 ×10") */
export function agruparRenglones(c: Compra) {
  const grupos = new Map<
    string,
    {
      itemId: string
      prenda: string
      escuela: Compra['renglones'][number]['escuela']
      tallas: { talla: number; cantidad: number; costo: number }[]
    }
  >()
  for (const r of c.renglones) {
    const g = grupos.get(r.itemId) ?? { itemId: r.itemId, prenda: r.prenda, escuela: r.escuela, tallas: [] }
    g.tallas.push({ talla: r.talla, cantidad: r.cantidad, costo: r.costoUnitario })
    grupos.set(r.itemId, g)
  }
  return [...grupos.values()]
}

/** Compras no canceladas del mes en curso */
export function comprasDelMes(d: Datos, hoy: Date = new Date()) {
  return d.compras.filter((c) => {
    const f = new Date(c.fecha)
    return !c.cancelada && f.getMonth() === hoy.getMonth() && f.getFullYear() === hoy.getFullYear()
  })
}

/** Todas las compras, de la más reciente a la más antigua */
export const comprasOrdenadas = (d: Datos) => [...d.compras].sort((a, b) => b.fecha.localeCompare(a.fecha) || b.id.localeCompare(a.id))
