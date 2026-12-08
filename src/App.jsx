import { lazy, Suspense, useEffect } from 'react'
import { HashRouter, Routes, Route, Navigate, Link, useLocation, useNavigate } from 'react-router-dom'
import { Compass } from 'lucide-react'
import { AuthProvider, useAuth } from './context/AuthContext'
import { TARGET, ROLES, ROTAS } from './config'
import { api } from './services/api'
import AvisoAtualizacao from './components/AvisoAtualizacao'
import Landing from './pages/Landing'
import Entrar from './pages/Entrar'
import Cadastro from './pages/Cadastro'
import PacienteArea from './pages/paciente/PacienteArea'
import { Carregando, FeedbackProvider } from './components/ui'

// Telas baixadas só quando alguém com permissão abre (o código da equipe não vai para o paciente)
const Chamada = lazy(() => import('./pages/Chamada'))
const PsicologaArea = lazy(() => import('./pages/psicologa/PsicologaArea'))
const AdminArea = lazy(() => import('./pages/admin/AdminArea'))

const destinoPorPapel = (u) =>
  u.role === ROLES.ADMIN ? ROTAS.admin : u.role === ROLES.PSICOLOGA ? ROTAS.psicologa : ROTAS.paciente

/** Endereço inexistente — e também o que vê quem tenta abrir uma área da equipe sem permissão. */
function NaoEncontrada() {
  return (
    <div className="nao-encontrada">
      <div className="nao-encontrada-cartao">
        <span className="nao-encontrada-icone"><Compass size={28} /></span>
        <h1>Página não encontrada</h1>
        <p>O endereço que você tentou abrir não existe ou mudou de lugar.</p>
        <Link to="/" className="btn btn-primario">Ir para o início</Link>
      </div>
    </div>
  )
}

/**
 * Protege rotas: exige login e um dos papéis. O ADM entra em qualquer área.
 * `discreto` (áreas da equipe): quem não tem permissão — inclusive quem não entrou — vê
 * "Página não encontrada", sem pista de que a área existe.
 */
function Protegido({ papeis, discreto, children }) {
  const { usuario, carregando } = useAuth()
  if (carregando) return <Carregando />
  const permitido = usuario && !usuario.semPerfil && usuario.status !== 'bloqueado'
    && (usuario.role === ROLES.ADMIN || papeis.includes(usuario.role))
  if (discreto && !permitido) return <NaoEncontrada />
  if (!usuario) return <Navigate to="/entrar" replace />
  if (usuario.semPerfil) return <Carregando texto="Preparando sua conta…" />
  if (usuario.status === 'bloqueado') return <Navigate to="/entrar?bloqueado=1" replace />
  if (!permitido) return <Navigate to={destinoPorPapel(usuario)} replace />
  return <Suspense fallback={<Carregando />}>{children}</Suspense>
}

function Painel() {
  const { usuario, carregando } = useAuth()
  if (carregando) return <Carregando />
  return <Navigate to={usuario && !usuario.semPerfil ? destinoPorPapel(usuario) : '/entrar'} replace />
}

/**
 * Sai sozinho da conta da equipe (ADM e psicóloga) depois de 30 minutos sem uso, para ninguém
 * ver dados de pacientes num computador esquecido aberto. Não sai durante uma videochamada.
 */
const INATIVIDADE_MIN = 30
function SaidaPorInatividade() {
  const { usuario } = useAuth()
  const { pathname } = useLocation()
  const nav = useNavigate()
  const equipe = usuario && [ROLES.ADMIN, ROLES.PSICOLOGA].includes(usuario.role)
  const emChamada = pathname.startsWith('/chamada/')
  useEffect(() => {
    if (!equipe || emChamada) return
    const CHAVE = 'ultima_atividade'
    const marcar = () => { try { localStorage.setItem(CHAVE, String(Date.now())) } catch { /* ignora */ } }
    const ultima = () => { try { return Number(localStorage.getItem(CHAVE)) || Date.now() } catch { return Date.now() } }
    let ult = 0
    const atividade = () => { const t = Date.now(); if (t - ult > 15000) { ult = t; marcar() } }
    const verificar = async () => {
      if (Date.now() - ultima() < INATIVIDADE_MIN * 60000) return
      try { localStorage.removeItem(CHAVE) } catch { /* ignora */ }
      await api.signOut()
      nav('/entrar?inativo=1', { replace: true })
    }
    marcar()
    const eventos = ['pointerdown', 'keydown', 'scroll', 'touchstart']
    eventos.forEach((e) => window.addEventListener(e, atividade, { passive: true }))
    document.addEventListener('visibilitychange', verificar)
    const i = setInterval(verificar, 30000)
    return () => {
      eventos.forEach((e) => window.removeEventListener(e, atividade))
      document.removeEventListener('visibilitychange', verificar)
      clearInterval(i)
    }
  }, [equipe, emChamada, nav])
  return null
}

export default function App() {
  return (
    <AuthProvider>
      <FeedbackProvider>
      <HashRouter>
        <AvisoAtualizacao />
        <SaidaPorInatividade />
        <Routes>
          <Route path="/" element={TARGET === 'app' ? <Painel /> : <Landing />} />
          <Route path="/entrar" element={<Entrar />} />
          <Route path="/cadastro" element={<Cadastro />} />
          <Route path="/painel" element={<Painel />} />
          <Route path={`${ROTAS.paciente}/*`} element={<Protegido papeis={[ROLES.PACIENTE]}><PacienteArea /></Protegido>} />
          <Route path={`${ROTAS.psicologa}/*`} element={<Protegido discreto papeis={[ROLES.PSICOLOGA]}><PsicologaArea /></Protegido>} />
          <Route path={`${ROTAS.admin}/*`} element={<Protegido discreto papeis={[ROLES.ADMIN]}><AdminArea /></Protegido>} />
          <Route path="/chamada/:id" element={(
            <Protegido papeis={[ROLES.PACIENTE, ROLES.PSICOLOGA]}>
              <Suspense fallback={<div className="chamada ch-central"><Carregando texto="Abrindo a sala…" /></div>}><Chamada /></Suspense>
            </Protegido>
          )} />
          <Route path="*" element={<NaoEncontrada />} />
        </Routes>
      </HashRouter>
      </FeedbackProvider>
    </AuthProvider>
  )
}
