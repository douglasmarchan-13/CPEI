import { Transform, Type } from 'class-transformer'
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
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
import { METODOS_PAGO, TALLAS, type MetodoPago, type Talla } from '../../common/dominio'

const TEL = /^(\d{10})?$/
const MENSAJE_TEL = 'El WhatsApp debe tener 10 dígitos'
/** Deja solo los dígitos del teléfono ("442 183 7265" → "4421837265") */
const soloDigitos = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.replace(/\D/g, '') : value)

export class LineaNuevaDto {
  /** Clave o nombre de la prenda. @example polo */
  @IsString()
  @MinLength(1)
  prenda: string

  /** @example 8 */
  @IsIn(TALLAS, { message: `La talla debe ser una de: ${TALLAS.join(', ')}` })
  talla: Talla

  /** @example 2 */
  @IsInt()
  @Min(1)
  @Max(1000)
  cantidad: number
}

export class PlanearPedidoDto {
  /** Clave de la escuela. @example bj */
  @IsString()
  @MinLength(1)
  escuela: string

  @IsArray()
  @ArrayMinSize(1, { message: 'Agrega al menos una prenda' })
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => LineaNuevaDto)
  lineas: LineaNuevaDto[]
}

export class NuevoPedidoDto extends PlanearPedidoDto {
  /** @example Sofía Hernández López */
  @IsString()
  @MinLength(1, { message: 'Escribe el nombre del alumno' })
  @MaxLength(150)
  alumno: string

  /** @example Mariana López */
  @IsOptional()
  @IsString()
  @MaxLength(150)
  tutor: string = ''

  /** @example Mamá */
  @IsOptional()
  @IsString()
  @MaxLength(40)
  parentesco: string = ''

  /** WhatsApp a 10 dígitos. @example 4421837265 */
  @IsOptional()
  @Transform(soloDigitos)
  @Matches(TEL, { message: MENSAJE_TEL })
  tel: string = ''

  /** @example 3° primaria */
  @IsOptional()
  @IsString()
  @MaxLength(40)
  grado: string = ''

  /** Lo que deja a cuenta al hacer el pedido (0 si nada). @example 500 */
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  anticipo: number = 0

  @IsOptional()
  @IsIn(METODOS_PAGO)
  metodo: MetodoPago = 'Efectivo'

  /** Si paga completo: ¿se lleva lo que hay en tienda? */
  @IsOptional()
  @IsBoolean()
  seLleva: boolean = false
}

export class AbonoDto {
  /** @example 300 */
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01, { message: 'El abono debe ser mayor a $0' })
  monto: number

  @IsIn(METODOS_PAGO)
  metodo: MetodoPago

  /** Si el abono liquida el pedido: ¿se lleva lo que hay en tienda? */
  @IsOptional()
  @IsBoolean()
  seLleva: boolean = false
}

export class EntregaDto {
  /** Piezas a entregar por renglón, en el orden de pedido.items. @example [2, 0, 1] */
  @IsArray()
  @ArrayMaxSize(100)
  @IsInt({ each: true })
  @Min(0, { each: true })
  cantidades: number[]

  @IsOptional()
  @IsString()
  @MaxLength(200)
  nota: string = 'Entrega parcial'
}

export class RecibirTallerDto {
  /** Posición del renglón en pedido.items. @example 1 */
  @IsInt()
  @Min(0)
  indice: number

  /** Piezas que llegaron. @example 2 */
  @IsInt()
  @Min(1)
  cantidad: number
}

/** Por qué se anula un abono o se cancela un pedido (queda registrado) */
export class MotivoDto {
  /** @example El papá pagó con transferencia y se capturó en efectivo */
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(5, { message: 'Escribe el motivo (al menos 5 letras)' })
  @MaxLength(300)
  motivo: string
}

export class TelefonoDto {
  /** @example 4421837265 */
  @Transform(soloDigitos)
  @Matches(TEL, { message: MENSAJE_TEL })
  tel: string
}

export class FiltroPedidosDto {
  /** Clave de la escuela */
  @IsOptional()
  @IsString()
  escuela?: string

  @IsOptional()
  @IsIn(['pagado', 'abonando', 'sin-abono', 'con-saldo', 'cancelado'])
  estado?: 'pagado' | 'abonando' | 'sin-abono' | 'con-saldo' | 'cancelado'

  /** Busca en alumno, tutor, folio o teléfono (sin importar acentos) */
  @IsOptional()
  @IsString()
  @MaxLength(100)
  buscar?: string

  /** Solo pedidos con piezas por entregar */
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true' || value === '1')
  @IsBoolean()
  pendientes?: boolean
}
