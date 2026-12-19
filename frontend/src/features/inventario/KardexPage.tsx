import { ArrowDownToLine, ArrowLeft, ArrowUpFromLine, History, RotateCcw, Search, SlidersHorizontal } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Exportar } from '../../components/Exportar'
import { Segmentado, TarjetaStat, Vacio } from '../../components/ui'
import { hojaKardex, nombreAlcance, subtitulo } from '../../domain/reportes'
import { TALLAS, escuelaDe } from '../../domain/catalogo'
import { buscarMovimientos, PERIODOS, porDia, resumenKardex, type FiltroKardex } from '../../domain/historial'
import type { TipoMovimiento } from '../../domain/tipos'
import { useDatos, useEscuela } from '../../store/contextos'
import { fFechaLarga, fHora, plural } from '../../utils/formato'
import { ESTILO_MOV } from './estilos'
import { InventarioHoja } from './MovimientoHojas'

const POR_PAGINA = 100
const TIPOS: readonly (TipoMovimiento | 'todos')[] = ['todos', 'entrada', 'salida', 'ajuste', 'devolucion']
const conSigno = (n: number) => (n > 0 ? `+${n}` : String(n))

/** Kárdex de toda la escuela activa: cada entrada, salida, ajuste y devolución de inventario */
export function KardexPage() {
  const { datos } = useDatos()
  const { escuela: activa } = useEscuela()
  const [f, setF] = useState<FiltroKardex>({ periodo: 'todo', tipo: 'todos', talla: 'todas', texto: '' })
  const [mostrar, setMostrar] = useState(POR_PAGINA)
  const [abierto, setAbierto] = useState<string | null>(null)
  const cambiar = (x: Partial<FiltroKardex>) => {
    setF((v) => ({ ...v, ...x }))
    setMostrar(POR_PAGINA)
  }

  // datos.movimientos y datos.inventario ya vienen solo con lo de la escuela activa (incluye lo dado de baja)
  const lista = useMemo(() => buscarMovimientos(datos.movimientos, datos.inventario, f), [datos.movimientos, datos.inventario, f])
  const r = resumenKardex(lista)
  const grupos = porDia(lista.slice(0, mostrar))
  const escuela = datos.inventario[0] && escuelaDe(datos.inventario[0].escuela).corto

  return (
    <div className="space-y-4 md:space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/inventario"
          className="inline-flex h-11 items-center gap-2 rounded-2xl border-2 border-slate-200 bg-white px-4 font-bold text-navy-700 hover:bg-slate-50"
        >
          <ArrowLeft className="size-5" />
          Inventario
        </Link>
        <Exportar
          archivo={`movimientos-${escuela ?? 'inventario'}`}
          hojas={() => [
            hojaKardex(
              lista,
              subtitulo(
                nombreAlcance(activa),
                PERIODOS.find((p) => p.valor === f.periodo)?.etiqueta,
                f.tipo !== 'todos' && ESTILO_MOV[f.tipo].etiqueta,
                f.talla !== 'todas' && `Talla ${f.talla}`,
                f.texto.trim() && `Búsqueda: "${f.texto.trim()}"`,
              ),
            ),
          ]}
        />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <TarjetaStat
          icono={ArrowDownToLine}
          titulo="Entradas"
          valor={conSigno(r.entradas)}
          nota="compras y taller"
          color="text-emerald-600"
        />
        <TarjetaStat
          icono={ArrowUpFromLine}
          titulo="Salidas"
          valor={r.salidas ? `−${r.salidas}` : 0}
          nota="entregas a clientes"
          color="text-sky-700"
        />
        <TarjetaStat
          icono={SlidersHorizontal}
          titulo="Ajustes"
          valor={conSigno(r.ajustes)}
          nota="conteos, mermas, daños"
          color={r.ajustes < 0 ? 'text-red-600' : 'text-amber-700'}
        />
        <TarjetaStat icono={RotateCcw} titulo="Devoluciones" valor={conSigno(r.devoluciones)} nota="entregas deshechas" />
      </div>

      <div className="space-y-3">
        <label className="relative block">
          <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={f.texto}
            onChange={(e) => cambiar({ texto: e.target.value })}
            placeholder="Buscar prenda, motivo, pedido o compra…"
            autoComplete="off"
            className="h-12 w-full rounded-2xl border-2 border-slate-200 bg-white pr-4 pl-12 text-base shadow-sm placeholder:text-slate-400 focus:border-navy-500 focus:outline-none"
          />
        </label>
        <Segmentado valor={f.periodo} onCambio={(periodo) => cambiar({ periodo })} opciones={PERIODOS} />
        <Chips
          opciones={TIPOS.map((t) => ({ valor: t, etiqueta: t === 'todos' ? 'Todos' : ESTILO_MOV[t].etiqueta }))}
          valor={f.tipo}
          onCambio={(tipo) => cambiar({ tipo })}
        />
        <Chips
          opciones={(['todas', ...TALLAS] as const).map((t) => ({ valor: t, etiqueta: t === 'todas' ? 'Todas las tallas' : `T${t}` }))}
          valor={f.talla}
          onCambio={(talla) => cambiar({ talla })}
        />
        <p className="text-sm text-slate-500">
          {lista.length} {plural(lista.length, 'movimiento', 'movimientos')}
          {escuela && ` en ${escuela}`} · cambio neto{' '}
          <b className={r.neto < 0 ? 'text-red-600' : 'text-emerald-600'}>
            {conSigno(r.neto)} {plural(Math.abs(r.neto), 'pieza', 'piezas')}
          </b>
        </p>
      </div>

      {grupos.length ? (
        <div className="space-y-4">
          {grupos.map((g) => (
            <section key={g.dia}>
              <h2 className="mb-1.5 text-sm font-bold text-slate-500 first-letter:uppercase">
                {fFechaLarga(new Date(g.dia))} · {g.lista.length}
              </h2>
              <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
                {g.lista.map((m) => {
                  const e = ESTILO_MOV[m.tipo]
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setAbierto(m.itemId)}
                      className="flex w-full items-center gap-3 p-3 text-left text-sm hover:bg-slate-50"
                    >
                      <div className={`grid size-9 shrink-0 place-items-center rounded-lg ${e.clase}`}>
                        <e.icono className="size-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold text-slate-900">
                          {m.prenda} · T{m.talla}
                          {m.referencia && <span className="ml-1.5 text-xs font-bold text-slate-400">{m.referencia}</span>}
                        </p>
                        <p className="truncate text-slate-600">
                          {e.etiqueta} · {m.motivo}
                        </p>
                        <p className="text-xs text-slate-400">{fHora(m.fecha)}</p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className={`text-lg font-extrabold ${m.cantidad > 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                          {conSigno(m.cantidad)}
                        </p>
                        <p className="text-[11px] text-slate-500">quedan {m.existencia}</p>
                      </div>
                    </button>
                  )
                })}
              </div>
            </section>
          ))}
          {lista.length > mostrar && (
            <button
              type="button"
              onClick={() => setMostrar((n) => n + POR_PAGINA)}
              className="h-12 w-full rounded-2xl border-2 border-slate-200 bg-white font-bold text-navy-700 hover:bg-slate-50"
            >
              Ver {Math.min(POR_PAGINA, lista.length - mostrar)} más (faltan {lista.length - mostrar})
            </button>
          )}
        </div>
      ) : (
        <Vacio
          icono={History}
          titulo="Sin movimientos"
          texto={
            datos.movimientos.length
              ? 'Ningún movimiento coincide con los filtros.'
              : 'Aún no hay movimientos de inventario en esta escuela.'
          }
        />
      )}

      <InventarioHoja modo={abierto ? 'kardex' : null} itemId={abierto} onCerrar={() => setAbierto(null)} />
    </div>
  )
}

function Chips<T extends string | number>({
  opciones,
  valor,
  onCambio,
}: {
  opciones: readonly { valor: T; etiqueta: string }[]
  valor: T
  onCambio(v: T): void
}) {
  return (
    <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
      {opciones.map((o) => (
        <button
          key={o.valor}
          type="button"
          onClick={() => onCambio(o.valor)}
          className={`h-10 shrink-0 rounded-full border-2 px-3.5 text-sm font-semibold ${
            valor === o.valor ? 'border-navy-700 bg-navy-700 text-white' : 'border-slate-200 bg-white text-slate-600'
          }`}
        >
          {o.etiqueta}
        </button>
      ))}
    </div>
  )
}
