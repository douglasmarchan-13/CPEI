import 'reflect-metadata'
import { Logger, ValidationPipe } from '@nestjs/common'
import { HttpAdapterHost, NestFactory } from '@nestjs/core'
import type { NestExpressApplication } from '@nestjs/platform-express'
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger'
import helmet from 'helmet'
import { AppModule } from './app.module'
import { CONFIGURACION, type Configuracion } from './config'
import { ErroresBaseDeDatosFilter } from './common/errores.filter'

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule)
  const config = app.get<Configuracion>(CONFIGURACION)

  // IP real del cliente detrás del proxy de Render (para los límites de intentos)
  if (config.proxies > 0) app.set('trust proxy', config.proxies)
  // Cabeceras de seguridad. La API solo responde JSON; la política de contenido estricta
  // se relaja únicamente si se publica la página de Swagger (que trae sus propios scripts).
  app.use(helmet({ contentSecurityPolicy: config.docsPublicas ? false : undefined }))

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

  // En producción no se publica el mapa de la API (salvo API_DOCS=true)
  if (config.docsPublicas) {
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
  }

  await app.listen(config.puerto)
  Logger.log(
    `API lista en http://localhost:${config.puerto}/api` +
      (config.docsPublicas ? `  ·  Documentación: http://localhost:${config.puerto}/api/docs` : '  ·  Documentación desactivada'),
    'CPEI',
  )
}

void bootstrap()
