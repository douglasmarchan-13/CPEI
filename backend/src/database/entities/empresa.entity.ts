import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm'

/** Cada tienda que usa el sistema. Sus datos salen en el ticket y en WhatsApp. */
@Entity('empresas')
export class Empresa {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Column('text')
  nombre: string

  @Column('text')
  direccion: string

  @Column('text')
  telefono: string

  @Column('text')
  rfc: string

  @Column('text', { name: 'zona_horaria' })
  zonaHoraria: string

  /** Avisar "por resurtir" con estas piezas libres o menos */
  @Column('integer', { name: 'minimo_existencias' })
  minimoExistencias: number

  /** WhatsApp (10 dígitos) al que se manda el corte de caja; vacío = elegir contacto */
  @Column('text', { name: 'whatsapp_gerente', default: '' })
  whatsappGerente: string

  @Column('boolean')
  activa: boolean

  @CreateDateColumn({ name: 'creado_en', type: 'timestamptz' })
  creadoEn: Date

  @UpdateDateColumn({ name: 'actualizado_en', type: 'timestamptz' })
  actualizadoEn: Date
}
