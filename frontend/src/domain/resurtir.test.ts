import { afterEach, describe, expect, it } from 'vitest'
import { AVISO_INVENTARIO, POCAS_PIEZAS, minimoDe } from './catalogo'
import { porResurtir, sugeridoResurtir, tallasPorResurtir } from './inventario'
import type { Datos, ItemInventario, Pedido } from './tipos'

const item = (id: string, stock: number[], extra: Partial<ItemInventario> = {}): ItemInventario => ({
  id,
  escuela: 'bj',
  prenda: `Prenda ${id}`,
  precio: 100,
  stock: { 4: stock[0], 6: stock[1], 8: stock[2], 10: stock[3], 12: stock[4], 14: stock[5] },
  ...extra,
})
const pedido = (prenda: string, talla: 4 | 6 | 8, cantidad: number, extra: Partial<Pedido> = {}): Pedido => ({
  id: 'P-1',
  alumno: 'Ana',
  tutor: 'Luis',
  parentesco: 'Papá',
  tel: '4421234567',
  escuela: 'bj',
  grado: '1°',
  fecha: new Date().toISOString(),
  items: [{ prenda, talla, cantidad, precioUnitario: 100, entregadas: 0, enTaller: 0 }],
  abonos: [],
  entregas: [],
  ...extra,
})
const datos = (inventario: ItemInventario[], pedidos: Pedido[] = []) => ({ inventario, pedidos }) as unknown as Datos

afterEach(() => {
  AVISO_INVENTARIO.minimo = POCAS_PIEZAS
})

describe('aviso de poco inventario', () => {
  it('usa el mínimo del artículo o, si no tiene, el de la tienda', () => {
    expect(minimoDe({})).toBe(3)
    expect(minimoDe({ minimo: null })).toBe(3)
    expect(minimoDe({ minimo: 0 })).toBe(0)
    AVISO_INVENTARIO.minimo = 5
    expect(minimoDe({ minimo: undefined })).toBe(5)
  })

  it('cuenta las piezas libres: lo apartado para pedidos ya no se vende', () => {
    const a = item('A', [10, 5, 4, 9, 9, 9])
    expect(tallasPorResurtir(datos([a]), a)).toEqual([])
    // 5 en talla 6 con 2 apartadas = 3 libres (el mínimo) → por resurtir
    const d = datos([a], [pedido('Prenda A', 6, 2)])
    expect(tallasPorResurtir(d, a)).toEqual([6])
    expect(porResurtir(d)[0]).toMatchObject({ talla: 6, existencia: 5, apartadas: 2, disponible: 3, minimo: 3, sugerido: 3 })
    // Un pedido cancelado o con piezas en taller no aparta del inventario
    expect(tallasPorResurtir(datos([a], [pedido('Prenda A', 6, 2, { cancelado: { fecha: '', motivo: 'x' } })]), a)).toEqual([])
    const enTaller = pedido('Prenda A', 6, 2)
    enTaller.items[0].enTaller = 2
    expect(tallasPorResurtir(datos([a], [enTaller]), a)).toEqual([])
  })

  it('el mínimo propio cambia el aviso y 0 avisa solo cuando no queda ninguna libre', () => {
    const a = item('A', [10, 5, 0, 9, 9, 9], { minimo: 5 })
    expect(tallasPorResurtir(datos([a]), a)).toEqual([6, 8])
    const b = item('B', [1, 0, 1, 1, 1, 1], { minimo: 0 })
    expect(tallasPorResurtir(datos([b]), b)).toEqual([6])
  })

  it('ordena primero lo que no tiene piezas libres y no incluye lo dado de baja', () => {
    const a = item('A', [2, 9, 9, 9, 9, 9])
    const b = item('B', [9, 0, 9, 9, 9, 9])
    const baja = item('C', [0, 0, 0, 0, 0, 0], { activo: false })
    expect(porResurtir(datos([a, b, baja])).map((r) => [r.item.id, r.talla])).toEqual([
      ['B', 6],
      ['A', 4],
    ])
  })

  it('sugiere completar el doble del mínimo (al menos 1)', () => {
    expect(sugeridoResurtir(0, 3)).toBe(6)
    expect(sugeridoResurtir(3, 3)).toBe(3)
    expect(sugeridoResurtir(0, 0)).toBe(1)
  })
})
