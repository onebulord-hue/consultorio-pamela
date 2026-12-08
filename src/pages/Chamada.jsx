// Videochamada da sessão online (WebRTC).
// O vídeo e o áudio vão direto de um aparelho para o outro; o banco de dados só serve para
// os dois se encontrarem (sinalização) e para a sala de espera do paciente.
//
// Fluxo: o paciente entra na sala de espera e avisa que está pronto (um "pedido" novo a cada
// entrada). Quando a psicóloga está na sala, ela responde a cada pedido com uma oferta; o
// aparelho do paciente aceita na hora — os dois entram juntos. Se a conexão cair, um novo
// pedido/oferta religa a chamada sozinho.
import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  Mic, MicOff, Video, VideoOff, PhoneOff, SwitchCamera, MonitorUp, MessageSquare, Signal, Clock,
  CheckCircle2, RotateCcw, Lock, Check, Send, Volume2, CalendarX, ShieldAlert,
} from 'lucide-react'
import { api, janelaChamada, ANTECEDENCIA, horaDe, fimSessao, idConversa } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { Avatar, Botao, Carregando, useAgora, useFeedback } from '../components/ui'
import { Conversa, useConversas, naoLida } from '../components/Conversas'
import { MODO_DEMO } from '../config'
import { perfil } from '../content/perfil'
import '../chamada.css'

// Servidores que ajudam os dois aparelhos a se acharem pela internet.
// TURN (opcional, .env) repassa o vídeo quando a rede bloqueia a conexão direta (alguns 4G/empresas).
const ICE = (() => {
  const s = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }, { urls: 'stun:stun.cloudflare.com:3478' }]
  const env = import.meta.env
  if (env.VITE_TURN_URLS) {
    s.push({ urls: env.VITE_TURN_URLS.split(',').map((u) => u.trim()).filter(Boolean), username: env.VITE_TURN_USER, credential: env.VITE_TURN_PASS })
  }
  return s
})()
const VIDEO = (facing) => ({ facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30, max: 30 } })
const AUDIO = { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
const novoId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36)
const primeiroNome = (n = '') => n.split(' ')[0]
const duracao = (ms) => {
  const t = Math.max(0, Math.floor(ms / 1000)); const h = Math.floor(t / 3600); const m = Math.floor((t % 3600) / 60); const s = t % 60
  const p = (n) => String(n).padStart(2, '0')
  return h ? `${h}:${p(m)}:${p(s)}` : `${p(m)}:${p(s)}`
}
const ERROS_MIDIA = {
  NotAllowedError: 'Você não permitiu o uso da câmera e do microfone. Libere o acesso no cadeado ao lado do endereço do site (ou nas permissões do app) e tente de novo.',
  SecurityError: 'O navegador bloqueou a câmera e o microfone. Libere o acesso nas configurações e tente de novo.',
  NotFoundError: 'Não encontramos câmera nem microfone neste aparelho.',
  OverconstrainedError: 'Não encontramos uma câmera compatível neste aparelho.',
  NotReadableError: 'A câmera ou o microfone está sendo usado por outro aplicativo. Feche-o e tente de novo.',
  AbortError: 'A câmera ou o microfone está sendo usado por outro aplicativo. Feche-o e tente de novo.',
  NotSupportedError: 'Este navegador não faz videochamada. Use o Chrome, Edge, Safari ou o aplicativo.',
}

/** Câmera de mentira, só no modo demonstração (para testar sem câmera). */
function streamDeTeste(nome) {
  const canvas = Object.assign(document.createElement('canvas'), { width: 640, height: 360 })
  const ctx = canvas.getContext('2d')
  let t = 0
  const desenhar = () => {
    t += 1
    const g = ctx.createLinearGradient(0, 0, 640, 360); g.addColorStop(0, '#2f6f5e'); g.addColorStop(1, '#3f8a74')
    ctx.fillStyle = g; ctx.fillRect(0, 0, 640, 360)
    ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.beginPath(); ctx.arc(320 + Math.sin(t / 12) * 170, 145, 42, 0, Math.PI * 2); ctx.fill()
    ctx.textAlign = 'center'; ctx.font = '600 26px Inter, sans-serif'; ctx.fillText(`${nome} · câmera de teste`, 320, 265)
    ctx.font = '20px Inter, sans-serif'; ctx.fillText(new Date().toLocaleTimeString('pt-BR'), 320, 302)
  }
  desenhar()
  const timer = setInterval(desenhar, 1000 / 15)
  const s = canvas.captureStream(15)
  let ac
  try {
    ac = new AudioContext(); const o = ac.createOscillator(); const ganho = ac.createGain(); ganho.gain.value = 0
    const destino = ac.createMediaStreamDestination(); o.connect(ganho).connect(destino); o.start()
    s.addTrack(destino.stream.getAudioTracks()[0])
  } catch { /* sem áudio */ }
  s.parar = () => { clearInterval(timer); ac?.close() }
  return s
}

/* ------------------------------------------------------------------ */
/* Conexão WebRTC + sala de espera                                     */
/* ------------------------------------------------------------------ */
function useConexao({ id, papel, me, meuNome }) {
  const [estado, setEstado] = useState('preparando') // preparando | erro-midia | aguardando | conectando | conectado | reconectando | encerrada
  const [erroMidia, setErroMidia] = useState(null)
  const [local, setLocal] = useState(null)
  const [remoto, setRemoto] = useState(null)
  const [midia, setMidia] = useState({ mic: true, cam: true, tela: false, temVideo: true, temAudio: true, espelhar: true })
  const [outro, setOutro] = useState(null)
  const [qualidade, setQualidade] = useState(null)
  const [desde, setDesde] = useState(null)
  const [saiu, setSaiu] = useState(false)
  const [podeTrocar, setPodeTrocar] = useState(false)
  const acoes = useRef({})
  // Botões funcionam desde a primeira tela (as ações reais são criadas dentro do efeito)
  const chamar = useRef(new Proxy({}, { get: (_, k) => (...a) => acoes.current[k]?.(...a) })).current

  useEffect(() => {
    let vivo = true; let entrou = false; let encerrou = false
    const papelOutro = papel === 'psicologa' ? 'paciente' : 'psicologa'
    let stream = null; let telaStream = null; let telaTrack = null; let facing = 'user'
    const est = { mic: true, cam: true, tela: false }
    let pc = null; let sessao = null
    let pedido = papel === 'paciente' ? novoId() : null
    let pedidoAtendido = null; let respondida = null; let respostaAplicada = null
    let fila = []; const vistos = new Set()
    let unsubCand = null; let unsubDoc = null
    let heartbeat = null; let statsTimer = null; let reconTimer = null; let wake = null; let ultimoStats = null

    const definir = (e) => { if (vivo && !encerrou) setEstado(e) }
    const trilhaVideo = () => (est.tela && telaTrack) || stream?.getVideoTracks()[0] || null
    const trilhaAudio = () => stream?.getAudioTracks()[0] || null
    const atualizarMidia = () => vivo && setMidia({
      mic: est.mic, cam: est.cam, tela: est.tela, temVideo: !!stream?.getVideoTracks().length, temAudio: !!stream?.getAudioTracks().length, espelhar: facing === 'user' && !est.tela,
    })
    const mostrarLocal = () => vivo && setLocal({ stream: est.tela && telaStream ? telaStream : stream, v: Math.random() })
    const presenca = (extra) => api.callPresence(id, papel, {
      online: true, mic: est.mic && !!trilhaAudio(), cam: est.cam && !!stream?.getVideoTracks().length, tela: est.tela, ...(pedido ? { pedido } : {}), ...extra,
    }).catch(() => {})
    const transceptor = (kind) => pc?.getTransceivers().find((t) => t.receiver.track?.kind === kind)
    const trocarEnvioVideo = async (track) => { const t = transceptor('video'); if (t) { try { await t.sender.replaceTrack(track) } catch { /* ignora */ } } }

    function fecharPc() {
      clearTimeout(reconTimer)
      unsubCand?.(); unsubCand = null
      if (pc) { pc.ontrack = null; pc.onicecandidate = null; pc.onconnectionstatechange = null; try { pc.close() } catch { /* já fechada */ } }
      pc = null; sessao = null; fila = []; ultimoStats = null
      if (vivo) { setRemoto(null); setQualidade(null) }
    }

    function novoPc(s) {
      fecharPc()
      const p = new RTCPeerConnection({ iceServers: ICE })
      pc = p; sessao = s
      const rs = new MediaStream()
      p.ontrack = (e) => {
        if (pc !== p) return
        if (!rs.getTracks().includes(e.track)) rs.addTrack(e.track)
        e.track.onunmute = () => { if (vivo && pc === p) setRemoto({ stream: rs, v: Math.random() }) }
        e.track.onmute = e.track.onunmute
        setRemoto({ stream: rs, v: Math.random() })
      }
      p.onicecandidate = (e) => { if (e.candidate && pc === p) api.callCandidate(id, { sessao: s, de: me, c: e.candidate.toJSON() }).catch(() => {}) }
      p.onconnectionstatechange = () => {
        if (pc !== p) return
        const st = p.connectionState
        if (st === 'connected') { clearTimeout(reconTimer); setSaiu(false); definir('conectado'); if (vivo) setDesde((d) => d || Date.now()) }
        else if (st === 'disconnected') {
          definir('reconectando'); clearTimeout(reconTimer)
          reconTimer = setTimeout(() => { if (pc === p && p.connectionState !== 'connected') reiniciar() }, 6000)
        } else if (st === 'failed') { definir('reconectando'); reiniciar() }
      }
      unsubCand = api.watchCandidates(id, s, (lista) => lista.forEach((c) => {
        if (c.de === me || vistos.has(c.id)) return
        vistos.add(c.id); adicionarCandidato(p, c.c)
      }))
      return p
    }
    async function adicionarCandidato(p, c) {
      if (pc !== p) return
      if (!p.remoteDescription) { fila.push(c); return }
      try { await p.addIceCandidate(c) } catch { /* candidato antigo */ }
    }
    async function esvaziarFila(p) {
      const f = fila; fila = []
      for (const c of f) { try { await p.addIceCandidate(c) } catch { /* ignora */ } }
    }

    // Psicóloga: faz a oferta em resposta ao pedido do paciente
    async function ofertar(ped) {
      const s = novoId()
      const p = novoPc(s)
      const streams = stream ? [stream] : []
      p.addTransceiver(trilhaAudio() || 'audio', { direction: 'sendrecv', streams })
      p.addTransceiver(trilhaVideo() || 'video', { direction: 'sendrecv', streams })
      try {
        const of = await p.createOffer()
        await p.setLocalDescription(of)
        if (pc !== p) return
        await api.callOffer(id, { sdp: of.sdp, type: 'offer', sessao: s, pedido: ped })
        definir('conectando')
      } catch (e) { console.warn('Não foi possível iniciar a chamada', e) }
    }
    async function aplicarResposta(p, ans) {
      try { await p.setRemoteDescription({ type: 'answer', sdp: ans.sdp }); await esvaziarFila(p) } catch (e) { console.warn(e) }
    }
    // Paciente: aceita a oferta feita para o seu pedido
    async function responder(of) {
      const p = novoPc(of.sessao)
      try {
        await p.setRemoteDescription({ type: 'offer', sdp: of.sdp })
        for (const t of p.getTransceivers()) {
          const k = t.receiver.track?.kind
          t.direction = 'sendrecv'
          await t.sender.replaceTrack(k === 'audio' ? trilhaAudio() : k === 'video' ? trilhaVideo() : null)
          if (stream && t.sender.setStreams) t.sender.setStreams(stream)
        }
        const ans = await p.createAnswer()
        await p.setLocalDescription(ans)
        await esvaziarFila(p)
        if (pc !== p) return
        await api.callAnswer(id, { sdp: ans.sdp, type: 'answer', sessao: of.sessao })
        definir('conectando')
      } catch (e) { console.warn('Não foi possível entrar na chamada', e) }
    }
    function reiniciar() {
      if (encerrou || !entrou) return
      if (papel === 'paciente') { pedido = novoId(); presenca() } else if (pedidoAtendido) ofertar(pedidoAtendido)
    }

    // A outra pessoa está na sala? (compara os relógios do servidor, não o do aparelho)
    function presente(d) {
      const o = d?.[papelOutro]; const m = d?.[papel]
      if (!o?.online) return false
      // aba em segundo plano pode atrasar o "estou aqui" (até ~1 min); acima disso, saiu
      if (o.vistoEm && m?.vistoEm && m.vistoEm - o.vistoEm > 75000) return false
      return true
    }
    function aoMudar(d) {
      if (!vivo || encerrou) return
      const o = d?.[papelOutro] || null
      const aqui = presente(d)
      setOutro(o ? { ...o, presente: aqui } : null)
      const conectado = pc && pc.connectionState === 'connected'
      if (pc && (o?.online === false || (!aqui && !conectado))) {
        if (o?.online === false) setSaiu(true)
        fecharPc(); pedidoAtendido = null
      }
      if (papel === 'psicologa') {
        if (aqui && o.pedido && o.pedido !== pedidoAtendido) { pedidoAtendido = o.pedido; ofertar(o.pedido) }
        else if (pc && d?.answer && d.answer.sessao === sessao && respostaAplicada !== sessao && pc.signalingState === 'have-local-offer') {
          respostaAplicada = sessao; aplicarResposta(pc, d.answer)
        }
      } else {
        // Uma oferta para o meu pedido atual prova que a psicóloga acabou de entrar
        const of = d?.offer
        if (o?.online !== false && of && of.pedido === pedido && of.sessao !== respondida) { respondida = of.sessao; responder(of) }
      }
      if (!pc) definir(aqui ? 'conectando' : 'aguardando')
    }

    async function medir() {
      if (!pc || pc.connectionState !== 'connected') return
      try {
        const r = await pc.getStats(); let rtt = null; let perdidos = 0; let recebidos = 0
        r.forEach((x) => {
          if (x.type === 'candidate-pair' && x.state === 'succeeded' && x.nominated && x.currentRoundTripTime != null) rtt = x.currentRoundTripTime
          if (x.type === 'inbound-rtp') { perdidos += x.packetsLost || 0; recebidos += x.packetsReceived || 0 }
        })
        const ant = ultimoStats; ultimoStats = { perdidos, recebidos }
        let perda = 0
        if (ant) { const dp = perdidos - ant.perdidos; const dr = recebidos - ant.recebidos; perda = dp + dr > 0 ? dp / (dp + dr) : 0 }
        const q = (rtt != null && rtt > 0.5) || perda > 0.08 ? 'ruim' : (rtt != null && rtt > 0.25) || perda > 0.03 ? 'media' : 'boa'
        if (vivo) setQualidade(q)
      } catch { /* sem estatística */ }
    }

    async function manterTelaLigada() { try { wake = await navigator.wakeLock?.request('screen') } catch { /* sem suporte */ } }
    function aoVisibilidade() { if (document.visibilityState === 'visible' && entrou && !encerrou) { manterTelaLigada(); presenca() } }
    function aoSairDaPagina() { api.callPresence(id, papel, { online: false }).catch(() => {}) }

    function pararMidia() {
      stream?.getTracks().forEach((t) => t.stop()); stream?.parar?.(); telaTrack?.stop()
      stream = null; telaTrack = null; telaStream = null
    }
    function limpar() {
      clearInterval(heartbeat); clearInterval(statsTimer); clearTimeout(reconTimer)
      unsubDoc?.(); unsubDoc = null
      fecharPc(); pararMidia()
      try { wake?.release() } catch { /* ignora */ }
      document.removeEventListener('visibilitychange', aoVisibilidade)
      window.removeEventListener('pagehide', aoSairDaPagina)
      if (entrou) api.callPresence(id, papel, { online: false }).catch(() => {})
      entrou = false
    }

    function entrar() {
      if (entrou) return
      entrou = true
      unsubDoc = api.watchCall(id, aoMudar, () => {})
      presenca()
      heartbeat = setInterval(() => presenca(), 15000)
      statsTimer = setInterval(medir, 4000)
      manterTelaLigada()
      document.addEventListener('visibilitychange', aoVisibilidade)
      window.addEventListener('pagehide', aoSairDaPagina)
    }

    async function iniciar(semMidia) {
      definir('preparando'); setErroMidia(null)
      if (!semMidia && !stream) {
        try {
          if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('sem suporte'), { name: 'NotSupportedError' })
          try {
            stream = await navigator.mediaDevices.getUserMedia({ video: VIDEO(facing), audio: AUDIO })
          } catch (e1) {
            if (e1.name === 'NotAllowedError' || e1.name === 'SecurityError') throw e1
            try { stream = await navigator.mediaDevices.getUserMedia({ audio: AUDIO }) } catch {
              try { stream = await navigator.mediaDevices.getUserMedia({ video: VIDEO(facing) }) } catch { throw e1 }
            }
          }
        } catch (e) {
          if (MODO_DEMO) { stream = streamDeTeste(meuNome); facing = 'environment' }
          else { if (vivo) { setErroMidia(e.name || 'Error'); setEstado('erro-midia') } return }
        }
      }
      if (!vivo) { pararMidia(); return }
      atualizarMidia(); mostrarLocal()
      navigator.mediaDevices?.enumerateDevices?.()
        .then((ds) => vivo && setPodeTrocar(ds.filter((d) => d.kind === 'videoinput').length > 1)).catch(() => {})
      entrar()
    }

    function pararTela() {
      if (!est.tela) return
      telaTrack?.stop(); telaTrack = null; telaStream = null; est.tela = false
      trocarEnvioVideo(stream?.getVideoTracks()[0] || null)
      atualizarMidia(); mostrarLocal(); presenca()
    }

    acoes.current = {
      tentarDeNovo: () => iniciar(false),
      semMidia: () => iniciar(true),
      alternarMic: () => {
        est.mic = !est.mic
        stream?.getAudioTracks().forEach((t) => { t.enabled = est.mic })
        atualizarMidia(); if (entrou) presenca()
      },
      alternarCam: () => {
        if (!stream?.getVideoTracks().length) return
        est.cam = !est.cam
        stream.getVideoTracks().forEach((t) => { t.enabled = est.cam })
        atualizarMidia(); if (entrou) presenca()
      },
      trocarCamera: async () => {
        if (!stream || est.tela) return
        const novo = facing === 'user' ? 'environment' : 'user'
        const velho = stream.getVideoTracks()[0]
        velho?.stop() // alguns celulares não abrem duas câmeras ao mesmo tempo
        const usar = async (f) => {
          const t = (await navigator.mediaDevices.getUserMedia({ video: VIDEO(f) })).getVideoTracks()[0]
          t.enabled = est.cam
          if (velho) stream.removeTrack(velho)
          stream.addTrack(t); facing = f
          await trocarEnvioVideo(t)
        }
        try { await usar(novo) } catch { try { await usar(facing) } catch { /* sem câmera */ } }
        atualizarMidia(); mostrarLocal()
      },
      alternarTela: async () => {
        if (est.tela) { pararTela(); return }
        try {
          const ds = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 15 } }, audio: false })
          telaStream = ds; telaTrack = ds.getVideoTracks()[0]
          telaTrack.contentHint = 'detail'
          telaTrack.onended = () => pararTela()
          est.tela = true
          await trocarEnvioVideo(telaTrack)
          atualizarMidia(); mostrarLocal(); presenca()
        } catch { /* cancelou */ }
      },
      sair: () => { encerrou = true; limpar(); if (vivo) setEstado('encerrada') },
    }

    iniciar(false)
    return () => { vivo = false; limpar() }
  }, [id, papel, me, meuNome])

  return { estado, erroMidia, local, remoto, midia, outro, qualidade, desde, saiu, podeTrocar, acoes: chamar }
}

/* ------------------------------------------------------------------ */
/* Peças visuais                                                       */
/* ------------------------------------------------------------------ */
function VideoEl({ fonte, muted, espelhar, className = '', onSemSom }) {
  const ref = useRef(null)
  const semSom = useRef(onSemSom)
  semSom.current = onSemSom
  useEffect(() => {
    const v = ref.current
    if (!v) return
    v.muted = !!muted
    const s = fonte?.stream || null
    if (v.srcObject !== s) v.srcObject = s
    if (s) v.play().catch(() => semSom.current?.())
  }, [fonte, muted])
  return <video ref={ref} className={className + (espelhar ? ' espelho' : '')} autoPlay playsInline muted={muted} />
}

function Ctl({ icone: I, rotulo, desligado, onClick, badge, disabled, perigo }) {
  return (
    <button className={'ch-ctl' + (desligado ? ' desligado' : '') + (perigo ? ' perigo' : '')} onClick={onClick} disabled={disabled} aria-label={rotulo} title={rotulo}>
      <span className="ch-ctl-ic"><I size={22} />{badge > 0 && <b className="badge">{badge}</b>}</span>
      <small>{rotulo}</small>
    </button>
  )
}

function TelaCentral({ icone: I, titulo, texto, children, tom }) {
  return (
    <div className="chamada ch-central">
      <div className="ch-cartao">
        {I && <span className={'ch-cartao-icone' + (tom ? ' ' + tom : '')}><I size={26} /></span>}
        <h1>{titulo}</h1>
        {texto && <p>{texto}</p>}
        {children && <div className="ch-cartao-acoes">{children}</div>}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Página                                                              */
/* ------------------------------------------------------------------ */
export default function Chamada() {
  const { id } = useParams()
  const { usuario } = useAuth()
  const nav = useNavigate()
  const agora = useAgora(1000)
  const [consulta, setConsulta] = useState(undefined)
  const [erro, setErro] = useState('')
  const [nomePsi, setNomePsi] = useState('')
  const [liberada, setLiberada] = useState(false)
  const [tentativa, setTentativa] = useState(0)

  useEffect(() => { api.getAppointment(id).then(setConsulta).catch((e) => setErro(e.message)) }, [id])
  useEffect(() => {
    if (!consulta) return
    api.listPsychologists().then((l) => setNomePsi(l.find((p) => p.uid === consulta.psicologaId)?.nome || '')).catch(() => {})
  }, [consulta])

  const papel = !consulta ? null : usuario.uid === consulta.psicologaId ? 'psicologa' : usuario.uid === consulta.pacienteId ? 'paciente' : null
  const j = consulta && papel ? janelaChamada(consulta, papel, agora) : null
  const pode = !!(j && j.online && consulta.status === 'confirmado' && agora >= j.abre && !j.passou)
  useEffect(() => { if (pode) setLiberada(true) }, [pode])
  const voltar = () => (window.history.state?.idx ? nav(-1) : nav('/painel', { replace: true }))

  if (erro) return <TelaCentral icone={ShieldAlert} tom="alerta" titulo="Não foi possível abrir a chamada" texto={erro}><Botao variante="claro" onClick={voltar}>Voltar</Botao></TelaCentral>
  if (consulta === undefined) return <div className="chamada ch-central"><Carregando texto="Abrindo a sala…" /></div>
  if (!consulta) return <TelaCentral icone={CalendarX} tom="alerta" titulo="Sessão não encontrada"><Botao variante="claro" onClick={voltar}>Voltar</Botao></TelaCentral>
  if (!papel) {
    return <TelaCentral icone={Lock} tom="alerta" titulo="Sala reservada" texto="Por sigilo, só a psicóloga e o paciente desta sessão podem entrar na chamada."><Botao variante="claro" onClick={voltar}>Voltar</Botao></TelaCentral>
  }
  const nomeOutro = papel === 'psicologa' ? consulta.pacienteNome : (nomePsi || perfil.nomeCurto)

  if (!liberada && !pode) {
    if (!j.online) return <TelaCentral icone={CalendarX} titulo="Sessão presencial" texto="Esta sessão é presencial, sem videochamada."><Botao variante="claro" onClick={voltar}>Voltar</Botao></TelaCentral>
    if (consulta.status !== 'confirmado') {
      const txt = consulta.status === 'solicitado' ? 'A sessão ainda não foi confirmada pela psicóloga.' : 'Esta sessão foi cancelada ou já aconteceu.'
      return <TelaCentral icone={CalendarX} tom="alerta" titulo="Sala indisponível" texto={txt}><Botao variante="claro" onClick={voltar}>Voltar</Botao></TelaCentral>
    }
    if (j.passou) return <TelaCentral icone={Clock} titulo="Esta sessão já terminou"><Botao variante="claro" onClick={voltar}>Voltar</Botao></TelaCentral>
    const falta = j.abre - agora
    return (
      <TelaCentral icone={Clock} titulo="A sala ainda não abriu"
        texto={`A sala abre às ${horaDe(j.abre)}, ${ANTECEDENCIA[papel]} minutos antes da sessão. Pode deixar esta tela aberta: ela entra sozinha na hora.`}>
        <div className="ch-contagem">{falta < 3600000 ? duracao(falta) : `${Math.round(falta / 3600000)} h`}</div>
        <Botao variante="claro" onClick={voltar}>Voltar</Botao>
      </TelaCentral>
    )
  }

  return (
    <Sala key={tentativa} consulta={consulta} papel={papel} nomeOutro={nomeOutro} voltar={voltar} reentrar={() => setTentativa((t) => t + 1)} />
  )
}

function Sala({ consulta, papel, nomeOutro, voltar, reentrar }) {
  const { usuario } = useAuth()
  const { toast } = useFeedback()
  const agora = useAgora(1000)
  const c = useConexao({ id: consulta.id, papel, me: usuario.uid, meuNome: primeiroNome(usuario.nome) })
  const [chat, setChat] = useState(false)
  const [avisado, setAvisado] = useState(false)
  const [precisaToque, setPrecisaToque] = useState(false)
  const [marcada, setMarcada] = useState(false)
  const { lista } = useConversas()
  const cid = idConversa(consulta.pacienteId, consulta.psicologaId)
  const conversa = lista?.find((x) => x.id === cid)
  const novasNoChat = conversa && !chat && naoLida(conversa, usuario.uid) ? 1 : 0
  const fim = fimSessao(consulta.hora, consulta.duracaoMin)
  const j = janelaChamada(consulta, papel, agora)
  const nome1 = primeiroNome(nomeOutro)
  const ehPsi = papel === 'psicologa'
  const toque = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches
  const podeTela = !toque && !!navigator.mediaDevices?.getDisplayMedia

  const nomes = { [consulta.pacienteId]: ehPsi ? consulta.pacienteNome : usuario.nome, [consulta.psicologaId]: ehPsi ? usuario.nome : nomeOutro }
  const abrirChat = async () => {
    if (chat) { setChat(false); return }
    try { await api.openConversation({ pacienteId: consulta.pacienteId, psicologaId: consulta.psicologaId, nomes }); setChat(true) } catch (e) { toast(e.message, 'erro') }
  }
  const avisarNoChat = async () => {
    try {
      await api.openConversation({ pacienteId: consulta.pacienteId, psicologaId: consulta.psicologaId, nomes })
      await api.sendMessage(cid, ehPsi ? 'Olá! Já estou na sala da nossa sessão. Pode entrar quando quiser.' : 'Olá! Já estou na sala de espera da nossa sessão.')
      setAvisado(true); toast('Aviso enviado pelo chat')
    } catch (e) { toast(e.message, 'erro') }
  }
  const marcarRealizada = async () => {
    try { await api.updateAppointmentStatus(consulta.id, 'realizado'); setMarcada(true); toast('Sessão registrada como realizada') } catch (e) { toast(e.message, 'erro') }
  }

  if (c.estado === 'encerrada') {
    const durou = c.desde ? duracao(Date.now() - c.desde) : null
    return (
      <TelaCentral icone={CheckCircle2} tom="ok" titulo="Você saiu da chamada" texto={durou ? `Tempo de chamada: ${durou}` : 'A chamada não chegou a começar.'}>
        {ehPsi && consulta.status === 'confirmado' && Date.now() >= j.inicio && !marcada && (
          <Botao variante="claro" icone={Check} onClick={marcarRealizada}>Marcar sessão como realizada</Botao>
        )}
        {(!j.passou || c.desde) && <Botao variante="contorno-claro" icone={RotateCcw} onClick={reentrar}>Entrar de novo</Botao>}
        <Botao variante="contorno-claro" onClick={voltar}>Voltar</Botao>
      </TelaCentral>
    )
  }

  const temRemoto = !!c.remoto && (c.estado === 'conectado' || c.estado === 'reconectando')
  const videoRemoto = c.remoto?.stream.getVideoTracks()[0]
  const remotoSemVideo = !videoRemoto || videoRemoto.muted || (c.outro?.cam === false && !c.outro?.tela)
  const semCamera = !c.midia.cam || !c.midia.temVideo
  const sinal = { boa: 'Conexão boa', media: 'Conexão razoável', ruim: 'Conexão fraca' }

  const espera = (() => {
    if (c.estado === 'erro-midia') {
      return (
        <>
          <span className="ch-info-icone alerta"><VideoOff size={24} /></span>
          <h1>Não conseguimos usar sua câmera e microfone</h1>
          <p>{ERROS_MIDIA[c.erroMidia] || 'Verifique a câmera e o microfone e tente de novo.'}</p>
          <div className="ch-info-acoes">
            <Botao variante="claro" icone={RotateCcw} onClick={c.acoes.tentarDeNovo}>Tentar de novo</Botao>
            <Botao variante="contorno-claro" onClick={c.acoes.semMidia}>Entrar sem câmera e microfone</Botao>
          </div>
        </>
      )
    }
    if (c.estado === 'preparando') {
      return (<><span className="spinner grande" /><h1>Preparando câmera e microfone…</h1><p>Se aparecer um pedido de permissão, toque em <strong>Permitir</strong>.</p></>)
    }
    if (c.estado === 'conectando' || c.estado === 'reconectando') {
      return (<><div className="ch-pulso"><Avatar nome={nomeOutro} tamanho={76} cor="#ffffff" /></div><h1>{c.estado === 'reconectando' ? 'Reconectando…' : `${nome1} está na sala`}</h1><p>Conectando a chamada…</p></>)
    }
    const antes = agora < j.inicio
    return (
      <>
        <div className="ch-pulso espera"><Avatar nome={nomeOutro} tamanho={76} cor="#ffffff" /></div>
        <h1>{ehPsi ? `Aguardando ${nome1}` : `Aguardando ${nome1} entrar`}</h1>
        <p>
          {c.saiu ? `${nome1} saiu da chamada. ` : ''}
          {ehPsi ? 'Assim que o paciente entrar, a chamada começa sozinha.' : 'Você está na sala de espera. Assim que ela entrar, vocês entram juntos na chamada.'}
        </p>
        <p className="ch-horario"><Clock size={15} />Sessão das {consulta.hora} às {fim}{antes ? ` · começa em ${duracao(j.inicio - agora)}` : ''}</p>
        <div className="ch-info-acoes">
          <Botao variante="contorno-claro" icone={avisado ? Check : Send} disabled={avisado} onClick={avisarNoChat}>{avisado ? 'Aviso enviado' : 'Avisar pelo chat que estou aqui'}</Botao>
        </div>
      </>
    )
  })()

  return (
    <div className={'chamada' + (temRemoto ? ' em-chamada' : ' em-espera') + (chat ? ' com-chat' : '')}>
      <header className="ch-topo">
        <div className="ch-topo-info">
          <strong><Lock size={13} />Sessão com {nome1}</strong>
          <small>{consulta.hora}–{fim}{j.emAndamento && !temRemoto ? ' · em andamento' : ''}</small>
        </div>
        {temRemoto && c.desde && <span className={'ch-tempo' + (agora > j.fim - 5 * 60000 && agora < j.fim ? ' perto-fim' : '')}>{duracao(agora - c.desde)}</span>}
        {temRemoto && c.qualidade && <span className={'ch-sinal ' + c.qualidade} title={sinal[c.qualidade]}><Signal size={15} /><span>{sinal[c.qualidade]}</span></span>}
      </header>

      <div className="ch-corpo">
        <main className="ch-palco">
          {temRemoto ? (
            <>
              <VideoEl fonte={c.remoto} className={'ch-remoto' + (c.outro?.tela ? ' tela' : '')} onSemSom={() => setPrecisaToque(true)} />
              {remotoSemVideo && (
                <div className="ch-remoto-sem-video"><Avatar nome={nomeOutro} tamanho={110} cor="#ffffff" /><span>{c.outro?.cam === false ? `${nome1} está com a câmera desligada` : nome1}</span></div>
              )}
              {c.outro?.mic === false && <span className="ch-etiqueta topo"><MicOff size={14} />{nome1} está sem som</span>}
              {c.estado === 'reconectando' && <div className="ch-faixa">Conexão instável — reconectando…</div>}
              {precisaToque && (
                <button className="ch-ativar-som" onClick={() => { document.querySelectorAll('video.ch-remoto').forEach((v) => v.play().catch(() => {})); setPrecisaToque(false) }}>
                  <Volume2 size={18} />Toque para ativar o som
                </button>
              )}
              <div className="ch-pip">
                <VideoEl fonte={c.local} muted espelhar={c.midia.espelhar} />
                {semCamera && !c.midia.tela && <div className="ch-pip-off"><VideoOff size={20} /></div>}
                {!c.midia.mic && <span className="ch-pip-mudo"><MicOff size={13} /></span>}
              </div>
            </>
          ) : (
            <div className="ch-espera">
              <div className="ch-preview">
                <VideoEl fonte={c.local} muted espelhar={c.midia.espelhar} />
                {semCamera && !c.midia.tela && <div className="ch-remoto-sem-video"><Avatar nome={usuario.nome} tamanho={84} cor="#ffffff" /><span>{c.midia.temVideo ? 'Câmera desligada' : 'Sem câmera'}</span></div>}
                <span className="ch-etiqueta">Você{!c.midia.mic && <MicOff size={13} />}</span>
              </div>
              <div className="ch-espera-info">{espera}</div>
            </div>
          )}
        </main>
        {chat && (
          <aside className="ch-chat">
            <Conversa cid={cid} embutida onFechar={() => setChat(false)} />
          </aside>
        )}
      </div>

      <footer className="ch-controles">
        <Ctl icone={c.midia.mic ? Mic : MicOff} rotulo={c.midia.mic ? 'Microfone' : 'Sem som'} desligado={!c.midia.mic} disabled={!c.midia.temAudio} onClick={c.acoes.alternarMic} />
        <Ctl icone={c.midia.cam && c.midia.temVideo ? Video : VideoOff} rotulo={c.midia.cam && c.midia.temVideo ? 'Câmera' : 'Sem vídeo'} desligado={semCamera} disabled={!c.midia.temVideo} onClick={c.acoes.alternarCam} />
        {c.podeTrocar && !c.midia.tela && <Ctl icone={SwitchCamera} rotulo="Virar" onClick={c.acoes.trocarCamera} />}
        {podeTela && temRemoto && <Ctl icone={MonitorUp} rotulo={c.midia.tela ? 'Parar tela' : 'Mostrar tela'} desligado={c.midia.tela} onClick={c.acoes.alternarTela} />}
        <Ctl icone={MessageSquare} rotulo="Chat" badge={novasNoChat} desligado={chat} onClick={abrirChat} />
        <Ctl icone={PhoneOff} rotulo="Sair" perigo onClick={c.acoes.sair} />
      </footer>
    </div>
  )
}
