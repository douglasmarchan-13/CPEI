import { Body, Controller, Get, HttpCode, Param, Post } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { Throttle } from '@nestjs/throttler'
import { ROLES } from '../../common/dominio'
import { PermiteCambioPendiente, Publico, Roles, SesionActual, type Sesion } from '../../common/sesion'
import { CambiarPasswordDto, LoginDto, RecuperarPasswordDto, SolicitarRecuperacionDto } from './auth.dto'
import { AuthService } from './auth.service'

@ApiTags('Sesión')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  /** Inicia sesión y devuelve el token para el encabezado Authorization: Bearer … */
  @Publico()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('login')
  @HttpCode(200)
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto.email, dto.password)
  }

  /** Usuario y empresa de la sesión actual (empresa = null para el super admin) */
  @ApiBearerAuth()
  @Roles(...ROLES)
  @PermiteCambioPendiente()
  @Get('yo')
  yo(@SesionActual() s: Sesion) {
    return this.auth.yo(s)
  }

  /** Cambia la contraseña propia; devuelve un token nuevo (las otras sesiones se cierran) */
  @ApiBearerAuth()
  @Roles(...ROLES)
  @PermiteCambioPendiente()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('cambiar-password')
  @HttpCode(200)
  cambiarPassword(@SesionActual() s: Sesion, @Body() dto: CambiarPasswordDto) {
    return this.auth.cambiarPassword(s, dto.actual, dto.nueva)
  }

  /** Pública: manda por correo un enlace para elegir contraseña nueva (responde igual aunque el correo no exista) */
  @Publico()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('recuperar')
  @HttpCode(200)
  solicitarRecuperacion(@Body() dto: SolicitarRecuperacionDto) {
    return this.auth.solicitarRecuperacion(dto.email)
  }

  @Publico()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Get('recuperar/:token')
  verRecuperacion(@Param('token') token: string) {
    return this.auth.verRecuperacion(token)
  }

  /** Pública: pone la contraseña nueva y devuelve la sesión iniciada */
  @Publico()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('recuperar/:token')
  @HttpCode(200)
  recuperar(@Param('token') token: string, @Body() dto: RecuperarPasswordDto) {
    return this.auth.recuperar(token, dto.password)
  }
}
