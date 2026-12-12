import { ArgumentsHost, Catch, ConflictException, BadRequestException, ExceptionFilter, HttpException, Logger } from '@nestjs/common'
import { BaseExceptionFilter } from '@nestjs/core'
import { QueryFailedError } from 'typeorm'

/**
 * Traduce errores de PostgreSQL a respuestas HTTP entendibles
 * (por ejemplo, un folio repetido o una existencia que quedaría negativa).
 */
@Catch(QueryFailedError)
export class ErroresBaseDeDatosFilter extends BaseExceptionFilter implements ExceptionFilter {
  private readonly log = new Logger('BaseDeDatos')

  override catch(error: QueryFailedError & { driverError?: { code?: string; detail?: string; constraint?: string } }, host: ArgumentsHost) {
    const codigo = error.driverError?.code
    let http: HttpException | null = null
    if (codigo === '23505') http = new ConflictException('Ya existe un registro con esos datos')
    else if (codigo === '23503') http = new BadRequestException('El registro hace referencia a algo que no existe o que todavía se usa')
    else if (codigo === '23514')
      http = new BadRequestException(`Los datos no cumplen una regla del negocio (${error.driverError?.constraint ?? 'check'})`)
    else if (codigo === '40P01' || codigo === '40001')
      http = new ConflictException('Otra persona estaba modificando lo mismo; intenta de nuevo')

    if (!http) {
      this.log.error(error.message, error.stack)
      return super.catch(error, host)
    }
    const res = host.switchToHttp().getResponse<{ status(n: number): { json(b: unknown): void } }>()
    res.status(http.getStatus()).json(http.getResponse())
  }
}
