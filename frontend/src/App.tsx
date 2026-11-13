import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { Layout } from './components/Layout'
import { ComprasPage } from './features/compras/ComprasPage'
import { InventarioPage } from './features/inventario/InventarioPage'
import { PedidosPage } from './features/pedidos/PedidosPage'
import { ProveedoresPage } from './features/proveedores/ProveedoresPage'
import { ReciboPage } from './features/recibo/ReciboPage'
import { AppProviders } from './store/AppProviders'

export default function App() {
  return (
    <AppProviders>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/pedidos" element={<PedidosPage />} />
            <Route path="/recibo" element={<ReciboPage />} />
            <Route path="/proveedores" element={<ProveedoresPage />} />
            <Route path="/inventario" element={<InventarioPage />} />
            <Route path="/compras" element={<ComprasPage />} />
            <Route path="*" element={<Navigate to="/pedidos" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AppProviders>
  )
}
