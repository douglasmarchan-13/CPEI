import { Info, LogOut, School, Shirt } from 'lucide-react'
import { useEffect, type ReactNode } from 'react'
import { useAuth } from '../../auth/sesion'
import { ESCUELAS, TIENDA } from '../../domain/catalogo'
import { useEscuela } from '../../store/contextos'
import { SelectorEscuela } from './SelectorEscuela'

/**
 * Antes de cualquier pantalla de la operación hay que tener una escuela activa válida.
 * - Una sola escuela en la empresa: se elige sola.
 * - Ninguna escuela: el gerente entra (para darlas de alta en Catálogo); el vendedor ve un aviso.
 * - Varias: pantalla "¿En qué escuela vas a trabajar?".
 */
export function RequiereEscuela({ children }: { children: ReactNode }) {
  const { usuario } = useAuth()
  const { escuela, recientes, elegir } = useEscuela()
  const valida = ESCUELAS.some((e) => e.id === escuela)
  const unica = ESCUELAS.length === 1 ? ESCUELAS[0].id : null

  useEffect(() => {
    if (!valida && unica) elegir(unica)
  }, [valida, unica, elegir])

  if (valida) return children
  if (unica) return null
  if (!ESCUELAS.length) {
    if (usuario?.rol === 'gerente') return children
    return (
      <PantallaEscuela>
        <div className="rounded-2xl border-2 border-amber-200 bg-amber-50 p-4 text-amber-900">
          <p className="font-bold">Tu tienda todavía no tiene escuelas.</p>
          <p className="text-sm">Pide al gerente que las dé de alta en Catálogo y vuelve a entrar.</p>
        </div>
      </PantallaEscuela>
    )
  }
  return (
    <PantallaEscuela>
      {escuela && (
        <p className="mb-4 flex gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-sm font-semibold text-amber-900">
          <Info className="size-5 shrink-0" />
          La escuela que usabas ya no está disponible. Elige otra para continuar.
        </p>
      )}
      <SelectorEscuela recientes={recientes} onElegir={elegir} />
    </PantallaEscuela>
  )
}

function PantallaEscuela({ children }: { children: ReactNode }) {
  const { usuario, cerrarSesion } = useAuth()
  const nombre = usuario?.nombre.split(' ')[0]
  return (
    <div className="min-h-dvh bg-slate-50">
      <header className="bg-navy-700 text-white">
        <div className="mx-auto max-w-3xl px-4 pt-[max(env(safe-area-inset-top),1rem)] pb-6 md:px-6">
          <div className="flex items-center gap-3">
            <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-white/15">
              <Shirt className="size-6" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-lg leading-tight font-extrabold">{TIENDA.nombre}</p>
              {nombre && <p className="truncate text-xs text-navy-100">Hola, {nombre}</p>}
            </div>
            <button
              type="button"
              onClick={() => window.confirm('¿Cerrar sesión?') && cerrarSesion()}
              aria-label="Cerrar sesión"
              title="Cerrar sesión"
              className="grid size-11 shrink-0 place-items-center rounded-xl bg-white/10 hover:bg-white/20"
            >
              <LogOut className="size-5" />
            </button>
          </div>
          <h1 className="mt-6 flex items-center gap-2 text-2xl font-extrabold tracking-tight">
            <School className="size-7 shrink-0" /> ¿En qué escuela vas a trabajar?
          </h1>
          <p className="mt-1 text-sm text-navy-100">Puedes cambiarla cuando quieras desde el encabezado.</p>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-5 pb-[max(env(safe-area-inset-bottom),1.5rem)] md:px-6">{children}</main>
    </div>
  )
}
