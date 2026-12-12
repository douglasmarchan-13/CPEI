import { Module } from '@nestjs/common'
import { AuthModule } from '../auth/auth.module'
import { EmpresaController, UsuariosController } from './empresa.controller'
import { EmpresaService } from './empresa.service'

@Module({
  imports: [AuthModule],
  controllers: [EmpresaController, UsuariosController],
  providers: [EmpresaService],
  exports: [EmpresaService],
})
export class EmpresaModule {}
