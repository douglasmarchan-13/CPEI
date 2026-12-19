import { ClipboardList, Funnel, FunnelX, History, Package, PackageCheck, Scissors, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { Exportar } from '../../components/Exportar'
import { TarjetaStat, Vacio } from '../../components/ui'
import { hojaInventario, nombreAlcance, subtitulo } from '../../domain/reportes'
import { AVISO_INVENTARIO, TALLAS, escuelaDe, precioDe, seOfrece } from '../../domain/catalogo'
import { enTallerPara, piezasTotales, porResurtir } from '../../domain/inventario'
import type { Talla } from '../../domain/tipos'
import { useDatos, useEscuela } from '../../store/contextos'
import { mxn, plural } from '../../utils/formato'
import { NuevaCompraHoja } from '../compras/NuevaCompraHoja'
import { InventarioCard } from './InventarioCard'
import { InventarioHoja, type ModoInventario } from './MovimientoHojas'
import { ResurtirHoja } from './ResurtirHoja'

export function InventarioPage() {
  const { datos } = useDatos()
  const { escuela } = useEscuela()
  const [soloPocas, setSoloPocas] = useState(false)
  const [hoja, setHoja] = useState<{ modo: ModoInventario; itemId: string } | null>(null)
  const [compra, setCompra] = useState<{ itemId: string; piezas?: Partial<Record<Talla, number>> } | null>(null)
  const [lista, setLista] = useState(false)

  // datos.inventario ya viene solo con lo de la escuela activa; lo dado de baja se ve en Catálogo
  const items = datos.inventario.filter(seOfrece)
  const piezas = items.reduce((s, it) => s + piezasTotales(it), 0)
  const valor = items.reduce((s, it) => s + TALLAS.reduce((x, t) => x + it.stock[t] * precioDe(it, t), 0), 0)
  // Por resurtir: piezas libres (sin lo apartado) en el mínimo o menos
  const resurtir = porResurtir(datos, items)
  const pocas = resurtir.length
  const agotadas = resurtir.filter((r) => r.disponible === 0).length
  const taller = items.reduce((s, it) => s + TALLAS.reduce((x, t) => x + enTallerPara(datos, it.escuela, it.prenda, t), 0), 0)
  const visibles = soloPocas ? items.filter((it) => resurtir.some((r) => r.item === it)) : items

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
          nota={
            agotadas
              ? `${agotadas} ${plural(agotadas, 'talla sin piezas libres', 'tallas sin piezas libres')}`
              : `${AVISO_INVENTARIO.minimo} piezas libres o menos`
          }
          color={pocas ? 'text-orange-600' : 'text-emerald-600'}
        />
        <TarjetaStat icono={PackageCheck} titulo="Valor" valor={mxn(valor)} nota="a precio de venta" />
        <TarjetaStat icono={Scissors} titulo="En taller" valor={taller} nota="piezas para pedidos" color="text-purple-700" />
      </div>

      <div className="flex flex-col gap-3 lg:flex-row">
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
        <button
          type="button"
          onClick={() => setLista(true)}
          className="flex h-12 items-center justify-center gap-2 rounded-2xl border-2 border-slate-200 bg-white px-4 font-semibold text-navy-700 hover:border-slate-300"
        >
          <ClipboardList className="size-5" />
          Lista para resurtir{pocas > 0 && ` (${pocas})`}
        </button>
        <Link
          to="/inventario/movimientos"
          className="flex h-12 items-center justify-center gap-2 rounded-2xl border-2 border-slate-200 bg-white px-4 font-semibold text-navy-700 hover:border-slate-300"
        >
          <History className="size-5" />
          Movimientos de toda la escuela
        </Link>
        <Exportar
          className="lg:ml-auto lg:self-center"
          archivo={`inventario-${escuelaDe(escuela).corto}`}
          hojas={() => [hojaInventario(visibles, subtitulo(nombreAlcance(escuela), soloPocas && 'Solo tallas con pocas piezas'))]}
        />
      </div>

      <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
        {visibles.length ? (
          visibles.map((it) => (
            <InventarioCard
              key={it.id}
              item={it}
              soloPocas={soloPocas}
              onAbrir={(modo) => (modo === 'compra' ? setCompra({ itemId: it.id }) : setHoja({ modo, itemId: it.id }))}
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
      <ResurtirHoja
        abierta={lista}
        renglones={resurtir}
        onCerrar={() => setLista(false)}
        onComprar={(itemId, piezas) => {
          setLista(false)
          setCompra({ itemId, piezas })
        }}
      />
      <NuevaCompraHoja abierta={!!compra} itemInicial={compra?.itemId} piezasIniciales={compra?.piezas} onCerrar={() => setCompra(null)} />
    </div>
  )
}
