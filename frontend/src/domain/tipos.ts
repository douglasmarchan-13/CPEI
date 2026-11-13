/**
 * Tipos del negocio. Están separados de la interfaz para poder
 * compartirlos más adelante con el backend.
 */

export type Talla = 4 | 6 | 8 | 10 | 12 | 14
export type EscuelaId = 'bj' | 'mh' | 'sj' | 'cv'
export type MetodoPago = 'Efectivo' | 'Transferencia' | 'Tarjeta'
export type TipoCompra = 'Telas' | 'Maquila' | 'Bordado' | 'Tejido' | 'Avíos'

export interface Escuela {
  id: EscuelaId
  nombre: string
  corto: string
  /** Clases de Tailwind para la etiqueta de la escuela */
  chip: string
  punto: string
}

/** Un renglón del pedido: prenda + talla + cantidad */
export interface ItemPedido {
  prenda: string
  talla: Talla
  cantidad: number
  precioUnitario: number
  /** Piezas que el cliente ya se llevó */
  entregadas: number
  /** Piezas que se mandaron hacer porque no había existencia (por surtir) */
  enTaller: number
}

export interface Abono {
  folio: string
  fecha: string
  monto: number
  metodo: MetodoPago
}

export interface EntregaItem {
  /** Posición del renglón dentro de pedido.items */
  indice: number
  prenda: string
  talla: Talla
  cantidad: number
  /** Piezas que realmente se descontaron del inventario */
  descontadas: number
}

export interface Entrega {
  id: string
  fecha: string
  nota: string
  items: EntregaItem[]
}

export interface Pedido {
  id: string
  alumno: string
  tutor: string
  parentesco: string
  /** WhatsApp a 10 dígitos */
  tel: string
  escuela: EscuelaId
  grado: string
  fecha: string
  items: ItemPedido[]
  abonos: Abono[]
  entregas: Entrega[]
}

export interface ContactoProveedor {
  contacto?: string
  tel?: string
  ciudad?: string
  rfc?: string
  banco?: string
  clabe?: string
  credito?: string
}

export interface CuentaPorPagar {
  id: string
  proveedor: string
  tipo: TipoCompra
  concepto: string
  factura: string
  monto: number
  compra: string
  vence: string
  pagado: boolean
  fechaPago?: string
  notas?: string
  /** Datos de contacto de proveedores nuevos (no están en el catálogo) */
  info?: ContactoProveedor
}

export interface ItemInventario {
  id: string
  escuela: EscuelaId
  prenda: string
  /** Precio de la talla más chica; las demás se calculan con precioDe() */
  precio: number
  stock: Record<Talla, number>
}

export interface Datos {
  version: 1
  nextFolio: number
  pedidos: Pedido[]
  proveedores: CuentaPorPagar[]
  inventario: ItemInventario[]
}
