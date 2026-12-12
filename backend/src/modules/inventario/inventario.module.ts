import { Module } from '@nestjs/common'
import { CatalogoModule } from '../catalogo/catalogo.module'
import { InventarioController } from './inventario.controller'
import { InventarioService } from './inventario.service'
import { KardexService } from './kardex.service'

@Module({
  imports: [CatalogoModule],
  controllers: [InventarioController],
  providers: [InventarioService, KardexService],
  exports: [InventarioService, KardexService],
})
export class InventarioModule {}
