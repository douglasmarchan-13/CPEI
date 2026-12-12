import { Type } from 'class-transformer'
import {
  IsBoolean,
  IsIn,
  IsISO8601,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator'
import { TIPOS_COMPRA, TIPOS_CUENTA_MANUAL, type TipoCompra } from '../../common/dominio'

/** Datos de contacto y pago de un proveedor (todos opcionales) */
export class ContactoProveedorDto {
  /** @example Ing. Raúl Guzmán */
  @IsOptional()
  @IsString()
  @MaxLength(120)
  contacto?: string

  /** @example 4454571208 */
  @IsOptional()
  @IsString()
  @MaxLength(30)
  tel?: string

  /** @example Moroleón, Gto. */
  @IsOptional()
  @IsString()
  @MaxLength(120)
  ciudad?: string

  @IsOptional()
  @IsString()
  @MaxLength(20)
  rfc?: string

  @IsOptional()
  @IsString()
  @MaxLength(60)
  banco?: string

  /** 18 dígitos. @example 012225001145678931 */
  @IsOptional()
  @Matches(/^(\d{18})?$/, { message: 'La CLABE debe tener 18 dígitos' })
  clabe?: string

  /** @example 30 días */
  @IsOptional()
  @IsString()
  @MaxLength(40)
  credito?: string
}

export class CrearProveedorDto extends ContactoProveedorDto {
  /** @example Tejidos Finos de Moroleón */
  @IsString()
  @MinLength(1)
  @MaxLength(150)
  nombre: string
}

export class ActualizarProveedorDto extends ContactoProveedorDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(150)
  nombre?: string

  @IsOptional()
  @IsBoolean()
  activo?: boolean
}

export class NuevaCuentaDto {
  /** Nombre del proveedor; si no existe, se da de alta con los datos de "info". @example Textiles La Estrella */
  @IsString()
  @MinLength(1, { message: 'Indica el proveedor' })
  @MaxLength(150)
  proveedor: string

  @IsIn(TIPOS_CUENTA_MANUAL, { message: `El tipo debe ser uno de: ${TIPOS_CUENTA_MANUAL.join(', ')}` })
  tipo: Exclude<TipoCompra, 'Prendas'>

  /** @example 85 m gabardina azul marino */
  @IsString()
  @MinLength(1, { message: 'Escribe el concepto' })
  @MaxLength(300)
  concepto: string

  /** @example F-10294 */
  @IsOptional()
  @IsString()
  @MaxLength(60)
  factura: string = ''

  /** @example 10200 */
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01, { message: 'El monto debe ser mayor a $0' })
  monto: number

  /** Fecha de compra (ISO o AAAA-MM-DD). @example 2026-11-14 */
  @IsISO8601()
  compra: string

  /** Fecha límite de pago (ISO o AAAA-MM-DD). @example 2026-11-29 */
  @IsISO8601()
  vence: string

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notas?: string

  /** Datos de contacto (para proveedores nuevos o para completarlos) */
  @IsOptional()
  @ValidateNested()
  @Type(() => ContactoProveedorDto)
  info?: ContactoProveedorDto
}

export class ActualizarCuentaDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(300)
  concepto?: string

  @IsOptional()
  @IsString()
  @MaxLength(60)
  factura?: string

  /** No se puede cambiar en cuentas generadas por una compra */
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  monto?: number

  @IsOptional()
  @IsISO8601()
  vence?: string

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notas?: string
}

export class MarcarCuentaDto {
  @IsBoolean()
  pagado: boolean

  /** Cuándo se pagó (si no se manda, ahora) */
  @IsOptional()
  @IsISO8601()
  fechaPago?: string
}

export class FiltroCuentasDto {
  @IsOptional()
  @IsIn(['pendientes', 'pagadas', 'vencidas', 'por-vencer'])
  estado?: 'pendientes' | 'pagadas' | 'vencidas' | 'por-vencer'

  /** Nombre exacto del proveedor */
  @IsOptional()
  @IsString()
  proveedor?: string

  @IsOptional()
  @IsIn(TIPOS_COMPRA)
  tipo?: TipoCompra
}
