import { NavLink, Link, useNavigate } from 'react-router-dom'
import { api, STATUS_CONSULTA } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { MODO_DEMO, TARGET } from '../config'
import { perfil } from '../content/perfil'

export function Carregando({ texto = 'Carregando…' }) {
  return <div className="carregando"><span className="spinner" />{texto}</div>
}

export function Logo({ para = TARGET === 'app' ? '/painel' : '/' }) {
  return (
    <Link to={para} className="logo">
      <span className="logo-marca">{perfil.nomeCurto[0]}</span>
      <span>
        <strong>{perfil.nomeCurto}</strong>
        <small>{perfil.titulo}</small>
      </span>
    </Link>
  )
}

export function FaixaDemo() {
  if (!MODO_DEMO) return null
  return (
    <div className="faixa-demo">
      Modo demonstração: os dados ficam só neste navegador.{' '}
      <button className="btn-link" onClick={() => { api.resetDemo(); location.hash = '#/entrar' }}>Reiniciar dados</button>
    </div>
  )
}

/** Estrutura das áreas logadas: topo + abas (embaixo no celular). */
export function Shell({ abas, children }) {
  const { usuario } = useAuth()
  const nav = useNavigate()
  const sair = async () => { await api.signOut(); nav('/entrar') }
  const papel = { admin: 'Administrador', psicologa: 'Psicóloga', paciente: 'Paciente' }[usuario.role]
  return (
    <div className="shell">
      <FaixaDemo />
      <header className="shell-topo">
        <Logo />
        <div className="shell-usuario">
          <span className="shell-nome">{usuario.nome?.split(' ')[0]} <small>{papel}</small></span>
          <button className="btn btn-fantasma btn-pequeno" onClick={sair}>Sair</button>
        </div>
      </header>
      <nav className="abas">
        {abas.map((a) => (
          <NavLink key={a.para} to={a.para} end={a.end} className={({ isActive }) => 'aba' + (isActive ? ' ativa' : '')}>
            <span className="aba-icone" aria-hidden>{a.icone}</span>{a.rotulo}
            {a.badge > 0 && <span className="badge">{a.badge}</span>}
          </NavLink>
        ))}
      </nav>
      <main className="shell-conteudo">{children}</main>
    </div>
  )
}

export function Selo({ status }) {
  const s = STATUS_CONSULTA[status] || { rotulo: status, cor: 'cinza' }
  return <span className={`selo selo-${s.cor}`}>{s.rotulo}</span>
}

export function Vazio({ titulo, texto, children }) {
  return (
    <div className="vazio">
      <strong>{titulo}</strong>
      {texto && <p>{texto}</p>}
      {children}
    </div>
  )
}

export function Campo({ rotulo, erro, dica, children }) {
  return (
    <label className={'campo' + (erro ? ' com-erro' : '')}>
      <span className="campo-rotulo">{rotulo}</span>
      {children}
      {erro ? <span className="campo-erro">{erro}</span> : dica && <span className="campo-dica">{dica}</span>}
    </label>
  )
}

export function Alerta({ tipo = 'info', children }) {
  if (!children) return null
  return <div className={`alerta alerta-${tipo}`}>{children}</div>
}

export const linkWhats = (tel, msg = '') =>
  `https://wa.me/55${String(tel).replace(/\D/g, '').replace(/^55/, '')}${msg ? `?text=${encodeURIComponent(msg)}` : ''}`
