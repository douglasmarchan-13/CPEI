import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { Roles, SesionActual, type Sesion } from '../../common/sesion'
import { ActualizarEscuelaDto, ActualizarPrendaDto, CrearEscuelaDto, CrearPrendaDto } from './catalogo.dto'
import { CatalogoService } from './catalogo.service'

@ApiTags('Catálogo')
@ApiBearerAuth()
@Controller()
export class CatalogoController {
  constructor(private readonly catalogo: CatalogoService) {}

  @Get('escuelas')
  escuelas(@SesionActual() s: Sesion) {
    return this.catalogo.escuelas(s)
  }

  @Roles('gerente')
  @Post('escuelas')
  crearEscuela(@SesionActual() s: Sesion, @Body() dto: CrearEscuelaDto) {
    return this.catalogo.crearEscuela(s, dto)
  }

  @Roles('gerente')
  @Patch('escuelas/:clave')
  actualizarEscuela(@SesionActual() s: Sesion, @Param('clave') clave: string, @Body() dto: ActualizarEscuelaDto) {
    return this.catalogo.actualizarEscuela(s, clave, dto)
  }

  @Get('prendas')
  prendas(@SesionActual() s: Sesion) {
    return this.catalogo.prendas(s)
  }

  /** Gerente y vendedor */
  @Post('prendas')
  crearPrenda(@SesionActual() s: Sesion, @Body() dto: CrearPrendaDto) {
    return this.catalogo.crearPrenda(s, dto)
  }

  @Roles('gerente')
  @Patch('prendas/:clave')
  actualizarPrenda(@SesionActual() s: Sesion, @Param('clave') clave: string, @Body() dto: ActualizarPrendaDto) {
    return this.catalogo.actualizarPrenda(s, clave, dto)
  }
}
