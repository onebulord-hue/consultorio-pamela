import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { Mail, Lock, ArrowRight, ShieldAlert } from 'lucide-react'
import { api } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { Campo, Alerta } from '../components/ui'
import { TelaAuth, EntradaIcone } from '../components/TelaAuth'
import { MODO_DEMO } from '../config'
import { verificarAntes, registrarFalha, registrarSucesso, estadoAparelho, LIMITE_CONTA, AVISO_CONTA } from '../services/seguranca'

// Erros que contam como "senha errada" (os outros, como falta de internet, não contam)
const ERRO_SENHA = ['auth/invalid-credential', 'auth/wrong-password', 'auth/user-not-found', 'auth/invalid-email']

const MSG = {
  aparelho: 'Por segurança, o login foi travado neste aparelho até amanhã: houve tentativas de senha erradas demais hoje. Se você esqueceu a senha, use "Esqueci minha senha".',
  conta: 'Por segurança, esta conta foi travada até amanhã porque recebeu tentativas de senha erradas demais hoje. Para entrar antes disso, redefina a senha em "Esqueci minha senha" e fale com o consultório para liberar o acesso.',
}

export default function Entrar() {
  const { usuario } = useAuth()
  const nav = useNavigate()
  const [params] = useSearchParams()
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState(() =>
    params.get('bloqueado') ? 'Seu acesso está bloqueado. Fale com a psicóloga.' : estadoAparelho().travado ? MSG.aparelho : '')
  const [info, setInfo] = useState(params.get('inativo') ? 'Você saiu automaticamente depois de um tempo sem usar, para proteger os dados. Entre de novo.' : '')
  const [enviando, setEnviando] = useState(false)
  const [esperarAte, setEsperarAte] = useState(() => estadoAparelho().esperarAte)
  const [agora, setAgora] = useState(() => Date.now())
  const [travado, setTravado] = useState(() => estadoAparelho().travado)

  const falta = Math.max(0, Math.ceil((esperarAte - agora) / 1000))
  useEffect(() => {
    if (!falta) return
    const i = setInterval(() => setAgora(Date.now()), 500)
    return () => clearInterval(i)
  }, [falta])

  if (usuario && !usuario.semPerfil && usuario.status !== 'bloqueado') return <Navigate to="/painel" replace />

  const entrar = async (e) => {
    e.preventDefault()
    if (enviando || falta || travado) return
    setErro(''); setInfo(''); setEnviando(true)
    try {
      const antes = await verificarAntes(email)
      if (!antes.ok) {
        if (antes.motivo === 'espera') { setEsperarAte(antes.ate); setAgora(Date.now()) }
        else { setErro(MSG[antes.motivo]); if (antes.motivo === 'aparelho') setTravado(true) }
        return
      }
      try {
        await api.signIn(email, senha)
        registrarSucesso(antes.conta)
        nav('/painel')
      } catch (err) {
        if (!ERRO_SENHA.includes(err.code)) { setErro(err.message); return }
        const falhas = await registrarFalha(email, antes.conta)
        const est = estadoAparelho()
        setEsperarAte(est.esperarAte); setAgora(Date.now())
        if (est.travado) { setTravado(true); setErro(MSG.aparelho) }
        else if (falhas >= LIMITE_CONTA) setErro(MSG.conta)
        else if (falhas >= AVISO_CONTA) setErro(`E-mail ou senha incorretos. Atenção: mais ${LIMITE_CONTA - falhas} tentativa(s) errada(s) e esta conta será travada até amanhã.`)
        else setErro(err.message)
      }
    } finally { setEnviando(false) }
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
          <EntradaIcone icone={Mail} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" inputMode="email" placeholder="seuemail@exemplo.com" maxLength={120} required />
        </Campo>
        <Campo rotulo="Senha">
          <EntradaIcone icone={Lock} type="password" value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete="current-password" placeholder="Sua senha" maxLength={128} required />
        </Campo>
        <div className="auth-esqueci"><button type="button" className="btn-link" onClick={esqueci}>Esqueci minha senha</button></div>
        {erro && (travado || erro === MSG.conta)
          ? <div className="alerta alerta-erro auth-trava"><ShieldAlert size={18} /><span>{erro}</span></div>
          : <Alerta tipo="erro">{erro}</Alerta>}
        <Alerta tipo="sucesso">{info}</Alerta>
        <button className="btn btn-primario btn-bloco btn-auth" disabled={enviando || !!falta || travado}>
          {travado ? 'Login travado por hoje' : falta ? `Aguarde ${falta} s para tentar de novo` : enviando ? 'Entrando…' : <>Entrar <ArrowRight size={18} /></>}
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
