/// <reference types="vitest/globals" />
import { leerConfiguracion } from './config'

const base = { DATABASE_URL: 'postgresql://x', JWT_SECRET: 'un-secreto-de-prueba-de-mas-de-32-caracteres' }

describe('configuración', () => {
  it('en desarrollo publica Swagger y no confía en proxies', () => {
    const c = leerConfiguracion(base)
    expect(c).toMatchObject({ produccion: false, docsPublicas: true, proxies: 0 })
  })

  it('en producción oculta Swagger y confía en el proxy de Render', () => {
    const c = leerConfiguracion({ ...base, NODE_ENV: 'production' })
    expect(c).toMatchObject({ produccion: true, docsPublicas: false, proxies: 1 })
  })

  it('API_DOCS y TRUST_PROXY se pueden forzar', () => {
    const c = leerConfiguracion({ ...base, NODE_ENV: 'production', API_DOCS: 'true', TRUST_PROXY: '2' })
    expect(c).toMatchObject({ docsPublicas: true, proxies: 2 })
  })

  it('rechaza valores que no se entienden', () => {
    expect(() => leerConfiguracion({ ...base, API_DOCS: 'quizá' })).toThrow(/API_DOCS/)
    expect(() => leerConfiguracion({ ...base, TRUST_PROXY: '-1' })).toThrow(/TRUST_PROXY/)
  })
})
