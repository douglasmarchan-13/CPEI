import { BadgeCheck, CircleCheck, FileCheck2, Package, Scissors, Shirt } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { TIENDA, contactoTienda, escuelaDe } from '../../domain/catalogo'
import { porRetirar, textoEntregadas, textoListas, textoTaller, totalPedido, type DatosRecibo } from '../../domain/pedidos'
import { fCorta, fFecha, fHora, mxn2 } from '../../utils/formato'

function Fila({ k, v }: { k: string; v: ReactNode }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-slate-500">{k}</span>
      <span className="text-right font-semibold text-slate-900">{v}</span>
    </div>
  )
}

/** Línea punteada con muescas a los lados, como ticket */
function Corte() {
  return (
    <div className="relative flex h-6 items-center">
      <div className="absolute -left-3 size-6 rounded-full bg-slate-50" />
      <div className="mx-5 w-full border-t-2 border-dashed border-slate-200" />
      <div className="absolute -right-3 size-6 rounded-full bg-slate-50" />
    </div>
  )
}

function Lista({ titulo, icono, color, items }: { titulo: string; icono: ReactNode; color: string; items: string[] }) {
  if (!items.length) return null
  return (
    <>
      <p className={`flex items-center gap-1 text-xs font-bold ${color}`}>
        {icono}
        {titulo}
      </p>
      <ul className="mt-1 mb-2 space-y-0.5 pl-5 text-sm text-slate-700">
        {items.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
    </>
  )
}

export function Ticket({ recibo }: { recibo: DatosRecibo }) {
  const { pedido: p, abono: a, saldoAnterior, saldoRestante, numero, de } = recibo
  const liquidado = saldoRestante <= 0
  const [hoy] = useState(() => new Date().toISOString())

  return (
    <div id="ticket" className="fade-in drop-shadow-sm">
      <div className="overflow-hidden rounded-t-3xl border border-b-0 border-slate-200 bg-white">
        <div className="bg-navy-700 px-5 pt-6 pb-5 text-center text-white">
          <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-white/15">
            <Shirt className="size-7" />
          </div>
          <h2 className="mt-2 text-2xl font-extrabold">{TIENDA.nombre}</h2>
          {TIENDA.direccion && <p className="text-xs text-navy-100">{TIENDA.direccion}</p>}
          {contactoTienda() && <p className="text-xs text-navy-100">{contactoTienda()}</p>}
        </div>

        <div className="px-5 pt-4 text-center">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold tracking-wide uppercase ${liquidado ? 'bg-emerald-100 text-emerald-700' : 'bg-navy-50 text-navy-700'}`}
          >
            {liquidado ? <BadgeCheck className="size-4" /> : <FileCheck2 className="size-4" />}
            {liquidado ? 'Pedido liquidado' : 'Comprobante de abono'}
          </span>
          <div className="mt-3 grid grid-cols-2 gap-2 text-left">
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-[11px] font-bold text-slate-500 uppercase">Folio</p>
              <p className="text-lg font-extrabold text-slate-900">{a.folio}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-[11px] font-bold text-slate-500 uppercase">Fecha</p>
              <p className="leading-tight font-bold text-slate-900">{fFecha(a.fecha)}</p>
              <p className="text-xs text-slate-500">{fHora(a.fecha)}</p>
            </div>
          </div>
        </div>

        <Corte />

        <div className="space-y-2 px-5 text-sm">
          <Fila k="Alumno(a)" v={p.alumno} />
          <Fila k={p.parentesco} v={p.tutor} />
          <Fila k="Escuela" v={escuelaDe(p.escuela).nombre} />
          <Fila k="Grado" v={p.grado} />
          <Fila k="Pedido" v={p.id} />
          <Fila k="Forma de pago" v={a.metodo} />
        </div>

        <Corte />

        <div className="px-5">
          <p className="mb-1.5 text-[11px] font-bold tracking-wide text-slate-500 uppercase">
            Concepto · Abono {numero} de {de}
          </p>
          <ul className="space-y-1.5 text-sm">
            {p.items.map((i, k) => (
              <li key={k} className="flex justify-between gap-3">
                <span className="text-slate-700">
                  {i.cantidad}× {i.prenda} · T{i.talla}
                </span>
                <span className="font-semibold text-slate-900">{mxn2(i.cantidad * i.precioUnitario)}</span>
              </li>
            ))}
          </ul>
        </div>

        <Corte />

        <div className="px-5">
          <p className="mb-1.5 text-[11px] font-bold tracking-wide text-slate-500 uppercase">Entrega de prendas · al {fCorta(hoy)}</p>
          <Lista titulo="Ya se llevó" color="text-emerald-700" icono={<CircleCheck className="size-4" />} items={textoEntregadas(p)} />
          <Lista
            titulo="Apartado en tienda · por retirar"
            color="text-amber-700"
            icono={<Package className="size-4" />}
            items={textoListas(p)}
          />
          <Lista titulo="Por surtir · en taller" color="text-purple-700" icono={<Scissors className="size-4" />} items={textoTaller(p)} />
          {porRetirar(p) === 0 && <p className="text-sm font-semibold text-emerald-700">Todas las prendas fueron entregadas.</p>}
        </div>

        <Corte />

        <div className="space-y-2.5 px-5 pb-5 text-sm">
          <Fila k="Total del pedido" v={mxn2(totalPedido(p))} />
          <Fila k="Saldo anterior" v={mxn2(saldoAnterior)} />
          <div className="flex items-center justify-between rounded-xl bg-emerald-50 px-3 py-2.5">
            <span className="font-bold text-emerald-800">Monto abonado</span>
            <span className="text-xl font-extrabold text-emerald-700">− {mxn2(a.monto)}</span>
          </div>
          <div
            className={`flex items-center justify-between rounded-xl px-3 py-3 ${liquidado ? 'bg-emerald-600 text-white' : 'bg-red-50'}`}
          >
            <span className={`font-bold ${liquidado ? '' : 'text-red-700'}`}>Saldo restante</span>
            <span className={`text-2xl font-extrabold ${liquidado ? '' : 'text-red-600'}`}>{mxn2(saldoRestante)}</span>
          </div>
          <p className="pt-2 text-center text-xs text-slate-400">
            ¡Gracias por su preferencia! Conserve este comprobante.
            <br />
            Cambios de talla con ticket dentro de 15 días.
          </p>
        </div>
      </div>
      <div className="zigzag" />
    </div>
  )
}
