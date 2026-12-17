import { Body, Controller, Get, Module, Param, ParseUUIDPipe, Patch, Query } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { SesionActual, type Sesion } from '../../common/sesion'
import { ActualizarClienteDto, FiltroClientesDto } from './clientes.dto'
import { ClientesService } from './clientes.service'

@ApiTags('Clientes')
@ApiBearerAuth()
@Controller('clientes')
export class ClientesController {
  constructor(private readonly clientes: ClientesService) {}

  /** Clientes con sus alumnos, pedidos y saldo (todas las escuelas) */
  @Get()
  listar(@SesionActual() s: Sesion, @Query() f: FiltroClientesDto) {
    return this.clientes.listar(s, f)
  }

  /** El cliente con ese WhatsApp (10 dígitos), o null */
  @Get('telefono/:tel')
  porTelefono(@SesionActual() s: Sesion, @Param('tel') tel: string) {
    return this.clientes.porTelefono(s, tel.replace(/\D/g, ''))
  }

  /** Cliente con todos sus pedidos */
  @Get(':id')
  obtener(@SesionActual() s: Sesion, @Param('id', ParseUUIDPipe) id: string) {
    return this.clientes.obtener(s, id)
  }

  @Patch(':id')
  actualizar(@SesionActual() s: Sesion, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ActualizarClienteDto) {
    return this.clientes.actualizar(s, id, dto)
  }
}

@Module({
  controllers: [ClientesController],
  providers: [ClientesService],
})
export class ClientesModule {}
