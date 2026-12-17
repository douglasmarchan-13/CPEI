/// <reference types="vitest/globals" />
import { clabeValida, digitoControlClabe } from './clabe'

describe('CLABE', () => {
  it('calcula el dígito de control', () => {
    expect(digitoControlClabe('00201007777777777')).toBe(1)
  })

  it('acepta una CLABE correcta', () => {
    expect(clabeValida('002010077777777771')).toBe(true)
  })

  it('rechaza un dígito mal capturado o dos dígitos cambiados de lugar', () => {
    expect(clabeValida('002010077777777772')).toBe(false)
    expect(clabeValida('002010077777777717')).toBe(false)
    expect(clabeValida('020010077777777771')).toBe(false)
  })

  it('rechaza lo que no son 18 dígitos', () => {
    expect(clabeValida('00201007777777777')).toBe(false)
    expect(clabeValida('00201007777777777a')).toBe(false)
    expect(clabeValida('')).toBe(false)
  })
})
