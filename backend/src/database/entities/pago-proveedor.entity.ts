import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm'
import type { MetodoPagoProveedor } from '../../common/dominio'
import { numerico } from '../../common/transformadores'
import { CuentaPorPagar } from './cuenta-por-pagar.entity'

/** Pago (total o parcial) a una cuenta por pagar */
@Entity('pagos_proveedor')
export class PagoProveedor {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Column('uuid', { name: 'empresa_id' })
  empresaId: string

  @Column('uuid', { name: 'cuenta_id' })
  cuentaId: string

  @ManyToOne(() => CuentaPorPagar, (c) => c.pagos, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'cuenta_id' })
  cuenta?: CuentaPorPagar

  @Column('numeric', { precision: 12, scale: 2, transformer: numerico })
  monto: number

  @Column('timestamptz')
  fecha: Date

  @Column('text')
  metodo: MetodoPagoProveedor

  /** Número de operación, folio del cheque… */
  @Column('text', { nullable: true })
  referencia: string | null

  /** Se pagó con el efectivo de la caja: el corte del turno en que se registró lo resta */
  @Column('boolean', { name: 'de_caja' })
  deCaja: boolean

  @Column('uuid', { name: 'usuario_id', nullable: true })
  usuarioId: string | null

  @CreateDateColumn({ name: 'creado_en', type: 'timestamptz' })
  creadoEn: Date

  /** Cuándo se anuló (null = vigente) */
  @Column('timestamptz', { name: 'anulado_en', nullable: true })
  anuladoEn: Date | null

  @Column('uuid', { name: 'anulado_por', nullable: true })
  anuladoPor: string | null

  @Column('text', { name: 'motivo_anulacion', nullable: true })
  motivoAnulacion: string | null
}
