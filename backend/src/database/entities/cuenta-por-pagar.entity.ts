import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, OneToMany, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm'
import type { TipoCompra } from '../../common/dominio'
import { numerico } from '../../common/transformadores'
import { PagoProveedor } from './pago-proveedor.entity'
import { Proveedor } from './proveedor.entity'

@Entity('cuentas_por_pagar')
export class CuentaPorPagar {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Column('uuid', { name: 'empresa_id' })
  empresaId: string

  /** CP-0001 */
  @Column('text')
  folio: string

  @Column('uuid', { name: 'proveedor_id' })
  proveedorId: string

  @ManyToOne(() => Proveedor)
  @JoinColumn({ name: 'proveedor_id' })
  proveedor: Proveedor

  @Column('text')
  tipo: TipoCompra

  @Column('text')
  concepto: string

  @Column('text')
  factura: string

  @Column('numeric', { precision: 12, scale: 2, transformer: numerico })
  monto: number

  @Column('timestamptz', { name: 'fecha_compra' })
  fechaCompra: Date

  @Column('timestamptz')
  vence: Date

  /** Los pagos vigentes cubren el monto (lo mantiene el servicio) */
  @Column('boolean')
  pagado: boolean

  @Column('timestamptz', { name: 'fecha_pago', nullable: true })
  fechaPago: Date | null

  @Column('text', { nullable: true })
  notas: string | null

  @OneToMany(() => PagoProveedor, (p) => p.cuenta)
  pagos?: PagoProveedor[]

  @Column('uuid', { name: 'usuario_id', nullable: true })
  usuarioId: string | null

  @CreateDateColumn({ name: 'creado_en', type: 'timestamptz' })
  creadoEn: Date

  @UpdateDateColumn({ name: 'actualizado_en', type: 'timestamptz' })
  actualizadoEn: Date
}
