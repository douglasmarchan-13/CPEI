/**
 * Aislamiento entre empresas: ninguna tienda puede ver ni cambiar datos de otra.
 * Crea una segunda empresa (B) con la MISMA clave de escuela que la de prueba (A),
 * para que los folios y claves coincidan, y revisa ambos sentidos.
 */
import { entrar, pedir, primerAcceso, revisar } from './util.mjs'

const MARCA = 'AISLADO-E2E'
const CLABE_B = '002010077777777771'

/** El texto de la respuesta no debe tener nada de la otra empresa */
const limpio = (respuesta, prohibidos) => {
  const texto = JSON.stringify(respuesta.j)
  return respuesta.s === 200 && prohibidos.every((p) => !texto.includes(p))
}

export async function probarAislamiento() {
  console.log('\nAislamiento entre empresas')
  const ADMIN = await entrar('superadmin@cpei.test')
  const GA = await entrar('gerente@cpei.test')
  const VA = await entrar('vendedor@cpei.test')

  /* ---------- Empresa B con su gerente y su vendedor ---------- */
  let r = await pedir(ADMIN, 'POST', '/admin/empresas', {
    nombre: `Tienda ${MARCA}`,
    prendasBase: false,
    gerente: { modo: 'clave', nombre: `Gerente ${MARCA}`, email: 'gerente.b@e2e.test', password: 'Temporal-B-2026' },
  })
  revisar(r.s === 201, `el super admin crea la empresa B (${r.s})`)
  const empresaB = r.j.empresa.id
  const GB = await primerAcceso('gerente.b@e2e.test', 'Temporal-B-2026', 'Nueva-Gerente-B-2026')

  r = await pedir(GB, 'POST', '/usuarios', {
    nombre: `Vendedor ${MARCA}`,
    email: 'vendedor.b@e2e.test',
    password: 'Temporal-VB-2026',
    rol: 'vendedor',
  })
  revisar(r.s === 201, `el gerente B da de alta a su vendedor (${r.s})`)
  const vendedorB = r.j.usuario.id
  const VB = await primerAcceso('vendedor.b@e2e.test', 'Temporal-VB-2026', 'Nueva-Vendedor-B-2026')

  // Misma clave de escuela ('bj') y de prenda que la empresa A
  r = await pedir(GB, 'POST', '/escuelas', { clave: 'bj', nombre: `Escuela ${MARCA}`, corto: 'BJ-B' })
  revisar(r.s === 201, `B puede usar la misma clave de escuela que A (${r.s})`)
  r = await pedir(GB, 'POST', '/prendas', { clave: 'polo', nombre: `Playera ${MARCA}`, aumentoPorTalla: 0 })
  revisar(r.s === 201, `B puede usar la misma clave de prenda que A (${r.s})`)
  r = await pedir(GB, 'POST', '/inventario', { escuela: 'bj', prenda: 'polo', precio: 150 })
  revisar(r.s === 201, `B da de alta su inventario (${r.s})`)
  const itemB = r.j.id

  r = await pedir(GB, 'POST', '/proveedores', { nombre: `Proveedor ${MARCA}`, clabe: CLABE_B, banco: 'Banamex' })
  const proveedorB = r.j.id
  r = await pedir(GB, 'POST', '/cuentas', {
    proveedor: `Proveedor ${MARCA}`,
    tipo: 'Telas',
    concepto: `Tela ${MARCA}`,
    monto: 777,
    compra: '2026-12-17',
    vence: '2026-12-30',
  })
  const cuentaB = r.j.id

  r = await pedir(VB, 'POST', '/pedidos', {
    escuela: 'bj',
    lineas: [{ prenda: 'polo', talla: 8, cantidad: 1 }],
    alumno: `Alumno ${MARCA}`,
    tutor: `Mamá ${MARCA}`,
    parentesco: 'Mamá',
    tel: '5599887766',
    anticipo: 40,
    metodo: 'Efectivo',
  })
  revisar(r.s === 201, `el vendedor B levanta un pedido (${r.s})`)
  const pedidoB = r.j.pedidoId
  const reciboB = r.j.folio
  const clienteB = r.j.pedido.clienteId

  r = await pedir(GB, 'POST', '/invitaciones', { email: 'invitado.b@e2e.test', rol: 'vendedor' })
  const invitacionB = r.j.invitacion?.id ?? r.j.id

  const turnoB = (await pedir(GB, 'GET', '/caja/actual')).j
  r = await pedir(GB, 'POST', '/caja/cortes', {
    desde: turnoB.desde,
    fondoInicial: 0,
    efectivo: turnoB.resumen.cobros.efectivo,
    transferencia: 0,
    tarjeta: 0,
    fondoSiguiente: 0,
  })
  const corteB = r.j.folio
  revisar(
    Boolean(proveedorB && cuentaB && clienteB && invitacionB && corteB && itemB),
    'B tiene proveedor, cuenta, cliente, invitación, corte e inventario',
  )

  const deB = [MARCA, proveedorB, clienteB, vendedorB, invitacionB, empresaB, CLABE_B, '5599887766']

  /* ---------- A no ve nada de B en ningún listado ---------- */
  for (const [token, quien] of [
    [GA, 'gerente A'],
    [VA, 'vendedor A'],
  ]) {
    for (const ruta of [
      '/datos',
      '/pedidos',
      '/clientes',
      '/proveedores',
      '/cuentas',
      '/inventario',
      '/inventario/movimientos',
      '/recibos',
      '/compras',
      '/escuelas',
      '/prendas',
      '/caja/actual',
      '/caja/cortes',
      '/empresa',
    ]) {
      r = await pedir(token, 'GET', ruta)
      revisar(limpio(r, deB), `${quien}: GET ${ruta} sin datos de B (${r.s})`)
    }
  }
  for (const ruta of ['/usuarios', '/invitaciones', '/dashboard']) {
    r = await pedir(GA, 'GET', ruta)
    revisar(limpio(r, deB), `gerente A: GET ${ruta} sin datos de B (${r.s})`)
  }
  r = await pedir(GA, 'GET', `/dashboard?vendedor_id=${vendedorB}`)
  revisar(r.s === 404, `el dashboard de A no acepta un vendedor de B (${r.s})`)

  /* ---------- A no abre ni cambia lo de B por su id ---------- */
  const noExiste = async (metodo, ruta, cuerpo) => {
    const x = await pedir(GA, metodo, ruta, cuerpo)
    revisar(x.s === 404 || x.s === 400, `gerente A: ${metodo} ${ruta.replace(/[0-9a-f-]{36}/, ':idB')} → ${x.s}`)
  }
  await noExiste('GET', `/clientes/${clienteB}`)
  await noExiste('PATCH', `/clientes/${clienteB}`, { nombre: 'Hackeado' })
  await noExiste('PATCH', `/proveedores/${proveedorB}`, { clabe: '012180001234567897' })
  await noExiste('PATCH', `/usuarios/${vendedorB}`, { activo: false })
  await noExiste('POST', `/usuarios/${vendedorB}/restablecer-password`, { password: 'Hackeada-2026' })
  await noExiste('DELETE', `/invitaciones/${invitacionB}`)

  // Por folio: si coincide con un folio de A, A ve SU propio registro, nunca el de B
  for (const ruta of [
    `/pedidos/${pedidoB}`,
    `/recibos/${reciboB}`,
    `/cuentas/${cuentaB}`,
    `/inventario/${itemB}`,
    `/caja/cortes/${corteB}`,
  ]) {
    r = await pedir(GA, 'GET', ruta)
    revisar(r.s === 404 || limpio(r, deB), `gerente A: GET ${ruta} no devuelve el de B (${r.s})`)
  }

  /* ---------- Lo de B sigue intacto ---------- */
  r = await pedir(GB, 'GET', `/clientes/${clienteB}`)
  revisar(r.s === 200 && r.j.nombre === `Mamá ${MARCA}`, 'el cliente de B no cambió')
  r = await pedir(GB, 'GET', '/proveedores')
  revisar(r.j.find?.((p) => p.id === proveedorB)?.clabe === CLABE_B, 'la CLABE del proveedor de B no cambió')
  r = await pedir(GB, 'GET', '/usuarios')
  revisar(r.j.find?.((u) => u.id === vendedorB)?.activo === true, 'el vendedor de B sigue activo')
  r = await pedir(VB, 'GET', `/pedidos/${pedidoB}`)
  revisar(r.s === 200 && r.j.resumen.abonado === 40, 'el pedido de B no cambió')

  /* ---------- Y al revés: B no ve nada de A ---------- */
  const datosA = (await pedir(GA, 'GET', '/datos')).j
  const deA = [
    datosA.catalogo.tienda.nombre,
    ...datosA.catalogo.proveedores.map((p) => p.id),
    ...datosA.pedidos.slice(0, 5).map((p) => p.alumno),
  ]
  for (const ruta of [
    '/datos',
    '/pedidos',
    '/clientes',
    '/proveedores',
    '/cuentas',
    '/usuarios',
    '/recibos',
    '/dashboard',
    '/caja/cortes',
  ]) {
    r = await pedir(GB, 'GET', ruta)
    revisar(limpio(r, deA), `gerente B: GET ${ruta} sin datos de A (${r.s})`)
  }

  /* ---------- Roles y empresa desactivada ---------- */
  r = await pedir(ADMIN, 'GET', '/pedidos')
  revisar(r.s === 403, `el super admin no entra a la operación de las tiendas (${r.s})`)
  r = await pedir(VB, 'GET', '/usuarios')
  revisar(r.s === 403, `un vendedor no ve los usuarios (${r.s})`)
  r = await pedir(ADMIN, 'PATCH', `/admin/empresas/${empresaB}`, { activa: false })
  revisar(r.s === 200, 'el super admin desactiva la empresa B')
  r = await pedir(GB, 'GET', '/pedidos')
  revisar(r.s === 401, `con la empresa desactivada, su sesión deja de servir (${r.s})`)
  r = await pedir(GA, 'GET', '/pedidos')
  revisar(r.s === 200, 'la empresa A sigue funcionando')
}
