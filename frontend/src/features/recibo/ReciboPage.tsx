import { ArrowLeft, ChevronRight, History, Printer, Receipt } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { IconoWhatsApp, Vacio } from '../../components/ui'
import { escuelaDe } from '../../domain/catalogo'
import { datosRecibo, todosLosRecibos } from '../../domain/pedidos'
import { useDatos, useUi } from '../../store/contextos'
import { fCorta, mxn } from '../../utils/formato'
import { Ticket } from './Ticket'
import { WhatsAppHoja } from './WhatsAppHoja'

export function ReciboPage() {
  const { datos } = useDatos()
  const { recibo: seleccion, setRecibo } = useUi()
  const navegar = useNavigate()
  const [enviar, setEnviar] = useState(false)

  const recibos = todosLosRecibos(datos.pedidos)
  // Si no hay uno elegido, se muestra el más reciente
  const elegido = seleccion ?? (recibos[0] && { pedidoId: recibos[0].pedido.id, folio: recibos[0].abono.folio })
  const pedido = elegido ? datos.pedidos.find((p) => p.id === elegido.pedidoId) : undefined
  const recibo = pedido && elegido ? datosRecibo(pedido, elegido.folio) : null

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
          Recibos recientes
        </h2>
        <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          {recibos.length ? (
            recibos.slice(0, 15).map(({ pedido: p, abono: a }) => {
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
                    <p className="text-xs text-slate-500">
                      {a.folio} · {fCorta(a.fecha)} · {escuelaDe(p.escuela).corto}
                    </p>
                  </div>
                  <span className="font-extrabold text-emerald-600">{mxn(a.monto)}</span>
                  <ChevronRight className="size-5 text-slate-300" />
                </button>
              )
            })
          ) : (
            <p className="p-4 text-sm text-slate-500">Aún no hay recibos.</p>
          )}
        </div>
      </section>

      <WhatsAppHoja recibo={recibo} abierta={enviar} onCerrar={() => setEnviar(false)} />
    </div>
  )
}
