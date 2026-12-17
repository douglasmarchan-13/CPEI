import type { EntityManager } from 'typeorm'
import { inicioDeHoy } from '../../common/fechas'

/**
 * Candado de la caja de una empresa (dura hasta que termina la transacción).
 * - El cierre de caja lo toma exclusivo: mientras se calcula el corte nadie cobra ni anula.
 * - Abonos, anulaciones y cancelaciones lo toman compartido: pueden ir varios a la vez,
 *   pero ninguno queda a medias entre dos cortes.
 */
export async function bloquearCaja(m: EntityManager, empresaId: string, exclusivo = false) {
  await m.query(`select ${exclusivo ? 'pg_advisory_xact_lock' : 'pg_advisory_xact_lock_shared'}(hashtext($1))`, [`corte:${empresaId}`])
}

/** Fin del último corte de caja de la empresa, o null si nunca se ha cerrado */
export async function finUltimoCorte(m: EntityManager, empresaId: string): Promise<Date | null> {
  const filas: { hasta: Date }[] = await m.query(`select hasta from cortes_caja where empresa_id = $1 order by hasta desc limit 1`, [
    empresaId,
  ])
  return filas[0] ? new Date(filas[0].hasta) : null
}

/**
 * Inicio del turno abierto: donde terminó el último corte, o el inicio de hoy si nunca se ha cerrado.
 * Lo que pasó antes ya está en un corte cerrado.
 */
export async function inicioTurnoAbierto(m: EntityManager, empresaId: string, zona: string, ahora = new Date()): Promise<Date> {
  return (await finUltimoCorte(m, empresaId)) ?? inicioDeHoy(ahora, zona)
}
