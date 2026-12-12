import { Eye, EyeOff, Shirt } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { claseInput } from '../../components/ui'

/** Marco centrado para login, recuperar contraseña, invitación y cambio de contraseña */
export function PantallaAcceso({ titulo, subtitulo, children }: { titulo: string; subtitulo?: ReactNode; children: ReactNode }) {
  return (
    <div className="grid min-h-dvh place-items-center bg-gradient-to-b from-navy-800 to-navy-900 px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center justify-center gap-3 text-white">
          <span className="grid size-12 place-items-center rounded-2xl bg-white/15">
            <Shirt className="size-6" />
          </span>
          <div>
            <p className="text-lg leading-tight font-extrabold">CPEI</p>
            <p className="text-xs text-navy-200">Punto de venta de uniformes</p>
          </div>
        </div>
        <div className="rounded-3xl bg-white p-6 shadow-2xl md:p-8">
          <h1 className="text-2xl font-extrabold text-slate-900">{titulo}</h1>
          {subtitulo && <div className="mt-1 text-sm text-slate-500">{subtitulo}</div>}
          <div className="mt-6">{children}</div>
        </div>
      </div>
    </div>
  )
}

/** Campo de contraseña con botón para mostrarla */
export function CampoPassword({
  id,
  valor,
  onCambio,
  autoComplete,
  autoFocus,
  placeholder,
}: {
  id: string
  valor: string
  onCambio(v: string): void
  autoComplete: 'current-password' | 'new-password'
  autoFocus?: boolean
  placeholder?: string
}) {
  const [ver, setVer] = useState(false)
  return (
    <div className="relative">
      <input
        id={id}
        type={ver ? 'text' : 'password'}
        className={`${claseInput} pr-14`}
        value={valor}
        onChange={(e) => onCambio(e.target.value)}
        autoComplete={autoComplete}
        autoFocus={autoFocus}
        placeholder={placeholder}
        required
      />
      <button
        type="button"
        onClick={() => setVer((v) => !v)}
        aria-label={ver ? 'Ocultar contraseña' : 'Mostrar contraseña'}
        className="absolute top-1/2 right-2 grid size-10 -translate-y-1/2 place-items-center rounded-xl text-slate-500 hover:bg-slate-100"
      >
        {ver ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
      </button>
    </div>
  )
}

export function Etiqueta({ htmlFor, children }: { htmlFor: string; children: ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-bold text-slate-700">
      {children}
    </label>
  )
}

export function BotonPrincipal({ children, enviando, disabled }: { children: ReactNode; enviando?: boolean; disabled?: boolean }) {
  return (
    <button
      type="submit"
      disabled={enviando || disabled}
      className="mt-6 h-14 w-full rounded-2xl bg-navy-700 text-lg font-bold text-white hover:bg-navy-800 disabled:cursor-not-allowed disabled:opacity-50"
    >
      {enviando ? 'Un momento…' : children}
    </button>
  )
}

export function MensajeError({ texto }: { texto: string | null }) {
  if (!texto) return null
  return <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700">{texto}</p>
}
