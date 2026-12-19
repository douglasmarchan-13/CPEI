/** Editar el catálogo: solo el gerente; dar de baja escuelas, prendas y artículos; renombrar prendas */
import { entrar, pedir, revisar } from './util.mjs'

export async function probarCatalogo() {
  console.log('\nEditar el catálogo')
  const G = await entrar('gerente@cpei.test')
  const V = await entrar('vendedor@cpei.test')

  // Escuela y prenda propias de esta prueba, para no tocar las de los demás
  let r = await pedir(G, 'POST', '/escuelas', { clave: 'e2e-cat', nombre: 'Escuela Catálogo E2E', corto: 'Cat E2E' })
  revisar(r.s === 201, `el gerente da de alta una escuela (${r.s})`)
  r = await pedir(G, 'POST', '/prendas', { clave: 'e2e-chaleco', nombre: 'Chaleco E2E', aumentoPorTalla: 10 })
  revisar(r.s === 201, `alta de prenda (${r.s})`)
  r = await pedir(G, 'POST', '/inventario', { escuela: 'e2e-cat', prenda: 'e2e-chaleco', precio: 200 })
  revisar(r.s === 201, `alta del artículo (${r.s})`)
  const item = r.j.id
  const pedido = (extra) =>
    pedir(V, 'POST', '/pedidos', {
      escuela: 'e2e-cat',
      lineas: [{ prenda: 'e2e-chaleco', talla: 6, cantidad: 1 }],
      alumno: 'Alumno Catálogo',
      tutor: 'Tutor Catálogo',
      parentesco: 'Mamá',
      ...extra,
    })

  // Permisos
  r = await pedir(V, 'PATCH', '/escuelas/e2e-cat', { nombre: 'Del vendedor' })
  revisar(r.s === 403, `el vendedor no edita escuelas (${r.s})`)
  r = await pedir(V, 'PATCH', '/prendas/e2e-chaleco', { aumentoPorTalla: 0 })
  revisar(r.s === 403, `el vendedor no edita prendas (${r.s})`)
  r = await pedir(V, 'PATCH', `/inventario/${item}`, { precio: 1 })
  revisar(r.s === 403, `el vendedor no cambia precios (${r.s})`)

  // Precio nuevo: solo para los pedidos de aquí en adelante
  r = await pedido()
  revisar(r.s === 201 && r.j.pedido.items[0].precioUnitario === 210, `pedido con el precio de antes (${r.s})`)
  const P1 = r.j.pedidoId
  r = await pedir(G, 'PATCH', `/inventario/${item}`, { precio: 250 })
  revisar(r.s === 200 && r.j.precio === 250, 'el gerente cambia el precio')
  r = await pedir(G, 'GET', `/pedidos/${P1}`)
  revisar(r.j.items[0].precioUnitario === 210, 'el pedido ya levantado conserva su precio')

  // Renombrar la prenda también cambia el nombre en sus pedidos
  r = await pedir(G, 'PATCH', '/prendas/e2e-chaleco', { nombre: 'Chaleco escolar E2E' })
  revisar(r.s === 200 && r.j.nombre === 'Chaleco escolar E2E', 'el gerente renombra la prenda')
  r = await pedir(G, 'GET', `/pedidos/${P1}`)
  revisar(r.j.items[0].prenda === 'Chaleco escolar E2E', 'el pedido muestra el nombre nuevo')
  r = await pedir(G, 'GET', '/datos?escuela=e2e-cat')
  revisar(r.j.inventario.find((i) => i.id === item)?.prenda === 'Chaleco escolar E2E', 'el inventario muestra el nombre nuevo')

  // Escuela con pedidos pendientes: no se da de baja
  r = await pedir(G, 'PATCH', '/escuelas/e2e-cat', { activa: false })
  revisar(r.s === 409 && /pedido/.test(r.j.message), `no se da de baja una escuela con pedidos pendientes (${r.s})`)
  r = await pedir(G, 'POST', `/pedidos/${P1}/cancelar`, { motivo: 'Prueba de catálogo' })
  revisar(r.s === 200, 'se cancela el pedido pendiente')
  r = await pedir(G, 'PATCH', '/escuelas/e2e-cat', { activa: false, corto: 'Cat E2E baja' })
  revisar(r.s === 200 && r.j.activa === false && r.j.corto === 'Cat E2E baja', 'sin pendientes, la escuela se da de baja')
  r = await pedido()
  revisar(r.s === 400, `no se levantan pedidos en una escuela dada de baja (${r.s})`)
  r = await pedir(G, 'GET', '/datos')
  revisar(r.j.catalogo.escuelas.find((e) => e.id === 'e2e-cat')?.activa === false, '/datos trae la escuela como dada de baja')
  r = await pedir(G, 'PATCH', '/escuelas/e2e-cat', { activa: true })
  revisar(r.s === 200 && r.j.activa === true, 'la escuela se vuelve a activar')

  // Prenda dada de baja: no se vende
  r = await pedir(G, 'PATCH', '/prendas/e2e-chaleco', { activa: false })
  revisar(r.s === 200 && r.j.activa === false, 'la prenda se da de baja')
  r = await pedido()
  revisar(r.s === 400, `no se vende una prenda dada de baja (${r.s})`)
  await pedir(G, 'PATCH', '/prendas/e2e-chaleco', { activa: true })

  // Artículo dado de baja: no se vende y la pantalla lo sabe
  r = await pedir(G, 'PATCH', `/inventario/${item}`, { activo: false })
  revisar(r.s === 200, 'el artículo se da de baja')
  r = await pedido()
  revisar(r.s === 400, `no se vende un artículo dado de baja (${r.s})`)
  r = await pedir(G, 'GET', '/datos?escuela=e2e-cat')
  revisar(r.j.inventario.find((i) => i.id === item)?.activo === false, '/datos marca el artículo dado de baja')
  r = await pedir(G, 'PATCH', `/inventario/${item}`, { activo: true })
  r = await pedido()
  revisar(r.s === 201 && r.j.pedido.items[0].precioUnitario === 260, `reactivado, se vende con el precio nuevo (${r.s})`)
  await pedir(G, 'POST', `/pedidos/${r.j.pedidoId}/cancelar`, { motivo: 'Limpieza de la prueba' })
}
