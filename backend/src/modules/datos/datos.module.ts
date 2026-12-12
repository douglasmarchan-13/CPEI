import { Controller, Get, Module, Query } from '@nestjs/common'
import { ApiBearerAuth, ApiQuery, ApiTags } from '@nestjs/swagger'
import { InjectDataSource } from '@nestjs/typeorm'
import type { DataSource } from 'typeorm'
import { Publico, SesionActual, type Sesion } from '../../common/sesion'
import { InventarioModule } from '../inventario/inventario.module'
import { ProveedoresModule } from '../proveedores/proveedores.module'
import { DatosService } from './datos.service'

@ApiTags('Datos')
@ApiBearerAuth()
@Controller('datos')
export class DatosController {
  constructor(private readonly datos: DatosService) {}

  /** Datos de la empresa con la forma de `Datos` del frontend; con ?escuela=… solo los de esa escuela */
  @Get()
  @ApiQuery({ name: 'escuela', required: false, description: 'Clave de la escuela activa (bj, mh…). Vacía = ninguna.' })
  todo(@SesionActual() s: Sesion, @Query('escuela') escuela?: unknown) {
    return this.datos.todo(s, typeof escuela === 'string' ? escuela : undefined)
  }
}

@ApiTags('Salud')
@Controller('salud')
export class SaludController {
  constructor(@InjectDataSource() private readonly db: DataSource) {}

  /** Comprueba que la API y la base de datos respondan */
  @Publico()
  @Get()
  async salud() {
    await this.db.query('select 1')
    return { ok: true, fecha: new Date() }
  }
}

@Module({
  imports: [InventarioModule, ProveedoresModule],
  controllers: [DatosController, SaludController],
  providers: [DatosService],
})
export class DatosModule {}
