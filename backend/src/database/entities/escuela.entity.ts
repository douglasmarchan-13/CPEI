import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm'

@Entity('escuelas')
export class Escuela {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Column('uuid', { name: 'empresa_id' })
  empresaId: string

  /** Identificador corto que usa el frontend: 'bj', 'mh'… */
  @Column('text')
  clave: string

  @Column('text')
  nombre: string

  @Column('text')
  corto: string

  /** Clases de Tailwind para la etiqueta de la escuela */
  @Column('text')
  chip: string

  @Column('text')
  punto: string

  @Column('integer')
  orden: number

  @Column('boolean')
  activa: boolean

  @CreateDateColumn({ name: 'creado_en', type: 'timestamptz' })
  creadoEn: Date

  @UpdateDateColumn({ name: 'actualizado_en', type: 'timestamptz' })
  actualizadoEn: Date
}
