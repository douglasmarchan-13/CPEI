import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm'
import type { Talla } from '../../common/dominio'
import { InventarioItem } from './inventario-item.entity'

/** Existencia física de una talla. Solo cambia a través de un movimiento del kárdex. */
@Entity('existencias')
export class Existencia {
  @PrimaryColumn('uuid', { name: 'item_id' })
  itemId: string

  @PrimaryColumn('smallint')
  talla: Talla

  @ManyToOne(() => InventarioItem, (i) => i.existencias, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'item_id' })
  item?: InventarioItem

  @Column('integer')
  existencia: number
}
