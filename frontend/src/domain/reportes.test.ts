import { describe, expect, it } from 'vitest'
import { crearDatosDeEjemplo } from '../data/ejemplo'
import { buscarMovimientos, historialRecibos } from './historial'
import { abonadoPedido, saldoPedido, totalPedido } from './pedidos'
import { hojaInventario, hojaKardex, hojaPedidos, hojaRecibos, hojasCuentas, subtitulo } from './reportes'
import { saldoCuenta } from './proveedores'
import type { Hoja } from '../utils/xlsx'

const HOY = new Date(2026, 10, 13, 12)
const d = crearDatosDeEjemplo(HOY)
const total = (h: Hoja, titulo: string) => h.totales?.[h.columnas.findIndex((c) => c.titulo === titulo)]
const suma = (xs: number[]) => Math.round(xs.reduce((a, b) => a + b, 0) * 100) / 100

describe('reportes', () => {
  it('cada renglón tiene tantas celdas como columnas (o menos)', () => {
    const hojas = [
      hojaPedidos(d.pedidos),
      hojaRecibos(historialRecibos(d.pedidos, true)),
      hojaInventario(d.inventario),
      hojaKardex(buscarMovimientos(d.movimientos, d.inventario, { periodo: 'todo', tipo: 'todos', talla: 'todas', texto: '' })),
      ...hojasCuentas(d.proveedores),
    ]
    for (const h of hojas) {
      for (const f of [...h.filas, h.totales ?? []]) expect(f.length).toBeLessThanOrEqual(h.columnas.length)
    }
  })

  it('pedidos: los totales cuadran y no cuentan los cancelados', () => {
    const cancelado = { ...d.pedidos[0], id: 'P-X', cancelado: { fecha: HOY.toISOString(), motivo: 'x' } }
    const h = hojaPedidos([...d.pedidos, cancelado])
    expect(h.filas).toHaveLength(d.pedidos.length + 1)
    expect(total(h, 'Total')).toBe(suma(d.pedidos.filter((p) => !p.cancelado).map(totalPedido)))
    expect(total(h, 'Abonado')).toBe(suma(d.pedidos.filter((p) => !p.cancelado).map(abonadoPedido)))
    expect(total(h, 'Saldo')).toBe(suma(d.pedidos.map(saldoPedido)))
    expect(h.filas.at(-1)?.at(-1)).toBe('Cancelado')
  })

  it('cuentas: saldo total y hoja de pagos', () => {
    const [cuentas, pagos] = hojasCuentas(d.proveedores, subtitulo('Toda la empresa', false, 'Pendientes'), HOY)
    expect(cuentas.subtitulo).toBe('Toda la empresa · Pendientes')
    expect(total(cuentas, 'Saldo')).toBe(suma(d.proveedores.map(saldoCuenta)))
    expect(pagos.nombre).toBe('Pagos')
  })
})

describe('lista para resurtir', () => {
  it('suma las piezas sugeridas y el costo estimado', async () => {
    const { hojaResurtir } = await import('./reportes')
    const { porResurtir } = await import('./inventario')
    const lista = porResurtir(d)
    const h = hojaResurtir(lista)
    expect(h.filas).toHaveLength(lista.length)
    expect(total(h, 'Sugerido comprar')).toBe(lista.reduce((s, r) => s + r.sugerido, 0))
  })
})
