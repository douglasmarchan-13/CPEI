import { Check, History, Info, ListChecks, PackageCheck, Scissors, TriangleAlert, Truck } from 'lucide-react'
import { useState } from 'react'
import { Hoja } from '../../components/Hoja'
import { escuelaDe } from '../../domain/catalogo'
import { itemInventarioDe } from '../../domain/inventario'
import type { ResultadoEntrega } from '../../domain/operaciones'
import {
  abonadoPedido,
  excesoSobreAbonado,
  listasParaEntregar,
  pendientes,
  piezasEnTaller,
  piezasListas,
  porRetirar,
  porSurtir,
  saldoPedido,
} from '../../domain/pedidos'
import type { ItemPedido, Pedido } from '../../domain/tipos'
import { api, seg, textoError } from '../../services/api'
import { useAviso, useDatos } from '../../store/contextos'
import { useEnvio } from '../../store/useEnvio'
import { fFecha, fHora, mxn2, plural } from '../../utils/formato'

export function EntregaHoja({ pedidoId, onCerrar }: { pedidoId: string | null; onCerrar(): void }) {
  const { datos } = useDatos()
  const pedido = pedidoId ? datos.pedidos.find((p) => p.id === pedidoId) : undefined
  return (
    <Hoja
      abierta={!!pedido}
      onCerrar={onCerrar}
      titulo="Entregas y taller"
      subtitulo={pedido && `${pedido.alumno} · ${pedido.id} · ${escuelaDe(pedido.escuela).corto}`}
    >
      {pedido && <ContenidoEntrega key={pedido.id} pedido={pedido} onCerrar={onCerrar} />}
    </Hoja>
  )
}

function ContenidoEntrega({ pedido, onCerrar }: { pedido: Pedido; onCerrar(): void }) {
  const { datos, ejecutar } = useDatos()
  const { enviando, enviar } = useEnvio()
  const { avisar } = useAviso()
  const [cantidades, setCantidades] = useState<number[]>(() => pedido.items.map(() => 0))

  const [confirmandoExceso, setConfirmandoExceso] = useState(false)

  const saldo = saldoPedido(pedido)
  const abonado = abonadoPedido(pedido)
  const ahora = cantidades.reduce((a, b) => a + b, 0)
  const exceso = ahora ? excesoSobreAbonado(pedido, cantidades) : 0
  const historial = [...pedido.entregas].reverse()

  const cambiarCantidades = (nuevas: number[]) => {
    setCantidades(nuevas)
    setConfirmandoExceso(false)
  }

  const cambiar = (k: number, delta: number) =>
    cambiarCantidades(cantidades.map((c, i) => (i === k ? Math.max(0, Math.min(piezasListas(pedido.items[k]), c + delta)) : c)))

  const recibir = (k: number, n: number) =>
    enviar(async () => {
      const it = pedido.items[k]
      try {
        const { recibidas } = await ejecutar(() =>
          api.post<{ recibidas: number }>(`/pedidos/${seg(pedido.id)}/taller`, { indice: k, cantidad: n }),
        )
        avisar(`Llegaron del taller: ${recibidas}× ${it.prenda} T${it.talla}. Ya están listas para entregar.`)
      } catch (e) {
        avisar(textoError(e, 'No se pudo registrar lo que llegó del taller'), 'alerta')
      }
    })

  const confirmar = () => {
    // Primera vez: si entrega más de lo abonado, pedimos confirmación explícita
    if (exceso > 0 && !confirmandoExceso) {
      setConfirmandoExceso(true)
      return
    }
    void enviar(async () => {
      let r: ResultadoEntrega & { quedan: number; tl: number }
      try {
        const res = await ejecutar(() =>
          api.post<{ entrega: ResultadoEntrega; pedido: Pedido }>(`/pedidos/${seg(pedido.id)}/entregas`, {
            cantidades,
            nota: saldo > 0 ? 'Entrega parcial' : 'Entrega',
          }),
        )
        r = { ...res.entrega, quedan: porRetirar(res.pedido), tl: porSurtir(res.pedido) }
      } catch (e) {
        avisar(textoError(e, 'No se pudo registrar la entrega'), 'alerta')
        return
      }
      onCerrar()
      const { quedan, tl } = r
      avisar(
        `Se entregaron ${r.piezas} ${plural(r.piezas, 'prenda', 'prendas')} a ${pedido.alumno}${
          quedan ? ` · quedan ${quedan} pendientes${tl ? ` (${tl} en taller)` : ''}` : ' · pedido entregado completo'
        }`,
        r.faltantes.length ? 'alerta' : 'ok',
        {
          etiqueta: 'Deshacer',
          hacer: () => {
            ejecutar(() => api.delete(`/pedidos/${seg(pedido.id)}/entregas/${seg(r.entregaId)}`))
              .then(() => avisar('Entrega deshecha: las prendas regresaron al inventario'))
              .catch((e) => avisar(textoError(e, 'No se pudo deshacer la entrega'), 'alerta'))
          },
        },
      )
    })
  }

  return (
    <>
      {saldo > 0 && (
        <div className="flex gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          <Info className="size-5 shrink-0 text-amber-600" />
          <p>
            Este pedido todavía debe <b>{mxn2(saldo)}</b>. Marca solo las prendas que se lleva hoy; el resto queda{' '}
            <b>apartado por retirar</b>.
          </p>
        </div>
      )}

      <div className="mt-4 space-y-3">
        {pedido.items.map((it, k) => (
          <Renglon
            key={k}
            item={it}
            cantidad={cantidades[k]}
            existencia={itemInventarioDe(datos, pedido.escuela, it.prenda)?.stock[it.talla] ?? 0}
            onCambiar={(d) => cambiar(k, d)}
            onRecibir={(n) => recibir(k, n)}
          />
        ))}
      </div>

      {listasParaEntregar(pedido) > 0 && (
        <button
          type="button"
          onClick={() => cambiarCantidades(pedido.items.map(piezasListas))}
          className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-slate-100 font-bold text-slate-700 hover:bg-slate-200"
        >
          <ListChecks className="size-5" />
          Se lleva todo lo que hay en tienda
        </button>
      )}

      {historial.length > 0 && (
        <>
          <h3 className="mt-5 mb-2 flex items-center gap-1.5 text-sm font-bold tracking-wide text-slate-500 uppercase">
            <History className="size-4" />
            Historial de entregas
          </h3>
          <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200">
            {historial.map((ev) => (
              <div key={ev.id} className="p-3 text-sm">
                <p className="font-semibold text-slate-900">
                  {fFecha(ev.fecha)} · {fHora(ev.fecha)}
                  <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-500">{ev.nota}</span>
                </p>
                <p className="text-slate-600">{ev.items.map((x) => `${x.cantidad}× ${x.prenda} T${x.talla}`).join(', ')}</p>
              </div>
            ))}
          </div>
        </>
      )}

      {exceso > 0 && (
        <div
          role="alert"
          className={`mt-5 flex gap-2 rounded-xl border-2 p-3 text-sm ${
            confirmandoExceso ? 'border-red-400 bg-red-50 text-red-900' : 'border-amber-300 bg-amber-50 text-amber-900'
          }`}
        >
          <TriangleAlert className={`size-5 shrink-0 ${confirmandoExceso ? 'text-red-600' : 'text-amber-600'}`} />
          <div>
            <p className="font-bold">Estás entregando más de lo que el cliente ha pagado</p>
            <p className="mt-1">
              El cliente ha abonado <b>{mxn2(abonado)}</b>, pero con esta entrega se habrá llevado en total prendas por{' '}
              <b>{mxn2(abonado + exceso)}</b>. Quedaría debiendo <b>{mxn2(exceso)}</b> en mercancía que ya no estaría en la tienda.
            </p>
            <p className="mt-1">
              {confirmandoExceso
                ? '¿Confirmas que deseas entregarlas de todos modos? Esta decisión queda bajo tu responsabilidad.'
                : 'No es recomendable. Lo ideal es entregar solo prendas que ya estén cubiertas por sus abonos.'}
            </p>
          </div>
        </div>
      )}

      <div className="mt-5 grid grid-cols-5 gap-3">
        <button
          type="button"
          onClick={confirmandoExceso ? () => setConfirmandoExceso(false) : onCerrar}
          className="col-span-2 h-14 rounded-2xl border-2 border-slate-200 font-bold text-slate-600 hover:bg-slate-50"
        >
          {confirmandoExceso ? 'Revisar' : 'Cerrar'}
        </button>
        <button
          type="button"
          onClick={confirmar}
          disabled={!ahora || enviando}
          className={`col-span-3 flex h-14 items-center justify-center gap-2 rounded-2xl text-lg font-bold text-white disabled:opacity-40 ${
            confirmandoExceso ? 'bg-red-600 hover:bg-red-700' : 'bg-navy-700 hover:bg-navy-800'
          }`}
        >
          {confirmandoExceso ? <TriangleAlert className="size-5" /> : <PackageCheck className="size-5" />}
          {confirmandoExceso ? 'Sí, entregar de todos modos' : `Entregar${ahora ? ` ${ahora}` : ''}`}
        </button>
      </div>
      <p className="mt-2 text-center text-xs text-slate-500">Las prendas entregadas se descuentan del inventario en ese momento.</p>
    </>
  )
}

function Renglon({
  item: it,
  cantidad: n,
  existencia,
  onCambiar,
  onRecibir,
}: {
  item: ItemPedido
  cantidad: number
  existencia: number
  onCambiar(delta: number): void
  onRecibir(n: number): void
}) {
  const ls = piezasListas(it)
  const tl = piezasEnTaller(it)
  const nombre = (
    <>
      <b className="text-slate-900">{it.cantidad}×</b> {it.prenda}{' '}
      <span className="inline-block rounded-md bg-slate-100 px-1.5 text-xs font-bold text-navy-700">T{it.talla}</span>
    </>
  )

  if (pendientes(it) === 0) {
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-3">
        <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-emerald-100 text-emerald-700">
          <Check className="size-5" />
        </div>
        <div className="min-w-0">
          <p className="text-sm text-slate-700">{nombre}</p>
          <p className="text-xs font-bold text-emerald-700">Ya se la llevó</p>
        </div>
      </div>
    )
  }

  return (
    <div className={`rounded-2xl border-2 p-3 ${n > 0 ? 'border-navy-500 bg-navy-50/50' : 'border-slate-200'}`}>
      <p className="text-sm text-slate-700">{nombre}</p>
      <p className="mt-0.5 text-xs text-slate-500">
        Se llevó {it.entregadas} de {it.cantidad}
        {ls > 0 && (
          <>
            {' '}
            ·{' '}
            <b className="text-amber-700">
              {ls} {plural(ls, 'apartada', 'apartadas')} en tienda
            </b>
          </>
        )}
        {tl > 0 && (
          <>
            {' '}
            · <b className="text-purple-700">{tl} en taller</b>
          </>
        )}
      </p>

      {ls > 0 && (
        <>
          <div className="mt-2 flex items-center gap-2">
            <span className="flex-1 text-sm font-semibold text-slate-600">Se lleva hoy</span>
            <button
              type="button"
              onClick={() => onCambiar(-1)}
              disabled={n === 0}
              aria-label="Una menos"
              className="size-12 rounded-xl border-2 border-slate-200 bg-white text-2xl font-bold text-slate-700 disabled:opacity-30"
            >
              −
            </button>
            <span className="w-10 text-center text-2xl font-extrabold">{n}</span>
            <button
              type="button"
              onClick={() => onCambiar(1)}
              disabled={n >= ls}
              aria-label="Una más"
              className="size-12 rounded-xl bg-navy-700 text-2xl font-bold text-white disabled:opacity-30"
            >
              +
            </button>
          </div>
          {n > existencia && (
            <p className="mt-2 text-xs font-semibold text-red-600">
              Solo hay {existencia} en inventario de esta talla. Se entregará igual y el inventario quedará en 0; revisa tus existencias.
            </p>
          )}
        </>
      )}

      {tl > 0 && (
        <div className="mt-3 rounded-xl border border-purple-200 bg-purple-50 p-3">
          <p className="flex items-center gap-1.5 text-sm font-bold text-purple-900">
            <Scissors className="size-4" />
            {tl} por surtir · en taller
          </p>
          <div className={`mt-2 grid gap-2 ${tl > 1 ? 'grid-cols-2' : 'grid-cols-1'}`}>
            {tl > 1 && (
              <button
                type="button"
                onClick={() => onRecibir(1)}
                className="h-11 rounded-lg border-2 border-purple-300 bg-white text-sm font-bold text-purple-800 hover:bg-purple-50"
              >
                Llegó 1
              </button>
            )}
            <button
              type="button"
              onClick={() => onRecibir(tl)}
              className="flex h-11 items-center justify-center gap-1.5 rounded-lg bg-purple-600 text-sm font-bold text-white hover:bg-purple-700"
            >
              <Truck className="size-4" />
              {tl > 1 ? `Llegaron las ${tl}` : 'Ya llegó del taller'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
