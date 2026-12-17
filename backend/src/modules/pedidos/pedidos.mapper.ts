import type { Pedido } from '../../database/entities'
import { resumenPedido } from './pedidos.calculos'

const ms = (f: Date) => f.getTime()

/** Igual que Pedido del frontend (id = folio 'P-1041', escuela = 'bj') */
export function mapPedido(p: Pedido) {
  return {
    id: p.folio,
    clienteId: p.clienteId,
    alumno: p.alumno,
    tutor: p.tutor,
    parentesco: p.parentesco,
    tel: p.tel,
    escuela: p.escuela.clave,
    grado: p.grado,
    fecha: p.fecha,
    cancelado: p.canceladoEn ? { fecha: p.canceladoEn, motivo: p.motivoCancelacion ?? '' } : null,
    items: [...p.items]
      .sort((a, b) => a.indice - b.indice)
      .map((i) => ({
        prenda: i.prenda,
        talla: i.talla,
        cantidad: i.cantidad,
        precioUnitario: i.precioUnitario,
        entregadas: i.entregadas,
        enTaller: i.enTaller,
      })),
    abonos: [...p.abonos]
      .sort((a, b) => ms(a.fecha) - ms(b.fecha) || a.folio.localeCompare(b.folio))
      .map((a) => ({
        folio: a.folio,
        fecha: a.fecha,
        monto: a.monto,
        metodo: a.metodo,
        anulado: a.anuladoEn ? { fecha: a.anuladoEn, motivo: a.motivoAnulacion ?? '' } : null,
      })),
    entregas: [...p.entregas]
      .sort((a, b) => ms(a.fecha) - ms(b.fecha) || a.folio.localeCompare(b.folio))
      .map((e) => ({
        id: e.folio,
        fecha: e.fecha,
        nota: e.nota,
        items: [...e.items]
          .sort((a, b) => a.indice - b.indice)
          .map((x) => ({ indice: x.indice, prenda: x.prenda, talla: x.talla, cantidad: x.cantidad, descontadas: x.descontadas })),
      })),
  }
}

export type PedidoVista = ReturnType<typeof mapPedido>

/** Pedido + totales, saldo y piezas pendientes */
export function mapPedidoConResumen(p: Pedido) {
  const vista = mapPedido(p)
  return { ...vista, resumen: resumenPedido(vista) }
}
