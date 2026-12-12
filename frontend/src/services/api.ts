/**
 * Cliente de la API del backend (NestJS). Todas las rutas cuelgan de /api.
 * El token de sesión se guarda en localStorage y se manda en Authorization: Bearer …
 */

const BASE = `${(import.meta.env.VITE_API_URL ?? 'http://localhost:3000').replace(/\/$/, '')}/api`
const CLAVE_TOKEN = 'cpei:token'

/** Avisos globales para el AuthProvider */
export const EVENTO_SESION_EXPIRADA = 'cpei:sesion-expirada'
export const EVENTO_CAMBIO_PENDIENTE = 'cpei:cambio-password-pendiente'

export class ApiError extends Error {
  readonly status: number
  readonly code?: string
  constructor(status: number, message: string, code?: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

export const tokenGuardado = () => localStorage.getItem(CLAVE_TOKEN)
export function guardarToken(token: string | null) {
  if (token) localStorage.setItem(CLAVE_TOKEN, token)
  else localStorage.removeItem(CLAVE_TOKEN)
}

/** Mensaje legible de un error de NestJS ({ message: string | string[] }) */
function mensajeDe(cuerpo: unknown, status: number): string {
  const m = (cuerpo as { message?: unknown } | null)?.message
  if (Array.isArray(m)) return m.join('. ')
  if (typeof m === 'string' && m) return m
  if (status === 0) return 'No hay conexión con el servidor'
  return status >= 500 ? 'El servidor tuvo un problema; intenta de nuevo' : 'No se pudo completar la acción'
}

async function pedir<T>(metodo: string, ruta: string, cuerpo?: unknown): Promise<T> {
  const token = tokenGuardado()
  let r: Response
  try {
    r = await fetch(BASE + ruta, {
      method: metodo,
      headers: {
        ...(cuerpo !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: cuerpo !== undefined ? JSON.stringify(cuerpo) : undefined,
    })
  } catch {
    throw new ApiError(0, mensajeDe(null, 0))
  }
  const texto = await r.text()
  let json: unknown = null
  try {
    json = texto ? JSON.parse(texto) : null
  } catch {
    json = null
  }
  if (!r.ok) {
    const code = (json as { code?: string } | null)?.code
    // Sesión vencida o cerrada (contraseña restablecida, usuario desactivado…)
    if (r.status === 401 && token) window.dispatchEvent(new Event(EVENTO_SESION_EXPIRADA))
    if (r.status === 403 && code === 'CAMBIO_PASSWORD_PENDIENTE') window.dispatchEvent(new Event(EVENTO_CAMBIO_PENDIENTE))
    throw new ApiError(r.status, mensajeDe(json, r.status), code)
  }
  return json as T
}

export const api = {
  get: <T>(ruta: string) => pedir<T>('GET', ruta),
  post: <T>(ruta: string, cuerpo: unknown = {}) => pedir<T>('POST', ruta, cuerpo),
  patch: <T>(ruta: string, cuerpo: unknown) => pedir<T>('PATCH', ruta, cuerpo),
  delete: <T>(ruta: string) => pedir<T>('DELETE', ruta),
}

/** Para mostrar un error cualquiera en un aviso */
export const textoError = (e: unknown, porDefecto = 'No se pudo completar la acción') =>
  e instanceof Error && e.message ? e.message : porDefecto

/** Encoda un folio o clave para usarlo en la ruta */
export const seg = (s: string) => encodeURIComponent(s)
