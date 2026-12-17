import { ArrowLeft, ChevronRight, History, Printer, Receipt, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { IconoWhatsApp, Segmentado, Vacio } from '../../components/ui'
import { escuelaDe, METODOS_PAGO } from '../../domain/catalogo'
import { datosRecibo, todosLosRecibos } from '../../domain/pedidos'
import type { MetodoPago } from '../../domain/tipos'
import { useDatos, useUi } from '../../store/contextos'
import { fCorta, mxn, normalizar, plural, soloDigitos } from '../../utils/formato'
import { Ticket } from './Ticket'
import { WhatsAppHoja } from './WhatsAppHoja'

export function ReciboPage() {
  const { datos } = useDatos()
  const { recibo: seleccion, setRecibo } = useUi()
  const navegar = useNavigate()
  const [enviar, setEnviar] = useState(false)
  const [busqueda, setBusqueda] = useState('')
  const [metodo, setMetodo] = useState<MetodoPago | 'todos'>('todos')

  const recibos = useMemo(() => todosLosRecibos(datos.pedidos), [datos.pedidos])
  // Si no hay uno elegido, se muestra el más reciente
  const elegido = seleccion ?? (recibos[0] && { pedidoId: recibos[0].pedido.id, folio: recibos[0].abono.folio })
  const pedido = elegido ? datos.pedidos.find((p) => p.id === elegido.pedidoId) : undefined
  const recibo = pedido && elegido ? datosRecibo(pedido, elegido.folio) : null

  // Busca por alumno, papá/tutor, teléfono, folio, pedido, monto, fecha, escuela, grado o método de pago
  const coincidentes = useMemo(() => {
    const q = normalizar(busqueda.trim())
    if (!q) return recibos
    // Si escriben solo números (con espacios o guiones) también se compara contra el teléfono
    const tel = /^[\d\s-]+$/.test(q) ? soloDigitos(q) : ''
    return recibos.filter(({ pedido: p, abono: a }) => {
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
  }, [recibos, busqueda])

  const filtrados = metodo === 'todos' ? coincidentes : coincidentes.filter((r) => r.abono.metodo === metodo)
  const filtrando = busqueda.trim() !== '' || metodo !== 'todos'
  const visibles = filtrados.slice(0, filtrando ? 100 : 15)
  const totalFiltrado = filtrados.reduce((s, r) => s + r.abono.monto, 0)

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
        ) : (
          <Vacio icono={Receipt} titulo="Sin recibo seleccionado" texto="Registra un abono o toca “Ver recibo” en un pedido." />
        )}
      </section>

      <section className="lg:sticky lg:top-28">
        <h2 className="mb-2 flex items-center gap-1.5 text-sm font-bold tracking-wide text-slate-500 uppercase">
          <History className="size-4" />
          {filtrando ? 'Resultados' : 'Recibos recientes'}
        </h2>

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
          {filtrando && (
            <p className="text-sm text-slate-500">
              {filtrados.length} {plural(filtrados.length, 'recibo', 'recibos')} ·{' '}
              <span className="font-bold text-emerald-600">{mxn(totalFiltrado)}</span>
              {filtrados.length > visibles.length && ` · mostrando ${visibles.length}`}
            </p>
          )}
        </div>

        <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          {visibles.length ? (
            visibles.map(({ pedido: p, abono: a }) => {
              const activo = recibo?.abono.folio === a.folio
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
                    className={`grid size-10 shrink-0 place-items-center rounded-xl ${activo ? 'bg-navy-700 text-white' : 'bg-slate-100 text-slate-500'}`}
                  >
                    <Receipt className="size-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold text-slate-900">{p.alumno}</p>
                    <p className="truncate text-xs text-slate-500">
                      {a.folio} · {fCorta(a.fecha)} · {escuelaDe(p.escuela).corto} · {a.metodo}
                    </p>
                  </div>
                  <span className="font-extrabold text-emerald-600">{mxn(a.monto)}</span>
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
      </section>

      <WhatsAppHoja recibo={recibo} abierta={enviar} onCerrar={() => setEnviar(false)} />
    </div>
  )
}
