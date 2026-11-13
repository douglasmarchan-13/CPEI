import { AlarmClock, CalendarClock, Landmark, PartyPopper } from 'lucide-react'
import { useState } from 'react'
import { BotonFlotante, Segmentado, TarjetaStat, Vacio } from '../../components/ui'
import { marcarCuenta } from '../../domain/operaciones'
import { estadoCuenta } from '../../domain/proveedores'
import { useAviso, useDatos } from '../../store/contextos'
import { mxn, plural } from '../../utils/formato'
import { CuentaCard } from './CuentaCard'
import { DetalleCuentaHoja } from './DetalleCuentaHoja'
import { NuevaCuentaHoja } from './NuevaCuentaHoja'

type Filtro = 'pendientes' | 'pagados' | 'todos'

export function ProveedoresPage() {
  const { datos, actualizar } = useDatos()
  const { avisar } = useAviso()
  const [filtro, setFiltro] = useState<Filtro>('pendientes')
  const [detalle, setDetalle] = useState<string | null>(null)
  const [nueva, setNueva] = useState(false)

  const cuentas = datos.proveedores
  const pendientes = cuentas.filter((c) => !c.pagado)
  const pagadas = cuentas.filter((c) => c.pagado)
  const vencidas = pendientes.filter((c) => estadoCuenta(c).tono === 'vencido')
  const pronto = pendientes.filter((c) => estadoCuenta(c).tono === 'pronto')
  const suma = (lista: typeof cuentas) => lista.reduce((s, c) => s + c.monto, 0)

  const lista = (filtro === 'pendientes' ? pendientes : filtro === 'pagados' ? pagadas : cuentas)
    .slice()
    .sort((a, b) => Number(a.pagado) - Number(b.pagado) || new Date(a.vence).getTime() - new Date(b.vence).getTime())

  const pagar = (id: string) => {
    const c = cuentas.find((x) => x.id === id)
    actualizar((d) => marcarCuenta(d, id, true))
    setDetalle(null)
    avisar(`Pago a ${c?.proveedor ?? 'proveedor'} registrado`, 'ok', {
      etiqueta: 'Deshacer',
      hacer: () => actualizar((d) => marcarCuenta(d, id, false)),
    })
  }
  const deshacer = (id: string) => {
    actualizar((d) => marcarCuenta(d, id, false))
    setDetalle(null)
  }

  return (
    <div className="space-y-4 md:space-y-5">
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
