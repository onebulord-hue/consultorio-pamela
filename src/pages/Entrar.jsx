import { useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { Mail, Lock, ArrowRight } from 'lucide-react'
import { api } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { Campo, Alerta } from '../components/ui'
import { TelaAuth, EntradaIcone } from '../components/TelaAuth'
import { MODO_DEMO } from '../config'

export default function Entrar() {
  const { usuario } = useAuth()
  const nav = useNavigate()
  const [params] = useSearchParams()
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState(params.get('bloqueado') ? 'Seu acesso está bloqueado. Fale com a psicóloga.' : '')
  const [info, setInfo] = useState('')
  const [enviando, setEnviando] = useState(false)

  if (usuario && !usuario.semPerfil && usuario.status !== 'bloqueado') return <Navigate to="/painel" replace />

  const entrar = async (e) => {
    e.preventDefault(); setErro(''); setInfo(''); setEnviando(true)
    try { await api.signIn(email, senha); nav('/painel') } catch (err) { setErro(err.message) } finally { setEnviando(false) }
  }
  const esqueci = async () => {
    setErro(''); setInfo('')
    if (!email) return setErro('Digite seu e-mail acima para receber o link.')
    try { await api.resetPassword(email); setInfo('Se o e-mail estiver cadastrado, você receberá um link para criar nova senha.') } catch (err) { setErro(err.message) }
  }
  const demo = (e) => { setEmail(e); setSenha('123456') }

  return (
    <TelaAuth titulo="Que bom ter você aqui" subtitulo="Entre para marcar e acompanhar suas sessões.">
      <form onSubmit={entrar} className="form auth-form">
        <Campo rotulo="E-mail">
          <EntradaIcone icone={Mail} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" inputMode="email" placeholder="seuemail@exemplo.com" required />
        </Campo>
        <Campo rotulo="Senha">
          <EntradaIcone icone={Lock} type="password" value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete="current-password" placeholder="Sua senha" required />
        </Campo>
        <div className="auth-esqueci"><button type="button" className="btn-link" onClick={esqueci}>Esqueci minha senha</button></div>
        <Alerta tipo="erro">{erro}</Alerta>
        <Alerta tipo="sucesso">{info}</Alerta>
        <button className="btn btn-primario btn-bloco btn-auth" disabled={enviando}>
          {enviando ? 'Entrando…' : <>Entrar <ArrowRight size={18} /></>}
        </button>
      </form>

      <div className="auth-divisor"><span>Ainda não tem conta?</span></div>
      <Link to="/cadastro" className="btn btn-fantasma btn-bloco btn-auth">Criar minha conta</Link>

      {MODO_DEMO && (
        <div className="demo-contas">
          <strong>Contas de teste (senha 123456)</strong>
          <div>
            <button className="chip" onClick={() => demo('admin@demo.com')}>ADM</button>
            <button className="chip" onClick={() => demo('pamela@demo.com')}>Psicóloga</button>
            <button className="chip" onClick={() => demo('paciente@demo.com')}>Paciente liberado</button>
            <button className="chip" onClick={() => demo('novo@demo.com')}>Paciente pendente</button>
          </div>
        </div>
      )}
    </TelaAuth>
  )
}
