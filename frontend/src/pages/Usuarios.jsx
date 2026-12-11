import { useEffect, useState } from 'react'
import { api } from '../api'
import { useAuth } from '../auth'
import { Aviso, Cargando, Titulo } from '../components/Ui'

export default function Usuarios() {
  const { usuario: yo } = useAuth()
  const [usuarios, setUsuarios] = useState(null)
  const [nuevo, setNuevo] = useState(null)
  const [error, setError] = useState('')
  const [ok, setOk] = useState('')

  useEffect(() => {
    api('/usuarios').then(setUsuarios).catch((e) => setError(e.message))
  }, [])

  async function crear(e) {
    e.preventDefault()
    setError('')
    try {
      const u = await api('/usuarios', { metodo: 'POST', datos: nuevo })
      setUsuarios((lista) => [...lista, u])
      setNuevo(null)
      setOk(`Usuario ${u.usuario} creado. Ya puede entrar con su contraseña.`)
    } catch (err) {
      setError(err.message)
    }
  }

  async function actualizar(u, datos, mensaje) {
    setError('')
    try {
      const actualizado = await api(`/usuarios/${u.id}`, { metodo: 'PATCH', datos })
      setUsuarios((lista) => lista.map((x) => (x.id === u.id ? actualizado : x)))
      setOk(mensaje)
    } catch (err) {
      setError(err.message)
    }
  }

  function cambiarPassword(u) {
    const password = window.prompt(`Nueva contraseña para ${u.nombre} (mínimo 6 caracteres):`)
    if (password) actualizar(u, { password }, `Contraseña de ${u.nombre} actualizada.`)
  }

  if (!usuarios) return error ? <Aviso>{error}</Aviso> : <Cargando />

  return (
    <div>
      <Titulo accion={!nuevo && <button className="btn-primario" onClick={() => { setNuevo({ nombre: '', usuario: '', password: '', rol: 'vendedor' }); setOk('') }}>Nuevo usuario</button>}>
        Usuarios
      </Titulo>
      <Aviso>{error}</Aviso>
      <Aviso tipo="ok">{ok}</Aviso>

      {nuevo && (
        <form onSubmit={crear} className="tarjeta mb-4 grid gap-3 p-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1"><span className="etiqueta">Nombre</span><input className="campo" required value={nuevo.nombre} onChange={(e) => setNuevo({ ...nuevo, nombre: e.target.value })} /></label>
          <label className="flex flex-col gap-1"><span className="etiqueta">Usuario para entrar</span><input className="campo" required minLength={3} autoCapitalize="none" value={nuevo.usuario} onChange={(e) => setNuevo({ ...nuevo, usuario: e.target.value })} /></label>
          <label className="flex flex-col gap-1"><span className="etiqueta">Contraseña</span><input className="campo" type="password" required minLength={6} autoComplete="new-password" value={nuevo.password} onChange={(e) => setNuevo({ ...nuevo, password: e.target.value })} /></label>
          <label className="flex flex-col gap-1">
            <span className="etiqueta">Rol</span>
            <select className="campo" value={nuevo.rol} onChange={(e) => setNuevo({ ...nuevo, rol: e.target.value })}>
              <option value="vendedor">Vendedor</option>
              <option value="admin">Administrador</option>
            </select>
          </label>
          <div className="flex gap-2 sm:col-span-2">
            <button className="btn-primario">Crear usuario</button>
            <button type="button" className="btn-secundario" onClick={() => setNuevo(null)}>Cancelar</button>
          </div>
        </form>
      )}

      <div className="tarjeta divide-y divide-[#e3e7df]">
        {usuarios.map((u) => (
          <div key={u.id} className={`flex flex-wrap items-center gap-3 p-4 ${u.activo ? '' : 'opacity-60'}`}>
            <div className="min-w-0 flex-1">
              <div className="font-semibold">{u.nombre}</div>
              <div className="text-sm text-[#5a6356]">
                {u.usuario} · {u.rol === 'admin' ? 'Administrador' : 'Vendedor'}
                {!u.activo && ' · desactivado'}
              </div>
            </div>
            <button className="text-sm text-marca underline" onClick={() => cambiarPassword(u)}>Cambiar contraseña</button>
            {u.id !== yo.id && (
              <button className="text-sm text-marca underline" onClick={() => actualizar(u, { activo: !u.activo }, u.activo ? `${u.nombre} ya no puede entrar.` : `${u.nombre} puede volver a entrar.`)}>
                {u.activo ? 'Desactivar' : 'Activar'}
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
