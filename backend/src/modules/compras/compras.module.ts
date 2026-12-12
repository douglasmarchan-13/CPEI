import { Module } from '@nestjs/common'
import { InventarioModule } from '../inventario/inventario.module'
import { ProveedoresModule } from '../proveedores/proveedores.module'
import { ComprasController } from './compras.controller'
import { ComprasService } from './compras.service'

@Module({
  imports: [InventarioModule, ProveedoresModule],
  controllers: [ComprasController],
  providers: [ComprasService],
})
export class ComprasModule {}
