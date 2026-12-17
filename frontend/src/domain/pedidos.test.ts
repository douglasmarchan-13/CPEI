import { describe, expect, it } from 'vitest'
import { datosRecibo, estadoPago, excesoSobreAbonado, saldoPedido, todosLosRecibos, valorEntregado } from './pedidos'
import { apartadas } from './inventario'
import type { Datos } from './tipos'
import type { Pedido } from './tipos'

const pedido = (abonado: number, entregadas = 0): Pedido => ({
  id: 'P-1',
  alumno: 'A',
  tutor: 'T',
  parentesco: 'Mamá',
  tel: '0000000000',
  escuela: 'bj',
  grado: '1',
  fecha: '2026-11-13',
  items: [
    { prenda: 'Playera', talla: 8, cantidad: 2, precioUnitario: 200, entregadas, enTaller: 0 },
    { prenda: 'Falda', talla: 8, cantidad: 1, precioUnitario: 350, entregadas: 0, enTaller: 0 },
  ],
  abonos: abonado ? [{ folio: 'R-1', fecha: '2026-11-13', monto: abonado, metodo: 'Efectivo' }] : [],
  entregas: [],
})

describe('entregar más de lo abonado', () => {
  it('no hay exceso si lo entregado está cubierto por los abonos', () => {
    expect(excesoSobreAbonado(pedido(400), [2, 0])).toBe(0)
  })

  it('calcula el exceso incluyendo lo que ya se llevó antes', () => {
    const p = pedido(400, 1)
    expect(valorEntregado(p)).toBe(200)
    // ya se llevó $200 + hoy $200 + $350 = $750 contra $400 abonados
    expect(excesoSobreAbonado(p, [1, 1])).toBe(350)
  })

  it('sin abonos, cualquier entrega es exceso', () => {
    expect(excesoSobreAbonado(pedido(0), [0, 1])).toBe(350)
  })
})

describe('abonos anulados y pedidos cancelados', () => {
  const anulado = { fecha: '2026-11-14', motivo: 'Se capturó dos veces' }

  it('un abono anulado no cuenta para el saldo ni sale en los recibos', () => {
    const p = pedido(400)
    p.abonos.push({ folio: 'R-2', fecha: '2026-11-14', monto: 300, metodo: 'Efectivo', anulado })
    expect(saldoPedido(p)).toBe(350)
    expect(datosRecibo(p, 'R-2')).toBeNull()
    expect(todosLosRecibos([p]).map((r) => r.abono.folio)).toEqual(['R-1'])
  })

  it('un pedido cancelado no tiene saldo ni aparta inventario', () => {
    const p = { ...pedido(0), cancelado: anulado }
    expect(saldoPedido(p)).toBe(0)
    expect(estadoPago(p)).toBe('cancelado')
    const d = { pedidos: [p, pedido(0)] } as unknown as Datos
    // Solo el pedido vigente aparta sus 2 playeras
    expect(apartadas(d, 'bj', 'Playera', 8)).toBe(2)
  })
})
