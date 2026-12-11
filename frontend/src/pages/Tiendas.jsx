import { useEffect, useMemo, useState } from 'react'
import { api, normalizar } from '../api'
import { useAuth } from '../auth'
import { Aviso, Cargando, Titulo } from '../components/Ui'

const VACIA = { nombre: '', propietario: '', telefono: '', direccion: '', ruta: '' }

export default function Tiendas() {
  const { esAdmin } = useAuth()
  const [tiendas, setTiendas] = useState(null)
  const [buscar, setBuscar] = useState('')
  const [nueva, setNueva] = useState(null)
  const [error, setError] = useState('')
  const [ok, setOk] = useState('')

  useEffect(() => {
    api('/tiendas', { params: { incluir_inactivas: esAdmin } })
      .then(setTiendas)
      .catch((e) => setError(e.message))
  }, [esAdmin])

  const visibles = useMemo(() => {
    const t = normalizar(buscar)
    return (tiendas || []).filter((x) => normalizar(`${x.nombre} ${x.propietario || ''} ${x.ruta || ''}`).includes(t))
  }, [tiendas, buscar])

  async function crear(e) {
    e.preventDefault()
    setError('')
    try {
      const datos = Object.fromEntries(Object.entries(nueva).map(([k, v]) => [k, v.trim() || null]))
      const tienda = await api('/tiendas', { metodo: 'POST', datos })
      setTiendas((lista) => [...lista, tienda].sort((a, b) => a.nombre.localeCompare(b.nombre)))
      setNueva(null)
      setOk(`${tienda.nombre} quedó registrada.`)
    } catch (err) {
      setError(err.message)
    }
  }

  async function alternar(tienda) {
    try {
      const actualizada = await api(`/tiendas/${tienda.id}`, { metodo: 'PATCH', datos: { activa: !tienda.activa } })
      setTiendas((lista) => lista.map((t) => (t.id === tienda.id ? actualizada : t)))
    } catch (err) {
      setError(err.message)
    }
  }

  if (!tiendas) return error ? <Aviso>{error}</Aviso> : <Cargando />

  return (
    <div>
      <Titulo accion={!nueva && <button className="btn-primario" onClick={() => { setNueva(VACIA); setOk('') }}>Nueva tienda</button>}>
        Tiendas
      </Titulo>
      <Aviso>{error}</Aviso>
      <Aviso tipo="ok">{ok}</Aviso>

      {nueva && (
        <form onSubmit={crear} className="tarjeta mb-4 grid gap-3 p-4 sm:grid-cols-2">
          {[
            ['nombre', 'Nombre de la tienda', true],
            ['propietario', 'Encargado o dueña', false],
            ['telefono', 'Teléfono', false],
            ['ruta', 'Ruta', false],
            ['direccion', 'Dirección o referencia', false],
          ].map(([campo, etiqueta, requerido]) => (
            <label key={campo} className={`flex flex-col gap-1 ${campo === 'direccion' ? 'sm:col-span-2' : ''}`}>
              <span className="etiqueta">{etiqueta}</span>
              <input
                className="campo"
                required={requerido}
                inputMode={campo === 'telefono' ? 'tel' : undefined}
                value={nueva[campo]}
                onChange={(e) => setNueva((t) => ({ ...t, [campo]: e.target.value }))}
              />
            </label>
          ))}
          <div className="flex gap-2 sm:col-span-2">
            <button className="btn-primario">Guardar tienda</button>
            <button type="button" className="btn-secundario" onClick={() => setNueva(null)}>Cancelar</button>
          </div>
        </form>
      )}

      <input type="search" className="campo mb-3 max-w-sm" placeholder="Buscar por nombre, encargado o ruta…" aria-label="Buscar tienda" value={buscar} onChange={(e) => setBuscar(e.target.value)} />
      <p className="mb-2 text-sm text-[#5a6356]">{visibles.length} tienda{visibles.length === 1 ? '' : 's'}</p>
      <div className="tarjeta divide-y divide-[#e3e7df]">
        {visibles.map((t) => (
          <div key={t.id} className={`flex items-center gap-3 p-4 ${t.activa ? '' : 'opacity-60'}`}>
            <div className="min-w-0 flex-1">
              <div className="font-semibold">{t.nombre}</div>
              <div className="text-sm text-[#5a6356]">{[t.propietario, t.telefono, t.ruta, t.direccion].filter(Boolean).join(' · ') || 'Sin datos adicionales'}</div>
            </div>
            {esAdmin && (
              <button className="text-sm text-marca underline" onClick={() => alternar(t)}>
                {t.activa ? 'Desactivar' : 'Activar'}
              </button>
            )}
          </div>
        ))}
        {visibles.length === 0 && <p className="p-6 text-center text-sm text-[#5a6356]">No hay tiendas que coincidan.</p>}
      </div>
    </div>
  )
}
