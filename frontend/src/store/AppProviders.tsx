import { CircleCheck, Info, Loader2, RefreshCw } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useAuth } from '../auth/sesion'
import { RequiereEscuela } from '../features/escuela/RequiereEscuela'
import { ESCUELAS, aplicarCatalogo, escuelaDe } from '../domain/catalogo'
import type { Datos, EscuelaId } from '../domain/tipos'
import { api, textoError } from '../services/api'
import {
  AvisoContext,
  DatosContext,
  EscuelaContext,
  UiContext,
  type AccionAviso,
  type ReciboSeleccionado,
  type TipoAviso,
} from './contextos'

/* ---------- Escuela activa (se recuerda por usuario en este dispositivo) ---------- */

interface EscuelaGuardada {
  activa: EscuelaId | null
  recientes: EscuelaId[]
}
const MAX_RECIENTES = 5
const claveEscuela = (usuarioId: string) => `cpei:escuela:${usuarioId}`

function leerEscuela(usuarioId: string): EscuelaGuardada {
  try {
    const v = JSON.parse(localStorage.getItem(claveEscuela(usuarioId)) ?? 'null') as Partial<EscuelaGuardada> | null
    return {
      activa: typeof v?.activa === 'string' ? v.activa : null,
      recientes: Array.isArray(v?.recientes) ? v.recientes.filter((x): x is string => typeof x === 'string') : [],
    }
  } catch {
    return { activa: null, recientes: [] }
  }
}

function EscuelaProvider({ usuarioId, children }: { usuarioId: string; children: ReactNode }) {
  const [estado, setEstado] = useState<EscuelaGuardada>(() => leerEscuela(usuarioId))

  const elegir = useCallback(
    (id: EscuelaId) =>
      setEstado((e) => {
        const nuevo = { activa: id, recientes: [id, ...e.recientes.filter((x) => x !== id)].slice(0, MAX_RECIENTES) }
        try {
          localStorage.setItem(claveEscuela(usuarioId), JSON.stringify(nuevo))
        } catch {
          // Sin espacio o modo privado: la escuela se recuerda solo mientras la app esté abierta
        }
        return nuevo
      }),
    [usuarioId],
  )

  const valor = useMemo(() => ({ escuela: estado.activa ?? '', recientes: estado.recientes, elegir }), [estado, elegir])
  return (
    <EscuelaContext.Provider value={valor}>
      {/* Al cambiar de escuela se vuelven a cargar los datos desde cero */}
      <DatosProvider key={valor.escuela} escuela={valor.escuela}>
        {children}
      </DatosProvider>
    </EscuelaContext.Provider>
  )
}

/**
 * Datos de la escuela activa, desde la API (GET /api/datos?escuela=…).
 * El backend filtra por la empresa del usuario y por la escuela: pedidos, inventario
 * y compras son solo de esa escuela; proveedores y catálogo, de toda la empresa.
 */
function DatosProvider({ escuela, children }: { escuela: EscuelaId; children: ReactNode }) {
  const [datos, setDatos] = useState<Datos | null>(null)
  const [error, setError] = useState<string | null>(null)
  // Sube con "Reintentar" para volver a pedir la carga inicial
  const [intento, setIntento] = useState(0)
  const ruta = `/datos?escuela=${encodeURIComponent(escuela)}`

  const aplicar = useCallback((nuevos: Datos) => {
    if (nuevos.catalogo) aplicarCatalogo(nuevos.catalogo)
    setDatos(nuevos)
    setError(null)
  }, [])

  // Carga inicial
  useEffect(() => {
    let vigente = true
    api
      .get<Datos>(ruta)
      .then((nuevos) => vigente && aplicar(nuevos))
      .catch((e) => vigente && setError(textoError(e, 'No se pudieron cargar los datos')))
    return () => {
      vigente = false
    }
  }, [aplicar, intento, ruta])

  // Después de cada operación (ejecutar espera a que termine antes de seguir)
  const recargar = useCallback(async () => aplicar(await api.get<Datos>(ruta)), [aplicar, ruta])

  const ejecutar = useCallback(
    async <R,>(operacion: () => Promise<R>): Promise<R> => {
      const resultado = await operacion()
      // Si la recarga falla, la operación ya quedó guardada: no la reportamos como error
      await recargar().catch(() => undefined)
      return resultado
    },
    [recargar],
  )

  const valor = useMemo(() => (datos ? { datos, ejecutar, recargar } : null), [datos, ejecutar, recargar])

  if (!valor) {
    return (
      <div className="grid min-h-dvh place-items-center bg-slate-50 px-6">
        {error ? (
          <div className="max-w-sm text-center">
            <p className="font-bold text-slate-800">{error}</p>
            <button
              type="button"
              onClick={() => setIntento((n) => n + 1)}
              className="mt-4 inline-flex h-11 items-center gap-2 rounded-xl bg-navy-700 px-5 font-bold text-white hover:bg-navy-800"
            >
              <RefreshCw className="size-4" /> Reintentar
            </button>
          </div>
        ) : (
          <p className="flex items-center gap-2 text-sm font-semibold text-slate-500">
            <Loader2 className="size-5 animate-spin" />
            {ESCUELAS.some((e) => e.id === escuela) ? `Cargando ${escuelaDe(escuela).corto}…` : 'Cargando datos de la tienda…'}
          </p>
        )}
      </div>
    )
  }
  return <DatosContext.Provider value={valor}>{children}</DatosContext.Provider>
}

function UiProvider({ children }: { children: ReactNode }) {
  const [recibo, setRecibo] = useState<ReciboSeleccionado | null>(null)
  const valor = useMemo(() => ({ recibo, setRecibo }), [recibo])
  return <UiContext.Provider value={valor}>{children}</UiContext.Provider>
}

interface Aviso {
  id: number
  mensaje: string
  tipo: TipoAviso
  accion?: AccionAviso
}

function AvisoProvider({ children }: { children: ReactNode }) {
  const [aviso, setAviso] = useState<Aviso | null>(null)
  const temporizador = useRef<number | undefined>(undefined)

  const avisar = useCallback((mensaje: string, tipo: TipoAviso = 'ok', accion?: AccionAviso) => {
    window.clearTimeout(temporizador.current)
    setAviso({ id: Date.now(), mensaje, tipo, accion })
    temporizador.current = window.setTimeout(() => setAviso(null), accion ? 5000 : 3200)
  }, [])

  const valor = useMemo(() => ({ avisar }), [avisar])

  return (
    <AvisoContext.Provider value={valor}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-4 z-[60] flex justify-center px-4">
        {aviso && (
          <div
            key={aviso.id}
            className="fade-in pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-2xl bg-slate-900 px-4 py-3.5 text-white shadow-xl"
          >
            {aviso.tipo === 'ok' ? (
              <CircleCheck className="size-6 shrink-0 text-emerald-400" />
            ) : (
              <Info className="size-6 shrink-0 text-amber-400" />
            )}
            <p className="flex-1 text-sm font-semibold">{aviso.mensaje}</p>
            {aviso.accion && (
              <button
                type="button"
                className="h-9 rounded-lg bg-white/10 px-3 text-sm font-bold text-sky-300 hover:bg-white/20"
                onClick={() => {
                  const accion = aviso.accion
                  setAviso(null)
                  accion?.hacer()
                }}
              >
                {aviso.accion.etiqueta}
              </button>
            )}
          </div>
        )}
      </div>
    </AvisoContext.Provider>
  )
}

/** Para toda la app (también login y panel del super admin) */
export function AppProviders({ children }: { children: ReactNode }) {
  return <AvisoProvider>{children}</AvisoProvider>
}

/**
 * Para la operación de una empresa (gerente y vendedor): escuela activa, datos de la API
 * y estado de la interfaz. Sin escuela elegida se muestra primero el selector de escuela.
 */
export function OperacionProviders({ children }: { children: ReactNode }) {
  const { usuario } = useAuth()
  if (!usuario) return null
  return (
    <EscuelaProvider key={usuario.id} usuarioId={usuario.id}>
      <UiProvider>
        <RequiereEscuela>{children}</RequiereEscuela>
      </UiProvider>
    </EscuelaProvider>
  )
}
