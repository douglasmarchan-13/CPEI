import { Check, Clock3, Search, SearchX } from 'lucide-react'
import { useState } from 'react'
import { Vacio } from '../../components/ui'
import { ESCUELAS, PEDIDOS_CON_SALDO, POR_RESURTIR } from '../../domain/catalogo'
import type { Escuela, EscuelaId } from '../../domain/tipos'
import { normalizar } from '../../utils/formato'

/** Con pocas escuelas no hace falta buscador ni "Recientes": se ven todas de un vistazo */
const POCAS = 6

/**
 * Lista de escuelas para elegir con el dedo: buscador, recientes y todas en orden alfabético.
 * Se usa en la pantalla de inicio y en la hoja "Cambiar de escuela".
 */
export function SelectorEscuela({
  actual,
  recientes,
  onElegir,
}: {
  actual?: EscuelaId
  recientes: EscuelaId[]
  onElegir(id: EscuelaId): void
}) {
  const [busqueda, setBusqueda] = useState('')
  const q = normalizar(busqueda.trim())
  const muchas = ESCUELAS.length > POCAS

  const todas = [...ESCUELAS].sort((a, b) => a.corto.localeCompare(b.corto, 'es'))
  const encontradas = q ? todas.filter((e) => normalizar(`${e.corto} ${e.nombre}`).includes(q)) : todas
  const ultimas =
    muchas && !q
      ? recientes
          .map((id) => ESCUELAS.find((e) => e.id === id))
          .filter((e): e is Escuela => !!e)
          .slice(0, 3)
      : []

  const tarjeta = (e: Escuela) => <TarjetaEscuela key={e.id} escuela={e} activa={e.id === actual} onClick={() => onElegir(e.id)} />

  return (
    <div className="space-y-5">
      {muchas && (
        <label className="relative block">
          <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder={`Buscar entre ${ESCUELAS.length} escuelas…`}
            autoComplete="off"
            enterKeyHint="search"
            className="h-14 w-full rounded-2xl border-2 border-slate-200 bg-white pr-4 pl-12 text-base shadow-sm placeholder:text-slate-400 focus:border-navy-500 focus:outline-none"
          />
        </label>
      )}

      {ultimas.length > 0 && (
        <section>
          <h3 className="mb-2 flex items-center gap-1.5 text-xs font-bold tracking-wide text-slate-500 uppercase">
            <Clock3 className="size-4" /> Recientes
          </h3>
          <div className="grid gap-2 md:grid-cols-2">{ultimas.map(tarjeta)}</div>
        </section>
      )}

      <section>
        {muchas && !q && (
          <h3 className="mb-2 text-xs font-bold tracking-wide text-slate-500 uppercase">Todas las escuelas ({ESCUELAS.length})</h3>
        )}
        {encontradas.length ? (
          <div className="grid gap-2 md:grid-cols-2">{encontradas.map(tarjeta)}</div>
        ) : (
          <Vacio icono={SearchX} titulo="Sin resultados" texto="Prueba con otra parte del nombre de la escuela." />
        )}
      </section>
    </div>
  )
}

function TarjetaEscuela({ escuela: e, activa, onClick }: { escuela: Escuela; activa: boolean; onClick(): void }) {
  const conSaldo = PEDIDOS_CON_SALDO[e.id] ?? 0
  const resurtir = POR_RESURTIR[e.id] ?? 0
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={activa || undefined}
      className={`flex min-h-16 w-full items-center gap-3 rounded-2xl border-2 px-4 py-2.5 text-left transition active:scale-[.99] ${
        activa ? 'border-navy-600 bg-navy-50' : 'border-slate-200 bg-white hover:border-slate-300'
      }`}
    >
      <span className={`size-4 shrink-0 rounded-full ${e.punto}`} />
      <span className="min-w-0 flex-1">
        <span className={`block truncate font-bold ${activa ? 'text-navy-800' : 'text-slate-900'}`}>{e.corto}</span>
        {e.nombre !== e.corto && <span className="block truncate text-xs text-slate-500">{e.nombre}</span>}
      </span>
      {conSaldo > 0 && (
        <span className="shrink-0 rounded-full bg-red-50 px-2 py-1 text-[11px] font-bold text-red-700">{conSaldo} con saldo</span>
      )}
      {resurtir > 0 && (
        <span className="shrink-0 rounded-full bg-orange-50 px-2 py-1 text-[11px] font-bold text-orange-700" title="Tallas por resurtir">
          {resurtir} por resurtir
        </span>
      )}
      {activa && <Check className="size-6 shrink-0 text-navy-700" aria-label="Escuela actual" />}
    </button>
  )
}
