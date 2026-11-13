import { Ban, CalendarRange, Landmark, Package, ShoppingCart } from 'lucide-react'
import { useState } from 'react'
import { BotonFlotante, Segmentado, TarjetaStat, Vacio } from '../../components/ui'
import { agruparRenglones, comprasDelMes, comprasOrdenadas, estadoPagoCompra, piezasCompra } from '../../domain/compras'
import type { Compra } from '../../domain/tipos'
import { useDatos } from '../../store/contextos'
import { fFecha, mxn, mxn2, plural } from '../../utils/formato'
import { ESTILO_TONO } from '../proveedores/estilos'
import { DetalleCompraHoja } from './DetalleCompraHoja'
import { NuevaCompraHoja } from './NuevaCompraHoja'

type Filtro = 'vigentes' | 'por-pagar' | 'canceladas'

export function ComprasPage() {
  const { datos } = useDatos()
  const [filtro, setFiltro] = useState<Filtro>('vigentes')
  const [nueva, setNueva] = useState(false)
  const [detalle, setDetalle] = useState<string | null>(null)

  const todas = comprasOrdenadas(datos)
  const vigentes = todas.filter((c) => !c.cancelada)
  const canceladas = todas.filter((c) => c.cancelada)
  const porPagar = vigentes.filter((c) => estadoPagoCompra(datos, c)?.tono !== 'pagado')

  const delMes = comprasDelMes(datos)
  const suma = (l: Compra[]) => l.reduce((s, c) => s + c.total, 0)
  const piezasMes = delMes.reduce((s, c) => s + piezasCompra(c), 0)

  const lista = filtro === 'vigentes' ? vigentes : filtro === 'por-pagar' ? porPagar : canceladas

  return (
    <div className="space-y-4 md:space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="col-span-2 rounded-2xl bg-navy-700 p-5 text-white shadow-sm">
          <p className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-navy-100 uppercase">
            <CalendarRange className="size-4" />
            Compras de este mes
          </p>
          <p className="mt-1 text-3xl font-extrabold">{mxn(suma(delMes))}</p>
          <p className="text-sm text-navy-100">
            {delMes.length} {plural(delMes.length, 'compra', 'compras')}
          </p>
        </div>
        <TarjetaStat icono={Package} titulo="Piezas del mes" valor={piezasMes.toLocaleString('es-MX')} nota="entraron al inventario" />
        <TarjetaStat
          icono={Landmark}
          titulo="Por pagar"
          valor={mxn(suma(porPagar))}
          nota={`${porPagar.length} ${plural(porPagar.length, 'compra', 'compras')} a crédito`}
          color={porPagar.length ? 'text-amber-600' : 'text-slate-400'}
        />
      </div>

      <div className="md:max-w-md">
        <Segmentado
          valor={filtro}
          onCambio={setFiltro}
          opciones={[
            { valor: 'vigentes', etiqueta: 'Todas', cuenta: vigentes.length },
            { valor: 'por-pagar', etiqueta: 'Por pagar', cuenta: porPagar.length },
            { valor: 'canceladas', etiqueta: 'Canceladas', cuenta: canceladas.length },
          ]}
        />
      </div>

      <div className="grid items-start gap-3 md:grid-cols-2 md:gap-4 xl:grid-cols-3">
        {lista.length ? (
          lista.map((c) => <TarjetaCompra key={c.id} compra={c} onAbrir={() => setDetalle(c.id)} />)
        ) : (
          <Vacio
            icono={ShoppingCart}
            titulo={filtro === 'vigentes' ? 'Aún no hay compras' : 'Nada por aquí'}
            texto={
              filtro === 'vigentes'
                ? 'Registra la mercancía que te entregan tus proveedores para que entre al inventario.'
                : filtro === 'por-pagar'
                  ? 'No hay compras pendientes de pago.'
                  : 'No hay compras canceladas.'
            }
          />
        )}
      </div>

      <BotonFlotante etiqueta="Nueva compra" onClick={() => setNueva(true)} />
      <NuevaCompraHoja abierta={nueva} onCerrar={() => setNueva(false)} onCreada={setDetalle} />
      <DetalleCompraHoja compraId={detalle} onCerrar={() => setDetalle(null)} />
    </div>
  )
}

function TarjetaCompra({ compra: c, onAbrir }: { compra: Compra; onAbrir(): void }) {
  const { datos } = useDatos()
  const estado = estadoPagoCompra(datos, c)
  const piezas = piezasCompra(c)
  const grupos = agruparRenglones(c)
  const borde = c.cancelada ? 'border-l-slate-300' : estado ? ESTILO_TONO[estado.tono].borde : 'border-l-slate-300'

  return (
    <button
      type="button"
      onClick={onAbrir}
      className={`fade-in w-full rounded-2xl border border-l-4 border-slate-200 bg-white p-4 text-left shadow-sm hover:border-slate-300 ${borde} ${
        c.cancelada ? 'opacity-60' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-bold text-slate-900">{c.proveedor}</p>
          <p className="text-xs text-slate-500">
            {c.id} · {fFecha(c.fecha)} · Fact. {c.factura}
          </p>
        </div>
        <p className="shrink-0 text-lg font-extrabold text-slate-900">{mxn2(c.total)}</p>
      </div>
      <p className="mt-2 line-clamp-2 text-sm text-slate-600">
        {piezas} {plural(piezas, 'pieza', 'piezas')} · {grupos.map((g) => g.prenda).join(', ')}
      </p>
      <div className="mt-2">
        {c.cancelada ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-600">
            <Ban className="size-3.5" />
            Cancelada
          </span>
        ) : (
          estado && <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${ESTILO_TONO[estado.tono].chip}`}>{estado.etiqueta}</span>
        )}
      </div>
    </button>
  )
}
