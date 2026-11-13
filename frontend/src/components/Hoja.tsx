import { X } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

interface HojaProps {
  abierta: boolean
  onCerrar(): void
  titulo: string
  subtitulo?: ReactNode
  children: ReactNode
  /** Ancho máximo en tablet/PC */
  ancho?: 'md' | 'lg'
}

/**
 * Ventana para formularios y detalles.
 * Celular: hoja que sube desde abajo. Tablet/PC: ventana centrada.
 */
export function Hoja({ abierta, onCerrar, titulo, subtitulo, children, ancho = 'md' }: HojaProps) {
  // Guardamos la función en una referencia para no reinstalar el efecto en cada render
  const cerrar = useRef(onCerrar)
  useEffect(() => {
    cerrar.current = onCerrar
  })

  useEffect(() => {
    if (!abierta) return
    const alPresionar = (e: KeyboardEvent) => e.key === 'Escape' && cerrar.current()
    const overflowPrevio = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', alPresionar)
    return () => {
      document.body.style.overflow = overflowPrevio
      window.removeEventListener('keydown', alPresionar)
    }
  }, [abierta])

  if (!abierta) return null

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center md:justify-center md:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={titulo}
    >
      <div className="overlay-in absolute inset-0 bg-slate-900/50" onClick={onCerrar} />
      <div
        className={`hoja-in relative max-h-[94dvh] w-full overflow-y-auto overscroll-contain rounded-t-3xl bg-white shadow-2xl md:max-h-[90dvh] md:rounded-3xl ${
          ancho === 'lg' ? 'md:max-w-2xl' : 'md:max-w-lg'
        }`}
      >
        <div className="sticky top-0 z-10 bg-white/95 backdrop-blur">
          <div className="grid place-items-center pt-3 md:hidden">
            <div className="h-1.5 w-12 rounded-full bg-slate-300" />
          </div>
          <div className="flex items-start justify-between gap-3 px-5 pt-3 pb-3 md:px-6 md:pt-6">
            <div className="min-w-0">
              <h2 className="text-xl font-extrabold text-slate-900">{titulo}</h2>
              {subtitulo && <div className="text-sm text-slate-500">{subtitulo}</div>}
            </div>
            <button
              type="button"
              onClick={onCerrar}
              aria-label="Cerrar"
              className="grid size-10 shrink-0 place-items-center rounded-full bg-slate-100 hover:bg-slate-200"
            >
              <X className="size-5" />
            </button>
          </div>
        </div>
        <div className="px-5 pb-[max(env(safe-area-inset-bottom),1.5rem)] md:px-6">{children}</div>
      </div>
    </div>,
    document.body,
  )
}
