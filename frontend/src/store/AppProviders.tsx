import { CircleCheck, Info } from 'lucide-react'
import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react'
import { crearDatosDeEjemplo } from '../data/ejemplo'
import type { Datos } from '../domain/tipos'
import { almacenActual } from '../services/almacen'
import {
  AvisoContext,
  DatosContext,
  UiContext,
  type AccionAviso,
  type FiltroEscuela,
  type ReciboSeleccionado,
  type TipoAviso,
} from './contextos'

function DatosProvider({ children }: { children: ReactNode }) {
  const [datos, setDatos] = useState<Datos>(() => almacenActual.cargar() ?? crearDatosDeEjemplo())
  // Referencia a la versión más reciente para encadenar operaciones sin perder cambios
  const actual = useRef(datos)

  const actualizar = useCallback(<R,>(operacion: (borrador: Datos) => R): R => {
    const borrador = structuredClone(actual.current)
    const resultado = operacion(borrador)
    actual.current = borrador
    setDatos(borrador)
    almacenActual.guardar(borrador)
    return resultado
  }, [])

  const restablecer = useCallback(() => {
    const nuevos = crearDatosDeEjemplo()
    actual.current = nuevos
    setDatos(nuevos)
    almacenActual.guardar(nuevos)
  }, [])

  const valor = useMemo(() => ({ datos, actualizar, restablecer }), [datos, actualizar, restablecer])
  return <DatosContext.Provider value={valor}>{children}</DatosContext.Provider>
}

function UiProvider({ children }: { children: ReactNode }) {
  const [escuela, setEscuela] = useState<FiltroEscuela>('todas')
  const [recibo, setRecibo] = useState<ReciboSeleccionado | null>(null)
  const valor = useMemo(() => ({ escuela, setEscuela, recibo, setRecibo }), [escuela, recibo])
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

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <DatosProvider>
      <UiProvider>
        <AvisoProvider>{children}</AvisoProvider>
      </UiProvider>
    </DatosProvider>
  )
}
