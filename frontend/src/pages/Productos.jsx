import { useEffect, useMemo, useState } from 'react'
import { api, normalizar, quetzales } from '../api'
import { Aviso, Cargando, Titulo } from '../components/Ui'

const aNumero = (v) => (v === '' || v === null || v === undefined ? null : Number(v))

function EditorPresentacion({ presentacion, onGuardado }) {
  const [valores, setValores] = useState({
    nombre: presentacion.nombre,
    unidades: presentacion.unidades ?? '',
    costo: presentacion.costo ?? '',
    precio_venta: presentacion.precio_venta ?? '',
    precio_especial: presentacion.precio_especial ?? '',
  })
  const [estado, setEstado] = useState('')

  const cambio = (campo) => (e) => setValores((v) => ({ ...v, [campo]: e.target.value }))

  async function guardar() {
    setEstado('guardando')
    try {
      const actualizada = await api(`/presentaciones/${presentacion.id}`, {
        metodo: 'PATCH',
        datos: {
          nombre: valores.nombre,
          unidades: aNumero(valores.unidades),
          costo: aNumero(valores.costo),
          precio_venta: aNumero(valores.precio_venta),
          precio_especial: aNumero(valores.precio_especial),
        },
      })
      onGuardado(actualizada)
      setEstado('ok')
    } catch (e) {
      setEstado(e.message)
    }
  }

  const ganancia =
    valores.costo !== '' && valores.precio_venta !== '' ? Number(valores.precio_venta) - Number(valores.costo) : null

  return (
    <div className="grid grid-cols-2 gap-3 rounded-xl bg-[#f8faf6] p-3 sm:grid-cols-6">
      {[
        ['nombre', 'Presentación', 'text', 'sm:col-span-2'],
        ['unidades', 'Unidades', 'number', ''],
        ['costo', 'Costo (Q)', 'number', ''],
        ['precio_venta', 'Venta (Q)', 'number', ''],
        ['precio_especial', 'Especial (Q)', 'number', ''],
      ].map(([campo, etiqueta, tipo, clase]) => (
        <label key={campo} className={`flex flex-col gap-1 ${clase}`}>
          <span className="text-xs font-medium text-[#3c4639]">{etiqueta}</span>
          <input type={tipo} step="0.01" min="0" inputMode={tipo === 'number' ? 'decimal' : undefined} className="campo h-10" value={valores[campo]} onChange={cambio(campo)} />
        </label>
      ))}
      <div className="col-span-2 flex flex-wrap items-center gap-3 sm:col-span-6">
        <button className="btn-primario h-10" onClick={guardar} disabled={estado === 'guardando'}>
          Guardar precios
        </button>
        <span className="text-sm text-[#5a6356]">Ganancia: {quetzales(ganancia)}</span>
        {estado === 'ok' && <span className="text-sm text-marca">Guardado. Los pedidos anteriores no cambian.</span>}
        {estado && !['ok', 'guardando'].includes(estado) && <span className="text-sm text-[#8a1c1c]">{estado}</span>}
      </div>
    </div>
  )
}

function NuevoProducto({ categorias, onCreado, onCancelar }) {
  const [v, setV] = useState({ nombre: '', marca: '', categoria_id: '', presentacion: 'Unidad', unidades: '1', costo: '', precio_venta: '' })
  const [error, setError] = useState('')
  const cambio = (campo) => (e) => setV((x) => ({ ...x, [campo]: e.target.value }))

  async function crear(e) {
    e.preventDefault()
    try {
      const producto = await api('/productos', {
        metodo: 'POST',
        datos: {
          nombre: v.nombre,
          marca: v.marca || null,
          categoria_id: v.categoria_id ? Number(v.categoria_id) : null,
          presentaciones: [
            { nombre: v.presentacion, unidades: aNumero(v.unidades), costo: aNumero(v.costo), precio_venta: aNumero(v.precio_venta) },
          ],
        },
      })
      onCreado(producto)
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <form onSubmit={crear} className="tarjeta mb-4 grid gap-3 p-4 sm:grid-cols-2">
      <h2 className="font-semibold sm:col-span-2">Nuevo producto</h2>
      {error && <div className="sm:col-span-2"><Aviso>{error}</Aviso></div>}
      <label className="flex flex-col gap-1"><span className="etiqueta">Nombre</span><input className="campo" required value={v.nombre} onChange={cambio('nombre')} /></label>
      <label className="flex flex-col gap-1"><span className="etiqueta">Marca</span><input className="campo" value={v.marca} onChange={cambio('marca')} /></label>
      <label className="flex flex-col gap-1">
        <span className="etiqueta">Categoría</span>
        <select className="campo" value={v.categoria_id} onChange={cambio('categoria_id')}>
          <option value="">Sin categoría</option>
          {categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
        </select>
      </label>
      <label className="flex flex-col gap-1"><span className="etiqueta">Presentación</span><input className="campo" required value={v.presentacion} onChange={cambio('presentacion')} /></label>
      <label className="flex flex-col gap-1"><span className="etiqueta">Unidades por presentación</span><input type="number" min="1" className="campo" value={v.unidades} onChange={cambio('unidades')} /></label>
      <label className="flex flex-col gap-1"><span className="etiqueta">Costo (Q)</span><input type="number" step="0.01" min="0" className="campo" value={v.costo} onChange={cambio('costo')} /></label>
      <label className="flex flex-col gap-1"><span className="etiqueta">Precio de venta (Q)</span><input type="number" step="0.01" min="0" className="campo" value={v.precio_venta} onChange={cambio('precio_venta')} /></label>
      <div className="flex gap-2 sm:col-span-2">
        <button className="btn-primario">Crear producto</button>
        <button type="button" className="btn-secundario" onClick={onCancelar}>Cancelar</button>
      </div>
    </form>
  )
}

export default function Productos() {
  const [productos, setProductos] = useState(null)
  const [categorias, setCategorias] = useState([])
  const [buscar, setBuscar] = useState('')
  const [soloSinPrecio, setSoloSinPrecio] = useState(false)
  const [abierto, setAbierto] = useState(null)
  const [creando, setCreando] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([api('/productos', { params: { incluir_inactivos: true } }), api('/categorias')])
      .then(([p, c]) => {
        setProductos(p)
        setCategorias(c)
      })
      .catch((e) => setError(e.message))
  }, [])

  const visibles = useMemo(() => {
    const palabras = normalizar(buscar).split(/\s+/).filter(Boolean)
    return (productos || []).filter((p) => {
      if (soloSinPrecio && p.presentaciones.every((pr) => pr.precio_venta != null && pr.costo != null)) return false
      const texto = normalizar(`${p.nombre} ${p.marca || ''} ${p.categoria?.nombre || ''}`)
      return palabras.every((w) => texto.includes(w))
    })
  }, [productos, buscar, soloSinPrecio])

  function actualizarPresentacion(productoId, presentacion) {
    setProductos((lista) =>
      lista.map((p) =>
        p.id !== productoId ? p : { ...p, presentaciones: p.presentaciones.map((pr) => (pr.id === presentacion.id ? presentacion : pr)) },
      ),
    )
  }

  async function alternarActivo(producto) {
    try {
      const actualizado = await api(`/productos/${producto.id}`, { metodo: 'PATCH', datos: { activo: !producto.activo } })
      setProductos((lista) => lista.map((p) => (p.id === producto.id ? actualizado : p)))
    } catch (e) {
      setError(e.message)
    }
  }

  if (!productos) return error ? <Aviso>{error}</Aviso> : <Cargando />

  const sinPrecio = productos.filter((p) => p.presentaciones.some((pr) => pr.precio_venta == null || pr.costo == null)).length

  return (
    <div>
      <Titulo accion={!creando && <button className="btn-primario" onClick={() => setCreando(true)}>Nuevo producto</button>}>
        Productos y precios
      </Titulo>
      <Aviso>{error}</Aviso>
      {creando && (
        <NuevoProducto
          categorias={categorias}
          onCancelar={() => setCreando(false)}
          onCreado={(p) => {
            setProductos((lista) => [p, ...lista])
            setCreando(false)
            setAbierto(p.id)
          }}
        />
      )}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <input type="search" className="campo max-w-sm" placeholder="Buscar producto, marca o categoría…" aria-label="Buscar producto" value={buscar} onChange={(e) => setBuscar(e.target.value)} />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={soloSinPrecio} onChange={(e) => setSoloSinPrecio(e.target.checked)} />
          Solo los que les falta precio ({sinPrecio})
        </label>
      </div>

      <div className="tarjeta divide-y divide-[#e3e7df]">
        {visibles.map((p) => (
          <div key={p.id} className={`p-4 ${p.activo ? '' : 'opacity-60'}`}>
            <div className="flex items-start gap-3">
              <button className="min-w-0 flex-1 text-left" onClick={() => setAbierto(abierto === p.id ? null : p.id)} aria-expanded={abierto === p.id}>
                <div className="font-semibold">
                  {p.nombre} {!p.activo && <span className="text-xs font-normal">(desactivado)</span>}
                </div>
                <div className="text-sm text-[#5a6356]">
                  {[p.marca, p.categoria?.nombre].filter(Boolean).join(' · ')}
                </div>
                {p.nota && <div className="mt-0.5 text-xs text-[#8a4b00]">{p.nota}</div>}
              </button>
              <div className="text-right text-sm">
                {p.presentaciones.map((pr) => (
                  <div key={pr.id}>
                    {pr.nombre}: <span className="font-semibold">{quetzales(pr.precio_venta)}</span>
                  </div>
                ))}
              </div>
            </div>
            {abierto === p.id && (
              <div className="mt-3 flex flex-col gap-2">
                {p.presentaciones.map((pr) => (
                  <EditorPresentacion key={pr.id} presentacion={pr} onGuardado={(nueva) => actualizarPresentacion(p.id, nueva)} />
                ))}
                <button className="self-start text-sm text-marca underline" onClick={() => alternarActivo(p)}>
                  {p.activo ? 'Desactivar producto (ya no aparece al vendedor)' : 'Activar producto'}
                </button>
              </div>
            )}
          </div>
        ))}
        {visibles.length === 0 && <p className="p-6 text-center text-sm text-[#5a6356]">No hay productos que coincidan.</p>}
      </div>
    </div>
  )
}
