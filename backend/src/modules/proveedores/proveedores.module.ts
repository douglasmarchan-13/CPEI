import { Module } from '@nestjs/common'
import { CuentasController, ProveedoresController } from './proveedores.controller'
import { ProveedoresService } from './proveedores.service'

@Module({
  controllers: [ProveedoresController, CuentasController],
  providers: [ProveedoresService],
  exports: [ProveedoresService],
})
export class ProveedoresModule {}
