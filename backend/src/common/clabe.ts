/**
 * CLABE interbancaria (18 dígitos): 3 del banco, 3 de la plaza, 11 de la cuenta y 1 de control.
 * El dígito de control detecta la mayoría de los errores al capturarla.
 * Misma regla en frontend/src/domain/clabe.ts.
 */

const PESOS = [3, 7, 1]

/** Dígito de control a partir de los primeros 17 dígitos */
export function digitoControlClabe(primeros17: string): number {
  let suma = 0
  for (let i = 0; i < 17; i++) suma += (Number(primeros17[i]) * PESOS[i % 3]) % 10
  return (10 - (suma % 10)) % 10
}

/** 18 dígitos y dígito de control correcto */
export function clabeValida(clabe: string): boolean {
  return /^\d{18}$/.test(clabe) && digitoControlClabe(clabe.slice(0, 17)) === Number(clabe[17])
}
