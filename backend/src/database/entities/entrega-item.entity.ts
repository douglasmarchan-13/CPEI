import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm'
import type { Talla } from '../../common/dominio'
import { Entrega } from './entrega.entity'

@Entity('entrega_items')
export class EntregaItem {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Column('uuid', { name: 'entrega_id' })
  entregaId: string

  @ManyToOne(() => Entrega, (e) => e.items, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'entrega_id' })
  entrega?: Entrega

  @Column('uuid', { name: 'pedido_item_id' })
  pedidoItemId: string

  /** Posición del renglón dentro del pedido */
  @Column('smallint')
  indice: number

  @Column('text')
  prenda: string

  @Column('smallint')
  talla: Talla

  @Column('integer')
  cantidad: number

  /** Piezas que realmente se descontaron del inventario */
  @Column('integer')
  descontadas: number
}
