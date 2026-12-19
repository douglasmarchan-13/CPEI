import { Banknote, Boxes, CreditCard, HandCoins, PackageCheck, ShoppingCart, Smartphone, Undo2, Users, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { NOMBRE_CATEGORIA, type CategoriaMovimiento, type ResumenTurno } from '../../domain/caja'
import type { MetodoPago } from '../../domain/tipos'
import { fHora, mxn2, plural } from '../../utils/formato'

const ICONO_METODO: Record<MetodoPago, LucideIcon> = { Efectivo: Banknote, Transferencia: Smartphone, Tarjeta: CreditCard }

/** "Cuadra", "Falta $50.00" o "Sobra $20.00" */
export function Diferencia({ valor, className = '' }: { valor: number; className?: string }) {
  const [texto, color] =
    valor === 0
      ? ['Cuadra', 'bg-emerald-100 text-emerald-800']
      : valor < 0
        ? [`Falta ${mxn2(-valor)}`, 'bg-red-100 text-red-800']
        : [`Sobra ${mxn2(valor)}`, 'bg-amber-100 text-amber-800']
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold whitespace-nowrap ${color} ${className}`}>{texto}</span>
  )
}

const COLOR_CATEGORIA: Record<CategoriaMovimiento, string> = {
  compra: 'bg-emerald-100 text-emerald-800',
  taller: 'bg-purple-100 text-purple-800',
  'otra-entrada': 'bg-emerald-50 text-emerald-700',
  ajuste: 'bg-amber-100 text-amber-800',
  entrega: 'bg-sky-100 text-sky-800',
  devolucion: 'bg-slate-100 text-slate-700',
}

function Seccion({ icono: Icono, titulo, cuenta, children }: { icono: LucideIcon; titulo: string; cuenta: number; children: ReactNode }) {
  return (
    <details className="group rounded-2xl border border-slate-200 bg-white shadow-sm" open={cuenta > 0 && cuenta <= 8}>
      <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 font-bold text-slate-900">
        <Icono className="size-5 text-navy-600" />
        <span className="flex-1">{titulo}</span>
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">{cuenta}</span>
      </summary>
      <div className="border-t border-slate-100 px-4 py-3">
        {cuenta ? children : <p className="text-sm text-slate-500">Nada en este turno.</p>}
      </div>
    </details>
  )
}

const quien = (u: string | null) => (u ? ` · ${u}` : '')

/** Lo que pasó en el turno: cobros, pedidos, inventario, compras y entregas */
export function DetalleTurno({ resumen: r }: { resumen: ResumenTurno }) {
  const inv = r.inventario
  const resumenInventario = [
    inv.compra && `+${inv.compra} por compras`,
    inv.taller && `+${inv.taller} del taller`,
    inv.otraEntrada && `+${inv.otraEntrada} otras entradas`,
    inv.devolucion && `+${inv.devolucion} devueltas`,
    inv.ajusteMas && `+${inv.ajusteMas} en ajustes`,
    inv.ajusteMenos && `${inv.ajusteMenos} en ajustes`,
    inv.entrega && `${inv.entrega} entregadas`,
  ].filter(Boolean)

  return (
    <div className="space-y-3">
      {r.porVendedor.length > 0 && (
        <Seccion icono={Users} titulo="Por vendedora" cuenta={r.porVendedor.length}>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-500">
                  <th className="py-1 pr-2 font-semibold">Nombre</th>
                  <th className="py-1 pr-2 text-right font-semibold">Pedidos</th>
                  <th className="py-1 pr-2 text-right font-semibold">Efectivo</th>
                  <th className="py-1 pr-2 text-right font-semibold">Transf.</th>
                  <th className="py-1 text-right font-semibold">Tarjeta</th>
                </tr>
              </thead>
              <tbody>
                {r.porVendedor.map((v) => (
                  <tr key={v.nombre} className="border-t border-slate-100">
                    <td className="py-1.5 pr-2 font-semibold text-slate-800">{v.nombre}</td>
                    <td className="py-1.5 pr-2 text-right">{v.pedidos}</td>
                    <td className="py-1.5 pr-2 text-right">{mxn2(v.efectivo)}</td>
                    <td className="py-1.5 pr-2 text-right">{mxn2(v.transferencia)}</td>
                    <td className="py-1.5 text-right">{mxn2(v.tarjeta)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Seccion>
      )}

      <Seccion icono={Banknote} titulo={`Cobros · ${mxn2(r.cobros.total)}`} cuenta={r.cobros.cantidad}>
        <ul className="divide-y divide-slate-100 text-sm">
          {r.cobros.lista.map((c) => {
            const Icono = ICONO_METODO[c.metodo]
            return (
              <li key={c.folio} className="flex items-center gap-3 py-2">
                <Icono className="size-4 shrink-0 text-slate-400" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold text-slate-800">{c.alumno}</span>
                  <span className="block text-xs text-slate-500">
                    {c.folio} · {c.pedido} · {c.escuela} · {fHora(c.fecha)}
                    {quien(c.usuario)}
                  </span>
                </span>
                <span className="text-right">
                  <span className="block font-bold text-slate-900">{mxn2(c.monto)}</span>
                  <span className="block text-xs text-slate-500">{c.metodo}</span>
                </span>
              </li>
            )
          })}
        </ul>
      </Seccion>

      {!!(r.pagosProveedor?.cantidad || r.reintegros?.cantidad) && (
        <Seccion
          icono={HandCoins}
          titulo={`Pagos a proveedores con efectivo de la caja · ${mxn2((r.pagosProveedor?.total ?? 0) - (r.reintegros?.total ?? 0))}`}
          cuenta={(r.pagosProveedor?.cantidad ?? 0) + (r.reintegros?.cantidad ?? 0)}
        >
          <ul className="divide-y divide-slate-100 text-sm">
            {r.pagosProveedor?.lista.map((p, i) => (
              <li key={`p${i}`} className="flex items-center gap-3 py-2">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold text-slate-800">{p.proveedor}</span>
                  <span className="block text-xs text-slate-500">
                    {p.cuenta} · {p.concepto}
                    {p.referencia ? ` · ${p.referencia}` : ''} · {fHora(p.fecha)}
                    {quien(p.usuario)}
                  </span>
                </span>
                <span className="font-bold text-red-700">−{mxn2(p.monto)}</span>
              </li>
            ))}
            {r.reintegros?.lista.map((p, i) => (
              <li key={`r${i}`} className="flex items-center gap-3 py-2">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold text-slate-800">Pago anulado · {p.proveedor}</span>
                  <span className="block text-xs text-slate-500">
                    {p.cuenta} · {p.motivo} · {fHora(p.anuladoEn)}
                    {quien(p.usuario)}
                  </span>
                </span>
                <span className="text-right">
                  <span className="block font-bold text-emerald-700">+{mxn2(p.monto)}</span>
                  <span className="block text-xs text-slate-500">de un corte anterior</span>
                </span>
              </li>
            ))}
          </ul>
        </Seccion>
      )}

      {!!(r.anulaciones?.length || r.cancelaciones?.length) && (
        <Seccion
          icono={Undo2}
          titulo={`Correcciones${r.devoluciones?.total ? ` · devuelto ${mxn2(r.devoluciones.total)}` : ''}`}
          cuenta={(r.anulaciones?.length ?? 0) + (r.cancelaciones?.length ?? 0)}
        >
          <ul className="divide-y divide-slate-100 text-sm">
            {r.anulaciones?.map((a) => (
              <li key={a.folio} className="flex items-center gap-3 py-2">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold text-slate-800">
                    Abono anulado {a.folio} · {a.alumno}
                  </span>
                  <span className="block text-xs text-slate-500">
                    {a.pedido} · {a.motivo} · {fHora(a.anuladoEn)}
                    {quien(a.usuario)}
                  </span>
                </span>
                <span className="text-right">
                  <span className={`block font-bold ${a.devolucion ? 'text-red-700' : 'text-slate-400 line-through'}`}>
                    {a.devolucion ? `−${mxn2(a.monto)}` : mxn2(a.monto)}
                  </span>
                  <span className="block text-xs text-slate-500">
                    {a.metodo}
                    {a.devolucion ? ' · de un corte anterior' : ' · no cuenta'}
                  </span>
                </span>
              </li>
            ))}
            {r.cancelaciones?.map((p) => (
              <li key={p.folio} className="flex items-center gap-3 py-2">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold text-slate-800">
                    Pedido cancelado {p.folio} · {p.alumno}
                  </span>
                  <span className="block text-xs text-slate-500">
                    {p.motivo} · {fHora(p.fecha)}
                    {quien(p.usuario)}
                  </span>
                </span>
                <span className="font-bold text-slate-400 line-through">{mxn2(p.total)}</span>
              </li>
            ))}
          </ul>
        </Seccion>
      )}

      <Seccion icono={Users} titulo={`Pedidos nuevos · ${mxn2(r.ventas.importe)}`} cuenta={r.ventas.pedidos}>
        <ul className="divide-y divide-slate-100 text-sm">
          {r.ventas.lista.map((p) => (
            <li key={p.folio} className="flex items-center gap-3 py-2">
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold text-slate-800">{p.alumno}</span>
                <span className="block text-xs text-slate-500">
                  {p.folio} · {p.escuela} · {p.piezas} {plural(p.piezas, 'pieza', 'piezas')} · {fHora(p.fecha)}
                  {quien(p.usuario)}
                </span>
              </span>
              <span className="font-bold text-slate-900">{mxn2(p.total)}</span>
            </li>
          ))}
        </ul>
      </Seccion>

      <Seccion icono={Boxes} titulo="Movimientos de inventario" cuenta={inv.lista.length}>
        {resumenInventario.length > 0 && (
          <p className="mb-2 text-sm font-semibold text-slate-700">{resumenInventario.join(' · ')} piezas</p>
        )}
        <ul className="divide-y divide-slate-100 text-sm">
          {inv.lista.map((m, i) => (
            <li key={i} className="flex items-center gap-3 py-2">
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-1.5">
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${COLOR_CATEGORIA[m.categoria]}`}>
                    {NOMBRE_CATEGORIA[m.categoria]}
                  </span>
                  <span className="font-semibold text-slate-800">
                    {m.prenda} T{m.talla}
                  </span>
                  <span className="text-xs text-slate-500">{m.escuela}</span>
                </span>
                <span className="block truncate text-xs text-slate-500">
                  {m.motivo}
                  {m.referencia ? ` · ${m.referencia}` : ''} · {fHora(m.fecha)}
                  {quien(m.usuario)}
                </span>
              </span>
              <span className="text-right">
                <span className={`block font-bold ${m.cantidad > 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                  {m.cantidad > 0 ? `+${m.cantidad}` : m.cantidad}
                </span>
                <span className="block text-xs text-slate-500">quedan {m.existencia}</span>
              </span>
            </li>
          ))}
        </ul>
      </Seccion>

      <Seccion icono={ShoppingCart} titulo="Compras de mercancía" cuenta={r.compras.length}>
        <ul className="divide-y divide-slate-100 text-sm">
          {r.compras.map((c) => (
            <li key={c.folio} className="flex items-center gap-3 py-2">
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold text-slate-800">{c.proveedor}</span>
                <span className="block text-xs text-slate-500">
                  {c.folio} · Fact. {c.factura} · {c.piezas} {plural(c.piezas, 'pieza', 'piezas')} ·{' '}
                  {c.pago === 'contado' ? 'De contado' : 'A crédito'}
                  {quien(c.usuario)}
                </span>
              </span>
              <span className="text-right">
                <span className={`block font-bold ${c.cancelada ? 'text-slate-400 line-through' : 'text-slate-900'}`}>{mxn2(c.total)}</span>
                {c.cancelada && <span className="block text-xs font-semibold text-red-600">Cancelada</span>}
              </span>
            </li>
          ))}
        </ul>
        {r.compras.some((c) => c.pago === 'contado' && c.registrada && !c.cancelada) && (
          <p className="mt-2 rounded-xl bg-amber-50 p-2 text-xs text-amber-900">
            Si alguna compra de contado se pagó con dinero de la caja, anótala en <b>Salidas de efectivo</b>.
          </p>
        )}
      </Seccion>

      <Seccion icono={PackageCheck} titulo="Entregas a clientes" cuenta={r.entregas.length}>
        <ul className="divide-y divide-slate-100 text-sm">
          {r.entregas.map((e) => (
            <li key={e.folio} className="flex items-center gap-3 py-2">
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold text-slate-800">{e.alumno}</span>
                <span className="block text-xs text-slate-500">
                  {e.folio} · {e.pedido} · {fHora(e.fecha)}
                  {quien(e.usuario)}
                </span>
              </span>
              <span className="font-bold text-slate-900">
                {e.piezas} {plural(e.piezas, 'pieza', 'piezas')}
              </span>
            </li>
          ))}
        </ul>
      </Seccion>
    </div>
  )
}
