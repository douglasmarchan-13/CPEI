/**
 * Bitácora de auditoría: todo lo que cambian las demás pruebas queda anotado,
 * solo lo ve el gerente de esa empresa y nunca guarda contraseñas.
 * Va al final: revisa lo que dejaron las otras pruebas.
 */
import { entrar, pedir, revisar } from './util.mjs'

const todas = async (token, consulta = '') => {
  const lista = []
  let siguiente = null
  do {
    const r = await pedir(token, 'GET', `/bitacora?limite=500${consulta}${siguiente ? `&antesDe=${siguiente}` : ''}`)
    if (r.s !== 200) throw new Error(`GET /bitacora: ${r.s}`)
    lista.push(...r.j.entradas)
    siguiente = r.j.siguiente
  } while (siguiente)
  return lista
}

export async function probarBitacora() {
  console.log('\nBitácora de auditoría')
  const GA = await entrar('gerente@cpei.test')
  const VA = await entrar('vendedor@cpei.test')

  let r = await pedir(VA, 'GET', '/bitacora')
  revisar(r.s === 403, `el vendedor no ve la bitácora (${r.s})`)

  // Un ajuste de inventario (ida y vuelta) para revisar que se anote
  const item = (await pedir(GA, 'GET', '/inventario')).j[0]
  const n = item.stock[8]
  r = await pedir(VA, 'POST', `/inventario/${item.id}/ajustes`, { conteo: { 8: n + 1 }, motivo: 'Conteo E2E' })
  revisar(r.s === 201, `el vendedor ajusta el inventario (${r.s})`)
  await pedir(VA, 'POST', `/inventario/${item.id}/ajustes`, { conteo: { 8: n }, motivo: 'Conteo E2E (regreso)' })

  const a = await todas(GA)
  revisar(a.length > 50, `quedó anotado lo que hicieron las pruebas (${a.length} entradas)`)
  const con = (texto) => a.find((e) => e.resumen.includes(texto))
  for (const texto of [
    'Levantó el pedido',
    'Cobró el abono',
    'Anuló el recibo',
    'Canceló el pedido',
    'Registró la compra',
    'Registró un pago',
    'Anuló un pago',
    'Cerró la caja',
    'Ajustó el inventario',
    'Cambió los datos de la tienda',
  ]) {
    revisar(!!con(texto), `se anota: ${texto}`)
  }
  const sinFrase = a.filter((e) => e.categoria === 'otros')
  revisar(!sinFrase.length, `toda acción tiene su frase (${sinFrase.map((e) => e.accion).join(', ') || 'ninguna sin frase'})`)
  revisar(
    a.every((e) => e.usuario && e.fecha && e.accion),
    'cada entrada tiene quién, cuándo y qué',
  )

  // Antes → después en las ediciones
  const minimo = a.find((e) => e.accion === 'PATCH /inventario/:clave' && e.cambios.some((c) => c.campo === 'minimo'))
  revisar(!!minimo, 'una edición guarda qué campo cambió')
  const c = minimo?.cambios.find((x) => x.campo === 'minimo')
  revisar(c && c.antes !== c.despues, `con su valor de antes y de después (${JSON.stringify(c)})`)

  // Lo que falla no se anota
  const total = a.length
  r = await pedir(GA, 'PATCH', '/empresa', { nombre: '   ' })
  revisar(r.s === 400, 'una edición rechazada…')
  revisar((await pedir(GA, 'GET', '/bitacora?limite=1')).j.entradas[0].id === a[0].id, '…no se anota')

  // Lo que sí funciona se anota en seguida, con quién lo hizo
  const antes = (await pedir(GA, 'GET', '/empresa')).j
  r = await pedir(GA, 'PATCH', '/empresa', { telefono: '442 999 0000' })
  const nueva = (await pedir(GA, 'GET', '/bitacora?limite=1')).j.entradas[0]
  revisar(
    r.s === 200 &&
      nueva.accion === 'PATCH /empresa' &&
      nueva.usuario === 'Gerente' &&
      nueva.cambios.some((x) => x.campo === 'telefono' && x.despues === '442 999 0000'),
    'el cambio queda anotado al momento, con el teléfono de antes y el nuevo',
  )
  await pedir(GA, 'PATCH', '/empresa', { telefono: antes.telefono })

  // Filtros y páginas
  const ventas = (await pedir(GA, 'GET', '/bitacora?categoria=ventas&limite=500')).j.entradas
  revisar(ventas.length > 0 && ventas.every((e) => e.categoria === 'ventas'), `filtra por categoría (${ventas.length} de ventas)`)
  const p1 = (await pedir(GA, 'GET', '/bitacora?limite=3')).j
  const p2 = (await pedir(GA, 'GET', `/bitacora?limite=3&antesDe=${p1.siguiente}`)).j
  revisar(
    p1.entradas.length === 3 && p2.entradas.length === 3 && p2.entradas[0].id < p1.entradas[2].id,
    'se pide de página en página, de lo más reciente a lo más antiguo',
  )
  const busca = (await pedir(GA, 'GET', '/bitacora?buscar=anul%C3%B3%20el%20recibo')).j.entradas
  revisar(busca.length > 0 && busca.every((e) => /anuló el recibo/i.test(e.resumen)), `busca en lo que pasó (${busca.length})`)
  const vendedor = a.find((e) => e.usuario === 'Mostrador')?.usuarioId
  const delVendedor = (await pedir(GA, 'GET', `/bitacora?usuario=${vendedor}&limite=500`)).j.entradas
  revisar(!!vendedor && delVendedor.length > 0 && delVendedor.every((e) => e.usuarioId === vendedor), 'filtra por usuario')
  r = await pedir(GA, 'GET', '/bitacora?categoria=nada')
  revisar(r.s === 400, `categoría inexistente rechazada (${r.s})`)

  // Cada empresa ve solo lo suyo, y nunca se guardan contraseñas.
  // La prueba de aislamiento deja la empresa B desactivada: se reactiva para entrar con su gerente
  const ADMIN = await entrar('superadmin@cpei.test')
  const empresas = (await pedir(ADMIN, 'GET', '/admin/empresas')).j
  const empresaB = (Array.isArray(empresas) ? empresas : empresas.empresas ?? []).find((e) => e.nombre.includes('AISLADO-E2E'))
  await pedir(ADMIN, 'PATCH', `/admin/empresas/${empresaB.id}`, { activa: true })
  const GB = await entrar('gerente.b@e2e.test', 'Nueva-Gerente-B-2026')
  const b = await todas(GB)
  revisar(
    b.some((e) => e.resumen.includes('Dio de alta al usuario Vendedor AISLADO-E2E')),
    'la empresa B ve lo que hizo su gerente',
  )
  revisar(!a.some((e) => e.resumen.includes('AISLADO-E2E')), 'la empresa A no ve nada de la empresa B')
  revisar(!b.some((e) => a.some((x) => x.id === e.id)), 'ninguna entrada se comparte')
  const texto = JSON.stringify([...a, ...b])
  revisar(!texto.includes('Temporal-VB-2026') && !texto.includes('Nueva-Gerente-B-2026') && !/"password"/i.test(texto), 'ninguna contraseña queda en la bitácora')
}
