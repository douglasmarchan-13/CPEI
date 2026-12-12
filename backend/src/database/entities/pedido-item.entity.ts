import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm'
import type { Talla } from '../../common/dominio'
import { numerico } from '../../common/transformadores'
import { Pedido } from './pedido.entity'

/** Renglón del pedido. cantidad = entregadas + listas (apartadas) + enTaller (por surtir) */
@Entity('pedido_items')
export class PedidoItem {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Column('uuid', { name: 'pedido_id' })
  pedidoId: string

  @ManyToOne(() => Pedido, (p) => p.items, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'pedido_id' })
  pedido?: Pedido

  /** Posición del renglón dentro del pedido */
  @Column('smallint')
  indice: number

  @Column('uuid', { name: 'item_id', nullable: true })
  itemId: string | null

  @Column('text')
  prenda: string

  @Column('smallint')
  talla: Talla

  @Column('integer')
  cantidad: number

  @Column('numeric', { name: 'precio_unitario', precision: 12, scale: 2, transformer: numerico })
  precioUnitario: number

  /** Piezas que el cliente ya se llevó */
  @Column('integer')
  entregadas: number

  /** Piezas que se mandaron hacer porque no había existencia */
  @Column('integer', { name: 'en_taller' })
  enTaller: number
}
