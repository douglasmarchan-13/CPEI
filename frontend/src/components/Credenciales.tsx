import { Copy, KeyRound, Mail, MailWarning, Shuffle } from 'lucide-react'
import type { ModoPassword } from '../auth/validacion'
import { useAviso } from '../store/contextos'
import { copiarTexto } from '../utils/portapapeles'
import { IconoWhatsApp, Segmentado, claseInput } from './ui'

/** Elegir entre generar la contraseña temporal o escribirla a mano */
export function ElegirPassword({
  modo,
  onModo,
  password,
  onPassword,
}: {
  modo: ModoPassword
  onModo(m: ModoPassword): void
  password: string
  onPassword(p: string): void
}) {
  return (
    <div>
      <span className="mb-1.5 block text-sm font-bold text-slate-700">Contraseña temporal</span>
      <Segmentado<ModoPassword>
        opciones={[
          { valor: 'generar', etiqueta: 'Generarla' },
          { valor: 'escribir', etiqueta: 'Escribirla' },
        ]}
        valor={modo}
        onCambio={onModo}
      />
      {modo === 'escribir' ? (
        <input
          className={`${claseInput} mt-2`}
          value={password}
          onChange={(e) => onPassword(e.target.value)}
          placeholder="Al menos 8 caracteres"
          autoComplete="new-password"
        />
      ) : (
        <p className="mt-2 flex items-center gap-2 text-sm text-slate-500">
          <Shuffle className="size-4" /> Se genera una segura al guardar (fácil de dictar).
        </p>
      )}
      <p className="mt-2 text-xs text-slate-500">La persona tendrá que cambiarla la primera vez que entre.</p>
    </div>
  )
}

/**
 * Muestra la contraseña temporal UNA vez (no se puede volver a consultar) para
 * copiarla o mandarla por WhatsApp junto con el correo.
 */
export function ContrasenaTemporal({ email, password, nombre }: { email: string; password: string; nombre?: string }) {
  const { avisar } = useAviso()
  const mensaje = `Hola${nombre ? ` ${nombre}` : ''}, estos son tus datos para entrar a CPEI:\n${window.location.origin}/login\nCorreo: ${email}\nContraseña temporal: ${password}\nAl entrar te pedirá que elijas una nueva.`
  return (
    <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50 p-4">
      <p className="flex items-center gap-2 text-sm font-bold text-emerald-900">
        <KeyRound className="size-4" /> Contraseña temporal
      </p>
      <p className="mt-2 rounded-xl bg-white px-4 py-3 font-mono text-xl font-bold tracking-wide text-slate-900 select-all">{password}</p>
      <p className="mt-2 text-xs text-emerald-900">
        Cópiala ahora: por seguridad no se vuelve a mostrar. Correo para entrar: <b>{email}</b>
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={async () => avisar((await copiarTexto(mensaje)) ? 'Datos de acceso copiados' : 'No se pudo copiar', 'ok')}
          className="flex h-11 items-center justify-center gap-2 rounded-xl bg-white font-bold text-slate-700 hover:bg-slate-100"
        >
          <Copy className="size-4" /> Copiar
        </button>
        <a
          href={`https://wa.me/?text=${encodeURIComponent(mensaje)}`}
          target="_blank"
          rel="noreferrer"
          className="flex h-11 items-center justify-center gap-2 rounded-xl bg-whatsapp font-bold text-white hover:bg-whatsapp-dark"
        >
          <IconoWhatsApp className="size-4" /> WhatsApp
        </a>
      </div>
    </div>
  )
}

/** Enlace de invitación para copiar o mandar por WhatsApp */
/** Resultado de enviar una invitación por correo, con el enlace como respaldo */
export function InvitacionEnviada({ enlace, email, correoEnviado }: { enlace: string; email: string; correoEnviado: boolean }) {
  return (
    <div className="space-y-3">
      {correoEnviado ? (
        <p className="flex items-start gap-2 rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-900">
          <Mail className="mt-0.5 size-4 shrink-0" />
          <span>
            Enviamos la invitación a <b>{email}</b>. Al abrir el correo elegirá su nombre y contraseña. Si no le llega, que revise spam o
            compártele el enlace de abajo.
          </span>
        </p>
      ) : (
        <p className="flex items-start gap-2 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900">
          <MailWarning className="mt-0.5 size-4 shrink-0" />
          <span>
            No se pudo enviar el correo a <b>{email}</b>. La invitación sí quedó creada: compártele el enlace de abajo.
          </span>
        </p>
      )}
      <EnlaceInvitacion enlace={enlace} email={email} />
    </div>
  )
}

export function EnlaceInvitacion({ enlace, email }: { enlace: string; email: string }) {
  const { avisar } = useAviso()
  const mensaje = `Te invito a usar CPEI. Abre este enlace para activar tu cuenta (${email}):\n${enlace}`
  return (
    <div className="rounded-2xl border-2 border-sky-200 bg-sky-50 p-4">
      <p className="text-sm font-bold text-sky-900">Enlace de invitación (vence en 7 días)</p>
      <p className="mt-2 rounded-xl bg-white px-3 py-2 font-mono text-xs break-all text-slate-700 select-all">{enlace}</p>
      <p className="mt-2 text-xs text-sky-900">Cópialo ahora: por seguridad no se vuelve a mostrar. Si se pierde, invita de nuevo.</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={async () => avisar((await copiarTexto(enlace)) ? 'Enlace copiado' : 'No se pudo copiar', 'ok')}
          className="flex h-11 items-center justify-center gap-2 rounded-xl bg-white font-bold text-slate-700 hover:bg-slate-100"
        >
          <Copy className="size-4" /> Copiar
        </button>
        <a
          href={`https://wa.me/?text=${encodeURIComponent(mensaje)}`}
          target="_blank"
          rel="noreferrer"
          className="flex h-11 items-center justify-center gap-2 rounded-xl bg-whatsapp font-bold text-white hover:bg-whatsapp-dark"
        >
          <IconoWhatsApp className="size-4" /> WhatsApp
        </a>
      </div>
    </div>
  )
}
