import type { Escuela, EscuelaId, ItemInventario, MetodoPago, Talla, TipoCompra } from './tipos'

/**
 * Catálogo de la empresa. Los valores de abajo son los de la empresa de prueba
 * (los usan las pruebas y los datos de ejemplo); al iniciar sesión se reemplazan
 * con los de la empresa del usuario mediante aplicarCatalogo().
 */
export const TIENDA = {
  nombre: 'Uniformes escolares',
  direccion: 'Av. Hidalgo 214, Col. Centro',
  telefono: '442 215 3080',
  rfc: 'MAVD850312AB4',
  /** WhatsApp (10 dígitos) al que se manda el corte de caja; vacío = elegir contacto */
  whatsappGerente: '',
}

type DatosTienda = Pick<typeof TIENDA, 'nombre' | 'direccion' | 'telefono' | 'rfc'>

/** "RFC: MAVD850312AB4" para el ticket (vacío si no hay). Acepta el RFC guardado con o sin "RFC:". */
export const rfcTienda = (rfc = TIENDA.rfc) => {
  const r = rfc.replace(/^\s*RFC\s*:?\s*/i, '').trim()
  return r ? `RFC: ${r}` : ''
}

/** "Tel. 442 215 3080 · RFC: …" con lo que haya */
export const contactoTienda = (t: DatosTienda = TIENDA) =>
  [t.telefono.trim() && `Tel. ${t.telefono.trim()}`, rfcTienda(t.rfc)].filter(Boolean).join(' · ')

/** Última línea del mensaje de WhatsApp: "📍 Dirección · Tel. …" (vacía si no hay datos) */
export const pieWhatsApp = (t: DatosTienda = TIENDA) => {
  const partes = [t.direccion.trim(), t.telefono.trim() && `Tel. ${t.telefono.trim()}`].filter(Boolean)
  return partes.length ? `📍 ${partes.join(' · ')}` : ''
}

export const TALLAS: readonly Talla[] = [4, 6, 8, 10, 12, 14]

/** Escuelas activas (las que se ofrecen al capturar) */
export const ESCUELAS: Escuela[] = [
  { id: 'bj', nombre: 'Colegio Benito Juárez', corto: 'Benito Juárez', chip: 'bg-sky-100 text-sky-800', punto: 'bg-sky-500' },
  { id: 'mh', nombre: 'Instituto Miguel Hidalgo', corto: 'Inst. Hidalgo', chip: 'bg-violet-100 text-violet-800', punto: 'bg-violet-500' },
  { id: 'sj', nombre: 'Primaria Sor Juana Inés de la Cruz', corto: 'Sor Juana', chip: 'bg-pink-100 text-pink-800', punto: 'bg-pink-500' },
  { id: 'cv', nombre: 'Colegio Cervantes', corto: 'Cervantes', chip: 'bg-indigo-100 text-indigo-800', punto: 'bg-indigo-500' },
]

/** Todas las escuelas, también las desactivadas (para mostrar pedidos viejos) */
const TODAS_LAS_ESCUELAS: Escuela[] = [...ESCUELAS]

export function escuelaDe(id: EscuelaId): Escuela {
  const e = TODAS_LAS_ESCUELAS.find((x) => x.id === id)
  // Una escuela que ya no existe no debe tirar la pantalla
  return e ?? { id, nombre: id, corto: id, chip: 'bg-slate-100 text-slate-800', punto: 'bg-slate-500' }
}

export const PRENDAS = {
  polo: 'Playera polo blanca con escudo',
  sueter: 'Suéter tejido azul marino',
  falda: 'Falda escolar tableada',
  pantalonAzul: 'Pantalón de vestir azul marino',
  pantalonGris: 'Pantalón de vestir gris',
  pants: 'Pants deportivo',
} as const

export const PARENTESCOS = ['Mamá', 'Papá', 'Abuela', 'Abuelo', 'Tutor(a)'] as const

export const GRADOS = [
  '1° kínder',
  '2° kínder',
  '3° kínder',
  '1° primaria',
  '2° primaria',
  '3° primaria',
  '4° primaria',
  '5° primaria',
  '6° primaria',
  '1° secundaria',
  '2° secundaria',
  '3° secundaria',
] as const

export const METODOS_PAGO: readonly MetodoPago[] = ['Efectivo', 'Transferencia', 'Tarjeta']

export const TIPOS_COMPRA: readonly TipoCompra[] = ['Telas', 'Maquila', 'Bordado', 'Tejido', 'Avíos']

/** Cuánto sube el precio por cada talla (más tela) */
const AUMENTO_POR_TALLA: Record<string, number> = {
  [PRENDAS.polo]: 10,
  [PRENDAS.sueter]: 20,
  [PRENDAS.falda]: 15,
  [PRENDAS.pantalonAzul]: 15,
  [PRENDAS.pantalonGris]: 15,
  [PRENDAS.pants]: 15,
}

/** Precio de una prenda en una talla: precio base + aumento por cada talla arriba de la 4 */
export function precioDe(item: Pick<ItemInventario, 'precio' | 'prenda'>, talla: Talla): number {
  const paso = AUMENTO_POR_TALLA[item.prenda] ?? 10
  return item.precio + paso * Math.max(0, TALLAS.indexOf(talla))
}

/** Mínimo por omisión para el aviso "por resurtir" (cada tienda lo cambia en Mi tienda) */
export const POCAS_PIEZAS = 3

/** Aviso de poco inventario: con cuántas piezas libres (existencia menos lo apartado) se avisa */
export const AVISO_INVENTARIO = { minimo: POCAS_PIEZAS }

/** Mínimo de un artículo: el suyo o, si no tiene, el de la tienda */
export const minimoDe = (it: Pick<ItemInventario, 'minimo'>) => it.minimo ?? AVISO_INVENTARIO.minimo

/* ---------- Catálogo de la empresa (viene de GET /api/datos) ---------- */

export interface CatalogoEmpresa {
  tienda: { nombre: string; direccion: string; telefono: string; rfc: string; minimoExistencias?: number; whatsappGerente?: string }
  escuelas: (Escuela & { activa?: boolean; pedidosConSaldo?: number; porResurtir?: number })[]
  prendas: { id: string; nombre: string; aumentoPorTalla: number; activa?: boolean }[]
  /** Catálogo de proveedores con contacto y datos de pago */
  proveedores?: import('./tipos').Proveedor[]
}

/** Pedidos con saldo de cada escuela (se muestran en el selector de escuela) */
export const PEDIDOS_CON_SALDO: Record<EscuelaId, number> = {}

/** Tallas por resurtir de cada escuela (también se muestran en el selector) */
export const POR_RESURTIR: Record<EscuelaId, number> = {}

/** Prendas activas de la empresa (para dar de alta artículos) */
export const PRENDAS_EMPRESA: CatalogoEmpresa['prendas'] = []

/** Catálogo completo, también lo dado de baja (para la pantalla Catálogo) */
export const ESCUELAS_CATALOGO: CatalogoEmpresa['escuelas'] = ESCUELAS.map((e) => ({ ...e }))
export const PRENDAS_CATALOGO: CatalogoEmpresa['prendas'] = []

/** Nombres de las prendas dadas de baja */
const PRENDAS_DE_BAJA = new Set<string>()

/** El artículo se ofrece al capturar: no está dado de baja ni su prenda tampoco */
export const seOfrece = (it: Pick<ItemInventario, 'activo' | 'prenda'>) => it.activo !== false && !PRENDAS_DE_BAJA.has(it.prenda)

/** Proveedores de la empresa (activos e inactivos) */
export const PROVEEDORES_EMPRESA: NonNullable<CatalogoEmpresa['proveedores']> = []

/** Cambia el catálogo fijo por el de la empresa con sesión iniciada */
export function aplicarCatalogo(c: CatalogoEmpresa) {
  Object.assign(TIENDA, {
    nombre: c.tienda.nombre,
    direccion: c.tienda.direccion,
    telefono: c.tienda.telefono,
    rfc: c.tienda.rfc,
    whatsappGerente: c.tienda.whatsappGerente ?? '',
  })
  const soloEscuela = ({ id, nombre, corto, chip, punto }: Escuela) => ({ id, nombre, corto, chip, punto })
  TODAS_LAS_ESCUELAS.splice(0, TODAS_LAS_ESCUELAS.length, ...c.escuelas.map(soloEscuela))
  ESCUELAS.splice(0, ESCUELAS.length, ...c.escuelas.filter((e) => e.activa !== false).map(soloEscuela))
  for (const k of Object.keys(PEDIDOS_CON_SALDO)) delete PEDIDOS_CON_SALDO[k]
  for (const e of c.escuelas) PEDIDOS_CON_SALDO[e.id] = e.pedidosConSaldo ?? 0
  for (const k of Object.keys(POR_RESURTIR)) delete POR_RESURTIR[k]
  for (const e of c.escuelas) POR_RESURTIR[e.id] = e.porResurtir ?? 0
  AVISO_INVENTARIO.minimo = c.tienda.minimoExistencias ?? POCAS_PIEZAS
  for (const k of Object.keys(AUMENTO_POR_TALLA)) delete AUMENTO_POR_TALLA[k]
  for (const p of c.prendas) AUMENTO_POR_TALLA[p.nombre] = p.aumentoPorTalla
  PRENDAS_EMPRESA.splice(0, PRENDAS_EMPRESA.length, ...c.prendas.filter((p) => p.activa !== false))
  ESCUELAS_CATALOGO.splice(0, ESCUELAS_CATALOGO.length, ...c.escuelas)
  PRENDAS_CATALOGO.splice(0, PRENDAS_CATALOGO.length, ...c.prendas)
  PRENDAS_DE_BAJA.clear()
  for (const p of c.prendas) if (p.activa === false) PRENDAS_DE_BAJA.add(p.nombre)
  PROVEEDORES_EMPRESA.splice(0, PROVEEDORES_EMPRESA.length, ...(c.proveedores ?? []))
}
