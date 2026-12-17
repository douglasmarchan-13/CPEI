/**
 * Utilidades para las pruebas de punta a punta: hablan con una API real
 * levantada sobre una base de prueba con database/schema.sql + seed.sql.
 * NUNCA las corras contra la base de producción: crean y cancelan datos.
 */

export const API = (process.env.E2E_API_URL ?? 'http://localhost:3999/api').replace(/\/$/, '')

let fallas = 0

export function revisar(condicion, mensaje) {
  console.log(`${condicion ? '  ✔' : '  ✘'} ${mensaje}`)
  if (!condicion) fallas++
}

export const totalFallas = () => fallas

export async function pedir(token, metodo, ruta, cuerpo) {
  const r = await fetch(API + ruta, {
    method: metodo,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  })
  const texto = await r.text()
  let json
  try {
    json = JSON.parse(texto)
  } catch {
    json = texto
  }
  return { s: r.status, j: json }
}

/** Usuarios de database/seed.sql */
export async function entrar(email) {
  const r = await pedir(null, 'POST', '/auth/login', { email, password: 'Cpei2026!' })
  if (!r.j?.token) throw new Error(`No se pudo iniciar sesión con ${email}: ${r.s} ${JSON.stringify(r.j)}`)
  return r.j.token
}

/** Espera a que la API responda (hasta 30 s) */
export async function esperarApi() {
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(`${API}/salud`)).ok) return
    } catch {
      // todavía arrancando
    }
    await new Promise((r) => setTimeout(r, 500))
  }
  throw new Error(`La API no respondió en ${API}/salud`)
}
