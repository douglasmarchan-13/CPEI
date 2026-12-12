import { Module } from '@nestjs/common'
import { CatalogoModule } from '../catalogo/catalogo.module'
import { InventarioModule } from '../inventario/inventario.module'
import { PedidosController, RecibosController } from './pedidos.controller'
import { PedidosService } from './pedidos.service'

@Module({
  imports: [CatalogoModule, InventarioModule],
  controllers: [PedidosController, RecibosController],
  providers: [PedidosService],
})
export class PedidosModule {}
