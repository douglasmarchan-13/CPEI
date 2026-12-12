import { Loader2, Lock } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { NOMBRE_ROL, inicioDe, useAuth, type RespuestaSesion, type RolEmpresa } from '../../auth/sesion'
import { claseInput } from '../../components/ui'
import { api, textoError } from '../../services/api'
import { useEnvio } from '../../store/useEnvio'
import { BotonPrincipal, CampoPassword, Etiqueta, MensajeError, PantallaAcceso } from './PantallaAcceso'
import { errorPassword } from '../../auth/validacion'

interface DatosInvitacion {
  email: string
  rol: RolEmpresa
  empresa: string
  expiraEn: string
}

/**
 * Registro por invitación (/invitacion/:token). Valida el token con el backend,
 * muestra el correo y el rol (bloqueados) y pide nombre y contraseña para activar la cuenta.
 */
export function InvitacionPage() {
  const { token = '' } = useParams()
  const { entrarCon, cerrarSesion, estado } = useAuth()
  const navegar = useNavigate()
  const [inv, setInv] = useState<DatosInvitacion | null>(null)
  const [errorCarga, setErrorCarga] = useState<string | null>(null)
  const [nombre, setNombre] = useState('')
  const [password, setPassword] = useState('')
  const [confirmacion, setConfirmacion] = useState('')
  const [error, setError] = useState<string | null>(null)
  const { enviando, enviar } = useEnvio()

  useEffect(() => {
    let vigente = true
    api
      .get<DatosInvitacion>(`/invitaciones/enlace/${encodeURIComponent(token)}`)
      .then((r) => vigente && setInv(r))
      .catch((e) => vigente && setErrorCarga(textoError(e, 'El enlace de invitación no es válido')))
    return () => {
      vigente = false
    }
  }, [token])

  const activar = () =>
    enviar(async () => {
      const err = !nombre.trim() ? 'Escribe tu nombre.' : errorPassword(password, confirmacion)
      setError(err)
      if (err) return
      try {
        const r = await api.post<RespuestaSesion>(`/invitaciones/enlace/${encodeURIComponent(token)}/aceptar`, {
          nombre: nombre.trim(),
          password,
        })
        // Si había otra sesión abierta en este navegador, la nueva la reemplaza
        if (estado === 'autenticado') cerrarSesion()
        entrarCon(r)
        navegar(inicioDe(r.usuario.rol), { replace: true })
      } catch (e) {
        setError(textoError(e, 'No se pudo activar la cuenta'))
      }
    })

  if (errorCarga) {
    return (
      <PantallaAcceso titulo="Invitación no disponible">
        <p className="rounded-xl bg-amber-50 p-4 text-sm font-semibold text-amber-900">{errorCarga}</p>
        <Link
          to="/login"
          className="mt-6 grid h-14 w-full place-items-center rounded-2xl border-2 border-slate-200 font-bold text-slate-700 hover:bg-slate-50"
        >
          Ir a iniciar sesión
        </Link>
      </PantallaAcceso>
    )
  }

  if (!inv) {
    return (
      <PantallaAcceso titulo="Invitación">
        <p className="flex items-center gap-2 text-sm font-semibold text-slate-500">
          <Loader2 className="size-5 animate-spin" /> Revisando el enlace…
        </p>
      </PantallaAcceso>
    )
  }

  const bloqueado = 'flex h-14 items-center justify-between gap-2 rounded-2xl border-2 border-slate-200 bg-slate-100 px-4 text-slate-600'
  return (
    <PantallaAcceso
      titulo="Activa tu cuenta"
      subtitulo={
        <>
          Te invitaron a <b className="text-slate-800">{inv.empresa}</b>. Escribe tu nombre y elige una contraseña.
        </>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void activar()
        }}
      >
        <p className="mb-1.5 text-sm font-bold text-slate-700">Correo</p>
        <div className={bloqueado} title="No se puede cambiar">
          <span className="truncate">{inv.email}</span>
          <Lock className="size-4 shrink-0" />
        </div>
        <input type="email" value={inv.email} autoComplete="username" readOnly hidden />
        <p className="mt-4 mb-1.5 text-sm font-bold text-slate-700">Rol</p>
        <div className={bloqueado} title="No se puede cambiar">
          <span>{NOMBRE_ROL[inv.rol]}</span>
          <Lock className="size-4 shrink-0" />
        </div>

        <div className="mt-4">
          <Etiqueta htmlFor="nombre">Tu nombre</Etiqueta>
          <input
            id="nombre"
            className={claseInput}
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            autoComplete="name"
            autoFocus
            required
          />
        </div>
        <div className="mt-4">
          <Etiqueta htmlFor="password">Contraseña</Etiqueta>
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
        <BotonPrincipal enviando={enviando}>Activar cuenta</BotonPrincipal>
      </form>
    </PantallaAcceso>
  )
}
