import { createContext, useContext } from 'react'

export type Rol = 'super_admin' | 'gerente' | 'vendedor'
export type RolEmpresa = Exclude<Rol, 'super_admin'>

export const NOMBRE_ROL: Record<Rol, string> = {
  super_admin: 'Super admin',
  gerente: 'Gerente',
  vendedor: 'Vendedor',
}

export interface UsuarioSesion {
  id: string
  empresaId: string | null
  nombre: string
  email: string
  rol: Rol
  activo: boolean
  debeCambiarPassword: boolean
  ultimoAcceso?: string | null
  creadoEn?: string
}

export interface EmpresaSesion {
  id: string
  nombre: string
  direccion: string
  telefono: string
  rfc: string
  zonaHoraria: string
  /** Aviso de poco inventario: piezas libres con las que se avisa */
  minimoExistencias?: number
  /** WhatsApp (10 dígitos) al que se manda el corte de caja; vacío = elegir contacto */
  whatsappGerente?: string
}

/** Lo que devuelven login, aceptar invitación y cambiar contraseña */
export interface RespuestaSesion {
  token: string
  usuario: UsuarioSesion
  empresa?: EmpresaSesion | null
}

export type EstadoSesion = 'cargando' | 'anonimo' | 'autenticado'

export interface AuthCtx {
  estado: EstadoSesion
  usuario: UsuarioSesion | null
  empresa: EmpresaSesion | null
  iniciarSesion(email: string, password: string): Promise<UsuarioSesion>
  /** Deja la sesión iniciada con una respuesta del backend (p. ej. al aceptar una invitación) */
  entrarCon(r: RespuestaSesion): void
  cambiarPassword(actual: string, nueva: string): Promise<void>
  cerrarSesion(motivo?: string): void
  /** Mensaje para mostrar en el login (sesión expirada, cerrada…) */
  aviso: string | null
}

export const AuthContext = createContext<AuthCtx | null>(null)

export function useAuth(): AuthCtx {
  const v = useContext(AuthContext)
  if (!v) throw new Error('useAuth debe usarse dentro de AuthProvider')
  return v
}

/** Pantalla de inicio según el rol */
export const inicioDe = (rol: Rol) => (rol === 'super_admin' ? '/admin' : rol === 'gerente' ? '/dashboard' : '/pedidos')
