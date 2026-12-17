/**
 * Reglas del corte de caja. No dependen de la base de datos.
 *
 *   efectivo esperado = fondo inicial + cobros en efectivo − salidas de efectivo
 *   diferencia        = lo contado − lo esperado   (negativa = falta dinero, positiva = sobra)
 *   retiro            = efectivo contado − fondo que se deja para el siguiente turno
 */
import { r2, type MetodoPago } from '../../common/dominio'

export interface CobroCaja {
  folio: string
  pedido: string
  alumno: string
  escuela: string
  metodo: MetodoPago
  monto: number
  fecha: Date | string
  usuario: string | null
}

export interface VentaCaja {
  folio: string
  alumno: string
  escuela: string
  total: number
  piezas: number
  fecha: Date | string
  usuario: string | null
}

/** compra, taller y otra-entrada suman; entrega resta; ajuste suma o resta; devolucion suma */
export type CategoriaMovimiento = 'compra' | 'taller' | 'otra-entrada' | 'ajuste' | 'entrega' | 'devolucion'

export interface MovimientoCaja {
  fecha: Date | string
  categoria: CategoriaMovimiento
  escuela: string
  prenda: string
  talla: number
  cantidad: number
  existencia: number
  motivo: string
  referencia: string | null
  usuario: string | null
}

export interface CompraCaja {
  folio: string
  proveedor: string
  factura: string
  total: number
  pago: 'contado' | 'credito'
  piezas: number
  /** Se registró en este turno (si no, solo se canceló en este turno) */
  registrada: boolean
  cancelada: boolean
  usuario: string | null
}

export interface EntregaCaja {
  folio: string
  pedido: string
  alumno: string
  piezas: number
  fecha: Date | string
  usuario: string | null
}

export interface DatosPeriodo {
  cobros: CobroCaja[]
  ventas: VentaCaja[]
  movimientos: MovimientoCaja[]
  compras: CompraCaja[]
  entregas: EntregaCaja[]
}

/** Clasifica un renglón del kárdex por su tipo y su motivo */
export function categoriaDe(tipo: string, motivo: string): CategoriaMovimiento {
  if (tipo === 'salida') return 'entrega'
  if (tipo === 'devolucion') return 'devolucion'
  if (tipo === 'ajuste') return 'ajuste'
  if (/^Compra /.test(motivo)) return 'compra'
  if (/^Lleg[oó] del taller/.test(motivo)) return 'taller'
  return 'otra-entrada'
}

const sumar = <T>(l: readonly T[], f: (x: T) => number) => r2(l.reduce((s, x) => s + f(x), 0))

/** Totales del turno a partir de sus operaciones */
export function resumirPeriodo(d: DatosPeriodo) {
  const porMetodo = (m: MetodoPago) => sumar(d.cobros.filter((c) => c.metodo === m), (c) => c.monto)

  // Por vendedor: lo que cobró cada quien y los pedidos que levantó
  const vendedores = new Map<string, { nombre: string; efectivo: number; transferencia: number; tarjeta: number; pedidos: number; ventas: number }>()
  const de = (nombre: string | null) => {
    const clave = nombre ?? 'Sin vendedor asignado'
    let v = vendedores.get(clave)
    if (!v) vendedores.set(clave, (v = { nombre: clave, efectivo: 0, transferencia: 0, tarjeta: 0, pedidos: 0, ventas: 0 }))
    return v
  }
  for (const c of d.cobros) {
    const v = de(c.usuario)
    if (c.metodo === 'Efectivo') v.efectivo = r2(v.efectivo + c.monto)
    else if (c.metodo === 'Transferencia') v.transferencia = r2(v.transferencia + c.monto)
    else v.tarjeta = r2(v.tarjeta + c.monto)
  }
  for (const p of d.ventas) {
    const v = de(p.usuario)
    v.pedidos++
    v.ventas = r2(v.ventas + p.total)
  }

  const piezasDe = (c: CategoriaMovimiento) => d.movimientos.filter((m) => m.categoria === c).reduce((s, m) => s + m.cantidad, 0)
  const ajustes = d.movimientos.filter((m) => m.categoria === 'ajuste')

  return {
    cobros: {
      cantidad: d.cobros.length,
      total: sumar(d.cobros, (c) => c.monto),
      efectivo: porMetodo('Efectivo'),
      transferencia: porMetodo('Transferencia'),
      tarjeta: porMetodo('Tarjeta'),
      lista: d.cobros,
    },
    ventas: {
      pedidos: d.ventas.length,
      importe: sumar(d.ventas, (p) => p.total),
      piezas: d.ventas.reduce((s, p) => s + p.piezas, 0),
      lista: d.ventas,
    },
    porVendedor: [...vendedores.values()].sort(
      (a, b) => b.efectivo + b.transferencia + b.tarjeta - (a.efectivo + a.transferencia + a.tarjeta) || b.ventas - a.ventas,
    ),
    inventario: {
      /** Piezas por categoría (las entregas salen negativas) */
      compra: piezasDe('compra'),
      taller: piezasDe('taller'),
      otraEntrada: piezasDe('otra-entrada'),
      entrega: piezasDe('entrega'),
      devolucion: piezasDe('devolucion'),
      ajusteMas: ajustes.filter((m) => m.cantidad > 0).reduce((s, m) => s + m.cantidad, 0),
      ajusteMenos: ajustes.filter((m) => m.cantidad < 0).reduce((s, m) => s + m.cantidad, 0),
      lista: d.movimientos,
    },
    compras: d.compras,
    entregas: d.entregas,
  }
}

export type ResumenPeriodo = ReturnType<typeof resumirPeriodo>

export interface Declaracion {
  fondoInicial: number
  efectivo: number
  transferencia: number
  tarjeta: number
  salidas: readonly { concepto: string; monto: number }[]
  fondoSiguiente: number
}

/** Compara lo contado con lo que dice el sistema */
export function cuadrarCaja(r: Pick<ResumenPeriodo, 'cobros'>, d: Declaracion) {
  const totalSalidas = sumar(d.salidas, (s) => s.monto)
  const esperadoEfectivo = r2(d.fondoInicial + r.cobros.efectivo - totalSalidas)
  const esperadoTransferencia = r.cobros.transferencia
  const esperadoTarjeta = r.cobros.tarjeta
  const difEfectivo = r2(d.efectivo - esperadoEfectivo)
  const difTransferencia = r2(d.transferencia - esperadoTransferencia)
  const difTarjeta = r2(d.tarjeta - esperadoTarjeta)
  return {
    totalSalidas,
    esperadoEfectivo,
    esperadoTransferencia,
    esperadoTarjeta,
    difEfectivo,
    difTransferencia,
    difTarjeta,
    /** Efectivo que se entrega (lo que no se queda de fondo) */
    retiro: r2(Math.max(0, d.efectivo - d.fondoSiguiente)),
    cuadra: difEfectivo === 0 && difTransferencia === 0 && difTarjeta === 0,
  }
}
