/** Datos de la tienda (ticket y WhatsApp): solo el gerente; RFC limpio y validado */
import { entrar, pedir, revisar } from './util.mjs'

export async function probarTienda() {
  console.log('\nDatos de la tienda')
  const G = await entrar('gerente@cpei.test')
  const V = await entrar('vendedor@cpei.test')
  const antes = (await pedir(G, 'GET', '/empresa')).j

  let r = await pedir(V, 'GET', '/empresa')
  revisar(r.s === 200, `el vendedor ve los datos de la tienda (${r.s})`)
  r = await pedir(V, 'PATCH', '/empresa', { nombre: 'Del vendedor' })
  revisar(r.s === 403, `el vendedor no los cambia (${r.s})`)
  r = await pedir(G, 'PATCH', '/empresa', { nombre: '   ' })
  revisar(r.s === 400, `el nombre no puede quedar en blanco (${r.s})`)
  r = await pedir(G, 'PATCH', '/empresa', { rfc: 'ABC123' })
  revisar(r.s === 400 && /RFC/.test(JSON.stringify(r.j)), `RFC mal formado rechazado (${r.s})`)
  r = await pedir(G, 'PATCH', '/empresa', { zonaHoraria: 'Marte/Olympus' })
  revisar(r.s === 400, `zona horaria inexistente rechazada (${r.s})`)
  r = await pedir(G, 'PATCH', '/empresa', { id: 'otra', nombre: 'X' })
  revisar(r.s === 400, `no acepta campos de más (${r.s})`)

  r = await pedir(G, 'PATCH', '/empresa', {
    nombre: '  Uniformes  E2E ',
    direccion: ' Calle   Falsa 123 ',
    telefono: '442 000 1111',
    rfc: 'rfc: mavd 850312-ab4',
  })
  revisar(
    r.s === 200 && r.j.nombre === 'Uniformes  E2E' && r.j.direccion === 'Calle Falsa 123' && r.j.rfc === 'MAVD850312AB4',
    `el gerente guarda y se limpian los datos (${r.s})`,
  )
  r = await pedir(V, 'GET', '/datos')
  revisar(r.j.catalogo?.tienda?.telefono === '442 000 1111', '/datos trae los datos nuevos para el ticket')
  r = await pedir(G, 'PATCH', '/empresa', { rfc: '' })
  revisar(r.s === 200 && r.j.rfc === '', 'el RFC se puede borrar')

  r = await pedir(G, 'PATCH', '/empresa', {
    nombre: antes.nombre,
    direccion: antes.direccion,
    telefono: antes.telefono,
    rfc: antes.rfc,
    zonaHoraria: antes.zonaHoraria,
  })
  revisar(r.s === 200, `se dejan los datos como estaban (${r.s})`)
}
