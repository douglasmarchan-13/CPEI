import type { Escuela, Prenda } from '../../database/entities'

/** Igual que Escuela del frontend (id = clave corta) */
export const mapEscuela = (e: Escuela) => ({
  id: e.clave,
  nombre: e.nombre,
  corto: e.corto,
  chip: e.chip,
  punto: e.punto,
  orden: e.orden,
  activa: e.activa,
})

export const mapPrenda = (p: Prenda) => ({
  id: p.clave,
  nombre: p.nombre,
  aumentoPorTalla: p.aumentoPorTalla,
  activa: p.activa,
})
