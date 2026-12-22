import { Banknote, ChevronRight, Clock3, CreditCard, History, Lock, Printer, RefreshCw, Smartphone, Wallet } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Hoja } from '../../components/Hoja'
import { IconoWhatsApp, TarjetaStat, Vacio } from '../../components/ui'
import { enlaceWhatsApp, mensajeCorte } from '../../domain/whatsapp'
import { TIENDA } from '../../domain/catalogo'
import {
  efectivoDelSistema,
  textoPeriodo,
  type CorteDetalle,
  type CorteListado,
  type PorMetodo,
  type TurnoAbierto,
} from '../../domain/caja'
import { api, seg, textoError } from '../../services/api'
import { useDatos } from '../../store/contextos'
import { fCorta, fFecha, fHora, fTel, mxn, mxn2, plural } from '../../utils/formato'
import { CerrarCajaHoja } from './CerrarCajaHoja'
import { DetalleTurno, Diferencia } from './DetalleTurno'

/** Cierre de caja por turno: lo que se lleva vendido y cobrado, y los cortes anteriores */
export function CajaPage() {
  const { datos } = useDatos()
  const [turno, setTurno] = useState<TurnoAbierto | null>(null)
  const [cortes, setCortes] = useState<CorteListado[] | null>(null)
  const [error, setError] = useState('')
  const [cerrando, setCerrando] = useState(false)
  const [detalle, setDetalle] = useState<string | null>(null)
  const [cargando, setCargando] = useState(false)

  const cargar = useCallback(async () => {
    setCargando(true)
    try {
      const [t, l] = await Promise.all([api.get<TurnoAbierto>('/caja/actual'), api.get<{ cortes: CorteListado[] }>('/caja/cortes')])
      setTurno(t)
      setCortes(l.cortes)
      setError('')
    } catch (e) {
      setError(textoError(e, 'No se pudo cargar la caja'))
    } finally {
      setCargando(false)
    }
  }, [])

  // Se vuelve a cargar cuando cambian los datos (abono nuevo, entrega…)
  useEffect(() => {
    void cargar()
  }, [cargar, datos])

  const r = turno?.resumen

  return (
    <div className="space-y-5">
      {error && <p className="text-sm font-semibold text-red-600">{error}</p>}

      {/* ===== Turno abierto ===== */}
      <section className="rounded-3xl bg-navy-700 p-5 text-white shadow-sm md:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-navy-100 uppercase">
              <Clock3 className="size-4" /> Turno abierto
            </p>
            <p className="mt-1 text-3xl font-extrabold">{r ? mxn2(r.cobros.total) : '…'}</p>
            <p className="text-sm text-navy-100">
              {turno
                ? `cobrado desde ${fCorta(turno.desde)}, ${fHora(turno.desde)}${
                    turno.ultimoCorte ? ` (corte ${turno.ultimoCorte.folio} de ${turno.ultimoCorte.usuario})` : ''
                  }`
                : 'Cargando…'}
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void cargar()}
              aria-label="Actualizar"
              title="Actualizar"
              className="grid size-12 place-items-center rounded-2xl bg-white/10 hover:bg-white/20"
            >
              <RefreshCw className={`size-5 ${cargando ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => setCerrando(true)}
              disabled={!turno}
              className="flex h-12 items-center gap-2 rounded-2xl bg-white px-5 font-bold text-navy-800 shadow hover:bg-navy-50 disabled:opacity-60"
            >
              <Lock className="size-5" /> Cerrar caja
            </button>
          </div>
        </div>
      </section>

      {r && turno && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <TarjetaStat
            icono={Banknote}
            titulo="Efectivo"
            valor={mxn(r.cobros.efectivo)}
            nota={[
              `+ fondo ${mxn(turno.fondoInicial)}`,
              r.devoluciones?.efectivo ? `− devuelto ${mxn(r.devoluciones.efectivo)}` : '',
              r.pagosProveedor?.total ? `− proveedores ${mxn(r.pagosProveedor.total)}` : '',
              r.reintegros?.total ? `+ reintegros ${mxn(r.reintegros.total)}` : '',
              `= ${mxn(efectivoDelSistema(r, turno.fondoInicial))}`,
            ]
              .filter(Boolean)
              .join(' ')}
          />
          <TarjetaStat icono={Smartphone} titulo="Transferencias" valor={mxn(r.cobros.transferencia)} nota="según el sistema" />
          <TarjetaStat icono={CreditCard} titulo="Tarjeta" valor={mxn(r.cobros.tarjeta)} nota="según el sistema" />
          <TarjetaStat
            icono={Wallet}
            titulo="Pedidos nuevos"
            valor={mxn(r.ventas.importe)}
            nota={`${r.ventas.pedidos} ${plural(r.ventas.pedidos, 'pedido', 'pedidos')} · ${r.ventas.piezas} ${plural(r.ventas.piezas, 'pieza', 'piezas')}`}
          />
        </div>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)]">
        <section>
          <h2 className="mb-2 text-sm font-bold tracking-wide text-slate-500 uppercase">Lo que va del turno</h2>
          {r ? <DetalleTurno resumen={r} /> : <p className="text-sm text-slate-500">Cargando…</p>}
        </section>

        <section>
          <h2 className="mb-2 flex items-center gap-1.5 text-sm font-bold tracking-wide text-slate-500 uppercase">
            <History className="size-4" /> Cortes de los últimos 30 días
          </h2>
          <ul className="space-y-2">
            {cortes && !cortes.length && <Vacio icono={Lock} titulo="Sin cortes" texto="Al terminar tu turno, toca “Cerrar caja”." />}
            {cortes?.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => setDetalle(c.folio)}
                  className="flex w-full items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 text-left shadow-sm hover:border-slate-300"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-bold text-slate-900">
                      {c.usuario}
                      {c.turno && <span className="font-normal text-slate-500"> · {c.turno}</span>}
                    </span>
                    <span className="block text-xs text-slate-500">
                      {c.folio} · {textoPeriodo(c.desde, c.hasta)}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block font-extrabold text-slate-900">{mxn(c.cobrado)}</span>
                    <ResultadoCorte d={c.diferencia} />
                  </span>
                  <ChevronRight className="size-5 shrink-0 text-slate-300" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <CerrarCajaHoja
        turno={turno}
        abierta={cerrando}
        onCerrar={() => setCerrando(false)}
        onListo={(corte) => {
          setCerrando(false)
          if (corte) setDetalle(corte.folio)
          void cargar()
        }}
      />
      <DetalleCorteHoja folio={detalle} onCerrar={() => setDetalle(null)} />
    </div>
  )
}

/** Una etiqueta: "Cuadra", o la diferencia más importante */
function ResultadoCorte({ d }: { d: PorMetodo }) {
  const total = d.efectivo + d.transferencia + d.tarjeta
  if (d.efectivo === 0 && d.transferencia === 0 && d.tarjeta === 0) return <Diferencia valor={0} />
  return <Diferencia valor={d.efectivo !== 0 ? d.efectivo : total} />
}

function DetalleCorteHoja({ folio, onCerrar }: { folio: string | null; onCerrar(): void }) {
  const [c, setC] = useState<CorteDetalle | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    setC(null)
    setError('')
    if (!folio) return
    api
      .get<CorteDetalle>(`/caja/cortes/${seg(folio)}`)
      .then(setC)
      .catch((e: unknown) => setError(textoError(e, 'No se pudo cargar el corte')))
  }, [folio])

  return (
    <Hoja abierta={folio != null} onCerrar={onCerrar} titulo={`Corte ${folio ?? ''}`} subtitulo={c ? c.usuario : undefined} ancho="lg">
      {error && <p className="text-sm font-semibold text-red-600">{error}</p>}
      {!c && !error && <p className="text-sm text-slate-500">Cargando…</p>}
      {c && (
        <div className="space-y-4">
          <HojaCorte corte={c} />
          <EnviarCorte corte={c} />
          <button
            type="button"
            onClick={() => window.print()}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl border-2 border-slate-200 font-bold text-slate-700 hover:bg-slate-50"
          >
            <Printer className="size-5" /> Imprimir corte
          </button>
          <DetalleTurno resumen={c.resumen} />
        </div>
      )}
    </Hoja>
  )
}

/** Manda el corte por WhatsApp: al gerente (Mi tienda) o, si no hay número, al contacto que se elija */
function EnviarCorte({ corte }: { corte: CorteDetalle }) {
  const mensaje = mensajeCorte(corte)
  const tel = TIENDA.whatsappGerente
  return (
    <div className="space-y-2">
      <a
        href={enlaceWhatsApp(mensaje, tel || undefined)}
        target="_blank"
        rel="noopener noreferrer"
        className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-whatsapp text-lg font-bold text-white shadow-sm hover:bg-whatsapp-dark"
      >
        <IconoWhatsApp className="size-6" />
        {tel ? `Enviar al gerente (${fTel(tel)})` : 'Enviar por WhatsApp'}
      </a>
      {tel ? (
        <a
          href={enlaceWhatsApp(mensaje)}
          target="_blank"
          rel="noopener noreferrer"
          className="block text-center text-sm font-semibold text-whatsapp-dark hover:underline"
        >
          Elegir otro contacto
        </a>
      ) : (
        <p className="text-center text-xs text-slate-500">Para mandarlo directo al gerente, pon su WhatsApp en Mi tienda.</p>
      )}
    </div>
  )
}

/** Resumen del corte, también es lo que sale al imprimir */
function HojaCorte({ corte: c }: { corte: CorteDetalle }) {
  const filas: { etiqueta: string; m: keyof PorMetodo }[] = [
    { etiqueta: 'Efectivo', m: 'efectivo' },
    { etiqueta: 'Transferencias', m: 'transferencia' },
    { etiqueta: 'Tarjeta', m: 'tarjeta' },
  ]
  const inv = c.resumen.inventario
  return (
    <div id="ticket" className="rounded-2xl border border-slate-200 bg-white p-4 text-sm">
      <div className="text-center">
        <p className="font-extrabold text-slate-900">{TIENDA.nombre}</p>
        <p className="font-bold text-slate-700">
          Corte de caja {c.folio}
          {c.turno ? ` · ${c.turno}` : ''}
        </p>
        <p className="text-xs text-slate-500">
          {c.usuario} · {fFecha(c.hasta)}
          <br />
          {textoPeriodo(c.desde, c.hasta)}
        </p>
      </div>

      <table className="mt-3 w-full">
        <thead>
          <tr className="text-xs text-slate-500">
            <th className="py-1 text-left font-semibold" />
            <th className="py-1 text-right font-semibold">Sistema</th>
            <th className="py-1 text-right font-semibold">Contado</th>
            <th className="py-1 text-right font-semibold">Diferencia</th>
          </tr>
        </thead>
        <tbody>
          {filas.map((f) => (
            <tr key={f.m} className="border-t border-slate-100">
              <td className="py-1.5 font-semibold text-slate-800">{f.etiqueta}</td>
              <td className="py-1.5 text-right">{mxn2(c.esperado[f.m])}</td>
              <td className="py-1.5 text-right font-bold">{mxn2(c.declarado[f.m])}</td>
              <td className="py-1.5 text-right">
                <Diferencia valor={c.diferencia[f.m]} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <dl className="mt-3 space-y-1 border-t border-dashed border-slate-300 pt-3">
        <Linea etiqueta="Fondo inicial" valor={mxn2(c.fondoInicial)} />
        <Linea etiqueta="Cobrado en efectivo" valor={mxn2(c.resumen.cobros.efectivo)} />
        {!!c.resumen.devoluciones?.efectivo && (
          <Linea etiqueta="Devuelto a clientes (abonos anulados)" valor={`−${mxn2(c.resumen.devoluciones.efectivo)}`} />
        )}
        {!!c.resumen.pagosProveedor?.total && (
          <Linea etiqueta="Pagos a proveedores con efectivo de la caja" valor={`−${mxn2(c.resumen.pagosProveedor.total)}`} />
        )}
        {!!c.resumen.reintegros?.total && (
          <Linea etiqueta="Reintegros (pagos a proveedores anulados)" valor={`+${mxn2(c.resumen.reintegros.total)}`} />
        )}
        {c.salidas.map((s, i) => (
          <Linea key={i} etiqueta={`Salida: ${s.concepto}`} valor={`−${mxn2(s.monto)}`} />
        ))}
        <Linea etiqueta="Efectivo entregado" valor={mxn2(c.retiro)} fuerte />
        <Linea etiqueta="Fondo que se queda" valor={mxn2(c.fondoSiguiente)} fuerte />
      </dl>

      <dl className="mt-3 space-y-1 border-t border-dashed border-slate-300 pt-3">
        <Linea etiqueta="Total cobrado" valor={`${mxn2(c.resumen.cobros.total)} (${c.resumen.cobros.cantidad})`} />
        <Linea etiqueta="Pedidos nuevos" valor={`${mxn2(c.resumen.ventas.importe)} (${c.resumen.ventas.pedidos})`} />
        <Linea etiqueta="Piezas que entraron" valor={String(inv.compra + inv.taller + inv.otraEntrada + inv.devolucion)} />
        <Linea etiqueta="Piezas entregadas" valor={String(-inv.entrega)} />
        {(inv.ajusteMas !== 0 || inv.ajusteMenos !== 0) && (
          <Linea etiqueta="Ajustes de inventario" valor={`+${inv.ajusteMas} / ${inv.ajusteMenos}`} />
        )}
      </dl>

      {c.notasInventario && (
        <div className="mt-3 border-t border-dashed border-slate-300 pt-3">
          <p className="text-xs font-bold text-slate-500 uppercase">Inventario (reportado)</p>
          <p className="whitespace-pre-wrap text-slate-800">{c.notasInventario}</p>
        </div>
      )}
      {c.observaciones && (
        <div className="mt-3 border-t border-dashed border-slate-300 pt-3">
          <p className="text-xs font-bold text-slate-500 uppercase">Observaciones</p>
          <p className="whitespace-pre-wrap text-slate-800">{c.observaciones}</p>
        </div>
      )}

      <div className="mt-8 hidden grid-cols-2 gap-6 text-center text-xs text-slate-600 print:grid">
        <p className="border-t border-slate-400 pt-1">Entrega: {c.usuario}</p>
        <p className="border-t border-slate-400 pt-1">Recibe</p>
      </div>
    </div>
  )
}

function Linea({ etiqueta, valor, fuerte }: { etiqueta: string; valor: string; fuerte?: boolean }) {
  return (
    <div className={`flex justify-between gap-3 ${fuerte ? 'font-bold text-slate-900' : 'text-slate-700'}`}>
      <dt className="min-w-0 truncate">{etiqueta}</dt>
      <dd className="shrink-0">{valor}</dd>
    </div>
  )
}
