import { describe, expect, it } from 'vitest'
import { htmlReporte, nombreArchivo, textoCelda } from './exportar'
import { crc32, crearXlsx, nombresDeHoja, refCelda, serialExcel, type Hoja } from './xlsx'

/** Lee un zip sin compresión (el que genera zip()) */
function leerZip(datos: Uint8Array): Map<string, string> {
  const v = new DataView(datos.buffer, datos.byteOffset, datos.byteLength)
  const dec = new TextDecoder()
  const archivos = new Map<string, string>()
  let i = 0
  while (v.getUint32(i, true) === 0x04034b50) {
    const tam = v.getUint32(i + 18, true)
    const largo = v.getUint16(i + 26, true)
    const nombre = dec.decode(datos.subarray(i + 30, i + 30 + largo))
    const contenido = datos.subarray(i + 30 + largo, i + 30 + largo + tam)
    expect(crc32(contenido)).toBe(v.getUint32(i + 14, true))
    archivos.set(nombre, dec.decode(contenido))
    i += 30 + largo + tam
  }
  expect(v.getUint32(datos.length - 22, true)).toBe(0x06054b50)
  expect(v.getUint16(datos.length - 22 + 10, true)).toBe(archivos.size)
  return archivos
}

const hoja: Hoja = {
  nombre: 'Pedidos',
  titulo: 'Pedidos',
  subtitulo: 'Colegio <Benito> Juárez & Cía',
  columnas: [
    { titulo: 'Alumno' },
    { titulo: 'Fecha', tipo: 'fecha' },
    { titulo: 'Piezas', tipo: 'numero' },
    { titulo: 'Total', tipo: 'dinero' },
  ],
  filas: [
    ['Ana Pérez', new Date(2026, 11, 18, 10).toISOString(), 3, 1260.5],
    ['Luis "Güero"', null, 0, 0],
  ],
  totales: ['Total', null, 3, 1260.5],
}

describe('xlsx', () => {
  it('crc32 conocido', () => {
    expect(crc32(new TextEncoder().encode('hello'))).toBe(0x3610a686)
  })

  it('referencias de celda', () => {
    expect([refCelda(0, 0), refCelda(25, 9), refCelda(26, 0), refCelda(701, 0), refCelda(702, 0)]).toEqual([
      'A1',
      'Z10',
      'AA1',
      'ZZ1',
      'AAA1',
    ])
  })

  it('fechas en número de serie de Excel (hora local)', () => {
    expect(serialExcel(new Date(1900 + 70, 0, 1))).toBe(25569)
    expect(serialExcel(new Date(2026, 11, 18, 12))).toBeCloseTo(46374.5, 6)
  })

  it('nombres de hoja válidos y sin repetir', () => {
    expect(nombresDeHoja(['Cuentas: por/pagar', 'Pagos', 'pagos', 'x'.repeat(40)])).toEqual([
      'Cuentas  por pagar',
      'Pagos',
      'pagos 2',
      'x'.repeat(31),
    ])
  })

  it('arma un zip con los XML del libro y escapa el texto', () => {
    const archivos = leerZip(crearXlsx([hoja, { ...hoja, nombre: 'Otra', filas: [] }]))
    expect([...archivos.keys()]).toEqual([
      '[Content_Types].xml',
      '_rels/.rels',
      'xl/workbook.xml',
      'xl/_rels/workbook.xml.rels',
      'xl/styles.xml',
      'xl/worksheets/sheet1.xml',
      'xl/worksheets/sheet2.xml',
    ])
    expect(archivos.get('xl/workbook.xml')).toContain('<sheet name="Otra" sheetId="2" r:id="rId2"/>')
    const s1 = archivos.get('xl/worksheets/sheet1.xml')!
    expect(s1).toContain('Colegio &lt;Benito&gt; Juárez &amp; Cía')
    expect(s1).toContain('Luis &quot;Güero&quot;')
    // Encabezado en el renglón 4 (título, subtítulo, blanco), datos desde el 5
    expect(s1).toContain('<c r="A4" t="inlineStr" s="1"><is><t>Alumno</t></is></c>')
    expect(s1).toContain('<c r="D5" s="2"><v>1260.5</v></c>')
    expect(s1).toMatch(/<c r="B5" s="3"><v>46374\.41666/)
    expect(s1).toContain('<c r="D7" s="8"><v>1260.5</v></c>')
    expect(s1).toContain('<autoFilter ref="A4:D6"/>')
    expect(archivos.get('xl/worksheets/sheet2.xml')).not.toContain('autoFilter')
  })
})

describe('exportar', () => {
  it('nombre de archivo sin acentos ni espacios', () => {
    expect(nombreArchivo('Cuentas por pagar · Ñandú', new Date(2026, 11, 18))).toBe('cuentas-por-pagar-nandu-2026-12-18')
    expect(nombreArchivo('pedidos-', new Date(2026, 0, 5))).toBe('pedidos-2026-01-05')
  })

  it('texto de celdas para el PDF', () => {
    expect(textoCelda(1260.5, 'dinero')).toBe('$1,260.50')
    expect(textoCelda(1500, 'numero')).toBe('1,500')
    expect(textoCelda(null, 'dinero')).toBe('')
    expect(textoCelda('hola')).toBe('hola')
  })

  it('el HTML del PDF escapa el texto y trae totales', () => {
    const html = htmlReporte([hoja], 'Uniformes <Lupita>')
    expect(html).toContain('Uniformes &lt;Lupita&gt;')
    expect(html).toContain('Colegio &lt;Benito&gt; Juárez &amp; Cía')
    expect(html).toContain('<tfoot>')
    expect(html).toContain('$1,260.50')
  })
})
