import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { Roles, SesionActual, type Sesion } from '../../common/sesion'
import { CancelarCompraDto, FiltroComprasDto, NuevaCompraDto } from './compras.dto'
import { ComprasService } from './compras.service'

@ApiTags('Compras')
@ApiBearerAuth()
@Controller('compras')
export class ComprasController {
  constructor(private readonly compras: ComprasService) {}

  /** Compras de mercancía, de la más reciente a la más antigua */
  @Get()
  listar(@SesionActual() s: Sesion, @Query() f: FiltroComprasDto) {
    return this.compras.listar(s, f)
  }

  @Get(':folio')
  obtener(@SesionActual() s: Sesion, @Param('folio') folio: string) {
    return this.compras.obtener(s, folio)
  }

  /** Registra la compra: entra al inventario y genera la cuenta por pagar */
  @Post()
  registrar(@SesionActual() s: Sesion, @Body() dto: NuevaCompraDto) {
    return this.compras.registrar(s, dto)
  }

  /** Antes de cancelar: tallas que ya no tienen existencia suficiente para retirarse */
  @Get(':folio/faltantes-para-cancelar')
  faltantes(@SesionActual() s: Sesion, @Param('folio') folio: string) {
    return this.compras.faltantesParaCancelar(s, folio)
  }

  /** Cancela la compra: retira la mercancía del inventario y borra su cuenta por pagar */
  @Roles('gerente')
  @Post(':folio/cancelar')
  @HttpCode(200)
  cancelar(@SesionActual() s: Sesion, @Param('folio') folio: string, @Body() dto: CancelarCompraDto) {
    return this.compras.cancelar(s, folio, dto)
  }
}
