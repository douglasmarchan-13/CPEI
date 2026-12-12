import { ChevronDown } from 'lucide-react'
import { Hoja } from '../../components/Hoja'
import { ESCUELAS, escuelaDe } from '../../domain/catalogo'
import { useAviso, useEscuela } from '../../store/contextos'
import { SelectorEscuela } from './SelectorEscuela'

/** Hoja "Cambiar de escuela": un toque y se cargan los datos de la escuela elegida */
export function CambiarEscuelaHoja({ abierta, onCerrar }: { abierta: boolean; onCerrar(): void }) {
  const { escuela, recientes, elegir } = useEscuela()
  const { avisar } = useAviso()
  return (
    <Hoja abierta={abierta} onCerrar={onCerrar} titulo="Cambiar de escuela" subtitulo={`Ahora: ${escuelaDe(escuela).corto}`}>
      <SelectorEscuela
        actual={escuela}
        recientes={recientes}
        onElegir={(id) => {
          onCerrar()
          if (id === escuela) return
          elegir(id)
          avisar(`Ahora trabajas en ${escuelaDe(id).corto}`)
        }}
      />
    </Hoja>
  )
}

/** Subtítulo de las hojas de captura: para qué escuela se está registrando */
export function SubtituloEscuela() {
  const e = escuelaDe(useEscuela().escuela)
  return (
    <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
      <span className={`size-2.5 shrink-0 rounded-full ${e.punto}`} />
      {e.nombre}
    </span>
  )
}

/**
 * Botón con la escuela activa (punto de color, nombre y flecha) que abre la hoja para cambiarla.
 * `oscuro`: sobre el encabezado azul del celular.
 */
export function BotonEscuela({ onClick, oscuro = false, className = '' }: { onClick(): void; oscuro?: boolean; className?: string }) {
  const { escuela } = useEscuela()
  if (!ESCUELAS.length) return null
  const e = escuelaDe(escuela)
  return (
    <button
      type="button"
      onClick={onClick}
      title="Cambiar de escuela"
      className={`flex min-w-0 items-center gap-2 rounded-xl text-left font-bold ${
        oscuro
          ? 'h-11 bg-white/15 px-3 text-white hover:bg-white/25 active:bg-white/25'
          : 'h-11 border-2 border-slate-200 bg-white px-3 text-slate-800 hover:bg-slate-100'
      } ${className}`}
    >
      <span className={`size-3 shrink-0 rounded-full ring-2 ${oscuro ? 'ring-white/60' : 'ring-white'} ${e.punto}`} />
      <span className="min-w-0 flex-1 truncate">{e.corto}</span>
      <ChevronDown className="size-5 shrink-0 opacity-80" />
      <span className="sr-only">Cambiar de escuela</span>
    </button>
  )
}
