import { ahoraAlSegundo, generarPassword, hashPassword, verificarPassword } from './passwords'

describe('contraseñas', () => {
  it('genera contraseñas temporales fáciles de dictar y distintas cada vez', () => {
    const vistas = new Set<string>()
    for (let i = 0; i < 200; i++) {
      const p = generarPassword()
      expect(p).toMatch(/^[A-HJ-NP-Za-km-z]{4}-[2-9]{4}-[A-HJ-NP-Za-km-z]{4}$/)
      // Sin caracteres que se confunden al dictar: 0 O 1 l I
      expect(p).not.toMatch(/[0O1lI]/)
      vistas.add(p)
    }
    expect(vistas.size).toBe(200)
  })

  it('la contraseña generada cumple el mínimo de 8 caracteres y se puede verificar', async () => {
    const p = generarPassword()
    expect(p.length).toBeGreaterThanOrEqual(8)
    const hash = await hashPassword(p)
    expect(await verificarPassword(p, hash)).toBe(true)
    expect(await verificarPassword(`${p}x`, hash)).toBe(false)
  })

  it('ahoraAlSegundo no deja milisegundos (el token se emite con iat en segundos)', () => {
    expect(ahoraAlSegundo().getTime() % 1000).toBe(0)
  })
})
