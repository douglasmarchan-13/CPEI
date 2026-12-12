import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { Cargando } from '../../auth/RutaProtegida'
import { inicioDe, useAuth } from '../../auth/sesion'
import { textoError } from '../../services/api'
import { useAviso } from '../../store/contextos'
import { useEnvio } from '../../store/useEnvio'
import { BotonPrincipal, CampoPassword, Etiqueta, MensajeError, PantallaAcceso } from './PantallaAcceso'
import { errorPassword } from '../../auth/validacion'

/**
 * Cambio de contraseña. Es obligatorio la primera vez (o después de que un gerente
 * la restablece): mientras debeCambiarPassword sea true no se puede usar nada más.
 */
export function CambiarPasswordPage() {
  const { estado, usuario, cambiarPassword, cerrarSesion } = useAuth()
  const { avisar } = useAviso()
  const navegar = useNavigate()
  const [actual, setActual] = useState('')
  const [nueva, setNueva] = useState('')
  const [confirmacion, setConfirmacion] = useState('')
  const [error, setError] = useState<string | null>(null)
  const { enviando, enviar } = useEnvio()

  if (estado === 'cargando') return <Cargando />
  if (!usuario) return <Navigate to="/login" replace />
  const obligatorio = usuario.debeCambiarPassword

  const guardar = () =>
    enviar(async () => {
      const err = errorPassword(nueva, confirmacion) ?? (nueva === actual ? 'La contraseña nueva debe ser distinta a la actual.' : null)
      setError(err)
      if (err) return
      try {
        await cambiarPassword(actual, nueva)
        avisar('Contraseña actualizada')
        navegar(inicioDe(usuario.rol), { replace: true })
      } catch (e) {
        setError(textoError(e, 'No se pudo cambiar la contraseña'))
      }
    })

  return (
    <PantallaAcceso
      titulo={obligatorio ? 'Elige tu contraseña' : 'Cambiar contraseña'}
      subtitulo={
        obligatorio ? (
          <>
            Hola, <b>{usuario.nombre}</b>. Estás usando una contraseña temporal: elige una nueva para continuar.
          </>
        ) : (
          'Al cambiarla se cerrarán tus sesiones en otros dispositivos.'
        )
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void guardar()
        }}
      >
        {/* Para que el navegador asocie la contraseña al usuario correcto */}
        <input type="email" value={usuario.email} autoComplete="username" readOnly hidden />
        <Etiqueta htmlFor="actual">{obligatorio ? 'Contraseña temporal' : 'Contraseña actual'}</Etiqueta>
        <CampoPassword id="actual" valor={actual} onCambio={setActual} autoComplete="current-password" autoFocus />
        <div className="mt-4">
          <Etiqueta htmlFor="nueva">Contraseña nueva</Etiqueta>
          <CampoPassword id="nueva" valor={nueva} onCambio={setNueva} autoComplete="new-password" placeholder="Al menos 8 caracteres" />
        </div>
        <div className="mt-4">
          <Etiqueta htmlFor="confirmacion">Repite la contraseña nueva</Etiqueta>
          <CampoPassword id="confirmacion" valor={confirmacion} onCambio={setConfirmacion} autoComplete="new-password" />
        </div>
        <MensajeError texto={error} />
        <BotonPrincipal enviando={enviando}>Guardar contraseña</BotonPrincipal>
      </form>
      <button
        type="button"
        onClick={() => (obligatorio ? cerrarSesion() : navegar(-1))}
        className="mt-3 h-12 w-full rounded-2xl font-bold text-slate-500 hover:bg-slate-50"
      >
        {obligatorio ? 'Cerrar sesión' : 'Cancelar'}
      </button>
    </PantallaAcceso>
  )
}
