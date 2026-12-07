import { createContext, useContext, useEffect, useState } from 'react'
import { api } from '../services/api'

const AuthCtx = createContext(null)

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(undefined) // undefined = carregando
  useEffect(() => api.onAuth(setUsuario), [])
  return <AuthCtx.Provider value={{ usuario, carregando: usuario === undefined }}>{children}</AuthCtx.Provider>
}

export const useAuth = () => useContext(AuthCtx)
