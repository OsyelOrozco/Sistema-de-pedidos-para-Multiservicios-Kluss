import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { api, cantidad, fechaLarga, quetzales } from '../api'
import { useAuth } from '../auth'
import { Aviso, Cargando, Estado, Titulo } from '../components/Ui'

function Comprobante({ pedido, copia }) {
  return (
    <div className="tarjeta comprobante p-5 print:break-after-page print:border-0">
      <div className="text-center">
        <div className="text-lg font-bold tracking-wide">MULTISERVICIOS KLUSS</div>
        <div className="text-sm text-[#5a6356]">Comprobante de pedido</div>
        {copia && <div className="mt-1 hidden text-xs font-semibold uppercase print:block">{copia}</div>}
      </div>
      <div className="mt-4 border-t border-dashed border-[#cfd6cb] pt-3 text-sm">
        <div>
          Pedido <strong>#{pedido.id}</strong> · {fechaLarga(pedido.fecha)}
        </div>
        <div>
          Tienda: <strong>{pedido.tienda.nombre}</strong>
        </div>
        <div>Vendedor: {pedido.vendedor.nombre}</div>
      </div>
      <table className="mt-3 w-full border-t border-dashed border-[#cfd6cb] text-sm">
        <thead>
          <tr className="text-left text-xs text-[#5a6356]">
            <th className="py-2 pr-2 font-medium">Cant.</th>
            <th className="py-2 pr-2 font-medium">Producto</th>
            <th className="py-2 text-right font-medium">Subtotal</th>
          </tr>
        </thead>
        <tbody>
          {pedido.detalles.map((d) => (
            <tr key={d.id} className="align-top">
              <td className="py-1.5 pr-2 font-bold">{cantidad(d.cantidad)}</td>
              <td className="py-1.5 pr-2">
                {d.producto_nombre}
                <div className="text-xs text-[#5a6356]">
                  {d.presentacion_nombre} · {quetzales(d.precio_unitario)} c/u
                </div>
              </td>
              <td className="py-1.5 text-right font-semibold">{quetzales(d.subtotal)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-3 flex items-baseline justify-between border-t border-dashed border-[#cfd6cb] pt-3">
        <span className="font-semibold">Total</span>
        <span className="text-2xl font-bold">{quetzales(pedido.total)}</span>
      </div>
      {pedido.notas && <p className="mt-3 text-sm">Notas: {pedido.notas}</p>}
      <p className="mt-3 text-center text-xs text-[#5a6356]">Pago al contado contra entrega</p>
    </div>
  )
}

export default function PedidoDetalle() {
  const { id } = useParams()
  const { state } = useLocation()
  const { esAdmin } = useAuth()
  const [pedido, setPedido] = useState(null)
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  useEffect(() => {
    api(`/pedidos/${id}`)
      .then(setPedido)
      .catch((e) => setError(e.message))
  }, [id])

  async function cambiar(datos, confirmar) {
    if (confirmar && !window.confirm(confirmar)) return
    setError('')
    setGuardando(true)
    try {
      setPedido(await api(`/pedidos/${id}/estado`, { metodo: 'PATCH', datos }))
    } catch (e) {
      setError(e.message)
    } finally {
      setGuardando(false)
    }
  }

  if (!pedido) return error ? <Aviso>{error}</Aviso> : <Cargando />

  const pendiente = pedido.estado === 'pendiente'

  return (
    <div>
      <div className="no-imprimir">
        <Titulo accion={<Estado estado={pedido.estado} />}>Pedido #{pedido.id}</Titulo>
        {state?.recienGuardado && <Aviso tipo="ok">Pedido guardado. Ya podés imprimir las dos copias.</Aviso>}
        <Aviso>{error}</Aviso>
      </div>

      <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_260px]">
        <div className="flex flex-col gap-6">
          <Comprobante pedido={pedido} copia="Original · Tienda" />
          <div className="hidden print:block">
            <Comprobante pedido={pedido} copia="Copia · Distribuidora" />
          </div>
        </div>

        <div className="no-imprimir flex flex-col gap-2">
          <button className="btn-primario" onClick={() => window.print()}>
            Imprimir 2 copias
          </button>
          {pendiente && (
            <Link to={`/pedidos/${pedido.id}/editar`} className="btn-secundario">
              Modificar pedido
            </Link>
          )}
          {esAdmin && pendiente && (
            <button className="btn-secundario" disabled={guardando} onClick={() => cambiar({ estado: 'entregado' })}>
              Marcar como entregado
            </button>
          )}
          {esAdmin && pedido.estado !== 'cancelado' && (
            <button className="btn-secundario" disabled={guardando} onClick={() => cambiar({ pagado: !pedido.pagado })}>
              {pedido.pagado ? 'Quitar marca de pagado' : 'Marcar como pagado'}
            </button>
          )}
          {pendiente && (
            <button
              className="inline-flex h-11 items-center justify-center rounded-xl px-4 text-sm font-semibold text-[#8a1c1c] hover:bg-[#fdecec] disabled:opacity-50"
              disabled={guardando}
              onClick={() => cambiar({ estado: 'cancelado' }, '¿Cancelar este pedido? Ya no contará en el consolidado.')}
            >
              Cancelar pedido
            </button>
          )}
          <p className="mt-2 text-sm text-[#5a6356]">{pedido.pagado ? 'Pagado' : 'Pendiente de pago'}</p>
          <Link to="/pedidos" className="mt-2 text-sm text-marca underline">
            Volver a pedidos
          </Link>
        </div>
      </div>
    </div>
  )
}
