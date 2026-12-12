import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { Roles, SesionActual, type Sesion } from '../../common/sesion'
import { RestablecerPasswordDto } from '../auth/auth.dto'
import { ActualizarEmpresaDto, ActualizarUsuarioDto, CrearUsuarioDto } from './empresa.dto'
import { EmpresaService } from './empresa.service'

@ApiTags('Empresa')
@ApiBearerAuth()
@Controller('empresa')
export class EmpresaController {
  constructor(private readonly empresa: EmpresaService) {}

  /** Datos de la tienda (salen en el ticket y en WhatsApp) */
  @Get()
  obtener(@SesionActual() s: Sesion) {
    return this.empresa.obtener(s)
  }

  @Roles('gerente')
  @Patch()
  actualizar(@SesionActual() s: Sesion, @Body() dto: ActualizarEmpresaDto) {
    return this.empresa.actualizar(s, dto)
  }
}

/** Gerentes y vendedores de la empresa. Solo el gerente. */
@ApiTags('Usuarios')
@ApiBearerAuth()
@Roles('gerente')
@Controller('usuarios')
export class UsuariosController {
  constructor(private readonly empresa: EmpresaService) {}

  @Get()
  listar(@SesionActual() s: Sesion) {
    return this.empresa.usuarios(s)
  }

  /** Crea el usuario con una contraseña temporal (escrita o generada) que debe cambiar al entrar */
  @Post()
  crear(@SesionActual() s: Sesion, @Body() dto: CrearUsuarioDto) {
    return this.empresa.crearUsuario(s, dto)
  }

  /** Nombre, rol o activar/desactivar */
  @Patch(':id')
  actualizar(@SesionActual() s: Sesion, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ActualizarUsuarioDto) {
    return this.empresa.actualizarUsuario(s, id, dto)
  }

  /** Recuperación de contraseña: el gerente pone una nueva (escrita o generada) y cierra sus sesiones */
  @Post(':id/restablecer-password')
  @HttpCode(200)
  restablecer(@SesionActual() s: Sesion, @Param('id', ParseUUIDPipe) id: string, @Body() dto: RestablecerPasswordDto) {
    return this.empresa.restablecerPassword(s, id, dto.password)
  }
}
