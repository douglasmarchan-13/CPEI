import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { inicioDe, useAuth, type Rol } from '../../auth/sesion'
import { claseInput } from '../../components/ui'
import { textoError } from '../../services/api'
import { useEnvio } from '../../store/useEnvio'
import { BotonPrincipal, CampoPassword, Etiqueta, MensajeError, PantallaAcceso } from './PantallaAcceso'

/** A dónde ir después de entrar: a donde iba (si su rol puede) o a su inicio */
function destino(rol: Rol, desde: string | undefined) {
  if (!desde || desde === '/' || desde.startsWith('/login')) return inicioDe(rol)
  const esAdmin = desde.startsWith('/admin')
  if (rol === 'super_admin') return esAdmin ? desde : inicioDe(rol)
  if (esAdmin) return inicioDe(rol)
  if (rol === 'vendedor' && ['/dashboard', '/usuarios', '/catalogo'].some((r) => desde.startsWith(r))) return inicioDe(rol)
  return desde
}

export function LoginPage() {
  const { estado, usuario, iniciarSesion, aviso } = useAuth()
  const navegar = useNavigate()
  const desde = (useLocation().state as { desde?: string } | null)?.desde
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const { enviando, enviar } = useEnvio()

  // Ya tiene sesión: directo a su pantalla
  if (estado === 'autenticado' && usuario) {
    return <Navigate to={usuario.debeCambiarPassword ? '/cambiar-password' : destino(usuario.rol, desde)} replace />
  }

  const entrar = () =>
    enviar(async () => {
      setError(null)
      try {
        const u = await iniciarSesion(email.trim(), password)
        // Redirección automática según el rol (o al cambio de contraseña obligatorio)
        navegar(u.debeCambiarPassword ? '/cambiar-password' : destino(u.rol, desde), { replace: true })
      } catch (e) {
        setError(textoError(e, 'No se pudo iniciar sesión'))
      }
    })

  return (
    <PantallaAcceso titulo="Iniciar sesión" subtitulo="Entra con el correo y la contraseña que te dio tu gerente.">
      {aviso && <p className="mb-4 rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-800">{aviso}</p>}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void entrar()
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
        <div className="mt-4">
          <Etiqueta htmlFor="password">Contraseña</Etiqueta>
          <CampoPassword id="password" valor={password} onCambio={setPassword} autoComplete="current-password" />
        </div>
        <MensajeError texto={error} />
        <BotonPrincipal enviando={enviando}>Entrar</BotonPrincipal>
      </form>
      <p className="mt-5 text-center text-sm">
        <Link to="/recuperar" className="font-semibold text-navy-600 hover:underline">
          ¿Olvidaste tu contraseña?
        </Link>
      </p>
    </PantallaAcceso>
  )
}
