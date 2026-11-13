import type { Escuela, EscuelaId, ItemInventario, MetodoPago, Talla, TipoCompra } from './tipos'

export const TIENDA = {
  nombre: 'Uniformes escolares',
  direccion: 'Av. Hidalgo 214, Col. Centro',
  telefono: '442 215 3080',
  rfc: 'RFC: MAVD850312AB4',
} as const

export const TALLAS: readonly Talla[] = [4, 6, 8, 10, 12, 14]

export const ESCUELAS: readonly Escuela[] = [
  { id: 'bj', nombre: 'Colegio Benito Juárez', corto: 'Benito Juárez', chip: 'bg-sky-100 text-sky-800', punto: 'bg-sky-500' },
  { id: 'mh', nombre: 'Instituto Miguel Hidalgo', corto: 'Inst. Hidalgo', chip: 'bg-violet-100 text-violet-800', punto: 'bg-violet-500' },
  { id: 'sj', nombre: 'Primaria Sor Juana Inés de la Cruz', corto: 'Sor Juana', chip: 'bg-pink-100 text-pink-800', punto: 'bg-pink-500' },
  { id: 'cv', nombre: 'Colegio Cervantes', corto: 'Cervantes', chip: 'bg-indigo-100 text-indigo-800', punto: 'bg-indigo-500' },
]

export function escuelaDe(id: EscuelaId): Escuela {
  const e = ESCUELAS.find((x) => x.id === id)
  if (!e) throw new Error(`Escuela desconocida: ${id}`)
  return e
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

/** Umbral para la etiqueta "Pocas piezas" */
export const POCAS_PIEZAS = 3
