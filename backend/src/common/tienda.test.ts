import { describe, expect, it } from 'vitest'
import { RFC, limpiarRfc } from './tienda'

describe('RFC de la tienda', () => {
  it('quita el prefijo, espacios y guiones y lo pasa a mayúsculas', () => {
    expect(limpiarRfc('RFC: mavd 850312-ab4')).toBe('MAVD850312AB4')
    expect(limpiarRfc('rfc mavd850312ab4')).toBe('MAVD850312AB4')
    expect(limpiarRfc('  ')).toBe('')
  })

  it('acepta persona física, moral o vacío', () => {
    expect(RFC.test('MAVD850312AB4')).toBe(true)
    expect(RFC.test('TPR120815KP3')).toBe(true)
    expect(RFC.test('')).toBe(true)
    expect(RFC.test('ABC')).toBe(false)
    expect(RFC.test('MAVD85031AB4')).toBe(false)
  })
})
