import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm'
import type { Talla } from '../../common/dominio'
import { numerico } from '../../common/transformadores'
import { Compra } from './compra.entity'
import { InventarioItem } from './inventario-item.entity'

@Entity('compra_renglones')
export class CompraRenglon {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Column('uuid', { name: 'compra_id' })
  compraId: string

  @ManyToOne(() => Compra, (c) => c.renglones, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'compra_id' })
  compra?: Compra

  @Column('smallint')
  orden: number

  @Column('uuid', { name: 'item_id' })
  itemId: string

  @ManyToOne(() => InventarioItem)
  @JoinColumn({ name: 'item_id' })
  item: InventarioItem

  @Column('smallint')
  talla: Talla

  @Column('integer')
  cantidad: number

  @Column('numeric', { name: 'costo_unitario', precision: 12, scale: 2, transformer: numerico })
  costoUnitario: number
}
