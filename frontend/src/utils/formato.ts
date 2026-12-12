/** Utilidades de formato para México (es-MX, MXN) */

export const DIA_MS = 86_400_000

/** Redondea a centavos */
export const r2 = (n: number) => Math.round(n * 100) / 100

/** $1,260 (sin centavos si es entero) */
export const mxn = (n: number) =>
  n.toLocaleString('es-MX', {
    style: 'currency',
    currency: 'MXN',
    minimumFractionDigits: n % 1 ? 2 : 0,
    maximumFractionDigits: 2,
  })

/** $1,260.00 (siempre con centavos, para recibos) */
export const mxn2 = (n: number) => n.toLocaleString('es-MX', { style: 'currency', currency: 'MXN', minimumFractionDigits: 2 })

export const fFecha = (iso: string) =>
  new Date(iso).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' }).replace('.', '')

export const fCorta = (iso: string) => new Date(iso).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' }).replace('.', '')

export const fHora = (iso: string) => new Date(iso).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', hour12: true })

export const fFechaLarga = (d = new Date()) => d.toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' })

/** Minúsculas y sin acentos, para buscar */
export const normalizar = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')

export const soloDigitos = (s: string) => s.replace(/\D/g, '')

/** 4421234567 → 442 123 4567 */
export const fTel = (t = '') => t.replace(/(\d{3})(\d{3})(\d{4})/, '$1 $2 $3')

/** 012225001145678931 → 012 225 00114567893 1 */
export const fClabe = (c = '') => c.replace(/(\d{3})(\d{3})(\d{11})(\d)/, '$1 $2 $3 $4')

export const plural = (n: number, uno: string, varios: string) => (n === 1 ? uno : varios)

export function inicioDelDia(d: Date = new Date()): Date {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  return x
}

/** Días entre hoy y una fecha (negativo si ya pasó) */
export function diasHasta(iso: string, hoy: Date = new Date()): number {
  return Math.round((inicioDelDia(new Date(iso)).getTime() - inicioDelDia(hoy).getTime()) / DIA_MS)
}

/** Fecha → valor de <input type="date"> (YYYY-MM-DD, hora local) */
export function aInputFecha(d: Date | string): string {
  const x = new Date(d)
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
}

/** Valor de <input type="date"> → ISO a las 10:00 hora local */
export function deInputFecha(v: string): string {
  const [y, m, d] = v.split('-').map(Number)
  return new Date(y, m - 1, d, 10).toISOString()
}

/** "Douglas Marchan" → "DM" (avatar) */
export const iniciales = (nombre: string) =>
  nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('')
