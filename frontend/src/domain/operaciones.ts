/**
 * Operaciones del negocio. Cada función recibe una COPIA de los datos (borrador)
 * y la modifica. El store se encarga de copiar, guardar y avisar a la interfaz.
 * Cuando exista backend, estas mismas reglas se pueden mover al servidor.
 */
import { r2 } from '../utils/formato'
import { TALLAS, precioDe } from './catalogo'
import { apartadas, itemInventarioDe } from './inventario'
import { listasParaEntregar, piezasEnTaller, piezasListas, saldoPedido } from './pedidos'
import type {
  Compra,
  ContactoProveedor,
  CuentaPorPagar,
  Datos,
  Entrega,
  EscuelaId,
  FormaPagoCompra,
  ItemInventario,
  ItemPedido,
  MetodoPago,
  Pedido,
  RenglonCompra,
  Talla,
  TipoCompra,
  TipoMovimiento,
} from './tipos'

function buscarPedido(d: Datos, id: string): Pedido {
  const p = d.pedidos.find((x) => x.id === id)
  if (!p) throw new Error(`No existe el pedido ${id}`)
  return p
}

/* =========================================================
   ENTREGAS
   ========================================================= */

export interface ResultadoEntrega {
  entregaId: string
  piezas: number
  /** Prendas que no tenían existencia suficiente en el inventario */
  faltantes: string[]
}

/**
 * Entrega piezas (cantidad por renglón) y las descuenta del inventario en ese momento.
 * Solo se pueden entregar piezas listas (no las que siguen en taller).
 */
export function entregar(
  d: Datos,
  pedidoId: string,
  cantidades: readonly number[],
  nota: string,
  ahora: Date = new Date(),
): ResultadoEntrega | null {
  const p = buscarPedido(d, pedidoId)
  const entrega: Entrega = { id: `E-${ahora.getTime()}-${p.entregas.length}`, fecha: ahora.toISOString(), nota, items: [] }
  const faltantes: string[] = []

  p.items.forEach((it, indice) => {
    const n = Math.min(cantidades[indice] ?? 0, piezasListas(it))
    if (n <= 0) return
    const inv = itemInventarioDe(d, p.escuela, it.prenda)
    const descontadas = inv ? -moverInventario(d, inv, it.talla, 'salida', -n, `Entrega a ${p.alumno}`, ahora, p.id) : 0
    if (descontadas < n) faltantes.push(`${it.prenda} T${it.talla}`)
    it.entregadas += n
    entrega.items.push({ indice, prenda: it.prenda, talla: it.talla, cantidad: n, descontadas })
  })

  if (!entrega.items.length) return null
  p.entregas.push(entrega)
  return { entregaId: entrega.id, piezas: entrega.items.reduce((s, x) => s + x.cantidad, 0), faltantes }
}

/** Revierte una entrega: las piezas regresan al inventario y al pedido */
export function deshacerEntrega(d: Datos, pedidoId: string, entregaId: string, ahora: Date = new Date()): void {
  const p = buscarPedido(d, pedidoId)
  const k = p.entregas.findIndex((e) => e.id === entregaId)
  if (k < 0) return
  for (const x of p.entregas[k].items) {
    const it = p.items[x.indice]
    it.entregadas = Math.max(0, it.entregadas - x.cantidad)
    const inv = itemInventarioDe(d, p.escuela, it.prenda)
    if (inv) moverInventario(d, inv, it.talla, 'devolucion', x.descontadas, `Entrega deshecha · ${p.alumno}`, ahora, p.id)
  }
  p.entregas.splice(k, 1)
}

/** Llegaron piezas del taller: entran al inventario y quedan apartadas para el pedido */
export function recibirDelTaller(d: Datos, pedidoId: string, indice: number, n: number, ahora: Date = new Date()): number {
  const p = buscarPedido(d, pedidoId)
  const it = p.items[indice]
  const recibidas = Math.min(n, piezasEnTaller(it))
  if (recibidas <= 0) return 0
  it.enTaller = piezasEnTaller(it) - recibidas
  const inv = itemInventarioDe(d, p.escuela, it.prenda)
  if (inv) moverInventario(d, inv, it.talla, 'entrada', recibidas, `Llegó del taller · ${p.alumno}`, ahora, p.id)
  return recibidas
}

/* =========================================================
   ABONOS
   ========================================================= */

export interface ResultadoAbono {
  folio: string
  liquidado: boolean
  entrega: ResultadoEntrega | null
}

/**
 * Registra un abono. Si liquida el pedido y el cliente se lleva lo que hay en tienda
 * (seLleva = true), se entrega y se descuenta del inventario en ese momento.
 */
export function registrarAbono(
  d: Datos,
  pedidoId: string,
  monto: number,
  metodo: MetodoPago,
  seLleva: boolean,
  ahora: Date = new Date(),
): ResultadoAbono {
  const p = buscarPedido(d, pedidoId)
  const m = r2(monto)
  if (m <= 0) throw new Error('El abono debe ser mayor a $0')
  if (m > saldoPedido(p)) throw new Error('El abono no puede ser mayor al saldo')

  const folio = `R-${d.nextFolio++}`
  p.abonos.push({ folio, fecha: ahora.toISOString(), monto: m, metodo })

  const liquidado = saldoPedido(p) <= 0
  const entrega =
    liquidado && seLleva && listasParaEntregar(p) > 0 ? entregar(d, pedidoId, p.items.map(piezasListas), 'Al liquidar', ahora) : null
  return { folio, liquidado, entrega }
}

/* =========================================================
   PEDIDOS NUEVOS
   ========================================================= */

export interface LineaNueva {
  prenda: string
  talla: Talla
  cantidad: number
}

export interface LineaPlaneada extends LineaNueva {
  precioUnitario: number
  /** Piezas que no hay en tienda y se mandan hacer */
  enTaller: number
}

/**
 * Calcula precio por talla y cuántas piezas de cada línea quedan "por surtir"
 * (lo que no alcanza con la existencia libre, sin contar lo ya apartado para otros pedidos).
 */
export function planearLineas(d: Datos, escuela: EscuelaId, lineas: readonly LineaNueva[]): LineaPlaneada[] {
  const usado = new Map<string, number>()
  return lineas.map((l) => {
    const inv = itemInventarioDe(d, escuela, l.prenda)
    if (!inv) return { ...l, precioUnitario: 0, enTaller: l.cantidad }
    const clave = `${l.prenda}|${l.talla}`
    const libre = Math.max(0, inv.stock[l.talla] - apartadas(d, escuela, l.prenda, l.talla) - (usado.get(clave) ?? 0))
    const enTaller = Math.max(0, l.cantidad - libre)
    usado.set(clave, (usado.get(clave) ?? 0) + l.cantidad - enTaller)
    return { ...l, precioUnitario: precioDe(inv, l.talla), enTaller }
  })
}

export interface NuevoPedido {
  alumno: string
  tutor: string
  parentesco: string
  tel: string
  escuela: EscuelaId
  grado: string
  lineas: LineaNueva[]
  anticipo: number
  metodo: MetodoPago
  /** Si paga completo: ¿se lleva lo que hay en tienda? */
  seLleva: boolean
}

export interface ResultadoPedido {
  pedidoId: string
  folio: string | null
  porSurtir: number
}

export function crearPedido(d: Datos, n: NuevoPedido, ahora: Date = new Date()): ResultadoPedido {
  const numero = Math.max(1040, ...d.pedidos.map((p) => Number.parseInt(p.id.split('-')[1], 10) || 0)) + 1
  const items: ItemPedido[] = planearLineas(d, n.escuela, n.lineas).map((l) => ({
    prenda: l.prenda,
    talla: l.talla,
    cantidad: l.cantidad,
    precioUnitario: l.precioUnitario,
    entregadas: 0,
    enTaller: l.enTaller,
  }))
  const pedido: Pedido = {
    id: `P-${numero}`,
    alumno: n.alumno.trim(),
    tutor: n.tutor.trim(),
    parentesco: n.parentesco,
    tel: n.tel,
    escuela: n.escuela,
    grado: n.grado,
    fecha: ahora.toISOString(),
    items,
    abonos: [],
    entregas: [],
  }
  d.pedidos.push(pedido)

  let folio: string | null = null
  const anticipo = r2(n.anticipo)
  if (anticipo > 0) {
    folio = `R-${d.nextFolio++}`
    pedido.abonos.push({ folio, fecha: ahora.toISOString(), monto: anticipo, metodo: n.metodo })
  }
  if (saldoPedido(pedido) <= 0 && n.seLleva) {
    entregar(d, pedido.id, pedido.items.map(piezasListas), 'Pagado al contado', ahora)
  }
  return { pedidoId: pedido.id, folio, porSurtir: items.reduce((s, i) => s + i.enTaller, 0) }
}

export function actualizarTelefono(d: Datos, pedidoId: string, tel: string): void {
  buscarPedido(d, pedidoId).tel = tel
}

/* =========================================================
   CUENTAS POR PAGAR
   ========================================================= */

export function marcarCuenta(d: Datos, id: string, pagado: boolean, ahora: Date = new Date()): void {
  const c = d.proveedores.find((x) => x.id === id)
  if (!c) return
  c.pagado = pagado
  if (pagado) c.fechaPago = ahora.toISOString()
  else delete c.fechaPago
}

export interface NuevaCuenta {
  proveedor: string
  tipo: TipoCompra
  concepto: string
  factura: string
  monto: number
  compra: string
  vence: string
  notas?: string
  info?: ContactoProveedor
}

export function agregarCuenta(d: Datos, n: NuevaCuenta, ahora: Date = new Date()): CuentaPorPagar {
  const cuenta: CuentaPorPagar = {
    id: `C-${ahora.getTime()}`,
    proveedor: n.proveedor.trim(),
    tipo: n.tipo,
    concepto: n.concepto.trim(),
    factura: n.factura.trim() || 'S/N',
    monto: r2(n.monto),
    compra: n.compra,
    vence: n.vence,
    pagado: false,
    ...(n.notas?.trim() ? { notas: n.notas.trim() } : {}),
    ...(n.info ? { info: n.info } : {}),
  }
  d.proveedores.push(cuenta)
  return cuenta
}

/* =========================================================
   INVENTARIO
   ========================================================= */

/*
 * Regla: la existencia SOLO cambia por estas vías, y cada cambio queda en el kárdex:
 *   + entrada  (compra a proveedor / llegada del taller)
 *   ± ajuste   (conteo físico, merma, daño… siempre con motivo)
 *   − salida   (entrega de prendas de un pedido)
 *   + devolución (se deshizo una entrega)
 */

/**
 * Aplica un cambio de existencia y lo registra. Nunca deja la existencia en negativo.
 * Devuelve cuántas piezas se movieron realmente (con signo).
 */
function moverInventario(
  d: Datos,
  item: ItemInventario,
  talla: Talla,
  tipo: TipoMovimiento,
  cantidad: number,
  motivo: string,
  ahora: Date,
  referencia?: string,
): number {
  const antes = item.stock[talla]
  const despues = Math.max(0, antes + Math.trunc(cantidad))
  const real = despues - antes
  if (real === 0) return 0
  item.stock[talla] = despues
  d.movimientos.push({
    id: `M-${ahora.getTime()}-${d.movimientos.length}`,
    fecha: ahora.toISOString(),
    itemId: item.id,
    talla,
    tipo,
    cantidad: real,
    existencia: despues,
    motivo,
    ...(referencia ? { referencia } : {}),
  })
  return real
}

function buscarItem(d: Datos, itemId: string): ItemInventario {
  const it = d.inventario.find((x) => x.id === itemId)
  if (!it) throw new Error(`No existe la prenda ${itemId} en el inventario`)
  return it
}

/* =========================================================
   COMPRAS DE MERCANCÍA
   ========================================================= */

export interface LineaCompra {
  itemId: string
  talla: Talla
  cantidad: number
  costoUnitario: number
}

export interface NuevaCompra {
  proveedor: string
  factura: string
  /** ISO */
  fecha: string
  lineas: LineaCompra[]
  pago: FormaPagoCompra
  /** ISO; solo a crédito */
  vence?: string
  notas?: string
  info?: ContactoProveedor
}

/**
 * Registra una compra: la mercancía entra al inventario (kárdex) y se crea
 * la cuenta por pagar en Proveedores (ya pagada si fue de contado).
 */
export function registrarCompra(d: Datos, n: NuevaCompra, ahora: Date = new Date()): Compra {
  const proveedor = n.proveedor.trim()
  if (!proveedor) throw new Error('Indica el proveedor')
  const lineas = n.lineas
    .map((l) => ({ ...l, cantidad: Math.trunc(l.cantidad), costoUnitario: r2(l.costoUnitario) }))
    .filter((l) => l.cantidad > 0)
  if (!lineas.length) throw new Error('Agrega al menos una prenda con cantidad')
  if (lineas.some((l) => l.costoUnitario <= 0)) throw new Error('Todas las prendas necesitan su costo')
  if (n.pago === 'credito' && !n.vence) throw new Error('Indica la fecha límite de pago')

  const numero = d.compras.reduce((m, c) => Math.max(m, Number.parseInt(c.id.slice(2), 10) || 0), 0) + 1
  const id = `C-${String(numero).padStart(4, '0')}`
  const factura = n.factura.trim() || 'S/N'

  const renglones: RenglonCompra[] = lineas.map((l) => {
    const item = buscarItem(d, l.itemId)
    moverInventario(d, item, l.talla, 'entrada', l.cantidad, `Compra ${id} · ${proveedor}`, ahora, factura === 'S/N' ? id : factura)
    item.costo = l.costoUnitario
    return {
      itemId: item.id,
      escuela: item.escuela,
      prenda: item.prenda,
      talla: l.talla,
      cantidad: l.cantidad,
      costoUnitario: l.costoUnitario,
    }
  })
  const total = r2(renglones.reduce((s, r) => s + r.cantidad * r.costoUnitario, 0))
  const piezas = renglones.reduce((s, r) => s + r.cantidad, 0)
  const prendas = [...new Set(renglones.map((r) => r.prenda))]

  const cuenta = agregarCuenta(
    d,
    {
      proveedor,
      tipo: 'Prendas',
      concepto: `Compra ${id}: ${piezas} piezas · ${prendas.join(', ')}`,
      factura,
      monto: total,
      compra: n.fecha,
      vence: n.pago === 'credito' && n.vence ? n.vence : n.fecha,
      notas: n.notas,
      info: n.info,
    },
    ahora,
  )
  if (n.pago === 'contado') marcarCuenta(d, cuenta.id, true, ahora)

  const compra: Compra = {
    id,
    fecha: n.fecha,
    proveedor,
    factura,
    renglones,
    total,
    pago: n.pago,
    cuentaId: cuenta.id,
    ...(n.notas?.trim() ? { notas: n.notas.trim() } : {}),
  }
  d.compras.push(compra)
  return compra
}

/** Tallas que ya no tienen existencia suficiente para retirar una compra (se vendió parte) */
export function faltantesParaCancelar(d: Datos, compraId: string): string[] {
  const c = d.compras.find((x) => x.id === compraId)
  if (!c) return []
  const necesita = new Map<string, number>()
  for (const r of c.renglones) necesita.set(`${r.itemId}|${r.talla}`, (necesita.get(`${r.itemId}|${r.talla}`) ?? 0) + r.cantidad)
  return c.renglones
    .filter((r, i, arr) => arr.findIndex((x) => x.itemId === r.itemId && x.talla === r.talla) === i)
    .filter((r) => (d.inventario.find((x) => x.id === r.itemId)?.stock[r.talla] ?? 0) < (necesita.get(`${r.itemId}|${r.talla}`) ?? 0))
    .map((r) => `${r.prenda} T${r.talla}`)
}

/**
 * Cancela una compra capturada por error: retira la mercancía del inventario
 * y elimina su cuenta por pagar. No se permite si parte de esa mercancía ya se entregó.
 */
export function cancelarCompra(d: Datos, compraId: string, motivo: string, ahora: Date = new Date()): void {
  const c = d.compras.find((x) => x.id === compraId)
  if (!c) throw new Error(`No existe la compra ${compraId}`)
  if (c.cancelada) throw new Error('La compra ya estaba cancelada')
  const faltan = faltantesParaCancelar(d, compraId)
  if (faltan.length) throw new Error(`Ya no hay existencia suficiente de: ${faltan.join(', ')}`)
  const texto = `Compra ${c.id} cancelada${motivo.trim() ? ` · ${motivo.trim()}` : ''}`
  for (const r of c.renglones) moverInventario(d, buscarItem(d, r.itemId), r.talla, 'ajuste', -r.cantidad, texto, ahora, c.factura)
  d.proveedores = d.proveedores.filter((x) => x.id !== c.cuentaId)
  c.cancelada = ahora.toISOString()
}

export interface NuevoAjuste {
  itemId: string
  /** Existencia real contada por talla (solo las tallas que se ajustan) */
  conteo: Partial<Record<Talla, number>>
  motivo: string
}

/** Ajuste de inventario: deja cada talla con la existencia contada. Devuelve el cambio neto. */
export function ajustarInventario(d: Datos, n: NuevoAjuste, ahora: Date = new Date()): number {
  const item = buscarItem(d, n.itemId)
  const motivo = n.motivo.trim()
  if (!motivo) throw new Error('El ajuste necesita un motivo')
  let cambios = 0
  let neto = 0
  for (const t of TALLAS) {
    const contado = n.conteo[t]
    if (contado === undefined || contado < 0) continue
    const delta = Math.trunc(contado) - item.stock[t]
    if (delta) {
      neto += moverInventario(d, item, t, 'ajuste', delta, motivo, ahora)
      cambios++
    }
  }
  if (!cambios) throw new Error('No hay diferencias que ajustar')
  return neto
}
