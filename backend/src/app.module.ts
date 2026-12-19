import { Global, Module } from '@nestjs/common'
import { ConfigModule } from '@nestjs/config'
import { APP_GUARD } from '@nestjs/core'
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler'
import { TypeOrmModule } from '@nestjs/typeorm'
import { CONFIGURACION, leerConfiguracion, type Configuracion } from './config'
import { ENTIDADES } from './database/entities'
import { AdminModule } from './modules/admin/admin.module'
import { AuthModule } from './modules/auth/auth.module'
import { BitacoraModule } from './modules/bitacora/bitacora.module'
import { CajaModule } from './modules/caja/caja.module'
import { ClientesModule } from './modules/clientes/clientes.module'
import { CatalogoModule } from './modules/catalogo/catalogo.module'
import { CorreoModule } from './modules/correo/correo.module'
import { ComprasModule } from './modules/compras/compras.module'
import { DashboardModule } from './modules/dashboard/dashboard.module'
import { DatosModule } from './modules/datos/datos.module'
import { EmpresaModule } from './modules/empresa/empresa.module'
import { InventarioModule } from './modules/inventario/inventario.module'
import { InvitacionesModule } from './modules/invitaciones/invitaciones.module'
import { PedidosModule } from './modules/pedidos/pedidos.module'
import { ProveedoresModule } from './modules/proveedores/proveedores.module'

/** Hace disponible la configuración validada en toda la app */
@Global()
@Module({
  providers: [{ provide: CONFIGURACION, useFactory: () => leerConfiguracion() }],
  exports: [CONFIGURACION],
})
class ConfiguracionModule {}

@Module({
  imports: [
    // Carga .env en process.env (las variables del sistema tienen prioridad)
    ConfigModule.forRoot({ isGlobal: true, cache: true }),
    ConfiguracionModule,
    TypeOrmModule.forRootAsync({
      inject: [CONFIGURACION],
      useFactory: (c: Configuracion) => ({
        type: 'postgres',
        url: c.databaseUrl,
        ssl: c.databaseSsl ? { rejectUnauthorized: false } : false,
        entities: ENTIDADES,
        // El esquema lo controla database/schema.sql; TypeORM nunca lo modifica
        synchronize: false,
        migrationsRun: false,
        extra: { max: 10, connectionTimeoutMillis: 10_000 },
      }),
    }),
    // Límite general de peticiones por IP (el login tiene uno más estricto)
    ThrottlerModule.forRoot([{ name: 'default', ttl: 60_000, limit: 600 }]),
    CorreoModule,
    AuthModule,
    EmpresaModule,
    CatalogoModule,
    InventarioModule,
    PedidosModule,
    ClientesModule,
    ProveedoresModule,
    ComprasModule,
    CajaModule,
    DatosModule,
    InvitacionesModule,
    AdminModule,
    DashboardModule,
    BitacoraModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
