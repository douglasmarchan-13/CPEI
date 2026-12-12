import { Funnel, FunnelX, Package, PackageCheck, Scissors, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { TarjetaStat, Vacio } from '../../components/ui'
import { TALLAS, precioDe } from '../../domain/catalogo'
import { enTallerPara, piezasTotales, tallasConPocas } from '../../domain/inventario'
import { useDatos } from '../../store/contextos'
import { mxn, plural } from '../../utils/formato'
import { NuevaCompraHoja } from '../compras/NuevaCompraHoja'
import { InventarioCard } from './InventarioCard'
import { InventarioHoja, type ModoInventario } from './MovimientoHojas'

export function InventarioPage() {
  const { datos } = useDatos()
  const [soloPocas, setSoloPocas] = useState(false)
  const [hoja, setHoja] = useState<{ modo: ModoInventario; itemId: string } | null>(null)
  const [compraDe, setCompraDe] = useState<string | null>(null)

  // datos.inventario ya viene solo con lo de la escuela activa
  const items = datos.inventario
  const piezas = items.reduce((s, it) => s + piezasTotales(it), 0)
  const valor = items.reduce((s, it) => s + TALLAS.reduce((x, t) => x + it.stock[t] * precioDe(it, t), 0), 0)
  const pocas = items.reduce((s, it) => s + tallasConPocas(it).length, 0)
  const agotadas = items.reduce((s, it) => s + TALLAS.filter((t) => it.stock[t] === 0).length, 0)
  const taller = items.reduce((s, it) => s + TALLAS.reduce((x, t) => x + enTallerPara(datos, it.escuela, it.prenda, t), 0), 0)
  const visibles = soloPocas ? items.filter((it) => tallasConPocas(it).length > 0) : items

  return (
    <div className="space-y-4 md:space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <TarjetaStat
          icono={Package}
          titulo="Piezas"
          valor={piezas.toLocaleString('es-MX')}
          nota={`${items.length} ${plural(items.length, 'prenda', 'prendas')}`}
        />
        <TarjetaStat
          icono={TriangleAlert}
          titulo="Por resurtir"
          valor={pocas}
          nota={agotadas ? `${agotadas} ${plural(agotadas, 'talla agotada', 'tallas agotadas')}` : '3 piezas o menos'}
          color={pocas ? 'text-orange-600' : 'text-emerald-600'}
        />
        <TarjetaStat icono={PackageCheck} titulo="Valor" valor={mxn(valor)} nota="a precio de venta" />
        <TarjetaStat icono={Scissors} titulo="En taller" valor={taller} nota="piezas para pedidos" color="text-purple-700" />
      </div>

      <div>
        <button
          type="button"
          onClick={() => setSoloPocas((v) => !v)}
          className={`flex h-12 w-full items-center justify-center gap-2 rounded-2xl border-2 px-4 font-semibold lg:w-auto ${
            soloPocas ? 'border-orange-300 bg-orange-50 text-orange-700' : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
          }`}
        >
          {soloPocas ? <FunnelX className="size-5" /> : <Funnel className="size-5" />}
          {soloPocas ? 'Mostrando solo pocas piezas · Ver todo' : 'Ver solo tallas con pocas piezas'}
        </button>
      </div>

      <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
        {visibles.length ? (
          visibles.map((it) => (
            <InventarioCard
              key={it.id}
              item={it}
              soloPocas={soloPocas}
              onAbrir={(modo) => (modo === 'compra' ? setCompraDe(it.id) : setHoja({ modo, itemId: it.id }))}
            />
          ))
        ) : items.length ? (
          <Vacio icono={PackageCheck} titulo="Inventario completo" texto="No hay tallas con pocas piezas en esta escuela." />
        ) : (
          <Vacio
            icono={Package}
            titulo="Sin prendas"
            texto="Esta escuela todavía no tiene artículos. El gerente los da de alta en Catálogo."
          />
        )}
      </div>

      <InventarioHoja modo={hoja?.modo ?? null} itemId={hoja?.itemId ?? null} onCerrar={() => setHoja(null)} />
      <NuevaCompraHoja abierta={!!compraDe} itemInicial={compraDe} onCerrar={() => setCompraDe(null)} />
    </div>
  )
}
