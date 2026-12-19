/**
 * Constantes y tipos del negocio compartidos por todos los módulos.
 * Son los mismos que usa el frontend (frontend/src/domain/tipos.ts).
 */

export const TALLAS = [4, 6, 8, 10, 12, 14] as const
export type Talla = (typeof TALLAS)[number]

export const METODOS_PAGO = ['Efectivo', 'Transferencia', 'Tarjeta'] as const
export type MetodoPago = (typeof METODOS_PAGO)[number]

/** Cómo se le paga a un proveedor */
export const METODOS_PAGO_PROVEEDOR = ['Transferencia', 'Efectivo', 'Cheque', 'Tarjeta'] as const
export type MetodoPagoProveedor = (typeof METODOS_PAGO_PROVEEDOR)[number]

/** 'Prendas' = mercancía terminada; solo la genera el módulo de Compras */
export const TIPOS_COMPRA = ['Telas', 'Maquila', 'Bordado', 'Tejido', 'Avíos', 'Prendas'] as const
export type TipoCompra = (typeof TIPOS_COMPRA)[number]
/** Tipos que se pueden capturar a mano en una cuenta por pagar */
export const TIPOS_CUENTA_MANUAL = ['Telas', 'Maquila', 'Bordado', 'Tejido', 'Avíos'] as const

export const FORMAS_PAGO_COMPRA = ['contado', 'credito'] as const
export type FormaPagoCompra = (typeof FORMAS_PAGO_COMPRA)[number]

export const TIPOS_MOVIMIENTO = ['entrada', 'ajuste', 'salida', 'devolucion'] as const
export type TipoMovimiento = (typeof TIPOS_MOVIMIENTO)[number]

export const ROLES = ['super_admin', 'gerente', 'vendedor'] as const
export type Rol = (typeof ROLES)[number]
/** Roles que pertenecen a una empresa (el super admin no tiene empresa) */
export const ROLES_EMPRESA = ['gerente', 'vendedor'] as const
export type RolEmpresa = (typeof ROLES_EMPRESA)[number]

/** Mínimo por omisión para el aviso "por resurtir" (cada tienda lo cambia en Mi tienda) */
export const POCAS_PIEZAS = 3
/** Días que se consideran "vence pronto" en cuentas por pagar */
export const DIAS_AVISO = 7

/** Redondea a centavos */
export const r2 = (n: number) => Math.round(n * 100) / 100

export const indiceTalla = (t: Talla) => TALLAS.indexOf(t)

/** Precio de una prenda en una talla: precio base + aumento por cada talla arriba de la 4 */
export const precioDe = (precioBase: number, aumentoPorTalla: number, talla: Talla) =>
  r2(precioBase + aumentoPorTalla * Math.max(0, indiceTalla(talla)))

/** Existencia vacía por talla */
export const stockVacio = (): Record<Talla, number> => ({ 4: 0, 6: 0, 8: 0, 10: 0, 12: 0, 14: 0 })

/** P-1041, R-1202 (sin ceros) o C-0001 (con 4 dígitos) */
export const folio = (prefijo: string, n: number | bigint, digitos = 0) => `${prefijo}-${String(n).padStart(digitos, '0')}`
