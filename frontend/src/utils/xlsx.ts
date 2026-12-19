/**
 * Genera archivos de Excel (.xlsx) sin dependencias: un .xlsx es un .zip con unos XML.
 * El zip se arma sin compresión ("stored"), que Excel abre sin problema.
 */

export type TipoColumna = 'texto' | 'numero' | 'dinero' | 'fecha' | 'fechaHora'

export interface Columna {
  titulo: string
  tipo?: TipoColumna
  /** Ancho aproximado en caracteres */
  ancho?: number
}

/** null o undefined = celda vacía. Las fechas van como ISO (string) o Date. */
export type Celda = string | number | Date | null | undefined

export interface Hoja {
  nombre: string
  titulo: string
  /** Escuela, periodo, filtros… */
  subtitulo?: string
  columnas: Columna[]
  filas: Celda[][]
  /** Renglón de totales (en negritas) */
  totales?: Celda[]
}

/* ---------- ZIP (sin compresión) ---------- */

const TABLA_CRC = (() => {
  const t = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[n] = c >>> 0
  }
  return t
})()

export function crc32(datos: Uint8Array): number {
  let c = 0xffffffff
  for (const b of datos) c = TABLA_CRC[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

export function zip(archivos: { nombre: string; datos: Uint8Array }[]): Uint8Array {
  const enc = new TextEncoder()
  const partes: Uint8Array[] = []
  const central: Uint8Array[] = []
  let offset = 0
  for (const a of archivos) {
    const nombre = enc.encode(a.nombre)
    const crc = crc32(a.datos)
    const tam = a.datos.length
    // Encabezado local
    const local = new DataView(new ArrayBuffer(30))
    local.setUint32(0, 0x04034b50, true)
    local.setUint16(4, 20, true) // versión necesaria
    local.setUint16(6, 0x0800, true) // nombres en UTF-8
    local.setUint16(8, 0, true) // sin compresión
    local.setUint16(10, 0, true) // hora
    local.setUint16(12, 0x21, true) // fecha: 1980-01-01
    local.setUint32(14, crc, true)
    local.setUint32(18, tam, true)
    local.setUint32(22, tam, true)
    local.setUint16(26, nombre.length, true)
    local.setUint16(28, 0, true)
    partes.push(new Uint8Array(local.buffer), nombre, a.datos)
    // Entrada del directorio central
    const c = new DataView(new ArrayBuffer(46))
    c.setUint32(0, 0x02014b50, true)
    c.setUint16(4, 20, true)
    c.setUint16(6, 20, true)
    c.setUint16(8, 0x0800, true)
    c.setUint16(10, 0, true)
    c.setUint16(12, 0, true)
    c.setUint16(14, 0x21, true)
    c.setUint32(16, crc, true)
    c.setUint32(20, tam, true)
    c.setUint32(24, tam, true)
    c.setUint16(28, nombre.length, true)
    c.setUint32(42, offset, true)
    central.push(new Uint8Array(c.buffer), nombre)
    offset += 30 + nombre.length + tam
  }
  const tamCentral = central.reduce((s, x) => s + x.length, 0)
  const fin = new DataView(new ArrayBuffer(22))
  fin.setUint32(0, 0x06054b50, true)
  fin.setUint16(8, archivos.length, true)
  fin.setUint16(10, archivos.length, true)
  fin.setUint32(12, tamCentral, true)
  fin.setUint32(16, offset, true)
  const todo = [...partes, ...central, new Uint8Array(fin.buffer)]
  const salida = new Uint8Array(todo.reduce((s, x) => s + x.length, 0))
  let i = 0
  for (const x of todo) {
    salida.set(x, i)
    i += x.length
  }
  return salida
}

/* ---------- XLSX ---------- */

const escaparXml = (s: string) =>
  s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    // Caracteres de control que XML no permite
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')

/** A1, B1… AA1 */
export function refCelda(col: number, fila: number): string {
  let s = ''
  let n = col + 1
  while (n > 0) {
    const r = (n - 1) % 26
    s = String.fromCharCode(65 + r) + s
    n = Math.floor((n - 1) / 26)
  }
  return `${s}${fila + 1}`
}

/** Fecha → número de serie de Excel, en la hora local (lo que ve el usuario) */
export function serialExcel(d: Date): number {
  return (d.getTime() - d.getTimezoneOffset() * 60_000) / 86_400_000 + 25569
}

/** Estilos (índices de cellXfs en styles.xml) */
const ESTILO = {
  normal: 0,
  encabezado: 1,
  dinero: 2,
  fecha: 3,
  fechaHora: 4,
  titulo: 5,
  subtitulo: 6,
  totalTexto: 7,
  totalDinero: 8,
  totalNumero: 9,
}

const ESTILOS_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="3"><numFmt numFmtId="164" formatCode="&quot;$&quot;#,##0.00"/><numFmt numFmtId="165" formatCode="dd/mm/yyyy"/><numFmt numFmtId="166" formatCode="dd/mm/yyyy hh:mm"/></numFmts>
<fonts count="4"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="14"/><name val="Calibri"/></font><font><sz val="10"/><color rgb="FF64748B"/><name val="Calibri"/></font></fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE2E8F0"/></patternFill></fill></fills>
<borders count="2"><border/><border><top style="thin"/></border></borders>
<cellStyleXfs count="1"><xf/></cellStyleXfs>
<cellXfs count="10">
<xf/>
<xf fontId="1" fillId="2" applyFont="1" applyFill="1"/>
<xf numFmtId="164" applyNumberFormat="1"/>
<xf numFmtId="165" applyNumberFormat="1"/>
<xf numFmtId="166" applyNumberFormat="1"/>
<xf fontId="2" applyFont="1"/>
<xf fontId="3" applyFont="1"/>
<xf fontId="1" borderId="1" applyFont="1" applyBorder="1"/>
<xf numFmtId="164" fontId="1" borderId="1" applyNumberFormat="1" applyFont="1" applyBorder="1"/>
<xf fontId="1" borderId="1" applyFont="1" applyBorder="1"/>
</cellXfs>
</styleSheet>`

function celdaXml(v: Celda, col: number, fila: number, tipo: TipoColumna, total: boolean): string {
  if (v === null || v === undefined || v === '') return ''
  const r = refCelda(col, fila)
  if ((tipo === 'fecha' || tipo === 'fechaHora') && !total) {
    const d = v instanceof Date ? v : new Date(v)
    if (!Number.isNaN(d.getTime())) {
      return `<c r="${r}" s="${tipo === 'fecha' ? ESTILO.fecha : ESTILO.fechaHora}"><v>${serialExcel(d)}</v></c>`
    }
  }
  if (typeof v === 'number' && Number.isFinite(v)) {
    const s = tipo === 'dinero' ? (total ? ESTILO.totalDinero : ESTILO.dinero) : total ? ESTILO.totalNumero : ESTILO.normal
    return `<c r="${r}" s="${s}"><v>${v}</v></c>`
  }
  const texto = v instanceof Date ? v.toISOString() : String(v)
  return `<c r="${r}" t="inlineStr"${total ? ` s="${ESTILO.totalTexto}"` : ''}><is><t xml:space="preserve">${escaparXml(texto)}</t></is></c>`
}

const textoXml = (texto: string, fila: number, estilo: number) =>
  `<row r="${fila + 1}"><c r="${refCelda(0, fila)}" t="inlineStr" s="${estilo}"><is><t xml:space="preserve">${escaparXml(texto)}</t></is></c></row>`

function hojaXml(h: Hoja): string {
  const filas: string[] = []
  let f = 0
  filas.push(textoXml(h.titulo, f++, ESTILO.titulo))
  if (h.subtitulo) filas.push(textoXml(h.subtitulo, f++, ESTILO.subtitulo))
  f++ // renglón en blanco
  const filaEncabezado = f
  filas.push(
    `<row r="${f + 1}">${h.columnas.map((c, i) => `<c r="${refCelda(i, f)}" t="inlineStr" s="${ESTILO.encabezado}"><is><t>${escaparXml(c.titulo)}</t></is></c>`).join('')}</row>`,
  )
  f++
  for (const fila of h.filas) {
    filas.push(`<row r="${f + 1}">${fila.map((v, i) => celdaXml(v, i, f, h.columnas[i]?.tipo ?? 'texto', false)).join('')}</row>`)
    f++
  }
  if (h.totales) {
    filas.push(`<row r="${f + 1}">${h.totales.map((v, i) => celdaXml(v, i, f, h.columnas[i]?.tipo ?? 'texto', true)).join('')}</row>`)
  }
  const anchos = h.columnas
    .map((c, i) => {
      const ancho =
        c.ancho ?? (c.tipo === 'fechaHora' ? 17 : c.tipo === 'fecha' ? 12 : c.tipo === 'dinero' ? 13 : Math.max(10, c.titulo.length + 2))
      return `<col min="${i + 1}" max="${i + 1}" width="${ancho}" customWidth="1"/>`
    })
    .join('')
  const ultima = refCelda(Math.max(0, h.columnas.length - 1), filaEncabezado + h.filas.length)
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<sheetViews><sheetView workbookViewId="0"><pane ySplit="${filaEncabezado + 1}" topLeftCell="A${filaEncabezado + 2}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
<cols>${anchos}</cols>
<sheetData>${filas.join('')}</sheetData>
${h.filas.length ? `<autoFilter ref="${refCelda(0, filaEncabezado)}:${ultima}"/>` : ''}
</worksheet>`
}

/** Nombre de hoja válido para Excel: máximo 31 caracteres, sin : \ / ? * [ ] y sin repetirse */
export function nombresDeHoja(nombres: readonly string[]): string[] {
  const usados = new Set<string>()
  return nombres.map((n) => {
    const base =
      n
        .replace(/[:\\/?*[\]]/g, ' ')
        .trim()
        .slice(0, 31) || 'Hoja'
    let nombre = base
    for (let i = 2; usados.has(nombre.toLowerCase()); i++) nombre = `${base.slice(0, 31 - String(i).length - 1)} ${i}`
    usados.add(nombre.toLowerCase())
    return nombre
  })
}

export function crearXlsx(hojas: readonly Hoja[]): Uint8Array {
  const enc = new TextEncoder()
  const nombres = nombresDeHoja(hojas.map((h) => h.nombre))
  const archivos = [
    {
      nombre: '[Content_Types].xml',
      xml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
${hojas.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('\n')}
</Types>`,
    },
    {
      nombre: '_rels/.rels',
      xml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`,
    },
    {
      nombre: 'xl/workbook.xml',
      xml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheets>${nombres.map((n, i) => `<sheet name="${escaparXml(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>
</workbook>`,
    },
    {
      nombre: 'xl/_rels/workbook.xml.rels',
      xml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
${hojas.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('\n')}
<Relationship Id="rId${hojas.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`,
    },
    { nombre: 'xl/styles.xml', xml: ESTILOS_XML },
    ...hojas.map((h, i) => ({ nombre: `xl/worksheets/sheet${i + 1}.xml`, xml: hojaXml(h) })),
  ]
  return zip(archivos.map((a) => ({ nombre: a.nombre, datos: enc.encode(a.xml) })))
}
