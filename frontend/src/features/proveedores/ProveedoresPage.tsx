import { AlarmClock, BookUser, Building2, CalendarClock, Landmark, PartyPopper } from 'lucide-react'
import { useState } from 'react'
import { BotonFlotante, Segmentado, TarjetaStat, Vacio } from '../../components/ui'
import { estadoCuenta } from '../../domain/proveedores'
import { api, seg, textoError } from '../../services/api'
import { useAviso, useDatos } from '../../store/contextos'
import { mxn, plural } from '../../utils/formato'
import { CuentaCard } from './CuentaCard'
import { DetalleCuentaHoja } from './DetalleCuentaHoja'
import { DirectorioProveedoresHoja } from './DirectorioProveedoresHoja'
import { NuevaCuentaHoja } from './NuevaCuentaHoja'

type Filtro = 'pendientes' | 'pagados' | 'todos'

export function ProveedoresPage() {
  const { datos, ejecutar } = useDatos()
  const { avisar } = useAviso()
  const [filtro, setFiltro] = useState<Filtro>('pendientes')
  const [detalle, setDetalle] = useState<string | null>(null)
  const [nueva, setNueva] = useState(false)
  const [directorio, setDirectorio] = useState(false)
  const nProveedores = (datos.catalogo?.proveedores ?? []).filter((p) => p.activo).length

  const cuentas = datos.proveedores
  const pendientes = cuentas.filter((c) => !c.pagado)
  const pagadas = cuentas.filter((c) => c.pagado)
  const vencidas = pendientes.filter((c) => estadoCuenta(c).tono === 'vencido')
  const pronto = pendientes.filter((c) => estadoCuenta(c).tono === 'pronto')
  const suma = (lista: typeof cuentas) => lista.reduce((s, c) => s + c.monto, 0)

  const lista = (filtro === 'pendientes' ? pendientes : filtro === 'pagados' ? pagadas : cuentas)
    .slice()
    .sort((a, b) => Number(a.pagado) - Number(b.pagado) || new Date(a.vence).getTime() - new Date(b.vence).getTime())

  const marcar = (id: string, pagado: boolean) => ejecutar(() => api.patch(`/cuentas/${seg(id)}/pago`, { pagado }))
  const pagar = async (id: string) => {
    const c = cuentas.find((x) => x.id === id)
    try {
      await marcar(id, true)
    } catch (e) {
      avisar(textoError(e, 'No se pudo registrar el pago'), 'alerta')
      return
    }
    setDetalle(null)
    avisar(`Pago a ${c?.proveedor ?? 'proveedor'} registrado`, 'ok', {
      etiqueta: 'Deshacer',
      hacer: () => void marcar(id, false).catch((e) => avisar(textoError(e), 'alerta')),
    })
  }
  const deshacer = async (id: string) => {
    try {
      await marcar(id, false)
      setDetalle(null)
    } catch (e) {
      avisar(textoError(e, 'No se pudo regresar a pendiente'), 'alerta')
    }
  }

  return (
    <div className="space-y-4 md:space-y-5">
      {/* Las cuentas por pagar son de la empresa, no de una escuela */}
      <div className="flex flex-wrap items-center gap-2">
        <p className="flex flex-1 items-center gap-2 rounded-xl bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-600">
          <Building2 className="size-4 shrink-0" />
          Cuentas de toda la empresa · todas las escuelas
        </p>
        <button
          type="button"
          onClick={() => setDirectorio(true)}
          className="flex h-10 items-center gap-2 rounded-xl border-2 border-slate-200 bg-white px-3 text-sm font-bold text-navy-700 hover:bg-slate-50"
        >
          <BookUser className="size-4" />
          Directorio de proveedores ({nProveedores})
        </button>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="col-span-2 rounded-2xl bg-navy-700 p-5 text-white shadow-sm">
          <p className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-navy-100 uppercase">
            <Landmark className="size-4" />
            Total por pagar
          </p>
          <p className="mt-1 text-3xl font-extrabold">{mxn(suma(pendientes))}</p>
          <p className="text-sm text-navy-100">
            {pendientes.length} {plural(pendientes.length, 'cuenta pendiente', 'cuentas pendientes')}
          </p>
        </div>
        <TarjetaStat
          icono={AlarmClock}
          titulo="Vencido"
          valor={mxn(suma(vencidas))}
          nota={`${vencidas.length} ${plural(vencidas.length, 'cuenta', 'cuentas')}`}
          color={vencidas.length ? 'text-red-600' : 'text-slate-400'}
        />
        <TarjetaStat
          icono={CalendarClock}
          titulo="Próx. 7 días"
          valor={mxn(suma(pronto))}
          nota={`${pronto.length} ${plural(pronto.length, 'cuenta', 'cuentas')}`}
          color="text-amber-600"
        />
      </div>

      <div className="md:max-w-md">
        <Segmentado
          valor={filtro}
          onCambio={setFiltro}
          opciones={[
            { valor: 'pendientes', etiqueta: 'Pendientes', cuenta: pendientes.length },
            { valor: 'pagados', etiqueta: 'Pagados', cuenta: pagadas.length },
            { valor: 'todos', etiqueta: 'Todos', cuenta: cuentas.length },
          ]}
        />
      </div>

      <div className="grid items-start gap-3 md:grid-cols-2 md:gap-4 xl:grid-cols-3">
        {lista.length ? (
          lista.map((c) => (
            <CuentaCard
              key={c.id}
              cuenta={c}
              onDetalle={() => setDetalle(c.id)}
              onPagar={() => pagar(c.id)}
              onDeshacer={() => deshacer(c.id)}
            />
          ))
        ) : (
          <Vacio icono={PartyPopper} titulo="¡Todo al corriente!" texto="No hay cuentas pendientes con proveedores." />
        )}
      </div>

      <BotonFlotante etiqueta="Nueva cuenta" onClick={() => setNueva(true)} />
      <DetalleCuentaHoja cuentaId={detalle} onCerrar={() => setDetalle(null)} onPagar={pagar} onDeshacer={deshacer} />
      <DirectorioProveedoresHoja abierta={directorio} onCerrar={() => setDirectorio(false)} />
      <NuevaCuentaHoja
        abierta={nueva}
        onCerrar={() => setNueva(false)}
        onCreada={(id) => {
          setFiltro('pendientes')
          setDetalle(id)
        }}
      />
    </div>
  )
}
