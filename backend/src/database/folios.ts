import type { EntityManager } from 'typeorm'
import { folio } from '../common/dominio'

export type ClaveFolio = 'pedido' | 'recibo' | 'entrega' | 'compra' | 'cuenta' | 'item' | 'corte'

/** Primer número de cada folio para una empresa nueva */
const INICIO: Record<ClaveFolio, number> = {
  pedido: 1001,
  recibo: 1001,
  entrega: 1,
  compra: 1,
  cuenta: 1,
  item: 1,
  corte: 1,
}

/** Formato de cada folio: P-1041, R-1202, E-0001, C-0001, CP-0001, CC-0001, I01 */
const FORMATO: Record<ClaveFolio, (n: number) => string> = {
  pedido: (n) => folio('P', n),
  recibo: (n) => folio('R', n),
  entrega: (n) => folio('E', n, 4),
  compra: (n) => folio('C', n, 4),
  cuenta: (n) => folio('CP', n, 4),
  corte: (n) => folio('CC', n, 4),
  item: (n) => `I${String(n).padStart(2, '0')}`,
}

/**
 * Reserva el siguiente folio de la empresa. Debe llamarse dentro de una transacción:
 * la fila del contador queda bloqueada hasta que termine, así dos usuarios
 * nunca reciben el mismo folio.
 */
export async function siguienteFolio(m: EntityManager, empresaId: string, clave: ClaveFolio): Promise<string> {
  const filas: { n: string }[] = await m.query('select siguiente_folio($1, $2, $3) as n', [empresaId, clave, INICIO[clave]])
  return FORMATO[clave](Number(filas[0].n))
}

/** Siguiente número sin reservarlo (solo para mostrarlo) */
export async function verSiguienteFolio(m: EntityManager, empresaId: string, clave: ClaveFolio): Promise<number> {
  const filas: { siguiente: string }[] = await m.query('select siguiente from contadores where empresa_id = $1 and clave = $2', [
    empresaId,
    clave,
  ])
  return filas.length ? Number(filas[0].siguiente) : INICIO[clave]
}
