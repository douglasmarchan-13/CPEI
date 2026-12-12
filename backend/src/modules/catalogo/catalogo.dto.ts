import { IsBoolean, IsInt, IsNumber, IsOptional, IsString, Matches, MaxLength, Min, MinLength } from 'class-validator'

export class CrearEscuelaDto {
  /** Identificador corto en minúsculas. @example bj */
  @Matches(/^[a-z0-9-]{1,20}$/, { message: 'La clave solo puede tener minúsculas, números y guiones (máx. 20)' })
  clave: string

  /** @example Colegio Benito Juárez */
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  nombre: string

  /** Nombre corto para etiquetas. @example Benito Juárez */
  @IsString()
  @MinLength(1)
  @MaxLength(40)
  corto: string

  /** Clases de Tailwind de la etiqueta. @example bg-sky-100 text-sky-800 */
  @IsOptional()
  @IsString()
  @MaxLength(120)
  chip?: string

  /** @example bg-sky-500 */
  @IsOptional()
  @IsString()
  @MaxLength(60)
  punto?: string

  @IsOptional()
  @IsInt()
  orden?: number
}

export class ActualizarEscuelaDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  nombre?: string

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(40)
  corto?: string

  @IsOptional()
  @IsString()
  @MaxLength(120)
  chip?: string

  @IsOptional()
  @IsString()
  @MaxLength(60)
  punto?: string

  @IsOptional()
  @IsInt()
  orden?: number

  @IsOptional()
  @IsBoolean()
  activa?: boolean
}

export class CrearPrendaDto {
  /** @example polo */
  @Matches(/^[a-zA-Z0-9-]{1,30}$/, { message: 'La clave solo puede tener letras, números y guiones (máx. 30)' })
  clave: string

  /** @example Playera polo blanca con escudo */
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  nombre: string

  /** Cuánto sube el precio por cada talla arriba de la 4. @example 10 */
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  aumentoPorTalla: number
}

export class ActualizarPrendaDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  nombre?: string

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  aumentoPorTalla?: number

  @IsOptional()
  @IsBoolean()
  activa?: boolean
}
