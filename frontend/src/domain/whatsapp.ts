import { mxn2, fFecha, fHora, plural } from '../utils/formato'
import { textoPeriodo, type CorteDetalle, type PorMetodo } from './caja'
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

/** Corte de caja con el formato de WhatsApp, para mandárselo al gerente */
export function mensajeCorte(c: CorteDetalle): string {
  const r = c.resumen
  const linea = '━━━━━━━━━━━━━━━'
  const metodos: [string, keyof PorMetodo][] = [
    ['Efectivo', 'efectivo'],
    ['Transferencias', 'transferencia'],
    ['Tarjeta', 'tarjeta'],
  ]
  const dif = (n: number) => (n === 0 ? '✅ cuadra' : n > 0 ? `⬆️ sobran ${mxn2(n)}` : `⚠️ faltan ${mxn2(-n)}`)
  const L = [
    `🧾 *${TIENDA.nombre.toUpperCase()}*`,
    `*Corte de caja ${c.folio}*${c.turno ? ` · ${c.turno}` : ''}`,
    `${c.usuario} · ${fFecha(c.hasta)}, ${fHora(c.hasta)}`,
    textoPeriodo(c.desde, c.hasta),
    linea,
    ...metodos.flatMap(([etiqueta, m]) => [
      `*${etiqueta}:* sistema ${mxn2(c.esperado[m])} · contado ${mxn2(c.declarado[m])}`,
      `   ${dif(c.diferencia[m])}`,
    ]),
    linea,
    `Fondo inicial: ${mxn2(c.fondoInicial)}`,
    `Cobrado en efectivo: ${mxn2(r.cobros.efectivo)}`,
  ]
  if (r.devoluciones?.efectivo) L.push(`Devuelto a clientes: −${mxn2(r.devoluciones.efectivo)}`)
  if (r.pagosProveedor?.total) L.push(`Pagos a proveedores: −${mxn2(r.pagosProveedor.total)}`)
  if (r.reintegros?.total) L.push(`Reintegros de proveedores: +${mxn2(r.reintegros.total)}`)
  for (const s of c.salidas) L.push(`Salida (${s.concepto}): −${mxn2(s.monto)}`)
  L.push(
    `*Efectivo entregado: ${mxn2(c.retiro)}*`,
    `*Fondo que se queda: ${mxn2(c.fondoSiguiente)}*`,
    linea,
    `Total cobrado: ${mxn2(r.cobros.total)} (${r.cobros.cantidad})`,
    `Pedidos nuevos: ${mxn2(r.ventas.importe)} (${r.ventas.pedidos})`,
  )
  if (r.porVendedor.length > 1) {
    L.push('', '*Por vendedora*')
    for (const v of r.porVendedor) L.push(`• ${v.nombre}: ${mxn2(v.efectivo + v.transferencia + v.tarjeta)} · ${v.pedidos} ${plural(v.pedidos, 'pedido', 'pedidos')}`)
  }
  if (r.anulaciones?.length) L.push(`Abonos anulados: ${r.anulaciones.length}`)
  if (r.cancelaciones?.length) L.push(`Pedidos cancelados: ${r.cancelaciones.length}`)
  if (c.notasInventario) L.push('', '*Inventario (reportado)*', c.notasInventario)
  if (c.observaciones) L.push('', '*Observaciones*', c.observaciones)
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
