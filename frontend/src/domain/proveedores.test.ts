import { describe, expect, it } from 'vitest'
import { bancoDeClabe, clabeValida, errorClabe } from './clabe'
import { contactoDe, deudaPorProveedor, nombresDeProveedores } from './proveedores'
import type { CuentaPorPagar, Proveedor } from './tipos'

const cuenta = (proveedor: string, monto: number, pagado = false): CuentaPorPagar => ({
  id: `CP-${proveedor}-${monto}`,
  proveedor,
  tipo: 'Telas',
  concepto: 'Tela',
  factura: 'S/N',
  monto,
  compra: '2026-12-01',
  vence: '2026-12-30',
  pagado,
})

const catalogo: Proveedor[] = [
  { id: '1', nombre: 'Textiles Norte', activo: true, clabe: '002010077777777771' },
  { id: '2', nombre: 'Hilos Viejos', activo: false },
]

describe('CLABE', () => {
  it('valida el dígito de control', () => {
    expect(clabeValida('002010077777777771')).toBe(true)
    expect(clabeValida('002010077777777772')).toBe(false)
  })

  it('explica el error mientras se escribe', () => {
    expect(errorClabe('')).toBe('')
    expect(errorClabe('0020')).toBe('Faltan 14 dígitos.')
    expect(errorClabe('002010077777777772')).toMatch(/no coincide/)
    expect(errorClabe('002010077777777771')).toBe('')
  })

  it('sugiere el banco por los 3 primeros dígitos', () => {
    expect(bancoDeClabe('002010077777777771')).toBe('Banamex')
    expect(bancoDeClabe('999010077777777771')).toBeUndefined()
  })
})

describe('proveedores', () => {
  it('ofrece los activos del catálogo y los de cuentas viejas, no los desactivados', () => {
    const cuentas = [cuenta('Hilos Viejos', 100), cuenta('Maquila Sin Alta', 50)]
    expect(nombresDeProveedores(cuentas, catalogo)).toEqual(['Maquila Sin Alta', 'Textiles Norte'])
  })

  it('el contacto sale solo de lo que manda el servidor', () => {
    expect(contactoDe(cuenta('Desconocido', 10))).toEqual({})
    expect(contactoDe({ ...cuenta('Textiles Norte', 10), info: { banco: 'Banamex' } })).toEqual({ banco: 'Banamex' })
  })

  it('suma lo pendiente por proveedor', () => {
    const d = deudaPorProveedor([cuenta('A', 100), cuenta('A', 50, true), cuenta('B', 30)])
    expect(d.get('A')).toEqual({ pendiente: 100, cuentas: 2 })
    expect(d.get('B')).toEqual({ pendiente: 30, cuentas: 1 })
  })
})
