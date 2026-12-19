/** Historiales: recibos (abonos) y kárdex de toda la escuela, con filtros por periodo y búsqueda */
import { abonosVigentes } from './pedidos'
import type { Abono, ItemInventario, MovimientoInventario, Pedido, Talla, TipoMovimiento } from './tipos'
import { inicioDelDia, normalizar } from '../utils/formato'

export type Periodo = 'hoy' | 'semana' | 'mes' | 'todo'

export const PERIODOS: readonly { valor: Periodo; etiqueta: string }[] = [
  { valor: 'hoy', etiqueta: 'Hoy' },
  { valor: 'semana', etiqueta: '7 días' },
  { valor: 'mes', etiqueta: 'Este mes' },
  { valor: 'todo', etiqueta: 'Todo' },
]

/** Desde cuándo cuenta el periodo (null = sin límite). "7 días" incluye hoy. */
export function desdePeriodo(p: Periodo, ahora = new Date()): Date | null {
  const hoy = inicioDelDia(ahora)
  if (p === 'hoy') return hoy
  if (p === 'semana') return new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - 6)
  if (p === 'mes') return new Date(hoy.getFullYear(), hoy.getMonth(), 1)
  return null
}

export const enPeriodo = (iso: string, p: Periodo, ahora = new Date()) => {
  const desde = desdePeriodo(p, ahora)
  return !desde || new Date(iso) >= desde
}

/* ---------- Recibos ---------- */

export interface ReciboHistorial {
  pedido: Pedido
  abono: Abono
  anulado: boolean
}

/** Abonos de todos los pedidos (con o sin los anulados), del más reciente al más antiguo */
export function historialRecibos(pedidos: readonly Pedido[], conAnulados: boolean): ReciboHistorial[] {
  return pedidos
    .flatMap((pedido) =>
      (conAnulados ? pedido.abonos : abonosVigentes(pedido)).map((abono) => ({ pedido, abono, anulado: !!abono.anulado })),
    )
    .sort((x, y) => y.abono.fecha.localeCompare(x.abono.fecha) || y.abono.folio.localeCompare(x.abono.folio))
}

/** Lo cobrado (sin los anulados) */
export const totalCobrado = (lista: readonly ReciboHistorial[]) =>
  Math.round(lista.reduce((s, r) => s + (r.anulado ? 0 : r.abono.monto), 0) * 100) / 100

/* ---------- Kárdex ---------- */

export interface FiltroKardex {
  periodo: Periodo
  tipo: TipoMovimiento | 'todos'
  talla: Talla | 'todas'
  /** Prenda, motivo o referencia (pedido, compra, factura…) */
  texto: string
}

export interface MovimientoConPrenda extends MovimientoInventario {
  prenda: string
}

/** Movimientos que cumplen el filtro, del más reciente al más antiguo, con el nombre de la prenda */
export function buscarMovimientos(
  movimientos: readonly MovimientoInventario[],
  items: readonly ItemInventario[],
  f: FiltroKardex,
  ahora = new Date(),
): MovimientoConPrenda[] {
  const prendaDe = new Map(items.map((i) => [i.id, i.prenda]))
  const desde = desdePeriodo(f.periodo, ahora)
  const q = normalizar(f.texto.trim())
  return movimientos
    .map((m) => ({ ...m, prenda: prendaDe.get(m.itemId) ?? m.itemId }))
    .filter(
      (m) =>
        (!desde || new Date(m.fecha) >= desde) &&
        (f.tipo === 'todos' || m.tipo === f.tipo) &&
        (f.talla === 'todas' || m.talla === f.talla) &&
        (!q || normalizar(`${m.prenda} ${m.motivo} ${m.referencia ?? ''} T${m.talla}`).includes(q)),
    )
    .reverse() // vienen en el orden en que se registraron: así los empates de fecha quedan del último al primero
    .sort((a, b) => b.fecha.localeCompare(a.fecha)) // sort es estable
}

export interface ResumenKardex {
  entradas: number
  salidas: number
  /** Neto de los ajustes (puede ser negativo) */
  ajustes: number
  devoluciones: number
  /** Cuánto cambió la existencia en total */
  neto: number
}

/** Piezas que entraron, salieron (en positivo), se ajustaron y se devolvieron */
export function resumenKardex(movs: readonly MovimientoInventario[]): ResumenKardex {
  const r: ResumenKardex = { entradas: 0, salidas: 0, ajustes: 0, devoluciones: 0, neto: 0 }
  for (const m of movs) {
    if (m.tipo === 'entrada') r.entradas += m.cantidad
    else if (m.tipo === 'salida') r.salidas -= m.cantidad
    else if (m.tipo === 'ajuste') r.ajustes += m.cantidad
    else r.devoluciones += m.cantidad
    r.neto += m.cantidad
  }
  return r
}

/** Agrupa por día (hora local) conservando el orden */
export function porDia<T extends { fecha: string }>(lista: readonly T[]): { dia: string; lista: T[] }[] {
  const grupos: { dia: string; lista: T[] }[] = []
  for (const x of lista) {
    const dia = inicioDelDia(new Date(x.fecha)).toISOString()
    const ultimo = grupos.at(-1)
    if (ultimo?.dia === dia) ultimo.lista.push(x)
    else grupos.push({ dia, lista: [x] })
  }
  return grupos
}
