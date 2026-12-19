/// <reference types="vitest/globals" />
import { categoriaDe, cuadrarCaja, resumirPeriodo, type DatosPeriodo } from './caja.calculos'

const cobro = (folio: string, metodo: 'Efectivo' | 'Transferencia' | 'Tarjeta', monto: number, usuario: string | null = 'Ana') => ({
  folio,
  pedido: 'P-1001',
  alumno: 'Luis',
  escuela: 'BJ',
  metodo,
  monto,
  fecha: '2026-12-17T15:00:00Z',
  usuario,
})

const mov = (categoria: ReturnType<typeof categoriaDe>, cantidad: number) => ({
  fecha: '2026-12-17T15:00:00Z',
  categoria,
  escuela: 'BJ',
  prenda: 'Playera',
  talla: 8,
  cantidad,
  existencia: 10,
  motivo: '',
  referencia: null,
  usuario: 'Ana',
})

const datos: DatosPeriodo = {
  cobros: [
    cobro('R-1', 'Efectivo', 300),
    cobro('R-2', 'Efectivo', 150.5),
    cobro('R-3', 'Transferencia', 400, 'Bety'),
    cobro('R-4', 'Tarjeta', 250),
  ],
  ventas: [
    { folio: 'P-1001', alumno: 'Luis', escuela: 'BJ', total: 900, piezas: 3, fecha: '2026-12-17T15:00:00Z', usuario: 'Ana' },
    { folio: 'P-1002', alumno: 'Eva', escuela: 'BJ', total: 500, piezas: 2, fecha: '2026-12-17T16:00:00Z', usuario: 'Bety' },
  ],
  movimientos: [mov('compra', 20), mov('entrega', -3), mov('ajuste', -1), mov('ajuste', 2), mov('taller', 4)],
  compras: [],
  entregas: [],
  anulaciones: [],
  cancelaciones: [],
}

const anulacion = (folio: string, metodo: 'Efectivo' | 'Transferencia' | 'Tarjeta', monto: number, devolucion: boolean) => ({
  folio,
  pedido: 'P-0990',
  alumno: 'Eva',
  metodo,
  monto,
  fecha: devolucion ? '2026-12-16T15:00:00Z' : '2026-12-17T15:00:00Z',
  anuladoEn: '2026-12-17T17:00:00Z',
  motivo: 'Se capturó dos veces',
  usuario: 'Gerente',
  devolucion,
})

describe('corte de caja', () => {
  it('clasifica los movimientos del kárdex', () => {
    expect(categoriaDe('entrada', 'Compra C-0001 · Textiles')).toBe('compra')
    expect(categoriaDe('entrada', 'Llegó del taller · Luis')).toBe('taller')
    expect(categoriaDe('entrada', 'Inventario inicial')).toBe('otra-entrada')
    expect(categoriaDe('ajuste', 'Compra C-0001 cancelada')).toBe('ajuste')
    expect(categoriaDe('salida', 'Entrega a Luis')).toBe('entrega')
    expect(categoriaDe('devolucion', 'Entrega deshecha')).toBe('devolucion')
  })

  it('suma cobros por método, ventas y piezas de inventario', () => {
    const r = resumirPeriodo(datos)
    expect(r.cobros).toMatchObject({ cantidad: 4, total: 1100.5, efectivo: 450.5, transferencia: 400, tarjeta: 250 })
    expect(r.ventas).toMatchObject({ pedidos: 2, importe: 1400, piezas: 5 })
    expect(r.inventario).toMatchObject({ compra: 20, taller: 4, entrega: -3, ajusteMas: 2, ajusteMenos: -1 })
    expect(r.porVendedor.map((v) => v.nombre)).toEqual(['Ana', 'Bety'])
    expect(r.porVendedor[0]).toMatchObject({ efectivo: 450.5, tarjeta: 250, pedidos: 1, ventas: 900 })
  })

  it('cuadra cuando lo contado es igual a lo esperado', () => {
    const r = resumirPeriodo(datos)
    const c = cuadrarCaja(r, {
      fondoInicial: 500,
      efectivo: 900.5,
      transferencia: 400,
      tarjeta: 250,
      salidas: [{ concepto: 'Agua', monto: 50 }],
      fondoSiguiente: 500,
    })
    // 500 de fondo + 450.50 cobrado − 50 de salidas
    expect(c).toMatchObject({ esperadoEfectivo: 900.5, difEfectivo: 0, totalSalidas: 50, retiro: 400.5, cuadra: true })
  })

  it('resta las devoluciones de abonos de turnos cerrados que se anularon en este turno', () => {
    const r = resumirPeriodo({
      ...datos,
      // R-0900 se cobró ayer (ya en un corte cerrado): se devuelve hoy. R-5 se cobró y anuló hoy: solo se informa.
      anulaciones: [
        anulacion('R-0900', 'Efectivo', 100, true),
        anulacion('R-0901', 'Tarjeta', 50, true),
        anulacion('R-5', 'Efectivo', 80, false),
      ],
    })
    expect(r.devoluciones).toMatchObject({ cantidad: 2, total: 150, efectivo: 100, transferencia: 0, tarjeta: 50 })
    expect(r.anulaciones).toHaveLength(3)
    const c = cuadrarCaja(r, { fondoInicial: 500, efectivo: 850.5, transferencia: 400, tarjeta: 200, salidas: [], fondoSiguiente: 500 })
    // 500 de fondo + 450.50 cobrado − 100 devuelto
    expect(c).toMatchObject({ esperadoEfectivo: 850.5, esperadoTarjeta: 200, cuadra: true })
  })

  it('cuadra cortes viejos que no traen devoluciones', () => {
    const r = resumirPeriodo(datos)
    const { devoluciones: _, ...viejo } = r
    expect(
      cuadrarCaja(viejo, { fondoInicial: 0, efectivo: 450.5, transferencia: 400, tarjeta: 250, salidas: [], fondoSiguiente: 0 }).cuadra,
    ).toBe(true)
  })

  it('marca faltantes y sobrantes', () => {
    const r = resumirPeriodo(datos)
    const c = cuadrarCaja(r, { fondoInicial: 0, efectivo: 400, transferencia: 450, tarjeta: 250, salidas: [], fondoSiguiente: 0 })
    expect(c).toMatchObject({ difEfectivo: -50.5, difTransferencia: 50, difTarjeta: 0, cuadra: false })
  })

  it('resta los pagos a proveedores con efectivo de la caja y suma los reintegros', () => {
    const pago = (cuenta: string, monto: number) => ({
      cuenta,
      proveedor: 'Telas Norte',
      concepto: 'Tela',
      monto,
      fecha: '2026-12-17T16:00:00Z',
      referencia: null,
      usuario: 'Ana',
    })
    const r = resumirPeriodo({
      ...datos,
      pagosProveedor: [pago('CP-1', 200), pago('CP-2', 50)],
      reintegros: [{ ...pago('CP-0', 30), anuladoEn: '2026-12-17T17:00:00Z', motivo: 'No se pagó' }],
    })
    expect(r.pagosProveedor).toMatchObject({ cantidad: 2, total: 250 })
    expect(r.reintegros).toMatchObject({ cantidad: 1, total: 30 })
    const c = cuadrarCaja(r, { fondoInicial: 500, efectivo: 630.5, transferencia: 400, tarjeta: 250, salidas: [], fondoSiguiente: 0 })
    // 500 de fondo + 450.50 cobrado − 250 a proveedores + 30 de reintegro (con 100 de salidas, 630.50)
    expect(c).toMatchObject({ pagosProveedor: 250, reintegros: 30, esperadoEfectivo: 730.5 })
    expect(
      cuadrarCaja(r, {
        fondoInicial: 500,
        efectivo: 630.5,
        transferencia: 400,
        tarjeta: 250,
        salidas: [{ concepto: 'Garrafón', monto: 100 }],
        fondoSiguiente: 0,
      }).cuadra,
    ).toBe(true)
  })
})
