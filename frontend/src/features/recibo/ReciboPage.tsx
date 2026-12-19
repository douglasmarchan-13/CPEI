import { ArrowLeft, Ban, ChevronRight, History, Printer, Receipt, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { Exportar } from '../../components/Exportar'
import { IconoWhatsApp, Segmentado, Vacio } from '../../components/ui'
import { hojaRecibos, nombreAlcance, subtitulo } from '../../domain/reportes'
import { escuelaDe, METODOS_PAGO } from '../../domain/catalogo'
import { enPeriodo, historialRecibos, PERIODOS, totalCobrado, type Periodo } from '../../domain/historial'
import { datosRecibo } from '../../domain/pedidos'
import type { MetodoPago } from '../../domain/tipos'
import { useDatos, useEscuela, useUi } from '../../store/contextos'
import { fCorta, fFecha, fHora, mxn, normalizar, plural, soloDigitos } from '../../utils/formato'
import { Ticket } from './Ticket'
import { WhatsAppHoja } from './WhatsAppHoja'

export function ReciboPage() {
  const { datos } = useDatos()
  const { escuela } = useEscuela()
  const { recibo: seleccion, setRecibo } = useUi()
  const navegar = useNavigate()
  const [enviar, setEnviar] = useState(false)
  const [busqueda, setBusqueda] = useState('')
  const [metodo, setMetodo] = useState<MetodoPago | 'todos'>('todos')

  const [periodo, setPeriodo] = useState<Periodo>('todo')
  const [conAnulados, setConAnulados] = useState(false)

  const recibos = useMemo(() => historialRecibos(datos.pedidos, conAnulados), [datos.pedidos, conAnulados])
  const anulados = useMemo(() => datos.pedidos.reduce((n, p) => n + p.abonos.filter((a) => a.anulado).length, 0), [datos.pedidos])
  // Si no hay uno elegido, se muestra el más reciente que siga vigente
  const reciente = recibos.find((r) => !r.anulado)
  const elegido = seleccion ?? (reciente && { pedidoId: reciente.pedido.id, folio: reciente.abono.folio })
  const pedido = elegido ? datos.pedidos.find((p) => p.id === elegido.pedidoId) : undefined
  const recibo = pedido && elegido ? datosRecibo(pedido, elegido.folio) : null
  // Un recibo anulado ya no tiene ticket: se muestra cuándo y por qué se anuló
  const abonoAnulado = !recibo && pedido && elegido ? pedido.abonos.find((a) => a.folio === elegido.folio && a.anulado) : undefined

  // Busca por alumno, papá/tutor, teléfono, folio, pedido, monto, fecha, escuela, grado o método de pago
  const coincidentes = useMemo(() => {
    const q = normalizar(busqueda.trim())
    const delPeriodo = periodo === 'todo' ? recibos : recibos.filter((r) => enPeriodo(r.abono.fecha, periodo))
    if (!q) return delPeriodo
    // Si escriben solo números (con espacios o guiones) también se compara contra el teléfono
    const tel = /^[\d\s-]+$/.test(q) ? soloDigitos(q) : ''
    return delPeriodo.filter(({ pedido: p, abono: a }) => {
      const texto = normalizar(
        [
          a.folio,
          p.id,
          p.alumno,
          p.tutor,
          p.grado,
          escuelaDe(p.escuela).nombre,
          a.metodo,
          fCorta(a.fecha),
          mxn(a.monto),
          String(a.monto),
        ].join(' '),
      )
      return texto.includes(q) || (tel.length >= 4 && p.tel.includes(tel))
    })
  }, [recibos, busqueda, periodo])

  const filtrados = metodo === 'todos' ? coincidentes : coincidentes.filter((r) => r.abono.metodo === metodo)
  const filtrando = busqueda.trim() !== '' || metodo !== 'todos' || periodo !== 'todo'
  const [mostrar, setMostrar] = useState(15)
  const visibles = filtrados.slice(0, filtrando ? Math.max(mostrar, 100) : mostrar)
  const totalFiltrado = totalCobrado(filtrados)
  const anuladosFiltrados = filtrados.filter((r) => r.anulado).length

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,440px)_minmax(0,1fr)] xl:gap-8">
      <section className="space-y-5 md:mx-auto md:w-full md:max-w-md lg:max-w-none">
        {recibo ? (
          <>
            <Ticket recibo={recibo} />
            <div className="space-y-3">
              <button
                type="button"
                onClick={() => setEnviar(true)}
                className="flex h-16 w-full items-center justify-center gap-3 rounded-2xl bg-whatsapp text-lg font-bold text-white shadow-md hover:bg-whatsapp-dark"
              >
                <IconoWhatsApp className="size-7" />
                Enviar por WhatsApp
              </button>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="flex h-14 items-center justify-center gap-2 rounded-2xl border-2 border-slate-200 bg-white font-bold text-slate-700 hover:bg-slate-50"
                >
                  <Printer className="size-5" />
                  Imprimir
                </button>
                <button
                  type="button"
                  onClick={() => navegar('/pedidos')}
                  className="flex h-14 items-center justify-center gap-2 rounded-2xl border-2 border-slate-200 bg-white font-bold text-navy-700 hover:bg-slate-50"
                >
                  <ArrowLeft className="size-5" />
                  Pedidos
                </button>
              </div>
            </div>
          </>
        ) : pedido && abonoAnulado?.anulado ? (
          <div className="rounded-2xl border-2 border-red-200 bg-white p-5 shadow-sm">
            <p className="flex items-center gap-2 text-lg font-extrabold text-red-700">
              <Ban className="size-5" />
              Recibo {abonoAnulado.folio} anulado
            </p>
            <dl className="mt-3 space-y-1.5 text-sm">
              <Dato etiqueta="Alumno" valor={`${pedido.alumno} · ${escuelaDe(pedido.escuela).corto}`} />
              <Dato etiqueta="Pedido" valor={pedido.id} />
              <Dato etiqueta="Monto" valor={`${mxn(abonoAnulado.monto)} · ${abonoAnulado.metodo}`} />
              <Dato etiqueta="Cobrado" valor={`${fFecha(abonoAnulado.fecha)} · ${fHora(abonoAnulado.fecha)}`} />
              <Dato etiqueta="Anulado" valor={`${fFecha(abonoAnulado.anulado.fecha)} · ${fHora(abonoAnulado.anulado.fecha)}`} />
              <Dato etiqueta="Motivo" valor={abonoAnulado.anulado.motivo} />
            </dl>
            <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">
              Este pago ya no cuenta: no suma a lo abonado del pedido ni al corte de caja, y no se puede enviar ni imprimir.
            </p>
          </div>
        ) : (
          <Vacio icono={Receipt} titulo="Sin recibo seleccionado" texto="Registra un abono o toca “Ver recibo” en un pedido." />
        )}
      </section>

      <section className="lg:sticky lg:top-28">
        <div className="mb-2 flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-1.5 text-sm font-bold tracking-wide text-slate-500 uppercase">
            <History className="size-4" />
            {filtrando ? 'Resultados' : 'Recibos recientes'}
          </h2>
          <Exportar
            archivo={`recibos-${escuelaDe(escuela).corto}`}
            hojas={() => [
              hojaRecibos(
                filtrados,
                subtitulo(
                  nombreAlcance(escuela),
                  PERIODOS.find((p) => p.valor === periodo)?.etiqueta,
                  metodo !== 'todos' && metodo,
                  busqueda.trim() && `Búsqueda: "${busqueda.trim()}"`,
                  conAnulados && 'Incluye anulados',
                ),
              ),
            ]}
          />
        </div>

        <div className="mb-3 space-y-3">
          <label className="relative block">
            <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar alumno, papá, teléfono, folio, monto o fecha…"
              autoComplete="off"
              className="h-12 w-full rounded-2xl border-2 border-slate-200 bg-white pr-4 pl-12 text-base shadow-sm placeholder:text-slate-400 focus:border-navy-500 focus:outline-none"
            />
          </label>
          <Segmentado
            valor={periodo}
            onCambio={(p) => {
              setPeriodo(p)
              setMostrar(15)
            }}
            opciones={PERIODOS}
          />
          <Segmentado
            valor={metodo}
            onCambio={setMetodo}
            opciones={[
              { valor: 'todos', etiqueta: 'Todos', cuenta: coincidentes.length },
              ...METODOS_PAGO.map((m) => ({
                valor: m,
                etiqueta: m === 'Transferencia' ? 'Transf.' : m,
                cuenta: coincidentes.filter((r) => r.abono.metodo === m).length,
              })),
            ]}
          />
          {anulados > 0 && (
            <label className="flex items-center gap-2 text-sm font-semibold text-slate-600">
              <input
                type="checkbox"
                checked={conAnulados}
                onChange={(e) => setConAnulados(e.target.checked)}
                className="size-5 accent-navy-700"
              />
              Ver también los anulados ({anulados})
            </label>
          )}
          {filtrando && (
            <p className="text-sm text-slate-500">
              {filtrados.length} {plural(filtrados.length, 'recibo', 'recibos')}
              {anuladosFiltrados > 0 && ` (${anuladosFiltrados} ${plural(anuladosFiltrados, 'anulado', 'anulados')})`} · cobrado{' '}
              <span className="font-bold text-emerald-600">{mxn(totalFiltrado)}</span>
              {filtrados.length > visibles.length && ` · mostrando ${visibles.length}`}
            </p>
          )}
        </div>

        <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          {visibles.length ? (
            visibles.map(({ pedido: p, abono: a, anulado }) => {
              const activo = elegido?.folio === a.folio && (!!recibo || !!abonoAnulado)
              return (
                <button
                  key={a.folio}
                  type="button"
                  onClick={() => {
                    setRecibo({ pedidoId: p.id, folio: a.folio })
                    window.scrollTo({ top: 0, behavior: 'smooth' })
                  }}
                  className={`flex w-full items-center gap-3 px-4 py-3 text-left ${activo ? 'bg-navy-50' : 'hover:bg-slate-50'}`}
                >
                  <div
                    className={`grid size-10 shrink-0 place-items-center rounded-xl ${
                      activo ? 'bg-navy-700 text-white' : anulado ? 'bg-red-50 text-red-500' : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {anulado ? <Ban className="size-5" /> : <Receipt className="size-5" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold text-slate-900">
                      {p.alumno}
                      {anulado && (
                        <span className="ml-1.5 rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-bold text-red-700">Anulado</span>
                      )}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {a.folio} · {fCorta(a.fecha)} · {escuelaDe(p.escuela).corto} · {a.metodo}
                    </p>
                  </div>
                  <span className={`font-extrabold ${anulado ? 'text-slate-400 line-through' : 'text-emerald-600'}`}>{mxn(a.monto)}</span>
                  <ChevronRight className="size-5 text-slate-300" />
                </button>
              )
            })
          ) : (
            <p className="p-4 text-sm text-slate-500">
              {recibos.length ? 'Ningún recibo coincide con la búsqueda.' : 'Aún no hay recibos.'}
            </p>
          )}
        </div>
        {filtrados.length > visibles.length && (
          <button
            type="button"
            onClick={() => setMostrar(visibles.length + 50)}
            className="mt-3 h-12 w-full rounded-2xl border-2 border-slate-200 bg-white font-bold text-navy-700 hover:bg-slate-50"
          >
            Ver más ({filtrados.length - visibles.length} más)
          </button>
        )}
      </section>

      <WhatsAppHoja recibo={recibo} abierta={enviar} onCerrar={() => setEnviar(false)} />
    </div>
  )
}

function Dato({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-slate-500">{etiqueta}</dt>
      <dd className="text-right font-semibold text-slate-900">{valor}</dd>
    </div>
  )
}
