import { ChevronRight, HandCoins, Pencil, Search, SearchX, UserRound, Users } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { Hoja } from '../../components/Hoja'
import { BadgeEscuela, Campo, IconoWhatsApp, Segmentado, TarjetaStat, Vacio, claseInput } from '../../components/ui'
import { PARENTESCOS, escuelaDe } from '../../domain/catalogo'
import type { Cliente, ClienteDetalle } from '../../domain/clientes'
import { api, textoError } from '../../services/api'
import { useAviso, useDatos, useEscuela } from '../../store/contextos'
import { useEnvio } from '../../store/useEnvio'
import { fCorta, fTel, mxn, normalizar, plural, soloDigitos } from '../../utils/formato'

type Filtro = 'todos' | 'saldo'

/** Clientes de la tienda (todas las escuelas): sus alumnos, pedidos y lo que deben */
export function ClientesPage() {
  const { datos } = useDatos()
  const [clientes, setClientes] = useState<Cliente[] | null>(null)
  const [error, setError] = useState('')
  const [busqueda, setBusqueda] = useState('')
  const [filtro, setFiltro] = useState<Filtro>('todos')
  const [abierto, setAbierto] = useState<string | null>(null)

  const cargar = useCallback(async () => {
    try {
      setClientes(await api.get<Cliente[]>('/clientes'))
      setError('')
    } catch (e) {
      setError(textoError(e, 'No se pudieron cargar los clientes'))
    }
  }, [])

  // Se vuelve a cargar cuando cambian los datos (pedido nuevo, abono…)
  useEffect(() => {
    void cargar()
  }, [cargar, datos])

  const base = useMemo(() => {
    const q = normalizar(busqueda.trim())
    const qTel = soloDigitos(busqueda)
    return (clientes ?? []).filter((c) => {
      if (!q) return true
      if (qTel.length >= 3 && c.tel.includes(qTel)) return true
      return normalizar([c.nombre, ...c.alumnos.map((a) => a.nombre)].join(' ')).includes(q)
    })
  }, [clientes, busqueda])
  const conSaldo = base.filter((c) => c.saldo > 0)
  const lista = filtro === 'saldo' ? conSaldo : base
  const porCobrar = conSaldo.reduce((s, c) => s + c.saldo, 0)

  return (
    <div className="space-y-4 md:space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:max-w-xl">
        <TarjetaStat
          icono={Users}
          titulo="Clientes"
          valor={clientes ? base.length : '…'}
          nota={`${base.reduce((s, c) => s + c.alumnos.length, 0)} alumnos`}
        />
        <TarjetaStat
          icono={HandCoins}
          titulo="Por cobrar"
          valor={mxn(porCobrar)}
          nota={`${conSaldo.length} ${plural(conSaldo.length, 'cliente debe', 'clientes deben')}`}
          color="text-red-600"
        />
      </div>

      <label className="relative block lg:w-[28rem]">
        <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-slate-400" />
        <input
          type="search"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar papá, mamá, alumno o WhatsApp…"
          autoComplete="off"
          className="h-14 w-full rounded-2xl border-2 border-slate-200 bg-white pr-4 pl-12 text-base shadow-sm placeholder:text-slate-400 focus:border-navy-500 focus:outline-none"
        />
      </label>

      <div className="md:max-w-xs">
        <Segmentado
          valor={filtro}
          onCambio={setFiltro}
          opciones={[
            { valor: 'todos', etiqueta: 'Todos', cuenta: base.length },
            { valor: 'saldo', etiqueta: 'Con saldo', cuenta: conSaldo.length },
          ]}
        />
      </div>

      {error && <p className="text-sm font-semibold text-red-600">{error}</p>}

      <ul className="grid items-start gap-3 lg:grid-cols-2 2xl:grid-cols-3">
        {clientes && !lista.length ? (
          <Vacio
            icono={SearchX}
            titulo="Sin clientes"
            texto={busqueda.trim() ? 'Prueba con otro nombre o teléfono.' : 'Los clientes se dan de alta solos al crear un pedido.'}
          />
        ) : (
          lista.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => setAbierto(c.id)}
                className="flex w-full items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm hover:border-slate-300"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-navy-50 text-navy-700">
                  <UserRound className="size-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold text-slate-900">
                    {c.nombre || 'Sin nombre'}
                    {c.parentesco && <span className="font-normal text-slate-500"> · {c.parentesco}</span>}
                  </span>
                  <span className="block text-sm text-slate-500">
                    {c.tel ? fTel(c.tel) : 'Sin WhatsApp'} · {c.pedidos} {plural(c.pedidos, 'pedido', 'pedidos')}
                  </span>
                  <span className="mt-2 flex flex-wrap gap-1.5">
                    {c.alumnos.map((a) => (
                      <span key={a.nombre} className="inline-flex items-center gap-1.5 text-xs text-slate-700">
                        <BadgeEscuela escuela={escuelaDe(a.escuela)} />
                        {a.nombre}
                      </span>
                    ))}
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  <span className={`block font-extrabold ${c.saldo > 0 ? 'text-red-600' : 'text-emerald-600'}`}>
                    {c.saldo > 0 ? mxn(c.saldo) : 'Al corriente'}
                  </span>
                  {c.saldo > 0 && <span className="block text-xs text-slate-500">por pagar</span>}
                  <ChevronRight className="mt-2 ml-auto size-5 text-slate-300" />
                </span>
              </button>
            </li>
          ))
        )}
      </ul>

      <DetalleCliente id={abierto} onCerrar={() => setAbierto(null)} onCambio={cargar} />
    </div>
  )
}

function DetalleCliente({ id, onCerrar, onCambio }: { id: string | null; onCerrar(): void; onCambio(): Promise<void> }) {
  const [c, setC] = useState<ClienteDetalle | null>(null)
  const [error, setError] = useState('')
  const [editando, setEditando] = useState(false)

  useEffect(() => {
    setC(null)
    setEditando(false)
    setError('')
    if (!id) return
    api
      .get<ClienteDetalle>(`/clientes/${id}`)
      .then(setC)
      .catch((e: unknown) => setError(textoError(e, 'No se pudo cargar el cliente')))
  }, [id])

  return (
    <Hoja abierta={id != null} onCerrar={onCerrar} titulo={c?.nombre || 'Cliente'} subtitulo={c?.parentesco || undefined} ancho="lg">
      {error && <p className="text-sm font-semibold text-red-600">{error}</p>}
      {!c && !error && <p className="text-sm text-slate-500">Cargando…</p>}
      {c &&
        (editando ? (
          <EditarCliente
            cliente={c}
            onListo={async (nuevo) => {
              setC(nuevo)
              setEditando(false)
              await onCambio()
            }}
            onCancelar={() => setEditando(false)}
          />
        ) : (
          <Resumen cliente={c} onEditar={() => setEditando(true)} onCerrar={onCerrar} />
        ))}
    </Hoja>
  )
}

function Resumen({ cliente: c, onEditar, onCerrar }: { cliente: ClienteDetalle; onEditar(): void; onCerrar(): void }) {
  const { elegir } = useEscuela()
  const navegar = useNavigate()

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        {c.tel ? (
          <a
            href={`https://wa.me/52${c.tel}`}
            target="_blank"
            rel="noreferrer"
            className="flex h-11 items-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-bold text-white hover:bg-emerald-700"
          >
            <IconoWhatsApp className="size-5" /> {fTel(c.tel)}
          </a>
        ) : (
          <span className="text-sm text-slate-500">Sin WhatsApp</span>
        )}
        <button
          type="button"
          onClick={onEditar}
          className="flex h-11 items-center gap-2 rounded-xl border-2 border-slate-200 px-4 text-sm font-bold text-slate-700 hover:border-slate-300"
        >
          <Pencil className="size-4" /> Corregir nombre
        </button>
      </div>

      <div className="grid grid-cols-3 gap-2 text-center">
        <Dato titulo="Pedidos" valor={String(c.pedidos)} />
        <Dato titulo="Total" valor={mxn(c.total)} />
        <Dato titulo="Debe" valor={mxn(c.saldo)} color={c.saldo > 0 ? 'text-red-600' : 'text-emerald-600'} />
      </div>

      <section>
        <h3 className="mb-2 font-extrabold text-slate-900">Alumnos</h3>
        <ul className="space-y-1.5">
          {c.alumnos.map((a) => (
            <li key={a.nombre} className="flex items-center gap-2 text-sm">
              <BadgeEscuela escuela={escuelaDe(a.escuela)} />
              <span className="font-semibold text-slate-800">{a.nombre}</span>
              <span className="text-slate-500">{a.grado}</span>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h3 className="mb-2 font-extrabold text-slate-900">Pedidos</h3>
        <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200">
          {c.lista.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => {
                  // Los pedidos se trabajan por escuela: abre la del pedido
                  elegir(p.escuela)
                  onCerrar()
                  navegar('/pedidos')
                }}
                className="flex w-full items-center gap-3 p-3 text-left hover:bg-slate-50"
              >
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-slate-800">
                    {p.id} · {p.alumno}
                  </span>
                  <span className="flex items-center gap-1.5 text-xs text-slate-500">
                    <BadgeEscuela escuela={escuelaDe(p.escuela)} /> {fCorta(p.fecha)} · {mxn(p.resumen.total)}
                  </span>
                </span>
                <span className={`text-sm font-bold ${p.resumen.saldo > 0 ? 'text-red-600' : 'text-emerald-600'}`}>
                  {p.resumen.saldo > 0 ? `Debe ${mxn(p.resumen.saldo)}` : 'Pagado'}
                </span>
                <ChevronRight className="size-4 text-slate-300" />
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

function Dato({ titulo, valor, color = 'text-slate-900' }: { titulo: string; valor: string; color?: string }) {
  return (
    <div className="rounded-2xl bg-slate-50 p-3">
      <p className="text-xs font-bold text-slate-500 uppercase">{titulo}</p>
      <p className={`text-lg font-extrabold ${color}`}>{valor}</p>
    </div>
  )
}

function EditarCliente({
  cliente,
  onListo,
  onCancelar,
}: {
  cliente: ClienteDetalle
  onListo(c: ClienteDetalle): Promise<void>
  onCancelar(): void
}) {
  const { enviando, enviar } = useEnvio()
  const { avisar } = useAviso()
  const { recargar } = useDatos()
  const [nombre, setNombre] = useState(cliente.nombre)
  const [parentesco, setParentesco] = useState(cliente.parentesco)
  const [error, setError] = useState('')

  const guardar = () => {
    if (!nombre.trim()) {
      setError('Escribe el nombre.')
      return
    }
    void enviar(async () => {
      try {
        const nuevo = await api.patch<ClienteDetalle>(`/clientes/${cliente.id}`, { nombre, parentesco })
        await recargar()
        await onListo(nuevo)
        avisar('Cliente actualizado', 'ok')
      } catch (e) {
        setError(textoError(e, 'No se pudo guardar'))
      }
    })
  }

  return (
    <div className="space-y-4">
      <Campo etiqueta="Nombre">
        <input className={claseInput} value={nombre} onChange={(e) => setNombre(e.target.value)} autoFocus />
      </Campo>
      <div className="flex flex-wrap gap-2">
        {PARENTESCOS.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setParentesco(p)}
            className={`h-11 rounded-full border-2 px-4 text-sm font-bold ${parentesco === p ? 'border-navy-600 bg-navy-700 text-white' : 'border-slate-200 text-slate-600 hover:border-slate-300'}`}
          >
            {p}
          </button>
        ))}
      </div>
      <p className="text-xs text-slate-500">El cambio se aplica también a sus pedidos y recibos.</p>
      {error && <p className="text-sm font-semibold text-red-600">{error}</p>}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={onCancelar}
          className="h-12 rounded-2xl border-2 border-slate-200 font-bold text-slate-600 hover:border-slate-300"
        >
          Cancelar
        </button>
        <button
          type="button"
          onClick={guardar}
          disabled={enviando}
          className="h-12 rounded-2xl bg-navy-700 font-bold text-white hover:bg-navy-800 disabled:opacity-50"
        >
          {enviando ? 'Guardando…' : 'Guardar'}
        </button>
      </div>
    </div>
  )
}
