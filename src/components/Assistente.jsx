import { useEffect, useRef, useState } from 'react'
import { Send, Sparkles, X, MessageCircle } from 'lucide-react'
import { ASSISTENTE, MENSAGEM_INICIAL, SUGESTOES, responder } from '../services/assistente'

/** Transforma links em <a> clicáveis. */
function Texto({ t }) {
  return t.split(/(https?:\/\/\S+)/g).map((p, i) =>
    /^https?:\/\//.test(p) ? <a key={i} href={p} target="_blank" rel="noreferrer">{p.includes('wa.me') ? 'Abrir WhatsApp' : p}</a> : <span key={i}>{p}</span>)
}

/** Conversa com o assistente. Usado na área do paciente (tela cheia) e no site (balão flutuante). */
export function ChatAssistente({ nomePaciente, compacto }) {
  const [msgs, setMsgs] = useState([{ autor: 'assistente', texto: MENSAGEM_INICIAL(nomePaciente) }])
  const [texto, setTexto] = useState('')
  const [pensando, setPensando] = useState(false)
  const fim = useRef(null)
  useEffect(() => { fim.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }) }, [msgs, pensando])

  const enviar = async (t = texto) => {
    const limpo = t.trim()
    if (!limpo || pensando) return
    const novo = [...msgs, { autor: 'usuario', texto: limpo }]
    setMsgs(novo); setTexto(''); setPensando(true)
    try {
      const r = await responder(novo, { nomePaciente })
      setMsgs((m) => [...m, { autor: 'assistente', texto: r }])
    } catch {
      setMsgs((m) => [...m, { autor: 'assistente', texto: 'Desculpe, tive um problema para responder agora. Tente de novo em instantes.' }])
    } finally { setPensando(false) }
  }

  return (
    <div className={'chat' + (compacto ? ' compacto' : '')}>
      <div className="chat-msgs">
        {msgs.map((m, i) => (
          <div key={i} className={'msg ' + m.autor}>
            {m.autor === 'assistente' && <span className="msg-avatar"><Sparkles size={14} /></span>}
            <div className="msg-balao"><Texto t={m.texto} /></div>
          </div>
        ))}
        {pensando && <div className="msg assistente"><span className="msg-avatar"><Sparkles size={14} /></span><div className="msg-balao digitando"><i /><i /><i /></div></div>}
        {msgs.length === 1 && (
          <div className="chat-sugestoes">{SUGESTOES.map((s) => <button key={s} onClick={() => enviar(s)}>{s}</button>)}</div>
        )}
        <div ref={fim} />
      </div>
      <form className="chat-entrada" onSubmit={(e) => { e.preventDefault(); enviar() }}>
        <input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Escreva sua mensagem…" maxLength={800} />
        <button className="icone-btn redondo envio" disabled={!texto.trim() || pensando} aria-label="Enviar"><Send size={18} /></button>
      </form>
      <p className="chat-aviso">{ASSISTENTE.nome} é uma assistente virtual e não substitui a psicóloga. Em emergência ligue 188 (CVV) ou 192.</p>
    </div>
  )
}

/** Cabeçalho do assistente. */
export function TopoAssistente({ onFechar }) {
  return (
    <div className="chat-topo">
      <span className="chat-topo-avatar"><Sparkles size={18} /></span>
      <div><strong>{ASSISTENTE.nome}</strong><small><i className="online" />{ASSISTENTE.descricao}</small></div>
      {onFechar && <button className="icone-btn" onClick={onFechar} aria-label="Fechar"><X size={20} /></button>}
    </div>
  )
}

/** Balão flutuante para o site público. */
export function BalaoAssistente() {
  const [aberto, setAberto] = useState(false)
  return (
    <>
      {aberto && (
        <div className="balao-janela">
          <TopoAssistente onFechar={() => setAberto(false)} />
          <ChatAssistente compacto />
        </div>
      )}
      <button className={'balao-botao' + (aberto ? ' aberto' : '')} onClick={() => setAberto(!aberto)} aria-label="Falar com a assistente">
        {aberto ? <X size={24} /> : <MessageCircle size={24} />}
        {!aberto && <span className="balao-rotulo">Dúvidas? Fale com a {ASSISTENTE.nome}</span>}
      </button>
    </>
  )
}
