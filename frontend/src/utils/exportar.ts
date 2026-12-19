/** Exportar reportes: Excel (.xlsx) o PDF (con "Guardar como PDF" del navegador) */
import { aInputFecha, fFecha, fHora, mxn2 } from './formato'
import { crearXlsx, type Celda, type Hoja, type TipoColumna } from './xlsx'

export type { Hoja } from './xlsx'

/** pedidos-bj-2026-12-18 (sin acentos ni espacios) */
export function nombreArchivo(base: string, hoy = new Date()) {
  const limpio = base
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  return `${limpio || 'reporte'}-${aInputFecha(hoy)}`
}

export function descargarExcel(hojas: readonly Hoja[], base: string) {
  const datos = crearXlsx(hojas)
  const blob = new Blob([datos as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${nombreArchivo(base)}.xlsx`
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

/** Texto de una celda tal como se ve en el PDF */
export function textoCelda(v: Celda, tipo: TipoColumna = 'texto'): string {
  if (v === null || v === undefined || v === '') return ''
  if (tipo === 'fecha' || tipo === 'fechaHora') {
    const d = v instanceof Date ? v : new Date(v)
    if (!Number.isNaN(d.getTime())) {
      const iso = d.toISOString()
      return tipo === 'fecha' ? fFecha(iso) : `${fFecha(iso)} ${fHora(iso)}`
    }
  }
  if (typeof v === 'number') return tipo === 'dinero' ? mxn2(v) : v.toLocaleString('es-MX')
  return v instanceof Date ? fFecha(v.toISOString()) : String(v)
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** HTML imprimible del reporte (una tabla por hoja) */
export function htmlReporte(hojas: readonly Hoja[], tienda: string, generado = new Date()): string {
  const derecha = (t?: TipoColumna) => t === 'numero' || t === 'dinero'
  const tablas = hojas
    .map((h) => {
      const enc = h.columnas.map((c) => `<th${derecha(c.tipo) ? ' class="d"' : ''}>${esc(c.titulo)}</th>`).join('')
      const fila = (f: Celda[], total = false) =>
        `<tr${total ? ' class="t"' : ''}>${h.columnas
          .map(
            (c, i) =>
              `<td${derecha(c.tipo) ? ' class="d"' : ''}>${esc(textoCelda(f[i], total && c.tipo !== 'dinero' && c.tipo !== 'numero' ? 'texto' : c.tipo))}</td>`,
          )
          .join('')}</tr>`
      const cuerpo = h.filas.length
        ? h.filas.map((f) => fila(f)).join('')
        : `<tr><td colspan="${h.columnas.length}" class="v">Sin datos</td></tr>`
      return `<section><h1>${esc(h.titulo)}</h1>${h.subtitulo ? `<p class="s">${esc(h.subtitulo)}</p>` : ''}
<table><thead><tr>${enc}</tr></thead><tbody>${cuerpo}</tbody>${h.totales ? `<tfoot>${fila(h.totales, true)}</tfoot>` : ''}</table></section>`
    })
    .join('')
  const iso = generado.toISOString()
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>${esc(hojas[0]?.titulo ?? 'Reporte')}</title>
<style>
@page { size: auto; margin: 12mm; }
* { box-sizing: border-box; }
body { font: 10pt/1.35 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color: #0f172a; margin: 0; }
header { display: flex; justify-content: space-between; border-bottom: 2px solid #1e3a6e; padding-bottom: 4px; margin-bottom: 10px; font-size: 9pt; color: #475569; }
header b { color: #1e3a6e; font-size: 11pt; }
section + section { break-before: page; }
h1 { font-size: 14pt; margin: 0; }
.s { margin: 2px 0 8px; color: #64748b; }
table { width: 100%; border-collapse: collapse; }
thead { display: table-header-group; }
th { background: #e2e8f0; text-align: left; padding: 4px 6px; font-size: 8.5pt; }
td { padding: 3px 6px; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
tr { break-inside: avoid; }
.d { text-align: right; white-space: nowrap; }
.t td { font-weight: 700; border-top: 1.5px solid #0f172a; border-bottom: 0; }
.v { text-align: center; color: #64748b; padding: 16px; }
</style></head><body><header><b>${esc(tienda)}</b><span>Generado el ${esc(fFecha(iso))} a las ${esc(fHora(iso))}</span></header>${tablas}</body></html>`
}

/** Abre el diálogo de impresión con el reporte; ahí se elige "Guardar como PDF" */
export function imprimirPdf(hojas: readonly Hoja[], tienda: string) {
  const marco = document.createElement('iframe')
  marco.setAttribute('aria-hidden', 'true')
  marco.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden'
  document.body.append(marco)
  const doc = marco.contentDocument
  const ventana = marco.contentWindow
  if (!doc || !ventana) {
    marco.remove()
    throw new Error('No se pudo preparar la impresión')
  }
  doc.open()
  doc.write(htmlReporte(hojas, tienda))
  doc.close()
  const quitar = () => setTimeout(() => marco.remove(), 1000)
  ventana.addEventListener('afterprint', quitar, { once: true })
  // Espera a que el documento esté listo antes de imprimir
  setTimeout(() => {
    ventana.focus()
    ventana.print()
    // Por si el navegador no avisa "afterprint"
    setTimeout(() => marco.isConnected && marco.remove(), 60_000)
  }, 100)
}
