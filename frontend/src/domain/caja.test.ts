import { describe, expect, it } from 'vitest'
import { cuadrarCaja, efectivoDelSistema, type ResumenTurno } from './caja'

const cobros = { cantidad: 2, total: 700, efectivo: 500, transferencia: 200, tarjeta: 0, lista: [] }
const pago = {
  cuenta: 'CP-1',
  proveedor: 'Telas',
  concepto: 'Tela',
  monto: 150,
  fecha: '2026-12-17T16:00:00Z',
  referencia: null,
  usuario: 'Ana',
}
const declaracion = { fondoInicial: 300, efectivo: 0, transferencia: 200, tarjeta: 0, salidas: [], fondoSiguiente: 0 }

describe('Corte de caja con pagos a proveedores', () => {
  const r: Pick<ResumenTurno, 'cobros' | 'devoluciones' | 'pagosProveedor' | 'reintegros'> = {
    cobros,
    pagosProveedor: { cantidad: 1, total: 150, lista: [pago] },
    reintegros: { cantidad: 1, total: 40, lista: [{ ...pago, monto: 40, anuladoEn: '2026-12-17T17:00:00Z', motivo: 'Error' }] },
  }

  it('resta lo pagado a proveedores con efectivo de la caja y suma los reintegros', () => {
    // 300 de fondo + 500 cobrado − 150 a proveedores + 40 de reintegro
    expect(efectivoDelSistema(r, 300)).toBe(690)
    const c = cuadrarCaja(r, { ...declaracion, efectivo: 640, salidas: [{ concepto: 'Garrafón', monto: 50 }] })
    expect(c).toMatchObject({ pagosProveedor: 150, reintegros: 40, cuadra: true })
    expect(c.esperado.efectivo).toBe(640)
  })

  it('los cortes viejos sin pagos a proveedores cuadran igual que antes', () => {
    expect(cuadrarCaja({ cobros }, { ...declaracion, efectivo: 800 }).cuadra).toBe(true)
  })
})
