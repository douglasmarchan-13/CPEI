/** Reportes para exportar a Excel o PDF: cada función arma una hoja con lo que se ve en pantalla */
import type { Hoja } from '../utils/xlsx'
import { NOMBRE_CATEGORIA, textoCambio, type EntradaBitacora } from './bitacora'
import { r2 } from '../utils/formato'
import { ESCUELAS, TALLAS, escuelaDe, precioDe } from './catalogo'
import type { MovimientoConPrenda, ReciboHistorial } from './historial'
import { piezasTotales, type RenglonResurtir } from './inventario'
import { abonadoPedido, estadoPago, saldoPedido, totalPedido, type EstadoPago } from './pedidos'
import { abonadoCuenta, estadoCuenta, saldoCuenta } from './proveedores'
import type { CuentaPorPagar, ItemInventario, Pedido, TipoMovimiento } from './tipos'

const ESTADO_PEDIDO: Record<EstadoPago, string> = {
  pagado: 'Liquidado',
  abonando: 'Con saldo',
  'sin-abono': 'Sin abono',
  cancelado: 'Cancelado',
}

const TIPO_MOV: Record<TipoMovimiento, string> = {
  entrada: 'Entrada',
  salida: 'Salida',
  ajuste: 'Ajuste',
  devolucion: 'Devolución',
}

const suma = <T>(lista: readonly T[], f: (x: T) => number) => r2(lista.reduce((s, x) => s + f(x), 0))
const piezasPedido = (p: Pedido) => p.items.reduce((s, i) => s + i.cantidad, 0)

export function hojaPedidos(pedidos: readonly Pedido[], subtitulo?: string): Hoja {
  const vigentes = pedidos.filter((p) => !p.cancelado)
  return {
    nombre: 'Pedidos',
    titulo: 'Pedidos',
    subtitulo,
    columnas: [
      { titulo: 'Pedido', ancho: 9 },
      { titulo: 'Fecha', tipo: 'fecha' },
      { titulo: 'Alumno', ancho: 26 },
      { titulo: 'Papá o tutor', ancho: 24 },
      { titulo: 'Teléfono', ancho: 12 },
      { titulo: 'Escuela', ancho: 22 },
      { titulo: 'Grado', ancho: 8 },
      { titulo: 'Prendas', ancho: 40 },
      { titulo: 'Piezas', tipo: 'numero', ancho: 8 },
      { titulo: 'Total', tipo: 'dinero' },
      { titulo: 'Abonado', tipo: 'dinero' },
      { titulo: 'Saldo', tipo: 'dinero' },
      { titulo: 'Estado', ancho: 11 },
    ],
    filas: pedidos.map((p) => [
      p.id,
      p.fecha,
      p.alumno,
      p.tutor,
      p.tel,
      escuelaDe(p.escuela).nombre,
      p.grado,
      p.items.map((i) => `${i.cantidad} ${i.prenda} T${i.talla}`).join(', '),
      piezasPedido(p),
      totalPedido(p),
      abonadoPedido(p),
      saldoPedido(p),
      ESTADO_PEDIDO[estadoPago(p)],
    ]),
    // Los cancelados no suman
    totales: [
      'Total',
      null,
      `${vigentes.length} vigentes`,
      null,
      null,
      null,
      null,
      null,
      suma(vigentes, piezasPedido),
      suma(vigentes, totalPedido),
      suma(vigentes, abonadoPedido),
      suma(vigentes, saldoPedido),
    ],
  }
}

export function hojaRecibos(recibos: readonly ReciboHistorial[], subtitulo?: string): Hoja {
  const vigentes = recibos.filter((r) => !r.anulado)
  return {
    nombre: 'Recibos',
    titulo: 'Recibos de pago',
    subtitulo,
    columnas: [
      { titulo: 'Recibo', ancho: 9 },
      { titulo: 'Fecha', tipo: 'fechaHora' },
      { titulo: 'Alumno', ancho: 26 },
      { titulo: 'Papá o tutor', ancho: 24 },
      { titulo: 'Pedido', ancho: 9 },
      { titulo: 'Escuela', ancho: 22 },
      { titulo: 'Método', ancho: 13 },
      { titulo: 'Monto', tipo: 'dinero' },
      { titulo: 'Estado', ancho: 10 },
      { titulo: 'Motivo de anulación', ancho: 30 },
    ],
    filas: recibos.map(({ pedido: p, abono: a }) => [
      a.folio,
      a.fecha,
      p.alumno,
      p.tutor,
      p.id,
      escuelaDe(p.escuela).nombre,
      a.metodo,
      a.monto,
      a.anulado ? 'Anulado' : 'Vigente',
      a.anulado?.motivo,
    ]),
    totales: ['Cobrado', null, `${vigentes.length} recibos`, null, null, null, null, suma(vigentes, (r) => r.abono.monto), 'sin anulados'],
  }
}

export function hojaInventario(items: readonly ItemInventario[], subtitulo?: string): Hoja {
  const valorVenta = (it: ItemInventario) => r2(TALLAS.reduce((s, t) => s + it.stock[t] * precioDe(it, t), 0))
  const valorCosto = (it: ItemInventario) => (it.costo === undefined ? null : r2(piezasTotales(it) * it.costo))
  return {
    nombre: 'Inventario',
    titulo: 'Inventario por tallas',
    subtitulo,
    columnas: [
      { titulo: 'Prenda', ancho: 28 },
      { titulo: 'Escuela', ancho: 22 },
      ...TALLAS.map((t) => ({ titulo: `T${t}`, tipo: 'numero' as const, ancho: 6 })),
      { titulo: 'Piezas', tipo: 'numero', ancho: 8 },
      { titulo: 'Precio T4', tipo: 'dinero' },
      { titulo: 'Valor a precio de venta', tipo: 'dinero', ancho: 16 },
      { titulo: 'Último costo', tipo: 'dinero' },
      { titulo: 'Valor a costo', tipo: 'dinero', ancho: 14 },
      { titulo: 'Estado', ancho: 10 },
    ],
    filas: items.map((it) => [
      it.prenda,
      escuelaDe(it.escuela).nombre,
      ...TALLAS.map((t) => it.stock[t]),
      piezasTotales(it),
      it.precio,
      valorVenta(it),
      it.costo,
      valorCosto(it),
      it.activo === false ? 'De baja' : 'A la venta',
    ]),
    totales: [
      'Total',
      `${items.length} prendas`,
      ...TALLAS.map((t) => items.reduce((s, it) => s + it.stock[t], 0)),
      items.reduce((s, it) => s + piezasTotales(it), 0),
      null,
      suma(items, valorVenta),
      null,
      suma(items, (it) => valorCosto(it) ?? 0),
    ],
  }
}

export function hojaKardex(movs: readonly MovimientoConPrenda[], subtitulo?: string): Hoja {
  return {
    nombre: 'Movimientos',
    titulo: 'Movimientos de inventario',
    subtitulo,
    columnas: [
      { titulo: 'Fecha', tipo: 'fechaHora' },
      { titulo: 'Prenda', ancho: 28 },
      { titulo: 'Talla', ancho: 6 },
      { titulo: 'Tipo', ancho: 11 },
      { titulo: 'Piezas', tipo: 'numero', ancho: 8 },
      { titulo: 'Quedan', tipo: 'numero', ancho: 8 },
      { titulo: 'Motivo', ancho: 36 },
      { titulo: 'Referencia', ancho: 12 },
    ],
    filas: movs.map((m) => [m.fecha, m.prenda, `T${m.talla}`, TIPO_MOV[m.tipo], m.cantidad, m.existencia, m.motivo, m.referencia]),
    totales: ['Cambio neto', `${movs.length} movimientos`, null, null, movs.reduce((s, m) => s + m.cantidad, 0)],
  }
}

/** Cuentas por pagar y, en otra hoja, sus pagos */
export function hojasCuentas(cuentas: readonly CuentaPorPagar[], subtitulo?: string, hoy = new Date()): Hoja[] {
  const pagos = cuentas.flatMap((c) => (c.pagos ?? []).map((p) => ({ c, p }))).sort((a, b) => b.p.fecha.localeCompare(a.p.fecha))
  const vigentes = pagos.filter((x) => !x.p.anulado)
  return [
    {
      nombre: 'Cuentas por pagar',
      titulo: 'Cuentas por pagar',
      subtitulo,
      columnas: [
        { titulo: 'Cuenta', ancho: 9 },
        { titulo: 'Proveedor', ancho: 28 },
        { titulo: 'Tipo', ancho: 10 },
        { titulo: 'Concepto', ancho: 34 },
        { titulo: 'Factura', ancho: 11 },
        { titulo: 'Compra', tipo: 'fecha' },
        { titulo: 'Vence', tipo: 'fecha' },
        { titulo: 'Monto', tipo: 'dinero' },
        { titulo: 'Pagado', tipo: 'dinero' },
        { titulo: 'Saldo', tipo: 'dinero' },
        { titulo: 'Estado', ancho: 22 },
      ],
      filas: cuentas.map((c) => [
        c.id,
        c.proveedor,
        c.tipo,
        c.concepto,
        c.factura,
        c.compra,
        c.vence,
        c.monto,
        abonadoCuenta(c),
        saldoCuenta(c),
        estadoCuenta(c, hoy).etiqueta,
      ]),
      totales: [
        'Total',
        `${cuentas.length} cuentas`,
        null,
        null,
        null,
        null,
        null,
        suma(cuentas, (c) => c.monto),
        suma(cuentas, abonadoCuenta),
        suma(cuentas, saldoCuenta),
      ],
    },
    {
      nombre: 'Pagos',
      titulo: 'Pagos a proveedores',
      subtitulo,
      columnas: [
        { titulo: 'Fecha', tipo: 'fecha' },
        { titulo: 'Cuenta', ancho: 9 },
        { titulo: 'Proveedor', ancho: 28 },
        { titulo: 'Método', ancho: 13 },
        { titulo: 'Referencia', ancho: 22 },
        { titulo: 'De la caja', ancho: 10 },
        { titulo: 'Monto', tipo: 'dinero' },
        { titulo: 'Estado', ancho: 10 },
        { titulo: 'Motivo de anulación', ancho: 30 },
      ],
      filas: pagos.map(({ c, p }) => [
        p.fecha,
        c.id,
        c.proveedor,
        p.metodo,
        p.referencia,
        p.deCaja ? 'Sí' : '',
        p.monto,
        p.anulado ? 'Anulado' : 'Vigente',
        p.anulado?.motivo,
      ]),
      totales: ['Pagado', `${vigentes.length} pagos`, null, null, null, null, suma(vigentes, (x) => x.p.monto), 'sin anulados'],
    },
  ]
}

/** "Colegio Benito Juárez" o "Todas las escuelas" (para el subtítulo de los reportes) */
export const nombreAlcance = (escuela: string) =>
  ESCUELAS.some((e) => e.id === escuela) ? escuelaDe(escuela).nombre : 'Todas las escuelas'

/** Une las partes no vacías del subtítulo con " · " */
export const subtitulo = (...partes: (string | false | null | undefined)[]) => partes.filter(Boolean).join(' · ')

/** Lista para resurtir: lo que se manda al proveedor o al taller */
export function hojaResurtir(renglones: readonly RenglonResurtir[], subtitulo?: string): Hoja {
  return {
    nombre: 'Por resurtir',
    titulo: 'Lista para resurtir',
    subtitulo,
    columnas: [
      { titulo: 'Prenda', ancho: 28 },
      { titulo: 'Escuela', ancho: 22 },
      { titulo: 'Talla', ancho: 6 },
      { titulo: 'En tienda', tipo: 'numero', ancho: 9 },
      { titulo: 'Apartadas', tipo: 'numero', ancho: 10 },
      { titulo: 'Libres', tipo: 'numero', ancho: 8 },
      { titulo: 'Mínimo', tipo: 'numero', ancho: 8 },
      { titulo: 'Sugerido comprar', tipo: 'numero', ancho: 16 },
      { titulo: 'Último costo', tipo: 'dinero' },
      { titulo: 'Costo estimado', tipo: 'dinero', ancho: 14 },
    ],
    filas: renglones.map((r) => [
      r.item.prenda,
      escuelaDe(r.item.escuela).nombre,
      `T${r.talla}`,
      r.existencia,
      r.apartadas,
      r.disponible,
      r.minimo,
      r.sugerido,
      r.item.costo,
      r.item.costo === undefined ? null : r2(r.sugerido * r.item.costo),
    ]),
    totales: [
      'Total',
      `${renglones.length} tallas`,
      null,
      null,
      null,
      null,
      null,
      renglones.reduce((s, r) => s + r.sugerido, 0),
      null,
      suma(renglones, (r) => (r.item.costo === undefined ? 0 : r.sugerido * r.item.costo)),
    ],
  }
}

/** Bitácora de cambios (lo que está cargado en pantalla) */
export function hojaBitacora(entradas: readonly EntradaBitacora[], subtitulo?: string): Hoja {
  return {
    nombre: 'Bitácora',
    titulo: 'Bitácora de cambios',
    subtitulo,
    columnas: [
      { titulo: 'Fecha', tipo: 'fechaHora' },
      { titulo: 'Usuario', ancho: 22 },
      { titulo: 'Área', ancho: 16 },
      { titulo: 'Qué pasó', ancho: 70 },
      { titulo: 'Referencia', ancho: 16 },
      { titulo: 'Cambios', ancho: 50 },
    ],
    filas: entradas.map((e) => [
      e.fecha,
      e.usuario,
      NOMBRE_CATEGORIA[e.categoria] ?? e.categoria,
      e.resumen,
      e.referencia,
      e.cambios.map(textoCambio).join(' · '),
    ]),
  }
}
