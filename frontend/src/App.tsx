import type { ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { AuthProvider } from './auth/AuthProvider'
import { Cargando, RutaProtegida } from './auth/RutaProtegida'
import { inicioDe, useAuth } from './auth/sesion'
import { Layout } from './components/Layout'
import { AdminPage } from './features/admin/AdminPage'
import { BitacoraPage } from './features/bitacora/BitacoraPage'
import { CambiarPasswordPage } from './features/auth/CambiarPasswordPage'
import { InvitacionPage } from './features/auth/InvitacionPage'
import { LoginPage } from './features/auth/LoginPage'
import { NuevaPasswordPage, RecuperarPage } from './features/auth/RecuperarPage'
import { CajaPage } from './features/caja/CajaPage'
import { ClientesPage } from './features/clientes/ClientesPage'
import { CatalogoPage } from './features/catalogo/CatalogoPage'
import { ComprasPage } from './features/compras/ComprasPage'
import { DashboardPage } from './features/dashboard/DashboardPage'
import { InventarioPage } from './features/inventario/InventarioPage'
import { KardexPage } from './features/inventario/KardexPage'
import { PedidosPage } from './features/pedidos/PedidosPage'
import { ProveedoresPage } from './features/proveedores/ProveedoresPage'
import { ReciboPage } from './features/recibo/ReciboPage'
import { TiendaPage } from './features/tienda/TiendaPage'
import { UsuariosPage } from './features/usuarios/UsuariosPage'
import { AppProviders, OperacionProviders } from './store/AppProviders'

/** "/" y rutas desconocidas: a la pantalla de inicio del rol (o al login) */
function Inicio() {
  const { estado, usuario } = useAuth()
  if (estado === 'cargando') return <Cargando />
  return <Navigate to={usuario ? inicioDe(usuario.rol) : '/login'} replace />
}

/**
 * Rutas por rol:
 * - Públicas: /login, /recuperar, /invitacion/:token
 * - Cualquier sesión: /cambiar-password (obligatoria con contraseña temporal)
 * - super_admin: /admin (panel separado, sin la operación de ventas)
 * - gerente y vendedor: pedidos, recibo, proveedores, inventario, compras, caja, clientes, catálogo
 *   (el vendedor da de alta prendas y artículos; escuelas, solo el gerente)
 * - solo gerente: /dashboard, /usuarios, /tienda, /bitacora
 */
export default function App() {
  return (
    <AppProviders>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/recuperar" element={<RecuperarPage />} />
            <Route path="/recuperar/:token" element={<NuevaPasswordPage />} />
            <Route path="/invitacion/:token" element={<InvitacionPage />} />
            <Route path="/cambiar-password" element={<CambiarPasswordPage />} />

            <Route
              path="/admin"
              element={
                <RutaProtegida roles={['super_admin']}>
                  <AdminPage />
                </RutaProtegida>
              }
            />

            <Route
              element={
                <RutaProtegida roles={['gerente', 'vendedor']}>
                  <OperacionProviders>
                    <Layout />
                  </OperacionProviders>
                </RutaProtegida>
              }
            >
              <Route path="/pedidos" element={<PedidosPage />} />
              <Route path="/recibo" element={<ReciboPage />} />
              <Route path="/proveedores" element={<ProveedoresPage />} />
              <Route path="/inventario" element={<InventarioPage />} />
              <Route path="/inventario/movimientos" element={<KardexPage />} />
              <Route path="/compras" element={<ComprasPage />} />
              <Route path="/dashboard" element={<SoloGerente pagina={<DashboardPage />} />} />
              <Route path="/usuarios" element={<SoloGerente pagina={<UsuariosPage />} />} />
              <Route path="/tienda" element={<SoloGerente pagina={<TiendaPage />} />} />
              <Route path="/bitacora" element={<SoloGerente pagina={<BitacoraPage />} />} />
              <Route path="/caja" element={<CajaPage />} />
              <Route path="/clientes" element={<ClientesPage />} />
              <Route path="/catalogo" element={<CatalogoPage />} />
            </Route>

            <Route path="*" element={<Inicio />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </AppProviders>
  )
}

function SoloGerente({ pagina }: { pagina: ReactNode }) {
  return <RutaProtegida roles={['gerente']}>{pagina}</RutaProtegida>
}
