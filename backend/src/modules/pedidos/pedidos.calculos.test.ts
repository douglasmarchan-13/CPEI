/// <reference types="vitest/globals" />
import { precioDe } from '../../common/dominio'
import { diasHasta, leerFecha } from '../../common/fechas'
import { estadoCuenta } from '../proveedores/proveedores.mapper'
import { datosRecibo, estadoPago, piezasEnTaller, piezasListas, resumenPedido, type PedidoCalculo } from './pedidos.calculos'
import { enlaceWhatsApp } from './whatsapp'

const ZONA = 'America/Mexico_City'

// P-1042 de los datos semilla
const pedido: PedidoCalculo = {
  items: [
    { prenda: 'Playera polo', talla: 10, cantidad: 3, precioUnitario: 260, entregadas: 2, enTaller: 0 },
    { prenda: 'Pantalón gris', talla: 10, cantidad: 2, precioUnitario: 375, entregadas: 0, enTaller: 2 },
  ],
  abonos: [
    { folio: 'R-1207', fecha: '2026-11-22T18:40:00Z', monto: 300, metodo: 'Transferencia' },
    { folio: 'R-1203', fecha: '2026-11-13T23:05:00Z', monto: 400, metodo: 'Efectivo' },
  ],
}

describe('pedidos', () => {
  it('calcula total, saldo y piezas pendientes', () => {
    expect(resumenPedido(pedido)).toEqual({
      total: 1530,
      abonado: 700,
      saldo: 830,
      estado: 'abonando',
      porRetirar: 3,
      listasParaEntregar: 1,
      porSurtir: 2,
    })
  })

  it('separa piezas listas de las que siguen en taller', () => {
    expect(piezasListas(pedido.items[1])).toBe(0)
    expect(piezasEnTaller(pedido.items[1])).toBe(2)
  })

  it('el recibo ordena los abonos por fecha', () => {
    const r = datosRecibo(pedido, 'R-1207')!
    expect([r.numero, r.de, r.saldoAnterior, r.saldoRestante]).toEqual([2, 2, 1130, 830])
  })

  it('sin abonos queda "sin-abono"', () => {
    expect(estadoPago({ ...pedido, abonos: [] })).toBe('sin-abono')
  })

  it('un abono anulado deja de contar para el saldo y el recibo', () => {
    const conAnulado: PedidoCalculo = {
      ...pedido,
      abonos: pedido.abonos.map((a) => (a.folio === 'R-1207' ? { ...a, anulado: { fecha: '2026-11-23', motivo: 'Doble' } } : a)),
    }
    expect(resumenPedido(conAnulado)).toMatchObject({ abonado: 400, saldo: 1130, estado: 'abonando' })
    expect(datosRecibo(conAnulado, 'R-1207')).toBeNull()
    expect(datosRecibo(conAnulado, 'R-1203')).toMatchObject({ numero: 1, de: 1, saldoRestante: 1130 })
    const todosAnulados = { ...conAnulado, abonos: conAnulado.abonos.map((a) => ({ ...a, anulado: true })) }
    expect(estadoPago(todosAnulados)).toBe('sin-abono')
  })

  it('un pedido cancelado no tiene saldo ni piezas pendientes', () => {
    expect(resumenPedido({ ...pedido, cancelado: { fecha: '2026-11-25', motivo: 'Cambio de escuela' } })).toEqual({
      total: 1530,
      abonado: 700,
      saldo: 0,
      estado: 'cancelado',
      porRetirar: 0,
      listasParaEntregar: 0,
      porSurtir: 0,
    })
  })
})

describe('precios y fechas', () => {
  it('el precio sube por talla', () => {
    expect(precioDe(240, 10, 4)).toBe(240)
    expect(precioDe(240, 10, 14)).toBe(290)
  })

  it('una fecha sin hora se toma a las 10:00 de México', () => {
    expect(leerFecha('2026-11-27', ZONA).toISOString()).toBe('2026-11-27T16:00:00.000Z')
  })

  it('los días se cuentan en la zona de la empresa', () => {
    // 23:30 de México del 27 ya es 28 en UTC
    const hoy = new Date('2026-11-28T05:30:00Z')
    expect(diasHasta(new Date('2026-11-28T16:00:00Z'), hoy, ZONA)).toBe(1)
  })

  it('estado de cuentas por pagar', () => {
    const hoy = new Date('2026-11-27T18:00:00Z')
    const c = (vence: string) => estadoCuenta({ pagado: false, vence: new Date(vence), fechaPago: null }, hoy, ZONA)
    expect(c('2026-11-24T16:00:00Z').etiqueta).toBe('Vencido hace 3 días')
    expect(c('2026-11-27T16:00:00Z').etiqueta).toBe('Vence hoy')
    expect(c('2026-11-28T16:00:00Z').tono).toBe('pronto')
    expect(c('2026-12-27T16:00:00Z').tono).toBe('normal')
  })

  it('enlace oficial de WhatsApp', () => {
    expect(enlaceWhatsApp('Hola', '4421837265')).toBe('https://wa.me/524421837265?text=Hola')
  })
})
