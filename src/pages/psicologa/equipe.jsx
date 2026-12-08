// Telas da equipe (psicóloga e ADM reaproveitam os mesmos componentes).
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ChevronLeft, ChevronRight, Phone, MessageCircle, Check, X, Clock, Video, MapPin, UserPlus,
  CalendarDays, CalendarCheck, Hourglass, Users, Search, Copy, Ban, Plus, Save, CalendarX, MessagesSquare,
} from 'lucide-react'
import {
  api, dataLonga, hojeIso, DIAS, MESES, deIso, somarDias, diasDaSemana, gradeMes, emQuanto,
  fimSessao, periodo, isoData, janelaChamada,
} from '../../services/api'
import {
  Selo, Vazio, Alerta, Carregando, Campo, linkWhats, Avatar, Botao, Sheet, Cabecalho, Segmentado,
  useFeedback, useAgora,
} from '../../components/ui'
import { useAuth } from '../../context/AuthContext'
import { useAbrirConversa } from '../../components/Conversas'
import { VERIFICAR_TELEFONE, ROTAS } from '../../config'
import { formatarCpf, formatarTelefone, idadeEmAnos } from '../../services/validacao'

const ordenar = (a, b) => (a.data + a.hora).localeCompare(b.data + b.hora)
const ativa = (c) => c.status === 'solicitado' || c.status === 'confirmado'
const saudacao = () => { const h = new Date().getHours(); return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite' }
const primeiroNome = (n = '') => n.split(' ')[0]

/* ------------------------------ dados ------------------------------ */
/** Consultas em tempo real: pedidos novos e cancelamentos aparecem na hora. */
export function useConsultas(psicologaId) {
  const [lista, setLista] = useState(null)
  const [erro, setErro] = useState('')
  useEffect(() => api.watchAppointments(psicologaId ? { psicologaId } : {},
    (l) => { setErro(''); setLista(l.sort(ordenar)) }, (e) => { setErro(e.message); setLista((x) => x || []) }), [psicologaId])
  const recarregar = useCallback(() => {}, [])
  return { lista, erro, recarregar }
}

/** Abre a conversa da psicóloga logada com um paciente. */
function useConversarCom() {
  const { usuario } = useAuth()
  const abrir = useAbrirConversa()
  return (pacienteId, pacienteNome) => abrir({ pacienteId, psicologaId: usuario.uid, nomes: { [pacienteId]: pacienteNome, [usuario.uid]: usuario.nome } }, ROTAS.psicologa + '/conversas')
}

export function useUsuarios() {
  const [lista, setLista] = useState(null)
  const [erro, setErro] = useState('')
  const recarregar = useCallback(() => api.listUsers().then(setLista).catch((e) => setErro(e.message)), [])
  useEffect(() => { recarregar() }, [recarregar])
  return { lista, erro, recarregar }
}

function useDisponibilidade(psicologaId) {
  const [disp, setDisp] = useState(null)
  useEffect(() => { if (psicologaId) api.getAvailability(psicologaId).then(setDisp) }, [psicologaId])
  return disp
}

/** Ações sobre uma consulta, com confirmação e aviso. */
function useAcoesConsulta(recarregar) {
  const { toast, confirmar } = useFeedback()
  return async (c, status) => {
    const textos = {
      confirmado: null,
      cancelado: { titulo: c.status === 'solicitado' ? 'Recusar solicitação?' : 'Cancelar consulta?', texto: `${c.pacienteNome} · ${dataLonga(c.data)} às ${c.hora}. O horário volta a ficar livre.`, confirmar: c.status === 'solicitado' ? 'Recusar' : 'Cancelar consulta', perigo: true },
      faltou: { titulo: 'Marcar falta?', texto: `${c.pacienteNome} não compareceu à sessão das ${c.hora}.`, confirmar: 'Marcar falta', perigo: true },
      realizado: null,
    }
    if (textos[status] && !(await confirmar(textos[status]))) return false
    try {
      await api.updateAppointmentStatus(c.id, status)
      toast({ confirmado: 'Consulta confirmada', cancelado: 'Consulta cancelada', faltou: 'Falta registrada', realizado: 'Sessão registrada como realizada' }[status])
      recarregar(); return true
    } catch (e) { toast(e.message, 'erro'); return false }
  }
}

/* ------------------------- detalhe da consulta ------------------------- */
function DetalheConsulta({ c, onFechar, agir }) {
  const { usuario } = useAuth()
  const nav = useNavigate()
  const agora = useAgora(15000)
  const conversar = useConversarCom()
  if (!c) return null
  const passou = new Date(`${c.data}T${c.hora}:00`) < new Date()
  const fazer = async (s) => { if (await agir(c, s)) onFechar() }
  const minha = usuario.uid === c.psicologaId // o ADM vê a agenda, mas não entra na chamada nem no chat
  const janela = janelaChamada(c, 'psicologa', agora)
  return (
    <Sheet aberto onFechar={onFechar} titulo="Consulta">
      <div className="det-paciente">
        <Avatar nome={c.pacienteNome} tamanho={52} />
        <div><strong>{c.pacienteNome}</strong>{c.pacienteTelefone && <span>{formatarTelefone(c.pacienteTelefone)}</span>}</div>
        <Selo status={c.status} />
      </div>
      <div className="det-grade">
        <div><CalendarDays size={18} /><span className="cap">{dataLonga(c.data)}</span></div>
        <div><Clock size={18} /><span>{c.hora} – {fimSessao(c.hora, c.duracaoMin)} <small>({emQuanto(c.data, c.hora)})</small></span></div>
        <div>{c.modalidade === 'presencial' ? <MapPin size={18} /> : <Video size={18} />}<span>{c.modalidade === 'presencial' ? 'Presencial' : 'Online'}</span></div>
      </div>
      {c.observacao && <div className="det-obs"><small>Mensagem do paciente</small><p>“{c.observacao}”</p></div>}
      {minha && janela.aberta && (
        <Botao className="btn-bloco det-chamada" icone={Video} onClick={() => nav(`/chamada/${c.id}`)}>Entrar na chamada</Botao>
      )}
      {minha && (
        <div className="det-contato um">
          <Botao variante="fantasma" icone={MessagesSquare} onClick={() => { onFechar(); conversar(c.pacienteId, c.pacienteNome) }}>Conversar pelo chat</Botao>
        </div>
      )}
      <div className="det-contato">
        {c.pacienteTelefone && <a className="btn btn-fantasma" href={linkWhats(c.pacienteTelefone, `Olá, ${primeiroNome(c.pacienteNome)}! Sobre sua consulta de ${dataLonga(c.data)} às ${c.hora}:`)} target="_blank" rel="noreferrer"><MessageCircle size={18} />WhatsApp</a>}
        {c.pacienteTelefone && <a className="btn btn-fantasma" href={`tel:+55${c.pacienteTelefone}`}><Phone size={18} />Ligar</a>}
      </div>
      <div className="sheet-acoes">
        {c.status === 'solicitado' && <><Botao variante="perigo-suave" icone={X} onClick={() => fazer('cancelado')}>Recusar</Botao><Botao icone={Check} onClick={() => fazer('confirmado')}>Confirmar</Botao></>}
        {c.status === 'confirmado' && !passou && <Botao variante="perigo-suave" icone={X} onClick={() => fazer('cancelado')}>Cancelar consulta</Botao>}
        {c.status === 'confirmado' && passou && <><Botao variante="perigo-suave" onClick={() => fazer('faltou')}>Faltou</Botao><Botao icone={Check} onClick={() => fazer('realizado')}>Realizada</Botao></>}
      </div>
    </Sheet>
  )
}

/** Cartão compacto de consulta (listas). */
function CartaoConsulta({ c, onAbrir, agir, mostrarData }) {
  return (
    <div className={`cc st-${c.status}`} onClick={() => onAbrir(c)} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && onAbrir(c)}>
      <div className="cc-hora"><strong>{c.hora}</strong><small>{fimSessao(c.hora, c.duracaoMin)}</small></div>
      <div className="cc-barra" />
      <div className="cc-info">
        <strong>{c.pacienteNome}</strong>
        <small>{mostrarData && <span className="cap">{dataLonga(c.data)} · </span>}{c.modalidade === 'presencial' ? 'Presencial' : 'Online'}</small>
      </div>
      {c.status === 'solicitado' && agir ? (
        <div className="cc-acoes" onClick={(e) => e.stopPropagation()}>
          <button className="icone-btn redondo perigo" aria-label="Recusar" onClick={() => agir(c, 'cancelado')}><X size={18} /></button>
          <button className="icone-btn redondo ok" aria-label="Confirmar" onClick={() => agir(c, 'confirmado')}><Check size={18} /></button>
        </div>
      ) : <Selo status={c.status} />}
    </div>
  )
}

/* ------------------------------- HOJE ------------------------------- */
export function Hoje({ psicologaId, nome, base = ROTAS.psicologa }) {
  const { usuario } = useAuth()
  const nav = useNavigate()
  const agora = useAgora(15000)
  const { lista, erro, recarregar } = useConsultas(psicologaId)
  const { lista: usuarios } = useUsuarios()
  const [aberta, setAberta] = useState(null)
  const agir = useAcoesConsulta(recarregar)
  if (!lista) return <Carregando />

  const hoje = hojeIso()
  const deHoje = lista.filter((c) => c.data === hoje && c.status !== 'cancelado')
  const proxima = lista.find((c) => c.status === 'confirmado' && new Date(`${c.data}T${c.hora}:00`).getTime() > Date.now() - 50 * 60000)
  const solicitacoes = lista.filter((c) => c.status === 'solicitado' && c.data >= hoje)
  const semana = lista.filter((c) => c.data >= hoje && c.data < somarDias(hoje, 7) && ativa(c))
  const novos = (usuarios || []).filter((u) => u.role === 'paciente' && u.status === 'pendente')

  return (
    <div className="pagina">
      <Cabecalho titulo={`${saudacao()}${nome ? `, ${primeiroNome(nome)}` : ''}!`} subtitulo={dataLonga(hoje)}>
        <Link to={`${base}/agenda`} className="btn btn-fantasma"><CalendarDays size={18} />Ver agenda</Link>
      </Cabecalho>
      <Alerta tipo="erro">{erro}</Alerta>

      <div className="metricas">
        <Metrica icone={CalendarCheck} valor={deHoje.length} rotulo="sessões hoje" />
        <Metrica icone={Hourglass} valor={solicitacoes.length} rotulo="aguardando você" destaque={solicitacoes.length > 0} />
        <Metrica icone={CalendarDays} valor={semana.length} rotulo="próximos 7 dias" />
        <Metrica icone={UserPlus} valor={novos.length} rotulo="novos cadastros" destaque={novos.length > 0} para={`${base}/pacientes`} />
      </div>

      <div className="hoje-grade">
        <div>
          {proxima && (
            <div className="proxima" onClick={() => setAberta(proxima)} role="button" tabIndex={0}>
              <span className="proxima-rotulo">Próxima sessão · {emQuanto(proxima.data, proxima.hora)}</span>
              <div className="proxima-corpo">
                <Avatar nome={proxima.pacienteNome} tamanho={48} cor="#ffffff" />
                <div><strong>{proxima.pacienteNome}</strong><span className="cap">{proxima.data === hoje ? 'Hoje' : dataLonga(proxima.data)} · {proxima.hora} – {fimSessao(proxima.hora, proxima.duracaoMin)}</span></div>
                <span className="proxima-modal">{proxima.modalidade === 'presencial' ? <MapPin size={16} /> : <Video size={16} />}{proxima.modalidade === 'presencial' ? 'Presencial' : 'Online'}</span>
              </div>
              {usuario.uid === proxima.psicologaId && janelaChamada(proxima, 'psicologa', agora).aberta && (
                <Botao variante="claro" icone={Video} className="proxima-entrar" onClick={(e) => { e.stopPropagation(); nav(`/chamada/${proxima.id}`) }}>Entrar na chamada</Botao>
              )}
            </div>
          )}
          <h2 className="titulo-secao">Agenda de hoje</h2>
          {deHoje.length ? (
            <div className="linha-tempo">
              {deHoje.map((c) => <CartaoConsulta key={c.id} c={c} onAbrir={setAberta} agir={agir} />)}
            </div>
          ) : <Vazio icone={CalendarCheck} titulo="Dia livre" texto="Nenhuma sessão marcada para hoje." />}
        </div>
        <div>
          <h2 className="titulo-secao">Solicitações {solicitacoes.length > 0 && <span className="contador">{solicitacoes.length}</span>}</h2>
          {solicitacoes.length ? (
            <div className="lista-cc">{solicitacoes.map((c) => <CartaoConsulta key={c.id} c={c} onAbrir={setAberta} agir={agir} mostrarData />)}</div>
          ) : <Vazio icone={Check} titulo="Tudo em dia" texto="Novos pedidos de horário aparecem aqui." />}
          {novos.length > 0 && (
            <Link to={`${base}/pacientes`} className="aviso-novos">
              <UserPlus size={20} /><span><strong>{novos.length} {novos.length === 1 ? 'paciente novo' : 'pacientes novos'}</strong> aguardando liberação</span><ChevronRight size={18} />
            </Link>
          )}
        </div>
      </div>
      <DetalheConsulta c={aberta} onFechar={() => setAberta(null)} agir={agir} />
    </div>
  )
}

function Metrica({ icone: I, valor, rotulo, destaque, para }) {
  const corpo = <><span className="metrica-icone"><I size={20} /></span><div><strong>{valor}</strong><span>{rotulo}</span></div></>
  return para ? <Link to={para} className={'metrica' + (destaque ? ' destaque' : '')}>{corpo}</Link> : <div className={'metrica' + (destaque ? ' destaque' : '')}>{corpo}</div>
}

/* ------------------------------ AGENDA ------------------------------ */
export function Agenda({ psicologaId }) {
  const { lista, erro, recarregar } = useConsultas(psicologaId)
  const disp = useDisponibilidade(psicologaId)
  const [ref, setRef] = useState(hojeIso())
  const [visao, setVisao] = useState(() => (window.innerWidth < 900 ? 'dia' : 'semana'))
  const [aberta, setAberta] = useState(null)
  const agir = useAcoesConsulta(recarregar)

  const porDia = useMemo(() => {
    const m = {}
    ;(lista || []).filter((c) => c.status !== 'cancelado').forEach((c) => { (m[c.data] ||= []).push(c) })
    return m
  }, [lista])

  if (!lista || !disp) return <Carregando />

  const passo = { dia: 1, semana: 7, mes: 0 }[visao]
  const mover = (dir) => {
    if (visao === 'mes') { const d = deIso(ref); d.setMonth(d.getMonth() + dir, 1); setRef(isoData(d)) }
    else setRef(somarDias(ref, dir * passo))
  }
  const d = deIso(ref)
  const semanaDias = diasDaSemana(ref)
  const titulo = visao === 'mes' ? `${MESES[d.getMonth()]} ${d.getFullYear()}`
    : visao === 'semana' ? rotuloSemana(semanaDias)
    : `${MESES[d.getMonth()]} ${d.getFullYear()}`

  return (
    <div className="pagina larga">
      <div className="agenda-barra">
        <div className="agenda-nav">
          <button className="icone-btn borda" onClick={() => mover(-1)} aria-label="Anterior"><ChevronLeft size={20} /></button>
          <button className="btn btn-fantasma btn-pequeno" onClick={() => setRef(hojeIso())}>Hoje</button>
          <button className="icone-btn borda" onClick={() => mover(1)} aria-label="Próximo"><ChevronRight size={20} /></button>
          <h1 className="agenda-titulo cap">{titulo}</h1>
        </div>
        <Segmentado valor={visao} onChange={setVisao} opcoes={[['dia', 'Dia'], ['semana', 'Semana'], ['mes', 'Mês']]} />
      </div>
      <Alerta tipo="erro">{erro}</Alerta>

      {visao === 'dia' && <VisaoDia data={ref} setData={setRef} porDia={porDia} disp={disp} abrir={setAberta} agir={agir} />}
      {visao === 'semana' && <VisaoSemana dias={semanaDias} porDia={porDia} disp={disp} abrir={setAberta} irPara={(x) => { setRef(x); setVisao('dia') }} />}
      {visao === 'mes' && <VisaoMes ref_={ref} porDia={porDia} disp={disp} irPara={(x) => { setRef(x); setVisao('dia') }} />}

      <div className="legenda">
        <span><i className="lg-confirmado" />Confirmada</span><span><i className="lg-solicitado" />Aguardando</span>
        <span><i className="lg-realizado" />Realizada</span><span><i className="lg-livre" />Horário livre</span>
      </div>
      <DetalheConsulta c={aberta} onFechar={() => setAberta(null)} agir={agir} />
    </div>
  )
}

function rotuloSemana(dias) {
  const a = deIso(dias[0]), b = deIso(dias[6])
  return a.getMonth() === b.getMonth()
    ? `${a.getDate()} – ${b.getDate()} de ${MESES[a.getMonth()]}`
    : `${a.getDate()} ${MESES[a.getMonth()].slice(0, 3)} – ${b.getDate()} ${MESES[b.getMonth()].slice(0, 3)}`
}

const horasDoDia = (disp, iso) => (disp.bloqueios || []).includes(iso) ? [] : (disp.semana?.[deIso(iso).getDay()] || [])

function FaixaSemana({ data, setData, porDia, disp }) {
  const hoje = hojeIso()
  return (
    <div className="faixa-semana">
      {diasDaSemana(data).map((iso) => {
        const dd = deIso(iso); const n = (porDia[iso] || []).length
        const temPendente = (porDia[iso] || []).some((c) => c.status === 'solicitado')
        return (
          <button key={iso} className={'fs-dia' + (iso === data ? ' sel' : '') + (iso === hoje ? ' hoje' : '') + (!horasDoDia(disp, iso).length ? ' folga' : '')} onClick={() => setData(iso)}>
            <small>{DIAS[dd.getDay()].slice(0, 3)}</small>
            <strong>{dd.getDate()}</strong>
            <span className="fs-pontos">{n > 0 && <i className={temPendente ? 'pend' : ''} />}{n > 1 && <i />}{n > 2 && <i />}</span>
          </button>
        )
      })}
    </div>
  )
}

function VisaoDia({ data, setData, porDia, disp, abrir, agir }) {
  const consultas = porDia[data] || []
  const livres = horasDoDia(disp, data)
  const passou = (h) => new Date(`${data}T${h}:00`) < new Date()
  const horas = [...new Set([...livres, ...consultas.map((c) => c.hora)])].sort()
  const bloqueado = (disp.bloqueios || []).includes(data)
  const porPeriodo = horas.reduce((m, h) => { (m[periodo(h)] ||= []).push(h); return m }, {})

  return (
    <div className="visao-dia">
      <FaixaSemana data={data} setData={setData} porDia={porDia} disp={disp} />
      <h2 className="dia-titulo cap">{dataLonga(data)} <small>{consultas.length} {consultas.length === 1 ? 'sessão' : 'sessões'}</small></h2>
      {bloqueado && <Alerta tipo="info">Dia bloqueado (folga). Os pacientes não podem marcar.</Alerta>}
      {!horas.length ? <Vazio icone={CalendarX} titulo="Sem atendimento neste dia" texto="Ajuste em Horários se quiser abrir a agenda." /> : (
        Object.entries(porPeriodo).map(([p, hs]) => (
          <section key={p} className="periodo">
            <h3>{p}</h3>
            {hs.map((h) => {
              const cs = consultas.filter((c) => c.hora === h)
              return cs.length ? cs.map((c) => <CartaoConsulta key={c.id} c={c} onAbrir={abrir} agir={agir} />)
                : <div key={h} className={'slot-livre' + (passou(h) ? ' passado' : '')}><span>{h}</span>{passou(h) ? 'Sem sessão' : 'Horário livre'}</div>
            })}
          </section>
        ))
      )}
    </div>
  )
}

function VisaoSemana({ dias, porDia, disp, abrir, irPara }) {
  const hoje = hojeIso()
  const todas = new Set()
  dias.forEach((iso) => { horasDoDia(disp, iso).forEach((h) => todas.add(h.slice(0, 2))); (porDia[iso] || []).forEach((c) => todas.add(c.hora.slice(0, 2))) })
  const nums = [...todas].map(Number)
  const ini = nums.length ? Math.min(...nums) : 8
  const fim = nums.length ? Math.max(...nums) : 18
  const linhas = Array.from({ length: fim - ini + 1 }, (_, i) => String(ini + i).padStart(2, '0'))

  return (
    <div className="semana-scroll">
      <div className="semana" style={{ gridTemplateColumns: `56px repeat(7, minmax(110px, 1fr))` }}>
        <div className="sm-canto" />
        {dias.map((iso) => {
          const dd = deIso(iso)
          return (
            <button key={iso} className={'sm-cab' + (iso === hoje ? ' hoje' : '')} onClick={() => irPara(iso)}>
              <small>{DIAS[dd.getDay()].slice(0, 3)}</small><strong>{dd.getDate()}</strong>
            </button>
          )
        })}
        {linhas.map((hh) => (
          <div key={hh} className="sm-linha">
            <div className="sm-hora">{hh}:00</div>
            {dias.map((iso) => {
              const cs = (porDia[iso] || []).filter((c) => c.hora.slice(0, 2) === hh)
              const livre = horasDoDia(disp, iso).some((h) => h.slice(0, 2) === hh)
              const passado = new Date(`${iso}T${hh}:59:00`) < new Date()
              return (
                <div key={iso} className={'sm-cel' + (iso === hoje ? ' hoje' : '') + (livre && !cs.length && !passado ? ' livre' : '')}>
                  {cs.map((c) => (
                    <button key={c.id} className={`sm-bloco st-${c.status}`} onClick={() => abrir(c)}>
                      <strong>{primeiroNome(c.pacienteNome)}</strong>
                      <small>{c.hora}{c.modalidade === 'presencial' ? ' · Pres.' : ' · Online'}</small>
                    </button>
                  ))}
                </div>
              )
            })}
          </div>
        ))}
      </div>
    </div>
  )
}

function VisaoMes({ ref_, porDia, disp, irPara }) {
  const d = deIso(ref_)
  const hoje = hojeIso()
  return (
    <div className="mes">
      {['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map((n) => <div key={n} className="mes-cab">{n}</div>)}
      {gradeMes(d.getFullYear(), d.getMonth()).map((iso) => {
        const dd = deIso(iso); const cs = porDia[iso] || []
        const conf = cs.filter((c) => c.status === 'confirmado' || c.status === 'realizado').length
        const pend = cs.filter((c) => c.status === 'solicitado').length
        const fora = dd.getMonth() !== d.getMonth()
        return (
          <button key={iso} className={'mes-dia' + (fora ? ' fora' : '') + (iso === hoje ? ' hoje' : '') + (!horasDoDia(disp, iso).length ? ' folga' : '')} onClick={() => irPara(iso)}>
            <span className="mes-num">{dd.getDate()}</span>
            {conf > 0 && <span className="mes-pill conf">{conf}<em> {conf === 1 ? 'sessão' : 'sessões'}</em></span>}
            {pend > 0 && <span className="mes-pill pend">{pend}<em> aguard.</em></span>}
          </button>
        )
      })}
    </div>
  )
}

/* ----------------------------- PACIENTES ----------------------------- */
const PAPEL = { admin: 'ADM', psicologa: 'Psicóloga', paciente: 'Paciente' }
const ST_USUARIO = { aprovado: ['Liberado', 'verde'], pendente: ['Aguardando', 'amarelo'], bloqueado: ['Bloqueado', 'vermelho'] }

export function Pacientes({ podeMudarPapel = false, podeConversar = false }) {
  const conversar = useConversarCom()
  const { lista, erro, recarregar } = useUsuarios()
  const { lista: consultas } = useConsultas()
  const { toast, confirmar } = useFeedback()
  const [busca, setBusca] = useState('')
  const [filtro, setFiltro] = useState('todos')
  const [aberto, setAberto] = useState(null)
  if (!lista) return <Carregando />

  const base = lista.filter((u) => podeMudarPapel || u.role === 'paciente')
  const conta = (k) => base.filter((u) => k === 'todos' || u.status === k).length
  const q = busca.trim().toLowerCase(); const qd = q.replace(/\D/g, '')
  const visiveis = base
    .filter((u) => filtro === 'todos' || u.status === filtro)
    .filter((u) => !q || u.nome?.toLowerCase().includes(q) || u.email?.includes(q) || (qd && u.cpf?.includes(qd)))
    .sort((a, b) => (a.status === 'pendente' ? -1 : 0) - (b.status === 'pendente' ? -1 : 0) || a.nome.localeCompare(b.nome))
  const sel = lista.find((u) => u.uid === aberto)

  const acesso = async (u, patch, msg) => {
    if (patch.status === 'bloqueado' && !(await confirmar({ titulo: `Bloquear ${primeiroNome(u.nome)}?`, texto: 'A pessoa não conseguirá mais entrar nem marcar consultas.', confirmar: 'Bloquear', perigo: true }))) return
    if (patch.role && !(await confirmar({ titulo: 'Mudar permissão?', texto: `${u.nome} passará a ser ${PAPEL[patch.role]}.`, confirmar: 'Mudar' }))) return
    try { await api.setUserAccess(u.uid, patch); toast(msg); recarregar() } catch (e) { toast(e.message, 'erro') }
  }

  return (
    <div className="pagina">
      <Cabecalho titulo={podeMudarPapel ? 'Usuários e permissões' : 'Pacientes'} subtitulo={`${base.length} cadastros`} />
      <div className="filtros">
        <label className="busca"><Search size={18} /><input placeholder="Buscar por nome, e-mail ou CPF" value={busca} onChange={(e) => setBusca(e.target.value)} /></label>
        <Segmentado valor={filtro} onChange={setFiltro} opcoes={[['todos', 'Todos', conta('todos')], ['pendente', 'Aguardando', conta('pendente')], ['aprovado', 'Liberados', conta('aprovado')], ['bloqueado', 'Bloqueados', conta('bloqueado')]]} />
      </div>
      <Alerta tipo="erro">{erro}</Alerta>
      {visiveis.length === 0 ? <Vazio icone={Users} titulo="Ninguém nesta lista" /> : (
        <div className="lista-pessoas">
          {visiveis.map((u) => {
            const [rot, cor] = ST_USUARIO[u.status] || ['', 'cinza']
            return (
              <div key={u.uid} className="pessoa" onClick={() => setAberto(u.uid)} role="button" tabIndex={0}>
                <Avatar nome={u.nome} />
                <div className="pessoa-info"><strong>{u.nome}</strong><small>{u.telefone ? formatarTelefone(u.telefone) : u.email}</small></div>
                <div className="pessoa-tags">
                  {podeMudarPapel && u.role !== 'paciente' && <span className="selo selo-roxo"><i />{PAPEL[u.role]}</span>}
                  <span className={`selo selo-${cor}`}><i />{rot}</span>
                </div>
                {u.status === 'pendente' && (
                  <Botao tamanho="pequeno" icone={Check} onClick={(e) => { e.stopPropagation(); acesso(u, { status: 'aprovado' }, `${primeiroNome(u.nome)} liberado(a)`) }}>Liberar</Botao>
                )}
                <ChevronRight size={18} className="pessoa-seta" />
              </div>
            )
          })}
        </div>
      )}

      <Sheet aberto={!!sel} onFechar={() => setAberto(null)} titulo="Ficha do cadastro">
        {sel && (() => {
          const hist = (consultas || []).filter((c) => c.pacienteId === sel.uid).sort(ordenar).reverse()
          return (
            <>
              <div className="det-paciente">
                <Avatar nome={sel.nome} tamanho={56} />
                <div><strong>{sel.nome}</strong><span>{PAPEL[sel.role]} · desde {sel.criadoEm ? new Date(sel.criadoEm.seconds ? sel.criadoEm.seconds * 1000 : sel.criadoEm).toLocaleDateString('pt-BR') : '—'}</span></div>
              </div>
              <dl className="ficha">
                <div><dt>Celular</dt><dd>{formatarTelefone(sel.telefone)} {VERIFICAR_TELEFONE && (sel.telefoneVerificado ? <em className="ok">✓ confirmado</em> : <em className="nok">não confirmado</em>)}</dd></div>
                <div><dt>E-mail</dt><dd>{sel.email} {sel.emailVerificado ? <em className="ok">✓</em> : <em className="nok">não confirmado</em>}</dd></div>
                <div><dt>CPF</dt><dd>{sel.cpf ? formatarCpf(sel.cpf) : '—'}</dd></div>
                <div><dt>Nascimento</dt><dd>{sel.nascimento ? `${deIso(sel.nascimento).toLocaleDateString('pt-BR')} · ${idadeEmAnos(sel.nascimento)} anos` : '—'}</dd></div>
                {sel.endereco && <div className="largo"><dt>Endereço</dt><dd>{sel.endereco.rua}, {sel.endereco.numero} {sel.endereco.complemento} — {sel.endereco.bairro}, {sel.endereco.cidade}/{sel.endereco.uf}</dd></div>}
                {sel.contatoEmergencia && <div><dt>Emergência</dt><dd>{sel.contatoEmergencia.nome} · {formatarTelefone(sel.contatoEmergencia.telefone)}</dd></div>}
                {sel.responsavel && <div><dt>Responsável</dt><dd>{sel.responsavel.nome} · CPF {formatarCpf(sel.responsavel.cpf)}</dd></div>}
              </dl>
              {podeConversar && sel.role === 'paciente' && sel.status === 'aprovado' && (
                <div className="det-contato um">
                  <Botao variante="fantasma" icone={MessagesSquare} onClick={() => { setAberto(null); conversar(sel.uid, sel.nome) }}>Conversar pelo chat</Botao>
                </div>
              )}
              <div className="det-contato">
                {sel.telefone && <a className="btn btn-fantasma" href={linkWhats(sel.telefone)} target="_blank" rel="noreferrer"><MessageCircle size={18} />WhatsApp</a>}
                {sel.telefone && <a className="btn btn-fantasma" href={`tel:+55${sel.telefone}`}><Phone size={18} />Ligar</a>}
              </div>
              {sel.role === 'paciente' && (
                <>
                  <h3 className="titulo-secao pequeno">Histórico ({hist.length})</h3>
                  {hist.length ? <div className="hist">{hist.slice(0, 8).map((c) => (
                    <div key={c.id} className="hist-item"><span className="cap">{dataLonga(c.data)} · {c.hora}</span><Selo status={c.status} /></div>
                  ))}</div> : <p className="texto-suave">Nenhuma consulta ainda.</p>}
                </>
              )}
              {podeMudarPapel && (
                <Campo rotulo="Permissão">
                  <select value={sel.role} onChange={(e) => acesso(sel, { role: e.target.value, status: 'aprovado' }, 'Permissão atualizada')}>
                    <option value="paciente">Paciente</option><option value="psicologa">Psicóloga</option><option value="admin">Administrador</option>
                  </select>
                </Campo>
              )}
              <div className="sheet-acoes">
                {sel.status !== 'bloqueado' && sel.role !== 'admin' && <Botao variante="perigo-suave" icone={Ban} onClick={() => acesso(sel, { status: 'bloqueado' }, 'Acesso bloqueado')}>Bloquear</Botao>}
                {sel.status !== 'aprovado' && <Botao icone={Check} onClick={() => acesso(sel, { status: 'aprovado' }, 'Acesso liberado')}>Liberar acesso</Botao>}
              </div>
            </>
          )
        })()}
      </Sheet>
    </div>
  )
}

/* ----------------------------- HORÁRIOS ----------------------------- */
const GRUPOS = { Manhã: ['07:00', '08:00', '09:00', '10:00', '11:00'], Tarde: ['12:00', '13:00', '14:00', '15:00', '16:00', '17:00'], Noite: ['18:00', '19:00', '20:00', '21:00'] }
const ORDEM_DIAS = [1, 2, 3, 4, 5, 6, 0]

export function Horarios({ psicologaId }) {
  const [disp, setDisp] = useState(null)
  const [alterado, setAlterado] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [novaFolga, setNovaFolga] = useState('')
  const { toast } = useFeedback()
  useEffect(() => { setDisp(null); api.getAvailability(psicologaId).then(setDisp) }, [psicologaId])
  if (!disp) return <Carregando />

  const mudar = (novo) => { setDisp(novo); setAlterado(true) }
  const semana = disp.semana || {}
  const alternar = (dia, h) => {
    const s = new Set(semana[dia] || []); s.has(h) ? s.delete(h) : s.add(h)
    mudar({ ...disp, semana: { ...semana, [dia]: [...s].sort() } })
  }
  const ligarDia = (dia, on) => mudar({ ...disp, semana: { ...semana, [dia]: on ? ['09:00', '10:00', '11:00', '14:00', '15:00', '16:00'] : [] } })
  const copiarSegunda = () => { const base = semana[1] || []; mudar({ ...disp, semana: { ...semana, 2: [...base], 3: [...base], 4: [...base], 5: [...base] } }); toast('Horários de segunda copiados para terça a sexta', 'info') }
  const alternarModalidade = (m) => { const s = new Set(disp.modalidades || []); s.has(m) ? s.delete(m) : s.add(m); if (s.size) mudar({ ...disp, modalidades: [...s] }) }
  const addFolga = () => { if (!novaFolga) return; mudar({ ...disp, bloqueios: [...new Set([...(disp.bloqueios || []), novaFolga])].sort() }); setNovaFolga('') }
  const salvar = async () => {
    setSalvando(true)
    try { await api.setAvailability(psicologaId, disp); setAlterado(false); toast('Horários salvos! A agenda dos pacientes já foi atualizada.') }
    catch (e) { toast(e.message, 'erro') } finally { setSalvando(false) }
  }
  const total = ORDEM_DIAS.reduce((s, d) => s + (semana[d]?.length || 0), 0)
  const hoje = hojeIso()

  return (
    <div className="pagina">
      <Cabecalho titulo="Horários de atendimento" subtitulo={`${total} horários por semana`}>
        <Botao variante="fantasma" icone={Copy} onClick={copiarSegunda}>Copiar segunda p/ a semana</Botao>
      </Cabecalho>

      <div className="config-linha">
        <Campo rotulo="Duração da sessão">
          <select value={disp.duracaoMin || 50} onChange={(e) => mudar({ ...disp, duracaoMin: Number(e.target.value) })}>
            {[30, 40, 45, 50, 60, 90].map((m) => <option key={m} value={m}>{m} minutos</option>)}
          </select>
        </Campo>
        <div className="campo"><span className="campo-rotulo">Modalidades</span>
          <div className="chips">{['online', 'presencial'].map((m) => (
            <button key={m} className={'chip-sel' + (disp.modalidades?.includes(m) ? ' sel' : '')} onClick={() => alternarModalidade(m)}>
              {m === 'online' ? <Video size={16} /> : <MapPin size={16} />}{m === 'online' ? 'Online' : 'Presencial'}
            </button>))}</div>
        </div>
      </div>

      <div className="dias-config">
        {ORDEM_DIAS.map((d) => {
          const on = (semana[d] || []).length > 0
          return (
            <div key={d} className={'dia-config' + (on ? ' on' : '')}>
              <div className="dia-config-topo">
                <strong>{DIAS[d]}</strong>
                <span className="texto-suave">{on ? `${semana[d].length} horários` : 'Sem atendimento'}</span>
                <label className="interruptor"><input type="checkbox" checked={on} onChange={(e) => ligarDia(d, e.target.checked)} /><span /></label>
              </div>
              {on && Object.entries(GRUPOS).map(([g, hs]) => (
                <div key={g} className="grupo-horas">
                  <small>{g}</small>
                  <div className="chips">{hs.map((h) => (
                    <button key={h} className={'chip-hora' + (semana[d]?.includes(h) ? ' sel' : '')} onClick={() => alternar(d, h)}>{h}</button>
                  ))}</div>
                </div>
              ))}
            </div>
          )
        })}
      </div>

      <div className="cartao folgas">
        <h3><CalendarX size={18} /> Folgas e dias bloqueados</h3>
        <p className="texto-suave">Feriados, férias ou dias sem atendimento. Nesses dias ninguém consegue marcar.</p>
        <div className="folga-add">
          <input type="date" min={hoje} value={novaFolga} onChange={(e) => setNovaFolga(e.target.value)} />
          <Botao variante="fantasma" icone={Plus} onClick={addFolga} disabled={!novaFolga}>Adicionar</Botao>
        </div>
        <div className="chips">
          {(disp.bloqueios || []).filter((b) => b >= hoje).map((b) => (
            <span key={b} className="chip-folga cap">{dataLonga(b)}<button aria-label="Remover" onClick={() => mudar({ ...disp, bloqueios: disp.bloqueios.filter((x) => x !== b) })}><X size={14} /></button></span>
          ))}
          {!(disp.bloqueios || []).some((b) => b >= hoje) && <span className="texto-suave">Nenhuma folga marcada.</span>}
        </div>
      </div>

      <div className={'barra-salvar' + (alterado ? ' visivel' : '')}>
        <span>Você tem alterações não salvas</span>
        <Botao icone={Save} onClick={salvar} carregando={salvando}>Salvar horários</Botao>
      </div>
    </div>
  )
}

