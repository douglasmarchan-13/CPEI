import { BadgeCheck, ChevronRight, CircleCheck, FileText, Package } from 'lucide-react'
import { abonadoCuenta, estadoCuenta, saldoCuenta } from '../../domain/proveedores'
import type { CuentaPorPagar } from '../../domain/tipos'
import { ESTILO_TONO, ICONO_TIPO } from './estilos'
import { fFecha, mxn } from '../../utils/formato'

interface Props {
  cuenta: CuentaPorPagar
  onDetalle(): void
  onPagar(): void
}

export function CuentaCard({ cuenta: c, onDetalle, onPagar }: Props) {
  const parcial = !c.pagado && abonadoCuenta(c) > 0
  const { tono, etiqueta } = estadoCuenta(c)
  const estilo = ESTILO_TONO[tono]
  const Icono = ICONO_TIPO[c.tipo] ?? Package

  return (
    <article
      className={`fade-in flex flex-col rounded-2xl border border-l-[6px] border-slate-200 p-4 shadow-sm ${estilo.borde} ${c.pagado ? 'bg-emerald-50/40' : 'bg-white'}`}
    >
      <button type="button" onClick={onDetalle} className="flex w-full items-start gap-3 text-left">
        <div
          className={`grid size-11 shrink-0 place-items-center rounded-xl ${c.pagado ? 'bg-emerald-100 text-emerald-700' : 'bg-navy-50 text-navy-700'}`}
        >
          <Icono className="size-5" />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="leading-snug font-bold text-slate-900">{c.proveedor}</h3>
          <p className="text-xs font-semibold text-slate-400">
            {c.tipo} · Factura {c.factura}
          </p>
        </div>
        <ChevronRight className="mt-1 size-5 shrink-0 text-slate-300" />
      </button>

      <p className="mt-3 flex-1 text-sm text-slate-700">{c.concepto}</p>

      <div className="mt-3 flex items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold tracking-wide text-slate-500 uppercase">{parcial ? 'Resta' : 'Monto'}</p>
          <p
            className={`text-2xl font-extrabold ${c.pagado ? 'text-emerald-700 line-through decoration-emerald-300 decoration-2' : 'text-slate-900'}`}
          >
            {mxn(c.pagado ? c.monto : saldoCuenta(c))}
          </p>
          {parcial && (
            <p className="text-xs font-semibold text-slate-500">
              de {mxn(c.monto)} · abonado {mxn(abonadoCuenta(c))}
            </p>
          )}
        </div>
        <div className="text-right">
          <p className="text-[11px] font-bold tracking-wide text-slate-500 uppercase">Fecha límite</p>
          <p className="font-bold text-slate-900">{fFecha(c.vence)}</p>
        </div>
      </div>

      <span className={`mt-3 inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${estilo.chip}`}>
        <estilo.icono className="size-3.5" />
        {etiqueta}
      </span>

      {c.pagado ? (
        <button
          type="button"
          onClick={onDetalle}
          className="mt-3 flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 font-bold text-white hover:bg-emerald-700"
        >
          <BadgeCheck className="size-6" />
          Pagado · ver pagos
        </button>
      ) : (
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={onDetalle}
            className="flex h-14 items-center gap-1.5 rounded-xl border-2 border-slate-200 px-4 font-bold text-navy-700 hover:bg-slate-50"
          >
            <FileText className="size-5" />
            Datos
          </button>
          <button
            type="button"
            onClick={onPagar}
            className="flex h-14 flex-1 items-center justify-center gap-2 rounded-xl border-2 border-emerald-500 text-base font-bold text-emerald-700 hover:bg-emerald-50"
          >
            <CircleCheck className="size-6" />
            Registrar pago
          </button>
        </div>
      )}
    </article>
  )
}
