import { Body, Controller, Get, HttpCode, Module, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { IsBoolean } from 'class-validator'
import { Roles, SesionActual, type Sesion } from '../../common/sesion'
import { RestablecerPasswordDto } from '../auth/auth.dto'
import { AuthModule } from '../auth/auth.module'
import { ActualizarEmpresaAdminDto, CrearEmpresaDto, GerenteInicialDto } from './admin.dto'
import { AdminService } from './admin.service'

class ActivarDto {
  @IsBoolean()
  activo: boolean
}

/** Panel del super admin. Ningún otro rol entra aquí, y el super admin no entra a la operación. */
@ApiTags('Super admin')
@ApiBearerAuth()
@Roles('super_admin')
@Controller('admin')
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  /** Empresas con sus gerentes y un resumen (usuarios, vendedores, pedidos) */
  @Get('empresas')
  empresas() {
    return this.admin.empresas()
  }

  /** Crea una empresa y su gerente inicial. Devuelve la contraseña temporal del gerente. */
  @Post('empresas')
  crear(@SesionActual() s: Sesion, @Body() dto: CrearEmpresaDto) {
    return this.admin.crearEmpresa(s, dto)
  }

  /** Datos de la empresa o activarla/desactivarla */
  @Patch('empresas/:id')
  actualizar(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ActualizarEmpresaAdminDto) {
    return this.admin.actualizarEmpresa(id, dto)
  }

  @Post('empresas/:id/gerentes')
  agregarGerente(@SesionActual() s: Sesion, @Param('id', ParseUUIDPipe) id: string, @Body() dto: GerenteInicialDto) {
    return this.admin.agregarGerente(s, id, dto)
  }

  @Post('usuarios/:id/restablecer-password')
  @HttpCode(200)
  restablecer(@SesionActual() s: Sesion, @Param('id', ParseUUIDPipe) id: string, @Body() dto: RestablecerPasswordDto) {
    return this.admin.restablecerPassword(s, id, dto.password)
  }

  @Patch('usuarios/:id')
  activar(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ActivarDto) {
    return this.admin.activarUsuario(id, dto.activo)
  }
}

@Module({
  imports: [AuthModule],
  controllers: [AdminController],
  providers: [AdminService],
})
export class AdminModule {}
