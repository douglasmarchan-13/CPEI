import { Transform } from 'class-transformer'
import { IsBoolean, IsEmail, IsIn, IsInt, IsOptional, IsString, IsTimeZone, Matches, Max, MaxLength, Min, MinLength } from 'class-validator'
import { ROLES_EMPRESA, type RolEmpresa } from '../../common/dominio'
import { CampoRfc, TextoTienda } from '../../common/tienda'

export class ActualizarEmpresaDto {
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

  /** @example America/Mexico_City */
  @IsOptional()
  @IsTimeZone()
  zonaHoraria?: string

  /** Avisar "por resurtir" cuando una talla tenga estas piezas libres o menos. @example 3 */
  @IsOptional()
  @IsInt({ message: 'El mínimo debe ser un número entero de piezas' })
  @Min(0)
  @Max(999)
  minimoExistencias?: number

  /** WhatsApp del gerente (10 dígitos, o vacío): ahí se manda el corte de caja. @example 4421837265 */
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.replace(/\D/g, '') : value))
  @IsString()
  @Matches(/^(\d{10})?$/, { message: 'El WhatsApp del gerente debe tener 10 dígitos' })
  whatsappGerente?: string
}

export class CrearUsuarioDto {
  @IsString()
  @MinLength(1, { message: 'Escribe el nombre' })
  @MaxLength(120)
  nombre: string

  @IsEmail({}, { message: 'Escribe un correo válido' })
  @MaxLength(200)
  email: string

  /** Contraseña temporal. Vacía = se genera una. Se pide cambiarla al primer acceso. */
  @IsOptional()
  @IsString()
  @MinLength(8, { message: 'La contraseña debe tener al menos 8 caracteres' })
  @MaxLength(200)
  password?: string

  @IsIn(ROLES_EMPRESA, { message: 'El rol debe ser gerente o vendedor' })
  rol: RolEmpresa
}

export class ActualizarUsuarioDto {
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(1, { message: 'Escribe el nombre de la tienda' })
  @MaxLength(120)
  nombre?: string

  @IsOptional()
  @IsIn(ROLES_EMPRESA, { message: 'El rol debe ser gerente o vendedor' })
  rol?: RolEmpresa

  @IsOptional()
  @IsBoolean()
  activo?: boolean
}
