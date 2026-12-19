import { HandCoins, Package, Scissors, Search, SearchX, Wallet } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { Exportar } from '../../components/Exportar'
import { BotonFlotante, Segmentado, TarjetaStat, Vacio } from '../../components/ui'
import { hojaPedidos, nombreAlcance, subtitulo } from '../../domain/reportes'
import { escuelaDe } from '../../domain/catalogo'
import { abonadoPedido, estaPagado, listasParaEntregar, porSurtir, saldoPedido, ultimoAbono } from '../../domain/pedidos'
import { useAviso, useDatos, useEscuela, useUi } from '../../store/contextos'
import { mxn, normalizar, plural } from '../../utils/formato'
import { AbonoHoja } from './AbonoHoja'
import { CorreccionesHoja } from './CorreccionesHoja'
import { EntregaHoja } from './EntregaHoja'
import { NuevoPedidoHoja } from './NuevoPedidoHoja'
import { PedidoCard } from './PedidoCard'

type Filtro = 'todos' | 'saldo' | 'pagado' | 'taller' | 'cancelados'

const ETIQUETA_FILTRO: Record<Filtro, string> = {
  todos: 'Todos los pedidos',
  saldo: 'Con saldo',
  pagado: 'Liquidados',
  taller: 'Con piezas en taller',
  cancelados: 'Cancelados',
}

export function PedidosPage() {
  const { datos } = useDatos()
  const { escuela } = useEscuela()
  const { setRecibo } = useUi()
  const { avisar } = useAviso()
  const navegar = useNavigate()

  const [busqueda, setBusqueda] = useState('')
  const [filtro, setFiltro] = useState<Filtro>('todos')
  const [abonoDe, setAbonoDe] = useState<string | null>(null)
  const [entregaDe, setEntregaDe] = useState<string | null>(null)
  const [corregirDe, setCorregirDe] = useState<string | null>(null)
  const [nuevo, setNuevo] = useState(false)

  // datos.pedidos ya viene solo con los de la escuela activa
  const encontrados = useMemo(() => {
    const q = normalizar(busqueda.trim())
    return datos.pedidos.filter((p) => {
      if (!q) return true
      const texto = [p.id, p.alumno, p.tutor, p.tel, escuelaDe(p.escuela).nombre, p.grado, ...p.items.map((i) => i.prenda)].join(' ')
      return normalizar(texto).includes(q)
    })
  }, [datos.pedidos, busqueda])
  // Los cancelados no cuentan en las cifras ni en las demás pestañas
  const base = encontrados.filter((p) => !p.cancelado)
  const cancelados = encontrados.filter((p) => p.cancelado)

  const conSaldo = base.filter((p) => !estaPagado(p))
  const pagados = base.filter(estaPagado)
  const enTaller = base.filter((p) => porSurtir(p) > 0)
  const lista = (
    filtro === 'saldo'
      ? conSaldo
      : filtro === 'pagado'
        ? pagados
        : filtro === 'taller'
          ? enTaller
          : filtro === 'cancelados'
            ? cancelados
            : base
  )
    .slice()
    .sort((a, b) => Number(estaPagado(a)) - Number(estaPagado(b)) || new Date(b.fecha).getTime() - new Date(a.fecha).getTime())

  const porCobrar = conSaldo.reduce((s, p) => s + saldoPedido(p), 0)
  const cobrado = base.reduce((s, p) => s + abonadoPedido(p), 0)
  const listas = base.reduce((s, p) => s + listasParaEntregar(p), 0)
  const piezasTaller = base.reduce((s, p) => s + porSurtir(p), 0)

  const verRecibo = (pedidoId: string) => {
    const p = datos.pedidos.find((x) => x.id === pedidoId)
    const ult = p && ultimoAbono(p)
    if (!ult) {
      avisar('Este pedido aún no tiene abonos registrados.', 'alerta')
      return
    }
    setRecibo({ pedidoId, folio: ult.folio })
    navegar('/recibo')
  }

  return (
    <div className="space-y-4 md:space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <TarjetaStat
          icono={HandCoins}
          titulo="Por cobrar"
          valor={mxn(porCobrar)}
          nota={`${conSaldo.length} ${plural(conSaldo.length, 'pedido', 'pedidos')} con saldo`}
          color="text-red-600"
        />
        <TarjetaStat
          icono={Wallet}
          titulo="Cobrado"
          valor={mxn(cobrado)}
          nota={`${pagados.length} ${plural(pagados.length, 'liquidado', 'liquidados')}`}
          color="text-emerald-600"
        />
        <TarjetaStat icono={Package} titulo="Por retirar" valor={listas} nota="piezas apartadas en tienda" color="text-amber-600" />
        <TarjetaStat icono={Scissors} titulo="En taller" valor={piezasTaller} nota="piezas por surtir" color="text-purple-700" />
      </div>

      <div className="space-y-4 lg:flex lg:items-end lg:gap-6 lg:space-y-0">
        <label className="relative block lg:w-[28rem] lg:shrink-0">
          <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar alumno, papá, folio o prenda…"
            autoComplete="off"
            className="h-14 w-full rounded-2xl border-2 border-slate-200 bg-white pr-4 pl-12 text-base shadow-sm placeholder:text-slate-400 focus:border-navy-500 focus:outline-none"
          />
        </label>
        <Exportar
          className="lg:ml-auto"
          archivo={`pedidos-${escuelaDe(escuela).corto}`}
          hojas={() => [
            hojaPedidos(
              lista,
              subtitulo(nombreAlcance(escuela), ETIQUETA_FILTRO[filtro], busqueda.trim() && `Búsqueda: "${busqueda.trim()}"`),
            ),
          ]}
        />
      </div>

      <div className="md:max-w-xl">
        <Segmentado
          valor={filtro}
          onCambio={setFiltro}
          opciones={[
            { valor: 'todos', etiqueta: 'Todos', cuenta: base.length },
            { valor: 'saldo', etiqueta: 'Saldo', cuenta: conSaldo.length },
            { valor: 'pagado', etiqueta: 'Pagados', cuenta: pagados.length },
            { valor: 'taller', etiqueta: 'Taller', cuenta: enTaller.length },
            ...(cancelados.length || filtro === 'cancelados'
              ? [{ valor: 'cancelados' as const, etiqueta: 'Cancelados', cuenta: cancelados.length }]
              : []),
          ]}
        />
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-2 2xl:grid-cols-3">
        {lista.length ? (
          lista.map((p) => (
            <PedidoCard
              key={p.id}
              pedido={p}
              onAbonar={() => setAbonoDe(p.id)}
              onVerRecibo={() => verRecibo(p.id)}
              onEntregar={() => setEntregaDe(p.id)}
              onCorregir={() => setCorregirDe(p.id)}
            />
          ))
        ) : (
          <Vacio
            icono={SearchX}
            titulo="Sin resultados"
            texto={
              busqueda.trim() ? 'Prueba con otro nombre o cambia de escuela en el encabezado.' : 'Esta escuela todavía no tiene pedidos.'
            }
          />
        )}
      </div>

      <BotonFlotante etiqueta="Nuevo pedido" onClick={() => setNuevo(true)} />
      <AbonoHoja pedidoId={abonoDe} onCerrar={() => setAbonoDe(null)} />
      <EntregaHoja pedidoId={entregaDe} onCerrar={() => setEntregaDe(null)} />
      <CorreccionesHoja pedidoId={corregirDe} onCerrar={() => setCorregirDe(null)} />
      <NuevoPedidoHoja abierta={nuevo} onCerrar={() => setNuevo(false)} />
    </div>
  )
}
