import { Loader2, Lock, MailCheck } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { inicioDe, useAuth, type RespuestaSesion } from '../../auth/sesion'
import { errorPassword } from '../../auth/validacion'
import { claseInput } from '../../components/ui'
import { api, textoError } from '../../services/api'
import { useEnvio } from '../../store/useEnvio'
import { BotonPrincipal, CampoPassword, Etiqueta, MensajeError, PantallaAcceso } from './PantallaAcceso'

const claseVolver =
  'mt-6 grid h-14 w-full place-items-center rounded-2xl border-2 border-slate-200 font-bold text-slate-700 hover:bg-slate-50'

/** /recuperar: pide el correo y manda un enlace para elegir contraseña nueva */
export function RecuperarPage() {
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [enviado, setEnviado] = useState(false)
  const { enviando, enviar } = useEnvio()

  const solicitar = () =>
    enviar(async () => {
      const err = !email.includes('@') ? 'Escribe un correo válido.' : null
      setError(err)
      if (err) return
      try {
        await api.post('/auth/recuperar', { email: email.trim() })
        setEnviado(true)
      } catch (e) {
        setError(textoError(e, 'No se pudo enviar el correo'))
      }
    })

  if (enviado) {
    return (
      <PantallaAcceso titulo="Revisa tu correo">
        <p className="flex gap-3 rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-900">
          <MailCheck className="size-6 shrink-0" />
          <span>
            Si <b>{email.trim()}</b> tiene una cuenta, le llegará un enlace para elegir una contraseña nueva. Vence en 60 minutos. Revisa
            también la carpeta de spam.
          </span>
        </p>
        <Link to="/login" className={claseVolver}>
          Volver a iniciar sesión
        </Link>
      </PantallaAcceso>
    )
  }

  return (
    <PantallaAcceso titulo="¿Olvidaste tu contraseña?" subtitulo="Escribe tu correo y te mandamos un enlace para elegir una nueva.">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void solicitar()
        }}
      >
        <Etiqueta htmlFor="email">Correo</Etiqueta>
        <input
          id="email"
          type="email"
          className={claseInput}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="username"
          autoFocus
          required
        />
        <MensajeError texto={error} />
        <BotonPrincipal enviando={enviando}>Enviar enlace</BotonPrincipal>
      </form>
      <p className="mt-4 text-xs text-slate-500">
        ¿No te llega el correo? Un gerente de tu tienda también puede restablecerla en <b>Usuarios → Restablecer contraseña</b>.
      </p>
      <Link to="/login" className={claseVolver}>
        Volver a iniciar sesión
      </Link>
    </PantallaAcceso>
  )
}

/** /recuperar/:token: el enlace del correo. Pide la contraseña nueva y deja la sesión iniciada. */
export function NuevaPasswordPage() {
  const { token = '' } = useParams()
  const { entrarCon, cerrarSesion, estado } = useAuth()
  const navegar = useNavigate()
  const [email, setEmail] = useState<string | null>(null)
  const [errorCarga, setErrorCarga] = useState<string | null>(null)
  const [password, setPassword] = useState('')
  const [confirmacion, setConfirmacion] = useState('')
  const [error, setError] = useState<string | null>(null)
  const { enviando, enviar } = useEnvio()

  useEffect(() => {
    let vigente = true
    api
      .get<{ email: string }>(`/auth/recuperar/${encodeURIComponent(token)}`)
      .then((r) => vigente && setEmail(r.email))
      .catch((e) => vigente && setErrorCarga(textoError(e, 'El enlace no es válido')))
    return () => {
      vigente = false
    }
  }, [token])

  const guardar = () =>
    enviar(async () => {
      const err = errorPassword(password, confirmacion)
      setError(err)
      if (err) return
      try {
        const r = await api.post<RespuestaSesion>(`/auth/recuperar/${encodeURIComponent(token)}`, { password })
        if (estado === 'autenticado') cerrarSesion()
        entrarCon(r)
        navegar(inicioDe(r.usuario.rol), { replace: true })
      } catch (e) {
        setError(textoError(e, 'No se pudo cambiar la contraseña'))
      }
    })

  if (errorCarga) {
    return (
      <PantallaAcceso titulo="Enlace no disponible">
        <p className="rounded-xl bg-amber-50 p-4 text-sm font-semibold text-amber-900">{errorCarga}</p>
        <Link to="/recuperar" className={claseVolver}>
          Pedir un enlace nuevo
        </Link>
      </PantallaAcceso>
    )
  }

  if (!email) {
    return (
      <PantallaAcceso titulo="Contraseña nueva">
        <p className="flex items-center gap-2 text-sm font-semibold text-slate-500">
          <Loader2 className="size-5 animate-spin" /> Revisando el enlace…
        </p>
      </PantallaAcceso>
    )
  }

  return (
    <PantallaAcceso titulo="Elige tu contraseña nueva">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void guardar()
        }}
      >
        <p className="mb-1.5 text-sm font-bold text-slate-700">Correo</p>
        <div className="flex h-14 items-center justify-between gap-2 rounded-2xl border-2 border-slate-200 bg-slate-100 px-4 text-slate-600">
          <span className="truncate">{email}</span>
          <Lock className="size-4 shrink-0" />
        </div>
        <input type="email" value={email} autoComplete="username" readOnly hidden />
        <div className="mt-4">
          <Etiqueta htmlFor="password">Contraseña nueva</Etiqueta>
          <CampoPassword
            id="password"
            valor={password}
            onCambio={setPassword}
            autoComplete="new-password"
            placeholder="Al menos 8 caracteres"
          />
        </div>
        <div className="mt-4">
          <Etiqueta htmlFor="confirmacion">Repite la contraseña</Etiqueta>
          <CampoPassword id="confirmacion" valor={confirmacion} onCambio={setConfirmacion} autoComplete="new-password" />
        </div>
        <MensajeError texto={error} />
        <BotonPrincipal enviando={enviando}>Guardar y entrar</BotonPrincipal>
      </form>
    </PantallaAcceso>
  )
}
