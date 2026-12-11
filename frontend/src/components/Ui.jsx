export function Titulo({ children, accion }) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-bold">{children}</h1>
      {accion}
    </div>
  )
}

export function Aviso({ tipo = 'error', children }) {
  if (!children) return null
  const estilos =
    tipo === 'error'
      ? 'border-[#f3c2c2] bg-[#fdecec] text-[#8a1c1c]'
      : 'border-[#bfe0c6] bg-marca-claro text-marca-oscuro'
  return <div className={`mb-4 rounded-xl border px-4 py-3 text-sm ${estilos}`}>{children}</div>
}

export function Cargando({ texto = 'Cargando…' }) {
  return <div className="py-10 text-center text-sm text-[#5a6356]">{texto}</div>
}

export function Vacio({ children }) {
  return <div className="tarjeta px-4 py-10 text-center text-sm text-[#5a6356]">{children}</div>
}

const COLORES_ESTADO = {
  pendiente: 'bg-[#fcebd3] text-[#8a4b00]',
  entregado: 'bg-marca-claro text-marca-oscuro',
  cancelado: 'bg-[#eceeea] text-[#5a6356]',
}

export function Estado({ estado }) {
  return (
    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${COLORES_ESTADO[estado] || ''}`}>
      {estado}
    </span>
  )
}
