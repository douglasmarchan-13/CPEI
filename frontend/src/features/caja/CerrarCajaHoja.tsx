import { Boxes, Plus, Trash2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Hoja } from '../../components/Hoja'
import { Campo, Segmentado, claseInput } from '../../components/ui'
import { TURNOS, cuadrarCaja, devueltoEnTurno, textoPeriodo, turnoSugerido, type CorteDetalle, type TurnoAbierto } from '../../domain/caja'
import { ApiError, api, textoError } from '../../services/api'
import { useAviso } from '../../store/contextos'
import { useEnvio } from '../../store/useEnvio'
import { mxn2, r2 } from '../../utils/formato'
import { Diferencia } from './DetalleTurno'

interface Props {
  turno: TurnoAbierto | null
  abierta: boolean
  onCerrar(): void
  /** Se cerró la caja (o alguien más la cerró): hay que recargar */
  onListo(corte: CorteDetalle | null): void
}

export function CerrarCajaHoja({ turno, abierta, onCerrar, onListo }: Props) {
  return (
    <Hoja
      abierta={abierta && !!turno}
      onCerrar={onCerrar}
      titulo="Cerrar caja"
      subtitulo={turno ? `Turno: ${textoPeriodo(turno.desde, turno.hasta)}` : undefined}
      ancho="lg"
    >
      {turno && <Formulario key={turno.desde} turno={turno} onCerrar={onCerrar} onListo={onListo} />}
    </Hoja>
  )
}

const num = (t: string) => r2(Number.parseFloat(t) || 0)

function InputDinero({ id, valor, onCambio, autoFocus }: { id?: string; valor: string; onCambio(v: string): void; autoFocus?: boolean }) {
  return (
    <div className="relative">
      <span className="absolute top-1/2 left-4 -translate-y-1/2 text-xl font-bold text-slate-400">$</span>
      <input
        id={id}
        type="number"
        inputMode="decimal"
        min="0"
        step="0.01"
        placeholder="0"
        autoFocus={autoFocus}
        value={valor}
        onChange={(e) => onCambio(e.target.value)}
        className={`${claseInput} pl-9 text-xl font-extrabold`}
      />
    </div>
  )
}

function Paso({ n, titulo, children, nota }: { n: number; titulo: string; children: ReactNode; nota?: ReactNode }) {
  return (
    <section className="rounded-2xl border border-slate-200 p-4">
      <h3 className="flex items-center gap-2 font-extrabold text-slate-900">
        <span className="grid size-7 place-items-center rounded-full bg-navy-700 text-sm text-white">{n}</span>
        {titulo}
      </h3>
      {nota && <p className="mt-1 text-sm text-slate-500">{nota}</p>}
      <div className="mt-3 space-y-3">{children}</div>
    </section>
  )
}

function Formulario({ turno, onCerrar, onListo }: { turno: TurnoAbierto; onCerrar(): void; onListo(c: CorteDetalle | null): void }) {
  const { avisar } = useAviso()
  const { enviando, enviar } = useEnvio()
  const r = turno.resumen

  const [nombreTurno, setNombreTurno] = useState<string>(turnoSugerido())
  const [fondoTexto, setFondoTexto] = useState(turno.fondoEditable ? '' : String(turno.fondoInicial))
  const [efectivo, setEfectivo] = useState('')
  const [transferencia, setTransferencia] = useState('')
  const [tarjeta, setTarjeta] = useState('')
  const [salidas, setSalidas] = useState<{ concepto: string; monto: string }[]>([])
  const [fondoSiguienteTexto, setFondoSiguienteTexto] = useState<string | null>(null)
  const [notasInventario, setNotasInventario] = useState('')
  const [observaciones, setObservaciones] = useState('')

  const fondoInicial = turno.fondoEditable ? num(fondoTexto) : turno.fondoInicial
  const salidasValidas = salidas.map((s) => ({ concepto: s.concepto.trim(), monto: num(s.monto) })).filter((s) => s.monto > 0)
  // Por defecto se deja el mismo fondo con que se empezó
  const fondoSiguiente = fondoSiguienteTexto === null ? Math.min(fondoInicial, num(efectivo)) : num(fondoSiguienteTexto)

  const dev = devueltoEnTurno(r)
  const c = cuadrarCaja(r, {
    fondoInicial,
    efectivo: num(efectivo),
    transferencia: num(transferencia),
    tarjeta: num(tarjeta),
    salidas: salidasValidas,
    fondoSiguiente,
  })

  const contado = efectivo !== ''
  const errores = [
    !contado && 'Escribe el efectivo que contaste (aunque sea $0).',
    salidas.some((s) => num(s.monto) > 0 && !s.concepto.trim()) && 'Escribe en qué se usó cada salida de efectivo.',
    fondoSiguiente > num(efectivo) && 'El fondo que dejas no puede ser mayor al efectivo que contaste.',
    contado && !c.cuadra && !observaciones.trim() && 'La caja no cuadra: explica la diferencia en Observaciones.',
  ].filter((e): e is string => !!e)

  const cerrar = () => {
    if (errores.length) {
      avisar(errores[0], 'alerta')
      return
    }
    void enviar(async () => {
      try {
        const corte = await api.post<CorteDetalle>('/caja/cortes', {
          desde: turno.desde,
          turno: nombreTurno,
          fondoInicial,
          efectivo: num(efectivo),
          transferencia: num(transferencia),
          tarjeta: num(tarjeta),
          salidas: salidasValidas,
          fondoSiguiente,
          notasInventario,
          observaciones,
        })
        avisar(`Caja cerrada · ${corte.folio}`)
        onListo(corte)
      } catch (e) {
        avisar(textoError(e, 'No se pudo cerrar la caja'), 'alerta')
        // Alguien más cerró la caja: hay que recargar el turno
        if (e instanceof ApiError && e.status === 409) onListo(null)
      }
    })
  }

  const inv = r.inventario
  const cambiosInventario = inv.lista.length

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault()
        cerrar()
      }}
    >
      <Segmentado valor={nombreTurno} onCambio={setNombreTurno} opciones={TURNOS.map((t) => ({ valor: t, etiqueta: t }))} />

      <Paso
        n={1}
        titulo="Fondo de caja"
        nota={
          turno.fondoEditable
            ? 'Es el primer corte: escribe con cuánto efectivo empezó la caja (cambio).'
            : `Lo dejó ${turno.ultimoCorte?.usuario} en el corte ${turno.ultimoCorte?.folio}.`
        }
      >
        {turno.fondoEditable ? (
          <InputDinero valor={fondoTexto} onCambio={setFondoTexto} />
        ) : (
          <p className="text-2xl font-extrabold text-slate-900">{mxn2(turno.fondoInicial)}</p>
        )}
      </Paso>

      <Paso
        n={2}
        titulo="Salidas de efectivo"
        nota="Gastos que hiciste con dinero de la caja (agua, papelería…). Los pagos a proveedores se registran en Proveedores."
      >
        {!!(r.pagosProveedor?.cantidad || r.reintegros?.cantidad) && (
          <div className="rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
            <p className="font-bold">Ya se restan solos (registrados en Proveedores):</p>
            <ul className="mt-1 space-y-0.5">
              {r.pagosProveedor?.lista.map((p, i) => (
                <li key={`p${i}`} className="flex justify-between gap-3">
                  <span className="truncate">
                    Pago a {p.proveedor} ({p.cuenta})
                  </span>
                  <span className="shrink-0 font-semibold">−{mxn2(p.monto)}</span>
                </li>
              ))}
              {r.reintegros?.lista.map((p, i) => (
                <li key={`r${i}`} className="flex justify-between gap-3">
                  <span className="truncate">
                    Regresó: pago anulado a {p.proveedor} ({p.cuenta})
                  </span>
                  <span className="shrink-0 font-semibold">+{mxn2(p.monto)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {salidas.map((s, i) => (
          <div key={i} className="flex gap-2">
            <input
              value={s.concepto}
              onChange={(e) => setSalidas(salidas.map((x, k) => (k === i ? { ...x, concepto: e.target.value } : x)))}
              placeholder="Concepto"
              maxLength={120}
              className={`${claseInput} min-w-0 flex-1`}
            />
            <div className="w-32 shrink-0">
              <InputDinero valor={s.monto} onCambio={(v) => setSalidas(salidas.map((x, k) => (k === i ? { ...x, monto: v } : x)))} />
            </div>
            <button
              type="button"
              onClick={() => setSalidas(salidas.filter((_, k) => k !== i))}
              aria-label="Quitar salida"
              className="grid size-14 shrink-0 place-items-center rounded-2xl border-2 border-slate-200 text-slate-500 hover:text-red-600"
            >
              <Trash2 className="size-5" />
            </button>
          </div>
        ))}
        <button
          type="button"
          onClick={() => setSalidas([...salidas, { concepto: '', monto: '' }])}
          className="flex h-11 items-center gap-2 rounded-xl border-2 border-dashed border-slate-300 px-4 text-sm font-bold text-slate-600 hover:border-slate-400"
        >
          <Plus className="size-4" /> Agregar salida
        </button>
        {c.totalSalidas > 0 && <p className="text-sm font-semibold text-slate-700">Total de salidas: {mxn2(c.totalSalidas)}</p>}
      </Paso>

      <Paso n={3} titulo="¿Cuánto dinero tienes?" nota="Cuenta el efectivo (con el fondo) y revisa la app del banco y la terminal.">
        <FilaConteo
          etiqueta="Efectivo en caja"
          ayuda={`Fondo ${mxn2(fondoInicial)} + cobrado ${mxn2(r.cobros.efectivo)}${dev.efectivo ? ` − devuelto ${mxn2(dev.efectivo)}` : ''}${c.pagosProveedor ? ` − proveedores ${mxn2(c.pagosProveedor)}` : ''}${c.reintegros ? ` + reintegros ${mxn2(c.reintegros)}` : ''}${c.totalSalidas ? ` − salidas ${mxn2(c.totalSalidas)}` : ''}`}
          esperado={c.esperado.efectivo}
          diferencia={contado ? c.diferencia.efectivo : null}
        >
          <InputDinero id="efectivo-caja" valor={efectivo} onCambio={setEfectivo} autoFocus />
        </FilaConteo>
        <FilaConteo
          etiqueta="Transferencias"
          ayuda={dev.transferencia ? `Cobrado ${mxn2(r.cobros.transferencia)} − devuelto ${mxn2(dev.transferencia)}` : undefined}
          esperado={c.esperado.transferencia}
          diferencia={transferencia !== '' || c.esperado.transferencia === 0 ? c.diferencia.transferencia : null}
        >
          <InputDinero valor={transferencia} onCambio={setTransferencia} />
        </FilaConteo>
        <FilaConteo
          etiqueta="Tarjeta (terminal)"
          ayuda={dev.tarjeta ? `Cobrado ${mxn2(r.cobros.tarjeta)} − devuelto ${mxn2(dev.tarjeta)}` : undefined}
          esperado={c.esperado.tarjeta}
          diferencia={tarjeta !== '' || c.esperado.tarjeta === 0 ? c.diferencia.tarjeta : null}
        >
          <InputDinero valor={tarjeta} onCambio={setTarjeta} />
        </FilaConteo>
      </Paso>

      <Paso n={4} titulo="Fondo que dejas en caja" nota="El efectivo que se queda para el siguiente turno; el resto se entrega.">
        <InputDinero valor={fondoSiguienteTexto ?? String(fondoSiguiente)} onCambio={setFondoSiguienteTexto} />
        {contado && (
          <p className="rounded-xl bg-navy-50 p-3 text-sm text-navy-900">
            Entregas <b>{mxn2(c.retiro)}</b> en efectivo y dejas <b>{mxn2(fondoSiguiente)}</b> de fondo.
          </p>
        )}
      </Paso>

      <Paso n={5} titulo="Inventario del turno">
        <p className="flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
          <Boxes className="mt-0.5 size-4 shrink-0 text-navy-600" />
          {cambiosInventario ? (
            <span>
              El sistema registró {cambiosInventario} {cambiosInventario === 1 ? 'movimiento' : 'movimientos'}:{' '}
              {[
                inv.compra && `${inv.compra} piezas por compras`,
                inv.taller && `${inv.taller} del taller`,
                -inv.entrega && `${-inv.entrega} entregadas a clientes`,
                (inv.ajusteMas || inv.ajusteMenos) && `ajustes ${inv.ajusteMas ? `+${inv.ajusteMas}` : ''} ${inv.ajusteMenos || ''}`.trim(),
              ]
                .filter(Boolean)
                .join(' · ')}
              . El detalle está abajo de esta ventana, en la pantalla de Caja.
            </span>
          ) : (
            <span>El sistema no registró movimientos de inventario en este turno.</span>
          )}
        </p>
        <Campo etiqueta="¿Hubo algo que no registraste? (mercancía que llegó, prendas dañadas, préstamos…)">
          <textarea
            value={notasInventario}
            onChange={(e) => setNotasInventario(e.target.value)}
            rows={3}
            maxLength={2000}
            placeholder="Ej. Llegaron 10 playeras T8 del taller sin registrar"
            className="w-full rounded-2xl border-2 border-slate-200 bg-white p-3 text-base focus:border-navy-500 focus:outline-none"
          />
        </Campo>
      </Paso>

      <Campo etiqueta={contado && !c.cuadra ? 'Observaciones (explica la diferencia)' : 'Observaciones'}>
        <textarea
          value={observaciones}
          onChange={(e) => setObservaciones(e.target.value)}
          rows={2}
          maxLength={2000}
          className="w-full rounded-2xl border-2 border-slate-200 bg-white p-3 text-base focus:border-navy-500 focus:outline-none"
        />
      </Campo>

      <div className="sticky bottom-0 -mx-5 space-y-2 border-t border-slate-200 bg-white px-5 pt-3 pb-1 md:-mx-6 md:px-6">
        {contado && (
          <div className="flex items-center justify-between text-sm">
            <span className="font-semibold text-slate-600">Resultado</span>
            {c.cuadra ? (
              <Diferencia valor={0} />
            ) : (
              <span className="flex flex-wrap justify-end gap-1">
                {c.diferencia.efectivo !== 0 && <Diferencia valor={c.diferencia.efectivo} />}
                {c.diferencia.transferencia !== 0 && <Diferencia valor={c.diferencia.transferencia} />}
                {c.diferencia.tarjeta !== 0 && <Diferencia valor={c.diferencia.tarjeta} />}
              </span>
            )}
          </div>
        )}
        <div className="grid grid-cols-[1fr_2fr] gap-2">
          <button
            type="button"
            onClick={onCerrar}
            className="h-14 rounded-2xl border-2 border-slate-200 font-bold text-slate-700 hover:bg-slate-50"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={enviando}
            className="h-14 rounded-2xl bg-navy-700 font-bold text-white hover:bg-navy-800 disabled:opacity-60"
          >
            {enviando ? 'Cerrando…' : 'Cerrar caja'}
          </button>
        </div>
      </div>
    </form>
  )
}

function FilaConteo({
  etiqueta,
  ayuda,
  esperado,
  diferencia,
  children,
}: {
  etiqueta: string
  ayuda?: string
  esperado: number
  diferencia: number | null
  children: ReactNode
}) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="text-sm font-bold text-slate-700">{etiqueta}</span>
        {diferencia !== null && <Diferencia valor={diferencia} />}
      </div>
      {children}
      <p className="mt-1 text-xs text-slate-500">
        Sistema: <b>{mxn2(esperado)}</b>
        {ayuda ? ` (${ayuda})` : ''}
      </p>
    </div>
  )
}
