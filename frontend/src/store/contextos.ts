import { createContext, useContext, type Context } from 'react'
import type { Datos, EscuelaId } from '../domain/tipos'

/* ---------- Datos del negocio ---------- */

export interface DatosCtx {
  datos: Datos
  /**
   * Aplica una operación sobre una copia de los datos, la guarda y actualiza la interfaz.
   * Devuelve lo que regrese la operación.
   */
  actualizar<R>(operacion: (borrador: Datos) => R): R
  restablecer(): void
}
export const DatosContext = createContext<DatosCtx | null>(null)

/* ---------- Estado de la interfaz compartido entre pestañas ---------- */

export type FiltroEscuela = EscuelaId | 'todas'
export interface ReciboSeleccionado {
  pedidoId: string
  folio: string
}
export interface UiCtx {
  escuela: FiltroEscuela
  setEscuela(e: FiltroEscuela): void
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
export const useUi = () => useContextoSeguro(UiContext, 'useUi')
export const useAviso = () => useContextoSeguro(AvisoContext, 'useAviso')
