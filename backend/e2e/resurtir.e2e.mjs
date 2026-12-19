/** Aviso de poco inventario: mínimo de la tienda y de cada artículo, con piezas libres */
import { entrar, pedir, revisar } from './util.mjs'

export async function probarResurtir() {
  console.log('\nAviso de poco inventario')
  const G = await entrar('gerente@cpei.test')
  const V = await entrar('vendedor@cpei.test')
  const antes = (await pedir(G, 'GET', '/empresa')).j
  revisar(Number.isInteger(antes.minimoExistencias), `la tienda trae su mínimo (${antes.minimoExistencias})`)

  // Mínimo de la tienda: solo el gerente, entero entre 0 y 999
  for (const malo of [-1, 1000, 1.5, 'tres']) {
    const r = await pedir(G, 'PATCH', '/empresa', { minimoExistencias: malo })
    revisar(r.s === 400, `mínimo de la tienda ${JSON.stringify(malo)} rechazado (${r.s})`)
  }
  let r = await pedir(V, 'PATCH', '/empresa', { minimoExistencias: 5 })
  revisar(r.s === 403, `el vendedor no cambia el mínimo de la tienda (${r.s})`)

  // Un artículo con alguna talla con piezas libres
  const items = (await pedir(G, 'GET', '/inventario')).j
  const item = items.find((i) => Object.values(i.disponible).some((n) => n >= 2))
  revisar(!!item, 'hay un artículo con piezas libres para probar')
  const talla = Object.keys(item.disponible).find((t) => item.disponible[t] >= 2)
  const libres = item.disponible[talla]
  const escuela = item.escuela

  // Mínimo propio del artículo
  r = await pedir(G, 'PATCH', `/inventario/${item.id}`, { minimo: libres })
  revisar(
    r.s === 200 && r.j.minimo === libres && r.j.minimoAplicado === libres && r.j.tallasConPocas.includes(Number(talla)),
    `con mínimo = piezas libres (${libres}) la talla ${talla} queda por resurtir (${r.s})`,
  )
  r = await pedir(G, 'PATCH', `/inventario/${item.id}`, { minimo: libres - 1 })
  revisar(r.s === 200 && !r.j.tallasConPocas.includes(Number(talla)), `con mínimo ${libres - 1} ya no (${r.s})`)
  r = await pedir(G, 'PATCH', `/inventario/${item.id}`, { minimo: 1000 })
  revisar(r.s === 400, `mínimo del artículo fuera de rango rechazado (${r.s})`)
  r = await pedir(V, 'PATCH', `/inventario/${item.id}`, { minimo: 2 })
  revisar(r.s === 403, `el vendedor no cambia el mínimo del artículo (${r.s})`)
  r = await pedir(V, 'GET', `/datos?escuela=${escuela}`)
  revisar(r.j.inventario.find((i) => i.id === item.id)?.minimo === libres - 1, '/datos trae el mínimo del artículo')

  // Sin mínimo propio usa el de la tienda
  r = await pedir(G, 'PATCH', `/inventario/${item.id}`, { minimo: null })
  revisar(r.s === 200 && r.j.minimo === null && r.j.minimoAplicado === antes.minimoExistencias, `vacío = el de la tienda (${r.s})`)

  // El conteo por escuela del selector sigue al mínimo de la tienda
  const porResurtir = async () => (await pedir(V, 'GET', `/datos?escuela=${escuela}`)).j.catalogo.escuelas.find((e) => e.id === escuela)
  r = await pedir(G, 'PATCH', '/empresa', { minimoExistencias: 999 })
  revisar(r.s === 200 && r.j.minimoExistencias === 999, `el gerente cambia el mínimo de la tienda (${r.s})`)
  const conTodo = (await porResurtir()).porResurtir
  const aLaVenta = items.filter((i) => i.escuela === escuela && i.activo).length
  revisar(
    conTodo === aLaVenta * 6,
    `con mínimo 999 todas las tallas a la venta de la escuela quedan por resurtir (${conTodo} de ${aLaVenta * 6})`,
  )
  r = await pedir(G, 'GET', `/inventario/${item.id}`)
  revisar(r.j.tallasConPocas.length === 6, 'y el artículo sin mínimo propio usa el de la tienda')
  await pedir(G, 'PATCH', '/empresa', { minimoExistencias: 0 })
  const sinStock = (await porResurtir()).porResurtir
  revisar(sinStock < conTodo, `con mínimo 0 solo cuentan las tallas sin piezas libres (${sinStock})`)

  r = await pedir(G, 'PATCH', '/empresa', { minimoExistencias: antes.minimoExistencias })
  revisar(r.s === 200, `se deja el mínimo como estaba (${r.s})`)
}
