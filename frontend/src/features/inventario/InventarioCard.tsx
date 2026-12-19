import { History, Package, PackagePlus, Scissors, SlidersHorizontal } from 'lucide-react'
import { BadgeEscuela, IconoPrenda } from '../../components/ui'
import { TALLAS, escuelaDe, minimoDe, precioDe } from '../../domain/catalogo'
import { apartadas, enTallerPara, piezasTotales, tallasPorResurtir } from '../../domain/inventario'
import type { ItemInventario, Talla } from '../../domain/tipos'
import { useDatos } from '../../store/contextos'
import { mxn } from '../../utils/formato'
import type { ModoInventario } from './MovimientoHojas'

export function InventarioCard({
  item: it,
  soloPocas,
  onAbrir,
}: {
  item: ItemInventario
  soloPocas: boolean
  onAbrir(modo: ModoInventario | 'compra'): void
}) {
  const { datos } = useDatos()
  const tallas = soloPocas ? tallasPorResurtir(datos, it) : TALLAS
  const conApartadas = TALLAS.map((t) => [t, apartadas(datos, it.escuela, it.prenda, t)] as const).filter(([, n]) => n > 0)
  const conTaller = TALLAS.map((t) => [t, enTallerPara(datos, it.escuela, it.prenda, t)] as const).filter(([, n]) => n > 0)
  const lista = (arr: readonly (readonly [Talla, number])[]) => arr.map(([t, n]) => `T${t} ×${n}`).join(', ')

  return (
    <article className="fade-in rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-start gap-3">
        <div className="grid size-12 shrink-0 place-items-center rounded-xl bg-navy-50 text-navy-700">
          <IconoPrenda prenda={it.prenda} className="size-6" />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="leading-snug font-bold text-slate-900">{it.prenda}</h3>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            <BadgeEscuela escuela={escuelaDe(it.escuela)} />
            <span className="text-sm font-semibold text-slate-500">
              {mxn(precioDe(it, TALLAS[0]))} – {mxn(precioDe(it, TALLAS[TALLAS.length - 1]))}
            </span>
            <span className="text-xs text-slate-400" title="Se avisa cuando una talla tiene estas piezas libres o menos">
              · mín. {minimoDe(it)}
            </span>
          </div>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-2xl leading-none font-extrabold text-slate-900">{piezasTotales(it)}</p>
          <p className="text-xs text-slate-500">piezas</p>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2">
        {tallas.map((t) => (
          <CuadroTalla key={t} item={it} talla={t} apartadas={apartadas(datos, it.escuela, it.prenda, t)} />
        ))}
      </div>

      {(conApartadas.length > 0 || conTaller.length > 0) && (
        <div className="mt-3 space-y-1.5 text-xs">
          {conApartadas.length > 0 && (
            <p className="flex items-start gap-1.5 rounded-lg bg-amber-50 px-2.5 py-2 text-amber-900">
              <Package className="size-4 shrink-0 text-amber-600" />
              <span>
                <b>Apartadas para pedidos:</b> {lista(conApartadas)}
              </span>
            </p>
          )}
          {conTaller.length > 0 && (
            <p className="flex items-start gap-1.5 rounded-lg bg-purple-50 px-2.5 py-2 text-purple-900">
              <Scissors className="size-4 shrink-0 text-purple-600" />
              <span>
                <b>En taller para pedidos:</b> {lista(conTaller)}
              </span>
            </p>
          )}
        </div>
      )}

      <div className="mt-3 grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => onAbrir('compra')}
          title="Registrar compra de esta prenda"
          className="flex h-11 items-center justify-center gap-1.5 rounded-xl bg-navy-700 text-sm font-bold text-white hover:bg-navy-800"
        >
          <PackagePlus className="size-4" />
          Compra
        </button>
        <button
          type="button"
          onClick={() => onAbrir('ajuste')}
          className="flex h-11 items-center justify-center gap-1.5 rounded-xl border-2 border-slate-200 text-sm font-bold text-slate-700 hover:bg-slate-50"
        >
          <SlidersHorizontal className="size-4" />
          Ajuste
        </button>
        <button
          type="button"
          onClick={() => onAbrir('kardex')}
          className="flex h-11 items-center justify-center gap-1.5 rounded-xl border-2 border-slate-200 text-sm font-bold text-slate-700 hover:bg-slate-50"
        >
          <History className="size-4" />
          Movimientos
        </button>
      </div>
    </article>
  )
}

function CuadroTalla({ item, talla, apartadas }: { item: ItemInventario; talla: Talla; apartadas: number }) {
  const n = item.stock[talla]
  // El aviso va con las piezas libres: lo apartado para pedidos ya no se puede vender
  const libres = Math.max(0, n - apartadas)
  const cero = libres === 0
  const pocas = libres <= minimoDe(item)
  const caja = cero ? 'border-red-300 bg-red-50' : pocas ? 'border-orange-300 bg-orange-50' : 'border-slate-200 bg-slate-50'
  const color = cero ? 'text-red-600' : pocas ? 'text-orange-600' : 'text-slate-900'
  const etiqueta = cero ? 'text-red-600' : pocas ? 'text-orange-600' : 'text-slate-400'

  return (
    <div className={`rounded-xl border-2 p-2 text-center ${caja}`}>
      <p className="text-[11px] font-bold tracking-wide text-slate-500 uppercase">Talla {talla}</p>
      <p className="text-[11px] font-bold text-navy-600">{mxn(precioDe(item, talla))}</p>
      <p className={`text-3xl leading-tight font-extrabold ${color}`}>{n}</p>
      <p className={`text-[10px] leading-4 font-extrabold tracking-wide uppercase ${etiqueta}`}>
        {n === 0 ? 'Agotado' : cero ? 'Todo apartado' : pocas ? (apartadas ? `${libres} libres` : 'Pocas piezas') : 'piezas'}
      </p>
    </div>
  )
}
