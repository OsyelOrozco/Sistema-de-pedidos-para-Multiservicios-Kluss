import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../auth'

const ENLACES = [
  { a: '/nuevo', texto: 'Nuevo pedido', icono: 'M12 5v14M5 12h14' },
  { a: '/pedidos', texto: 'Pedidos', icono: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01' },
  { a: '/tiendas', texto: 'Tiendas', icono: 'M3 9l1-5h16l1 5M4 9v11h16V9M9 20v-6h6v6' },
  { a: '/consolidado', texto: 'Consolidado', icono: 'M3 3v18h18M7 15l4-4 3 3 5-6', admin: true },
  { a: '/productos', texto: 'Productos', icono: 'M20 7l-8-4-8 4 8 4 8-4zM4 7v10l8 4 8-4V7', admin: true },
  { a: '/usuarios', texto: 'Usuarios', icono: 'M16 11a4 4 0 10-8 0 4 4 0 008 0zM4 21a8 8 0 0116 0', admin: true },
]

function Icono({ d }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  )
}

export default function Layout() {
  const { usuario, esAdmin, salir } = useAuth()
  const enlaces = ENLACES.filter((e) => !e.admin || esAdmin)

  return (
    <div className="min-h-screen md:flex">
      <aside className="no-imprimir hidden md:flex md:w-60 md:flex-col md:gap-1 md:bg-marca md:p-4 md:text-white md:min-h-screen md:sticky md:top-0">
        <div className="mb-6 px-2">
          <div className="text-xs text-[#d5ead9]">Multiservicios Kluss</div>
          <div className="text-lg font-bold">Pedidos</div>
        </div>
        {enlaces.map((e) => (
          <NavLink
            key={e.a}
            to={e.a}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium ${isActive ? 'bg-white text-marca' : 'text-white hover:bg-white/10'}`
            }
          >
            <Icono d={e.icono} />
            {e.texto}
          </NavLink>
        ))}
        <div className="mt-auto border-t border-white/20 pt-4 px-2 text-sm">
          <div className="font-semibold">{usuario.nombre}</div>
          <div className="text-[#d5ead9] capitalize">{usuario.rol}</div>
          <button onClick={salir} className="mt-3 text-sm underline">
            Cerrar sesión
          </button>
        </div>
      </aside>

      <div className="flex-1 min-w-0">
        <header className="no-imprimir flex items-center justify-between bg-marca px-4 py-3 text-white md:hidden">
          <div>
            <div className="text-xs text-[#d5ead9]">Multiservicios Kluss</div>
            <div className="font-bold">{usuario.nombre}</div>
          </div>
          <button onClick={salir} className="rounded-lg bg-white/15 px-3 py-2 text-sm">
            Salir
          </button>
        </header>
        <main className="mx-auto max-w-5xl p-4 pb-28 md:p-8">
          <Outlet />
        </main>
      </div>

      <nav className="no-imprimir fixed inset-x-0 bottom-0 z-20 flex border-t border-[#e3e7df] bg-white md:hidden">
        {enlaces.map((e) => (
          <NavLink
            key={e.a}
            to={e.a}
            className={({ isActive }) =>
              `flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] ${isActive ? 'text-marca font-semibold' : 'text-[#5a6356]'}`
            }
          >
            <Icono d={e.icono} />
            {e.texto}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
