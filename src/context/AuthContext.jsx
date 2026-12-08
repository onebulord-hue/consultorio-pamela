import { createContext, useContext, useEffect, useState } from 'react'
import { api } from '../services/api'

const AuthCtx = createContext(null)

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(undefined) // undefined = carregando
  useEffect(() => api.onAuth(setUsuario), [])
  return <AuthCtx.Provider value={{ usuario, carregando: usuario === undefined }}>{children}</AuthCtx.Provider>
}

export const useAuth = () => useContext(AuthCtx)

/** Pré-visualização do ADM: as telas de dentro enxergam o usuário com alguns campos trocados
 *  (ex.: status "pendente" para ver a tela de cadastro em análise). Não grava nada. */
export function SimularUsuario({ patch, children }) {
  const ctx = useContext(AuthCtx)
  if (!patch) return children
  return <AuthCtx.Provider value={{ ...ctx, usuario: { ...ctx.usuario, ...patch } }}>{children}</AuthCtx.Provider>
}
