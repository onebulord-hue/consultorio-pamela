import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { NavLink, Link, useNavigate, useLocation } from 'react-router-dom'
import { LogOut, X, CheckCircle2, AlertCircle, Info, Inbox, Eye } from 'lucide-react'
import { api, STATUS_CONSULTA } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { MODO_DEMO, TARGET } from '../config'
import { perfil } from '../content/perfil'
import { VerComo, areaAtual } from './VerComo'

/* ------------------------------------------------------------------ */
/* Avisos (toast) e confirmação em janela, no lugar do alert/confirm   */
/* ------------------------------------------------------------------ */
const FeedbackCtx = createContext(null)
export const useFeedback = () => useContext(FeedbackCtx)

export function FeedbackProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const [dialogo, setDialogo] = useState(null)

  const toast = useCallback((texto, tipo = 'sucesso') => {
    const id = Math.random()
    setToasts((t) => [...t, { id, texto, tipo }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3500)
  }, [])

  const confirmar = useCallback((opcoes) => new Promise((resolve) => setDialogo({ ...opcoes, resolve })), [])
  const fechar = (v) => { dialogo?.resolve(v); setDialogo(null) }
  const Icone = { sucesso: CheckCircle2, erro: AlertCircle, info: Info }

  return (
    <FeedbackCtx.Provider value={{ toast, confirmar }}>
      {children}
      <div className="toasts" aria-live="polite">
        {toasts.map((t) => { const I = Icone[t.tipo] || Info; return <div key={t.id} className={`toast toast-${t.tipo}`}><I size={18} />{t.texto}</div> })}
      </div>
      {dialogo && (
        <Sheet aberto onFechar={() => fechar(false)} titulo={dialogo.titulo} pequeno>
          {dialogo.texto && <p className="texto-suave">{dialogo.texto}</p>}
          <div className="sheet-acoes">
            <Botao variante="fantasma" onClick={() => fechar(false)}>{dialogo.cancelar || 'Voltar'}</Botao>
            <Botao variante={dialogo.perigo ? 'perigo' : 'primario'} onClick={() => fechar(true)}>{dialogo.confirmar || 'Confirmar'}</Botao>
          </div>
        </Sheet>
      )}
    </FeedbackCtx.Provider>
  )
}

/* ------------------------------------------------------------------ */
/* Peças básicas                                                       */
/* ------------------------------------------------------------------ */
export function Botao({ variante = 'primario', tamanho, icone: I, children, className = '', carregando, ...props }) {
  return (
    <button className={`btn btn-${variante} ${tamanho ? 'btn-' + tamanho : ''} ${className}`} disabled={carregando || props.disabled} {...props}>
      {carregando ? <span className="spinner pequeno" /> : I && <I size={tamanho === 'pequeno' ? 15 : 18} />}
      {children}
    </button>
  )
}

export function Carregando({ texto = 'Carregando…' }) {
  return <div className="carregando"><span className="spinner" />{texto}</div>
}

export function Esqueleto({ linhas = 3 }) {
  return <div className="esqueleto">{Array.from({ length: linhas }, (_, i) => <div key={i} className="esq-linha" />)}</div>
}

export function Logo({ para = TARGET === 'app' ? '/painel' : '/', compacto }) {
  return (
    <Link to={para} className="logo">
      <span className="logo-marca">{perfil.nomeCurto[0]}</span>
      {!compacto && <span><strong>{perfil.nomeCurto}</strong><small>{perfil.titulo}</small></span>}
    </Link>
  )
}

export function FaixaDemo() {
  if (!MODO_DEMO) return null
  return (
    <div className="faixa-demo">
      Modo demonstração — dados só neste aparelho.{' '}
      <button className="btn-link" onClick={() => { api.resetDemo(); location.hash = '#/entrar'; location.reload() }}>Reiniciar</button>
    </div>
  )
}

export function Avatar({ nome = '?', tamanho = 40, cor }) {
  const iniciais = nome.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase()
  const paleta = ['#3b6e5f', '#7a6bb0', '#c9785a', '#4a7fa8', '#9a7b3d', '#a35d7a']
  const c = cor || paleta[[...nome].reduce((s, ch) => s + ch.charCodeAt(0), 0) % paleta.length]
  return <span className="avatar" style={{ width: tamanho, height: tamanho, background: c + '1f', color: c, fontSize: tamanho * 0.38 }}>{iniciais}</span>
}

export function Selo({ status }) {
  const s = STATUS_CONSULTA[status] || { rotulo: status, cor: 'cinza' }
  return <span className={`selo selo-${s.cor}`}><i />{s.rotulo}</span>
}

export function Vazio({ icone: I = Inbox, titulo, texto, children }) {
  return (
    <div className="vazio">
      <span className="vazio-icone"><I size={26} /></span>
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

export function Segmentado({ opcoes, valor, onChange }) {
  return (
    <div className="segmentado" role="tablist">
      {opcoes.map(([v, r, n]) => (
        <button key={v} role="tab" aria-selected={valor === v} className={valor === v ? 'sel' : ''} onClick={() => onChange(v)}>
          {r}{n !== undefined && <small>{n}</small>}
        </button>
      ))}
    </div>
  )
}

export function Cabecalho({ titulo, subtitulo, children }) {
  return (
    <div className="cabecalho">
      <div><h1>{titulo}</h1>{subtitulo && <p className="texto-suave cap">{subtitulo}</p>}</div>
      {children && <div className="cabecalho-acoes">{children}</div>}
    </div>
  )
}

/** Janela: centralizada no computador, "gaveta" de baixo para cima no celular. */
export function Sheet({ aberto, onFechar, titulo, children, pequeno }) {
  const ref = useRef(null)
  useEffect(() => {
    if (!aberto) return
    const esc = (e) => e.key === 'Escape' && onFechar()
    document.addEventListener('keydown', esc)
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', esc); document.body.style.overflow = '' }
  }, [aberto, onFechar])
  if (!aberto) return null
  return (
    <div className="sheet-fundo" onMouseDown={(e) => e.target === e.currentTarget && onFechar()}>
      <div className={'sheet' + (pequeno ? ' pequeno' : '')} ref={ref} role="dialog" aria-modal="true">
        <div className="sheet-alca" />
        <div className="sheet-topo">
          <h2>{titulo}</h2>
          <button className="icone-btn" onClick={onFechar} aria-label="Fechar"><X size={20} /></button>
        </div>
        <div className="sheet-corpo">{children}</div>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Estrutura das áreas logadas                                         */
/* ------------------------------------------------------------------ */
const PAPEL = { admin: 'Administrador', psicologa: 'Psicóloga', paciente: 'Paciente' }
const TITULO = typeof document !== 'undefined' ? document.title : ''

/** Relógio que atualiza a tela de tempos em tempos (contagens regressivas, botão da chamada). */
export function useAgora(intervalo = 10000) {
  const [agora, setAgora] = useState(() => Date.now())
  useEffect(() => { const i = setInterval(() => setAgora(Date.now()), intervalo); return () => clearInterval(i) }, [intervalo])
  return agora
}

/** `previa`: conteúdo extra na faixa de pré-visualização do ADM (ex.: escolher a psicóloga). */
export function Shell({ abas, children, previa }) {
  const { usuario } = useAuth()
  const nav = useNavigate()
  const { pathname } = useLocation()
  const { confirmar } = useFeedback()
  const ehAdmin = usuario.role === 'admin'
  const area = areaAtual(pathname)
  const vendoComo = ehAdmin && area !== 'admin'
  const emConversa = /\/conversas\/[^/]+/.test(pathname)
  const naoLidas = abas.reduce((s, a) => s + (a.badge || 0), 0)
  useEffect(() => { document.title = naoLidas ? `(${naoLidas}) ${TITULO}` : TITULO; return () => { document.title = TITULO } }, [naoLidas])
  const sair = async () => {
    if (!(await confirmar({ titulo: 'Sair da conta?', confirmar: 'Sair' }))) return
    await api.signOut(); nav('/entrar')
  }
  return (
    <div className={'shell' + (abas.length ? '' : ' sem-abas') + (emConversa ? ' em-conversa' : '') + (vendoComo ? ' vendo-como' : '')}>
      <aside className="lateral">
        <Logo />
        {ehAdmin && <VerComo />}
        <nav className="lateral-nav">
          {abas.map((a) => (
            <NavLink key={a.para} to={a.para} end={a.end} className={({ isActive }) => 'lateral-item' + (isActive ? ' ativo' : '')}>
              <a.icone size={20} /><span>{a.rotulo}</span>{a.badge > 0 && <b className="badge">{a.badge}</b>}
            </NavLink>
          ))}
        </nav>
        <div className="lateral-usuario">
          <Avatar nome={usuario.nome} tamanho={36} />
          <span><strong>{usuario.nome?.split(' ')[0]}</strong><small>{PAPEL[usuario.role]}{vendoComo && ` · vendo como ${PAPEL[area]?.toLowerCase()}`}</small></span>
          <button className="icone-btn" onClick={sair} aria-label="Sair" title="Sair"><LogOut size={18} /></button>
        </div>
      </aside>

      <div className="principal">
        <FaixaDemo />
        <header className="barra-topo">
          <Logo compacto />
          {ehAdmin ? <span className="barra-topo-nome"><VerComo compacto /></span> : <span className="barra-topo-nome">{perfil.nomeCurto}</span>}
          <button className="barra-topo-usuario" onClick={sair} aria-label="Sair">
            <Avatar nome={usuario.nome} tamanho={34} />
          </button>
        </header>
        {vendoComo && (
          <div className="faixa-previa">
            <Eye size={16} />
            <span>Você está vendo a tela {area === 'psicologa' ? 'da psicóloga' : 'do paciente'}. O que for feito aqui é real.</span>
            {previa}
            <Link to="/admin">Voltar ao ADM</Link>
          </div>
        )}
        <main className="conteudo">{children}</main>
      </div>

      {abas.length > 0 && (
        <nav className="nav-inferior">
          {abas.map((a) => (
            <NavLink key={a.para} to={a.para} end={a.end} className={({ isActive }) => 'nav-item' + (isActive ? ' ativo' : '')}>
              <span className="nav-icone"><a.icone size={22} />{a.badge > 0 && <b className="badge">{a.badge}</b>}</span>
              <span>{a.rotuloCurto || a.rotulo}</span>
            </NavLink>
          ))}
        </nav>
      )}
    </div>
  )
}

export const linkWhats = (tel, msg = '') =>
  `https://wa.me/55${String(tel).replace(/\D/g, '').replace(/^55/, '')}${msg ? `?text=${encodeURIComponent(msg)}` : ''}`
