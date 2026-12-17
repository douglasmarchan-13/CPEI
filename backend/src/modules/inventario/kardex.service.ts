import { Injectable } from '@nestjs/common'
import type { EntityManager } from 'typeorm'
import type { Talla, TipoMovimiento } from '../../common/dominio'
import { Movimiento } from '../../database/entities'

/** Quién hace el movimiento */
export interface Autor {
  empresaId: string
  usuarioId: string | null
}

/**
 * Regla: la existencia SOLO cambia por aquí, y cada cambio queda en el kárdex:
 *   + entrada    (compra a proveedor / llegada del taller)
 *   ± ajuste     (conteo físico, merma, daño, compra cancelada… siempre con motivo)
 *   − salida     (entrega de prendas de un pedido)
 *   + devolución (se deshizo una entrega)
 *
 * Todas las funciones reciben el EntityManager de la transacción en curso.
 */
@Injectable()
export class KardexService {
  /**
   * Aplica un cambio de existencia y lo registra. Nunca deja la existencia en negativo.
   * Bloquea la fila de la talla hasta que termine la transacción.
   * Devuelve cuántas piezas se movieron realmente (con signo).
   */
  async mover(
    m: EntityManager,
    autor: Autor,
    itemId: string,
    talla: Talla,
    tipo: TipoMovimiento,
    cantidad: number,
    motivo: string,
    ahora: Date,
    referencia?: string | null,
  ): Promise<number> {
    const antes = await this.existencia(m, itemId, talla, true)
    const despues = Math.max(0, antes + Math.trunc(cantidad))
    const real = despues - antes
    if (real === 0) return 0

    await m.query(
      `insert into existencias (item_id, talla, existencia) values ($1, $2, $3)
       on conflict (item_id, talla) do update set existencia = excluded.existencia`,
      [itemId, talla, despues],
    )
    await m.insert(Movimiento, {
      empresaId: autor.empresaId,
      itemId,
      talla,
      tipo,
      cantidad: real,
      existencia: despues,
      motivo,
      referencia: referencia ?? null,
      fecha: ahora,
      usuarioId: autor.usuarioId,
    })
    return real
  }

  /** Existencia física de una talla (con bloquear = true, la reserva para esta transacción) */
  async existencia(m: EntityManager, itemId: string, talla: Talla, bloquear = false): Promise<number> {
    const filas: { existencia: number }[] = await m.query(
      `select existencia from existencias where item_id = $1 and talla = $2${bloquear ? ' for update' : ''}`,
      [itemId, talla],
    )
    return filas[0]?.existencia ?? 0
  }

  /** Piezas en tienda ya apartadas para pedidos (listas para retirar) */
  async apartadas(m: EntityManager, itemId: string, talla: Talla): Promise<number> {
    const filas: { n: number }[] = await m.query(
      `select coalesce(sum(greatest(0, (pi.cantidad - pi.entregadas) - least(pi.en_taller, pi.cantidad - pi.entregadas))), 0)::int as n
         from pedido_items pi
         join pedidos p on p.id = pi.pedido_id
        where pi.item_id = $1 and pi.talla = $2 and p.cancelado_en is null`,
      [itemId, talla],
    )
    return filas[0].n
  }
}
