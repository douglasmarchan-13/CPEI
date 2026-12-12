import { Loader2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router'
import { inicioDe, useAuth, type Rol } from './sesion'

export function Cargando({ texto = 'Cargando…' }: { texto?: string }) {
  return (
    <div className="grid min-h-dvh place-items-center bg-slate-50">
      <p className="flex items-center gap-2 text-sm font-semibold text-slate-500">
        <Loader2 className="size-5 animate-spin" /> {texto}
      </p>
    </div>
  )
}

/**
 * Deja pasar solo con sesión iniciada y con uno de los roles indicados.
 * - Sin sesión → /login (y regresa a donde iba al entrar).
 * - Con contraseña temporal → /cambiar-password.
 * - Con otro rol → su pantalla de inicio.
 */
export function RutaProtegida({ roles, children }: { roles?: readonly Rol[]; children: ReactNode }) {
  const { estado, usuario } = useAuth()
  const ubicacion = useLocation()

  if (estado === 'cargando') return <Cargando />
  if (estado === 'anonimo' || !usuario) return <Navigate to="/login" replace state={{ desde: ubicacion.pathname }} />
  if (usuario.debeCambiarPassword) return <Navigate to="/cambiar-password" replace />
  if (roles && !roles.includes(usuario.rol)) return <Navigate to={inicioDe(usuario.rol)} replace />
  return <>{children}</>
}
