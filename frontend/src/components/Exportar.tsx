import { FileSpreadsheet, FileText } from 'lucide-react'
import { TIENDA } from '../domain/catalogo'
import { useAviso } from '../store/contextos'
import { descargarExcel, imprimirPdf, type Hoja } from '../utils/exportar'

/**
 * Botones "Excel" y "PDF" para exportar lo que se ve en pantalla.
 * `hojas` se calcula al tocar el botón (no en cada render).
 */
export function Exportar({ hojas, archivo, className = '' }: { hojas(): Hoja[]; archivo: string; className?: string }) {
  const { avisar } = useAviso()
  const hacer = (formato: 'excel' | 'pdf') => {
    try {
      const h = hojas()
      if (formato === 'excel') {
        descargarExcel(h, archivo)
        avisar('Archivo de Excel descargado')
      } else {
        imprimirPdf(h, TIENDA.nombre)
      }
    } catch {
      avisar('No se pudo exportar. Intenta de nuevo.', 'alerta')
    }
  }
  const clase =
    'flex h-10 items-center gap-1.5 rounded-xl border-2 border-slate-200 bg-white px-3 text-sm font-bold text-slate-700 hover:bg-slate-50'
  return (
    <div className={`flex gap-2 ${className}`}>
      <button type="button" onClick={() => hacer('excel')} className={clase} title="Descargar en Excel (.xlsx)">
        <FileSpreadsheet className="size-4 text-emerald-600" />
        Excel
      </button>
      <button type="button" onClick={() => hacer('pdf')} className={clase} title="Imprimir o guardar como PDF">
        <FileText className="size-4 text-red-600" />
        PDF
      </button>
    </div>
  )
}
