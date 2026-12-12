import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, OneToMany, PrimaryGeneratedColumn } from 'typeorm'
import type { FormaPagoCompra } from '../../common/dominio'
import { numerico } from '../../common/transformadores'
import { CompraRenglon } from './compra-renglon.entity'
import { CuentaPorPagar } from './cuenta-por-pagar.entity'
import { Proveedor } from './proveedor.entity'

/** Compra de mercancía terminada: entra al inventario y genera una cuenta por pagar */
@Entity('compras')
export class Compra {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Column('uuid', { name: 'empresa_id' })
  empresaId: string

  /** C-0001 */
  @Column('text')
  folio: string

  @Column('timestamptz')
  fecha: Date

  @Column('uuid', { name: 'proveedor_id' })
  proveedorId: string

  @ManyToOne(() => Proveedor)
  @JoinColumn({ name: 'proveedor_id' })
  proveedor: Proveedor

  @Column('text')
  factura: string

  @Column('numeric', { precision: 12, scale: 2, transformer: numerico })
  total: number

  @Column('text')
  pago: FormaPagoCompra

  @Column('uuid', { name: 'cuenta_id', nullable: true })
  cuentaId: string | null

  @ManyToOne(() => CuentaPorPagar, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'cuenta_id' })
  cuenta: CuentaPorPagar | null

  @Column('text', { nullable: true })
  notas: string | null

  /** Fecha en que se canceló (la mercancía se retiró del inventario) */
  @Column('timestamptz', { nullable: true })
  cancelada: Date | null

  @Column('text', { name: 'motivo_cancelacion', nullable: true })
  motivoCancelacion: string | null

  @Column('uuid', { name: 'usuario_id', nullable: true })
  usuarioId: string | null

  @OneToMany(() => CompraRenglon, (r) => r.compra)
  renglones: CompraRenglon[]

  @CreateDateColumn({ name: 'creado_en', type: 'timestamptz' })
  creadoEn: Date
}
