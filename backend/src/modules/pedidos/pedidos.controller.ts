import { Body, Controller, DefaultValuePipe, Delete, Get, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common'
import { ApiBearerAuth, ApiQuery, ApiTags } from '@nestjs/swagger'
import { SesionActual, type Sesion } from '../../common/sesion'
import { AbonoDto, EntregaDto, FiltroPedidosDto, NuevoPedidoDto, PlanearPedidoDto, RecibirTallerDto, TelefonoDto } from './pedidos.dto'
import { PedidosService } from './pedidos.service'

@ApiTags('Pedidos')
@ApiBearerAuth()
@Controller('pedidos')
export class PedidosController {
  constructor(private readonly pedidos: PedidosService) {}

  /** Pedidos con su resumen (total, abonado, saldo, piezas pendientes), del más reciente al más antiguo */
  @Get()
  listar(@SesionActual() s: Sesion, @Query() f: FiltroPedidosDto) {
    return this.pedidos.listar(s, f)
  }

  /** Vista previa: precio por talla y piezas que irían a taller, sin guardar nada */
  @Post('planear')
  planear(@SesionActual() s: Sesion, @Body() dto: PlanearPedidoDto) {
    return this.pedidos.planear(s, dto)
  }

  /** Crea el pedido; lo que no hay en tienda queda "Por surtir · en taller" */
  @Post()
  crear(@SesionActual() s: Sesion, @Body() dto: NuevoPedidoDto) {
    return this.pedidos.crear(s, dto)
  }

  @Get(':folio')
  obtener(@SesionActual() s: Sesion, @Param('folio') folio: string) {
    return this.pedidos.obtener(s, folio)
  }

  @Patch(':folio/telefono')
  telefono(@SesionActual() s: Sesion, @Param('folio') folio: string, @Body() dto: TelefonoDto) {
    return this.pedidos.actualizarTelefono(s, folio, dto.tel)
  }

  /** Registra un abono (y si liquida, puede entregar lo que hay en tienda) */
  @Post(':folio/abonos')
  abonar(@SesionActual() s: Sesion, @Param('folio') folio: string, @Body() dto: AbonoDto) {
    return this.pedidos.registrarAbono(s, folio, dto)
  }

  /** Entrega prendas listas y las descuenta del inventario */
  @Post(':folio/entregas')
  entregar(@SesionActual() s: Sesion, @Param('folio') folio: string, @Body() dto: EntregaDto) {
    return this.pedidos.registrarEntrega(s, folio, dto)
  }

  /** Deshace una entrega: las prendas regresan al inventario */
  @Delete(':folio/entregas/:entrega')
  deshacerEntrega(@SesionActual() s: Sesion, @Param('folio') folio: string, @Param('entrega') entrega: string) {
    return this.pedidos.deshacerEntrega(s, folio, entrega)
  }

  /** Llegaron piezas del taller: entran al inventario apartadas para este pedido */
  @Post(':folio/taller')
  recibirTaller(@SesionActual() s: Sesion, @Param('folio') folio: string, @Body() dto: RecibirTallerDto) {
    return this.pedidos.recibirDelTaller(s, folio, dto)
  }
}

@ApiTags('Recibos')
@ApiBearerAuth()
@Controller('recibos')
export class RecibosController {
  constructor(private readonly pedidos: PedidosService) {}

  /** Todos los abonos, del más reciente al más antiguo */
  @ApiQuery({ name: 'escuela', required: false })
  @ApiQuery({ name: 'limite', required: false, type: Number })
  @Get()
  listar(
    @SesionActual() s: Sesion,
    @Query('escuela') escuela?: string,
    @Query('limite', new DefaultValuePipe(200), ParseIntPipe) limite?: number,
  ) {
    return this.pedidos.recibos(s, escuela, limite)
  }

  /** Ticket del abono con el mensaje y el enlace de WhatsApp */
  @Get(':folio')
  obtener(@SesionActual() s: Sesion, @Param('folio') folio: string) {
    return this.pedidos.recibo(s, folio)
  }
}
