import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { Roles, SesionActual, type Sesion } from '../../common/sesion'
import {
  ActualizarCuentaDto,
  ActualizarProveedorDto,
  CrearProveedorDto,
  FiltroCuentasDto,
  MarcarCuentaDto,
  NuevaCuentaDto,
  NuevoPagoDto,
} from './proveedores.dto'
import { MotivoDto } from '../pedidos/pedidos.dto'
import { ProveedoresService } from './proveedores.service'

@ApiTags('Proveedores')
@ApiBearerAuth()
@Controller('proveedores')
export class ProveedoresController {
  constructor(private readonly proveedores: ProveedoresService) {}

  /** Catálogo con datos de contacto y lo que se les debe */
  @Get()
  listar(@SesionActual() s: Sesion) {
    return this.proveedores.listar(s)
  }

  /** Alta con datos de contacto y pago (solo el gerente: incluye la CLABE a la que se transfiere) */
  @Roles('gerente')
  @Post()
  crear(@SesionActual() s: Sesion, @Body() dto: CrearProveedorDto) {
    return this.proveedores.crear(s, dto)
  }

  /** Corrige datos, o lo desactiva para que ya no aparezca al capturar (solo el gerente) */
  @Roles('gerente')
  @Patch(':id')
  actualizar(@SesionActual() s: Sesion, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ActualizarProveedorDto) {
    return this.proveedores.actualizar(s, id, dto)
  }
}

@ApiTags('Cuentas por pagar')
@ApiBearerAuth()
@Controller('cuentas')
export class CuentasController {
  constructor(private readonly proveedores: ProveedoresService) {}

  /** Cuentas por pagar, de la que vence primero a la última, con su estado */
  @Get()
  listar(@SesionActual() s: Sesion, @Query() f: FiltroCuentasDto) {
    return this.proveedores.cuentas(s, f)
  }

  @Get(':folio')
  obtener(@SesionActual() s: Sesion, @Param('folio') folio: string) {
    return this.proveedores.cuenta(s, folio)
  }

  /** Registra una compra de insumos (telas, maquila, bordado, tejido, avíos) */
  @Post()
  crear(@SesionActual() s: Sesion, @Body() dto: NuevaCuentaDto) {
    return this.proveedores.crearCuenta(s, dto)
  }

  /** Corrige la cuenta. El monto, si ya tiene pagos, solo el gerente (y nunca abajo de lo pagado). */
  @Patch(':folio')
  actualizar(@SesionActual() s: Sesion, @Param('folio') folio: string, @Body() dto: ActualizarCuentaDto) {
    return this.proveedores.actualizarCuenta(s, folio, dto)
  }

  /** Registra un pago total o parcial (sin monto = lo que falta) */
  @Post(':folio/pagos')
  pagar(@SesionActual() s: Sesion, @Param('folio') folio: string, @Body() dto: NuevoPagoDto) {
    return this.proveedores.registrarPago(s, folio, dto)
  }

  /** Anula un pago equivocado con su motivo. Vendedor: solo los que registró hoy. */
  @Post(':folio/pagos/:id/anular')
  @HttpCode(200)
  anularPago(@SesionActual() s: Sesion, @Param('folio') folio: string, @Param('id', ParseUUIDPipe) id: string, @Body() dto: MotivoDto) {
    return this.proveedores.anularPago(s, folio, id, dto.motivo)
  }

  /** Forma anterior: pagado = true paga lo que falta; false anula sus pagos */
  @Patch(':folio/pago')
  marcar(@SesionActual() s: Sesion, @Param('folio') folio: string, @Body() dto: MarcarCuentaDto) {
    return this.proveedores.marcar(s, folio, dto)
  }
}
