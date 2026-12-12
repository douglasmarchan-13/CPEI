import { DIAS_AVISO } from '../../common/dominio'
import { diasHasta, fCorta } from '../../common/fechas'
import type { CuentaPorPagar, Proveedor } from '../../database/entities'

/** Igual que ContactoProveedor del frontend (solo los campos que tienen valor) */
export interface ContactoProveedor {
  contacto?: string
  tel?: string
  ciudad?: string
  rfc?: string
  banco?: string
  clabe?: string
  credito?: string
}

const CAMPOS_CONTACTO = ['contacto', 'tel', 'ciudad', 'rfc', 'banco', 'clabe', 'credito'] as const

export function contactoDe(p: Proveedor): ContactoProveedor {
  const c: ContactoProveedor = {}
  for (const k of CAMPOS_CONTACTO) if (p[k]) c[k] = p[k]!
  return c
}

export const mapProveedor = (p: Proveedor) => ({
  id: p.id,
  nombre: p.nombre,
  ...contactoDe(p),
  activo: p.activo,
})

export type TonoCuenta = 'pagado' | 'vencido' | 'pronto' | 'normal'

/** Igual que estadoCuenta() del frontend, en la zona horaria de la empresa */
export function estadoCuenta(c: Pick<CuentaPorPagar, 'pagado' | 'vence' | 'fechaPago'>, hoy: Date, zona: string) {
  const dias = diasHasta(c.vence, hoy, zona)
  let tono: TonoCuenta
  let etiqueta: string
  if (c.pagado) {
    tono = 'pagado'
    etiqueta = `Pagado el ${c.fechaPago ? fCorta(c.fechaPago, zona) : '—'}`
  } else if (dias < 0) {
    tono = 'vencido'
    etiqueta = `Vencido hace ${-dias} ${-dias === 1 ? 'día' : 'días'}`
  } else if (dias === 0) {
    tono = 'vencido'
    etiqueta = 'Vence hoy'
  } else if (dias <= DIAS_AVISO) {
    tono = 'pronto'
    etiqueta = dias === 1 ? 'Vence mañana' : `Vence en ${dias} días`
  } else {
    tono = 'normal'
    etiqueta = `Vence en ${dias} días`
  }
  return { dias, tono, etiqueta }
}

/** Igual que CuentaPorPagar del frontend (id = folio, proveedor = nombre, info = contacto) */
export function mapCuenta(c: CuentaPorPagar) {
  const info = contactoDe(c.proveedor)
  return {
    id: c.folio,
    proveedor: c.proveedor.nombre,
    tipo: c.tipo,
    concepto: c.concepto,
    factura: c.factura,
    monto: c.monto,
    compra: c.fechaCompra,
    vence: c.vence,
    pagado: c.pagado,
    ...(c.fechaPago ? { fechaPago: c.fechaPago } : {}),
    ...(c.notas ? { notas: c.notas } : {}),
    ...(Object.keys(info).length ? { info } : {}),
  }
}

export const mapCuentaConEstado = (c: CuentaPorPagar, hoy: Date, zona: string) => ({
  ...mapCuenta(c),
  estado: estadoCuenta(c, hoy, zona),
})
