import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { JwtService } from '@nestjs/jwt'
import { InjectDataSource } from '@nestjs/typeorm'
import type { Request } from 'express'
import type { DataSource } from 'typeorm'
import type { Rol } from '../../common/dominio'
import { ES_PUBLICO, PERMITE_CAMBIO_PENDIENTE, ROLES_PERMITIDOS, type Sesion, type TokenPayload } from '../../common/sesion'

/** Código que el frontend usa para mandar a la pantalla de "cambia tu contraseña" */
export const CODIGO_CAMBIO_PENDIENTE = 'CAMBIO_PASSWORD_PENDIENTE'

interface FilaUsuario {
  id: string
  empresa_id: string | null
  nombre: string
  email: string
  rol: Rol
  zona: string | null
  debe_cambiar_password: boolean
  password_actualizado_en: Date
}

/**
 * Revisa el token "Authorization: Bearer …" en todas las rutas (salvo las @Publico)
 * y comprueba en cada petición que:
 * - el usuario siga activo y su empresa también (el super admin no tiene empresa);
 * - el token sea posterior al último cambio de contraseña (restablecerla cierra sesiones);
 * - tenga el rol que pide @Roles(). Sin @Roles la ruta es de gerente y vendedor:
 *   el super admin solo entra a las rutas que lo nombran explícitamente;
 * - si debe cambiar su contraseña, solo use las rutas @PermiteCambioPendiente.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    @InjectDataSource() private readonly db: DataSource,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const objetivos = [ctx.getHandler(), ctx.getClass()]
    if (this.reflector.getAllAndOverride<boolean>(ES_PUBLICO, objetivos)) return true

    const req = ctx.switchToHttp().getRequest<Request & { sesion?: Sesion }>()
    const [tipo, token] = (req.headers.authorization ?? '').split(' ')
    if (tipo !== 'Bearer' || !token) throw new UnauthorizedException('Inicia sesión para continuar')

    let payload: TokenPayload
    try {
      payload = await this.jwt.verifyAsync<TokenPayload>(token)
    } catch {
      throw new UnauthorizedException('La sesión expiró o no es válida; vuelve a iniciar sesión')
    }

    const filas: FilaUsuario[] = await this.db.query(
      `select u.id, u.empresa_id, u.nombre, u.email, u.rol, e.zona_horaria as zona,
              u.debe_cambiar_password, u.password_actualizado_en
         from usuarios u left join empresas e on e.id = u.empresa_id
        where u.id = $1
          and u.empresa_id is not distinct from $2
          and u.activo
          and (u.rol = 'super_admin' or e.activa)`,
      [payload.sub, payload.emp ?? null],
    )
    const u = filas[0]
    if (!u) throw new UnauthorizedException('El usuario ya no tiene acceso')

    // Contraseña cambiada o restablecida después de emitir el token
    if (payload.iat !== undefined && Math.floor(new Date(u.password_actualizado_en).getTime() / 1000) > payload.iat) {
      throw new UnauthorizedException('Tu contraseña cambió; vuelve a iniciar sesión')
    }

    req.sesion = {
      usuarioId: u.id,
      empresaId: u.empresa_id ?? '',
      nombre: u.nombre,
      email: u.email,
      rol: u.rol,
      zona: u.zona ?? 'America/Mexico_City',
      debeCambiarPassword: u.debe_cambiar_password,
    }

    const roles = this.reflector.getAllAndOverride<Rol[] | undefined>(ROLES_PERMITIDOS, objetivos)
    const permitidos: readonly Rol[] = roles?.length ? roles : ['gerente', 'vendedor']
    if (!permitidos.includes(u.rol)) throw new ForbiddenException('Tu usuario no tiene permiso para esta acción')

    if (u.debe_cambiar_password && !this.reflector.getAllAndOverride<boolean>(PERMITE_CAMBIO_PENDIENTE, objetivos)) {
      throw new ForbiddenException({ statusCode: 403, code: CODIGO_CAMBIO_PENDIENTE, message: 'Antes de continuar cambia tu contraseña' })
    }
    return true
  }
}
