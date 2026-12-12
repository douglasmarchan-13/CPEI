import { IsEmail, IsIn, IsString, MaxLength, MinLength } from 'class-validator'
import { ROLES_EMPRESA, type RolEmpresa } from '../../common/dominio'

export class CrearInvitacionDto {
  @IsEmail({}, { message: 'Escribe un correo válido' })
  @MaxLength(200)
  email: string

  @IsIn(ROLES_EMPRESA, { message: 'El rol debe ser gerente o vendedor' })
  rol: RolEmpresa
}

export class AceptarInvitacionDto {
  @IsString()
  @MinLength(1, { message: 'Escribe tu nombre' })
  @MaxLength(120)
  nombre: string

  @IsString()
  @MinLength(8, { message: 'La contraseña debe tener al menos 8 caracteres' })
  @MaxLength(200)
  password: string
}
