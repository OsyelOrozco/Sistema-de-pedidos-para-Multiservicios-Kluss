import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './auth'
import Layout from './components/Layout'
import Consolidado from './pages/Consolidado'
import Login from './pages/Login'
import NuevoPedido from './pages/NuevoPedido'
import PedidoDetalle from './pages/PedidoDetalle'
import Pedidos from './pages/Pedidos'
import Productos from './pages/Productos'
import Tiendas from './pages/Tiendas'
import Usuarios from './pages/Usuarios'

function SoloAdmin({ children }) {
  const { esAdmin } = useAuth()
  return esAdmin ? children : <Navigate to="/" replace />
}

export default function App() {
  const { usuario, esAdmin } = useAuth()

  if (!usuario) return <Login />

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Navigate to={esAdmin ? '/consolidado' : '/nuevo'} replace />} />
        <Route path="nuevo" element={<NuevoPedido />} />
        <Route path="pedidos" element={<Pedidos />} />
        <Route path="pedidos/:id" element={<PedidoDetalle />} />
        <Route path="pedidos/:id/editar" element={<NuevoPedido />} />
        <Route path="tiendas" element={<Tiendas />} />
        <Route path="consolidado" element={<SoloAdmin><Consolidado /></SoloAdmin>} />
        <Route path="productos" element={<SoloAdmin><Productos /></SoloAdmin>} />
        <Route path="usuarios" element={<SoloAdmin><Usuarios /></SoloAdmin>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
