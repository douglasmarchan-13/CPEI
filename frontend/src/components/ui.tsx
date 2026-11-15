/** Piezas pequeñas de interfaz que se reutilizan en varias pantallas */
import {
  Banknote,
  Check,
  Clock3,
  CreditCard,
  Dumbbell,
  Layers,
  Package,
  Plus,
  Ruler,
  School,
  Scissors,
  Shirt,
  Smartphone,
  Triangle,
  type LucideIcon,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { ESCUELAS, METODOS_PAGO } from '../domain/catalogo'
import type { Escuela, MetodoPago } from '../domain/tipos'
import { useUi } from '../store/contextos'
import { plural } from '../utils/formato'

/** Clases base para inputs grandes y fáciles de tocar */
export const claseInput =
  'w-full h-14 px-4 rounded-2xl border-2 border-slate-200 bg-white text-base focus:outline-none focus:border-navy-500'

export function BadgeEscuela({ escuela }: { escuela: Escuela }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${escuela.chip}`}>
      <span className={`size-2 rounded-full ${escuela.punto}`} />
      {escuela.corto}
    </span>
  )
}

export function TarjetaStat({
  icono: Icono,
  titulo,
  valor,
  nota,
  color = 'text-slate-900',
}: {
  icono: LucideIcon
  titulo: string
  valor: ReactNode
  nota: ReactNode
  color?: string
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <p className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-slate-500 uppercase">
        <Icono className="size-4" />
        {titulo}
      </p>
      <p className={`mt-1 text-2xl font-extrabold ${color}`}>{valor}</p>
      <p className="text-xs text-slate-500">{nota}</p>
    </div>
  )
}

export function Vacio({ icono: Icono, titulo, texto }: { icono: LucideIcon; titulo: string; texto: string }) {
  return (
    <div className="col-span-full rounded-2xl border-2 border-dashed border-slate-200 bg-white px-6 py-12 text-center">
      <div className="mx-auto grid size-14 place-items-center rounded-full bg-slate-100 text-slate-400">
        <Icono className="size-7" />
      </div>
      <p className="mt-3 font-bold text-slate-700">{titulo}</p>
      <p className="text-sm text-slate-500">{texto}</p>
    </div>
  )
}

export function Segmentado<T extends string>({
  opciones,
  valor,
  onCambio,
}: {
  opciones: readonly { valor: NoInfer<T>; etiqueta: string; cuenta?: number }[]
  valor: T
  onCambio(v: NoInfer<T>): void
}) {
  return (
    <div
      className="grid gap-1 rounded-2xl bg-slate-200/70 p-1"
      style={{ gridTemplateColumns: `repeat(${opciones.length}, minmax(0, 1fr))` }}
    >
      {opciones.map((o) => {
        const activo = o.valor === valor
        return (
          <button
            key={o.valor}
            type="button"
            onClick={() => onCambio(o.valor)}
            className={`h-11 rounded-xl px-1 text-sm font-semibold whitespace-nowrap transition ${
              activo ? 'bg-white text-navy-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {o.etiqueta}
            {o.cuenta !== undefined && <span className={`ml-1 ${activo ? 'text-navy-500' : 'text-slate-400'}`}>{o.cuenta}</span>}
          </button>
        )
      })}
    </div>
  )
}

export function Campo({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-bold text-slate-700">{etiqueta}</span>
      {children}
    </label>
  )
}

/** Botón flotante para la acción principal de la pantalla */
export function BotonFlotante({ etiqueta, onClick }: { etiqueta: string; onClick(): void }) {
  return (
    // En celular queda 8px por encima de la barra de pestañas (≈66px + zona segura del dispositivo)
    <div className="pointer-events-none fixed right-0 bottom-[calc(max(env(safe-area-inset-bottom),8px)_+_74px)] left-0 z-30 md:bottom-8 md:left-24 lg:left-64">
      <div className="mx-auto flex max-w-7xl justify-end px-4 md:px-6 lg:px-8">
        <button
          type="button"
          onClick={onClick}
          className="pointer-events-auto flex min-h-11 items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white shadow-lg shadow-emerald-900/20 hover:bg-emerald-700 active:bg-emerald-700"
        >
          <Plus className="size-5" />
          {etiqueta}
        </button>
      </div>
    </div>
  )
}

export function IconoPrenda({ prenda, className }: { prenda: string; className?: string }) {
  const Icono: LucideIcon = prenda.includes('Playera')
    ? Shirt
    : prenda.includes('Suéter')
      ? Layers
      : prenda.includes('Falda')
        ? Triangle
        : prenda.includes('Pants')
          ? Dumbbell
          : Ruler
  return <Icono className={className} />
}

export function IconoWhatsApp({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.9 9.9 0 0 0 4.74 1.21c5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2Zm0 18.15c-1.48 0-2.93-.4-4.2-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.2 8.2 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.25-8.24 4.54 0 8.24 3.7 8.24 8.24 0 4.55-3.7 8.24-8.24 8.24Zm4.52-6.16c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.13-.16.25-.64.81-.79.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-1.99-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.25-.01-.38.11-.51.11-.11.25-.29.37-.43.13-.15.17-.25.25-.42.08-.17.04-.31-.02-.43-.06-.13-.56-1.34-.76-1.84-.2-.48-.41-.42-.56-.43h-.48c-.17 0-.43.06-.66.31-.22.25-.86.85-.86 2.07 0 1.22.89 2.4 1.01 2.56.12.17 1.75 2.67 4.23 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.67-1.18.21-.58.21-1.07.15-1.18-.06-.1-.23-.16-.48-.29Z" />
    </svg>
  )
}

/** Filtro por escuela, compartido entre Pedidos e Inventario */
export function ChipsEscuelas() {
  const { escuela, setEscuela } = useUi()
  const opciones = [{ id: 'todas', corto: 'Todas', punto: 'bg-slate-400' } as const, ...ESCUELAS]
  return (
    <div>
      <p className="mb-2 flex items-center gap-1.5 text-xs font-bold tracking-wide text-slate-500 uppercase">
        <School className="size-4" />
        Escuela
      </p>
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0">
        {opciones.map((e) => {
          const activo = escuela === e.id
          return (
            <button
              key={e.id}
              type="button"
              onClick={() => setEscuela(e.id)}
              className={`inline-flex h-11 shrink-0 items-center gap-2 rounded-full border-2 px-4 text-sm font-semibold transition ${
                activo ? 'border-navy-700 bg-navy-700 text-white shadow' : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
              }`}
            >
              <span className={`size-2.5 rounded-full ${e.punto} ${activo ? 'ring-2 ring-white/70' : ''}`} />
              {e.corto}
            </button>
          )
        })}
      </div>
    </div>
  )
}

const ICONO_METODO: Record<MetodoPago, LucideIcon> = { Efectivo: Banknote, Transferencia: Smartphone, Tarjeta: CreditCard }

export function SelectorMetodo({ valor, onCambio }: { valor: MetodoPago; onCambio(m: MetodoPago): void }) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {METODOS_PAGO.map((m) => {
        const Icono = ICONO_METODO[m]
        const activo = m === valor
        return (
          <button
            key={m}
            type="button"
            onClick={() => onCambio(m)}
            className={`flex h-16 flex-col items-center justify-center gap-1 rounded-xl border-2 text-xs font-bold ${
              activo ? 'border-navy-600 bg-navy-50 text-navy-700' : 'border-slate-200 text-slate-600 hover:border-slate-300'
            }`}
          >
            <Icono className="size-5" />
            {m}
          </button>
        )
      })}
    </div>
  )
}

/** Aviso morado: piezas que siguen en taller */
export function NotaTaller({ piezas, texto = 'Quedan pagadas y se entregan cuando lleguen.' }: { piezas: number; texto?: string }) {
  if (!piezas) return null
  return (
    <div className="mt-2 flex gap-2 rounded-xl border border-purple-200 bg-purple-50 p-3 text-sm text-purple-900">
      <Scissors className="size-5 shrink-0 text-purple-600" />
      <p>
        <b>
          {piezas} {plural(piezas, 'pieza sigue', 'piezas siguen')} en taller.
        </b>{' '}
        {texto}
      </p>
    </div>
  )
}

/** Pregunta obligatoria al liquidar: ¿se lleva las prendas que hay en tienda? */
export function PreguntaLleva({
  piezas,
  valor,
  onCambio,
  enTaller = 0,
}: {
  piezas: number
  valor: boolean | null
  onCambio(v: boolean): void
  enTaller?: number
}) {
  return (
    <div>
      <div className={`rounded-2xl border-2 bg-navy-50/60 p-4 ${valor === null ? 'border-navy-300' : 'border-slate-200'}`}>
        <p className="flex items-center gap-2 font-bold text-slate-900">
          <Package className="size-5 shrink-0 text-navy-600" />
          ¿Se lleva {piezas === 1 ? 'la prenda que hay en tienda' : `las ${piezas} prendas que hay en tienda`} ahora?
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onCambio(true)}
            className={`flex h-14 items-center justify-center gap-2 rounded-xl border-2 font-bold ${
              valor === true ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-200 bg-white text-slate-700'
            }`}
          >
            <Check className="size-5" />
            Sí, se las lleva
          </button>
          <button
            type="button"
            onClick={() => onCambio(false)}
            className={`flex h-14 items-center justify-center gap-2 rounded-xl border-2 font-bold ${
              valor === false ? 'border-amber-500 bg-amber-500 text-white' : 'border-slate-200 bg-white text-slate-700'
            }`}
          >
            <Clock3 className="size-5" />
            No, después
          </button>
        </div>
        <p className={`mt-2 text-xs ${valor === null ? 'font-semibold text-navy-700' : 'text-slate-600'}`}>
          {valor === null
            ? 'Elige una opción para continuar.'
            : valor
              ? 'Se marcan como entregadas y se descuentan del inventario ahora.'
              : 'Quedan apartadas como “Por retirar”. Se descuentan del inventario cuando las recoja.'}
        </p>
      </div>
      <NotaTaller piezas={enTaller} />
    </div>
  )
}
