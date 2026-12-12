import { randomInt } from 'node:crypto'
import bcrypt from 'bcryptjs'

const RONDAS = 10

export const hashPassword = (plano: string) => bcrypt.hash(plano, RONDAS)

/** Compatible con los hash de pgcrypto crypt(…, gen_salt('bf')) que usa seed.sql */
export const verificarPassword = (plano: string, hash: string) => bcrypt.compare(plano, hash)

/** Sin letras que se confunden al dictarlas o copiarlas (0/O, 1/l/I) */
const LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz'
const NUMEROS = '23456789'

/**
 * Contraseña temporal fácil de dictar: "Kqmz-4827-Tbwa" (14 caracteres, ~60 bits).
 * Se usa una sola vez: el usuario debe cambiarla al entrar.
 */
export function generarPassword(): string {
  const bloque = (abc: string, n: number) => Array.from({ length: n }, () => abc[randomInt(abc.length)]).join('')
  return `${bloque(LETRAS, 4)}-${bloque(NUMEROS, 4)}-${bloque(LETRAS, 4)}`
}

/**
 * "Ahora" redondeado al segundo, para password_actualizado_en: el token que se
 * emita enseguida (iat en segundos) no queda como "anterior al cambio".
 */
export const ahoraAlSegundo = () => new Date(Math.floor(Date.now() / 1000) * 1000)
