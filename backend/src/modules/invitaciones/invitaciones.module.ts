import { Body, Controller, Delete, Get, Module, Param, ParseUUIDPipe, Post } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { Throttle } from '@nestjs/throttler'
import { Publico, Roles, SesionActual, type Sesion } from '../../common/sesion'
import { AuthModule } from '../auth/auth.module'
import { AceptarInvitacionDto, CrearInvitacionDto } from './invitaciones.dto'
import { InvitacionesService } from './invitaciones.service'

@ApiTags('Invitaciones')
@Controller('invitaciones')
export class InvitacionesController {
  constructor(private readonly invitaciones: InvitacionesService) {}

  @ApiBearerAuth()
  @Roles('gerente')
  @Get()
  listar(@SesionActual() s: Sesion) {
    return this.invitaciones.listar(s)
  }

  /** Crea la invitación y la manda por correo. El token sale una sola vez, para copiar el enlace como respaldo. */
  @ApiBearerAuth()
  @Roles('gerente')
  @Post()
  crear(@SesionActual() s: Sesion, @Body() dto: CrearInvitacionDto) {
    return this.invitaciones.crear(s, dto)
  }

  @ApiBearerAuth()
  @Roles('gerente')
  @Delete(':id')
  revocar(@SesionActual() s: Sesion, @Param('id', ParseUUIDPipe) id: string) {
    return this.invitaciones.revocar(s, id)
  }

  /** Pública: correo, rol y empresa de la invitación, para la pantalla de registro */
  @Publico()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Get('enlace/:token')
  ver(@Param('token') token: string) {
    return this.invitaciones.ver(token)
  }

  /** Pública: activa la cuenta y devuelve la sesión iniciada */
  @Publico()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('enlace/:token/aceptar')
  aceptar(@Param('token') token: string, @Body() dto: AceptarInvitacionDto) {
    return this.invitaciones.aceptar(token, dto)
  }
}

@Module({
  imports: [AuthModule],
  controllers: [InvitacionesController],
  providers: [InvitacionesService],
})
export class InvitacionesModule {}
