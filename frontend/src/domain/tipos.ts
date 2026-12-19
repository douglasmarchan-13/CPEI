/**
 * Tipos del negocio. Están separados de la interfaz para poder
 * compartirlos más adelante con el backend.
 */

export type Talla = 4 | 6 | 8 | 10 | 12 | 14
/** Clave corta de la escuela (bj, mh…); cada empresa tiene las suyas */
export type EscuelaId = string
export type MetodoPago = 'Efectivo' | 'Transferencia' | 'Tarjeta'
/** 'Prendas' = mercancía terminada; solo la genera el módulo de Compras */
export type TipoCompra = 'Telas' | 'Maquila' | 'Bordado' | 'Tejido' | 'Avíos' | 'Prendas'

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
  /** Si se anuló: ya no cuenta (se devolvió el dinero) */
  anulado?: Anulacion | null
}

/** Cuándo y por qué se anuló un abono o se canceló un pedido */
export interface Anulacion {
  fecha: string
  motivo: string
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
  /** Cliente (quien encarga) al que pertenece */
  clienteId?: string | null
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
  /** Si se canceló: ya no se cobra, entrega ni aparta nada */
  cancelado?: Anulacion | null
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

/** Proveedor del catálogo de la empresa */
export interface Proveedor extends ContactoProveedor {
  id: string
  nombre: string
  /** Los inactivos ya no aparecen al capturar cuentas o compras */
  activo: boolean
}

/** Cómo se le paga a un proveedor */
export type MetodoPagoProveedor = 'Transferencia' | 'Efectivo' | 'Cheque' | 'Tarjeta'

/** Pago (total o parcial) a una cuenta por pagar */
export interface PagoProveedor {
  id: string
  monto: number
  fecha: string
  metodo: MetodoPagoProveedor
  /** Número de operación, folio del cheque… */
  referencia?: string
  /** Se pagó con el efectivo de la caja: el corte del turno lo resta */
  deCaja?: boolean
  /** Anulado por error (ya no cuenta) */
  anulado?: Anulacion | null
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
  /** Los pagos vigentes cubren el monto */
  pagado: boolean
  fechaPago?: string
  /** Lo pagado con los pagos vigentes */
  abonado?: number
  /** Lo que falta por pagar */
  saldo?: number
  pagos?: PagoProveedor[]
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
  /** false = dado de baja: ya no se ofrece al capturar pedidos ni compras */
  activo?: boolean
  /** Último costo de compra por pieza (se actualiza con cada compra) */
  costo?: number
  /** Mínimo de piezas libres por talla para avisar "por resurtir" (null o sin valor = el de la tienda) */
  minimo?: number | null
  stock: Record<Talla, number>
}

/**
 * Por qué cambió la existencia:
 * - entrada: compra a proveedor o llegada del taller (suma)
 * - ajuste: corrección por conteo físico, merma, daño… (suma o resta, con motivo)
 * - salida: prendas entregadas al cliente desde un pedido (resta)
 * - devolucion: se deshizo una entrega y las prendas regresaron (suma)
 */
export type TipoMovimiento = 'entrada' | 'ajuste' | 'salida' | 'devolucion'

/** Renglón del kárdex: cada cambio de existencia queda registrado */
export interface MovimientoInventario {
  id: string
  fecha: string
  itemId: string
  talla: Talla
  tipo: TipoMovimiento
  /** Positivo si entra, negativo si sale */
  cantidad: number
  /** Existencia de esa talla después del movimiento */
  existencia: number
  motivo: string
  /** Pedido, factura o folio relacionado */
  referencia?: string
}

export interface Datos {
  version: 1
  nextFolio: number
  /** Inicio del turno de caja abierto (lo anterior ya está en un corte cerrado) */
  turnoDesde?: string
  pedidos: Pedido[]
  proveedores: CuentaPorPagar[]
  inventario: ItemInventario[]
  movimientos: MovimientoInventario[]
  compras: Compra[]
  /** Solo cuando los datos vienen de la API: el catálogo de la empresa */
  catalogo?: import('./catalogo').CatalogoEmpresa
}

/* ---------- Compras de mercancía ---------- */

export type FormaPagoCompra = 'contado' | 'credito'

export interface RenglonCompra {
  itemId: string
  escuela: EscuelaId
  prenda: string
  talla: Talla
  cantidad: number
  costoUnitario: number
}

export interface Compra {
  /** Folio interno: C-0001 */
  id: string
  fecha: string
  proveedor: string
  factura: string
  renglones: RenglonCompra[]
  total: number
  pago: FormaPagoCompra
  /** Cuenta por pagar generada en Proveedores */
  cuentaId: string
  notas?: string
  /** Fecha en que se canceló (la mercancía se retiró del inventario) */
  cancelada?: string
}
