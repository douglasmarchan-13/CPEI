/**
 * CLABE interbancaria (18 dígitos): 3 del banco, 3 de la plaza, 11 de la cuenta y 1 de control.
 * Misma regla en backend/src/common/clabe.ts (el servidor vuelve a validar).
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

/** Bancos más comunes por los 3 primeros dígitos (para sugerir el nombre del banco) */
const BANCOS_CLABE: Record<string, string> = {
  '002': 'Banamex',
  '012': 'BBVA',
  '014': 'Santander',
  '021': 'HSBC',
  '030': 'BanBajío',
  '036': 'Inbursa',
  '044': 'Scotiabank',
  '058': 'Banregio',
  '072': 'Banorte',
  '127': 'Banco Azteca',
  '137': 'BanCoppel',
}

export const bancoDeClabe = (clabe: string): string | undefined => BANCOS_CLABE[clabe.slice(0, 3)]

/** Mensaje de error para mostrar mientras se escribe (vacío si está bien o aún no se escribe) */
export function errorClabe(clabe: string): string {
  if (!clabe) return ''
  if (!/^\d*$/.test(clabe)) return 'Solo números.'
  if (clabe.length < 18) return `Faltan ${18 - clabe.length} dígitos.`
  if (clabe.length > 18) return 'Sobran dígitos: la CLABE tiene 18.'
  return clabeValida(clabe) ? '' : 'El último dígito no coincide: revisa que esté bien copiada.'
}
