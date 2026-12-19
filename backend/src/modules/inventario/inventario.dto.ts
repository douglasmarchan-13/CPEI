import { Type } from 'class-transformer'
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsISO8601,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator'
import { TALLAS, TIPOS_MOVIMIENTO, type Talla, type TipoMovimiento } from '../../common/dominio'
import { PorTallaDto } from '../../common/validacion'

export class CrearItemDto {
  /** Clave de la escuela. @example bj */
  @IsString()
  @MinLength(1)
  escuela: string

  /** Clave o nombre de la prenda. @example polo */
  @IsString()
  @MinLength(1)
  prenda: string

  /** Precio de la talla 4. @example 240 */
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  precio: number

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  costo?: number

  /** Existencia inicial por talla (queda en el kárdex como "Inventario inicial") */
  @IsOptional()
  @ValidateNested()
  @Type(() => PorTallaDto)
  stock?: PorTallaDto
}

export class ActualizarItemDto {
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  precio?: number

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  costo?: number

  @IsOptional()
  @IsBoolean()
  activo?: boolean

  /** Mínimo propio para el aviso de poco inventario; null = usar el de la tienda. @example 5 */
  @IsOptional()
  @IsInt({ message: 'El mínimo debe ser un número entero de piezas' })
  @Min(0)
  @Max(999)
  minimo?: number | null
}

export class AjusteDto {
  /** Existencia real contada, solo de las tallas que se ajustan. @example { "8": 4, "10": 6 } */
  @ValidateNested()
  @Type(() => PorTallaDto)
  conteo: PorTallaDto

  /** @example Conteo físico de fin de mes */
  @IsString()
  @MinLength(1, { message: 'El ajuste necesita un motivo' })
  @MaxLength(300)
  motivo: string
}

export class FiltroMovimientosDto {
  @IsOptional()
  @IsISO8601()
  desde?: string

  @IsOptional()
  @IsISO8601()
  hasta?: string

  @IsOptional()
  @IsIn(TIPOS_MOVIMIENTO)
  tipo?: TipoMovimiento

  @IsOptional()
  @Type(() => Number)
  @IsIn(TALLAS)
  talla?: Talla

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5000)
  limite?: number
}
