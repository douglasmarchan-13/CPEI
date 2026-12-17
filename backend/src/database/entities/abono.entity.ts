import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm'
import type { MetodoPago } from '../../common/dominio'
import { numerico } from '../../common/transformadores'
import { Pedido } from './pedido.entity'

@Entity('abonos')
export class Abono {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Column('uuid', { name: 'empresa_id' })
  empresaId: string

  @Column('uuid', { name: 'pedido_id' })
  pedidoId: string

  @ManyToOne(() => Pedido, (p) => p.abonos, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'pedido_id' })
  pedido?: Pedido

  /** R-1202 */
  @Column('text')
  folio: string

  @Column('timestamptz')
  fecha: Date

  @Column('numeric', { precision: 12, scale: 2, transformer: numerico })
  monto: number

  @Column('text')
  metodo: MetodoPago

  @Column('uuid', { name: 'usuario_id', nullable: true })
  usuarioId: string | null

  /** Cuándo se anuló (null = vigente) */
  @Column('timestamptz', { name: 'anulado_en', nullable: true })
  anuladoEn: Date | null

  @Column('uuid', { name: 'anulado_por', nullable: true })
  anuladoPor: string | null

  @Column('text', { name: 'motivo_anulacion', nullable: true })
  motivoAnulacion: string | null
}
