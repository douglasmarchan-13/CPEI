import { applyDecorators } from '@nestjs/common'
import { Transform } from 'class-transformer'
import { IsOptional, IsString, Matches, MaxLength } from 'class-validator'

/** RFC de persona moral (12) o física (13). Vacío = sin RFC. */
export const RFC = /^([A-ZÑ&]{3,4}\d{6}[A-Z\d]{3})?$/

/** "RFC: mavd 850312-ab4" → "MAVD850312AB4" (el ticket le agrega "RFC:" al mostrarlo) */
export const limpiarRfc = (v: unknown) =>
  typeof v === 'string'
    ? v
        .replace(/^\s*RFC\s*:?/i, '')
        .replace(/[\s-]/g, '')
        .toUpperCase()
    : v

/** Campo RFC opcional de la tienda: se limpia y se valida */
export const CampoRfc = () =>
  applyDecorators(
    IsOptional(),
    Transform(({ value }) => limpiarRfc(value)),
    IsString(),
    Matches(RFC, { message: 'El RFC no es válido: son 12 o 13 letras y números, por ejemplo MAVD850312AB4' }),
  )

/** Texto opcional que se guarda sin espacios de más */
export const TextoTienda = (max: number) =>
  applyDecorators(
    IsOptional(),
    Transform(({ value }) => (typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : value)),
    IsString(),
    MaxLength(max),
  )
