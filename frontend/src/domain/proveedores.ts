import { PROVEEDORES_EMPRESA } from './catalogo'
import { diasHasta, fCorta, plural } from '../utils/formato'
import type { ContactoProveedor, CuentaPorPagar } from './tipos'

export type TonoCuenta = 'pagado' | 'vencido' | 'pronto' | 'normal'

export interface EstadoCuenta {
  dias: number
  tono: TonoCuenta
  etiqueta: string
}

/** Días que se consideran "vence pronto" */
export const DIAS_AVISO = 7

export function estadoCuenta(c: CuentaPorPagar, hoy: Date = new Date()): EstadoCuenta {
  const dias = diasHasta(c.vence, hoy)
  if (c.pagado) return { dias, tono: 'pagado', etiqueta: `Pagado el ${c.fechaPago ? fCorta(c.fechaPago) : '—'}` }
  if (dias < 0) return { dias, tono: 'vencido', etiqueta: `Vencido hace ${-dias} ${plural(-dias, 'día', 'días')}` }
  if (dias === 0) return { dias, tono: 'vencido', etiqueta: 'Vence hoy' }
  if (dias <= DIAS_AVISO) return { dias, tono: 'pronto', etiqueta: dias === 1 ? 'Vence mañana' : `Vence en ${dias} días` }
  return { dias, tono: 'normal', etiqueta: `Vence en ${dias} días` }
}

/** Lo que falta por pagar de la cuenta */
export const saldoCuenta = (c: CuentaPorPagar) => (c.pagado ? 0 : (c.saldo ?? c.monto))

/** Lo ya pagado (pagos vigentes) */
export const abonadoCuenta = (c: CuentaPorPagar) => c.abonado ?? (c.pagado ? c.monto : 0)

/** Pagos de la cuenta, del más reciente al más antiguo (también los anulados) */
export const pagosDe = (c: CuentaPorPagar) => [...(c.pagos ?? [])].sort((a, b) => b.fecha.localeCompare(a.fecha))

/** Datos de contacto y pago del proveedor de la cuenta (vienen del catálogo de la empresa) */
export function contactoDe(c: CuentaPorPagar): ContactoProveedor {
  return c.info ?? {}
}

/**
 * Proveedores para elegir al capturar una cuenta o una compra: los activos del catálogo,
 * más los de cuentas viejas que no estén en el catálogo. Los desactivados no aparecen.
 */
export function nombresDeProveedores(cuentas: readonly CuentaPorPagar[], catalogo = PROVEEDORES_EMPRESA): string[] {
  const enCatalogo = new Set(catalogo.map((p) => p.nombre))
  const activos = catalogo.filter((p) => p.activo).map((p) => p.nombre)
  const sueltos = cuentas.map((c) => c.proveedor).filter((n) => !enCatalogo.has(n))
  return [...new Set([...activos, ...sueltos])].sort((a, b) => a.localeCompare(b, 'es'))
}

/** Lo que se le debe a cada proveedor (por nombre) y cuántas cuentas tiene */
export function deudaPorProveedor(cuentas: readonly CuentaPorPagar[]) {
  const r = new Map<string, { pendiente: number; cuentas: number }>()
  for (const c of cuentas) {
    const x = r.get(c.proveedor) ?? { pendiente: 0, cuentas: 0 }
    x.cuentas++
    x.pendiente += saldoCuenta(c)
    r.set(c.proveedor, x)
  }
  return r
}
