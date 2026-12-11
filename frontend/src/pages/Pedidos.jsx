import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, fechaLarga, hoyLocal, quetzales } from '../api'
import { useAuth } from '../auth'
import { Aviso, Cargando, Estado, Titulo, Vacio } from '../components/Ui'

export default function Pedidos() {
  const { esAdmin } = useAuth()
  const [fecha, setFecha] = useState(hoyLocal())
  const [estado, setEstado] = useState('')
  const [pedidos, setPedidos] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    setPedidos(null)
    api('/pedidos', { params: { fecha, estado } })
      .then(setPedidos)
      .catch((e) => setError(e.message))
  }, [fecha, estado])

  const activos = (pedidos || []).filter((p) => p.estado !== 'cancelado')
  const total = activos.reduce((s, p) => s + p.total, 0)

  return (
    <div>
      <Titulo accion={<Link to="/nuevo" className="btn-primario">Nuevo pedido</Link>}>
        {esAdmin ? 'Pedidos' : 'Mis pedidos'}
      </Titulo>
      <div className="mb-4 flex flex-wrap gap-3">
        <label className="flex flex-col gap-1">
          <span className="etiqueta">Fecha</span>
          <input type="date" className="campo w-44" value={fecha} onChange={(e) => setFecha(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="etiqueta">Estado</span>
          <select className="campo w-44" value={estado} onChange={(e) => setEstado(e.target.value)}>
            <option value="">Todos</option>
            <option value="pendiente">Pendientes</option>
            <option value="entregado">Entregados</option>
            <option value="cancelado">Cancelados</option>
          </select>
        </label>
      </div>
      <Aviso>{error}</Aviso>
      {!pedidos ? (
        <Cargando />
      ) : pedidos.length === 0 ? (
        <Vacio>No hay pedidos el {fechaLarga(fecha)}.</Vacio>
      ) : (
        <>
          <p className="mb-2 text-sm text-[#5a6356]">
            {activos.length} pedido{activos.length === 1 ? '' : 's'} · {quetzales(total)}
          </p>
          <div className="flex flex-col gap-2">
            {pedidos.map((p) => (
              <Link key={p.id} to={`/pedidos/${p.id}`} className="tarjeta flex items-center gap-3 p-4 hover:border-marca">
                <div className="min-w-0 flex-1">
                  <div className="font-semibold">
                    #{p.id} · {p.tienda.nombre}
                  </div>
                  <div className="text-sm text-[#5a6356]">
                    {p.productos} producto{p.productos === 1 ? '' : 's'}
                    {esAdmin && ` · ${p.vendedor.nombre}`}
                    {p.pagado && ' · Pagado'}
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <span className="font-bold">{quetzales(p.total)}</span>
                  <Estado estado={p.estado} />
                </div>
              </Link>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
