/** Utilidades de fecha y formato para México, respetando la zona horaria de la empresa */

export const ZONA_PREDETERMINADA = 'America/Mexico_City'

/** Partes de una fecha en una zona horaria */
function partes(fecha: Date, zona: string) {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: zona, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(fecha)
  const v = (t: string) => Number(p.find((x) => x.type === t)?.value)
  return { y: v('year'), m: v('month'), d: v('day') }
}

/** Número de día (para comparar fechas sin hora) en la zona de la empresa */
export function diaLocal(fecha: Date, zona: string): number {
  const { y, m, d } = partes(fecha, zona)
  return Math.round(Date.UTC(y, m - 1, d) / 86_400_000)
}

/** Días entre hoy y una fecha (negativo si ya pasó), en la zona de la empresa */
export const diasHasta = (fecha: Date, hoy: Date, zona: string) => diaLocal(fecha, zona) - diaLocal(hoy, zona)

/** $1,260.00 */
export const mxn2 = (n: number) => n.toLocaleString('es-MX', { style: 'currency', currency: 'MXN', minimumFractionDigits: 2 })

/** 13 nov 2026 */
export const fFecha = (f: Date, zona: string) =>
  f.toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric', timeZone: zona }).replace('.', '')

/** 11:20 a.m. */
export const fHora = (f: Date, zona: string) =>
  f.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', hour12: true, timeZone: zona })

/** 13 nov */
export const fCorta = (f: Date, zona: string) =>
  f.toLocaleDateString('es-MX', { day: 'numeric', month: 'short', timeZone: zona }).replace('.', '')

/** Minutos que la zona está adelantada respecto a UTC en ese instante (México: -360) */
function desfaseMinutos(instante: Date, zona: string): number {
  const p = new Intl.DateTimeFormat('en-US', {
    timeZone: zona,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(instante)
  const v = (t: string) => Number(p.find((x) => x.type === t)?.value)
  const comoUtc = Date.UTC(v('year'), v('month') - 1, v('day'), v('hour'), v('minute'), v('second'))
  return Math.round((comoUtc - Math.floor(instante.getTime() / 1000) * 1000) / 60_000)
}

/** Fecha y hora "de reloj" en la zona de la empresa → instante real */
export function fechaEnZona(y: number, mes: number, dia: number, hora: number, minuto: number, zona: string): Date {
  const utc = Date.UTC(y, mes - 1, dia, hora, minuto)
  return new Date(utc - desfaseMinutos(new Date(utc), zona) * 60_000)
}

/**
 * Convierte lo que manda el cliente a Date.
 * "2026-11-27" (solo fecha, como un <input type="date">) se toma a las 10:00 hora local,
 * igual que hace el frontend; una fecha con hora se respeta tal cual.
 */
export function leerFecha(valor: string, zona: string): Date {
  const soloFecha = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor.trim())
  if (soloFecha) return fechaEnZona(Number(soloFecha[1]), Number(soloFecha[2]), Number(soloFecha[3]), 10, 0, zona)
  const f = new Date(valor)
  if (Number.isNaN(f.getTime())) throw new Error(`Fecha no válida: ${valor}`)
  return f
}

/** Inicio del día de hoy en la zona de la empresa */
export function inicioDeHoy(hoy: Date, zona: string): Date {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: zona, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(hoy)
  const v = (t: string) => Number(p.find((x) => x.type === t)?.value)
  return fechaEnZona(v('year'), v('month'), v('day'), 0, 0, zona)
}
