import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, OneToMany, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm'
import { numerico } from '../../common/transformadores'
import { Escuela } from './escuela.entity'
import { Existencia } from './existencia.entity'
import { Prenda } from './prenda.entity'

/** Una prenda de una escuela, con su precio base y su existencia por talla */
@Entity('inventario_items')
export class InventarioItem {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Column('uuid', { name: 'empresa_id' })
  empresaId: string

  /** Identificador corto que usa el frontend: 'I01', 'I02'… */
  @Column('text')
  clave: string

  @Column('uuid', { name: 'escuela_id' })
  escuelaId: string

  @ManyToOne(() => Escuela)
  @JoinColumn({ name: 'escuela_id' })
  escuela: Escuela

  @Column('uuid', { name: 'prenda_id' })
  prendaId: string

  @ManyToOne(() => Prenda)
  @JoinColumn({ name: 'prenda_id' })
  prenda: Prenda

  /** Precio de la talla más chica */
  @Column('numeric', { precision: 12, scale: 2, transformer: numerico })
  precio: number

  /** Último costo de compra por pieza */
  @Column('numeric', { precision: 12, scale: 2, nullable: true, transformer: numerico })
  costo: number | null

  @Column('boolean')
  activo: boolean

  /** Mínimo propio para el aviso de poco inventario (null = el de la empresa) */
  @Column('integer', { nullable: true })
  minimo: number | null

  @OneToMany(() => Existencia, (e) => e.item)
  existencias: Existencia[]

  @CreateDateColumn({ name: 'creado_en', type: 'timestamptz' })
  creadoEn: Date

  @UpdateDateColumn({ name: 'actualizado_en', type: 'timestamptz' })
  actualizadoEn: Date
}
