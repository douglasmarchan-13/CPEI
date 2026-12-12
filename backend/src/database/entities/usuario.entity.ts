import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm'
import type { Rol } from '../../common/dominio'
import { Empresa } from './empresa.entity'

@Entity('usuarios')
export class Usuario {
  @PrimaryGeneratedColumn('uuid')
  id: string

  /** null solo para el super admin */
  @Column('uuid', { name: 'empresa_id', nullable: true })
  empresaId: string | null

  @ManyToOne(() => Empresa, { onDelete: 'CASCADE', nullable: true })
  @JoinColumn({ name: 'empresa_id' })
  empresa?: Empresa | null

  @Column('text')
  nombre: string

  @Column('text')
  email: string

  /** Hash bcrypt. No se lee salvo que se pida explícitamente. */
  @Column('text', { name: 'password_hash', select: false })
  passwordHash: string

  @Column('text')
  rol: Rol

  @Column('boolean')
  activo: boolean

  /** Al iniciar sesión se le pide una contraseña nueva antes de usar el sistema */
  @Column('boolean', { name: 'debe_cambiar_password', default: false })
  debeCambiarPassword: boolean

  /** Los tokens emitidos antes de esta fecha dejan de valer */
  @Column('timestamptz', { name: 'password_actualizado_en', default: () => 'now()' })
  passwordActualizadoEn: Date

  @Column('uuid', { name: 'creado_por', nullable: true })
  creadoPor: string | null

  @Column('timestamptz', { name: 'ultimo_acceso', nullable: true })
  ultimoAcceso: Date | null

  @CreateDateColumn({ name: 'creado_en', type: 'timestamptz' })
  creadoEn: Date

  @UpdateDateColumn({ name: 'actualizado_en', type: 'timestamptz' })
  actualizadoEn: Date
}
