import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm'

/** Catálogo de proveedores con sus datos de contacto y pago */
@Entity('proveedores')
export class Proveedor {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Column('uuid', { name: 'empresa_id' })
  empresaId: string

  @Column('text')
  nombre: string

  @Column('text', { nullable: true })
  contacto: string | null

  @Column('text', { nullable: true })
  tel: string | null

  @Column('text', { nullable: true })
  ciudad: string | null

  @Column('text', { nullable: true })
  rfc: string | null

  @Column('text', { nullable: true })
  banco: string | null

  @Column('text', { nullable: true })
  clabe: string | null

  @Column('text', { nullable: true })
  credito: string | null

  @Column('boolean')
  activo: boolean

  @CreateDateColumn({ name: 'creado_en', type: 'timestamptz' })
  creadoEn: Date

  @UpdateDateColumn({ name: 'actualizado_en', type: 'timestamptz' })
  actualizadoEn: Date
}
