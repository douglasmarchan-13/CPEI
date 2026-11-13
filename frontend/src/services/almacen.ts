/**
 * Capa de datos.
 *
 * Hoy los datos se guardan en el navegador (localStorage), así que cada
 * dispositivo tiene su propia copia. Cuando exista el backend, se crea otra
 * implementación de `Almacen` que hable con la API (por ejemplo usando
 * import.meta.env.VITE_API_URL) y se cambia en `almacenActual`. Las pantallas
 * no necesitan cambiar.
 */
import type { Datos } from '../domain/tipos'

export interface Almacen {
  cargar(): Datos | null
  guardar(datos: Datos): void
  borrar(): void
}

const CLAVE = 'cpei:datos:v1'

export const almacenLocal: Almacen = {
  cargar() {
    try {
      const crudo = localStorage.getItem(CLAVE)
      if (!crudo) return null
      const datos = JSON.parse(crudo) as Datos
      if (datos.version !== 1) return null
      // Datos guardados antes de que existiera el kárdex de inventario
      datos.movimientos ??= []
      datos.compras ??= []
      return datos
    } catch {
      return null
    }
  },
  guardar(datos) {
    try {
      localStorage.setItem(CLAVE, JSON.stringify(datos))
    } catch {
      // Sin espacio o modo privado: la app sigue funcionando en memoria
    }
  },
  borrar() {
    localStorage.removeItem(CLAVE)
  },
}

export const almacenActual: Almacen = almacenLocal
