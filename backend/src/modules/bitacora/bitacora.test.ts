import { describe, expect, it } from 'vitest'
import { ACCIONES, describir, dinero } from './acciones'
import { BitacoraService, cambiosDe, limpiarDetalle } from './bitacora.module'

describe('bitácora', () => {
  it('nunca guarda contraseñas ni tokens, y recorta listas largas', () => {
    const limpio = limpiarDetalle({
      nombre: 'Ana',
      password: 'secreta',
      passwordActual: 'x',
      token: 't',
      actual: 'vieja',
      nueva: 'nueva',
      info: { tel: '442', refreshToken: 'r' },
      lineas: Array.from({ length: 60 }, (_, i) => i),
    }) as Record<string, unknown>
    expect(limpio).toEqual({ nombre: 'Ana', info: { tel: '442' }, lineas: [...Array.from({ length: 50 }, (_, i) => i), '… y 10 más'] })
  })

  it('guarda antes → después solo de lo que se mandó y cambió', () => {
    const antes = { precio: 200, costo: 120, activo: true, minimo: null }
    expect(cambiosDe(antes, { precio: 250, costo: 120, minimo: 5 }, { precio: 250, minimo: 5 })).toEqual({
      precio: [200, 250],
      minimo: [null, 5],
    })
    // "Después" sale de la respuesta (ya limpia), no de lo que se tecleó
    expect(cambiosDe({ nombre: 'Ana' }, { nombre: '  Ana  ' }, { nombre: 'Ana' })).toBeUndefined()
    expect(cambiosDe(undefined, { precio: 1 }, {})).toBeUndefined()
    // Campos que no estaban antes (o secretos) no cuentan
    expect(cambiosDe({ nombre: 'A' }, { nombre: 'B', password: 'x', otro: 1 }, {})).toEqual({ nombre: ['A', 'B'] })
  })

  it('la clave es el método y la ruta sin /api', () => {
    expect(BitacoraService.clave({ method: 'post', route: { path: '/api/pedidos/:folio/abonos' } })).toBe('POST /pedidos/:folio/abonos')
    expect(BitacoraService.clave({ method: 'PATCH', route: { path: '/api/empresa' } })).toBe('PATCH /empresa')
  })

  it('describe en español lo que pasó', () => {
    expect(
      describir('POST /pedidos/:folio/abonos', {
        params: { folio: 'P-1041' },
        body: { monto: 350.5, metodo: 'Efectivo' },
        respuesta: { folio: 'R-1210', liquidado: true },
      }),
    ).toEqual({
      categoria: 'ventas',
      referencia: 'P-1041 · R-1210',
      resumen: 'Cobró el abono R-1210 de $350.50 (Efectivo) del pedido P-1041 y quedó liquidado',
    })
    expect(
      describir('POST /pedidos/:folio/abonos/:recibo/anular', {
        params: { folio: 'P-1041', recibo: 'R-1210' },
        body: { motivo: ' Se cobró dos veces ' },
        respuesta: { pedido: { abonos: [{ folio: 'R-1210', monto: 350, metodo: 'Tarjeta' }] } },
      })?.resumen,
    ).toBe('Anuló el recibo R-1210 de $350 (Tarjeta) del pedido P-1041: “Se cobró dos veces”')
    expect(
      describir('POST /caja/cortes', {
        params: {},
        body: {},
        respuesta: { folio: 'K-0004', esperado: { efectivo: 500 }, declarado: { efectivo: 480 } },
      })?.resumen,
    ).toBe('Cerró la caja con el corte K-0004; faltaron $20 de efectivo')
    expect(describir('POST /pedidos/planear', { params: {}, body: {}, respuesta: [] })).toBeNull()
    // Una ruta nueva sin frase se anota igual
    expect(describir('POST /algo/nuevo', { params: {}, body: {}, respuesta: null })).toEqual({
      categoria: 'otros',
      resumen: 'POST /algo/nuevo',
    })
  })

  it('todas las frases aguantan respuestas vacías', () => {
    for (const [clave, f] of Object.entries(ACCIONES)) {
      expect(() => f({ params: {}, body: undefined, respuesta: undefined }), clave).not.toThrow()
    }
  })

  it('formato de dinero', () => {
    expect([dinero(1260), dinero(1260.5), dinero(undefined)]).toEqual(['$1,260', '$1,260.50', '$0'])
  })
})
