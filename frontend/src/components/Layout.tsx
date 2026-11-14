import { useState } from 'react'
import { AyudaHoja } from '../features/ayuda/AyudaHoja'
import { AYUDAS } from '../features/ayuda/contenido'
import { ayudasVistas, guardarAyudasVistas } from '../services/preferencias'
import { Boxes, CircleHelp, ReceiptText, RotateCcw, Shirt, ShoppingCart, Truck, Users, type LucideIcon } from 'lucide-react'
import { NavLink, Outlet, useLocation } from 'react-router'
import { TIENDA } from '../domain/catalogo'
import { tallasConPocas } from '../domain/inventario'
import { saldoPedido } from '../domain/pedidos'
import { estadoCuenta } from '../domain/proveedores'
import { useAviso, useDatos } from '../store/contextos'
import { fFechaLarga } from '../utils/formato'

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

/**
 * Estructura de la app:
 * - Celular (< 768 px): encabezado azul arriba y 5 pestañas abajo.
 * - Tablet (≥ 768 px): barra lateral angosta con iconos.
 * - PC (≥ 1024 px): menú lateral completo.
 */
export function Layout() {
  const { datos, restablecer } = useDatos()
  const { avisar } = useAviso()
  const { pathname } = useLocation()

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
      aviso: datos.inventario.reduce((s, it) => s + tallasConPocas(it).length, 0),
      colorAviso: 'bg-orange-500',
    },
    { ruta: '/compras', etiqueta: 'Compras', titulo: 'Compras de mercancía', icono: ShoppingCart },
  ]
  const actual = secciones.find((s) => pathname.startsWith(s.ruta)) ?? secciones[0]

  /* ----- Ayuda: se abre sola la primera vez que se entra a cada módulo ----- */
  const [vistas, setVistas] = useState(ayudasVistas)
  const [ayudaManual, setAyudaManual] = useState(false)
  const ayuda = AYUDAS[actual.ruta]
  const ayudaAbierta = !!ayuda && (ayudaManual || !vistas.has(actual.ruta))

  const cerrarAyuda = () => {
    setAyudaManual(false)
    if (vistas.has(actual.ruta)) return
    const nuevas = new Set(vistas).add(actual.ruta)
    setVistas(nuevas)
    guardarAyudasVistas(nuevas)
  }

  const verAyudasDeNuevo = () => {
    const nuevas = new Set<string>()
    setVistas(nuevas)
    guardarAyudasVistas(nuevas)
    avisar('La ayuda volverá a aparecer al entrar a cada módulo')
  }

  const reiniciar = () => {
    if (!window.confirm('¿Restablecer todos los datos de ejemplo? Se perderán los cambios hechos.')) return
    restablecer()
    avisar('Datos de ejemplo restablecidos')
  }

  return (
    <div className="min-h-dvh">
      {/* ===== Menú lateral (tablet y PC) ===== */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-24 flex-col bg-navy-800 text-white md:flex lg:w-64">
        <div className="flex items-center gap-3 px-4 py-5 lg:px-5">
          <div className="mx-auto grid size-12 shrink-0 place-items-center rounded-2xl bg-white/15 lg:mx-0 lg:size-11">
            <Shirt className="size-6" />
          </div>
          <div className="hidden min-w-0 lg:block">
            <p className="text-base leading-tight font-extrabold">{TIENDA.nombre}</p>
            <p className="text-xs text-navy-200">Punto de venta</p>
          </div>
        </div>
        <nav className="flex flex-1 flex-col gap-1 px-2 lg:px-3">
          {secciones.map((s) => (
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
          ))}
        </nav>
        <button
          type="button"
          onClick={verAyudasDeNuevo}
          className="mx-3 flex flex-col items-center gap-1 rounded-2xl px-2 py-3 text-center text-[11px] font-semibold text-navy-200 hover:bg-white/10 lg:flex-row lg:gap-3 lg:px-4 lg:text-left lg:text-sm"
        >
          <CircleHelp className="size-5 shrink-0" />
          <span>Ver ayuda de nuevo</span>
        </button>
        <button
          type="button"
          onClick={reiniciar}
          className="m-3 mt-0 flex flex-col items-center gap-1 rounded-2xl px-2 py-3 text-[11px] font-semibold text-navy-200 hover:bg-white/10 lg:flex-row lg:gap-3 lg:px-4 lg:text-sm"
        >
          <RotateCcw className="size-5" />
          <span>Restablecer</span>
        </button>
      </aside>

      <div className="md:pl-24 lg:pl-64">
        {/* ===== Encabezado ===== */}
        <header className="sticky top-0 z-20 bg-navy-700 text-white shadow-md md:border-b md:border-slate-200 md:bg-slate-50/90 md:text-slate-900 md:shadow-none md:backdrop-blur">
          <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 pt-4 pb-3 md:px-6 md:py-5 lg:px-8">
            <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-white/15 md:hidden">
              <Shirt className="size-6" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-lg leading-tight font-extrabold md:hidden">{TIENDA.nombre}</p>
              <h1 className="hidden text-2xl font-extrabold tracking-tight md:block lg:text-3xl">{actual.titulo}</h1>
              <p className="truncate text-xs text-navy-100 first-letter:uppercase md:text-sm md:text-slate-500">
                <span className="md:hidden">Punto de venta · </span>
                {fFechaLarga()}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAyudaManual(true)}
              aria-label={`Ayuda de ${actual.etiqueta}`}
              title={`Ayuda de ${actual.etiqueta}`}
              className="grid size-11 shrink-0 place-items-center rounded-xl bg-white/10 hover:bg-white/20 md:border-2 md:border-slate-200 md:bg-white md:text-navy-700 md:hover:bg-slate-100"
            >
              <CircleHelp className="size-6" />
            </button>
            <button
              type="button"
              onClick={reiniciar}
              aria-label="Restablecer datos de ejemplo"
              title="Restablecer datos de ejemplo"
              className="grid size-11 place-items-center rounded-xl bg-white/10 hover:bg-white/20 md:hidden"
            >
              <RotateCcw className="size-5" />
            </button>
          </div>
          <h1 className="mx-auto max-w-7xl px-4 pb-3 text-2xl font-extrabold tracking-tight md:hidden">{actual.titulo}</h1>
        </header>

        <main className="mx-auto max-w-7xl px-4 pt-4 pb-44 md:px-6 md:pt-6 md:pb-28 lg:px-8">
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

      <AyudaHoja ayuda={ayuda} abierta={ayudaAbierta} onCerrar={cerrarAyuda} onVerTodas={verAyudasDeNuevo} />
    </div>
  )
}
