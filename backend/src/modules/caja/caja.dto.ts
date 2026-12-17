import { Type } from 'class-transformer'
import {
  ArrayMaxSize,
  IsArray,
  IsISO8601,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator'

const DINERO = { maxDecimalPlaces: 2 }
const TOPE = 10_000_000

/** Gasto o pago hecho con el efectivo de la caja */
export class SalidaCajaDto {
  /** @example Garrafón de agua */
  @IsString()
  @MinLength(1, { message: 'Escribe en qué se usó el dinero' })
  @MaxLength(120)
  concepto: string

  /** @example 45 */
  @IsNumber(DINERO, { message: 'El monto de la salida no es válido' })
  @Min(0.01, { message: 'El monto de la salida debe ser mayor a $0' })
  @Max(TOPE)
  monto: number
}

export class NuevoCorteDto {
  /**
   * Inicio del periodo que se está cerrando, tal como lo devolvió GET /caja/actual.
   * Si otra persona cerró la caja mientras tanto, ya no coincide y se rechaza.
   */
  @IsISO8601({}, { message: 'Falta el inicio del turno' })
  desde: string

  /** @example Matutino */
  @IsOptional()
  @IsString()
  @MaxLength(30)
  turno?: string

  /** Solo se toma en cuenta en el primer corte (después es el fondo que dejó el corte anterior) */
  @IsOptional()
  @IsNumber(DINERO, { message: 'El fondo inicial no es válido' })
  @Min(0)
  @Max(TOPE)
  fondoInicial?: number

  /** Efectivo contado en la caja (incluye el fondo) */
  @IsNumber(DINERO, { message: 'Escribe el efectivo que contaste' })
  @Min(0)
  @Max(TOPE)
  efectivo: number

  /** Transferencias recibidas según la app del banco */
  @IsNumber(DINERO, { message: 'El total de transferencias no es válido' })
  @Min(0)
  @Max(TOPE)
  transferencia: number

  /** Cobros con tarjeta según la terminal */
  @IsNumber(DINERO, { message: 'El total de tarjeta no es válido' })
  @Min(0)
  @Max(TOPE)
  tarjeta: number

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => SalidaCajaDto)
  salidas?: SalidaCajaDto[]

  /** Efectivo que se queda en la caja para el siguiente turno */
  @IsNumber(DINERO, { message: 'El fondo que dejas no es válido' })
  @Min(0)
  @Max(TOPE)
  fondoSiguiente: number

  /** Cambios de inventario que no quedaron registrados en el sistema */
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notasInventario?: string

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  observaciones?: string
}

const DIA = /^\d{4}-\d{2}-\d{2}$/

export class FiltroCortesDto {
  /** Primer día (AAAA-MM-DD, hora local). Predeterminado: hace 30 días. */
  @IsOptional()
  @Matches(DIA, { message: 'desde debe tener el formato AAAA-MM-DD' })
  desde?: string

  /** Último día incluido (AAAA-MM-DD). Predeterminado: hoy. */
  @IsOptional()
  @Matches(DIA, { message: 'hasta debe tener el formato AAAA-MM-DD' })
  hasta?: string
}
