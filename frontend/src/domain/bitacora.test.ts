import { describe, expect, it } from 'vitest'
import { nombreCampo, textoCambio, valorCambio } from './bitacora'

describe('bitácora: cómo se leen los cambios', () => {
  it('dinero, sí/no, fechas, roles y vacíos', () => {
    expect(textoCambio({ campo: 'precio', antes: 200, despues: 250.5 })).toBe('Precio T4: $200 → $250.50')
    expect(textoCambio({ campo: 'activo', antes: true, despues: false })).toBe('A la venta: Sí → No')
    expect(textoCambio({ campo: 'minimo', antes: null, despues: 6 })).toBe('Mínimo por talla: — → 6')
    expect(textoCambio({ campo: 'rol', antes: 'vendedor', despues: 'gerente' })).toBe('Rol: Vendedor → Gerente')
    expect(valorCambio('vence', new Date(2026, 11, 18, 12).toISOString())).toBe('18 dic 2026')
    expect(valorCambio('rfc', '')).toBe('—')
  })

  it('campos sin nombre conocido se muestran tal cual', () => {
    expect(nombreCampo('otroCampo')).toBe('otroCampo')
    expect(valorCambio('otroCampo', { a: 1 })).toBe('{"a":1}')
  })
})
