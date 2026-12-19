import { Transform, Type } from 'class-transformer'
import {
  ValidateBy,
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
import { clabeValida } from '../../common/clabe'
import { METODOS_PAGO_PROVEEDOR, TIPOS_COMPRA, TIPOS_CUENTA_MANUAL, type MetodoPagoProveedor, type TipoCompra } from '../../common/dominio'

const soloDigitos = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.replace(/\D/g, '') : value)
const mayusculasSinEspacios = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.replace(/\s/g, '').toUpperCase() : value

/** CLABE de 18 dígitos con dígito de control correcto (o vacía para borrarla) */
const EsClabe = () =>
  ValidateBy({
    name: 'esClabe',
    validator: {
      validate: (v: unknown) => v === '' || (typeof v === 'string' && clabeValida(v)),
      defaultMessage: () => 'La CLABE no es válida: deben ser 18 dígitos y el último no coincide. Revísala.',
    },
  })

/**
 * Contacto básico de un proveedor (todos opcionales). Es lo único que se puede
 * mandar al capturar una cuenta o una compra: los datos bancarios solo los cambia el gerente.
 */
export class ContactoBasicoDto {
  /** @example Ing. Raúl Guzmán */
  @IsOptional()
  @IsString()
  @MaxLength(120)
  contacto?: string

  /** WhatsApp o teléfono a 10 dígitos. @example 4454571208 */
  @IsOptional()
  @Transform(soloDigitos)
  @Matches(/^(\d{10})?$/, { message: 'El teléfono debe tener 10 dígitos' })
  tel?: string

  /** @example Moroleón, Gto. */
  @IsOptional()
  @IsString()
  @MaxLength(120)
  ciudad?: string
}

/** Contacto y datos de pago de un proveedor (todos opcionales) */
export class ContactoProveedorDto extends ContactoBasicoDto {
  /** 12 (empresa) o 13 (persona) caracteres. @example TFM120815KP3 */
  @IsOptional()
  @Transform(mayusculasSinEspacios)
  @Matches(/^([A-ZÑ&]{3,4}\d{6}[A-Z\d]{3})?$/, { message: 'El RFC no tiene el formato correcto (12 o 13 caracteres)' })
  rfc?: string

  @IsOptional()
  @IsString()
  @MaxLength(60)
  banco?: string

  /** 18 dígitos con dígito de control. @example 002010077777777771 */
  @IsOptional()
  @Transform(soloDigitos)
  @EsClabe()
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

  /** Contacto básico para un proveedor nuevo (o para completar lo que le falte; nunca sobrescribe) */
  @IsOptional()
  @ValidateNested()
  @Type(() => ContactoBasicoDto)
  info?: ContactoBasicoDto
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

  /** Fecha de compra */
  @IsOptional()
  @IsISO8601()
  compra?: string

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notas?: string

  /** Otro proveedor ya dado de alta (nombre exacto). No en cuentas generadas por una compra. */
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(150)
  proveedor?: string

  /** No en cuentas generadas por una compra */
  @IsOptional()
  @IsIn(TIPOS_CUENTA_MANUAL, { message: `El tipo debe ser uno de: ${TIPOS_CUENTA_MANUAL.join(', ')}` })
  tipo?: Exclude<TipoCompra, 'Prendas'>
}

export class NuevoPagoDto {
  /** Si no se manda, lo que falta por pagar. @example 5000 */
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01, { message: 'El pago debe ser mayor a $0' })
  monto?: number

  @IsIn(METODOS_PAGO_PROVEEDOR, { message: `El método debe ser uno de: ${METODOS_PAGO_PROVEEDOR.join(', ')}` })
  metodo: MetodoPagoProveedor

  /** Cuándo se pagó (ISO o AAAA-MM-DD; si no se manda, ahora). No puede ser futura. */
  @IsOptional()
  @IsISO8601()
  fecha?: string

  /** Número de operación, folio del cheque… @example SPEI 0048213 */
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(80)
  referencia?: string

  /** Pago en efectivo que sale del dinero de la caja (se resta en el corte del turno). Solo con fecha de hoy. */
  @IsOptional()
  @IsBoolean()
  deCaja?: boolean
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
