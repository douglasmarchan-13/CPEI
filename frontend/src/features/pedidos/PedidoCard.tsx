import {
  Ban,
  BadgeCheck,
  Check,
  CircleAlert,
  CircleCheck,
  Clock3,
  Package,
  PackageCheck,
  Plus,
  ReceiptText,
  Scissors,
  SquarePen,
  UserRound,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { BadgeEscuela } from '../../components/ui'
import { escuelaDe } from '../../domain/catalogo'
import {
  abonadoPedido,
  abonosVigentes,
  estadoPago,
  listasParaEntregar,
  pendientes,
  piezasEnTaller,
  piezasListas,
  porRetirar,
  porSurtir,
  saldoPedido,
  totalPedido,
} from '../../domain/pedidos'
import type { ItemPedido, Pedido } from '../../domain/tipos'
import { fCorta, mxn, plural } from '../../utils/formato'

interface Props {
  pedido: Pedido
  onAbonar(): void
  onVerRecibo(): void
  onEntregar(): void
  onCorregir(): void
}

function Estado({ className, icono, children }: { className: string; icono: ReactNode; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1 text-[11px] font-bold ${className}`}>
      {icono}
      {children}
    </span>
  )
}

function EstadoRenglon({ item: i }: { item: ItemPedido }) {
  if (pendientes(i) === 0)
    return (
      <Estado className="text-emerald-700" icono={<Check className="size-3.5" />}>
        Entregado
      </Estado>
    )
  const ls = piezasListas(i)
  const tl = piezasEnTaller(i)
  return (
    <>
      {i.entregadas > 0 && (
        <Estado className="text-emerald-700" icono={<Check className="size-3.5" />}>
          Se llevó {i.entregadas}
        </Estado>
      )}
      {ls > 0 && (
        <Estado className="text-amber-700" icono={<Package className="size-3.5" />}>
          {ls === i.cantidad ? '' : `${ls} `}
          {ls === i.cantidad ? plural(ls, 'Apartada', 'Apartadas') : plural(ls, 'apartada', 'apartadas')} · por retirar
        </Estado>
      )}
      {tl > 0 && (
        <Estado className="rounded-md bg-purple-100 px-1.5 text-purple-800" icono={<Scissors className="size-3.5" />}>
          {tl} por surtir · en taller
        </Estado>
      )}
    </>
  )
}

export function PedidoCard({ pedido: p, onAbonar, onVerRecibo, onEntregar, onCorregir }: Props) {
  const total = totalPedido(p)
  const abonado = abonadoPedido(p)
  const saldo = saldoPedido(p)
  const pct = Math.min(100, Math.round((abonado / total) * 100))
  const estado = estadoPago(p)
  const pagado = estado === 'pagado'
  const enTaller = porSurtir(p)
  const listas = listasParaEntregar(p)
  const nAbonos = abonosVigentes(p).length
  const cancelado = estado === 'cancelado'

  return (
    <article
      className={`fade-in flex flex-col overflow-hidden rounded-2xl border bg-white shadow-sm ${cancelado ? 'border-slate-200 opacity-75' : pagado ? 'border-emerald-200' : 'border-slate-200'}`}
    >
      <div className="flex-1 p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-400">
              {p.id} · {fCorta(p.fecha)}
            </p>
            <h3 className="mt-0.5 text-lg leading-snug font-bold text-slate-900">{p.alumno}</h3>
            <p className="flex items-center gap-1.5 text-sm text-slate-500">
              <UserRound className="size-4 shrink-0" />
              <span className="truncate">
                {p.parentesco}: {p.tutor}
              </span>
            </p>
          </div>
          {estado === 'pagado' && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-700">
              <CircleCheck className="size-3.5" />
              Pagado{porRetirar(p) ? ' · por retirar' : ''}
            </span>
          )}
          {estado === 'abonando' && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-800">
              <Clock3 className="size-3.5" />
              Abonando
            </span>
          )}
          {cancelado && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-slate-200 px-2.5 py-1 text-xs font-bold text-slate-700">
              <Ban className="size-3.5" />
              Cancelado
            </span>
          )}
          {estado === 'sin-abono' && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-red-100 px-2.5 py-1 text-xs font-bold text-red-700">
              <CircleAlert className="size-3.5" />
              Sin abono
            </span>
          )}
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          <BadgeEscuela escuela={escuelaDe(p.escuela)} />
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">{p.grado}</span>
          {enTaller > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-purple-100 px-2.5 py-1 text-xs font-bold text-purple-800">
              <Scissors className="size-3.5" />
              {enTaller} por surtir · en taller
            </span>
          )}
        </div>

        <ul className="mt-3 divide-y divide-slate-200/70 rounded-xl bg-slate-50 px-3">
          {p.items.map((i, k) => (
            <li key={k} className="py-2 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="min-w-0 text-slate-700">
                  <b className="text-slate-900">{i.cantidad}×</b> {i.prenda}{' '}
                  <span className="ml-0.5 inline-block rounded-md border border-slate-200 bg-white px-1.5 text-xs font-bold text-navy-700">
                    T{i.talla}
                  </span>
                </span>
                <span className="shrink-0 font-semibold text-slate-700">{mxn(i.cantidad * i.precioUnitario)}</span>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">{!cancelado && <EstadoRenglon item={i} />}</div>
            </li>
          ))}
        </ul>

        {cancelado && p.cancelado && (
          <p className="mt-3 rounded-xl bg-slate-100 p-3 text-sm text-slate-600">
            <b>Cancelado el {fCorta(p.cancelado.fecha)}:</b> {p.cancelado.motivo}
          </p>
        )}

        {!cancelado && (
          <>
            <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${pct}%` }} />
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {pct}% pagado · {nAbonos} {plural(nAbonos, 'abono', 'abonos')}
            </p>

            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-slate-50 py-2">
                <p className="text-[11px] font-bold tracking-wide text-slate-500 uppercase">Total</p>
                <p className="font-extrabold text-slate-900">{mxn(total)}</p>
              </div>
              <div className="rounded-xl bg-emerald-50 py-2">
                <p className="text-[11px] font-bold tracking-wide text-emerald-700 uppercase">Abonado</p>
                <p className="font-extrabold text-emerald-700">{mxn(abonado)}</p>
              </div>
              <div className={`rounded-xl py-2 ${pagado ? 'bg-emerald-50' : 'bg-red-50'}`}>
                <p className={`text-[11px] font-bold tracking-wide uppercase ${pagado ? 'text-emerald-700' : 'text-red-600'}`}>Resta</p>
                <p className={`font-extrabold ${pagado ? 'text-emerald-700' : 'text-red-600'}`}>{mxn(saldo)}</p>
              </div>
            </div>
          </>
        )}
      </div>

      <div className="space-y-2 px-4 pb-4">
        {cancelado ? (
          <button
            type="button"
            onClick={onCorregir}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-xl border-2 border-slate-200 font-bold text-slate-600 hover:bg-slate-50"
          >
            <SquarePen className="size-5" />
            Ver abonos anulados
          </button>
        ) : (
          <>
            <div className="flex gap-2">
              {pagado ? (
                <div className="flex h-14 flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-50 font-bold text-emerald-700">
                  <BadgeCheck className="size-6" />
                  Liquidado
                </div>
              ) : (
                <button
                  type="button"
                  onClick={onAbonar}
                  className="flex h-14 flex-1 items-center justify-center gap-2 rounded-xl bg-navy-700 text-lg font-bold text-white shadow-sm hover:bg-navy-800 active:bg-navy-800"
                >
                  <Plus className="size-6" />
                  Abonar
                </button>
              )}
              <button
                type="button"
                onClick={onVerRecibo}
                className="flex h-14 items-center gap-2 rounded-xl border-2 border-slate-200 px-4 font-bold text-navy-700 hover:bg-slate-50"
              >
                <ReceiptText className="size-5" />
                Ver recibo
              </button>
            </div>
            {porRetirar(p) > 0 &&
              (listas > 0 ? (
                <button
                  type="button"
                  onClick={onEntregar}
                  className="flex min-h-12 w-full py-2 text-center leading-tight items-center justify-center gap-2 rounded-xl border-2 border-amber-300 bg-amber-50 px-2 font-bold text-amber-900 hover:bg-amber-100"
                >
                  <PackageCheck className="size-5 shrink-0" />
                  Entregar prendas · {listas} {plural(listas, 'lista', 'listas')}
                  {enTaller ? ` · ${enTaller} en taller` : ''}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onEntregar}
                  className="flex min-h-12 w-full py-2 text-center leading-tight items-center justify-center gap-2 rounded-xl border-2 border-purple-300 bg-purple-50 px-2 font-bold text-purple-900 hover:bg-purple-100"
                >
                  <Scissors className="size-5 shrink-0" />
                  En taller · {enTaller} por surtir · Registrar llegada
                </button>
              ))}
            <button
              type="button"
              onClick={onCorregir}
              className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl text-sm font-semibold text-slate-500 hover:bg-slate-50 hover:text-slate-700"
            >
              <SquarePen className="size-4" />
              Corregir: anular abono o cancelar pedido
            </button>
          </>
        )}
      </div>
    </article>
  )
}
