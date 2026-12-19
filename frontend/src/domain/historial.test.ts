import { describe, expect, it } from 'vitest'
import { buscarMovimientos, desdePeriodo, enPeriodo, historialRecibos, porDia, resumenKardex, totalCobrado } from './historial'
import type { ItemInventario, MovimientoInventario, Pedido } from './tipos'

const AHORA = new Date(2026, 11, 18, 15, 30)
const local = (d: number, h = 10) => new Date(2026, 11, d, h).toISOString()

describe('periodos', () => {
  it('hoy, 7 días (incluye hoy) y este mes empiezan a medianoche local', () => {
    expect(desdePeriodo('hoy', AHORA)).toEqual(new Date(2026, 11, 18))
    expect(desdePeriodo('semana', AHORA)).toEqual(new Date(2026, 11, 12))
    expect(desdePeriodo('mes', AHORA)).toEqual(new Date(2026, 11, 1))
    expect(desdePeriodo('todo', AHORA)).toBeNull()
  })

  it('enPeriodo compara contra el inicio', () => {
    expect(enPeriodo(local(18, 0), 'hoy', AHORA)).toBe(true)
    expect(enPeriodo(local(17, 23), 'hoy', AHORA)).toBe(false)
    expect(enPeriodo(local(12, 0), 'semana', AHORA)).toBe(true)
    expect(enPeriodo(local(11, 23), 'semana', AHORA)).toBe(false)
    expect(enPeriodo(new Date(2025, 0, 1).toISOString(), 'todo', AHORA)).toBe(true)
  })
})

const pedido = (id: string, abonos: Pedido['abonos']): Pedido => ({
  id,
  alumno: 'Ana',
  tutor: 'Luis',
  parentesco: 'Papá',
  tel: '4421234567',
  escuela: 'bj',
  grado: '3°',
  fecha: local(1),
  items: [],
  abonos,
  entregas: [],
})

describe('historial de recibos', () => {
  const pedidos = [
    pedido('P-1', [
      { folio: 'R-1', fecha: local(10), monto: 100, metodo: 'Efectivo' },
      { folio: 'R-3', fecha: local(15), monto: 50, metodo: 'Tarjeta', anulado: { fecha: local(15, 12), motivo: 'Error' } },
    ]),
    pedido('P-2', [{ folio: 'R-2', fecha: local(12), monto: 200, metodo: 'Transferencia' }]),
  ]

  it('del más reciente al más antiguo, sin anulados por omisión', () => {
    expect(historialRecibos(pedidos, false).map((r) => r.abono.folio)).toEqual(['R-2', 'R-1'])
  })

  it('con anulados, marcados y fuera del total', () => {
    const lista = historialRecibos(pedidos, true)
    expect(lista.map((r) => [r.abono.folio, r.anulado])).toEqual([
      ['R-3', true],
      ['R-2', false],
      ['R-1', false],
    ])
    expect(totalCobrado(lista)).toBe(300)
  })
})

describe('kárdex de la escuela', () => {
  const items = [
    { id: 'a', prenda: 'Playera polo' },
    { id: 'b', prenda: 'Pants deportivo' },
  ] as ItemInventario[]
  const mov = (id: string, itemId: string, tipo: MovimientoInventario['tipo'], cantidad: number, fecha: string, extra = {}) =>
    ({ id, itemId, tipo, cantidad, fecha, talla: 8, existencia: 5, motivo: 'x', ...extra }) as MovimientoInventario
  const movs = [
    mov('1', 'a', 'entrada', 10, local(5), { motivo: 'Compra C-0001', referencia: 'C-0001' }),
    mov('2', 'a', 'salida', -2, local(17), { referencia: 'P-1041' }),
    mov('3', 'b', 'ajuste', -1, local(18), { talla: 10, motivo: 'Prenda dañada' }),
    mov('4', 'b', 'devolucion', 1, local(18), { talla: 10 }),
  ]
  const todo = { periodo: 'todo', tipo: 'todos', talla: 'todas', texto: '' } as const

  it('ordena del más reciente y, en empate, el último registrado primero', () => {
    expect(buscarMovimientos(movs, items, todo, AHORA).map((m) => m.id)).toEqual(['4', '3', '2', '1'])
  })

  it('filtra por periodo, tipo, talla y texto (prenda, motivo o referencia, sin acentos)', () => {
    const ids = (f: Partial<typeof todo> | Record<string, unknown>) =>
      buscarMovimientos(movs, items, { ...todo, ...f } as typeof todo, AHORA).map((m) => m.id)
    expect(ids({ periodo: 'hoy' })).toEqual(['4', '3'])
    expect(ids({ tipo: 'salida' })).toEqual(['2'])
    expect(ids({ talla: 10 })).toEqual(['4', '3'])
    expect(ids({ texto: 'POLO' })).toEqual(['2', '1'])
    expect(ids({ texto: 'p-1041' })).toEqual(['2'])
    expect(ids({ texto: 'danada' })).toEqual(['3'])
    expect(buscarMovimientos(movs, items, todo, AHORA)[0].prenda).toBe('Pants deportivo')
  })

  it('resume piezas por tipo', () => {
    expect(resumenKardex(movs)).toEqual({ entradas: 10, salidas: 2, ajustes: -1, devoluciones: 1, neto: 8 })
  })

  it('agrupa por día', () => {
    const grupos = porDia(buscarMovimientos(movs, items, todo, AHORA))
    expect(grupos.map((g) => g.lista.length)).toEqual([2, 1, 1])
  })
})
