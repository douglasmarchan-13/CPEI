import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, EVENTO_CAMBIO_PENDIENTE, EVENTO_SESION_EXPIRADA, guardarToken, tokenGuardado } from '../services/api'
import { AuthContext, type EmpresaSesion, type EstadoSesion, type RespuestaSesion, type UsuarioSesion } from './sesion'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<EstadoSesion>(() => (tokenGuardado() ? 'cargando' : 'anonimo'))
  const [usuario, setUsuario] = useState<UsuarioSesion | null>(null)
  const [empresa, setEmpresa] = useState<EmpresaSesion | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)

  const cerrarSesion = useCallback((motivo?: string) => {
    guardarToken(null)
    setUsuario(null)
    setEmpresa(null)
    setEstado('anonimo')
    setAviso(motivo ?? null)
  }, [])

  const entrarCon = useCallback((r: RespuestaSesion) => {
    guardarToken(r.token)
    setUsuario(r.usuario)
    if (r.empresa !== undefined) setEmpresa(r.empresa)
    setAviso(null)
    setEstado('autenticado')
  }, [])

  // Al abrir la app con un token guardado: validar con el backend quién es
  useEffect(() => {
    if (!tokenGuardado()) return
    let vigente = true
    api
      .get<{ usuario: UsuarioSesion; empresa: EmpresaSesion | null }>('/auth/yo')
      .then((r) => {
        if (!vigente) return
        setUsuario(r.usuario)
        setEmpresa(r.empresa)
        setEstado('autenticado')
      })
      .catch(() => vigente && cerrarSesion())
    return () => {
      vigente = false
    }
  }, [cerrarSesion])

  // Avisos del cliente de la API
  useEffect(() => {
    const expirada = () => cerrarSesion('Tu sesión terminó. Vuelve a iniciar sesión.')
    const pendiente = () => setUsuario((u) => (u ? { ...u, debeCambiarPassword: true } : u))
    window.addEventListener(EVENTO_SESION_EXPIRADA, expirada)
    window.addEventListener(EVENTO_CAMBIO_PENDIENTE, pendiente)
    return () => {
      window.removeEventListener(EVENTO_SESION_EXPIRADA, expirada)
      window.removeEventListener(EVENTO_CAMBIO_PENDIENTE, pendiente)
    }
  }, [cerrarSesion])

  const iniciarSesion = useCallback(
    async (email: string, password: string) => {
      const r = await api.post<RespuestaSesion>('/auth/login', { email, password })
      entrarCon(r)
      return r.usuario
    },
    [entrarCon],
  )

  const cambiarPassword = useCallback(
    async (actual: string, nueva: string) => {
      const r = await api.post<RespuestaSesion>('/auth/cambiar-password', { actual, nueva })
      entrarCon(r)
    },
    [entrarCon],
  )

  const valor = useMemo(
    () => ({ estado, usuario, empresa, iniciarSesion, entrarCon, cambiarPassword, cerrarSesion, aviso }),
    [estado, usuario, empresa, iniciarSesion, entrarCon, cambiarPassword, cerrarSesion, aviso],
  )
  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>
}
