import { mxn2, fFecha, fHora } from '../utils/formato'
import { TIENDA, escuelaDe, pieWhatsApp } from './catalogo'
import { totalPedido, textoEntregadas, textoListas, textoTaller, type DatosRecibo } from './pedidos'

/** Ticket del abono con el formato de WhatsApp (*negritas*) */
export function mensajeRecibo(r: DatosRecibo): string {
  const { pedido: p, abono: a, saldoAnterior, saldoRestante, numero, de } = r
  const linea = '━━━━━━━━━━━━━━━'
  const L = [
    `🧾 *${TIENDA.nombre.toUpperCase()}*`,
    'Comprobante de abono',
    linea,
    `*Folio:* ${a.folio}`,
    `*Fecha:* ${fFecha(a.fecha)}, ${fHora(a.fecha)}`,
    `*Alumno(a):* ${p.alumno}`,
    `*Escuela:* ${escuelaDe(p.escuela).nombre}`,
    `*Pedido:* ${p.id} · Abono ${numero} de ${de}`,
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
  const pie = pieWhatsApp()
  if (pie) L.push(pie)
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
