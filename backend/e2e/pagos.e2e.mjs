/** Pagos parciales a proveedores: saldo, anular con motivo, permisos, editar la cuenta y compras de contado */
import { entrar, pedir, revisar } from './util.mjs'

export async function probarPagos() {
  console.log('\nPagos a proveedores')
  const G = await entrar('gerente@cpei.test')
  const V = await entrar('vendedor@cpei.test')
  const hoy = new Date().toISOString().slice(0, 10)

  let r = await pedir(V, 'POST', '/cuentas', {
    proveedor: 'Pagos E2E',
    tipo: 'Telas',
    concepto: 'Tela para pagos',
    monto: 1000,
    compra: hoy,
    vence: hoy,
  })
  revisar(r.s === 201 && r.j.saldo === 1000 && r.j.abonado === 0 && r.j.pagos.length === 0, `cuenta nueva sin pagos (${r.s})`)
  const F = r.j.id
  const url = `/cuentas/${F}`

  r = await pedir(V, 'POST', `${url}/pagos`, { monto: 300, metodo: 'Bitcoin' })
  revisar(r.s === 400, `método de pago inválido (${r.s})`)
  r = await pedir(V, 'POST', `${url}/pagos`, { monto: 1500, metodo: 'Efectivo' })
  revisar(r.s === 400 && /faltan/.test(r.j.message), `no se paga más de lo que se debe (${r.s})`)
  r = await pedir(V, 'POST', `${url}/pagos`, { monto: 100, metodo: 'Efectivo', fecha: '2099-01-01' })
  revisar(r.s === 400, `no se registran pagos con fecha futura (${r.s})`)

  r = await pedir(V, 'POST', `${url}/pagos`, { monto: 300, metodo: 'Transferencia', referencia: ' SPEI 123 ' })
  revisar(
    r.s === 201 && r.j.abonado === 300 && r.j.saldo === 700 && r.j.pagado === false && r.j.pagos[0].referencia === 'SPEI 123',
    `pago parcial de $300 (${r.s})`,
  )
  const P1 = r.j.pagos[0].id
  r = await pedir(G, 'GET', '/proveedores')
  revisar(r.j.find((p) => p.nombre === 'Pagos E2E')?.pendiente === 700, 'lo que se le debe al proveedor descuenta el pago')

  // Editar: el monto no baja de lo pagado y, con pagos, solo el gerente lo cambia
  r = await pedir(V, 'PATCH', url, { monto: 900 })
  revisar(r.s === 403, `con pagos, el vendedor no cambia el monto (${r.s})`)
  r = await pedir(V, 'PATCH', url, { concepto: 'Tela azul para pagos', factura: 'F-1', notas: 'Nota' })
  revisar(r.s === 200 && r.j.concepto === 'Tela azul para pagos' && r.j.factura === 'F-1', 'el vendedor corrige concepto y factura')
  r = await pedir(G, 'PATCH', url, { monto: 200 })
  revisar(r.s === 400, `el monto no puede quedar abajo de lo pagado (${r.s})`)
  r = await pedir(G, 'PATCH', url, { monto: 800, proveedor: 'No Existe E2E' })
  revisar(r.s === 400, `no se cambia a un proveedor que no existe (${r.s})`)
  r = await pedir(G, 'PATCH', url, { monto: 800, tipo: 'Maquila' })
  revisar(r.s === 200 && r.j.monto === 800 && r.j.saldo === 500 && r.j.tipo === 'Maquila', 'el gerente corrige monto y tipo')
  r = await pedir(G, 'PATCH', url, { compra: hoy, vence: '2020-01-01' })
  revisar(r.s === 400, `la fecha límite no puede ser antes de la compra (${r.s})`)

  // Liquidar (sin monto = lo que falta)
  r = await pedir(V, 'POST', `${url}/pagos`, { metodo: 'Efectivo' })
  revisar(r.s === 201 && r.j.pagado === true && r.j.saldo === 0 && r.j.estado.tono === 'pagado', `sin monto, liquida lo que falta (${r.s})`)
  const P2 = r.j.pagos.find((p) => p.id !== P1).id
  r = await pedir(V, 'POST', `${url}/pagos`, { monto: 1, metodo: 'Efectivo' })
  revisar(r.s === 400, `una cuenta pagada no recibe más pagos (${r.s})`)
  r = await pedir(G, 'PATCH', url, { monto: 900 })
  revisar(r.s === 200 && r.j.pagado === false && r.j.saldo === 100, 'si el monto sube, vuelve a quedar pendiente')
  r = await pedir(G, 'PATCH', url, { monto: 800 })
  revisar(r.s === 200 && r.j.pagado === true, 'y al regresar el monto, queda pagada otra vez')

  // Anular
  r = await pedir(V, 'POST', `${url}/pagos/${P2}/anular`, { motivo: 'abc' })
  revisar(r.s === 400, `anular pide un motivo (${r.s})`)
  r = await pedir(V, 'POST', `${url}/pagos/${P2}/anular`, { motivo: 'Se capturó dos veces' })
  revisar(r.s === 200 && r.j.pagado === false && r.j.saldo === 500, 'el vendedor anula su pago de hoy y la cuenta vuelve a pendiente')
  r = await pedir(V, 'POST', `${url}/pagos/${P2}/anular`, { motivo: 'Otra vez la misma' })
  revisar(r.s === 400, `no se anula dos veces (${r.s})`)
  revisar(
    r.s === 400 && (await pedir(G, 'GET', url)).j.pagos.find((p) => p.id === P2)?.anulado?.motivo === 'Se capturó dos veces',
    'el pago anulado se conserva con su motivo',
  )
  r = await pedir(G, 'POST', `${url}/pagos/00000000-0000-4000-8000-000000000000/anular`, { motivo: 'No existe este' })
  revisar(r.s === 404, `pago que no es de la cuenta (${r.s})`)

  // Forma anterior (PATCH /pago) sigue funcionando
  r = await pedir(G, 'PATCH', `${url}/pago`, { pagado: true })
  revisar(r.s === 200 && r.j.pagado === true && r.j.pagos.filter((p) => !p.anulado).length === 2, 'marcar como pagada liquida con un pago')
  r = await pedir(G, 'PATCH', `${url}/pago`, { pagado: false })
  revisar(r.s === 200 && r.j.pagado === false && r.j.abonado === 0, 'regresar a pendiente anula sus pagos')

  // Las cuentas pagadas del seed ya traen su pago
  r = await pedir(G, 'GET', '/cuentas?estado=pagadas')
  revisar(
    r.j.length > 0 && r.j.every((c) => c.saldo === 0 && c.pagos.some((p) => !p.anulado)),
    'las cuentas pagadas tienen su pago registrado',
  )

  // Compra de contado: queda pagada con un pago
  const item = (await pedir(G, 'GET', '/inventario')).j.find((i) => i.activo !== false)
  r = await pedir(V, 'POST', '/compras', {
    proveedor: 'Pagos E2E',
    fecha: hoy,
    pago: 'contado',
    lineas: [{ itemId: item.id, talla: 8, cantidad: 1, costoUnitario: 150 }],
  })
  revisar(r.s === 201, `compra de contado (${r.s})`)
  r = await pedir(G, 'GET', '/cuentas?estado=pagadas&proveedor=Pagos%20E2E')
  const deCompra = r.j.find((c) => c.tipo === 'Prendas')
  revisar(deCompra?.pagos?.length === 1 && deCompra.pagos[0].monto === 150, 'la compra de contado queda pagada con su pago')
  r = await pedir(G, 'PATCH', `/cuentas/${deCompra?.id}`, { monto: 10 })
  revisar(r.s === 400, `el monto de una compra de mercancía no se edita (${r.s})`)
}

/** Pagos a proveedores con el efectivo de la caja: salen en el corte del turno y regresan si se anulan después */
export async function probarPagosDeCaja() {
  console.log('\nPagos a proveedores con efectivo de la caja')
  const G = await entrar('gerente@cpei.test')
  const V = await entrar('vendedor@cpei.test')
  const hoy = new Date().toISOString().slice(0, 10)
  const ayer = new Date(Date.now() - 2 * 86_400_000).toISOString().slice(0, 10)
  const turno = async () => (await pedir(G, 'GET', '/caja/actual')).j
  const totalProveedores = async () => (await turno()).resumen.pagosProveedor.total

  // Que haya efectivo en la caja para pagar: un anticipo de $150
  const item = (await pedir(G, 'GET', '/inventario')).j.find((i) => i.activo !== false)
  let r = await pedir(V, 'POST', '/pedidos', {
    escuela: item.escuela,
    lineas: [{ prenda: item.prendaClave ?? item.prenda, talla: 10, cantidad: 1 }],
    alumno: 'Alumno Caja',
    tutor: 'Tutor Caja',
    parentesco: 'Mamá',
    anticipo: 150,
    metodo: 'Efectivo',
  })
  revisar(r.s === 201, `entra efectivo a la caja (${r.s})`)

  r = await pedir(V, 'POST', '/cuentas', {
    proveedor: 'Caja E2E',
    tipo: 'Avíos',
    concepto: 'Botones',
    monto: 500,
    compra: hoy,
    vence: hoy,
  })
  const url = `/cuentas/${r.j.id}`
  const antes = await totalProveedores()

  r = await pedir(V, 'POST', `${url}/pagos`, { monto: 50, metodo: 'Transferencia', deCaja: true })
  revisar(r.s === 400, `solo el efectivo sale de la caja (${r.s})`)
  r = await pedir(V, 'POST', `${url}/pagos`, { monto: 50, metodo: 'Efectivo', deCaja: true, fecha: ayer })
  revisar(r.s === 400, `un pago de otro día no sale de la caja de hoy (${r.s})`)
  r = await pedir(V, 'POST', `${url}/pagos`, { monto: 30, metodo: 'Efectivo' })
  revisar(r.s === 201 && r.j.pagos.at(-1).deCaja === false, 'sin marcarlo, el efectivo no toca la caja')
  revisar((await totalProveedores()) === antes, 'el pago con otro dinero no cambia el turno')

  r = await pedir(V, 'POST', `${url}/pagos`, { monto: 100, metodo: 'Efectivo', deCaja: true })
  revisar(r.s === 201 && r.j.pagos.find((p) => p.monto === 100)?.deCaja === true, `el vendedor paga $100 con dinero de la caja (${r.s})`)
  const P1 = r.j.pagos.find((p) => p.monto === 100).id
  let t = await turno()
  revisar(
    t.resumen.pagosProveedor.total === antes + 100 && t.resumen.pagosProveedor.lista.some((p) => p.proveedor === 'Caja E2E'),
    'el turno lo lista como salida de efectivo',
  )
  r = await pedir(V, 'POST', `${url}/pagos/${P1}/anular`, { motivo: 'Lo pagó el gerente' })
  revisar(r.s === 200 && (await totalProveedores()) === antes, 'anulado en el mismo turno, deja de contar')

  r = await pedir(V, 'POST', `${url}/pagos`, { monto: 120, metodo: 'Efectivo', deCaja: true, referencia: 'Recibo 7' })
  const P2 = r.j.pagos.find((p) => p.monto === 120 && !p.anulado).id

  // Se cierra la caja contando el efectivo que debe haber: cuadra exacto
  t = await turno()
  const x = t.resumen
  const efectivo = t.fondoInicial + x.cobros.efectivo - x.devoluciones.efectivo - x.pagosProveedor.total + x.reintegros.total
  r = await pedir(G, 'POST', '/caja/cortes', {
    desde: t.desde,
    fondoInicial: t.fondoInicial,
    efectivo,
    transferencia: x.cobros.transferencia - x.devoluciones.transferencia,
    tarjeta: x.cobros.tarjeta - x.devoluciones.tarjeta,
    fondoSiguiente: 0,
    observaciones: 'Corte de la prueba de pagos de caja',
  })
  revisar(
    r.s === 201 && r.j.diferencia.efectivo === 0 && r.j.resumen.pagosProveedor.lista.some((p) => p.referencia === 'Recibo 7'),
    `el corte resta el pago al proveedor y cuadra (${r.s})`,
  )

  // Ya en un corte cerrado: solo el gerente lo anula y el dinero regresa a la caja del turno nuevo
  r = await pedir(V, 'POST', `${url}/pagos/${P2}/anular`, { motivo: 'Se equivocó de cuenta' })
  revisar(r.s === 403, `el vendedor no anula un pago de un corte cerrado (${r.s})`)
  r = await pedir(G, 'POST', `${url}/pagos/${P2}/anular`, { motivo: 'Se equivocó de cuenta' })
  revisar(r.s === 200, 'el gerente sí lo anula')
  t = await turno()
  revisar(t.resumen.reintegros.total === 120 && t.resumen.pagosProveedor.total === 0, 'el turno nuevo lo cuenta como reintegro de $120')
}
