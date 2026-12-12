/** Reglas mínimas de contraseña (las mismas que valida el backend: 8+ caracteres) */
export function errorPassword(nueva: string, confirmacion: string): string | null {
  if (nueva.length < 8) return 'La contraseña debe tener al menos 8 caracteres.'
  if (nueva !== confirmacion) return 'Las contraseñas no coinciden.'
  return null
}

export type ModoPassword = 'generar' | 'escribir'

/** Valida la contraseña escrita a mano; null si está bien (o si se va a generar) */
export const errorPasswordManual = (modo: ModoPassword, password: string) =>
  modo === 'escribir' && password.length < 8 ? 'La contraseña debe tener al menos 8 caracteres.' : null
