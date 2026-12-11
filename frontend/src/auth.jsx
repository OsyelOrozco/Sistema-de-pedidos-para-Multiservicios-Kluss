import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api, cuandoVenzaLaSesion, guardarSesion, leerSesion } from './api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [sesion, setSesion] = useState(leerSesion)

  const salir = useCallback(() => {
    guardarSesion(null)
    setSesion(null)
  }, [])

  useEffect(() => cuandoVenzaLaSesion(salir), [salir])

  const entrar = useCallback(async (usuario, password) => {
    const r = await api('/auth/login', { metodo: 'POST', datos: { usuario, password } })
    const nueva = { token: r.access_token, usuario: r.usuario }
    guardarSesion(nueva)
    setSesion(nueva)
  }, [])

  const valor = useMemo(
    () => ({
      usuario: sesion?.usuario || null,
      esAdmin: sesion?.usuario?.rol === 'admin',
      entrar,
      salir,
    }),
    [sesion, entrar, salir],
  )

  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)
