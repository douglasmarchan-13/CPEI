/** Anular abonos y cancelar pedidos: permisos por turno de caja, devoluciones en el corte e inventario */
import { entrar, pedir, revisar } from './util.mjs'

export async function probarAnulaciones() {
  console.log('\nAnular abonos y cancelar pedidos')
  const G = await entrar('gerente@cpei.test')
  const V = await entrar('vendedor@cpei.test')

  const inventario = (await pedir(G, 'GET', '/inventario')).j
  const item = inventario.find((i) => i.activo !== false)
  const escuela = item.escuela
  const prenda = item.prendaClave ?? item.prenda
  const talla = 8
  const apartadas = async () => {
    const x = (await pedir(G, 'GET', `/inventario?escuela=${escuela}`)).j.find((i) => i.id === item.id)
    return x.apartadas?.[talla] ?? 0
  }
  const apartadasAntes = await apartadas()

  // Pedido del vendedor con anticipo: se anula en el mismo turno
  let r = await pedir(V, 'POST', '/pedidos', {
    escuela,
    lineas: [{ prenda, talla, cantidad: 1 }],
    alumno: 'Prueba E2E',
    tutor: 'Papá E2E',
    parentesco: 'Papá',
    anticipo: 50,
    metodo: 'Efectivo',
  })
  revisar(r.s === 201, `el vendedor crea un pedido con anticipo (${r.s})`)
  const P = r.j.pedidoId
  const R1 = r.j.folio

  r = await pedir(V, 'POST', `/pedidos/${P}/abonos/${R1}/anular`, { motivo: 'abc' })
  revisar(r.s === 400, `pide un motivo de al menos 5 letras (${r.s})`)
  r = await pedir(V, 'POST', `/pedidos/${P}/abonos/${R1}/anular`, { motivo: 'Se capturó mal el monto' })
  revisar(r.s === 200 && r.j.enCorteCerrado === false && r.j.pedido.resumen.abonado === 0, 'el vendedor anula un abono del turno abierto')
  r = await pedir(V, 'POST', `/pedidos/${P}/abonos/${R1}/anular`, { motivo: 'otra vez anulando' })
  revisar(r.s === 400, `no se anula dos veces (${r.s})`)
  r = await pedir(G, 'GET', `/recibos/${R1}`)
  revisar(r.s === 400, `no hay ticket de un recibo anulado (${r.s})`)

  // Otro abono y el gerente cierra la caja: ese abono queda en un corte cerrado
  r = await pedir(V, 'POST', `/pedidos/${P}/abonos`, { monto: 30, metodo: 'Efectivo' })
  const R2 = r.j.folio
  revisar(r.s === 201, 'el vendedor abona $30')
  let turno = (await pedir(G, 'GET', '/caja/actual')).j
  revisar(
    turno.resumen.anulaciones.some((a) => a.folio === R1 && !a.devolucion),
    'el turno lista la anulación sin contarla',
  )
  revisar(!turno.resumen.cobros.lista.some((c) => c.folio === R1), 'el abono anulado no está en los cobros')
  r = await pedir(G, 'POST', '/caja/cortes', {
    desde: turno.desde,
    turno: 'Matutino',
    fondoInicial: turno.fondoInicial,
    efectivo: turno.fondoInicial + turno.resumen.cobros.efectivo,
    transferencia: turno.resumen.cobros.transferencia,
    tarjeta: turno.resumen.cobros.tarjeta,
    fondoSiguiente: 0,
  })
  revisar(r.s === 201, `el gerente cierra la caja (${r.s})`)

  r = await pedir(V, 'POST', `/pedidos/${P}/abonos/${R2}/anular`, { motivo: 'Error del vendedor' })
  revisar(r.s === 403, `el vendedor no anula un abono de un corte cerrado (${r.s})`)
  r = await pedir(V, 'POST', `/pedidos/${P}/cancelar`, { motivo: 'Ya no lo quiere' })
  revisar(r.s === 403, `el vendedor no cancela un pedido de un corte cerrado (${r.s})`)
  r = await pedir(G, 'POST', `/pedidos/${P}/abonos/${R2}/anular`, { motivo: 'Pagó con tarjeta, no efectivo' })
  revisar(r.s === 200 && r.j.enCorteCerrado === true, 'el gerente anula un abono de un corte cerrado')
  turno = (await pedir(G, 'GET', '/caja/actual')).j
  revisar(turno.resumen.devoluciones.efectivo === 30 && turno.resumen.cobros.efectivo === 0, 'el turno nuevo resta $30 como devolución')

  // Cancelar el pedido
  r = await pedir(V, 'POST', `/pedidos/${P}/abonos`, { monto: 20, metodo: 'Transferencia' })
  const R3 = r.j.folio
  r = await pedir(G, 'POST', `/pedidos/${P}/cancelar`, { motivo: 'El papá ya no lo quiere' })
  revisar(
    r.s === 200 &&
      r.j.devolver === 20 &&
      r.j.abonosAnulados.includes(R3) &&
      r.j.pedido.resumen.estado === 'cancelado' &&
      r.j.pedido.resumen.saldo === 0,
    'el gerente cancela: anula el abono vigente y el saldo queda en $0',
  )
  revisar((await apartadas()) === apartadasAntes, 'lo apartado regresa a como estaba')
  r = await pedir(V, 'POST', `/pedidos/${P}/abonos`, { monto: 10, metodo: 'Efectivo' })
  revisar(r.s === 400, `no se abona a un pedido cancelado (${r.s})`)
  r = await pedir(G, 'POST', `/pedidos/${P}/cancelar`, { motivo: 'repetido otra vez' })
  revisar(r.s === 400, `no se cancela dos veces (${r.s})`)
  turno = (await pedir(G, 'GET', '/caja/actual')).j
  revisar(
    turno.resumen.cancelaciones.some((c) => c.folio === P) && !turno.resumen.ventas.lista.some((v) => v.folio === P),
    'la caja lista la cancelación y no la cuenta como venta',
  )

  const conEntrega = (await pedir(G, 'GET', '/pedidos')).j.find((p) => p.items.some((i) => i.entregadas > 0) && !p.cancelado)
  if (conEntrega) {
    r = await pedir(G, 'POST', `/pedidos/${conEntrega.id}/cancelar`, { motivo: 'probar entregas' })
    revisar(r.s === 400, `no se cancela un pedido con prendas entregadas (${r.s})`)
  }

  r = await pedir(G, 'GET', `/datos?escuela=${escuela}`)
  revisar(typeof r.j.turnoDesde === 'string', '/datos trae el inicio del turno abierto')
  revisar(
    r.j.pedidos.find((p) => p.id === P)?.cancelado?.motivo === 'El papá ya no lo quiere',
    '/datos trae el pedido cancelado con su motivo',
  )
  r = await pedir(G, 'GET', '/dashboard')
  revisar(r.s === 200 && !r.j.ultimosPedidos.some((p) => p.folio === P), 'el dashboard no cuenta el pedido cancelado')
  r = await pedir(G, 'GET', '/recibos')
  revisar(r.j.find?.((x) => x.folio === R1)?.anulado, 'el listado de recibos marca los anulados')
  r = await pedir(G, 'GET', '/pedidos?estado=cancelado')
  revisar(r.j.length >= 1 && r.j.every((p) => p.resumen.estado === 'cancelado'), 'filtro de pedidos cancelados')
}
