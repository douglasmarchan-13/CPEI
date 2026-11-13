import { CONTACTOS_PROVEEDORES } from '../data/contactos'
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

/** Datos de contacto: catálogo + lo capturado al dar de alta un proveedor nuevo */
export function contactoDe(c: CuentaPorPagar): ContactoProveedor {
  return { ...(CONTACTOS_PROVEEDORES[c.proveedor] ?? {}), ...(c.info ?? {}) }
}

export function nombresDeProveedores(cuentas: readonly CuentaPorPagar[]): string[] {
  return [...new Set([...Object.keys(CONTACTOS_PROVEEDORES), ...cuentas.map((c) => c.proveedor)])].sort((a, b) => a.localeCompare(b, 'es'))
}
