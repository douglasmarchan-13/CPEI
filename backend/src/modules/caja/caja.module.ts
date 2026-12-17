import { Body, Controller, Get, Module, Param, Post, Query } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { SesionActual, type Sesion } from '../../common/sesion'
import { FiltroCortesDto, NuevoCorteDto } from './caja.dto'
import { CajaService } from './caja.service'

@ApiTags('Caja')
@ApiBearerAuth()
@Controller('caja')
export class CajaController {
  constructor(private readonly caja: CajaService) {}

  /** Turno abierto: ventas, cobros por método y movimientos de inventario desde el último corte */
  @Get('actual')
  actual(@SesionActual() s: Sesion) {
    return this.caja.actual(s)
  }

  /** Cortes anteriores (por defecto, los últimos 30 días) */
  @Get('cortes')
  listar(@SesionActual() s: Sesion, @Query() f: FiltroCortesDto) {
    return this.caja.listar(s, f)
  }

  /** Un corte con todo el detalle de su turno */
  @Get('cortes/:folio')
  obtener(@SesionActual() s: Sesion, @Param('folio') folio: string) {
    return this.caja.obtener(s, folio)
  }

  /** Cierra el turno: lo contado contra lo que dice el sistema */
  @Post('cortes')
  cerrar(@SesionActual() s: Sesion, @Body() dto: NuevoCorteDto) {
    return this.caja.cerrar(s, dto)
  }
}

@Module({
  controllers: [CajaController],
  providers: [CajaService],
})
export class CajaModule {}
