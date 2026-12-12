import { createContext, useContext, type Context } from 'react'
import type { Datos, EscuelaId } from '../domain/tipos'

/* ---------- Datos del negocio ---------- */

export interface DatosCtx {
  /** Foto de los datos de la empresa (GET /api/datos) */
  datos: Datos
  /**
   * Ejecuta una operación contra la API y, si sale bien, vuelve a cargar los datos
   * para que todas las pantallas vean el cambio. Devuelve la respuesta de la API.
   * Si la API responde con error, lanza ApiError (con el mensaje para el usuario).
   */
  ejecutar<R>(operacion: () => Promise<R>): Promise<R>
  recargar(): Promise<void>
}
export const DatosContext = createContext<DatosCtx | null>(null)

/* ---------- Escuela activa ---------- */

/**
 * Todo lo de la operación (pedidos, recibos, inventario, compras) se trabaja
 * en una escuela a la vez. Se elige al entrar y se cambia desde el encabezado.
 */
export interface EscuelaCtx {
  /** Clave de la escuela activa; '' solo si la empresa todavía no tiene escuelas */
  escuela: EscuelaId
  /** Últimas escuelas usadas en este dispositivo (la primera es la activa) */
  recientes: EscuelaId[]
  elegir(id: EscuelaId): void
}
export const EscuelaContext = createContext<EscuelaCtx | null>(null)

/* ---------- Estado de la interfaz compartido entre pestañas ---------- */

export interface ReciboSeleccionado {
  pedidoId: string
  folio: string
}
export interface UiCtx {
  recibo: ReciboSeleccionado | null
  setRecibo(r: ReciboSeleccionado | null): void
}
export const UiContext = createContext<UiCtx | null>(null)

/* ---------- Avisos (toast) ---------- */

export type TipoAviso = 'ok' | 'alerta'
export interface AccionAviso {
  etiqueta: string
  hacer(): void
}
export interface AvisoCtx {
  avisar(mensaje: string, tipo?: TipoAviso, accion?: AccionAviso): void
}
export const AvisoContext = createContext<AvisoCtx | null>(null)

/* ---------- Hooks ---------- */

function useContextoSeguro<T>(ctx: Context<T | null>, nombre: string): T {
  const valor = useContext(ctx)
  if (!valor) throw new Error(`${nombre} debe usarse dentro de su Provider`)
  return valor
}

export const useDatos = () => useContextoSeguro(DatosContext, 'useDatos')
export const useEscuela = () => useContextoSeguro(EscuelaContext, 'useEscuela')
export const useUi = () => useContextoSeguro(UiContext, 'useUi')
export const useAviso = () => useContextoSeguro(AvisoContext, 'useAviso')
