import { Transform } from 'class-transformer'
import { IsBoolean, IsOptional, IsString, MaxLength, MinLength } from 'class-validator'

export class FiltroClientesDto {
  /** Busca en nombre, alumnos o WhatsApp (sin importar acentos) */
  @IsOptional()
  @IsString()
  @MaxLength(100)
  buscar?: string

  /** Solo clientes que deben algo */
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true' || value === '1')
  @IsBoolean()
  conSaldo?: boolean
}

export class ActualizarClienteDto {
  /** @example Mariana López */
  @IsOptional()
  @IsString()
  @MinLength(1, { message: 'Escribe el nombre' })
  @MaxLength(150)
  nombre?: string

  /** @example Mamá */
  @IsOptional()
  @IsString()
  @MaxLength(40)
  parentesco?: string
}
