import { Transform, Type } from 'class-transformer'
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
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
  ValidateIf,
  ValidateNested,
} from 'class-validator'
import { FORMAS_PAGO_COMPRA, TALLAS, type FormaPagoCompra, type Talla } from '../../common/dominio'
import { ContactoProveedorDto } from '../proveedores/proveedores.dto'

export class LineaCompraDto {
  /** Clave del item de inventario. @example I02 */
  @IsString()
  @MinLength(1)
  itemId: string

  @IsIn(TALLAS, { message: `La talla debe ser una de: ${TALLAS.join(', ')}` })
  talla: Talla

  @IsInt()
  @Min(1)
  @Max(100_000)
  cantidad: number

  /** Costo por pieza. @example 260 */
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01, { message: 'Todas las prendas necesitan su costo' })
  costoUnitario: number
}

export class NuevaCompraDto {
  /** @example Uniformes Escolares del Bajío */
  @IsString()
  @MinLength(1, { message: 'Indica el proveedor' })
  @MaxLength(150)
  proveedor: string

  /** @example UEB-1187 */
  @IsOptional()
  @IsString()
  @MaxLength(60)
  factura: string = ''

  /** Fecha de la compra (ISO o AAAA-MM-DD). @example 2026-11-21 */
  @IsISO8601()
  fecha: string

  @IsArray()
  @ArrayMinSize(1, { message: 'Agrega al menos una prenda con cantidad' })
  @ArrayMaxSize(300)
  @ValidateNested({ each: true })
  @Type(() => LineaCompraDto)
  lineas: LineaCompraDto[]

  @IsIn(FORMAS_PAGO_COMPRA)
  pago: FormaPagoCompra

  /** Fecha límite de pago; obligatoria a crédito. @example 2026-12-12 */
  @ValidateIf((o: NuevaCompraDto) => o.pago === 'credito' || o.vence !== undefined)
  @IsISO8601({}, { message: 'Indica la fecha límite de pago' })
  vence?: string

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notas?: string

  /** Datos de contacto si es un proveedor nuevo */
  @IsOptional()
  @ValidateNested()
  @Type(() => ContactoProveedorDto)
  info?: ContactoProveedorDto
}

export class CancelarCompraDto {
  /** @example Se capturó dos veces */
  @IsOptional()
  @IsString()
  @MaxLength(300)
  motivo: string = ''
}

export class FiltroComprasDto {
  @IsOptional()
  @IsISO8601()
  desde?: string

  @IsOptional()
  @IsISO8601()
  hasta?: string

  /** Nombre exacto del proveedor */
  @IsOptional()
  @IsString()
  proveedor?: string

  /** false para ocultar las compras canceladas */
  @IsOptional()
  @Transform(({ value }) => !(value === false || value === 'false' || value === '0'))
  @IsBoolean()
  canceladas?: boolean
}
