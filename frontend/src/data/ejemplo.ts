/**
 * Datos de ejemplo para la demostración.
 * Las fechas se calculan a partir de hoy para que siempre haya cuentas
 * vencidas, por vencer y abonos recientes.
 */
import { PRENDAS as P, TALLAS, precioDe } from '../domain/catalogo'
import { registrarCompra, type NuevaCompra } from '../domain/operaciones'
import type { Abono, CuentaPorPagar, Datos, Entrega, EscuelaId, ItemInventario, MovimientoInventario, Pedido, Talla } from '../domain/tipos'
import { inicioDelDia, r2 } from '../utils/formato'

/** [prenda, talla, cantidad, entregadas?, enTaller?] */
type Linea = [string, Talla, number, number?, number?]

interface PedidoSemilla {
  id: string
  alumno: string
  tutor: string
  parentesco: string
  tel: string
  escuela: EscuelaId
  grado: string
  dia: number
  items: Linea[]
  abonos: Abono[]
  /** Si es true, el último abono se ajusta para que quede en $0 y todo se entrega */
  liquidado?: boolean
}

const existencias = (t4: number, t6: number, t8: number, t10: number, t12: number, t14: number): Record<Talla, number> => ({
  4: t4,
  6: t6,
  8: t8,
  10: t10,
  12: t12,
  14: t14,
})

export function crearDatosDeEjemplo(hoy: Date = new Date()): Datos {
  const base = inicioDelDia(hoy)
  const d = (dias: number, h = 10, m = 0) => {
    const x = new Date(base)
    x.setDate(x.getDate() + dias)
    x.setHours(h, m, 0, 0)
    return x.toISOString()
  }

  const inventario: ItemInventario[] = [
    { id: 'I01', escuela: 'bj', prenda: P.polo, precio: 240, stock: existencias(6, 12, 3, 9, 2, 5) },
    { id: 'I02', escuela: 'bj', prenda: P.sueter, precio: 420, stock: existencias(4, 7, 5, 1, 6, 3) },
    { id: 'I03', escuela: 'bj', prenda: P.falda, precio: 360, stock: existencias(5, 2, 8, 6, 4, 0) },
    { id: 'I04', escuela: 'bj', prenda: P.pantalonAzul, precio: 340, stock: existencias(4, 6, 7, 5, 3, 4) },
    { id: 'I05', escuela: 'mh', prenda: P.polo, precio: 230, stock: existencias(8, 10, 11, 2, 7, 4) },
    { id: 'I06', escuela: 'mh', prenda: P.sueter, precio: 450, stock: existencias(3, 5, 6, 4, 5, 0) },
    { id: 'I07', escuela: 'mh', prenda: P.pantalonGris, precio: 330, stock: existencias(5, 6, 4, 0, 6, 7) },
    { id: 'I08', escuela: 'sj', prenda: P.polo, precio: 210, stock: existencias(9, 3, 10, 6, 8, 5) },
    { id: 'I09', escuela: 'sj', prenda: P.falda, precio: 320, stock: existencias(4, 5, 6, 2, 5, 4) },
    { id: 'I10', escuela: 'sj', prenda: P.pants, precio: 390, stock: existencias(6, 4, 5, 7, 3, 6) },
    { id: 'I11', escuela: 'cv', prenda: P.polo, precio: 220, stock: existencias(2, 9, 7, 8, 6, 5) },
    { id: 'I12', escuela: 'cv', prenda: P.sueter, precio: 410, stock: existencias(5, 4, 6, 5, 2, 4) },
    { id: 'I13', escuela: 'cv', prenda: P.falda, precio: 330, stock: existencias(1, 6, 5, 4, 7, 3) },
    { id: 'I14', escuela: 'cv', prenda: P.pantalonAzul, precio: 330, stock: existencias(6, 5, 3, 6, 4, 5) },
  ]

  const ab = (folio: string, fecha: string, monto: number, metodo: Abono['metodo'] = 'Efectivo'): Abono => ({ folio, fecha, monto, metodo })

  const semillas: PedidoSemilla[] = [
    {
      id: 'P-1041',
      alumno: 'Sofía Hernández López',
      tutor: 'Mariana López',
      parentesco: 'Mamá',
      tel: '4421837265',
      escuela: 'bj',
      grado: '3° primaria',
      dia: -16,
      items: [
        [P.polo, 8, 2, 2],
        [P.sueter, 8, 1],
        [P.falda, 8, 1],
      ],
      abonos: [ab('R-1202', d(-16, 11, 20), 500)],
    },
    {
      id: 'P-1042',
      alumno: 'Diego Ramírez Torres',
      tutor: 'Jorge Ramírez',
      parentesco: 'Papá',
      tel: '4422904418',
      escuela: 'mh',
      grado: '5° primaria',
      dia: -14,
      items: [
        [P.polo, 10, 3, 2],
        [P.pantalonGris, 10, 2, 0, 2],
      ],
      abonos: [ab('R-1203', d(-14, 17, 5), 400), ab('R-1207', d(-5, 12, 40), 300, 'Transferencia')],
    },
    {
      id: 'P-1043',
      alumno: 'Valentina Cruz Morales',
      tutor: 'Gabriela Morales',
      parentesco: 'Mamá',
      tel: '4421156093',
      escuela: 'sj',
      grado: '1° primaria',
      dia: -20,
      liquidado: true,
      items: [
        [P.polo, 6, 2],
        [P.falda, 6, 1],
        [P.pants, 6, 1],
      ],
      abonos: [ab('R-1201', d(-20, 9, 45), 600), ab('R-1205', d(-8, 13, 15), 0, 'Tarjeta')],
    },
    {
      id: 'P-1044',
      alumno: 'Emiliano García Ruiz',
      tutor: 'Rosa Ruiz',
      parentesco: 'Mamá',
      tel: '4423378120',
      escuela: 'bj',
      grado: '6° primaria',
      dia: -3,
      items: [
        [P.sueter, 12, 1, 1],
        [P.pantalonAzul, 12, 2],
      ],
      abonos: [ab('R-1209', d(-3, 10, 10), 200)],
    },
    {
      id: 'P-1045',
      alumno: 'Regina Flores Mendoza',
      tutor: 'Alejandro Flores',
      parentesco: 'Papá',
      tel: '4424410287',
      escuela: 'cv',
      grado: '3° kínder',
      dia: -10,
      items: [
        [P.polo, 4, 2],
        [P.falda, 4, 1],
        [P.sueter, 4, 1],
      ],
      abonos: [ab('R-1204', d(-10, 16, 30), 300), ab('R-1210', d(-2, 18, 0), 300, 'Transferencia')],
    },
    {
      id: 'P-1046',
      alumno: 'Santiago Martínez Vega',
      tutor: 'Patricia Vega',
      parentesco: 'Mamá',
      tel: '4425527713',
      escuela: 'mh',
      grado: '1° secundaria',
      dia: -1,
      items: [
        [P.sueter, 14, 1, 0, 1],
        [P.polo, 14, 2],
      ],
      abonos: [],
    },
    {
      id: 'P-1047',
      alumno: 'Ximena Sánchez Ortiz',
      tutor: 'Luis Sánchez',
      parentesco: 'Papá',
      tel: '4421093356',
      escuela: 'sj',
      grado: '4° primaria',
      dia: -6,
      items: [
        [P.polo, 10, 3, 3],
        [P.falda, 10, 2],
      ],
      abonos: [ab('R-1206', d(-6, 11, 0), 700)],
    },
    {
      id: 'P-1048',
      alumno: 'Mateo Jiménez Castro',
      tutor: 'Laura Castro',
      parentesco: 'Mamá',
      tel: '4426628841',
      escuela: 'cv',
      grado: '2° primaria',
      dia: -4,
      liquidado: true,
      items: [
        [P.polo, 8, 2],
        [P.pantalonAzul, 8, 1],
      ],
      abonos: [ab('R-1208', d(-4, 9, 30), 0, 'Tarjeta')],
    },
    {
      id: 'P-1049',
      alumno: 'Camila Reyes Domínguez',
      tutor: 'Verónica Domínguez',
      parentesco: 'Abuela',
      tel: '4427731905',
      escuela: 'bj',
      grado: '2° primaria',
      dia: -1,
      items: [
        [P.polo, 6, 2],
        [P.falda, 6, 1],
      ],
      abonos: [ab('R-1211', d(-1, 12, 25), 250)],
    },
  ]

  const pedidos: Pedido[] = semillas.map((s) => {
    const items = s.items.map(([prenda, talla, cantidad, entregadas = 0, enTaller = 0]) => {
      const inv = inventario.find((x) => x.escuela === s.escuela && x.prenda === prenda)
      if (!inv) throw new Error(`Falta ${prenda} en el inventario de ${s.escuela}`)
      return {
        prenda,
        talla,
        cantidad,
        precioUnitario: precioDe(inv, talla),
        entregadas: s.liquidado ? cantidad : entregadas,
        enTaller: s.liquidado ? 0 : enTaller,
      }
    })
    const abonos = s.abonos.map((a) => ({ ...a }))
    if (s.liquidado) {
      const total = items.reduce((t, i) => t + i.cantidad * i.precioUnitario, 0)
      const previos = abonos.slice(0, -1).reduce((t, a) => t + a.monto, 0)
      abonos[abonos.length - 1].monto = r2(total - previos)
    }

    // Historial de lo que ya se llevó
    const entregas: Entrega[] = []
    const entregados = items
      .map((i, indice) => ({ indice, prenda: i.prenda, talla: i.talla, cantidad: i.entregadas, descontadas: i.entregadas }))
      .filter((x) => x.cantidad > 0)
    if (entregados.length && abonos.length) {
      const fecha = s.liquidado ? abonos[abonos.length - 1].fecha : abonos[0].fecha
      entregas.push({ id: `E-${s.id}`, fecha, nota: s.liquidado ? 'Al liquidar' : 'Entrega parcial', items: entregados })
    }

    return {
      id: s.id,
      alumno: s.alumno,
      tutor: s.tutor,
      parentesco: s.parentesco,
      tel: s.tel,
      escuela: s.escuela,
      grado: s.grado,
      fecha: d(s.dia),
      items,
      abonos,
      entregas,
    }
  })

  const proveedores: CuentaPorPagar[] = [
    {
      id: 'C1',
      proveedor: 'Tejidos Finos de Moroleón',
      tipo: 'Tejido',
      concepto: '120 suéteres tejidos azul marino (tallas 4–14)',
      factura: 'A-3381',
      monto: 28800,
      compra: d(-33),
      vence: d(-3),
      pagado: false,
      notas: 'Incluye flete a tienda. Pidieron confirmar el pago por WhatsApp.',
    },
    {
      id: 'C2',
      proveedor: 'Textiles La Estrella',
      tipo: 'Telas',
      concepto: '85 m gabardina azul marino y gris para pantalón',
      factura: 'F-10294',
      monto: 10200,
      compra: d(-13),
      vence: d(2),
      pagado: false,
    },
    {
      id: 'C3',
      proveedor: 'Maquiladora Hermanos Ramírez',
      tipo: 'Maquila',
      concepto: 'Maquila de 150 faldas tableadas',
      factura: 'MHR-552',
      monto: 13500,
      compra: d(-23),
      vence: d(7),
      pagado: false,
      notas: 'Faltan 30 faldas por entregar (tallas 12 y 14).',
    },
    {
      id: 'C4',
      proveedor: 'Bordados El Escudo',
      tipo: 'Bordado',
      concepto: 'Bordado de escudo en 300 playeras (4 escuelas)',
      factura: 'B-0871',
      monto: 5400,
      compra: d(-3),
      vence: d(12),
      pagado: false,
    },
    {
      id: 'C5',
      proveedor: 'Distribuidora Textil del Centro',
      tipo: 'Telas',
      concepto: '200 m tela piqué blanca para playera polo',
      factura: 'DTC-7740',
      monto: 14600,
      compra: d(-10),
      vence: d(20),
      pagado: false,
    },
    {
      id: 'C6',
      proveedor: 'Avíos y Botones del Bajío',
      tipo: 'Avíos',
      concepto: 'Botones, cierres, etiquetas de talla y bolsas',
      factura: 'AB-2210',
      monto: 1850,
      compra: d(-3),
      vence: d(27),
      pagado: false,
    },
    {
      id: 'C7',
      proveedor: 'Confecciones Lupita',
      tipo: 'Maquila',
      concepto: 'Maquila de 200 playeras polo',
      factura: 'CL-0412',
      monto: 8000,
      compra: d(-24),
      vence: d(-9),
      pagado: true,
      fechaPago: d(-10, 13),
    },
    {
      id: 'C8',
      proveedor: 'Textiles La Estrella',
      tipo: 'Telas',
      concepto: '60 m tela de cuadros para falda',
      factura: 'F-10188',
      monto: 7800,
      compra: d(-30),
      vence: d(-15),
      pagado: true,
      fechaPago: d(-16),
    },
  ]

  // Compras de mercancía de ejemplo (dentro del mes en curso para que cuenten en el resumen).
  // Las existencias de arriba ya incluyen estas piezas: se descuentan del inventario
  // inicial y registrarCompra las vuelve a sumar, dejando kárdex y cuentas coherentes.
  const inicioMes = new Date(base.getFullYear(), base.getMonth(), 1, 10)
  const enElMes = (dias: number, h = 10) => {
    const f = new Date(d(dias, h))
    return (f < inicioMes ? inicioMes : f).toISOString()
  }
  const comprasSemilla: NuevaCompra[] = [
    {
      proveedor: 'Uniformes Escolares del Bajío',
      factura: 'UEB-1187',
      fecha: enElMes(-6, 12),
      pago: 'credito',
      vence: d(15),
      lineas: [
        { itemId: 'I02', talla: 6, cantidad: 5, costoUnitario: 260 },
        { itemId: 'I02', talla: 8, cantidad: 4, costoUnitario: 260 },
        { itemId: 'I03', talla: 8, cantidad: 6, costoUnitario: 210 },
      ],
      notas: 'Reposición para Benito Juárez antes del regreso a clases.',
    },
    {
      proveedor: 'Confecciones Lupita',
      factura: 'CL-0438',
      fecha: enElMes(-2, 11),
      pago: 'contado',
      lineas: [
        { itemId: 'I05', talla: 6, cantidad: 8, costoUnitario: 135 },
        { itemId: 'I05', talla: 8, cantidad: 8, costoUnitario: 135 },
        { itemId: 'I08', talla: 8, cantidad: 6, costoUnitario: 120 },
      ],
    },
  ]
  for (const c of comprasSemilla) {
    for (const l of c.lineas) inventario.find((x) => x.id === l.itemId)!.stock[l.talla] -= l.cantidad
  }

  // Existencia de arranque registrada en el kárdex
  const movimientos: MovimientoInventario[] = inventario.flatMap((it) =>
    TALLAS.filter((t) => it.stock[t] > 0).map((t) => ({
      id: `M-${it.id}-${t}`,
      fecha: d(-45, 9),
      itemId: it.id,
      talla: t,
      tipo: 'entrada' as const,
      cantidad: it.stock[t],
      existencia: it.stock[t],
      motivo: 'Inventario inicial',
    })),
  )

  const datos: Datos = { version: 1, nextFolio: 1212, pedidos, proveedores, inventario, movimientos, compras: [] }
  for (const c of comprasSemilla) registrarCompra(datos, c, new Date(c.fecha))
  return datos
}
