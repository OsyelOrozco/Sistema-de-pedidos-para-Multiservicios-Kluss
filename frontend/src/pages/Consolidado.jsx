import { useEffect, useMemo, useState } from 'react'
import { api, cantidad, fechaLarga, hoyLocal, quetzales } from '../api'
import { Aviso, Cargando, Titulo, Vacio } from '../components/Ui'

/** Reemplaza la "hoja en sucio": todo lo que pidieron las tiendas, sumado. */
export default function Consolidado() {
  const [fecha, setFecha] = useState(hoyLocal())
  const [datos, setDatos] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    setDatos(null)
    setError('')
    api('/consolidado', { params: { fecha } })
      .then(setDatos)
      .catch((e) => setError(e.message))
  }, [fecha])

  const porCategoria = useMemo(() => {
    const grupos = {}
    for (const l of datos?.lineas || []) {
      const c = l.categoria || 'Sin categoría'
      ;(grupos[c] ||= []).push(l)
    }
    return Object.entries(grupos)
  }, [datos])

  return (
    <div>
      <Titulo accion={<button className="btn-secundario no-imprimir" onClick={() => window.print()}>Imprimir lista</button>}>
        Consolidado del día
      </Titulo>
      <label className="no-imprimir mb-4 flex flex-col gap-1">
        <span className="etiqueta">Fecha</span>
        <input type="date" className="campo w-44" value={fecha} onChange={(e) => setFecha(e.target.value)} />
      </label>
      <p className="mb-4 hidden text-sm print:block">{fechaLarga(fecha)}</p>
      <Aviso>{error}</Aviso>

      {!datos ? (
        !error && <Cargando />
      ) : datos.pedidos === 0 ? (
        <Vacio>No hay pedidos para el {fechaLarga(fecha)}.</Vacio>
      ) : (
        <>
          <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
            {[
              ['Pedidos', datos.pedidos],
              ['Venta', quetzales(datos.venta_total)],
              ['Costo de compra', quetzales(datos.costo_total)],
              ['Ganancia', quetzales(datos.ganancia)],
            ].map(([etiqueta, valor]) => (
              <div key={etiqueta} className="tarjeta p-4">
                <div className="text-xs text-[#5a6356]">{etiqueta}</div>
                <div className="text-xl font-bold">{valor}</div>
              </div>
            ))}
          </div>
          {datos.productos_sin_costo > 0 && (
            <Aviso>
              {datos.productos_sin_costo} producto{datos.productos_sin_costo === 1 ? ' no tiene' : 's no tienen'} costo
              registrado, así que la ganancia no está completa.
            </Aviso>
          )}

          {porCategoria.map(([categoria, lineas]) => (
            <section key={categoria} className="mb-6">
              <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-[#5a6356]">{categoria}</h2>
              <div className="tarjeta divide-y divide-[#e3e7df]">
                {lineas.map((l) => (
                  <div key={l.presentacion_id} className="flex gap-4 p-4">
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold">{l.producto}</div>
                      <div className="mt-0.5 text-xs leading-relaxed text-[#5a6356]">
                        {l.tiendas.map((t) => `${t.tienda.replace(/^Tienda /, '')} ${cantidad(t.cantidad)}`).join(' · ')}
                      </div>
                      <div className="mt-0.5 text-xs text-[#3c4639]">
                        Compra: {quetzales(l.costo_total)} · Venta: {quetzales(l.venta_total)}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-2xl font-bold text-marca">{cantidad(l.cantidad)}</div>
                      <div className="text-xs text-[#5a6356]">{l.presentacion}</div>
                      {l.unidades_totales != null && l.unidades_por_presentacion > 1 && (
                        <div className="text-xs text-[#5a6356]">= {cantidad(l.unidades_totales)} unidades</div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </>
      )}
    </div>
  )
}
