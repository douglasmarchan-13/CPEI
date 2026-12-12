import type { Compra } from '../../database/entities'
import { estadoCuenta } from '../proveedores/proveedores.mapper'

/** Igual que Compra del frontend (id = folio, itemId = clave del inventario) */
export function mapCompra(c: Compra) {
  return {
    id: c.folio,
    fecha: c.fecha,
    proveedor: c.proveedor.nombre,
    factura: c.factura,
    renglones: [...c.renglones]
      .sort((a, b) => a.orden - b.orden)
      .map((r) => ({
        itemId: r.item.clave,
        escuela: r.item.escuela.clave,
        prenda: r.item.prenda.nombre,
        talla: r.talla,
        cantidad: r.cantidad,
        costoUnitario: r.costoUnitario,
      })),
    total: c.total,
    pago: c.pago,
    cuentaId: c.cuenta?.folio ?? '',
    ...(c.notas ? { notas: c.notas } : {}),
    ...(c.cancelada ? { cancelada: c.cancelada } : {}),
  }
}

/** Compra + piezas y estado de pago de su cuenta */
export function mapCompraDetallada(c: Compra, hoy: Date, zona: string) {
  return {
    ...mapCompra(c),
    piezas: c.renglones.reduce((s, r) => s + r.cantidad, 0),
    motivoCancelacion: c.motivoCancelacion,
    estadoPago: c.cuenta ? estadoCuenta(c.cuenta, hoy, zona) : null,
  }
}
