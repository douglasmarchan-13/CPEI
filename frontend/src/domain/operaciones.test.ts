import { beforeEach, describe, expect, it } from 'vitest'
import { crearDatosDeEjemplo } from '../data/ejemplo'
import { PRENDAS, precioDe } from './catalogo'
import { itemInventarioDe } from './inventario'
import { crearPedido, deshacerEntrega, entregar, planearLineas, recibirDelTaller, registrarAbono } from './operaciones'
import { datosRecibo, piezasEnTaller, piezasListas, porSurtir, saldoPedido, totalPedido } from './pedidos'
import type { Datos, EscuelaId } from './tipos'
import { enlaceWhatsApp, mensajeRecibo } from './whatsapp'

const HOY = new Date(2026, 10, 13, 12)
let d: Datos
const pedido = (id: string) => {
  const p = d.pedidos.find((x) => x.id === id)
  if (!p) throw new Error(`Falta ${id}`)
  return p
}
const inv = (escuela: EscuelaId, prenda: string) => {
  const i = itemInventarioDe(d, escuela, prenda)
  if (!i) throw new Error(`Falta ${prenda}`)
  return i
}

beforeEach(() => {
  d = crearDatosDeEjemplo(HOY)
})

describe('datos de ejemplo', () => {
  it('los pedidos liquidados quedan en $0 y ninguno tiene saldo negativo', () => {
    expect(saldoPedido(pedido('P-1043'))).toBe(0)
    expect(saldoPedido(pedido('P-1048'))).toBe(0)
    expect(d.pedidos.every((p) => saldoPedido(p) >= 0)).toBe(true)
  })

  it('hay pedidos con piezas en taller', () => {
    expect(porSurtir(pedido('P-1042'))).toBe(2)
    expect(porSurtir(pedido('P-1046'))).toBe(1)
  })
})

describe('precio por talla', () => {
  it('la playera de Benito Juárez va de $240 (T4) a $290 (T14)', () => {
    const polo = inv('bj', PRENDAS.polo)
    expect(precioDe(polo, 4)).toBe(240)
    expect(precioDe(polo, 14)).toBe(290)
  })
})

describe('abonos y entregas', () => {
  it('al liquidar y llevarse las prendas se descuenta solo lo que hay en tienda', () => {
    const s = pedido('P-1046')
    const polo = inv('mh', PRENDAS.polo)
    const antes = polo.stock[14]

    const r = registrarAbono(d, 'P-1046', saldoPedido(s), 'Efectivo', true, HOY)

    expect(r.liquidado).toBe(true)
    expect(r.entrega?.piezas).toBe(2)
    expect(polo.stock[14]).toBe(antes - 2)
    expect(piezasEnTaller(s.items[0])).toBe(1) // el suéter sigue en taller
    expect(s.items[0].entregadas).toBe(0)
  })

  it('si no se las lleva, quedan apartadas y el inventario no cambia', () => {
    const s = pedido('P-1046')
    const polo = inv('mh', PRENDAS.polo)
    const antes = polo.stock[14]
    const r = registrarAbono(d, 'P-1046', saldoPedido(s), 'Efectivo', false, HOY)
    expect(r.entrega).toBeNull()
    expect(polo.stock[14]).toBe(antes)
    expect(piezasListas(s.items[1])).toBe(2)
  })

  it('no permite abonar más que el saldo', () => {
    expect(() => registrarAbono(d, 'P-1041', 99_999, 'Efectivo', false, HOY)).toThrow()
  })

  it('llegada del taller: entra al inventario, se entrega y se puede deshacer', () => {
    const s = pedido('P-1046')
    const sueter = inv('mh', PRENDAS.sueter)
    const antes = sueter.stock[14]

    expect(recibirDelTaller(d, 'P-1046', 0, 1)).toBe(1)
    expect(sueter.stock[14]).toBe(antes + 1)
    expect(piezasListas(s.items[0])).toBe(1)

    const r = entregar(d, 'P-1046', [1, 0], 'Entrega', HOY)
    expect(r?.piezas).toBe(1)
    expect(sueter.stock[14]).toBe(antes)
    expect(s.items[0].entregadas).toBe(1)

    deshacerEntrega(d, 'P-1046', r!.entregaId)
    expect(sueter.stock[14]).toBe(antes + 1)
    expect(s.items[0].entregadas).toBe(0)
  })

  it('no deja entregar piezas que siguen en taller', () => {
    expect(entregar(d, 'P-1042', [0, 2], 'Entrega', HOY)).toBeNull()
  })
})

describe('pedidos nuevos', () => {
  it('una talla agotada se toma como "por surtir" con el precio de su talla', () => {
    const pantalon = inv('mh', PRENDAS.pantalonGris)
    const r = crearPedido(
      d,
      {
        alumno: 'Andrea Pérez',
        tutor: 'Claudia Gómez',
        parentesco: 'Mamá',
        tel: '4421234567',
        escuela: 'mh',
        grado: '5° primaria',
        lineas: [{ prenda: PRENDAS.pantalonGris, talla: 10, cantidad: 2 }],
        anticipo: 200,
        metodo: 'Efectivo',
        seLleva: false,
      },
      HOY,
    )
    const p = pedido(r.pedidoId)
    expect(r.porSurtir).toBe(2)
    expect(p.items[0].precioUnitario).toBe(precioDe(pantalon, 10))
    expect(saldoPedido(p)).toBe(totalPedido(p) - 200)
    expect(r.folio).toMatch(/^R-\d+$/)
  })

  it('respeta las piezas ya apartadas para otros pedidos', () => {
    // Cervantes tiene 2 playeras T4 y ambas están apartadas para Regina (P-1045)
    const [linea] = planearLineas(d, 'cv', [{ prenda: PRENDAS.polo, talla: 4, cantidad: 1 }])
    expect(linea.enTaller).toBe(1)
  })
})

describe('WhatsApp', () => {
  it('arma el enlace oficial con +52 y el ticket con saldo y taller', () => {
    const p = pedido('P-1042')
    const r = datosRecibo(p, 'R-1207')
    expect(r).not.toBeNull()
    const msg = mensajeRecibo(r!)
    expect(msg).toContain('*Saldo restante:')
    expect(msg).toContain('En taller')
    expect(enlaceWhatsApp(msg, p.tel)).toMatch(/^https:\/\/wa\.me\/524422904418\?text=/)
    expect(enlaceWhatsApp(msg)).toMatch(/^https:\/\/wa\.me\/\?text=/)
  })
})
