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

  return {
    puerto,
    databaseUrl: env.DATABASE_URL!.trim(),
    databaseSsl: ['true', '1', 'si', 'sí'].includes((env.DATABASE_SSL ?? 'false').trim().toLowerCase()),
    jwtSecret,
    jwtExpiraEn: env.JWT_EXPIRES_IN?.trim() || '12h',
    corsOrigen,
    appUrl: (env.APP_URL?.trim() || corsOrigen[0] || 'http://localhost:5173').replace(/\/$/, ''),
    brevoApiKey: env.BREVO_API_KEY?.trim() ?? '',
    correoRemitente: env.CORREO_REMITENTE?.trim() ?? '',
  }
}

export const CONFIGURACION = Symbol('CONFIGURACION')
