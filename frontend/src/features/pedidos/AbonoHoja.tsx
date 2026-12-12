import { Check } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Hoja } from '../../components/Hoja'
import { NotaTaller, PreguntaLleva, SelectorMetodo } from '../../components/ui'
import { escuelaDe } from '../../domain/catalogo'
import type { ResultadoAbono } from '../../domain/operaciones'
import { listasParaEntregar, porSurtir, saldoPedido } from '../../domain/pedidos'
import type { MetodoPago, Pedido } from '../../domain/tipos'
import { api, seg, textoError } from '../../services/api'
import { useAviso, useDatos, useUi } from '../../store/contextos'
import { useEnvio } from '../../store/useEnvio'
import { mxn, mxn2, plural, r2 } from '../../utils/formato'

export function AbonoHoja({ pedidoId, onCerrar }: { pedidoId: string | null; onCerrar(): void }) {
  const { datos } = useDatos()
  const pedido = pedidoId ? datos.pedidos.find((p) => p.id === pedidoId) : undefined
  return (
    <Hoja abierta={!!pedido} onCerrar={onCerrar} titulo="Registrar abono">
      {pedido && <FormularioAbono key={pedido.id} pedido={pedido} onCerrar={onCerrar} />}
    </Hoja>
  )
}

function FormularioAbono({ pedido, onCerrar }: { pedido: Pedido; onCerrar(): void }) {
  const { ejecutar } = useDatos()
  const { enviando, enviar } = useEnvio()
  const { setRecibo } = useUi()
  const { avisar } = useAviso()
  const navegar = useNavigate()

  const [texto, setTexto] = useState('')
  const [metodo, setMetodo] = useState<MetodoPago>('Efectivo')
  const [seLleva, setSeLleva] = useState<boolean | null>(null)

  const saldo = saldoPedido(pedido)
  const monto = r2(Number.parseFloat(texto) || 0)
  const error =
    monto > saldo
      ? `El abono no puede ser mayor al saldo (${mxn2(saldo)}).`
      : texto !== '' && monto <= 0
        ? 'Escribe un monto mayor a $0.'
        : ''
  const nuevoSaldo = r2(Math.max(0, saldo - monto))
  const liquida = monto > 0 && !error && nuevoSaldo === 0
  const listas = listasParaEntregar(pedido)
  const enTaller = porSurtir(pedido)
  const debePreguntar = liquida && listas > 0
  const puedeRegistrar = monto > 0 && !error && (!debePreguntar || seLleva !== null)

  const rapidos = [100, 200, 500].filter((v) => v < saldo)

  const confirmar = () => {
    if (!puedeRegistrar) return
    void enviar(async () => {
      let r: ResultadoAbono
      try {
        r = await ejecutar(() =>
          api.post<ResultadoAbono>(`/pedidos/${seg(pedido.id)}/abonos`, { monto, metodo, seLleva: seLleva === true }),
        )
      } catch (e) {
        avisar(textoError(e, 'No se pudo registrar el abono'), 'alerta')
        return
      }
      let extra = ''
      let tipo: 'ok' | 'alerta' = 'ok'
      if (r.entrega) {
        extra = `. Liquidado: se entregaron ${r.entrega.piezas} ${plural(r.entrega.piezas, 'prenda', 'prendas')} y se descontaron del inventario`
        if (r.entrega.faltantes.length) {
          extra += ` (sin existencia suficiente: ${r.entrega.faltantes.join(', ')})`
          tipo = 'alerta'
        }
      } else if (debePreguntar) {
        extra = `. Liquidado: ${listas} ${plural(listas, 'prenda apartada', 'prendas apartadas')} por retirar`
      }
      if (r.liquidado && enTaller) extra += ` · ${enTaller} en taller`
      onCerrar()
      setRecibo({ pedidoId: pedido.id, folio: r.folio })
      avisar(`Abono de ${mxn2(monto)} registrado · ${r.folio}${extra}`, tipo)
      navegar('/recibo')
    })
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        confirmar()
      }}
    >
      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
        <p className="text-lg leading-tight font-bold text-slate-900">{pedido.alumno}</p>
        <p className="text-sm text-slate-500">
          {pedido.id} · {escuelaDe(pedido.escuela).corto} · {pedido.parentesco}: {pedido.tutor}
        </p>
        <div className="mt-3 flex items-end justify-between">
          <span className="text-sm font-semibold text-slate-600">Saldo actual</span>
          <span className="text-2xl font-extrabold text-red-600">{mxn2(saldo)}</span>
        </div>
      </div>

      <label htmlFor="monto-abono" className="mt-5 block text-sm font-bold text-slate-700">
        Monto del abono
      </label>
      <div className="relative mt-2">
        <span className="absolute top-1/2 left-4 -translate-y-1/2 text-3xl font-bold text-slate-400">$</span>
        <input
          id="monto-abono"
          type="number"
          inputMode="decimal"
          min="1"
          step="0.01"
          placeholder="0"
          autoFocus
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          className="h-16 w-full rounded-2xl border-2 border-slate-200 pr-4 pl-11 text-3xl font-extrabold text-slate-900 focus:border-navy-500 focus:outline-none"
        />
      </div>
      <div className="mt-3 grid grid-cols-4 gap-2">
        {rapidos.map((v) => (
          <button
            key={v}
            type="button"
            onClick={() => setTexto(String(v))}
            className="h-12 rounded-xl bg-slate-100 font-bold text-slate-700 hover:bg-slate-200"
          >
            {mxn(v)}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setTexto(String(saldo))}
          className="h-12 rounded-xl bg-emerald-100 font-bold text-emerald-800 hover:bg-emerald-200"
          style={{ gridColumn: `span ${4 - rapidos.length}` }}
        >
          Liquidar
        </button>
      </div>

      <p className="mt-5 text-sm font-bold text-slate-700">Forma de pago</p>
      <div className="mt-2">
        <SelectorMetodo valor={metodo} onCambio={setMetodo} />
      </div>

      <div className={`mt-5 flex items-center justify-between rounded-2xl p-4 ${liquida ? 'bg-emerald-50' : 'bg-amber-50'}`}>
        <span className={`text-sm font-bold ${liquida ? 'text-emerald-800' : 'text-amber-800'}`}>
          {liquida ? '¡Queda liquidado!' : 'Nuevo saldo'}
        </span>
        <span className={`text-2xl font-extrabold ${liquida ? 'text-emerald-700' : 'text-amber-700'}`}>
          {mxn2(error ? saldo : nuevoSaldo)}
        </span>
      </div>
      {error && <p className="mt-2 text-sm font-semibold text-red-600">{error}</p>}

      {debePreguntar && (
        <div className="mt-3">
          <PreguntaLleva piezas={listas} valor={seLleva} onCambio={setSeLleva} enTaller={enTaller} />
        </div>
      )}
      {liquida && !debePreguntar && <NotaTaller piezas={enTaller} />}

      <div className="mt-5 grid grid-cols-5 gap-3">
        <button
          type="button"
          onClick={onCerrar}
          className="col-span-2 h-14 rounded-2xl border-2 border-slate-200 font-bold text-slate-600 hover:bg-slate-50"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={!puedeRegistrar || enviando}
          className="col-span-3 flex h-14 items-center justify-center gap-2 rounded-2xl bg-navy-700 text-lg font-bold text-white hover:bg-navy-800 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Check className="size-6" />
          Registrar
        </button>
      </div>
    </form>
  )
}
