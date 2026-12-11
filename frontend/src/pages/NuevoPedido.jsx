import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { api, normalizar, quetzales } from '../api'
import { Aviso, Cargando, Titulo } from '../components/Ui'

/**
 * Pantalla del vendedor para tomar (o modificar) un pedido.
 * El catálogo se descarga una vez y se filtra en el teléfono, así la
 * búsqueda es inmediata aunque la señal sea mala.
 */
export default function NuevoPedido() {
  const { id: pedidoId } = useParams()
  const navegar = useNavigate()
  const [productos, setProductos] = useState(null)
  const [categorias, setCategorias] = useState([])
  const [tiendas, setTiendas] = useState([])
  const [tiendaId, setTiendaId] = useState('')
  const [buscarTienda, setBuscarTienda] = useState('')
  const [buscar, setBuscar] = useState('')
  const [categoria, setCategoria] = useState('')
  const [lineas, setLineas] = useState({}) // presentacion_id -> { cantidad, tipo_precio }
  const [notas, setNotas] = useState('')
  const [revisando, setRevisando] = useState(false)
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  useEffect(() => {
    Promise.all([api('/productos'), api('/categorias'), api('/tiendas'), pedidoId ? api(`/pedidos/${pedidoId}`) : null])
      .then(([prods, cats, tdas, pedido]) => {
        setProductos(prods)
        setCategorias(cats)
        setTiendas(tdas)
        if (pedido) {
          setTiendaId(String(pedido.tienda.id))
          setNotas(pedido.notas || '')
          setLineas(
            Object.fromEntries(
              pedido.detalles.map((d) => [d.presentacion_id, { cantidad: d.cantidad, tipo_precio: d.tipo_precio }]),
            ),
          )
        }
      })
      .catch((e) => setError(e.message))
  }, [pedidoId])

  // Índice de presentaciones para calcular el total.
  const presentaciones = useMemo(() => {
    const mapa = {}
    for (const p of productos || []) {
      for (const pr of p.presentaciones) mapa[pr.id] = { ...pr, producto: p.nombre }
    }
    return mapa
  }, [productos])

  const visibles = useMemo(() => {
    const palabras = normalizar(buscar).split(/\s+/).filter(Boolean)
    return (productos || []).filter((p) => {
      if (categoria && String(p.categoria_id) !== categoria) return false
      const texto = normalizar(`${p.nombre} ${p.marca || ''}`)
      return palabras.every((w) => texto.includes(w))
    })
  }, [productos, buscar, categoria])

  const tiendasVisibles = useMemo(() => {
    const t = normalizar(buscarTienda)
    return tiendas.filter((x) => normalizar(`${x.nombre} ${x.ruta || ''}`).includes(t)).slice(0, 8)
  }, [tiendas, buscarTienda])

  const tienda = tiendas.find((t) => String(t.id) === tiendaId)

  const seleccion = Object.entries(lineas)
    .filter(([id, l]) => l.cantidad > 0 && presentaciones[id] !== undefined)
    .map(([id, l]) => {
      const pr = presentaciones[id]
      const precio = l.tipo_precio === 'especial' ? pr.precio_especial : pr.precio_venta
      return { id: Number(id), pr, ...l, precio, subtotal: precio * l.cantidad }
    })
  const total = seleccion.reduce((s, l) => s + l.subtotal, 0)

  function cambiarCantidad(id, delta) {
    setLineas((prev) => {
      const actual = prev[id] || { cantidad: 0, tipo_precio: 'normal' }
      const cantidad = Math.max(0, Math.round((Number(actual.cantidad) + delta) * 100) / 100)
      return { ...prev, [id]: { ...actual, cantidad } }
    })
  }

  function fijarCantidad(id, valor) {
    const cantidad = Math.max(0, Number(valor) || 0)
    setLineas((prev) => ({ ...prev, [id]: { ...(prev[id] || { tipo_precio: 'normal' }), cantidad } }))
  }

  function cambiarTipoPrecio(id, tipo_precio) {
    setLineas((prev) => ({ ...prev, [id]: { ...(prev[id] || { cantidad: 0 }), tipo_precio } }))
  }

  async function guardar() {
    setError('')
    setGuardando(true)
    const datos = {
      tienda_id: Number(tiendaId),
      notas: notas.trim() || null,
      items: seleccion.map((l) => ({ presentacion_id: l.id, cantidad: l.cantidad, tipo_precio: l.tipo_precio })),
    }
    try {
      const pedido = pedidoId
        ? await api(`/pedidos/${pedidoId}`, { metodo: 'PUT', datos })
        : await api('/pedidos', { metodo: 'POST', datos })
      navegar(`/pedidos/${pedido.id}`, { state: { recienGuardado: true } })
    } catch (e) {
      setError(e.message)
      setGuardando(false)
    }
  }

  if (!productos) return error ? <Aviso>{error}</Aviso> : <Cargando texto="Cargando catálogo…" />

  if (revisando) {
    return (
      <div>
        <Titulo>Revisar pedido</Titulo>
        <Aviso>{error}</Aviso>
        <div className="tarjeta p-4">
          <div className="mb-3 text-sm text-[#5a6356]">
            Tienda: <span className="font-semibold text-[#1b1f1a]">{tienda?.nombre}</span>
          </div>
          <div className="divide-y divide-dashed divide-[#cfd6cb]">
            {seleccion.map((l) => (
              <div key={l.id} className="flex gap-3 py-2 text-sm">
                <div className="w-10 font-bold">{l.cantidad}</div>
                <div className="flex-1">
                  <div>{l.pr.producto}</div>
                  <div className="text-xs text-[#5a6356]">
                    {l.pr.nombre} · {quetzales(l.precio)} c/u{l.tipo_precio === 'especial' ? ' (especial)' : ''}
                  </div>
                </div>
                <div className="font-semibold">{quetzales(l.subtotal)}</div>
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-baseline justify-between border-t border-[#e3e7df] pt-3">
            <span className="font-semibold">Total</span>
            <span className="text-2xl font-bold">{quetzales(total)}</span>
          </div>
          <label className="etiqueta mt-4 mb-1 block" htmlFor="notas">Notas (opcional)</label>
          <textarea id="notas" className="campo h-20 py-2" value={notas} onChange={(e) => setNotas(e.target.value)} />
        </div>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <button className="btn-primario flex-1" onClick={guardar} disabled={guardando}>
            {guardando ? 'Guardando…' : pedidoId ? 'Guardar cambios' : 'Guardar pedido'}
          </button>
          <button className="btn-secundario flex-1" onClick={() => setRevisando(false)}>
            Agregar más productos
          </button>
        </div>
      </div>
    )
  }

  return (
    <div>
      <Titulo>{pedidoId ? `Modificar pedido #${pedidoId}` : 'Nuevo pedido'}</Titulo>
      <Aviso>{error}</Aviso>

      <div className="tarjeta mb-4 p-4">
        <div className="etiqueta mb-2">Tienda</div>
        {tienda ? (
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="font-semibold">{tienda.nombre}</div>
              {tienda.ruta && <div className="text-xs text-[#5a6356]">{tienda.ruta}</div>}
            </div>
            <button className="btn-secundario h-9 text-sm" onClick={() => setTiendaId('')}>
              Cambiar
            </button>
          </div>
        ) : (
          <>
            <input
              className="campo"
              placeholder="Buscar tienda por nombre o ruta…"
              aria-label="Buscar tienda"
              value={buscarTienda}
              onChange={(e) => setBuscarTienda(e.target.value)}
            />
            <div className="mt-2 flex flex-col">
              {tiendasVisibles.map((t) => (
                <button
                  key={t.id}
                  className="rounded-lg px-3 py-2.5 text-left hover:bg-[#f4f6f1]"
                  onClick={() => setTiendaId(String(t.id))}
                >
                  <span className="font-medium">{t.nombre}</span>
                  {t.ruta && <span className="ml-2 text-xs text-[#5a6356]">{t.ruta}</span>}
                </button>
              ))}
              {tiendasVisibles.length === 0 && (
                <p className="px-3 py-2 text-sm text-[#5a6356]">No hay tiendas con ese nombre. Registrala en Tiendas.</p>
              )}
            </div>
          </>
        )}
      </div>

      <div className="sticky top-0 z-10 -mx-4 mb-3 bg-[#f4f6f1] px-4 py-2 md:mx-0 md:px-0">
        <input
          type="search"
          className="campo"
          placeholder="Buscar producto…"
          aria-label="Buscar producto"
          value={buscar}
          onChange={(e) => setBuscar(e.target.value)}
        />
        <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
          {[{ id: '', nombre: 'Todos' }, ...categorias].map((c) => {
            const activa = String(c.id) === categoria
            return (
              <button
                key={c.id}
                onClick={() => setCategoria(String(c.id))}
                className={`h-9 flex-none rounded-full border px-3.5 text-sm ${activa ? 'border-marca bg-marca font-semibold text-white' : 'border-[#cfd6cb] bg-white text-[#3c4639]'}`}
              >
                {c.nombre}
              </button>
            )
          })}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        {visibles.map((p) =>
          p.presentaciones.map((pr) => {
            const linea = lineas[pr.id] || { cantidad: 0, tipo_precio: 'normal' }
            return (
              <div key={pr.id} className={`tarjeta p-3 ${linea.cantidad > 0 ? 'border-marca' : ''}`}>
                <div className="flex items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold leading-snug">{p.nombre}</div>
                    <div className="text-sm text-[#5a6356]">
                      {pr.nombre}
                      {pr.unidades > 1 ? ` (${pr.unidades} u.)` : ''} · {quetzales(pr.precio_venta)}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button aria-label={`Quitar uno de ${p.nombre}`} className="h-11 w-11 rounded-xl border border-[#cfd6cb] bg-white text-xl text-marca" onClick={() => cambiarCantidad(pr.id, -1)}>
                      −
                    </button>
                    <input
                      aria-label={`Cantidad de ${p.nombre}`}
                      inputMode="decimal"
                      className="h-11 w-14 rounded-xl border border-[#cfd6cb] text-center font-bold"
                      value={linea.cantidad || ''}
                      placeholder="0"
                      onChange={(e) => fijarCantidad(pr.id, e.target.value)}
                    />
                    <button aria-label={`Agregar uno de ${p.nombre}`} className="h-11 w-11 rounded-xl bg-marca text-xl text-white" onClick={() => cambiarCantidad(pr.id, 1)}>
                      +
                    </button>
                  </div>
                </div>
                {pr.precio_especial != null && linea.cantidad > 0 && (
                  <div className="mt-2 flex gap-2 text-sm" role="radiogroup" aria-label="Precio">
                    {[
                      ['normal', `Normal ${quetzales(pr.precio_venta)}`],
                      ['especial', `Especial ${quetzales(pr.precio_especial)}`],
                    ].map(([tipo, texto]) => (
                      <button
                        key={tipo}
                        role="radio"
                        aria-checked={linea.tipo_precio === tipo}
                        onClick={() => cambiarTipoPrecio(pr.id, tipo)}
                        className={`rounded-lg border px-3 py-1.5 ${linea.tipo_precio === tipo ? 'border-marca bg-marca-claro font-semibold text-marca-oscuro' : 'border-[#cfd6cb]'}`}
                      >
                        {texto}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )
          }),
        )}
        {visibles.length === 0 && <p className="py-8 text-center text-sm text-[#5a6356]">No hay productos que coincidan.</p>}
      </div>

      <div className="no-imprimir fixed inset-x-0 bottom-[60px] z-10 border-t border-[#e3e7df] bg-white px-4 py-3 md:bottom-0 md:left-60">
        <div className="mx-auto flex max-w-5xl items-center gap-3">
          <div className="flex-1">
            <div className="text-xs text-[#5a6356]">
              {seleccion.length === 0 ? 'Agregá productos al pedido' : `${seleccion.length} producto${seleccion.length === 1 ? '' : 's'}`}
            </div>
            <div className="text-xl font-bold">{quetzales(total)}</div>
          </div>
          <button
            className="btn-primario"
            disabled={!tienda || seleccion.length === 0}
            onClick={() => setRevisando(true)}
            title={!tienda ? 'Escogé la tienda primero' : undefined}
          >
            Revisar pedido
          </button>
        </div>
      </div>
    </div>
  )
}
