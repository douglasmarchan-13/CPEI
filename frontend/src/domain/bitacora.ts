/** Bitácora de auditoría (GET /bitacora): tipos y cómo mostrar los cambios */
import { fFecha, mxn } from '../utils/formato'

export const CATEGORIAS_BITACORA = ['ventas', 'caja', 'inventario', 'compras', 'proveedores', 'catalogo', 'tienda', 'otros'] as const
export type CategoriaBitacora = (typeof CATEGORIAS_BITACORA)[number]

export const NOMBRE_CATEGORIA: Record<CategoriaBitacora, string> = {
  ventas: 'Ventas y abonos',
  caja: 'Caja',
  inventario: 'Inventario',
  compras: 'Compras',
  proveedores: 'Proveedores',
  catalogo: 'Catálogo',
  tienda: 'Tienda y usuarios',
  otros: 'Otros',
}

export interface CambioBitacora {
  campo: string
  antes: unknown
  despues: unknown
}

export interface EntradaBitacora {
  id: number
  fecha: string
  usuarioId: string | null
  usuario: string
  categoria: CategoriaBitacora
  accion: string
  referencia: string
  resumen: string
  cambios: CambioBitacora[]
}

export interface PaginaBitacora {
  entradas: EntradaBitacora[]
  /** Para pedir la página siguiente (null = ya no hay más) */
  siguiente: number | null
}

const CAMPOS: Record<string, string> = {
  precio: 'Precio T4',
  costo: 'Costo',
  activo: 'A la venta',
  activa: 'Activa',
  minimo: 'Mínimo por talla',
  minimoExistencias: 'Aviso de poco inventario',
  whatsappGerente: 'WhatsApp del gerente',
  nombre: 'Nombre',
  corto: 'Nombre corto',
  direccion: 'Dirección',
  telefono: 'Teléfono',
  tel: 'Teléfono',
  rfc: 'RFC',
  zonaHoraria: 'Zona horaria',
  rol: 'Rol',
  concepto: 'Concepto',
  factura: 'Factura',
  monto: 'Monto',
  vence: 'Vence',
  compra: 'Fecha de compra',
  notas: 'Notas',
  proveedor: 'Proveedor',
  tipo: 'Tipo',
  parentesco: 'Parentesco',
  aumentoPorTalla: 'Aumento por talla',
  orden: 'Orden',
  chip: 'Color',
  punto: 'Color',
  contacto: 'Contacto',
  ciudad: 'Ciudad',
  banco: 'Banco',
  clabe: 'CLABE',
  credito: 'Crédito',
}

const DINERO = new Set(['precio', 'costo', 'monto', 'aumentoPorTalla'])
const ISO = /^\d{4}-\d{2}-\d{2}(T[\d:.]+(Z|[+-]\d{2}:?\d{2})?)?$/

export const nombreCampo = (campo: string) => CAMPOS[campo] ?? campo

/** Valor de un cambio tal como se lee: $250, Sí/No, 18 dic 2026, — (vacío) */
export function valorCambio(campo: string, v: unknown): string {
  if (v === null || v === undefined || v === '') return '—'
  if (typeof v === 'boolean') return v ? 'Sí' : 'No'
  if (typeof v === 'number') return DINERO.has(campo) ? mxn(v) : v.toLocaleString('es-MX')
  if (typeof v === 'string') {
    if (campo === 'rol') return v === 'gerente' ? 'Gerente' : v === 'vendedor' ? 'Vendedor' : v
    return ISO.test(v) ? fFecha(v) : v
  }
  return JSON.stringify(v)
}

/** "Precio T4: $200 → $250" */
export const textoCambio = (c: CambioBitacora) =>
  `${nombreCampo(c.campo)}: ${valorCambio(c.campo, c.antes)} → ${valorCambio(c.campo, c.despues)}`
