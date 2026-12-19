/** Proveedores: solo el gerente cambia datos bancarios; la CLABE se valida; nada se sobrescribe al capturar */
import { entrar, pedir, revisar } from './util.mjs'

export async function probarProveedores() {
  console.log('\nProveedores')
  const G = await entrar('gerente@cpei.test')
  const V = await entrar('vendedor@cpei.test')
  const cuenta = (proveedor, extra) => ({
    proveedor,
    tipo: 'Telas',
    concepto: 'Tela azul',
    monto: 100,
    compra: '2026-12-17',
    vence: '2026-12-30',
    ...extra,
  })

  let r = await pedir(V, 'POST', '/proveedores', { nombre: 'Proveedor del Vendedor' })
  revisar(r.s === 403, `el vendedor no da de alta proveedores (${r.s})`)
  r = await pedir(G, 'POST', '/proveedores', { nombre: 'Telas E2E', clabe: '002010077777777772' })
  revisar(r.s === 400 && /CLABE/.test(JSON.stringify(r.j)), `CLABE con dígito de control incorrecto rechazada (${r.s})`)
  r = await pedir(G, 'POST', '/proveedores', { nombre: 'Telas E2E', rfc: 'ABC' })
  revisar(r.s === 400, `RFC mal formado rechazado (${r.s})`)

  r = await pedir(G, 'POST', '/proveedores', {
    nombre: 'Telas E2E',
    contacto: 'Ana',
    tel: '442 183 7265',
    rfc: 'tpr 120815kp3',
    banco: 'Banamex',
    clabe: '0020 1007 7777 7777 71',
    credito: '30 días',
  })
  revisar(
    r.s === 201 && r.j.clabe === '002010077777777771' && r.j.tel === '4421837265' && r.j.rfc === 'TPR120815KP3',
    `el gerente da de alta y se limpian CLABE, teléfono y RFC (${r.s})`,
  )
  const id = r.j.id

  r = await pedir(V, 'PATCH', `/proveedores/${id}`, { clabe: '012180001234567897' })
  revisar(r.s === 403, `el vendedor no cambia la CLABE (${r.s})`)
  r = await pedir(V, 'POST', '/cuentas', cuenta('Telas E2E', { info: { clabe: '012180001234567897' } }))
  revisar(r.s === 400, `una cuenta no puede colar datos bancarios (${r.s})`)
  r = await pedir(V, 'POST', '/cuentas', cuenta('Telas E2E', { info: { contacto: 'Otro', tel: '5512345678' } }))
  revisar(
    r.s === 201 && r.j.info?.contacto === 'Ana' && r.j.info?.tel === '4421837265' && r.j.info?.clabe === '002010077777777771',
    'capturar una cuenta no sobrescribe el contacto del proveedor',
  )
  r = await pedir(V, 'POST', '/cuentas', cuenta('Bordados E2E', { tipo: 'Bordado', info: { contacto: 'Luis', tel: '5512345678' } }))
  revisar(r.s === 201 && r.j.info?.contacto === 'Luis' && !r.j.info?.clabe, 'el vendedor da de alta un proveedor nuevo solo con contacto')

  r = await pedir(G, 'PATCH', `/proveedores/${id}`, { activo: false, clabe: '' })
  revisar(r.s === 200 && r.j.activo === false && !r.j.clabe, 'el gerente desactiva y borra la CLABE')
  r = await pedir(G, 'GET', '/datos')
  revisar(
    r.j.catalogo?.proveedores?.some((p) => p.nombre === 'Telas E2E' && p.activo === false),
    '/datos trae el catálogo real de proveedores',
  )
  r = await pedir(G, 'GET', '/proveedores')
  revisar(r.j.find?.((p) => p.nombre === 'Telas E2E')?.pendiente === 100, 'el listado trae lo que se debe')
}
