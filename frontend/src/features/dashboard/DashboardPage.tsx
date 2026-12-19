import { Banknote, ChartColumn, Package, ReceiptText, Table2, Wallet } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Exportar } from '../../components/Exportar'
import { Segmentado, TarjetaStat } from '../../components/ui'
import { subtitulo } from '../../domain/reportes'
import type { Hoja } from '../../utils/exportar'
import { api, textoError } from '../../services/api'
import { ESCUELAS, escuelaDe } from '../../domain/catalogo'
import { useEscuela } from '../../store/contextos'
import { fCorta, fFecha, mxn, mxn2 } from '../../utils/formato'

interface Metricas {
  rango: { desde: string; hasta: string }
  vendedorId: string | null
  vendedores: { id: string; nombre: string; rol: string; activo: boolean }[]
  totales: {
    pedidos: number
    ventas: number
    piezas: number
    ticketPromedio: number
    saldoPendiente: number
    abonos: number
    cobrado: number
  }
  porVendedor: { usuarioId: string | null; nombre: string; pedidos: number; ventas: number; cobrado: number }[]
  porDia: { dia: string; ventas: number; cobrado: number }[]
  ultimosPedidos: { folio: string; alumno: string; fecha: string; total: number; saldo: number; vendedor: string | null }[]
}

type Periodo = 'hoy' | '7d' | 'mes' | 'mes-pasado'

/** AAAA-MM-DD en la hora local del navegador */
const dia = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

function rangoDe(p: Periodo, hoy = new Date()): { desde: string; hasta: string } {
  if (p === 'hoy') return { desde: dia(hoy), hasta: dia(hoy) }
  if (p === '7d') return { desde: dia(new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - 6)), hasta: dia(hoy) }
  if (p === 'mes-pasado') {
    return { desde: dia(new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1)), hasta: dia(new Date(hoy.getFullYear(), hoy.getMonth(), 0)) }
  }
  return { desde: dia(new Date(hoy.getFullYear(), hoy.getMonth(), 1)), hasta: dia(hoy) }
}

/* Colores de las series (paleta categórica validada: azul y naranja, distinguibles con daltonismo) */
const COLOR_VENTAS = '#257de0'
const COLOR_COBRADO = '#f47230'

/**
 * Dashboard del gerente: métricas de la escuela activa o de toda la empresa (?escuela=…),
 * de todos los vendedores o de uno solo con el selector (?vendedor_id=…).
 */
export function DashboardPage() {
  const { escuela } = useEscuela()
  const hayEscuela = ESCUELAS.some((e) => e.id === escuela)
  const [alcance, setAlcance] = useState<'escuela' | 'todas'>('escuela')
  const soloEscuela = hayEscuela && alcance === 'escuela'
  const [periodo, setPeriodo] = useState<Periodo>('mes')
  const [vendedorId, setVendedorId] = useState<string>('')
  const [m, setM] = useState<Metricas | null>(null)
  const [error, setError] = useState<string | null>(null)
  const { desde, hasta } = rangoDe(periodo)
  const consulta = new URLSearchParams({
    desde,
    hasta,
    ...(vendedorId ? { vendedor_id: vendedorId } : {}),
    ...(soloEscuela ? { escuela } : {}),
  }).toString()
  // Consulta cuyos resultados están en pantalla; si es otra, se está cargando la nueva
  const [pintada, setPintada] = useState<string | null>(null)
  const cargando = pintada !== consulta

  useEffect(() => {
    let vigente = true
    api
      .get<Metricas>(`/dashboard?${consulta}`)
      .then((r) => {
        if (!vigente) return
        setM(r)
        setError(null)
      })
      .catch((e) => vigente && setError(textoError(e, 'No se pudieron cargar las métricas')))
      .finally(() => vigente && setPintada(consulta))
    return () => {
      vigente = false
    }
  }, [consulta])

  const nombreVendedor = m?.vendedores.find((v) => v.id === vendedorId)?.nombre
  const t = m?.totales

  return (
    <div className={`space-y-5 transition-opacity ${cargando && m ? 'opacity-60' : ''}`}>
      {hayEscuela && (
        <div className="md:max-w-md">
          <Segmentado<'escuela' | 'todas'>
            opciones={[
              { valor: 'escuela', etiqueta: escuelaDe(escuela).corto },
              { valor: 'todas', etiqueta: 'Todas las escuelas' },
            ]}
            valor={alcance}
            onCambio={setAlcance}
          />
        </div>
      )}

      {/* Filtros en una sola fila */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <label className="flex items-center gap-2 md:w-72">
          <span className="sr-only">Vendedor</span>
          <select
            value={vendedorId}
            onChange={(e) => setVendedorId(e.target.value)}
            className="h-12 w-full rounded-2xl border-2 border-slate-200 bg-white px-3 font-semibold text-slate-800 focus:border-navy-500 focus:outline-none"
          >
            <option value="">Todos los vendedores</option>
            {m?.vendedores.map((v) => (
              <option key={v.id} value={v.id}>
                {v.nombre}
                {v.rol === 'gerente' ? ' (gerente)' : ''}
                {v.activo ? '' : ' · inactivo'}
              </option>
            ))}
          </select>
        </label>
        <div className="md:ml-auto md:w-[28rem]">
          <Segmentado<Periodo>
            opciones={[
              { valor: 'hoy', etiqueta: 'Hoy' },
              { valor: '7d', etiqueta: '7 días' },
              { valor: 'mes', etiqueta: 'Este mes' },
              { valor: 'mes-pasado', etiqueta: 'Mes pasado' },
            ]}
            valor={periodo}
            onCambio={setPeriodo}
          />
        </div>
      </div>

      {error && <p className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</p>}
      {!m && !error && <p className="text-sm text-slate-500">Cargando métricas…</p>}

      {m && t && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-slate-500">
              <b className="text-slate-800">{soloEscuela ? escuelaDe(escuela).nombre : 'Todas las escuelas'}</b> ·{' '}
              {nombreVendedor ? (
                <>
                  Mostrando solo a <b className="text-slate-800">{nombreVendedor}</b>
                </>
              ) : (
                'todos los vendedores'
              )}{' '}
              · del {fFecha(`${m.rango.desde}T12:00:00`)} al {fFecha(`${m.rango.hasta}T12:00:00`)}
            </p>
            <Exportar
              archivo={`metricas-${m.rango.desde}-al-${m.rango.hasta}`}
              hojas={() =>
                hojasDashboard(
                  m,
                  subtitulo(
                    soloEscuela ? escuelaDe(escuela).nombre : 'Todas las escuelas',
                    nombreVendedor ?? 'Todos los vendedores',
                    `Del ${fFecha(`${m.rango.desde}T12:00:00`)} al ${fFecha(`${m.rango.hasta}T12:00:00`)}`,
                  ),
                )
              }
            />
          </div>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <TarjetaStat
              icono={ChartColumn}
              titulo="Ventas"
              valor={mxn(t.ventas)}
              nota={`${t.pedidos} ${t.pedidos === 1 ? 'pedido' : 'pedidos'}`}
            />
            <TarjetaStat
              icono={Wallet}
              titulo="Cobrado"
              valor={mxn(t.cobrado)}
              nota={`${t.abonos} ${t.abonos === 1 ? 'abono' : 'abonos'}`}
            />
            <TarjetaStat icono={ReceiptText} titulo="Ticket promedio" valor={mxn(t.ticketPromedio)} nota="por pedido" />
            <TarjetaStat icono={Package} titulo="Piezas" valor={t.piezas} nota="vendidas en el periodo" />
            <TarjetaStat
              icono={Banknote}
              titulo="Por cobrar"
              valor={mxn(t.saldoPendiente)}
              nota="saldo de estos pedidos"
              color={t.saldoPendiente > 0 ? 'text-red-600' : 'text-slate-900'}
            />
          </div>

          <GraficaPorDia datos={m.porDia} />

          <div className="grid gap-5 lg:grid-cols-2">
            <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <h2 className="font-extrabold text-slate-900">Por vendedor</h2>
              <p className="text-xs text-slate-500">Toca un vendedor para ver solo sus métricas.</p>
              <table className="mt-3 w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-xs text-slate-500 uppercase">
                    <th className="py-2 font-bold">Vendedor</th>
                    <th className="py-2 text-right font-bold">Pedidos</th>
                    <th className="py-2 text-right font-bold">Ventas</th>
                    <th className="py-2 text-right font-bold">Cobrado</th>
                  </tr>
                </thead>
                <tbody>
                  {m.porVendedor.map((v) => (
                    <tr
                      key={v.usuarioId ?? 'sin'}
                      onClick={() => v.usuarioId && setVendedorId(v.usuarioId === vendedorId ? '' : v.usuarioId)}
                      className={`border-b border-slate-100 last:border-0 ${v.usuarioId ? 'cursor-pointer hover:bg-slate-50' : ''} ${
                        v.usuarioId && v.usuarioId === vendedorId ? 'bg-navy-50' : ''
                      }`}
                    >
                      <td className="py-2.5 font-semibold text-slate-800">{v.nombre}</td>
                      <td className="py-2.5 text-right text-slate-700 tabular-nums">{v.pedidos}</td>
                      <td className="py-2.5 text-right text-slate-700 tabular-nums">{mxn(v.ventas)}</td>
                      <td className="py-2.5 text-right text-slate-700 tabular-nums">{mxn(v.cobrado)}</td>
                    </tr>
                  ))}
                  {!m.porVendedor.length && (
                    <tr>
                      <td colSpan={4} className="py-6 text-center text-slate-500">
                        Sin ventas en este periodo
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <h2 className="font-extrabold text-slate-900">Últimos pedidos</h2>
              <ul className="mt-2 divide-y divide-slate-100">
                {m.ultimosPedidos.map((p) => (
                  <li key={p.folio} className="flex items-center gap-3 py-2.5 text-sm">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-slate-800">
                        {p.alumno} <span className="font-normal text-slate-400">· {p.folio}</span>
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {fCorta(p.fecha)} · {p.vendedor ?? 'Sin vendedor'}
                      </p>
                    </div>
                    <div className="text-right tabular-nums">
                      <p className="font-bold text-slate-900">{mxn2(p.total)}</p>
                      <p className={`text-xs ${p.saldo > 0 ? 'text-red-600' : 'text-emerald-700'}`}>
                        {p.saldo > 0 ? `debe ${mxn(p.saldo)}` : 'pagado'}
                      </p>
                    </div>
                  </li>
                ))}
                {!m.ultimosPedidos.length && <li className="py-6 text-center text-sm text-slate-500">Sin pedidos en este periodo</li>}
              </ul>
            </section>
          </div>
        </>
      )}
    </div>
  )
}

/** Barras por día: ventas (pedidos levantados) y cobrado (abonos). Un solo eje, ambas en pesos. */
function GraficaPorDia({ datos }: { datos: Metricas['porDia'] }) {
  const [enfocado, setEnfocado] = useState<number | null>(null)
  const [verTabla, setVerTabla] = useState(false)
  const maximo = useMemo(() => Math.max(1, ...datos.flatMap((d) => [d.ventas, d.cobrado])), [datos])
  // Tres marcas "redondas" en el eje
  const paso = useMemo(() => {
    const crudo = maximo / 3
    const base = 10 ** Math.floor(Math.log10(crudo))
    return [1, 2, 2.5, 5, 10].map((f) => f * base).find((v) => v >= crudo) ?? crudo
  }, [maximo])
  const tope = paso * Math.ceil(maximo / paso)
  const marcas = Array.from({ length: Math.round(tope / paso) + 1 }, (_, i) => i * paso)
  const sinDatos = datos.every((d) => !d.ventas && !d.cobrado)
  const muchos = datos.length > 16

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h2 className="flex-1 font-extrabold text-slate-900">Ventas y cobros por día</h2>
        <div className="flex items-center gap-4 text-xs font-semibold text-slate-600">
          <span className="flex items-center gap-1.5">
            <span className="size-3 rounded-sm" style={{ background: COLOR_VENTAS }} /> Ventas
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-3 rounded-sm" style={{ background: COLOR_COBRADO }} /> Cobrado
          </span>
        </div>
        <button
          type="button"
          onClick={() => setVerTabla((v) => !v)}
          className="flex h-9 items-center gap-1.5 rounded-lg px-2 text-xs font-bold text-navy-700 hover:bg-slate-100"
        >
          <Table2 className="size-4" /> {verTabla ? 'Ver gráfica' : 'Ver tabla'}
        </button>
      </div>

      {verTabla ? (
        <div className="mt-3 max-h-80 overflow-y-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-white">
              <tr className="border-b border-slate-200 text-left text-xs text-slate-500 uppercase">
                <th className="py-2 font-bold">Día</th>
                <th className="py-2 text-right font-bold">Ventas</th>
                <th className="py-2 text-right font-bold">Cobrado</th>
              </tr>
            </thead>
            <tbody>
              {datos.map((d) => (
                <tr key={d.dia} className="border-b border-slate-100 last:border-0">
                  <td className="py-2 text-slate-700">{fCorta(`${d.dia}T12:00:00`)}</td>
                  <td className="py-2 text-right text-slate-800 tabular-nums">{mxn2(d.ventas)}</td>
                  <td className="py-2 text-right text-slate-800 tabular-nums">{mxn2(d.cobrado)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : sinDatos ? (
        <p className="py-12 text-center text-sm text-slate-500">Sin ventas ni cobros en este periodo</p>
      ) : (
        <div className="relative mt-4 flex h-56 gap-2">
          {/* Eje Y con marcas */}
          <div className="relative w-12 shrink-0 text-right text-[11px] text-slate-500 tabular-nums">
            {marcas.map((v) => (
              <span key={v} className="absolute right-0 -translate-y-1/2" style={{ bottom: `${(v / tope) * 100}%` }}>
                {mxn(v)}
              </span>
            ))}
          </div>
          <div className="relative flex-1">
            {/* Líneas guía tenues */}
            {marcas.map((v) => (
              <div
                key={v}
                className={`absolute inset-x-0 border-t ${v === 0 ? 'border-slate-300' : 'border-slate-100'}`}
                style={{ bottom: `${(v / tope) * 100}%` }}
              />
            ))}
            <div className="absolute inset-0 flex items-end gap-[2px]">
              {datos.map((d, i) => (
                <div
                  key={d.dia}
                  className="relative flex h-full flex-1 items-end justify-center gap-[2px]"
                  onMouseEnter={() => setEnfocado(i)}
                  onMouseLeave={() => setEnfocado(null)}
                  onClick={() => setEnfocado(enfocado === i ? null : i)}
                >
                  {enfocado === i && <div className="absolute inset-y-0 -inset-x-px rounded bg-slate-100/70" />}
                  {[
                    [d.ventas, COLOR_VENTAS],
                    [d.cobrado, COLOR_COBRADO],
                  ].map(([v, color], k) => (
                    <div
                      key={k}
                      className="relative max-w-4 flex-1 rounded-t"
                      style={{
                        height: `${((v as number) / tope) * 100}%`,
                        background: color as string,
                        minHeight: (v as number) > 0 ? 2 : 0,
                      }}
                    />
                  ))}
                  {enfocado === i && (
                    <div
                      className={`pointer-events-none absolute bottom-full z-10 mb-2 w-40 rounded-xl bg-slate-900 p-2.5 text-xs text-white shadow-lg ${
                        i > datos.length / 2 ? 'right-0' : 'left-0'
                      }`}
                    >
                      <p className="font-bold">{fFecha(`${d.dia}T12:00:00`)}</p>
                      <p className="mt-1 flex justify-between gap-2">
                        <span className="flex items-center gap-1.5">
                          <span className="size-2 rounded-sm" style={{ background: COLOR_VENTAS }} /> Ventas
                        </span>
                        <span className="tabular-nums">{mxn2(d.ventas)}</span>
                      </p>
                      <p className="flex justify-between gap-2">
                        <span className="flex items-center gap-1.5">
                          <span className="size-2 rounded-sm" style={{ background: COLOR_COBRADO }} /> Cobrado
                        </span>
                        <span className="tabular-nums">{mxn2(d.cobrado)}</span>
                      </p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
      {!verTabla && !sinDatos && (
        <div className="mt-1 flex gap-[2px] pl-14 text-[11px] whitespace-nowrap text-slate-500">
          {datos.map((d, i) => (
            <span key={d.dia} className="flex-1 text-center">
              {!muchos || i % Math.ceil(datos.length / 8) === 0 ? fCorta(`${d.dia}T12:00:00`) : ''}
            </span>
          ))}
        </div>
      )}
    </section>
  )
}

/** Métricas en hojas: resumen, por vendedor, por día y últimos pedidos */
function hojasDashboard(m: Metricas, sub: string): Hoja[] {
  const t = m.totales
  return [
    {
      nombre: 'Resumen',
      titulo: 'Métricas de ventas',
      subtitulo: sub,
      columnas: [
        { titulo: 'Concepto', ancho: 28 },
        { titulo: 'Cantidad', tipo: 'numero', ancho: 10 },
        { titulo: 'Importe', tipo: 'dinero', ancho: 14 },
      ],
      filas: [
        ['Pedidos (ventas)', t.pedidos, t.ventas],
        ['Abonos (cobrado)', t.abonos, t.cobrado],
        ['Piezas vendidas', t.piezas, null],
        ['Ticket promedio', null, t.ticketPromedio],
        ['Por cobrar de estos pedidos', null, t.saldoPendiente],
      ],
    },
    {
      nombre: 'Por vendedor',
      titulo: 'Ventas por vendedor',
      subtitulo: sub,
      columnas: [
        { titulo: 'Vendedor', ancho: 28 },
        { titulo: 'Pedidos', tipo: 'numero', ancho: 9 },
        { titulo: 'Ventas', tipo: 'dinero' },
        { titulo: 'Cobrado', tipo: 'dinero' },
      ],
      filas: m.porVendedor.map((v) => [v.nombre, v.pedidos, v.ventas, v.cobrado]),
      totales: ['Total', t.pedidos, t.ventas, t.cobrado],
    },
    {
      nombre: 'Por día',
      titulo: 'Ventas y cobros por día',
      subtitulo: sub,
      columnas: [
        { titulo: 'Día', tipo: 'fecha' },
        { titulo: 'Ventas', tipo: 'dinero' },
        { titulo: 'Cobrado', tipo: 'dinero' },
      ],
      // Mediodía local: así el día no se recorre por la zona horaria
      filas: m.porDia.map((d) => [`${d.dia}T12:00:00`, d.ventas, d.cobrado]),
      totales: ['Total', t.ventas, t.cobrado],
    },
    {
      nombre: 'Últimos pedidos',
      titulo: 'Últimos pedidos',
      subtitulo: sub,
      columnas: [
        { titulo: 'Pedido', ancho: 9 },
        { titulo: 'Fecha', tipo: 'fechaHora' },
        { titulo: 'Alumno', ancho: 26 },
        { titulo: 'Vendedor', ancho: 22 },
        { titulo: 'Total', tipo: 'dinero' },
        { titulo: 'Saldo', tipo: 'dinero' },
      ],
      filas: m.ultimosPedidos.map((p) => [p.folio, p.fecha, p.alumno, p.vendedor, p.total, p.saldo]),
    },
  ]
}
