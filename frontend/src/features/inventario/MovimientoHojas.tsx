/** Ventanas del inventario: ajuste y kárdex. Las entradas se hacen desde Compras. */
import { ArrowDownToLine, ArrowUpFromLine, History, RotateCcw, SlidersHorizontal } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Hoja } from '../../components/Hoja'
import { Campo, claseInput } from '../../components/ui'
import { TALLAS, escuelaDe } from '../../domain/catalogo'
import { movimientosDe } from '../../domain/inventario'
import type { ItemInventario, Talla, TipoMovimiento } from '../../domain/tipos'
import { api, seg, textoError } from '../../services/api'
import { useAviso, useDatos } from '../../store/contextos'
import { fFecha, fHora, plural } from '../../utils/formato'

export type ModoInventario = 'ajuste' | 'kardex'

const TITULOS: Record<ModoInventario, string> = {
  ajuste: 'Ajuste de inventario',
  kardex: 'Movimientos de inventario',
}

export function InventarioHoja({ modo, itemId, onCerrar }: { modo: ModoInventario | null; itemId: string | null; onCerrar(): void }) {
  const { datos } = useDatos()
  const item = itemId ? datos.inventario.find((x) => x.id === itemId) : undefined
  const abierta = !!item && !!modo
  return (
    <Hoja
      abierta={abierta}
      onCerrar={onCerrar}
      titulo={modo ? TITULOS[modo] : ''}
      subtitulo={item && `${item.prenda} · ${escuelaDe(item.escuela).corto}`}
    >
      {item && modo === 'ajuste' && <FormAjuste key={item.id} item={item} onCerrar={onCerrar} />}
      {item && modo === 'kardex' && <Kardex item={item} />}
    </Hoja>
  )
}

const vacias = (): Record<Talla, string> => ({ 4: '', 6: '', 8: '', 10: '', 12: '', 14: '' })
const entero = (s: string) => {
  const n = Number.parseInt(s, 10)
  return Number.isFinite(n) && n >= 0 ? n : 0
}

/* ---------- Ajuste ---------- */

const MOTIVOS = ['Conteo físico', 'Prenda dañada', 'Merma o extravío', 'Error de captura'] as const

function FormAjuste({ item, onCerrar }: { item: ItemInventario; onCerrar(): void }) {
  const { ejecutar } = useDatos()
  const { avisar } = useAviso()
  const [conteo, setConteo] = useState<Record<Talla, string>>(() => {
    const c = vacias()
    for (const t of TALLAS) c[t] = String(item.stock[t])
    return c
  })
  const [motivo, setMotivo] = useState<string>(MOTIVOS[0])
  const [detalle, setDetalle] = useState('')
  const [error, setError] = useState('')

  const diferencias = TALLAS.map((t) => [t, conteo[t] === '' ? 0 : entero(conteo[t]) - item.stock[t]] as const)
  const cambios = diferencias.filter(([, dif]) => dif !== 0).length

  const guardar = async () => {
    const err = !cambios ? 'No hay diferencias: cambia la existencia real de alguna talla.' : ''
    setError(err)
    if (err) return
    const texto = detalle.trim() ? `${motivo} · ${detalle.trim()}` : motivo
    const neto = diferencias.reduce((s, [, dif]) => s + dif, 0)
    try {
      await ejecutar(() =>
        api.post(`/inventario/${seg(item.id)}/ajustes`, {
          motivo: texto,
          conteo: Object.fromEntries(TALLAS.filter((t) => conteo[t] !== '').map((t) => [t, entero(conteo[t])])),
        }),
      )
    } catch (e) {
      setError(textoError(e, 'No se pudo guardar el ajuste'))
      return
    }
    onCerrar()
    avisar(`Inventario ajustado (${neto > 0 ? '+' : ''}${neto} ${plural(Math.abs(neto), 'pieza', 'piezas')}) · ${motivo}`, 'alerta')
  }

  return (
    <>
      <div className="space-y-4">
        <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-600">
          Escribe cuántas piezas hay <b>realmente</b> en tienda. El ajuste queda registrado con su motivo en los movimientos.
        </p>
        <div className="grid grid-cols-3 gap-2">
          {diferencias.map(([t, dif]) => (
            <label
              key={t}
              className={`rounded-xl border-2 p-2 text-center focus-within:border-navy-500 ${
                dif ? (dif > 0 ? 'border-emerald-300 bg-emerald-50' : 'border-red-300 bg-red-50') : 'border-slate-200'
              }`}
            >
              <span className="block text-[11px] font-bold tracking-wide text-slate-500 uppercase">Talla {t}</span>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                value={conteo[t]}
                onChange={(e) => setConteo((c) => ({ ...c, [t]: e.target.value }))}
                className="h-11 w-full bg-transparent text-center text-2xl font-extrabold focus:outline-none"
              />
              <span
                className={`block text-[11px] font-semibold ${dif > 0 ? 'text-emerald-700' : dif < 0 ? 'text-red-600' : 'text-slate-500'}`}
              >
                {dif ? `${dif > 0 ? '+' : ''}${dif} (sistema: ${item.stock[t]})` : `sistema: ${item.stock[t]}`}
              </span>
            </label>
          ))}
        </div>

        <div>
          <span className="mb-1.5 block text-sm font-bold text-slate-700">Motivo del ajuste</span>
          <div className="grid grid-cols-2 gap-2">
            {MOTIVOS.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMotivo(m)}
                className={`h-12 rounded-xl border-2 text-sm font-bold ${
                  motivo === m ? 'border-navy-600 bg-navy-50 text-navy-700' : 'border-slate-200 text-slate-600 hover:border-slate-300'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>
        <Campo etiqueta="Nota">
          <input className={claseInput} value={detalle} onChange={(e) => setDetalle(e.target.value)} placeholder="Opcional" />
        </Campo>
      </div>

      <Pie error={error} onCerrar={onCerrar} onGuardar={guardar} deshabilitado={!cambios}>
        <SlidersHorizontal className="size-5" />
        Guardar ajuste
      </Pie>
    </>
  )
}

/* ---------- Kárdex ---------- */

const ESTILO_MOV: Record<TipoMovimiento, { etiqueta: string; clase: string; icono: typeof History }> = {
  entrada: { etiqueta: 'Entrada', clase: 'bg-emerald-100 text-emerald-700', icono: ArrowDownToLine },
  salida: { etiqueta: 'Salida', clase: 'bg-sky-100 text-sky-700', icono: ArrowUpFromLine },
  ajuste: { etiqueta: 'Ajuste', clase: 'bg-amber-100 text-amber-800', icono: SlidersHorizontal },
  devolucion: { etiqueta: 'Devolución', clase: 'bg-slate-100 text-slate-700', icono: RotateCcw },
}

function Kardex({ item }: { item: ItemInventario }) {
  const { datos } = useDatos()
  const [talla, setTalla] = useState<Talla | 'todas'>('todas')
  const movs = movimientosDe(datos, item.id).filter((m) => talla === 'todas' || m.talla === talla)

  return (
    <>
      <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
        {(['todas', ...TALLAS] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTalla(t)}
            className={`h-10 shrink-0 rounded-full border-2 px-3.5 text-sm font-semibold ${
              talla === t ? 'border-navy-700 bg-navy-700 text-white' : 'border-slate-200 text-slate-600'
            }`}
          >
            {t === 'todas' ? 'Todas' : `T${t}`}
          </button>
        ))}
      </div>

      {movs.length ? (
        <div className="mt-3 divide-y divide-slate-100 rounded-2xl border border-slate-200">
          {movs.map((m) => {
            const e = ESTILO_MOV[m.tipo]
            const Icono = e.icono
            return (
              <div key={m.id} className="flex items-center gap-3 p-3 text-sm">
                <div className={`grid size-9 shrink-0 place-items-center rounded-lg ${e.clase}`}>
                  <Icono className="size-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-slate-900">
                    {e.etiqueta} · T{m.talla}
                    {m.referencia && <span className="ml-1.5 text-xs font-bold text-slate-400">{m.referencia}</span>}
                  </p>
                  <p className="truncate text-slate-600">{m.motivo}</p>
                  <p className="text-xs text-slate-400">
                    {fFecha(m.fecha)} · {fHora(m.fecha)}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className={`text-lg font-extrabold ${m.cantidad > 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                    {m.cantidad > 0 ? '+' : ''}
                    {m.cantidad}
                  </p>
                  <p className="text-[11px] text-slate-500">quedan {m.existencia}</p>
                </div>
              </div>
            )
          })}
        </div>
      ) : (
        <p className="mt-6 text-center text-sm text-slate-500">Sin movimientos registrados.</p>
      )}
    </>
  )
}

/* ---------- Común ---------- */

function Pie({
  error,
  onCerrar,
  onGuardar,
  deshabilitado,
  children,
}: {
  error: string
  onCerrar(): void
  onGuardar(): void
  deshabilitado: boolean
  children: ReactNode
}) {
  return (
    <>
      {error && <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</p>}
      <div className="mt-5 grid grid-cols-5 gap-3">
        <button
          type="button"
          onClick={onCerrar}
          className="col-span-2 h-14 rounded-2xl border-2 border-slate-200 font-bold text-slate-600 hover:bg-slate-50"
        >
          Cancelar
        </button>
        <button
          type="button"
          onClick={onGuardar}
          disabled={deshabilitado}
          className="col-span-3 flex h-14 items-center justify-center gap-2 rounded-2xl bg-navy-700 text-lg font-bold text-white hover:bg-navy-800 disabled:opacity-40"
        >
          {children}
        </button>
      </div>
    </>
  )
}
