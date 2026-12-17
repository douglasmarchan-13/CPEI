import { Ban, Lock, RotateCcw, TriangleAlert, Undo2 } from 'lucide-react'
import { useState } from 'react'
import { useAuth } from '../../auth/sesion'
import { Hoja } from '../../components/Hoja'
import { escuelaDe } from '../../domain/catalogo'
import { abonadoPedido, abonosVigentes, porSurtir } from '../../domain/pedidos'
import type { Abono, Pedido } from '../../domain/tipos'
import { api, seg, textoError } from '../../services/api'
import { useAviso, useDatos } from '../../store/contextos'
import { useEnvio } from '../../store/useEnvio'
import { fCorta, fHora, mxn2, plural } from '../../utils/formato'

const MIN_MOTIVO = 5

/**
 * Anular un abono capturado por error o cancelar el pedido completo.
 * Nada se borra: queda la fecha y el motivo. Un vendedor solo corrige lo del turno de caja abierto;
 * lo que ya está en un corte cerrado lo corrige el gerente (y la caja de este turno lo resta como devolución).
 */
export function CorreccionesHoja({ pedidoId, onCerrar }: { pedidoId: string | null; onCerrar(): void }) {
  const { datos } = useDatos()
  const pedido = pedidoId ? datos.pedidos.find((p) => p.id === pedidoId) : undefined
  return (
    <Hoja abierta={!!pedido} onCerrar={onCerrar} titulo="Corregir pedido" subtitulo={pedido && `${pedido.id} · ${pedido.alumno}`}>
      {pedido && <Correcciones key={pedido.id} pedido={pedido} onCerrar={onCerrar} />}
    </Hoja>
  )
}

type Accion = { tipo: 'abono'; abono: Abono } | { tipo: 'pedido' } | null

function Correcciones({ pedido, onCerrar }: { pedido: Pedido; onCerrar(): void }) {
  const { datos, ejecutar } = useDatos()
  const { usuario } = useAuth()
  const { avisar } = useAviso()
  const { enviando, enviar } = useEnvio()
  const [accion, setAccion] = useState<Accion>(null)
  const [motivo, setMotivo] = useState('')

  const esGerente = usuario?.rol === 'gerente'
  const turnoDesde = datos.turnoDesde ? new Date(datos.turnoDesde).getTime() : null
  /** Ya se contó en un corte de caja cerrado */
  const enCorte = (fecha: string) => turnoDesde !== null && new Date(fecha).getTime() < turnoDesde

  const vigentes = abonosVigentes(pedido)
  const anulados = pedido.abonos.filter((a) => a.anulado)
  const devolver = abonadoPedido(pedido)
  const entregadas = pedido.items.reduce((s, i) => s + i.entregadas, 0)
  const pedidoEnCorte = enCorte(pedido.fecha) || vigentes.some((a) => enCorte(a.fecha))
  const puedeCancelar = !pedido.cancelado && entregadas === 0 && (esGerente || !pedidoEnCorte)
  const motivoValido = motivo.trim().length >= MIN_MOTIVO

  const elegir = (a: Accion) => {
    setAccion(a)
    setMotivo('')
  }

  const confirmar = () => {
    if (!accion || !motivoValido) return
    void enviar(async () => {
      try {
        if (accion.tipo === 'abono') {
          const a = accion.abono
          const r = await ejecutar(() =>
            api.post<{ enCorteCerrado: boolean }>(`/pedidos/${seg(pedido.id)}/abonos/${seg(a.folio)}/anular`, { motivo: motivo.trim() }),
          )
          avisar(
            `Recibo ${a.folio} anulado. Devuelve ${mxn2(a.monto)} al cliente (${a.metodo.toLowerCase()})` +
              (r.enCorteCerrado ? '. Se resta como devolución en el corte de este turno.' : '.'),
          )
        } else {
          const r = await ejecutar(() =>
            api.post<{ devolver: number; enTaller: number }>(`/pedidos/${seg(pedido.id)}/cancelar`, { motivo: motivo.trim() }),
          )
          let texto = `Pedido ${pedido.id} cancelado`
          if (r.devolver > 0) texto += `. Devuelve ${mxn2(r.devolver)} al cliente`
          if (r.enTaller > 0) {
            texto += `. Avisa al taller: ${r.enTaller} ${plural(r.enTaller, 'pieza ya no se necesita', 'piezas ya no se necesitan')}`
          }
          avisar(texto, r.enTaller > 0 ? 'alerta' : 'ok')
        }
        onCerrar()
      } catch (e) {
        avisar(textoError(e, accion.tipo === 'abono' ? 'No se pudo anular el abono' : 'No se pudo cancelar el pedido'), 'alerta')
      }
    })
  }

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
        <p>
          {escuelaDe(pedido.escuela).corto} · {pedido.parentesco}: {pedido.tutor} · levantado el {fCorta(pedido.fecha)}
        </p>
        {pedido.cancelado && (
          <p className="mt-2 font-semibold text-red-700">
            Cancelado el {fCorta(pedido.cancelado.fecha)}, {fHora(pedido.cancelado.fecha)} · {pedido.cancelado.motivo}
          </p>
        )}
      </div>

      {/* ---------- Abonos ---------- */}
      <section>
        <h3 className="text-sm font-bold text-slate-700">Abonos</h3>
        {pedido.abonos.length === 0 && <p className="mt-2 text-sm text-slate-500">Este pedido no tiene abonos.</p>}
        <ul className="mt-2 space-y-2">
          {vigentes.map((a) => {
            const cerrado = enCorte(a.fecha)
            const bloqueado = cerrado && !esGerente
            const elegido = accion?.tipo === 'abono' && accion.abono.folio === a.folio
            return (
              <li key={a.folio} className={`rounded-xl border p-3 ${elegido ? 'border-red-300 bg-red-50' : 'border-slate-200'}`}>
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0 text-sm">
                    <p className="font-bold text-slate-900">
                      {a.folio} · {mxn2(a.monto)}
                    </p>
                    <p className="text-slate-500">
                      {fCorta(a.fecha)}, {fHora(a.fecha)} · {a.metodo}
                      {cerrado && ' · en corte cerrado'}
                    </p>
                  </div>
                  {bloqueado ? (
                    <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-slate-400">
                      <Lock className="size-3.5" /> Solo gerente
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => elegir(elegido ? null : { tipo: 'abono', abono: a })}
                      className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl border-2 border-red-200 px-3 text-sm font-bold text-red-700 hover:bg-red-50"
                    >
                      <Undo2 className="size-4" /> {elegido ? 'No anular' : 'Anular'}
                    </button>
                  )}
                </div>
                {elegido && cerrado && (
                  <p className="mt-2 text-xs font-semibold text-red-800">
                    Este abono ya se contó en un corte cerrado: el corte de este turno lo restará como devolución.
                  </p>
                )}
              </li>
            )
          })}
          {anulados.map((a) => (
            <li key={a.folio} className="rounded-xl border border-dashed border-slate-200 p-3 text-sm">
              <p className="font-bold text-slate-400 line-through">
                {a.folio} · {mxn2(a.monto)} · {a.metodo}
              </p>
              <p className="text-slate-500">
                Anulado el {fCorta(a.anulado!.fecha)} · {a.anulado!.motivo}
              </p>
            </li>
          ))}
        </ul>
      </section>

      {/* ---------- Cancelar pedido ---------- */}
      {!pedido.cancelado && (
        <section>
          <h3 className="text-sm font-bold text-slate-700">Cancelar el pedido completo</h3>
          {entregadas > 0 ? (
            <p className="mt-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
              El cliente ya se llevó {entregadas} {plural(entregadas, 'prenda', 'prendas')}. Para cancelar, primero deshaz esas entregas en{' '}
              <b>Entregar prendas</b> (las prendas regresan al inventario).
            </p>
          ) : !puedeCancelar ? (
            <p className="mt-2 flex gap-2 rounded-xl bg-slate-50 p-3 text-sm text-slate-600">
              <Lock className="size-4 shrink-0" /> Este pedido o sus abonos ya están en un corte de caja cerrado. Pídele al gerente que lo
              cancele.
            </p>
          ) : (
            <button
              type="button"
              onClick={() => elegir(accion?.tipo === 'pedido' ? null : { tipo: 'pedido' })}
              className={`mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-xl border-2 font-bold ${
                accion?.tipo === 'pedido' ? 'border-red-300 bg-red-50 text-red-800' : 'border-slate-200 text-red-700 hover:bg-red-50'
              }`}
            >
              <Ban className="size-5" /> {accion?.tipo === 'pedido' ? 'No cancelar' : 'Cancelar pedido'}
            </button>
          )}
        </section>
      )}

      {/* ---------- Confirmación ---------- */}
      {accion && (
        <form
          className="space-y-3 rounded-2xl border-2 border-red-300 bg-red-50 p-4"
          onSubmit={(e) => {
            e.preventDefault()
            confirmar()
          }}
        >
          <p className="flex gap-2 text-sm font-semibold text-red-900">
            <TriangleAlert className="size-5 shrink-0 text-red-600" />
            {accion.tipo === 'abono'
              ? `Se anula el recibo ${accion.abono.folio}: devuélvele ${mxn2(accion.abono.monto)} al cliente (${accion.abono.metodo.toLowerCase()}).`
              : devolver > 0
                ? `Se cancela el pedido y se anulan ${vigentes.length} ${plural(vigentes.length, 'abono', 'abonos')}: devuélvele ${mxn2(devolver)} al cliente. Lo apartado regresa a disponible.`
                : 'Se cancela el pedido. Lo apartado regresa a disponible.'}
            {accion.tipo === 'pedido' && porSurtir(pedido) > 0 && ` Avisa al taller: ${porSurtir(pedido)} piezas ya no se necesitan.`}
          </p>
          <label className="block text-sm font-bold text-slate-700" htmlFor="motivo-correccion">
            Motivo (queda registrado)
          </label>
          <textarea
            id="motivo-correccion"
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            maxLength={300}
            rows={2}
            autoFocus
            placeholder={accion.tipo === 'abono' ? 'Ej. Se capturó dos veces' : 'Ej. El papá ya no quiere el uniforme'}
            className="w-full rounded-xl border-2 border-slate-200 bg-white p-3 text-base focus:border-navy-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={!motivoValido || enviando}
            className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-red-600 text-lg font-bold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <RotateCcw className="size-5" />
            {accion.tipo === 'abono' ? 'Anular abono' : 'Cancelar pedido'}
          </button>
        </form>
      )}
    </div>
  )
}
