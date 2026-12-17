/**
 * Variables de entorno. Se validan al arrancar para fallar pronto
 * con un mensaje claro si falta algo.
 */
export interface Configuracion {
  puerto: number
  databaseUrl: string
  databaseSsl: boolean
  jwtSecret: string
  jwtExpiraEn: string
  corsOrigen: string[]
  /** URL pública del frontend, para armar los enlaces de los correos */
  appUrl: string
  /** Llave de la API de Brevo. Vacía = los correos no se envían, solo se escriben en la consola */
  brevoApiKey: string
  /** Remitente verificado en Brevo, ej. "CPEI <no-responder@tudominio.com>" */
  correoRemitente: string
  /** NODE_ENV=production */
  produccion: boolean
  /** Publicar la documentación Swagger en /api/docs (por defecto solo fuera de producción) */
  docsPublicas: boolean
  /**
   * Cuántos proxies hay delante de la API (Render pone uno). Sin esto, todas las peticiones
   * parecen venir de la misma IP y los límites de intentos se reparten entre todos los usuarios.
   */
  proxies: number
}

const SI = ['true', '1', 'si', 'sí']
const NO = ['false', '0', 'no']

/** true/false explícito, o el valor por defecto si la variable no viene */
function bandera(valor: string | undefined, porDefecto: boolean, nombre: string): boolean {
  const v = valor?.trim().toLowerCase()
  if (!v) return porDefecto
  if (SI.includes(v)) return true
  if (NO.includes(v)) return false
  throw new Error(`${nombre} debe ser true o false`)
}

export function leerConfiguracion(env: Record<string, string | undefined> = process.env): Configuracion {
  const faltan = ['DATABASE_URL', 'JWT_SECRET'].filter((k) => !env[k]?.trim())
  if (faltan.length) throw new Error(`Faltan variables de entorno: ${faltan.join(', ')}. Copia .env.example como .env y llénalo.`)

  const jwtSecret = env.JWT_SECRET!.trim()
  if (jwtSecret.length < 32) throw new Error('JWT_SECRET debe tener al menos 32 caracteres')

  const puerto = Number(env.PORT ?? 3000)
  if (!Number.isInteger(puerto) || puerto <= 0) throw new Error('PORT debe ser un número de puerto válido')

  const corsOrigen = (env.CORS_ORIGIN ?? 'http://localhost:5173')
    .split(',')
    // Sin '/' final: el navegador manda el origen sin ella
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean)

  const produccion = env.NODE_ENV?.trim() === 'production'
  const proxies = env.TRUST_PROXY?.trim() ? Number(env.TRUST_PROXY.trim()) : produccion ? 1 : 0
  if (!Number.isInteger(proxies) || proxies < 0) throw new Error('TRUST_PROXY debe ser un número entero (0 si no hay proxy)')

  return {
    puerto,
    databaseUrl: env.DATABASE_URL!.trim(),
    databaseSsl: bandera(env.DATABASE_SSL, false, 'DATABASE_SSL'),
    jwtSecret,
    jwtExpiraEn: env.JWT_EXPIRES_IN?.trim() || '12h',
    corsOrigen,
    appUrl: (env.APP_URL?.trim() || corsOrigen[0] || 'http://localhost:5173').replace(/\/$/, ''),
    brevoApiKey: env.BREVO_API_KEY?.trim() ?? '',
    correoRemitente: env.CORREO_REMITENTE?.trim() ?? '',
    produccion,
    docsPublicas: bandera(env.API_DOCS, !produccion, 'API_DOCS'),
    proxies,
  }
}

export const CONFIGURACION = Symbol('CONFIGURACION')
