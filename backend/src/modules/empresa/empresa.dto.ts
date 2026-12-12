import { IsBoolean, IsEmail, IsIn, IsOptional, IsString, IsTimeZone, MaxLength, MinLength } from 'class-validator'
import { ROLES_EMPRESA, type RolEmpresa } from '../../common/dominio'

export class ActualizarEmpresaDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  nombre?: string

  @IsOptional()
  @IsString()
  @MaxLength(200)
  direccion?: string

  @IsOptional()
  @IsString()
  @MaxLength(40)
  telefono?: string

  @IsOptional()
  @IsString()
  @MaxLength(40)
  rfc?: string

  /** @example America/Mexico_City */
  @IsOptional()
  @IsTimeZone()
  zonaHoraria?: string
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
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  nombre?: string

  @IsOptional()
  @IsIn(ROLES_EMPRESA, { message: 'El rol debe ser gerente o vendedor' })
  rol?: RolEmpresa

  @IsOptional()
  @IsBoolean()
  activo?: boolean
}
