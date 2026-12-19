import { describe, expect, it } from 'vitest'
import { contactoTienda, pieWhatsApp, rfcTienda } from './catalogo'

const tienda = { nombre: 'Uniformes', direccion: 'Av. Hidalgo 214', telefono: '442 215 3080', rfc: 'MAVD850312AB4' }

describe('Datos de la tienda en el ticket y en WhatsApp', () => {
  it('agrega "RFC:" una sola vez, también si ya venía guardado con él', () => {
    expect(rfcTienda('MAVD850312AB4')).toBe('RFC: MAVD850312AB4')
    expect(rfcTienda('RFC: MAVD850312AB4')).toBe('RFC: MAVD850312AB4')
    expect(rfcTienda('')).toBe('')
  })

  it('no muestra etiquetas vacías', () => {
    expect(contactoTienda(tienda)).toBe('Tel. 442 215 3080 · RFC: MAVD850312AB4')
    expect(contactoTienda({ ...tienda, telefono: '' })).toBe('RFC: MAVD850312AB4')
    expect(contactoTienda({ ...tienda, telefono: ' ', rfc: '' })).toBe('')
    expect(pieWhatsApp(tienda)).toBe('📍 Av. Hidalgo 214 · Tel. 442 215 3080')
    expect(pieWhatsApp({ ...tienda, direccion: '' })).toBe('📍 Tel. 442 215 3080')
    expect(pieWhatsApp({ ...tienda, direccion: '', telefono: '' })).toBe('')
  })
})
