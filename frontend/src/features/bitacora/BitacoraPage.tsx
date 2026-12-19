import {
  Boxes,
  Calculator,
  CircleEllipsis,
  ReceiptText,
  School,
  ScrollText,
  Search,
  ShoppingCart,
  Store,
  Truck,
  type LucideIcon,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import type { UsuarioSesion } from '../../auth/sesion'
import { Exportar } from '../../components/Exportar'
import { Segmentado, Vacio } from '../../components/ui'
import {
  CATEGORIAS_BITACORA,
  NOMBRE_CATEGORIA,
  textoCambio,
  type CategoriaBitacora,
  type EntradaBitacora,
  type PaginaBitacora,
} from '../../domain/bitacora'
import { desdePeriodo, PERIODOS, porDia, type Periodo } from '../../domain/historial'
import { hojaBitacora, subtitulo } from '../../domain/reportes'
import { api, textoError } from '../../services/api'
import { fFechaLarga, fHora } from '../../utils/formato'

const ICONO: Record<CategoriaBitacora, { icono: LucideIcon; clase: string }> = {
  ventas: { icono: ReceiptText, clase: 'bg-emerald-100 text-emerald-700' },
  caja: { icono: Calculator, clase: 'bg-sky-100 text-sky-700' },
  inventario: { icono: Boxes, clase: 'bg-amber-100 text-amber-800' },
  compras: { icono: ShoppingCart, clase: 'bg-indigo-100 text-indigo-700' },
  proveedores: { icono: Truck, clase: 'bg-purple-100 text-purple-700' },
  catalogo: { icono: School, clase: 'bg-pink-100 text-pink-700' },
  tienda: { icono: Store, clase: 'bg-slate-200 text-slate-700' },
  otros: { icono: CircleEllipsis, clase: 'bg-slate-100 text-slate-600' },
}

const POR_PAGINA = 100

/** Bitácora de auditoría: quién cambió qué y cuándo. Solo el gerente. */
export function BitacoraPage() {
  const [periodo, setPeriodo] = useState<Periodo>('semana')
  const [categoria, setCategoria] = useState<CategoriaBitacora | 'todas'>('todas')
  const [usuario, setUsuario] = useState('')
  const [texto, setTexto] = useState('')
  const [buscar, setBuscar] = useState('')
  const [usuarios, setUsuarios] = useState<UsuarioSesion[]>([])
  const [pagina, setPagina] = useState<PaginaBitacora | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [cargandoMas, setCargandoMas] = useState(false)

  const desde = desdePeriodo(periodo)
  const consulta = new URLSearchParams({
    limite: String(POR_PAGINA),
    ...(desde ? { desde: desde.toISOString() } : {}),
    ...(categoria !== 'todas' ? { categoria } : {}),
    ...(usuario ? { usuario } : {}),
    ...(buscar ? { buscar } : {}),
  }).toString()
  // Consulta cuyos resultados están en pantalla; si es otra, se está cargando la nueva
  const [pintada, setPintada] = useState<string | null>(null)
  const cargando = pintada !== consulta

  useEffect(() => {
    let vigente = true
    api
      .get<UsuarioSesion[]>('/usuarios')
      .then((u) => vigente && setUsuarios(u))
      .catch(() => {})
    return () => {
      vigente = false
    }
  }, [])

  useEffect(() => {
    let vigente = true
    api
      .get<PaginaBitacora>(`/bitacora?${consulta}`)
      .then((r) => {
        if (!vigente) return
        setPagina(r)
        setError(null)
      })
      .catch((e) => vigente && setError(textoError(e, 'No se pudo cargar la bitácora')))
      .finally(() => vigente && setPintada(consulta))
    return () => {
      vigente = false
    }
  }, [consulta])

  const verMas = async () => {
    if (!pagina?.siguiente) return
    setCargandoMas(true)
    try {
      const r = await api.get<PaginaBitacora>(`/bitacora?${consulta}&antesDe=${pagina.siguiente}`)
      setPagina({ entradas: [...pagina.entradas, ...r.entradas], siguiente: r.siguiente })
    } catch (e) {
      setError(textoError(e, 'No se pudo cargar más'))
    } finally {
      setCargandoMas(false)
    }
  }

  const entradas = pagina?.entradas ?? []
  const nombreUsuario = usuarios.find((u) => u.id === usuario)?.nombre

  return (
    <div className={`space-y-4 transition-opacity md:space-y-5 ${cargando && pagina ? 'opacity-60' : ''}`}>
      <p className="text-sm text-slate-500">
        Cada cambio queda anotado con quién lo hizo y cuándo: pedidos, abonos, anulaciones, inventario, compras, pagos, cortes de caja,
        catálogo y usuarios. No se puede editar ni borrar.
      </p>

      <div className="space-y-3">
        <form
          className="relative"
          onSubmit={(e) => {
            e.preventDefault()
            setBuscar(texto.trim())
          }}
        >
          <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={texto}
            onChange={(e) => {
              setTexto(e.target.value)
              if (!e.target.value) setBuscar('')
            }}
            placeholder="Buscar folio, alumno, proveedor o lo que pasó… (Enter)"
            autoComplete="off"
            className="h-12 w-full rounded-2xl border-2 border-slate-200 bg-white pr-4 pl-12 text-base shadow-sm placeholder:text-slate-400 focus:border-navy-500 focus:outline-none"
          />
        </form>
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="md:w-[28rem]">
            <Segmentado valor={periodo} onCambio={setPeriodo} opciones={PERIODOS} />
          </div>
          <select
            value={usuario}
            onChange={(e) => setUsuario(e.target.value)}
            className="h-12 rounded-2xl border-2 border-slate-200 bg-white px-3 font-semibold text-slate-800 focus:border-navy-500 focus:outline-none md:w-64"
          >
            <option value="">Todos los usuarios</option>
            {usuarios.map((u) => (
              <option key={u.id} value={u.id}>
                {u.nombre}
              </option>
            ))}
          </select>
          <Exportar
            className="md:ml-auto"
            archivo="bitacora"
            hojas={() => [
              hojaBitacora(
                entradas,
                subtitulo(
                  PERIODOS.find((p) => p.valor === periodo)?.etiqueta,
                  categoria !== 'todas' && NOMBRE_CATEGORIA[categoria],
                  nombreUsuario,
                  buscar && `Búsqueda: "${buscar}"`,
                  !!pagina?.siguiente && `Primeras ${entradas.length} entradas`,
                ),
              ),
            ]}
          />
        </div>
        <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
          {(['todas', ...CATEGORIAS_BITACORA.filter((c) => c !== 'otros')] as const).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategoria(c)}
              className={`h-10 shrink-0 rounded-full border-2 px-3.5 text-sm font-semibold ${
                categoria === c ? 'border-navy-700 bg-navy-700 text-white' : 'border-slate-200 bg-white text-slate-600'
              }`}
            >
              {c === 'todas' ? 'Todo' : NOMBRE_CATEGORIA[c]}
            </button>
          ))}
        </div>
      </div>

      {error && <p className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</p>}
      {!pagina && !error && <p className="text-sm text-slate-500">Cargando bitácora…</p>}

      {pagina &&
        (entradas.length ? (
          <div className="space-y-4">
            {porDia(entradas).map((g) => (
              <section key={g.dia}>
                <h2 className="mb-1.5 text-sm font-bold text-slate-500 first-letter:uppercase">
                  {fFechaLarga(new Date(g.dia))} · {g.lista.length}
                </h2>
                <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
                  {g.lista.map((e) => (
                    <Renglon key={e.id} e={e} />
                  ))}
                </div>
              </section>
            ))}
            {pagina.siguiente && (
              <button
                type="button"
                onClick={() => void verMas()}
                disabled={cargandoMas}
                className="h-12 w-full rounded-2xl border-2 border-slate-200 bg-white font-bold text-navy-700 hover:bg-slate-50 disabled:opacity-50"
              >
                {cargandoMas ? 'Cargando…' : 'Ver más'}
              </button>
            )}
          </div>
        ) : (
          <Vacio icono={ScrollText} titulo="Sin cambios" texto="No hay cambios anotados con esos filtros." />
        ))}
    </div>
  )
}

function Renglon({ e }: { e: EntradaBitacora }) {
  const estilo = ICONO[e.categoria] ?? ICONO.otros
  return (
    <div className="flex gap-3 p-3 text-sm">
      <div className={`grid size-9 shrink-0 place-items-center rounded-lg ${estilo.clase}`}>
        <estilo.icono className="size-4" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-semibold break-words text-slate-900">{e.resumen}</p>
        {e.cambios.length > 0 && (
          <ul className="mt-1 space-y-0.5 text-xs text-slate-600">
            {e.cambios.map((c) => (
              <li key={c.campo} className="break-words">
                {textoCambio(c)}
              </li>
            ))}
          </ul>
        )}
        <p className="mt-0.5 text-xs text-slate-400">
          {fHora(e.fecha)} · {e.usuario || 'Usuario borrado'}
          {e.referencia && ` · ${e.referencia}`}
        </p>
      </div>
    </div>
  )
}
