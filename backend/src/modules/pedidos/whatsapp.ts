import { fFecha, fHora, mxn2 } from '../../common/fechas'
import { textoEntregadas, textoListas, textoTaller, totalPedido, type DatosRecibo, type PedidoCalculo } from './pedidos.calculos'

export interface DatosTienda {
  nombre: string
  direccion: string
  telefono: string
  zona: string
}

export interface PedidoParaRecibo extends PedidoCalculo {
  folio: string
  alumno: string
  escuelaNombre: string
}

/** Ticket del abono con el formato de WhatsApp (*negritas*). Igual que frontend/src/domain/whatsapp.ts */
export function mensajeRecibo(r: DatosRecibo<PedidoParaRecibo>, tienda: DatosTienda): string {
  const { pedido: p, abono: a, saldoAnterior, saldoRestante, numero, de } = r
  const fecha = new Date(a.fecha)
  const linea = '━━━━━━━━━━━━━━━'
  const L = [
    `🧾 *${tienda.nombre.toUpperCase()}*`,
    'Comprobante de abono',
    linea,
    `*Folio:* ${a.folio}`,
    `*Fecha:* ${fFecha(fecha, tienda.zona)}, ${fHora(fecha, tienda.zona)}`,
    `*Alumno(a):* ${p.alumno}`,
    `*Escuela:* ${p.escuelaNombre}`,
    `*Pedido:* ${p.folio} · Abono ${numero} de ${de}`,
    '',
    '*Prendas*',
    ...p.items.map((i) => `• ${i.cantidad}× ${i.prenda} T${i.talla} — ${mxn2(i.cantidad * i.precioUnitario)}`),
    linea,
    `Total del pedido: ${mxn2(totalPedido(p))}`,
    `Saldo anterior: ${mxn2(saldoAnterior)}`,
    `Abono (${a.metodo}): *${mxn2(a.monto)}*`,
    `*Saldo restante: ${mxn2(saldoRestante)}*`,
    linea,
  ]
  const entregadas = textoEntregadas(p)
  const listas = textoListas(p)
  const taller = textoTaller(p)
  if (entregadas.length) L.push(`✅ *Ya se llevó:* ${entregadas.join(', ')}`)
  if (listas.length) L.push(`📦 *Apartado, puede pasar por él:* ${listas.join(', ')}`)
  if (taller.length) L.push(`🧵 *En taller (le avisamos cuando llegue):* ${taller.join(', ')}`)
  L.push('', saldoRestante <= 0 ? '¡Su pedido quedó liquidado! Gracias por su preferencia. 🙌' : '¡Gracias por su abono! 🙌')
  L.push(`📍 ${tienda.direccion} · Tel. ${tienda.telefono}`)
  return L.join('\n')
}

/**
 * Enlace oficial de WhatsApp (wa.me).
 * Con teléfono (10 dígitos, México) abre ese chat; sin teléfono deja elegir el contacto.
 */
export function enlaceWhatsApp(mensaje: string, tel?: string): string {
  const texto = encodeURIComponent(mensaje)
  return tel ? `https://wa.me/52${tel}?text=${texto}` : `https://wa.me/?text=${texto}`
}
