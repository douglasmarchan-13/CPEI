import { ArrowDownToLine, ArrowUpFromLine, RotateCcw, SlidersHorizontal, type LucideIcon } from 'lucide-react'
import type { TipoMovimiento } from '../../domain/tipos'

/** Etiqueta, color e icono de cada tipo de movimiento del kárdex */
export const ESTILO_MOV: Record<TipoMovimiento, { etiqueta: string; clase: string; icono: LucideIcon }> = {
  entrada: { etiqueta: 'Entrada', clase: 'bg-emerald-100 text-emerald-700', icono: ArrowDownToLine },
  salida: { etiqueta: 'Salida', clase: 'bg-sky-100 text-sky-700', icono: ArrowUpFromLine },
  ajuste: { etiqueta: 'Ajuste', clase: 'bg-amber-100 text-amber-800', icono: SlidersHorizontal },
  devolucion: { etiqueta: 'Devolución', clase: 'bg-slate-100 text-slate-700', icono: RotateCcw },
}
