import { useMemo, useState } from 'react'
import { AyudaHoja } from '../features/ayuda/AyudaHoja'
import { AYUDAS } from '../features/ayuda/contenido'
import { BotonEscuela, CambiarEscuelaHoja } from '../features/escuela/CambiarEscuela'
import {
  Boxes,
  Calculator,
  ChartColumn,
  Contact,
  CircleHelp,
  KeyRound,
  LogOut,
  Menu,
  ReceiptText,
  School,
  ScrollText,
  Shirt,
  ShoppingCart,
  Store,
  Truck,
  UserCog,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { NOMBRE_ROL, useAuth } from '../auth/sesion'
import { ESCUELAS, TIENDA } from '../domain/catalogo'
import { porResurtir } from '../domain/inventario'
import { saldoPedido } from '../domain/pedidos'
import { estadoCuenta } from '../domain/proveedores'
import { useDatos } from '../store/contextos'
import { fFechaLarga, iniciales } from '../utils/formato'
import { Hoja } from './Hoja'

interface Seccion {
  ruta: string
  etiqueta: string
  titulo: string
  icono: LucideIcon
  /** Número del aviso rojo/naranja en el menú */
  aviso?: number
  colorAviso?: string
}

function Aviso({ s, className = '' }: { s: Seccion; className?: string }) {
  if (!s.aviso) return null
  return (
    <span
      className={`grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-[11px] font-bold text-white ${s.colorAviso} ${className}`}
    >
      {s.aviso}
    </span>
  )
}

/** En el menú: caja, clientes y catálogo (todos); métricas, usuarios, datos de la tienda y bitácora (solo gerente) */
const CAJA: Seccion = { ruta: '/caja', etiqueta: 'Caja', titulo: 'Cierre de caja', icono: Calculator }
const CLIENTES: Seccion = { ruta: '/clientes', etiqueta: 'Clientes', titulo: 'Clientes y alumnos', icono: Contact }
const CATALOGO: Seccion = { ruta: '/catalogo', etiqueta: 'Catálogo', titulo: 'Escuelas y artículos', icono: School }
const SECCIONES_GERENTE: Seccion[] = [
  { ruta: '/dashboard', etiqueta: 'Dashboard', titulo: 'Ventas por vendedor', icono: ChartColumn },
  { ruta: '/usuarios', etiqueta: 'Usuarios', titulo: 'Usuarios de la tienda', icono: UserCog },
  CAJA,
  CLIENTES,
  CATALOGO,
  { ruta: '/tienda', etiqueta: 'Mi tienda', titulo: 'Datos de la tienda', icono: Store },
  { ruta: '/bitacora', etiqueta: 'Bitácora', titulo: 'Bitácora de cambios', icono: ScrollText },
]

/**
 * Estructura de la app:
 * - Celular (< 768 px): encabezado azul arriba y 5 pestañas abajo; lo del gerente y la sesión, en el menú.
 * - Tablet (≥ 768 px): barra lateral angosta con iconos.
 * - PC (≥ 1024 px): menú lateral completo.
 */
export function Layout() {
  const { datos } = useDatos()
  const { usuario, cerrarSesion } = useAuth()
  const { pathname } = useLocation()
  const esGerente = usuario?.rol === 'gerente'
  const resurtir = useMemo(() => porResurtir(datos).length, [datos])

  const secciones: Seccion[] = [
    {
      ruta: '/pedidos',
      etiqueta: 'Pedidos',
      titulo: 'Pedidos y abonos',
      icono: Users,
      aviso: datos.pedidos.filter((p) => saldoPedido(p) > 0).length,
      colorAviso: 'bg-red-500',
    },
    { ruta: '/recibo', etiqueta: 'Recibo', titulo: 'Recibo de pago', icono: ReceiptText },
    {
      ruta: '/proveedores',
      etiqueta: 'Proveedores',
      titulo: 'Cuentas por pagar',
      icono: Truck,
      aviso: datos.proveedores.filter((c) => {
        const t = estadoCuenta(c).tono
        return t === 'vencido' || t === 'pronto'
      }).length,
      colorAviso: 'bg-red-500',
    },
    {
      ruta: '/inventario',
      etiqueta: 'Inventario',
      titulo: 'Inventario por tallas',
      icono: Boxes,
      aviso: resurtir,
      colorAviso: 'bg-orange-500',
    },
    { ruta: '/compras', etiqueta: 'Compras', titulo: 'Compras de mercancía', icono: ShoppingCart },
  ]
  const gerencia = esGerente ? SECCIONES_GERENTE : [CAJA, CLIENTES, CATALOGO]
  const actual = [...secciones, ...gerencia].find((s) => pathname.startsWith(s.ruta)) ?? secciones[0]

  /* ----- Ayuda del módulo: solo se abre con el botón "?" ----- */
  const [ayudaAbierta, setAyudaAbierta] = useState(false)
  const ayuda = AYUDAS[actual.ruta]
  const titulo = pathname.startsWith('/inventario/movimientos') ? 'Movimientos de inventario' : actual.titulo
  const [menuAbierto, setMenuAbierto] = useState(false)
  const [cambiarEscuela, setCambiarEscuela] = useState(false)

  const salir = () => {
    if (window.confirm('¿Cerrar sesión?')) cerrarSesion()
  }

  const enlaceLateral = (s: Seccion) => (
    <NavLink
      key={s.ruta}
      to={s.ruta}
      className={({ isActive }) =>
        `relative flex flex-col items-center gap-1 rounded-2xl px-2 py-3 text-[11px] font-semibold transition lg:flex-row lg:gap-3 lg:px-4 lg:text-sm ${
          isActive ? 'bg-white text-navy-800' : 'text-navy-100 hover:bg-white/10'
        }`
      }
    >
      <s.icono className="size-6 shrink-0 lg:size-5" />
      <span className="lg:flex-1">{s.etiqueta}</span>
      <Aviso s={s} className="absolute top-1.5 right-2 lg:static" />
    </NavLink>
  )

  return (
    <div className="min-h-dvh">
      {/* ===== Menú lateral (tablet y PC) ===== */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-24 flex-col bg-navy-800 text-white md:flex lg:w-64">
        <div className="flex items-center gap-3 px-4 py-5 lg:px-5">
          <div className="mx-auto grid size-12 shrink-0 place-items-center rounded-2xl bg-white/15 lg:mx-0 lg:size-11">
            <Shirt className="size-6" />
          </div>
          <div className="hidden min-w-0 lg:block">
            <p className="truncate text-base leading-tight font-extrabold">{TIENDA.nombre}</p>
            <p className="text-xs text-navy-200">Punto de venta</p>
          </div>
        </div>
        <nav className="flex flex-1 flex-col gap-1 overflow-y-auto px-2 lg:px-3">
          {secciones.map(enlaceLateral)}
          {gerencia.length > 0 && (
            <>
              <p className="mt-4 mb-1 hidden px-4 text-[11px] font-bold tracking-wide text-navy-300 uppercase lg:block">
                {esGerente ? 'Gerencia' : 'Más'}
              </p>
              <div className="my-2 border-t border-white/10 lg:hidden" />
              {gerencia.map(enlaceLateral)}
            </>
          )}
        </nav>

        {/* Tarjeta del usuario */}
        {usuario && (
          <div className="m-3 rounded-2xl bg-white/5 p-2 lg:p-3">
            <div className="flex flex-col items-center gap-2 lg:flex-row lg:gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white/15 text-sm font-bold">
                {iniciales(usuario.nombre)}
              </span>
              <div className="hidden min-w-0 flex-1 lg:block">
                <p className="truncate text-sm font-bold">{usuario.nombre}</p>
                <p className="truncate text-xs text-navy-200">{NOMBRE_ROL[usuario.rol]}</p>
              </div>
              <button
                type="button"
                onClick={salir}
                aria-label="Cerrar sesión"
                title="Cerrar sesión"
                className="grid size-9 shrink-0 place-items-center rounded-lg text-navy-200 hover:bg-white/10 hover:text-white"
              >
                <LogOut className="size-5" />
              </button>
            </div>
            <Link
              to="/cambiar-password"
              className="mt-2 hidden items-center gap-2 rounded-lg px-1 py-1 text-xs font-semibold text-navy-200 hover:text-white lg:flex"
            >
              <KeyRound className="size-4" /> Cambiar contraseña
            </Link>
          </div>
        )}
      </aside>

      <div className="md:pl-24 lg:pl-64">
        {/* ===== Encabezado ===== */}
        <header className="sticky top-0 z-20 bg-navy-700 text-white shadow-md md:border-b md:border-slate-200 md:bg-slate-50/90 md:text-slate-900 md:shadow-none md:backdrop-blur">
          <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 pt-4 pb-3 md:px-6 md:py-5 lg:px-8">
            <div className="min-w-0 flex-1">
              {/* Celular: la escuela activa es lo principal del encabezado */}
              <p className="truncate text-xs font-semibold text-navy-100 md:hidden">{TIENDA.nombre}</p>
              <BotonEscuela oscuro onClick={() => setCambiarEscuela(true)} className="mt-1 w-full max-w-sm md:hidden" />
              <h1 className="hidden text-2xl font-extrabold tracking-tight md:block lg:text-3xl">{titulo}</h1>
              <p className="hidden truncate text-sm text-slate-500 first-letter:uppercase md:block">{fFechaLarga()}</p>
            </div>
            <BotonEscuela onClick={() => setCambiarEscuela(true)} className="hidden max-w-64 md:flex" />
            {ayuda && (
              <button
                type="button"
                onClick={() => setAyudaAbierta(true)}
                aria-label={`Ayuda de ${actual.etiqueta}`}
                title={`Ayuda de ${actual.etiqueta}`}
                className="grid size-11 shrink-0 place-items-center rounded-xl bg-white/10 hover:bg-white/20 md:border-2 md:border-slate-200 md:bg-white md:text-navy-700 md:hover:bg-slate-100"
              >
                <CircleHelp className="size-6" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setMenuAbierto(true)}
              aria-label="Menú"
              title="Menú"
              className="grid size-11 place-items-center rounded-xl bg-white/10 hover:bg-white/20 md:hidden"
            >
              <Menu className="size-5" />
            </button>
          </div>
          <h1 className="mx-auto max-w-7xl px-4 pb-3 text-2xl font-extrabold tracking-tight md:hidden">{titulo}</h1>
        </header>

        {esGerente && ESCUELAS.length === 0 && !pathname.startsWith('/catalogo') && (
          <div className="mx-auto max-w-7xl px-4 pt-4 md:px-6 lg:px-8">
            <Link
              to="/catalogo"
              className="block rounded-2xl border-2 border-amber-200 bg-amber-50 p-4 text-sm font-semibold text-amber-900 hover:bg-amber-100"
            >
              Tu tienda todavía no tiene escuelas ni artículos. Entra a <b>Catálogo</b> para darlos de alta y empezar a vender →
            </Link>
          </div>
        )}

        <main className="mx-auto max-w-7xl px-4 pt-4 pb-[calc(max(env(safe-area-inset-bottom),8px)_+_168px)] md:px-6 md:pt-6 md:pb-32 lg:px-8">
          <Outlet />
        </main>
      </div>

      {/* ===== Pestañas inferiores (celular) ===== */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white shadow-[0_-4px_20px_rgba(15,23,42,.06)] md:hidden">
        <div className="grid grid-cols-5 px-1 pt-1.5 pb-[max(env(safe-area-inset-bottom),8px)]">
          {secciones.map((s) => (
            <NavLink
              key={s.ruta}
              to={s.ruta}
              className={({ isActive }) =>
                `relative flex flex-col items-center gap-1 rounded-xl py-1.5 ${isActive ? 'text-navy-700' : 'text-slate-500'}`
              }
            >
              {({ isActive }) => (
                <>
                  <span className={`grid h-8 w-12 place-items-center rounded-full ${isActive ? 'bg-navy-100' : ''}`}>
                    <s.icono className="size-6" />
                  </span>
                  <span className="text-[11px] leading-none font-semibold">{s.etiqueta}</span>
                  <Aviso s={s} className="absolute top-0 right-3" />
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>

      {/* ===== Menú del celular: sesión y secciones del gerente ===== */}
      <Hoja abierta={menuAbierto} onCerrar={() => setMenuAbierto(false)} titulo="Menú">
        {usuario && (
          <div className="flex items-center gap-3 rounded-2xl bg-slate-50 p-3">
            <span className="grid size-11 place-items-center rounded-full bg-navy-100 font-bold text-navy-800">
              {iniciales(usuario.nombre)}
            </span>
            <div className="min-w-0">
              <p className="truncate font-bold text-slate-900">{usuario.nombre}</p>
              <p className="truncate text-sm text-slate-500">
                {NOMBRE_ROL[usuario.rol]} · {TIENDA.nombre}
              </p>
            </div>
          </div>
        )}
        <div className="mt-3 space-y-1">
          {ESCUELAS.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setMenuAbierto(false)
                setCambiarEscuela(true)
              }}
              className="flex h-12 w-full items-center gap-3 rounded-xl px-3 font-semibold text-slate-700 hover:bg-slate-100"
            >
              <School className="size-5 text-navy-600" /> Cambiar de escuela
            </button>
          )}
          {gerencia.map((s) => (
            <Link
              key={s.ruta}
              to={s.ruta}
              onClick={() => setMenuAbierto(false)}
              className="flex h-12 items-center gap-3 rounded-xl px-3 font-semibold text-slate-700 hover:bg-slate-100"
            >
              <s.icono className="size-5 text-navy-600" /> {s.etiqueta}
            </Link>
          ))}
          <Link
            to="/cambiar-password"
            onClick={() => setMenuAbierto(false)}
            className="flex h-12 items-center gap-3 rounded-xl px-3 font-semibold text-slate-700 hover:bg-slate-100"
          >
            <KeyRound className="size-5 text-navy-600" /> Cambiar contraseña
          </Link>
          <button
            type="button"
            onClick={salir}
            className="flex h-12 w-full items-center gap-3 rounded-xl px-3 font-semibold text-red-700 hover:bg-red-50"
          >
            <LogOut className="size-5" /> Cerrar sesión
          </button>
        </div>
      </Hoja>

      <CambiarEscuelaHoja abierta={cambiarEscuela} onCerrar={() => setCambiarEscuela(false)} />
      {ayuda && <AyudaHoja ayuda={ayuda} abierta={ayudaAbierta} onCerrar={() => setAyudaAbierta(false)} />}
    </div>
  )
}
