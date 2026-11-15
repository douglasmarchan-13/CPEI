import { beforeEach, describe, expect, it } from 'vitest'
import { crearDatosDeEjemplo } from '../data/ejemplo'
import { PRENDAS } from './catalogo'
import { comprasDelMes, estadoPagoCompra, piezasCompra } from './compras'
import { itemInventarioDe } from './inventario'
import { cancelarCompra, entregar, faltantesParaCancelar, registrarCompra, type NuevaCompra } from './operaciones'
import type { Datos, ItemInventario } from './tipos'

const HOY = new Date(2026, 10, 13, 12)
let d: Datos
let polo: ItemInventario

const compra = (extra: Partial<NuevaCompra> = {}): NuevaCompra => ({
  proveedor: 'Maquila Ríos',
  factura: 'F-900',
  fecha: HOY.toISOString(),
  pago: 'credito',
  vence: new Date(2026, 10, 28).toISOString(),
  lineas: [
    { itemId: polo.id, talla: 8, cantidad: 10, costoUnitario: 120 },
    { itemId: polo.id, talla: 10, cantidad: 5, costoUnitario: 120 },
  ],
  ...extra,
})

beforeEach(() => {
  d = crearDatosDeEjemplo(HOY)
  polo = itemInventarioDe(d, 'mh', PRENDAS.polo)!
})

describe('compras de mercancía', () => {
  it('los datos de ejemplo traen 2 compras del mes con su cuenta en Proveedores', () => {
    expect(d.compras.map((c) => c.id)).toEqual(['C-0001', 'C-0002'])
    expect(comprasDelMes(d, HOY)).toHaveLength(2)
    for (const c of d.compras) expect(d.proveedores.some((x) => x.id === c.cuentaId)).toBe(true)
    expect(polo.stock[6]).toBe(10) // la existencia mostrada ya incluye lo comprado
  })

  it('suma al inventario, registra el kárdex y crea la cuenta por pagar', () => {
    const [t8, t10] = [polo.stock[8], polo.stock[10]]
    const c = registrarCompra(d, compra(), HOY)

    expect(c.id).toBe('C-0003') // C-0001 y C-0002 vienen en los datos de ejemplo
    expect(c.total).toBe(1800)
    expect(piezasCompra(c)).toBe(15)
    expect(polo.stock[8]).toBe(t8 + 10)
    expect(polo.stock[10]).toBe(t10 + 5)
    expect(polo.costo).toBe(120)
    expect(d.movimientos.slice(-2).every((m) => m.tipo === 'entrada' && m.referencia === 'F-900')).toBe(true)

    const cuenta = d.proveedores.find((x) => x.id === c.cuentaId)!
    expect(cuenta).toMatchObject({ proveedor: 'Maquila Ríos', tipo: 'Prendas', monto: 1800, pagado: false })
    expect(estadoPagoCompra(d, c, HOY)?.tono).not.toBe('pagado')
  })

  it('de contado, la cuenta queda pagada', () => {
    const c = registrarCompra(d, compra({ pago: 'contado', vence: undefined }), HOY)
    expect(d.proveedores.find((x) => x.id === c.cuentaId)?.pagado).toBe(true)
  })

  it('los folios son consecutivos', () => {
    registrarCompra(d, compra(), HOY)
    expect(registrarCompra(d, compra(), HOY).id).toBe('C-0004')
  })

  it('valida proveedor, piezas, costo y vencimiento', () => {
    expect(() => registrarCompra(d, compra({ proveedor: ' ' }))).toThrow()
    expect(() => registrarCompra(d, compra({ lineas: [{ itemId: polo.id, talla: 8, cantidad: 0, costoUnitario: 1 }] }))).toThrow()
    expect(() => registrarCompra(d, compra({ lineas: [{ itemId: polo.id, talla: 8, cantidad: 1, costoUnitario: 0 }] }))).toThrow()
    expect(() => registrarCompra(d, compra({ vence: undefined }))).toThrow()
    expect(d.compras).toHaveLength(2)
  })

  it('cancelar retira la mercancía y elimina la cuenta', () => {
    const t8 = polo.stock[8]
    const c = registrarCompra(d, compra(), HOY)
    cancelarCompra(d, c.id, 'Capturada dos veces', HOY)
    expect(polo.stock[8]).toBe(t8)
    expect(d.proveedores.some((x) => x.id === c.cuentaId)).toBe(false)
    expect(d.compras.find((x) => x.id === c.id)?.cancelada).toBeTruthy()
    expect(() => cancelarCompra(d, c.id, '', HOY)).toThrow()
  })

  it('no deja cancelar si la mercancía ya se entregó', () => {
    for (const t of [4, 6, 8, 10, 12, 14] as const) polo.stock[t] = 0
    const c = registrarCompra(d, compra({ lineas: [{ itemId: polo.id, talla: 14, cantidad: 2, costoUnitario: 100 }] }), HOY)
    entregar(d, 'P-1046', [0, 2], 'Entrega', HOY) // P-1046 lleva 2 playeras T14 del Inst. Hidalgo
    expect(faltantesParaCancelar(d, c.id)).toEqual([`${PRENDAS.polo} T14`])
    expect(() => cancelarCompra(d, c.id, '', HOY)).toThrow()
  })
})
