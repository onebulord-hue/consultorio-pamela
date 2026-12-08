// Chat em tempo real entre paciente e psicóloga: as mensagens chegam na hora (como no WhatsApp),
// com "digitando…", confirmação de leitura e a próxima sessão fixada no topo da conversa.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft, Send, Check, CheckCheck, Clock, Search, Plus, MessageCircle, Video, MapPin,
  Hourglass, Lock, ArrowDown, X, Users,
} from 'lucide-react'
import {
  api, idConversa, janelaChamada, ANTECEDENCIA, dataLonga, fimSessao, emQuanto, hojeIso, isoData, somarDias, horaDe,
} from '../services/api'
import { useAuth } from '../context/AuthContext'
import { Avatar, Carregando, Vazio, Sheet, Botao, useFeedback, useAgora } from './ui'
import '../conversas.css'

const primeiroNome = (n = '') => n.split(' ')[0]
export const naoLida = (c, uid) => !!c.ultimaMsg && c.ultimaMsg.autorId !== uid && (c.ultimaMsg.em || 0) > (c.lidoEm?.[uid] || 0)
const outroDe = (c, me) => c.membros?.find((x) => x !== me) || c.membros?.[0]
const nomeDe = (c, me) => c.nomes?.[outroDe(c, me)] || 'Conversa'

/* ------------------------------------------------------------------ */
/* Som curto ao chegar mensagem (só toca depois do primeiro toque na tela) */
/* ------------------------------------------------------------------ */
let audioCtx = null
if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', () => {
    try { audioCtx ||= new (window.AudioContext || window.webkitAudioContext)(); audioCtx.resume() } catch { /* sem som */ }
  }, { once: true })
}
function tocarAviso() {
  if (!audioCtx || audioCtx.state !== 'running') return
  const t = audioCtx.currentTime
  ;[[784, 0], [1175, 0.11]].forEach(([f, d]) => {
    const o = audioCtx.createOscillator(); const g = audioCtx.createGain()
    o.type = 'sine'; o.frequency.value = f
    g.gain.setValueAtTime(0.0001, t + d)
    g.gain.exponentialRampToValueAtTime(0.07, t + d + 0.02)
    g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.28)
    o.connect(g).connect(audioCtx.destination); o.start(t + d); o.stop(t + d + 0.3)
  })
}
let conversaNaTela = null // conversa aberta e visível agora (não toca som para ela)

/* ------------------------------------------------------------------ */
/* Dados                                                               */
/* ------------------------------------------------------------------ */
/** Conversas do usuário em tempo real. `avisar`: toca um som quando chega mensagem nova. */
export function useConversas({ avisar = false } = {}) {
  const { usuario } = useAuth()
  const uid = usuario?.uid
  const [lista, setLista] = useState(null)
  const [erro, setErro] = useState('')
  const vistas = useRef(null)
  useEffect(() => {
    if (!uid) return
    return api.watchConversations(uid, (l) => {
      l.sort((a, b) => (b.ultimaMsg?.em || b.atualizadoEm || 0) - (a.ultimaMsg?.em || a.atualizadoEm || 0))
      if (avisar) {
        const novas = l.filter((c) => naoLida(c, uid))
        const chaves = new Set(novas.map((c) => c.id + ':' + c.ultimaMsg.em))
        const chegou = vistas.current && novas.some((c) => !vistas.current.has(c.id + ':' + c.ultimaMsg.em) && c.id !== conversaNaTela)
        if (chegou) tocarAviso()
        vistas.current = chaves
      }
      setLista(l)
    }, (e) => { setErro(e.message); setLista((x) => x || []) })
  }, [uid, avisar])
  const naoLidas = (lista || []).filter((c) => naoLida(c, uid)).length
  return { lista, erro, naoLidas }
}

/** Abre (ou cria) a conversa entre um paciente e uma psicóloga e vai para ela. */
export function useAbrirConversa() {
  const nav = useNavigate()
  const { toast } = useFeedback()
  return useCallback(async (dados, base, opcoes) => {
    try { const id = await api.openConversation(dados); nav(`${base}/${id}`, opcoes) } catch (e) { toast(e.message, 'erro') }
  }, [nav, toast])
}

/* ------------------------------------------------------------------ */
/* Formatação                                                          */
/* ------------------------------------------------------------------ */
function rotuloDia(iso) {
  const hoje = hojeIso()
  if (iso === hoje) return 'Hoje'
  if (iso === somarDias(hoje, -1)) return 'Ontem'
  const d = new Date(iso + 'T00:00:00')
  return d.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', ...(d.getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}) })
}
function quando(ms) {
  if (!ms) return ''
  const iso = isoData(new Date(ms)); const hoje = hojeIso()
  if (iso === hoje) return horaDe(ms)
  if (iso === somarDias(hoje, -1)) return 'Ontem'
  if (iso > somarDias(hoje, -7)) return new Date(ms).toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '')
  return new Date(ms).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' })
}
const URL_RE = /(https?:\/\/[^\s]+|www\.[^\s]+)/g
const comLinks = (t) => t.split(URL_RE).map((p, i) => (i % 2
  ? <a key={i} href={p.startsWith('http') ? p : 'https://' + p} target="_blank" rel="noreferrer">{p}</a>
  : p))

/* ------------------------------------------------------------------ */
/* Página de conversas (lista + conversa aberta)                       */
/* ------------------------------------------------------------------ */
export function Conversas({ papel, base }) {
  const { usuario } = useAuth()
  const me = usuario.uid
  const { '*': resto } = useParams()
  const cid = resto ? resto.split('/')[0] : null
  const { lista, erro } = useConversas()
  const abrir = useAbrirConversa()
  const [psicologas, setPsicologas] = useState(papel === 'paciente' ? null : [])
  const [busca, setBusca] = useState('')
  const [nova, setNova] = useState(false)
  const liberado = usuario.status === 'aprovado'

  useEffect(() => {
    if (papel === 'paciente') api.listPsychologists().then(setPsicologas).catch(() => setPsicologas([]))
  }, [papel])

  // Paciente com uma psicóloga só: abre a conversa direto
  const unica = papel === 'paciente' && psicologas?.length === 1 ? psicologas[0] : null
  useEffect(() => {
    if (!unica || cid || !liberado) return
    abrir({ pacienteId: me, psicologaId: unica.uid, nomes: { [me]: usuario.nome, [unica.uid]: unica.nome } }, base, { replace: true })
  }, [unica, cid, liberado, me, usuario.nome, base, abrir])

  if (papel === 'paciente' && !liberado) {
    return <div className="pagina"><Vazio icone={Lock} titulo="Chat liberado após a aprovação" texto="Assim que a psicóloga liberar seu cadastro, você poderá conversar com ela por aqui." /></div>
  }
  if (!lista || !psicologas) return <Carregando />

  // Paciente: cada psicóloga disponível aparece, mesmo sem conversa começada
  let itens = lista
  if (papel === 'paciente') {
    const existentes = new Set(lista.map((c) => c.id))
    itens = [...lista, ...psicologas.filter((p) => !existentes.has(idConversa(me, p.uid))).map((p) => ({
      id: idConversa(me, p.uid), novo: true, pacienteId: me, psicologaId: p.uid, membros: [me, p.uid], nomes: { [me]: usuario.nome, [p.uid]: p.nome },
    }))]
  }
  const q = busca.trim().toLowerCase()
  const filtrados = itens.filter((c) => !q || nomeDe(c, me).toLowerCase().includes(q))
  const voltar = unica ? base.replace(/\/conversas$/, '') : base

  return (
    <div className={'pagina conversas' + (cid ? ' com-aberta' : '')}>
      <div className="conv-painel cartao">
        <aside className="conv-lista">
          <div className="conv-lista-topo">
            <h1>Conversas</h1>
            {papel === 'psicologa' && <Botao tamanho="pequeno" icone={Plus} onClick={() => setNova(true)}>Nova</Botao>}
          </div>
          {itens.length > 4 && (
            <label className="busca conv-busca"><Search size={17} /><input placeholder="Buscar conversa" value={busca} onChange={(e) => setBusca(e.target.value)} /></label>
          )}
          {erro && <p className="alerta alerta-erro conv-erro">{erro}</p>}
          <div className="conv-itens">
            {filtrados.map((c) => <ItemConversa key={c.id} c={c} me={me} ativo={c.id === cid} base={base} abrir={abrir} />)}
            {!itens.length && (
              papel === 'psicologa'
                ? <Vazio icone={MessageCircle} titulo="Nenhuma conversa ainda" texto="Quando um paciente escrever, a conversa aparece aqui."><Botao icone={Plus} onClick={() => setNova(true)}>Nova conversa</Botao></Vazio>
                : <Vazio icone={MessageCircle} titulo="Nenhuma psicóloga disponível" texto="O chat aparece aqui quando houver uma psicóloga atendendo." />
            )}
          </div>
        </aside>
        <section className="conv-aberta">
          {cid
            ? <Conversa key={cid} cid={cid} voltar={voltar} />
            : (
              <div className="conv-vazia">
                <span className="vazio-icone"><MessageCircle size={26} /></span>
                <strong>Escolha uma conversa</strong>
                <p>As mensagens chegam na hora, e a próxima sessão fica fixada no topo.</p>
              </div>
            )}
        </section>
      </div>
      {papel === 'psicologa' && <NovaConversa aberto={nova} onFechar={() => setNova(false)} base={base} />}
    </div>
  )
}

function ItemConversa({ c, me, ativo, base, abrir }) {
  const nome = nomeDe(c, me)
  const nl = naoLida(c, me)
  const previa = c.novo ? 'Toque para conversar' : c.ultimaMsg
    ? (c.ultimaMsg.autorId === me ? 'Você: ' : '') + c.ultimaMsg.texto
    : 'Nenhuma mensagem ainda'
  const corpo = (
    <>
      <Avatar nome={nome} tamanho={46} />
      <div className="conv-item-info">
        <div className="conv-item-linha"><strong>{nome}</strong><time>{quando(c.ultimaMsg?.em)}</time></div>
        <div className="conv-item-linha"><span className="conv-previa">{previa}</span>{nl && <b className="conv-ponto" aria-label="Mensagem nova" />}</div>
      </div>
    </>
  )
  const classe = 'conv-item' + (ativo ? ' ativo' : '') + (nl ? ' nao-lida' : '')
  if (c.novo) {
    return <button className={classe} onClick={() => abrir({ pacienteId: c.pacienteId, psicologaId: c.psicologaId, nomes: c.nomes }, base)}>{corpo}</button>
  }
  return <Link to={`${base}/${c.id}`} className={classe}>{corpo}</Link>
}

function NovaConversa({ aberto, onFechar, base }) {
  const { usuario } = useAuth()
  const abrir = useAbrirConversa()
  const [pacientes, setPacientes] = useState(null)
  const [q, setQ] = useState('')
  useEffect(() => {
    if (!aberto || pacientes) return
    api.listUsers()
      .then((l) => setPacientes(l.filter((u) => u.role === 'paciente' && u.status === 'aprovado').sort((a, b) => a.nome.localeCompare(b.nome))))
      .catch(() => setPacientes([]))
  }, [aberto, pacientes])
  const lista = (pacientes || []).filter((p) => !q || p.nome.toLowerCase().includes(q.toLowerCase()))
  return (
    <Sheet aberto={aberto} onFechar={onFechar} titulo="Nova conversa">
      <label className="busca conv-busca-sheet"><Search size={17} /><input autoFocus placeholder="Buscar paciente" value={q} onChange={(e) => setQ(e.target.value)} /></label>
      {!pacientes ? <Carregando /> : !lista.length ? <Vazio icone={Users} titulo="Nenhum paciente liberado" texto="Pacientes aparecem aqui depois de liberados." /> : (
        <div className="lista-pessoas">
          {lista.map((p) => (
            <button key={p.uid} className="pessoa pessoa-botao" onClick={() => {
              onFechar()
              abrir({ pacienteId: p.uid, psicologaId: usuario.uid, nomes: { [p.uid]: p.nome, [usuario.uid]: usuario.nome } }, base)
            }}>
              <Avatar nome={p.nome} />
              <div className="pessoa-info"><strong>{p.nome}</strong><small>{p.email}</small></div>
              <MessageCircle size={18} className="pessoa-seta" />
            </button>
          ))}
        </div>
      )}
    </Sheet>
  )
}

/* ------------------------------------------------------------------ */
/* Conversa aberta                                                     */
/* ------------------------------------------------------------------ */
/** `voltar`: rota do botão de voltar (celular). `embutida`: dentro da chamada de vídeo. */
export function Conversa({ cid, voltar, embutida, onFechar }) {
  const { usuario } = useAuth()
  const me = usuario.uid
  const { toast } = useFeedback()
  const { lista } = useConversas()
  const conversa = lista?.find((c) => c.id === cid)
  const [msgs, setMsgs] = useState(null)
  const [erro, setErro] = useState('')
  const [texto, setTexto] = useState(() => sessionStorage.getItem('rascunho_' + cid) || '')
  const [visivel, setVisivel] = useState(() => document.visibilityState === 'visible')
  const [novasAbaixo, setNovasAbaixo] = useState(0)
  const [outroDigitando, setOutroDigitando] = useState(false)
  const caixaRef = useRef(null)
  const entradaRef = useRef(null)
  const pertoRef = useRef(true)
  const primeiraRef = useRef(true)
  const idNovasRef = useRef(undefined)
  const marcadaRef = useRef(null)
  const digRef = useRef({ enviadoEm: 0, timer: null })

  useEffect(() => api.watchMessages(cid, setMsgs, (e) => setErro(e.message)), [cid])
  useEffect(() => {
    const f = () => setVisivel(document.visibilityState === 'visible')
    document.addEventListener('visibilitychange', f)
    return () => document.removeEventListener('visibilitychange', f)
  }, [])
  useEffect(() => {
    conversaNaTela = visivel ? cid : null
    return () => { if (conversaNaTela === cid) conversaNaTela = null }
  }, [cid, visivel])
  useEffect(() => { try { sessionStorage.setItem('rascunho_' + cid, texto) } catch { /* cheio */ } }, [cid, texto])

  const outroId = conversa ? outroDe(conversa, me) : null
  const nomeOutro = conversa?.nomes?.[outroId] || ''
  const lidoOutro = conversa?.lidoEm?.[outroId] || 0

  // Onde começam as mensagens não lidas (calculado uma vez, ao abrir)
  if (idNovasRef.current === undefined && msgs && conversa) {
    const lido = conversa.lidoEm?.[me] || 0
    idNovasRef.current = msgs.find((m) => m.autorId !== me && (m.em || 0) > lido)?.id || null
  }

  // Marca como lida quando chega mensagem e a tela está visível
  useEffect(() => {
    if (!msgs || !conversa || !visivel) return
    const ultima = [...msgs].reverse().find((m) => m.autorId !== me)
    if (!ultima || ultima.id === marcadaRef.current) return
    if ((ultima.em || 0) > (conversa.lidoEm?.[me] || 0)) { marcadaRef.current = ultima.id; api.markRead(cid).catch(() => {}) }
  }, [msgs, conversa, visivel, me, cid])

  // "digitando…" da outra pessoa: some sozinho se ela parar de avisar
  const valorDig = outroId ? conversa?.digitando?.[outroId] || null : null
  useEffect(() => {
    if (!valorDig) { setOutroDigitando(false); return }
    setOutroDigitando(true)
    const t = setTimeout(() => setOutroDigitando(false), 7000)
    return () => clearTimeout(t)
  }, [valorDig])

  // Rolagem: abre nas não lidas (ou no fim) e acompanha mensagens novas
  useLayoutEffect(() => {
    const el = caixaRef.current
    if (!el || !msgs) return
    if (primeiraRef.current) {
      primeiraRef.current = false
      const div = el.querySelector('.msg-novas')
      el.scrollTop = div ? div.offsetTop - 70 : el.scrollHeight
      return
    }
    const ultima = msgs[msgs.length - 1]
    if (pertoRef.current || ultima?.autorId === me) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
    else if (ultima) setNovasAbaixo((n) => n + 1)
  }, [msgs?.length, me]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const el = caixaRef.current
    if (outroDigitando && el && pertoRef.current) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  }, [outroDigitando])
  // Teclado do celular abrindo/fechando: mantém o fim à vista
  useEffect(() => {
    const el = caixaRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => { if (pertoRef.current) el.scrollTop = el.scrollHeight })
    ro.observe(el)
    return () => ro.disconnect()
  }, [msgs === null]) // eslint-disable-line react-hooks/exhaustive-deps
  const aoRolar = () => {
    const el = caixaRef.current
    const perto = el.scrollHeight - el.scrollTop - el.clientHeight < 140
    pertoRef.current = perto
    if (perto && novasAbaixo) setNovasAbaixo(0)
  }
  const descer = () => { const el = caixaRef.current; el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' }); setNovasAbaixo(0) }

  // Campo de texto: cresce com o conteúdo
  useLayoutEffect(() => {
    const t = entradaRef.current
    if (!t) return
    t.style.height = 'auto'
    t.style.height = Math.min(t.scrollHeight, 140) + 'px'
  }, [texto])

  const pararDigitando = useCallback(() => {
    const r = digRef.current
    clearTimeout(r.timer)
    if (r.enviadoEm) { r.enviadoEm = 0; api.setTyping(cid, false).catch(() => {}) }
  }, [cid])
  useEffect(() => () => pararDigitando(), [pararDigitando])
  const aoDigitar = (v) => {
    setTexto(v)
    const r = digRef.current
    if (v.trim() && Date.now() - r.enviadoEm > 4000) { r.enviadoEm = Date.now(); api.setTyping(cid, true).catch(() => {}) }
    clearTimeout(r.timer)
    r.timer = setTimeout(pararDigitando, 5000)
  }
  const enviar = () => {
    const t = texto.trim()
    if (!t) return
    const r = digRef.current; clearTimeout(r.timer); r.enviadoEm = 0 // o envio já limpa o "digitando"
    setTexto(''); pertoRef.current = true
    api.sendMessage(cid, t).catch((e) => { toast(e.message, 'erro'); setTexto((x) => x || t) })
    entradaRef.current?.focus()
  }
  const toque = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches

  const itens = useMemo(() => {
    if (!msgs) return []
    const res = []
    let diaAnt = null
    const dia = (m) => isoData(new Date(m.em || Date.now()))
    const junto = (a, b) => a && b && a.autorId === b.autorId && Math.abs((b.em || 0) - (a.em || 0)) < 5 * 60000 && dia(a) === dia(b)
    msgs.forEach((m, i) => {
      const d = dia(m)
      if (d !== diaAnt) { res.push({ tipo: 'dia', id: 'd' + d, rotulo: rotuloDia(d) }); diaAnt = d }
      if (m.id === idNovasRef.current) res.push({ tipo: 'novas', id: 'novas' })
      res.push({ tipo: 'msg', id: m.id, m, inicio: !junto(msgs[i - 1], m) || m.id === idNovasRef.current, fim: !junto(m, msgs[i + 1]) })
    })
    return res
  }, [msgs])

  if (lista && !conversa) {
    return (
      <div className="conversa">
        <div className="conv-vazia">
          <strong>Conversa não encontrada</strong>
          {voltar && <Link to={voltar} className="btn btn-fantasma">Voltar</Link>}
        </div>
      </div>
    )
  }
  if (!conversa || !msgs) return <div className="conversa"><Carregando /></div>
  const outroEhPsicologa = outroId === conversa.psicologaId

  return (
    <div className={'conversa' + (embutida ? ' embutida' : '')}>
      <header className="conv-topo">
        {onFechar
          ? <button className="icone-btn" onClick={onFechar} aria-label="Fechar chat"><X size={20} /></button>
          : voltar && <Link to={voltar} className="icone-btn conv-voltar" aria-label="Voltar"><ArrowLeft size={21} /></Link>}
        <Avatar nome={nomeOutro} tamanho={40} />
        <div className="conv-topo-info">
          <strong>{nomeOutro}</strong>
          <small className={outroDigitando ? 'digitando-txt' : ''}>{outroDigitando ? 'digitando…' : outroEhPsicologa ? 'Psicóloga' : 'Paciente'}</small>
        </div>
      </header>

      {!embutida && <AtendimentoFixado pacienteId={conversa.pacienteId} psicologaId={conversa.psicologaId} papel={me === conversa.psicologaId ? 'psicologa' : 'paciente'} />}

      <div className="conv-msgs" ref={caixaRef} onScroll={aoRolar}>
        <p className="conv-sigilo">
          <Lock size={13} />
          <span>Conversa privada entre você e {primeiroNome(nomeOutro)}.{outroEhPsicologa && ' Não é um canal de emergência: em crise, ligue 188 (CVV) ou 192 (SAMU).'}</span>
        </p>
        {erro && <p className="alerta alerta-erro">{erro}</p>}
        {!msgs.length && (
          <div className="conv-primeira">
            <Avatar nome={nomeOutro} tamanho={64} />
            <strong>{nomeOutro}</strong>
            <span>Mande a primeira mensagem.</span>
          </div>
        )}
        {itens.map((it) => {
          if (it.tipo === 'dia') return <div key={it.id} className="msg-dia cap">{it.rotulo}</div>
          if (it.tipo === 'novas') return <div key={it.id} className="msg-novas">Mensagens novas</div>
          const { m } = it
          const minha = m.autorId === me
          return (
            <div key={it.id} className={'bolha-linha ' + (minha ? 'minha' : 'dele') + (it.inicio ? ' inicio' : '') + (it.fim ? ' fim' : '')}>
              <div className="bolha">
                <span className="bolha-texto">{comLinks(m.texto)}</span>
                <span className="bolha-meta">
                  <time>{m.em ? horaDe(m.em) : ''}</time>
                  {minha && (m.pendente
                    ? <Clock size={12} className="msg-st" aria-label="Enviando" />
                    : lidoOutro >= (m.em || 0)
                      ? <CheckCheck size={15} className="msg-st lida" aria-label="Lida" />
                      : <Check size={15} className="msg-st" aria-label="Enviada" />)}
                </span>
              </div>
            </div>
          )
        })}
        {outroDigitando && <div className="conv-digitando"><div className="digitando"><i /><i /><i /></div></div>}
      </div>

      {novasAbaixo > 0 && (
        <button className="conv-descer" onClick={descer}><ArrowDown size={16} />{novasAbaixo} {novasAbaixo === 1 ? 'nova' : 'novas'}</button>
      )}

      <form className="conv-entrada" onSubmit={(e) => { e.preventDefault(); enviar() }}>
        <textarea
          ref={entradaRef} rows={1} value={texto} maxLength={2000} placeholder="Escreva uma mensagem"
          onChange={(e) => aoDigitar(e.target.value)} onBlur={pararDigitando}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !toque && !e.nativeEvent.isComposing) { e.preventDefault(); enviar() } }}
        />
        <button className="icone-btn envio" disabled={!texto.trim()} aria-label="Enviar"><Send size={19} /></button>
      </form>
      {texto.length > 1800 && <small className="conv-limite">{texto.length}/2000</small>}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Próxima sessão fixada no topo da conversa                           */
/* ------------------------------------------------------------------ */
export function AtendimentoFixado({ pacienteId, psicologaId, papel }) {
  const [consultas, setConsultas] = useState(null)
  const agora = useAgora(10000)
  const nav = useNavigate()
  useEffect(() => api.watchAppointments({ pacienteId, psicologaId }, setConsultas, () => setConsultas([])), [pacienteId, psicologaId])
  const proxima = useMemo(() => (consultas || [])
    .filter((c) => (c.status === 'confirmado' || c.status === 'solicitado') && janelaChamada(c, papel, agora).fecha > agora)
    .sort((a, b) => (a.data + a.hora).localeCompare(b.data + b.hora))[0], [consultas, papel, agora])
  if (!proxima) return null

  const j = janelaChamada(proxima, papel, agora)
  const pendente = proxima.status === 'solicitado'
  const dia = proxima.data === hojeIso() ? 'Hoje' : dataLonga(proxima.data)
  const fim = fimSessao(proxima.hora, proxima.duracaoMin)
  const rotulo = pendente ? 'Aguardando confirmação' : j.aberta ? (j.emAndamento ? 'Sessão em andamento' : 'A sala está aberta') : 'Próxima sessão'
  const detalhe = pendente
    ? (papel === 'psicologa' ? 'Confirme o horário na agenda' : 'A psicóloga vai confirmar em breve')
    : !j.online ? 'Presencial'
      : j.aberta ? (j.emAndamento ? `Termina às ${fim}` : `Começa ${emQuanto(proxima.data, proxima.hora)}`)
        : `Online · ${emQuanto(proxima.data, proxima.hora)} · o botão de entrar aparece ${ANTECEDENCIA[papel]} min antes`
  return (
    <div className={'fixado' + (j.aberta ? ' aberta' : '') + (pendente ? ' pendente' : '')}>
      <span className="fixado-icone">{pendente ? <Hourglass size={18} /> : j.online ? <Video size={18} /> : <MapPin size={18} />}</span>
      <div className="fixado-info">
        <small>{rotulo}</small>
        <strong className="cap">{dia} · {proxima.hora}–{fim}</strong>
        <span>{detalhe}</span>
      </div>
      {j.aberta && <Botao tamanho="pequeno" icone={Video} className="fixado-entrar" onClick={() => nav(`/chamada/${proxima.id}`)}>Entrar na chamada</Botao>}
    </div>
  )
}
