import { lazy, Suspense } from 'react'
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import { TARGET, ROLES } from './config'
import AvisoAtualizacao from './components/AvisoAtualizacao'
import Landing from './pages/Landing'
import Entrar from './pages/Entrar'
import Cadastro from './pages/Cadastro'
import PacienteArea from './pages/paciente/PacienteArea'
import PsicologaArea from './pages/psicologa/PsicologaArea'
import AdminArea from './pages/admin/AdminArea'
import { Carregando, FeedbackProvider } from './components/ui'

// A tela da videochamada só é baixada quando alguém entra numa chamada
const Chamada = lazy(() => import('./pages/Chamada'))

const destinoPorPapel = (u) =>
  u.role === ROLES.ADMIN ? '/admin' : u.role === ROLES.PSICOLOGA ? '/psicologa' : '/paciente'

/** Protege rotas: exige login e um dos papéis. O ADM entra em qualquer área. */
function Protegido({ papeis, children }) {
  const { usuario, carregando } = useAuth()
  if (carregando) return <Carregando />
  if (!usuario) return <Navigate to="/entrar" replace />
  if (usuario.semPerfil) return <Carregando texto="Preparando sua conta…" />
  if (usuario.status === 'bloqueado') return <Navigate to="/entrar?bloqueado=1" replace />
  if (usuario.role !== ROLES.ADMIN && !papeis.includes(usuario.role)) return <Navigate to={destinoPorPapel(usuario)} replace />
  return children
}

function Painel() {
  const { usuario, carregando } = useAuth()
  if (carregando) return <Carregando />
  return <Navigate to={usuario && !usuario.semPerfil ? destinoPorPapel(usuario) : '/entrar'} replace />
}

export default function App() {
  return (
    <AuthProvider>
      <FeedbackProvider>
      <HashRouter>
        <AvisoAtualizacao />
        <Routes>
          <Route path="/" element={TARGET === 'app' ? <Painel /> : <Landing />} />
          <Route path="/entrar" element={<Entrar />} />
          <Route path="/cadastro" element={<Cadastro />} />
          <Route path="/painel" element={<Painel />} />
          <Route path="/paciente/*" element={<Protegido papeis={[ROLES.PACIENTE]}><PacienteArea /></Protegido>} />
          <Route path="/psicologa/*" element={<Protegido papeis={[ROLES.PSICOLOGA]}><PsicologaArea /></Protegido>} />
          <Route path="/admin/*" element={<Protegido papeis={[ROLES.ADMIN]}><AdminArea /></Protegido>} />
          <Route path="/chamada/:id" element={(
            <Protegido papeis={[ROLES.PACIENTE, ROLES.PSICOLOGA]}>
              <Suspense fallback={<div className="chamada ch-central"><Carregando texto="Abrindo a sala…" /></div>}><Chamada /></Suspense>
            </Protegido>
          )} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </HashRouter>
      </FeedbackProvider>
    </AuthProvider>
  )
}
