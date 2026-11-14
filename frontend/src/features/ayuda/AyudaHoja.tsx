import { Lightbulb, RotateCcw } from 'lucide-react'
import { Hoja } from '../../components/Hoja'
import type { AyudaModulo } from './contenido'

export function AyudaHoja({
  ayuda,
  abierta,
  onCerrar,
  onVerTodas,
}: {
  ayuda: AyudaModulo | undefined
  abierta: boolean
  onCerrar(): void
  /** Vuelve a mostrar la ayuda de todos los módulos al entrar */
  onVerTodas(): void
}) {
  if (!ayuda) return null
  const Icono = ayuda.icono
  return (
    <Hoja
      abierta={abierta}
      onCerrar={onCerrar}
      titulo={ayuda.titulo}
      subtitulo={
        <span className="inline-flex items-center gap-1.5">
          <Icono className="size-4" />
          {ayuda.subtitulo}
        </span>
      }
    >
      <ol className="space-y-3">
        {ayuda.pasos.map((p, i) => {
          const IconoPaso = p.icono
          return (
            <li key={p.titulo} className="flex gap-3 rounded-2xl border border-slate-200 p-3">
              <div className="relative grid size-11 shrink-0 place-items-center rounded-xl bg-navy-50 text-navy-700">
                <IconoPaso className="size-5" />
                <span className="absolute -top-1.5 -left-1.5 grid size-5 place-items-center rounded-full bg-navy-700 text-[11px] font-bold text-white">
                  {i + 1}
                </span>
              </div>
              <div className="min-w-0">
                <p className="font-bold text-slate-900">{p.titulo}</p>
                <p className="text-sm text-slate-600">{p.texto}</p>
              </div>
            </li>
          )
        })}
      </ol>

      {ayuda.consejo && (
        <p className="mt-3 flex gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          <Lightbulb className="size-5 shrink-0 text-amber-600" />
          {ayuda.consejo}
        </p>
      )}

      <button
        type="button"
        onClick={onCerrar}
        className="mt-5 h-14 w-full rounded-2xl bg-navy-700 text-lg font-bold text-white hover:bg-navy-800"
      >
        Entendido
      </button>
      {/* En celular no hay menú lateral: desde aquí también se reactivan las ayudas */}
      <button
        type="button"
        onClick={onVerTodas}
        className="mt-2 flex h-11 w-full items-center justify-center gap-1.5 rounded-xl text-sm font-semibold text-slate-500 hover:bg-slate-50 md:hidden"
      >
        <RotateCcw className="size-4" />
        Ver ayuda de nuevo en todos los módulos
      </button>
    </Hoja>
  )
}
