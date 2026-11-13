import { Info, Package, Plus, Save, Scissors, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { Hoja } from '../../components/Hoja'
import { Campo, IconoPrenda, NotaTaller, PreguntaLleva, SelectorMetodo, claseInput } from '../../components/ui'
import { ESCUELAS, GRADOS, PARENTESCOS, TALLAS, precioDe } from '../../domain/catalogo'
import { disponible } from '../../domain/inventario'
import { crearPedido, planearLineas, type LineaNueva } from '../../domain/operaciones'
import type { EscuelaId, MetodoPago, Talla } from '../../domain/tipos'
import { useAviso, useDatos, useUi } from '../../store/contextos'
import { mxn, mxn2, plural, r2, soloDigitos } from '../../utils/formato'

export function NuevoPedidoHoja({ abierta, onCerrar }: { abierta: boolean; onCerrar(): void }) {
  return (
    <Hoja abierta={abierta} onCerrar={onCerrar} titulo="Nuevo pedido" ancho="lg">
      {abierta && <FormularioPedido onCerrar={onCerrar} />}
    </Hoja>
  )
}

function Paso({ n, titulo }: { n: number; titulo: string }) {
  return (
    <div className="mt-6 mb-3 flex items-center gap-2 first:mt-0">
      <span className="grid size-7 place-items-center rounded-full bg-navy-700 text-sm font-bold text-white">{n}</span>
      <h3 className="font-extrabold text-slate-900">{titulo}</h3>
    </div>
  )
}

function FormularioPedido({ onCerrar }: { onCerrar(): void }) {
  const { datos, actualizar } = useDatos()
  const ui = useUi()
  const { avisar } = useAviso()
  const navegar = useNavigate()

  const [alumno, setAlumno] = useState('')
  const [grado, setGrado] = useState<string>('1° primaria')
  const [tutor, setTutor] = useState('')
  const [parentesco, setParentesco] = useState<string>('Mamá')
  const [tel, setTel] = useState('')
  const [escuela, setEscuela] = useState<EscuelaId>(ui.escuela === 'todas' ? 'bj' : ui.escuela)
  const [lineas, setLineas] = useState<LineaNueva[]>([])
  const [prendaSel, setPrendaSel] = useState<string | null>(null)
  const [talla, setTalla] = useState<Talla | null>(null)
  const [cantidad, setCantidad] = useState(1)
  const [anticipoTxt, setAnticipoTxt] = useState('')
  const [metodo, setMetodo] = useState<MetodoPago>('Efectivo')
  const [seLleva, setSeLleva] = useState<boolean | null>(null)
  const [error, setError] = useState('')

  const inventario = datos.inventario.filter((i) => i.escuela === escuela)
  const sel = inventario.find((i) => i.prenda === prendaSel)
  const planeadas = useMemo(() => planearLineas(datos, escuela, lineas), [datos, escuela, lineas])

  const enCarrito = (t: Talla) => lineas.filter((l) => l.prenda === prendaSel && l.talla === t).reduce((s, l) => s + l.cantidad, 0)
  const libre = (t: Talla) => (sel ? Math.max(0, disponible(datos, sel, t) - enCarrito(t)) : 0)
  const libreSel = talla != null ? libre(talla) : null

  const total = r2(planeadas.reduce((s, l) => s + l.cantidad * l.precioUnitario, 0))
  const anticipo = r2(Number.parseFloat(anticipoTxt) || 0)
  const resta = r2(Math.max(0, total - anticipo))
  const enTaller = planeadas.reduce((s, l) => s + l.enTaller, 0)
  const enTienda = planeadas.reduce((s, l) => s + l.cantidad - l.enTaller, 0)
  const pagaTodo = total > 0 && anticipo >= total

  const cambiarEscuela = (id: EscuelaId) => {
    if (id === escuela) return
    if (lineas.length) avisar('Cambiaste de escuela: se quitaron las prendas agregadas.', 'alerta')
    setEscuela(id)
    setLineas([])
    setPrendaSel(null)
    setTalla(null)
    setCantidad(1)
  }

  const agregar = () => {
    if (!sel || talla == null) return
    setLineas((ls) => {
      const ya = ls.find((l) => l.prenda === sel.prenda && l.talla === talla)
      return ya
        ? ls.map((l) => (l === ya ? { ...l, cantidad: l.cantidad + cantidad } : l))
        : [...ls, { prenda: sel.prenda, talla, cantidad }]
    })
    setTalla(null)
    setCantidad(1)
  }

  const guardar = () => {
    const telefono = soloDigitos(tel)
    const err = !alumno.trim()
      ? 'Escribe el nombre del alumno(a).'
      : !tutor.trim()
        ? 'Escribe el nombre de quien encarga.'
        : telefono.length !== 10
          ? 'El WhatsApp debe tener 10 dígitos.'
          : !lineas.length
            ? 'Agrega al menos una prenda.'
            : anticipo > total
              ? `El anticipo no puede ser mayor al total (${mxn2(total)}).`
              : pagaTodo && enTienda > 0 && seLleva === null
                ? 'Indica si el cliente se lleva las prendas ahora.'
                : ''
    setError(err)
    if (err) return

    const r = actualizar((d) =>
      crearPedido(d, { alumno, tutor, parentesco, tel: telefono, escuela, grado, lineas, anticipo, metodo, seLleva: seLleva === true }),
    )
    onCerrar()
    if (ui.escuela !== 'todas' && ui.escuela !== escuela) ui.setEscuela('todas')
    window.scrollTo({ top: 0, behavior: 'smooth' })
    avisar(
      `Pedido ${r.pedidoId} de ${alumno.trim()} creado${r.porSurtir ? ` · ${r.porSurtir} ${plural(r.porSurtir, 'pieza', 'piezas')} por surtir en taller` : ''}`,
      'ok',
      r.folio
        ? {
            etiqueta: 'Ver recibo',
            hacer: () => {
              ui.setRecibo({ pedidoId: r.pedidoId, folio: r.folio as string })
              navegar('/recibo')
            },
          }
        : undefined,
    )
  }

  return (
    <div className="md:grid md:grid-cols-2 md:gap-x-6">
      {/* ===== Columna 1: alumno y escuela ===== */}
      <div>
        <Paso n={1} titulo="Alumno y tutor" />
        <div className="space-y-3">
          <Campo etiqueta="Nombre del alumno(a)">
            <input
              className={claseInput}
              value={alumno}
              onChange={(e) => setAlumno(e.target.value)}
              placeholder="Ej. Andrea Pérez Gómez"
              autoComplete="off"
              autoFocus
            />
          </Campo>
          <Campo etiqueta="Grado">
            <select className={claseInput} value={grado} onChange={(e) => setGrado(e.target.value)}>
              {GRADOS.map((g) => (
                <option key={g}>{g}</option>
              ))}
            </select>
          </Campo>
          <Campo etiqueta="Nombre de quien encarga">
            <input
              className={claseInput}
              value={tutor}
              onChange={(e) => setTutor(e.target.value)}
              placeholder="Ej. Claudia Gómez"
              autoComplete="off"
            />
          </Campo>
          <div className="flex flex-wrap gap-2">
            {PARENTESCOS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setParentesco(p)}
                className={`h-11 rounded-full border-2 px-4 text-sm font-bold ${parentesco === p ? 'border-navy-600 bg-navy-700 text-white' : 'border-slate-200 text-slate-600 hover:border-slate-300'}`}
              >
                {p}
              </button>
            ))}
          </div>
          <Campo etiqueta="WhatsApp (10 dígitos)">
            <input
              className={claseInput}
              type="tel"
              inputMode="numeric"
              maxLength={14}
              value={tel}
              onChange={(e) => setTel(e.target.value)}
              placeholder="442 123 4567"
            />
          </Campo>
        </div>

        <Paso n={2} titulo="Escuela" />
        <div className="grid grid-cols-2 gap-2">
          {ESCUELAS.map((e) => (
            <button
              key={e.id}
              type="button"
              onClick={() => cambiarEscuela(e.id)}
              className={`flex h-14 items-center gap-2 rounded-xl border-2 px-3 text-left text-sm font-bold ${escuela === e.id ? 'border-navy-600 bg-navy-50 text-navy-700' : 'border-slate-200 text-slate-700 hover:border-slate-300'}`}
            >
              <span className={`size-3 shrink-0 rounded-full ${e.punto}`} />
              <span className="leading-tight">{e.corto}</span>
            </button>
          ))}
        </div>
      </div>

      {/* ===== Columna 2: prendas y resumen ===== */}
      <div>
        <Paso n={3} titulo="Prendas" />
        <p className="mb-1.5 text-sm font-bold text-slate-700">Elige la prenda</p>
        <div className="space-y-2">
          {inventario.map((i) => (
            <button
              key={i.id}
              type="button"
              onClick={() => {
                setPrendaSel(i.prenda)
                setTalla(null)
                setCantidad(1)
              }}
              className={`flex h-14 w-full items-center gap-3 rounded-xl border-2 px-3 text-left text-sm font-semibold ${prendaSel === i.prenda ? 'border-navy-600 bg-navy-50 text-navy-700' : 'border-slate-200 text-slate-700 hover:border-slate-300'}`}
            >
              <IconoPrenda prenda={i.prenda} className="size-5 shrink-0" />
              <span className="flex-1 leading-tight">{i.prenda}</span>
              <span className="text-right text-xs leading-tight font-bold">
                desde
                <br />
                {mxn(precioDe(i, TALLAS[0]))}
              </span>
            </button>
          ))}
        </div>

        {sel && (
          <>
            <p className="mt-4 mb-1.5 text-sm font-bold text-slate-700">
              Talla <span className="font-normal text-slate-500">(precio y piezas disponibles)</span>
            </p>
            <div className="grid grid-cols-3 gap-1.5">
              {TALLAS.map((t) => {
                const s = libre(t)
                const activa = talla === t
                const cls = activa
                  ? 'border-navy-700 bg-navy-700 text-white'
                  : s === 0
                    ? 'border-purple-200 bg-purple-50 text-slate-800'
                    : s <= 3
                      ? 'border-orange-200 bg-orange-50 text-slate-800'
                      : 'border-slate-200 text-slate-800 hover:border-slate-300'
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTalla(t)}
                    className={`flex h-[72px] flex-col items-center justify-center rounded-xl border-2 ${cls}`}
                  >
                    <span className="text-lg leading-none font-extrabold">T{t}</span>
                    <span className={`mt-0.5 text-sm font-bold ${activa ? '' : 'text-navy-700'}`}>{mxn(precioDe(sel, t))}</span>
                    {s === 0 ? (
                      <span className={`text-[10px] font-bold ${activa ? 'text-purple-200' : 'text-purple-700'}`}>Agotada · a taller</span>
                    ) : (
                      <span className={`text-[10px] font-bold ${activa ? 'text-navy-100' : 'text-slate-500'}`}>
                        {s} {plural(s, 'disponible', 'disponibles')}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>

            <p className="mt-4 mb-1.5 text-sm font-bold text-slate-700">Cantidad</p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCantidad((c) => Math.max(1, c - 1))}
                className="h-14 w-12 rounded-xl border-2 border-slate-200 text-2xl font-bold text-slate-700"
              >
                −
              </button>
              <span className="w-10 text-center text-2xl font-extrabold">{cantidad}</span>
              <button
                type="button"
                onClick={() => setCantidad((c) => c + 1)}
                className="h-14 w-12 rounded-xl border-2 border-slate-200 text-2xl font-bold text-slate-700"
              >
                +
              </button>
              <button
                type="button"
                onClick={agregar}
                disabled={talla == null}
                className="flex h-14 flex-1 items-center justify-center gap-1.5 rounded-xl bg-navy-700 font-bold text-white hover:bg-navy-800 disabled:opacity-40"
              >
                <Plus className="size-5" />
                Agregar {mxn(precioDe(sel, talla ?? TALLAS[0]) * cantidad)}
              </button>
            </div>
            {talla == null ? (
              <p className="mt-2 text-xs text-slate-500">Elige una talla para poder agregar.</p>
            ) : libreSel === 0 ? (
              <p className="mt-2 flex gap-1.5 rounded-lg border border-purple-200 bg-purple-50 px-3 py-2 text-xs font-semibold text-purple-800">
                <Scissors className="size-4 shrink-0" />
                <span>
                  Talla {talla} agotada: el pedido se toma igual y queda <b>“Por surtir · en taller”</b>.
                </span>
              </p>
            ) : libreSel != null && libreSel < cantidad ? (
              <p className="mt-2 flex gap-1.5 rounded-lg border border-purple-200 bg-purple-50 px-3 py-2 text-xs font-semibold text-purple-800">
                <Scissors className="size-4 shrink-0" />
                <span>
                  Hay {libreSel} en talla {talla}: se apartan {libreSel} y {cantidad - libreSel} quedan “Por surtir · en taller”.
                </span>
              </p>
            ) : null}
          </>
        )}

        <div className="mt-4">
          {planeadas.length ? (
            <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200">
              {planeadas.map((l, k) => (
                <div key={`${l.prenda}-${l.talla}`} className="flex items-center gap-2 p-3 text-sm">
                  <div className="min-w-0 flex-1">
                    <p className="text-slate-700">
                      <b className="text-slate-900">{l.cantidad}×</b> {l.prenda}{' '}
                      <span className="inline-block rounded-md bg-slate-100 px-1.5 text-xs font-bold text-navy-700">T{l.talla}</span>{' '}
                      <span className="text-xs text-slate-500">{mxn(l.precioUnitario)} c/u</span>
                    </p>
                    <p className="mt-0.5 flex flex-wrap gap-x-2 text-[11px] font-bold">
                      {l.cantidad - l.enTaller > 0 && (
                        <span className="inline-flex items-center gap-1 text-amber-700">
                          <Package className="size-3.5" />
                          {l.cantidad - l.enTaller} en tienda
                        </span>
                      )}
                      {l.enTaller > 0 && (
                        <span className="inline-flex items-center gap-1 text-purple-700">
                          <Scissors className="size-3.5" />
                          {l.enTaller} por surtir
                        </span>
                      )}
                    </p>
                  </div>
                  <span className="font-bold">{mxn(l.cantidad * l.precioUnitario)}</span>
                  <button
                    type="button"
                    onClick={() => setLineas((ls) => ls.filter((_, i) => i !== k))}
                    aria-label="Quitar"
                    className="grid size-10 place-items-center rounded-lg text-red-500 hover:bg-red-50"
                  >
                    <Trash2 className="size-5" />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="rounded-2xl border-2 border-dashed border-slate-200 py-4 text-center text-sm text-slate-400">
              Aún no agregas prendas al pedido
            </p>
          )}
        </div>

        <Paso n={4} titulo="Anticipo (opcional)" />
        <div className="relative">
          <span className="absolute top-1/2 left-4 -translate-y-1/2 text-2xl font-bold text-slate-400">$</span>
          <input
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            placeholder="0"
            value={anticipoTxt}
            onChange={(e) => setAnticipoTxt(e.target.value)}
            className={`${claseInput} h-16 pl-10 text-2xl font-extrabold`}
          />
        </div>
        <div className="mt-2">
          <SelectorMetodo valor={metodo} onCambio={setMetodo} />
        </div>

        <div className="mt-4 flex gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
          <Info className="size-5 shrink-0 text-navy-500" />
          <p>
            El inventario se descuenta cuando el cliente <b>se lleva las prendas</b>: al liquidar, o con <b>“Entregar prendas”</b> si se
            lleva algunas antes.
          </p>
        </div>

        <div className="mt-4 space-y-1.5 rounded-2xl bg-navy-700 p-4 text-white">
          <div className="flex justify-between text-sm">
            <span className="text-navy-100">Total del pedido</span>
            <span className="font-bold">{mxn2(total)}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-navy-100">Anticipo</span>
            <span className="font-bold text-emerald-300">− {mxn2(anticipo)}</span>
          </div>
          <div className="flex items-end justify-between border-t border-white/15 pt-1.5">
            <span className="font-bold">Resta por pagar</span>
            <span className="text-2xl font-extrabold">{mxn2(resta)}</span>
          </div>
        </div>
        {pagaTodo ? (
          <div className="mt-3">
            {enTienda > 0 ? (
              <PreguntaLleva piezas={enTienda} valor={seLleva} onCambio={setSeLleva} enTaller={enTaller} />
            ) : (
              <NotaTaller piezas={enTaller} />
            )}
          </div>
        ) : (
          <NotaTaller piezas={enTaller} texto="Se mandan hacer y se entregan cuando lleguen." />
        )}
      </div>

      {/* ===== Acciones ===== */}
      <div className="md:col-span-2">
        {error && <p className="mt-3 text-sm font-semibold text-red-600">{error}</p>}
        <div className="mt-5 grid grid-cols-5 gap-3 md:ml-auto md:max-w-md">
          <button
            type="button"
            onClick={onCerrar}
            className="col-span-2 h-14 rounded-2xl border-2 border-slate-200 font-bold text-slate-600 hover:bg-slate-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={guardar}
            className="col-span-3 flex h-14 items-center justify-center gap-2 rounded-2xl bg-navy-700 text-lg font-bold text-white hover:bg-navy-800"
          >
            <Save className="size-5" />
            Guardar pedido
          </button>
        </div>
      </div>
    </div>
  )
}
