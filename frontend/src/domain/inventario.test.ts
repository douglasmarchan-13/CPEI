import { beforeEach, describe, expect, it } from 'vitest'
import { crearDatosDeEjemplo } from '../data/ejemplo'
import { PRENDAS } from './catalogo'
import { itemInventarioDe, movimientosDe } from './inventario'
import { ajustarInventario, deshacerEntrega, entregar, recibirDelTaller } from './operaciones'
import type { Datos, ItemInventario } from './tipos'

const HOY = new Date(2026, 10, 13, 12)
let d: Datos
let polo: ItemInventario
const nuevos = (n: number) => d.movimientos.slice(-n)

beforeEach(() => {
  d = crearDatosDeEjemplo(HOY)
  polo = itemInventarioDe(d, 'mh', PRENDAS.polo)!
})

describe('kárdex de inventario', () => {
  it('los datos de ejemplo arrancan con el inventario inicial registrado', () => {
    const suma = movimientosDe(d, polo.id).reduce((s, m) => s + m.cantidad, 0)
    expect(suma).toBe(Object.values(polo.stock).reduce((a, b) => a + b, 0))
  })

  it('el ajuste deja la existencia contada y exige motivo', () => {
    expect(() => ajustarInventario(d, { itemId: polo.id, conteo: { 8: 0 }, motivo: '' })).toThrow()
    const antes = polo.stock[8]
    expect(ajustarInventario(d, { itemId: polo.id, conteo: { 8: antes - 2 }, motivo: 'Prenda dañada' }, HOY)).toBe(-2)
    expect(polo.stock[8]).toBe(antes - 2)
    expect(nuevos(1)[0]).toMatchObject({ tipo: 'ajuste', cantidad: -2, motivo: 'Prenda dañada' })
  })

  it('entregar desde el pedido registra la salida y deshacer la devolución', () => {
    const antes = polo.stock[14]
    const r = entregar(d, 'P-1046', [0, 2], 'Entrega', HOY)!
    expect(polo.stock[14]).toBe(antes - 2)
    expect(nuevos(1)[0]).toMatchObject({ tipo: 'salida', cantidad: -2, referencia: 'P-1046' })
    deshacerEntrega(d, 'P-1046', r.entregaId, HOY)
    expect(polo.stock[14]).toBe(antes)
    expect(nuevos(1)[0]).toMatchObject({ tipo: 'devolucion', cantidad: 2 })
  })

  it('la llegada del taller es una entrada', () => {
    recibirDelTaller(d, 'P-1046', 0, 1, HOY)
    expect(nuevos(1)[0]).toMatchObject({ tipo: 'entrada', cantidad: 1, referencia: 'P-1046' })
  })
})
