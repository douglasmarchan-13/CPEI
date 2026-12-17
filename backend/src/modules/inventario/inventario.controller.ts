import { Body, Controller, Get, Param, ParseBoolPipe, Patch, Post, Query } from '@nestjs/common'
import { ApiBearerAuth, ApiQuery, ApiTags } from '@nestjs/swagger'
import { Roles, SesionActual, type Sesion } from '../../common/sesion'
import { ActualizarItemDto, AjusteDto, CrearItemDto, FiltroMovimientosDto } from './inventario.dto'
import { InventarioService } from './inventario.service'

@ApiTags('Inventario')
@ApiBearerAuth()
@Controller('inventario')
export class InventarioController {
  constructor(private readonly inventario: InventarioService) {}

  /** Existencias por talla, con precios, apartadas, en taller y disponibles */
  @ApiQuery({ name: 'escuela', required: false, description: 'Clave de la escuela (bj, mh…)' })
  @ApiQuery({ name: 'inactivos', required: false, type: Boolean })
  @Get()
  listar(
    @SesionActual() s: Sesion,
    @Query('escuela') escuela?: string,
    @Query('inactivos', new ParseBoolPipe({ optional: true })) inactivos?: boolean,
  ) {
    return this.inventario.listar(s, escuela, inactivos)
  }

  /** Kárdex de toda la tienda */
  @Get('movimientos')
  movimientos(@SesionActual() s: Sesion, @Query() f: FiltroMovimientosDto) {
    return this.inventario.movimientos(s, f)
  }

  @Get(':clave')
  obtener(@SesionActual() s: Sesion, @Param('clave') clave: string) {
    return this.inventario.obtener(s, clave)
  }

  /** Kárdex de una prenda */
  @Get(':clave/movimientos')
  kardex(@SesionActual() s: Sesion, @Param('clave') clave: string, @Query() f: FiltroMovimientosDto) {
    return this.inventario.kardexDe(s, clave, f)
  }

  /** Alta de artículo: gerente y vendedor */
  @Post()
  crear(@SesionActual() s: Sesion, @Body() dto: CrearItemDto) {
    return this.inventario.crear(s, dto)
  }

  /** Cambia precio, costo o lo da de baja (activo = false) */
  @Roles('gerente')
  @Patch(':clave')
  actualizar(@SesionActual() s: Sesion, @Param('clave') clave: string, @Body() dto: ActualizarItemDto) {
    return this.inventario.actualizar(s, clave, dto)
  }

  /** Ajuste por conteo físico, merma, daño… (deja la existencia contada) */
  @Post(':clave/ajustes')
  ajustar(@SesionActual() s: Sesion, @Param('clave') clave: string, @Body() dto: AjusteDto) {
    return this.inventario.ajustar(s, clave, dto)
  }
}
