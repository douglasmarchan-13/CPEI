import { Column, CreateDateColumn, Entity, OneToMany, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm'
import { Pedido } from './pedido.entity'

/** Quien encarga los pedidos (papá, mamá, tutor); se identifica por su WhatsApp */
@Entity('clientes')
export class Cliente {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Column('uuid', { name: 'empresa_id' })
  empresaId: string

  @Column('text')
  nombre: string

  @Column('text')
  parentesco: string

  /** WhatsApp a 10 dígitos, o vacío */
  @Column('text')
  tel: string

  @OneToMany(() => Pedido, (p) => p.cliente)
  pedidos: Pedido[]

  @CreateDateColumn({ name: 'creado_en', type: 'timestamptz' })
  creadoEn: Date

  @UpdateDateColumn({ name: 'actualizado_en', type: 'timestamptz' })
  actualizadoEn: Date
}
