import { Banknote, CalendarClock, PackagePlus, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Hoja } from '../../components/Hoja'
import { BadgeEscuela, Campo, IconoPrenda, Segmentado, claseInput } from '../../components/ui'
import { TALLAS, escuelaDe, seOfrece } from '../../domain/catalogo'
import type { LineaCompra } from '../../domain/operaciones'
import { nombresDeProveedores } from '../../domain/proveedores'
import type { Compra, FormaPagoCompra, ItemInventario, Talla } from '../../domain/tipos'
import { api, textoError } from '../../services/api'
import { useAviso, useDatos, useEscuela } from '../../store/contextos'
import { useEnvio } from '../../store/useEnvio'
import { SubtituloEscuela } from '../escuela/CambiarEscuela'
import { DIA_MS, aInputFecha, deInputFecha, mxn2, plural, r2, soloDigitos } from '../../utils/formato'

const NUEVO = '__nuevo'

/** Una prenda dentro de la compra: piezas por talla y costo por pieza */
interface Bloque {
  itemId: string
  cantidades: Record<Talla, string>
  costo: string
}

const entero = (s: string) => {
  const n = Number.parseInt(s, 10)
  return Number.isFinite(n) && n > 0 ? n : 0
}
const decimal = (s: string) => {
  const n = Number.parseFloat(s)
  return Number.isFinite(n) && n > 0 ? r2(n) : 0
}
const nuevoBloque = (item: ItemInventario, piezas: Partial<Record<Talla, number>> = {}): Bloque => ({
  itemId: item.id,
  cantidades: {
    4: '',
    6: '',
    8: '',
    10: '',
    12: '',
    14: '',
    ...Object.fromEntries(Object.entries(piezas).map(([t, n]) => [t, String(n)])),
  },
  costo: item.costo ? String(item.costo) : '',
})
const piezasDe = (b: Bloque) => TALLAS.reduce((s, t) => s + entero(b.cantidades[t]), 0)

export function NuevaCompraHoja({
  abierta,
  itemInicial,
  piezasIniciales,
  onCerrar,
  onCreada,
}: {
  abierta: boolean
  /** Prenda que se agrega de inicio (al venir desde Inventario) */
  itemInicial?: string | null
  /** Piezas por talla ya escritas (las sugeridas de la lista para resurtir) */
  piezasIniciales?: Partial<Record<Talla, number>>
  onCerrar(): void
  onCreada?(id: string): void
}) {
  return (
    <Hoja abierta={abierta} onCerrar={onCerrar} titulo="Nueva compra de mercancía" ancho="lg" subtitulo={<SubtituloEscuela />}>
      {abierta && <Formulario itemInicial={itemInicial} piezasIniciales={piezasIniciales} onCerrar={onCerrar} onCreada={onCreada} />}
    </Hoja>
  )
}

function Formulario({
  itemInicial,
  piezasIniciales,
  onCerrar,
  onCreada,
}: {
  itemInicial?: string | null
  piezasIniciales?: Partial<Record<Talla, number>>
  onCerrar(): void
  onCreada?(id: string): void
}) {
  const { datos, ejecutar } = useDatos()
  const { enviando, enviar } = useEnvio()
  const { avisar } = useAviso()
  const nombres = nombresDeProveedores(datos.proveedores)
  const inicial = itemInicial ? datos.inventario.find((x) => x.id === itemInicial) : undefined

  const [proveedor, setProveedor] = useState(nombres[0] ?? NUEVO)
  const [nombreNuevo, setNombreNuevo] = useState('')
  const [tel, setTel] = useState('')
  const [factura, setFactura] = useState('')
  const [fecha, setFecha] = useState(() => aInputFecha(new Date()))
  const [pago, setPago] = useState<FormaPagoCompra>('credito')
  const [vence, setVence] = useState(() => aInputFecha(new Date(Date.now() + 15 * DIA_MS)))
  const [notas, setNotas] = useState('')
  const [bloques, setBloques] = useState<Bloque[]>(() => (inicial ? [nuevoBloque(inicial, piezasIniciales)] : []))
  // Se compra para la escuela activa (datos.inventario ya es solo de esa escuela)
  const { escuela } = useEscuela()
  const [error, setError] = useState('')

  const esNuevo = proveedor === NUEVO
  const item = (id: string) => datos.inventario.find((x) => x.id === id)
  const disponibles = datos.inventario.filter((i) => i.escuela === escuela && seOfrece(i) && !bloques.some((b) => b.itemId === i.id))

  const piezas = bloques.reduce((s, b) => s + piezasDe(b), 0)
  const total = r2(bloques.reduce((s, b) => s + piezasDe(b) * decimal(b.costo), 0))

  const cambiarBloque = (k: number, cambio: Partial<Bloque>) => setBloques((bs) => bs.map((b, i) => (i === k ? { ...b, ...cambio } : b)))

  const credito = (dias: number) => {
    const base = fecha ? new Date(deInputFecha(fecha)) : new Date()
    setVence(aInputFecha(new Date(base.getTime() + dias * DIA_MS)))
  }

  const guardar = () => {
    const nombre = (esNuevo ? nombreNuevo : proveedor).trim()
    const telefono = soloDigitos(tel)
    const sinCosto = bloques.find((b) => piezasDe(b) > 0 && !decimal(b.costo))
    const err = !nombre
      ? 'Escribe el nombre del proveedor.'
      : esNuevo && telefono && telefono.length !== 10
        ? 'El teléfono debe tener 10 dígitos.'
        : !piezas
          ? 'Agrega al menos una prenda y escribe cuántas piezas llegaron por talla.'
          : sinCosto
            ? `Escribe el costo por pieza de ${item(sinCosto.itemId)?.prenda ?? 'la prenda'}.`
            : !fecha
              ? 'Elige la fecha de la compra.'
              : pago === 'credito' && !vence
                ? 'Elige la fecha límite de pago.'
                : ''
    setError(err)
    if (err) return

    const lineas: LineaCompra[] = bloques.flatMap((b) =>
      TALLAS.filter((t) => entero(b.cantidades[t]) > 0).map((t) => ({
        itemId: b.itemId,
        talla: t,
        cantidad: entero(b.cantidades[t]),
        costoUnitario: decimal(b.costo),
      })),
    )
    void enviar(async () => {
      try {
        const compra = await ejecutar(() =>
          api.post<Compra>('/compras', {
            proveedor: nombre,
            factura,
            fecha: deInputFecha(fecha),
            lineas,
            pago,
            vence: pago === 'credito' ? deInputFecha(vence) : undefined,
            notas,
            info: esNuevo && telefono ? { tel: telefono } : undefined,
          }),
        )
        onCerrar()
        avisar(
          `Compra ${compra.id} registrada: entraron ${piezas} ${plural(piezas, 'pieza', 'piezas')} al inventario${
            pago === 'credito' ? ' y quedó la cuenta por pagar' : ''
          }`,
          'ok',
          onCreada ? { etiqueta: 'Ver', hacer: () => onCreada(compra.id) } : undefined,
        )
      } catch (e) {
        setError(textoError(e, 'No se pudo registrar la compra.'))
      }
    })
  }

  return (
    <>
      <div className="space-y-4">
        {/* ----- Proveedor y documento ----- */}
        <Campo etiqueta="Proveedor">
          <select className={claseInput} value={proveedor} onChange={(e) => setProveedor(e.target.value)}>
            {nombres.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
            <option value={NUEVO}>+ Otro proveedor…</option>
          </select>
        </Campo>
        {esNuevo && (
          <div className="grid gap-3 rounded-2xl bg-slate-50 p-3 sm:grid-cols-2">
            <Campo etiqueta="Nombre del proveedor">
              <input
                className={claseInput}
                value={nombreNuevo}
                onChange={(e) => setNombreNuevo(e.target.value)}
                placeholder="Ej. Maquila Ríos"
              />
            </Campo>
            <Campo etiqueta="Teléfono (10 dígitos)">
              <input
                className={claseInput}
                type="tel"
                inputMode="numeric"
                maxLength={14}
                value={tel}
                onChange={(e) => setTel(e.target.value)}
                placeholder="Opcional"
              />
            </Campo>
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Campo etiqueta="Factura o remisión">
            <input className={claseInput} value={factura} onChange={(e) => setFactura(e.target.value)} placeholder="Opcional" />
          </Campo>
          <Campo etiqueta="Fecha de compra">
            <input type="date" className={claseInput} value={fecha} onChange={(e) => setFecha(e.target.value)} />
          </Campo>
        </div>

        {/* ----- Prendas ----- */}
        <div>
          <h3 className="mb-2 font-extrabold text-slate-900">Prendas que llegaron</h3>
          <div className="space-y-3">
            {bloques.map((b, k) => {
              const it = item(b.itemId)
              if (!it) return null
              const pz = piezasDe(b)
              return (
                <div key={b.itemId} className="rounded-2xl border-2 border-slate-200 p-3">
                  <div className="flex items-start gap-3">
                    <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-navy-50 text-navy-700">
                      <IconoPrenda prenda={it.prenda} className="size-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="leading-snug font-bold text-slate-900">{it.prenda}</p>
                      <BadgeEscuela escuela={escuelaDe(it.escuela)} />
                    </div>
                    <button
                      type="button"
                      onClick={() => setBloques((bs) => bs.filter((_, i) => i !== k))}
                      aria-label={`Quitar ${it.prenda}`}
                      className="grid size-10 shrink-0 place-items-center rounded-xl text-slate-400 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="size-5" />
                    </button>
                  </div>

                  <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
                    {TALLAS.map((t) => (
                      <label
                        key={t}
                        className={`rounded-xl border-2 p-1.5 text-center focus-within:border-navy-500 ${
                          entero(b.cantidades[t]) ? 'border-navy-300 bg-navy-50/60' : 'border-slate-200'
                        }`}
                      >
                        <span className="block text-[11px] font-bold tracking-wide text-slate-500 uppercase">T{t}</span>
                        <input
                          type="number"
                          inputMode="numeric"
                          min={0}
                          value={b.cantidades[t]}
                          onChange={(e) => cambiarBloque(k, { cantidades: { ...b.cantidades, [t]: e.target.value } })}
                          placeholder="0"
                          aria-label={`Piezas talla ${t}`}
                          className="h-10 w-full bg-transparent text-center text-xl font-extrabold focus:outline-none"
                        />
                        <span className="block text-[10px] text-slate-400">hay {it.stock[t]}</span>
                      </label>
                    ))}
                  </div>

                  <div className="mt-3 flex items-end gap-3">
                    <label className="block flex-1">
                      <span className="mb-1 block text-sm font-bold text-slate-700">Costo por pieza</span>
                      <div className="relative">
                        <span className="absolute top-1/2 left-3 -translate-y-1/2 font-bold text-slate-400">$</span>
                        <input
                          type="number"
                          inputMode="decimal"
                          min="0"
                          step="0.01"
                          value={b.costo}
                          onChange={(e) => cambiarBloque(k, { costo: e.target.value })}
                          placeholder="0"
                          className="h-12 w-full rounded-xl border-2 border-slate-200 pl-7 font-bold focus:border-navy-500 focus:outline-none"
                        />
                      </div>
                    </label>
                    <div className="pb-1 text-right">
                      <p className="text-xs text-slate-500">
                        {pz} {plural(pz, 'pieza', 'piezas')}
                      </p>
                      <p className="text-lg font-extrabold text-slate-900">{mxn2(pz * decimal(b.costo))}</p>
                    </div>
                  </div>
                  {it.costo && decimal(b.costo) && decimal(b.costo) !== it.costo ? (
                    <p className="mt-1 text-xs font-semibold text-amber-700">La compra anterior fue a {mxn2(it.costo)} por pieza.</p>
                  ) : null}
                </div>
              )
            })}
          </div>

          {/* Agregar prenda */}
          <div className="mt-3 rounded-2xl bg-slate-50 p-3">
            <p className="mb-2 text-sm font-bold text-slate-700">Agregar prenda</p>
            {disponibles.length ? (
              <div className="grid gap-2 sm:grid-cols-2">
                {disponibles.map((it) => (
                  <button
                    key={it.id}
                    type="button"
                    onClick={() => setBloques((bs) => [...bs, nuevoBloque(it)])}
                    className="flex h-12 items-center gap-2 rounded-xl border-2 border-slate-200 bg-white px-3 text-left text-sm font-semibold text-slate-700 hover:border-navy-300"
                  >
                    <Plus className="size-4 shrink-0 text-navy-600" />
                    <span className="truncate">{it.prenda}</span>
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500">
                {datos.inventario.some((i) => i.escuela === escuela && seOfrece(i))
                  ? 'Ya agregaste todas las prendas de esta escuela.'
                  : 'Esta escuela todavía no tiene artículos. El gerente los da de alta en Catálogo.'}
              </p>
            )}
          </div>
        </div>

        {/* ----- Pago ----- */}
        <div>
          <span className="mb-1.5 block text-sm font-bold text-slate-700">Forma de pago</span>
          <Segmentado
            valor={pago}
            onCambio={setPago}
            opciones={[
              { valor: 'credito', etiqueta: 'A crédito' },
              { valor: 'contado', etiqueta: 'De contado' },
            ]}
          />
          {pago === 'credito' ? (
            <div className="mt-3 space-y-2">
              <Campo etiqueta="Fecha límite de pago">
                <input type="date" className={claseInput} value={vence} onChange={(e) => setVence(e.target.value)} />
              </Campo>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="font-semibold text-slate-500">Crédito:</span>
                {[15, 30, 45].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => credito(n)}
                    className="h-10 rounded-lg bg-slate-100 px-3 font-bold text-slate-700 hover:bg-slate-200"
                  >
                    {n} días
                  </button>
                ))}
              </div>
              <p className="flex items-center gap-1.5 text-xs text-slate-500">
                <CalendarClock className="size-4" />
                Se agregará a Proveedores como cuenta por pagar.
              </p>
            </div>
          ) : (
            <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-500">
              <Banknote className="size-4" />
              Se registra en Proveedores como cuenta ya pagada.
            </p>
          )}
        </div>

        <Campo etiqueta="Notas">
          <input className={claseInput} value={notas} onChange={(e) => setNotas(e.target.value)} placeholder="Opcional" />
        </Campo>

        <div className="flex items-center justify-between rounded-2xl bg-navy-700 p-4 text-white">
          <div>
            <p className="text-xs font-bold tracking-wide text-navy-100 uppercase">Total de la compra</p>
            <p className="text-sm text-navy-100">
              {piezas} {plural(piezas, 'pieza', 'piezas')}
            </p>
          </div>
          <p className="text-2xl font-extrabold">{mxn2(total)}</p>
        </div>
      </div>

      {error && <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</p>}
      <div className="mt-5 grid grid-cols-5 gap-3">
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
          disabled={enviando}
          className="col-span-3 flex h-14 items-center justify-center gap-2 rounded-2xl bg-navy-700 text-lg font-bold text-white hover:bg-navy-800"
        >
          <PackagePlus className="size-5" />
          Registrar compra
        </button>
      </div>
    </>
  )
}
