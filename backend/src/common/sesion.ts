import { createParamDecorator, SetMetadata, type ExecutionContext } from '@nestjs/common'
import type { Rol } from './dominio'

/**
 * Quién hace la petición. Todo se filtra por su empresa.
 *
 * El super admin no tiene empresa: su empresaId es '' y el AuthGuard solo
 * lo deja entrar a rutas marcadas con @Roles('super_admin', …), que nunca
 * consultan datos de una empresa a partir de la sesión.
 */
export interface Sesion {
  usuarioId: string
  empresaId: string
  nombre: string
  email: string
  rol: Rol
  /** Zona horaria de la empresa (para fechas "de hoy", recibos, vencimientos) */
  zona: string
  /** Tiene que cambiar su contraseña antes de usar el sistema */
  debeCambiarPassword: boolean
  /** Lo que el servicio anota para la bitácora (valores de antes de una edición) */
  bitacora?: NotaBitacora
}

/** Notas de un servicio para la bitácora de esta petición */
export interface NotaBitacora {
  /** Valores antes de editar, con los mismos nombres que la respuesta (para guardar antes → después) */
  antes?: Record<string, unknown>
}

/** Guarda los valores de antes de una edición para que la bitácora registre qué cambió */
export function anotarAntes(s: Sesion, antes: Record<string, unknown>) {
  s.bitacora = { ...s.bitacora, antes }
}

/** Contenido del token de sesión */
export interface TokenPayload {
  sub: string
  /** Empresa del usuario; null para el super admin */
  emp: string | null
  rol: Rol
  /** Lo agrega jwt al firmar (segundos desde 1970) */
  iat?: number
}

export const ES_PUBLICO = 'cpei:publico'
export const ROLES_PERMITIDOS = 'cpei:roles'
export const PERMITE_CAMBIO_PENDIENTE = 'cpei:permite-cambio-pendiente'

/** La ruta no requiere iniciar sesión */
export const Publico = () => SetMetadata(ES_PUBLICO, true)

/** Solo estos roles pueden usar la ruta. Sin @Roles: gerente y vendedor (nunca el super admin). */
export const Roles = (...roles: Rol[]) => SetMetadata(ROLES_PERMITIDOS, roles)

/** La ruta se puede usar aunque el usuario todavía tenga que cambiar su contraseña */
export const PermiteCambioPendiente = () => SetMetadata(PERMITE_CAMBIO_PENDIENTE, true)

/** Inyecta la sesión del usuario en el controlador */
export const SesionActual = createParamDecorator((_: unknown, ctx: ExecutionContext): Sesion => {
  const req = ctx.switchToHttp().getRequest<{ sesion?: Sesion }>()
  if (!req.sesion) throw new Error('La ruta no tiene sesión; ¿falta el AuthGuard?')
  return req.sesion
})
