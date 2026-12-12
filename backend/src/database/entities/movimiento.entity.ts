import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm'
import type { Talla, TipoMovimiento } from '../../common/dominio'
import { entero } from '../../common/transformadores'
import { InventarioItem } from './inventario-item.entity'

/** Renglón del kárdex: cada cambio de existencia queda registrado */
@Entity('movimientos_inventario')
export class Movimiento {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Column('uuid', { name: 'empresa_id' })
  empresaId: string

  @Column('uuid', { name: 'item_id' })
  itemId: string

  @ManyToOne(() => InventarioItem, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'item_id' })
  item?: InventarioItem

  @Column('smallint')
  talla: Talla

  @Column('text')
  tipo: TipoMovimiento

  /** Positivo si entra, negativo si sale */
  @Column('integer')
  cantidad: number

  /** Existencia de esa talla después del movimiento */
  @Column('integer')
  existencia: number

  @Column('text')
  motivo: string

  /** Pedido, factura o folio relacionado */
  @Column('text', { nullable: true })
  referencia: string | null

  @Column('timestamptz')
  fecha: Date

  @Column('uuid', { name: 'usuario_id', nullable: true })
  usuarioId: string | null

  /** Orden de registro (la genera la base de datos) */
  @Column({ type: 'bigint', insert: false, update: false, transformer: entero })
  secuencia: number
}
