import { Module } from '@nestjs/common'
import { APP_GUARD } from '@nestjs/core'
import { JwtModule } from '@nestjs/jwt'
import { CONFIGURACION, type Configuracion } from '../../config'
import { AuthController } from './auth.controller'
import { AuthGuard } from './auth.guard'
import { AuthService } from './auth.service'

@Module({
  imports: [
    JwtModule.registerAsync({
      global: true,
      inject: [CONFIGURACION],
      useFactory: (c: Configuracion) => ({
        secret: c.jwtSecret,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        signOptions: { expiresIn: c.jwtExpiraEn as any },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, { provide: APP_GUARD, useClass: AuthGuard }],
  exports: [AuthService],
})
export class AuthModule {}
