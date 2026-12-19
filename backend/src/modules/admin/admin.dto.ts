import { Transform, Type } from 'class-transformer'
import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsOptional,
  ValidateIf,
  IsString,
  IsTimeZone,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator'
import { CampoRfc, TextoTienda } from '../../common/tienda'

/** correo = se le manda una invitación y él elige nombre y contraseña; clave = el super admin le da una contraseña temporal */
export const MODOS_ALTA = ['correo', 'clave'] as const
export type ModoAlta = (typeof MODOS_ALTA)[number]

export class GerenteInicialDto {
  @IsOptional()
  @IsIn(MODOS_ALTA, { message: 'El modo debe ser correo o clave' })
  modo?: ModoAlta

  /** Obligatorio con clave; con correo lo escribe el gerente al aceptar */
  @ValidateIf((o: GerenteInicialDto) => o.modo !== 'correo' || o.nombre !== undefined)
  @IsString()
  @MinLength(1, { message: 'Escribe el nombre del gerente' })
  @MaxLength(120)
  nombre: string

  @IsEmail({}, { message: 'Escribe un correo válido para el gerente' })
  @MaxLength(200)
  email: string

  /** Solo con clave. Contraseña temporal; vacía = se genera una. Debe cambiarla al primer acceso. */
  @IsOptional()
  @IsString()
  @MinLength(8, { message: 'La contraseña debe tener al menos 8 caracteres' })
  @MaxLength(200)
  password?: string
}

export class CrearEmpresaDto {
  @IsString()
  @MinLength(1, { message: 'Escribe el nombre de la empresa' })
  @MaxLength(120)
  nombre: string

  @TextoTienda(200)
  direccion?: string

  @TextoTienda(40)
  telefono?: string

  @CampoRfc()
  rfc?: string

  /** @example America/Mexico_City */
  @IsOptional()
  @IsTimeZone()
  zonaHoraria?: string

  /** Cargar las prendas básicas (polo, suéter, falda, pantalones, pants) para empezar más rápido */
  @IsOptional()
  @IsBoolean()
  prendasBase?: boolean

  @ValidateNested()
  @Type(() => GerenteInicialDto)
  gerente: GerenteInicialDto
}

export class ActualizarEmpresaAdminDto {
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(1, { message: 'Escribe el nombre de la tienda' })
  @MaxLength(120)
  nombre?: string

  @TextoTienda(200)
  direccion?: string

  @TextoTienda(40)
  telefono?: string

  @CampoRfc()
  rfc?: string

  @IsOptional()
  @IsTimeZone()
  zonaHoraria?: string

  /** false = nadie de la empresa puede entrar (los datos se conservan) */
  @IsOptional()
  @IsBoolean()
  activa?: boolean
}
