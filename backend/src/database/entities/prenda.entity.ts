import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm'
import { numerico } from '../../common/transformadores'

@Entity('prendas')
export class Prenda {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Column('uuid', { name: 'empresa_id' })
  empresaId: string

  /** Identificador corto: 'polo', 'sueter'… */
  @Column('text')
  clave: string

  @Column('text')
  nombre: string

  /** Cuánto sube el precio por cada talla arriba de la 4 */
  @Column('numeric', { name: 'aumento_por_talla', precision: 12, scale: 2, transformer: numerico })
  aumentoPorTalla: number

  @Column('boolean')
  activa: boolean

  @CreateDateColumn({ name: 'creado_en', type: 'timestamptz' })
  creadoEn: Date

  @UpdateDateColumn({ name: 'actualizado_en', type: 'timestamptz' })
  actualizadoEn: Date
}
