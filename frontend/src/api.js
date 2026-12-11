const BASE = (import.meta.env.VITE_API_URL || '') + '/api'
const CLAVE_SESION = 'kluss_sesion'

export function leerSesion() {
  try {
    return JSON.parse(localStorage.getItem(CLAVE_SESION)) || null
  } catch {
    return null
  }
}

export function guardarSesion(sesion) {
  try {
    if (sesion) localStorage.setItem(CLAVE_SESION, JSON.stringify(sesion))
    else localStorage.removeItem(CLAVE_SESION)
  } catch {
    // Sin almacenamiento disponible: la sesión dura mientras la página esté abierta.
  }
}

let alVencerSesion = () => {}
export function cuandoVenzaLaSesion(fn) {
  alVencerSesion = fn
}

export async function api(ruta, { metodo = 'GET', datos, params } = {}) {
  const url = new URL(BASE + ruta, window.location.origin)
  Object.entries(params || {}).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, v)
  })
  const sesion = leerSesion()
  const respuesta = await fetch(url, {
    method: metodo,
    headers: {
      'Content-Type': 'application/json',
      ...(sesion ? { Authorization: `Bearer ${sesion.token}` } : {}),
    },
    body: datos ? JSON.stringify(datos) : undefined,
  })
  if (respuesta.status === 401 && sesion) {
    alVencerSesion()
  }
  const contenido = respuesta.status === 204 ? null : await respuesta.json().catch(() => null)
  if (!respuesta.ok) {
    throw new Error(mensajeDeError(contenido) || `Error ${respuesta.status}`)
  }
  return contenido
}

function mensajeDeError(contenido) {
  if (!contenido) return null
  if (typeof contenido.detail === 'string') return contenido.detail
  if (Array.isArray(contenido.detail)) return 'Revisá los datos ingresados'
  return null
}

export const quetzales = (n) =>
  n === null || n === undefined
    ? '—'
    : 'Q' + Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export const cantidad = (n) => Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 })

export const normalizar = (texto) =>
  (texto || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')

export function hoyLocal() {
  const d = new Date()
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${mm}-${dd}`
}

export function fechaLarga(iso) {
  const [a, m, d] = iso.split('-').map(Number)
  return new Date(a, m - 1, d).toLocaleDateString('es-GT', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}
