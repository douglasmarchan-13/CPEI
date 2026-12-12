import { IsEmail, IsOptional, IsString, MaxLength, MinLength } from 'class-validator'

export class LoginDto {
  /** @example admin@cpei.test */
  @IsEmail({}, { message: 'Escribe un correo válido' })
  @MaxLength(200)
  email: string

  /** @example Cpei2026! */
  @IsString()
  @MinLength(1, { message: 'Escribe tu contraseña' })
  @MaxLength(200)
  password: string
}

export class CambiarPasswordDto {
  @IsString()
  @MaxLength(200)
  actual: string

  @IsString()
  @MinLength(8, { message: 'La contraseña nueva debe tener al menos 8 caracteres' })
  @MaxLength(200)
  nueva: string
}

/** Contraseña que asigna un gerente o el super admin. Vacía = se genera una. */
export class RestablecerPasswordDto {
  @IsOptional()
  @IsString()
  @MinLength(8, { message: 'La contraseña debe tener al menos 8 caracteres' })
  @MaxLength(200)
  password?: string
}

export class SolicitarRecuperacionDto {
  @IsEmail({}, { message: 'Escribe un correo válido' })
  @MaxLength(200)
  email: string
}

export class RecuperarPasswordDto {
  @IsString()
  @MinLength(8, { message: 'La contraseña debe tener al menos 8 caracteres' })
  @MaxLength(200)
  password: string
}
