import 'reflect-metadata'
import { Logger, ValidationPipe } from '@nestjs/common'
import { HttpAdapterHost, NestFactory } from '@nestjs/core'
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger'
import { AppModule } from './app.module'
import { CONFIGURACION, type Configuracion } from './config'
import { ErroresBaseDeDatosFilter } from './common/errores.filter'

async function bootstrap() {
  const app = await NestFactory.create(AppModule)
  const config = app.get<Configuracion>(CONFIGURACION)

  app.setGlobalPrefix('api')
  app.enableCors({ origin: config.corsOrigen, credentials: true })
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: false },
    }),
  )
  app.useGlobalFilters(new ErroresBaseDeDatosFilter(app.get(HttpAdapterHost).httpAdapter))
  app.enableShutdownHooks()

  const documento = SwaggerModule.createDocument(
    app,
    new DocumentBuilder()
      .setTitle('CPEI API')
      .setDescription('Punto de venta para tienda de uniformes escolares: pedidos, abonos, entregas, inventario, proveedores y compras.')
      .setVersion('0.1.0')
      .addBearerAuth()
      .build(),
  )
  SwaggerModule.setup('api/docs', app, documento)

  await app.listen(config.puerto)
  Logger.log(`API lista en http://localhost:${config.puerto}/api  ·  Documentación: http://localhost:${config.puerto}/api/docs`, 'CPEI')
}

void bootstrap()
