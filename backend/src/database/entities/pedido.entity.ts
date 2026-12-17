import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, OneToMany, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm'
import { Abono } from './abono.entity'
import { Cliente } from './cliente.entity'
import { Entrega } from './entrega.entity'
import { Escuela } from './escuela.entity'
import { PedidoItem } from './pedido-item.entity'

@Entity('pedidos')
export class Pedido {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Column('uuid', { name: 'empresa_id' })
  empresaId: string

  /** P-1041 */
  @Column('text')
  folio: string

  @Column('text')
  alumno: string

  @Column('text')
  tutor: string

  @Column('text')
  parentesco: string

  /** WhatsApp a 10 dígitos */
  @Column('text')
  tel: string

  @Column('uuid', { name: 'escuela_id' })
  escuelaId: string

  @ManyToOne(() => Escuela)
  @JoinColumn({ name: 'escuela_id' })
  escuela: Escuela

  @Column('text')
  grado: string

  @Column('timestamptz')
  fecha: Date

  @Column('uuid', { name: 'usuario_id', nullable: true })
  usuarioId: string | null

  /** Quien encargó el pedido */
  @Column('uuid', { name: 'cliente_id', nullable: true })
  clienteId: string | null

  @ManyToOne(() => Cliente, (c) => c.pedidos)
  @JoinColumn({ name: 'cliente_id' })
  cliente: Cliente | null

  /** Cuándo se canceló (null = vigente) */
  @Column('timestamptz', { name: 'cancelado_en', nullable: true })
  canceladoEn: Date | null

  @Column('uuid', { name: 'cancelado_por', nullable: true })
  canceladoPor: string | null

  @Column('text', { name: 'motivo_cancelacion', nullable: true })
  motivoCancelacion: string | null

  @OneToMany(() => PedidoItem, (i) => i.pedido)
  items: PedidoItem[]

  @OneToMany(() => Abono, (a) => a.pedido)
  abonos: Abono[]

  @OneToMany(() => Entrega, (e) => e.pedido)
  entregas: Entrega[]

  @CreateDateColumn({ name: 'creado_en', type: 'timestamptz' })
  creadoEn: Date

  @UpdateDateColumn({ name: 'actualizado_en', type: 'timestamptz' })
  actualizadoEn: Date
}
