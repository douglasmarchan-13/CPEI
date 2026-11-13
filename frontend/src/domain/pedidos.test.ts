import { describe, expect, it } from 'vitest'
import { excesoSobreAbonado, valorEntregado } from './pedidos'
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
