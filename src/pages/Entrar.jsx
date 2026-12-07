import { useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { Logo, Campo, Alerta, FaixaDemo } from '../components/ui'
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
    e.preventDefault(); setErro(''); setEnviando(true)
    try { await api.signIn(email, senha); nav('/painel') } catch (err) { setErro(err.message) } finally { setEnviando(false) }
  }
  const esqueci = async () => {
    if (!email) return setErro('Digite seu e-mail acima para receber o link.')
    try { await api.resetPassword(email); setInfo('Se o e-mail estiver cadastrado, você receberá um link para criar nova senha.') } catch (err) { setErro(err.message) }
  }
  const demo = (e) => { setEmail(e); setSenha('123456') }

  return (
    <div className="tela-auth">
      <FaixaDemo />
      <div className="auth-cartao">
        <Logo />
        <h1>Entrar</h1>
        <p className="texto-suave">Acesse sua área para marcar e acompanhar suas consultas.</p>
        <form onSubmit={entrar} className="form">
          <Campo rotulo="E-mail"><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required /></Campo>
          <Campo rotulo="Senha"><input type="password" value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete="current-password" required /></Campo>
          <Alerta tipo="erro">{erro}</Alerta>
          <Alerta tipo="sucesso">{info}</Alerta>
          <button className="btn btn-primario btn-bloco" disabled={enviando}>{enviando ? 'Entrando…' : 'Entrar'}</button>
          <button type="button" className="btn-link" onClick={esqueci}>Esqueci minha senha</button>
        </form>
        <p className="auth-rodape">Ainda não tem conta? <Link to="/cadastro">Cadastre-se</Link></p>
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
      </div>
    </div>
  )
}
