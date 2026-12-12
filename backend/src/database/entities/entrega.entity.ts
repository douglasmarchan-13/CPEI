import { Column, Entity, JoinColumn, ManyToOne, OneToMany, PrimaryGeneratedColumn } from 'typeorm'
import { EntregaItem } from './entrega-item.entity'
import { Pedido } from './pedido.entity'

/** Prendas que el cliente se llevó en una ocasión */
@Entity('entregas')
export class Entrega {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Column('uuid', { name: 'empresa_id' })
  empresaId: string

  @Column('uuid', { name: 'pedido_id' })
  pedidoId: string

  @ManyToOne(() => Pedido, (p) => p.entregas, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'pedido_id' })
  pedido?: Pedido

  /** E-0001 */
  @Column('text')
  folio: string

  @Column('timestamptz')
  fecha: Date

  @Column('text')
  nota: string

  @Column('uuid', { name: 'usuario_id', nullable: true })
  usuarioId: string | null

  @OneToMany(() => EntregaItem, (i) => i.entrega)
  items: EntregaItem[]
}
