import { useEffect, useMemo, useState } from 'react'
import { Routes, Route, Navigate, Link, useNavigate } from 'react-router-dom'
import {
  Home, CalendarPlus, Sparkles, Star, User, Video, MapPin, Clock, ChevronLeft, ChevronRight,
  CalendarDays, MessageCircle, Check, Hourglass, CalendarCheck, MessagesSquare,
} from 'lucide-react'
import {
  api, horariosLivres, dataLonga, hojeIso, MESES, deIso, gradeMes, periodo, emQuanto, fimSessao, isoData,
  janelaChamada, ANTECEDENCIA,
} from '../../services/api'
import { useAuth, SimularUsuario } from '../../context/AuthContext'
import {
  Shell, Selo, Vazio, Alerta, Carregando, Campo, Botao, Sheet, Cabecalho, Segmentado, useFeedback, linkWhats, useAgora,
} from '../../components/ui'
import { Conversas, useConversas } from '../../components/Conversas'
import { usePreviaPaciente } from '../../components/VerComo'
import { ChatAssistente, TopoAssistente } from '../../components/Assistente'
import { perfil } from '../../content/perfil'
import { formatarTelefone, formatarCpf } from '../../services/validacao'
import Verificacao from './Verificacao'
import { VERIFICAR_TELEFONE } from '../../config'

export default function PacienteArea() {
  const { usuario } = useAuth()
  const previa = usePreviaPaciente()
  const { naoLidas } = useConversas({ avisar: true })
  // O ADM pode simular os estados do paciente pelo "Ver como" (nada é gravado)
  const simulando = usuario.role === 'admin' ? previa : 'normal'
  const verificado = usuario.emailVerificado && (!VERIFICAR_TELEFONE || usuario.telefoneVerificado)
  if ((!verificado && usuario.role === 'paciente') || simulando === 'verificacao') return <Shell abas={[]}><Verificacao /></Shell>
  const abas = [
    { para: '/paciente', rotulo: 'Início', icone: Home, end: true },
    { para: '/paciente/agendar', rotulo: 'Agendar', icone: CalendarPlus },
    { para: '/paciente/conversas', rotulo: 'Conversas', rotuloCurto: 'Chat', icone: MessageCircle, badge: naoLidas },
    { para: '/paciente/assistente', rotulo: 'Assistente', icone: Sparkles },
    { para: '/paciente/dados', rotulo: 'Meus dados', rotuloCurto: 'Perfil', icone: User },
  ]
  return (
    <SimularUsuario patch={simulando === 'analise' ? { status: 'pendente' } : null}>
      <Shell abas={abas}>
        <Routes>
          <Route index element={<Inicio />} />
          <Route path="agendar" element={<Agendar />} />
          <Route path="conversas/*" element={<Conversas papel="paciente" base="/paciente/conversas" />} />
          <Route path="assistente" element={<PaginaAssistente />} />
          <Route path="planos" element={<Planos />} />
          <Route path="dados" element={<MeusDados />} />
          <Route path="*" element={<Navigate to="/paciente" replace />} />
        </Routes>
      </Shell>
    </SimularUsuario>
  )
}

function AguardandoLiberacao() {
  return (
    <div className="cartao aguardando">
      <span className="aguardando-icone"><Hourglass size={26} /></span>
      <h2>Cadastro em análise</h2>
      <p>Recebemos seus dados! Assim que a {perfil.nomeCurto} liberar seu acesso, a agenda aparece aqui para você marcar sua consulta.</p>
      <div className="botoes-esq">
        <a className="btn btn-fantasma" href={`https://wa.me/${perfil.whatsapp}?text=${encodeURIComponent('Olá! Acabei de me cadastrar e gostaria de agendar.')}`} target="_blank" rel="noreferrer"><MessageCircle size={18} />Avisar no WhatsApp</a>
        <Link className="btn btn-fantasma" to="/paciente/assistente"><Sparkles size={18} />Tirar dúvidas</Link>
      </div>
    </div>
  )
}

/* ------------------------------- INÍCIO ------------------------------- */
function Inicio() {
  const { usuario } = useAuth()
  const { toast, confirmar } = useFeedback()
  const nav = useNavigate()
  const agora = useAgora(10000)
  const [consultas, setConsultas] = useState(null)
  // Em tempo real: quando a psicóloga confirma, o cartão muda na hora
  useEffect(() => api.watchAppointments({ pacienteId: usuario.uid }, setConsultas, (e) => { toast(e.message, 'erro'); setConsultas([]) }), [usuario.uid, toast])

  const cancelar = async (c) => {
    const horas = (new Date(`${c.data}T${c.hora}:00`) - new Date()) / 36e5
    const ok = await confirmar({
      titulo: 'Cancelar consulta?',
      texto: `${dataLonga(c.data)} às ${c.hora}.${horas < 24 ? ' Faltam menos de 24 horas — a psicóloga será avisada.' : ''}`,
      confirmar: 'Cancelar consulta', cancelar: 'Manter', perigo: true,
    })
    if (!ok) return
    try { await api.updateAppointmentStatus(c.id, 'cancelado'); toast('Consulta cancelada') } catch (e) { toast(e.message, 'erro') }
  }

  if (consultas === null) return <Carregando />
  const hoje = hojeIso()
  const ordenar = (a, b) => (a.data + a.hora).localeCompare(b.data + b.hora)
  const proximas = consultas.filter((c) => c.data >= hoje && ['solicitado', 'confirmado'].includes(c.status)).sort(ordenar)
  const historico = consultas.filter((c) => !proximas.includes(c)).sort(ordenar).reverse()
  const [destaque, ...outras] = proximas
  const janela = destaque && janelaChamada(destaque, 'paciente', agora)

  return (
    <div className="pagina">
      <Cabecalho titulo={`Olá, ${usuario.nome.split(' ')[0]}!`} subtitulo="Que bom ter você por aqui." />
      {usuario.status !== 'aprovado' ? <AguardandoLiberacao /> : (
        <>
          {destaque ? (
            <div className={'consulta-destaque st-' + destaque.status}>
              <div className="cd-topo">
                <span className="cd-rotulo">{destaque.status === 'confirmado' ? 'Sua próxima sessão' : 'Aguardando confirmação'}</span>
                <span className="cd-quando">{emQuanto(destaque.data, destaque.hora)}</span>
              </div>
              <div className="cd-data">
                <div className="cd-calendario"><small>{MESES[deIso(destaque.data).getMonth()].slice(0, 3)}</small><strong>{deIso(destaque.data).getDate()}</strong></div>
                <div>
                  <strong className="cap">{dataLonga(destaque.data)}</strong>
                  <span><Clock size={15} />{destaque.hora} – {fimSessao(destaque.hora, destaque.duracaoMin)}</span>
                  <span>{destaque.modalidade === 'presencial' ? <MapPin size={15} /> : <Video size={15} />}{destaque.modalidade === 'presencial' ? perfil.enderecoConsultorio : 'Online — por videochamada aqui mesmo'}</span>
                </div>
              </div>
              {destaque.status === 'solicitado' && <p className="cd-info">A {perfil.nomeCurto} vai confirmar seu horário em breve. Você será avisado(a).</p>}
              {destaque.status === 'confirmado' && janela.online && !janela.aberta && (
                <p className="cd-info">O botão para entrar na chamada aparece aqui {ANTECEDENCIA.paciente} minutos antes da sessão.</p>
              )}
              <div className="cd-acoes">
                {!janela.aberta && <button className="btn-link claro" onClick={() => cancelar(destaque)}>Cancelar</button>}
                <Link to="/paciente/conversas" className="btn btn-contorno-claro btn-pequeno"><MessagesSquare size={15} />Conversar</Link>
                {janela.aberta && <Botao tamanho="pequeno" variante="claro" icone={Video} className="cd-entrar" onClick={() => nav(`/chamada/${destaque.id}`)}>Entrar na chamada</Botao>}
              </div>
            </div>
          ) : (
            <div className="cartao convite">
              <CalendarPlus size={28} />
              <div><strong>Nenhuma sessão marcada</strong><p className="texto-suave">Escolha um horário que funcione para você.</p></div>
              <Link to="/paciente/agendar" className="btn btn-primario">Agendar</Link>
            </div>
          )}

          <div className="atalhos">
            <Link to="/paciente/conversas" className="atalho"><MessagesSquare size={22} /><span>Conversar</span></Link>
            <Link to="/paciente/assistente" className="atalho"><Sparkles size={22} /><span>Assistente</span></Link>
            <a href={linkWhats(perfil.whatsapp)} target="_blank" rel="noreferrer" className="atalho"><MessageCircle size={22} /><span>WhatsApp</span></a>
            <Link to="/paciente/planos" className="atalho"><Star size={22} /><span>Planos</span></Link>
          </div>

          {outras.length > 0 && (
            <>
              <h2 className="titulo-secao">Outras sessões marcadas</h2>
              <div className="lista-cc">{outras.map((c) => (
                <div key={c.id} className={`cc st-${c.status}`}>
                  <div className="cc-hora"><strong>{deIso(c.data).getDate()}</strong><small>{MESES[deIso(c.data).getMonth()].slice(0, 3)}</small></div>
                  <div className="cc-barra" />
                  <div className="cc-info"><strong className="cap">{dataLonga(c.data).split(',')[0]} · {c.hora}</strong><small>{c.modalidade === 'presencial' ? 'Presencial' : 'Online'}</small></div>
                  <Selo status={c.status} />
                  <button className="btn-link" onClick={() => cancelar(c)}>Cancelar</button>
                </div>))}
              </div>
            </>
          )}

          {historico.length > 0 && (
            <>
              <h2 className="titulo-secao">Histórico</h2>
              <div className="hist">{historico.slice(0, 10).map((c) => (
                <div key={c.id} className="hist-item"><span className="cap">{dataLonga(c.data)} · {c.hora}</span><Selo status={c.status} /></div>
              ))}</div>
            </>
          )}
        </>
      )}
    </div>
  )
}

/* ------------------------------- AGENDAR ------------------------------- */
function Agendar() {
  const { usuario } = useAuth()
  const nav = useNavigate()
  const { toast } = useFeedback()
  const [psicologas, setPsicologas] = useState(null)
  const [psy, setPsy] = useState('')
  const [disp, setDisp] = useState(null)
  const [livres, setLivres] = useState([])
  const [mes, setMes] = useState(() => { const d = new Date(); return [d.getFullYear(), d.getMonth()] })
  const [dia, setDia] = useState(null)
  const [hora, setHora] = useState('')
  const [modalidade, setModalidade] = useState('online')
  const [obs, setObs] = useState('')
  const [revisar, setRevisar] = useState(false)
  const [enviando, setEnviando] = useState(false)

  useEffect(() => { api.listPsychologists().then((l) => { setPsicologas(l); if (l[0]) setPsy(l[0].uid) }).catch((e) => toast(e.message, 'erro')) }, [toast])
  useEffect(() => {
    if (!psy) return
    Promise.all([api.getAvailability(psy), api.listBusy(psy)]).then(([d, o]) => {
      setDisp(d); const l = horariosLivres(d, o); setLivres(l)
      setDia(l[0]?.data || null); setHora('')
      if (l[0]) { const x = deIso(l[0].data); setMes([x.getFullYear(), x.getMonth()]) }
      setModalidade(d.modalidades?.[0] || 'online')
    }).catch((e) => toast(e.message, 'erro'))
  }, [psy, toast])

  const mapa = useMemo(() => Object.fromEntries(livres.map((l) => [l.data, l.horas])), [livres])

  if (usuario.status !== 'aprovado') return <div className="pagina"><AguardandoLiberacao /></div>
  if (psicologas === null || (psy && !disp)) return <Carregando />
  if (!psicologas.length) return <div className="pagina"><Vazio icone={CalendarDays} titulo="Agenda indisponível" texto="Nenhuma agenda aberta no momento." /></div>

  const marcar = async () => {
    setEnviando(true)
    try {
      await api.createAppointment({ psicologaId: psy, data: dia, hora, modalidade, observacao: obs.trim(), duracaoMin: disp.duracaoMin || 50 })
      toast('Pedido enviado! Você será avisado(a) quando for confirmado.')
      nav('/paciente')
    } catch (e) { toast(e.message, 'erro'); setRevisar(false) } finally { setEnviando(false) }
  }

  const [ano, m] = mes
  const hoje = hojeIso()
  const horas = mapa[dia] || []
  const grupos = horas.reduce((g, h) => { (g[periodo(h)] ||= []).push(h); return g }, {})
  const limite = livres.length ? livres[livres.length - 1].data : hoje
  const podeVoltar = isoData(new Date(ano, m, 1)) > hoje
  const podeAvancar = isoData(new Date(ano, m + 1, 1)) <= limite

  return (
    <div className="pagina">
      <Cabecalho titulo="Agendar consulta" subtitulo={`Sessões de ${disp.duracaoMin || 50} minutos`} />
      {psicologas.length > 1 && (
        <Campo rotulo="Psicóloga"><select value={psy} onChange={(e) => setPsy(e.target.value)}>{psicologas.map((p) => <option key={p.uid} value={p.uid}>{p.nome}</option>)}</select></Campo>
      )}
      {livres.length === 0 ? (
        <Vazio icone={CalendarDays} titulo="Sem horários livres" texto="Não há horários disponíveis nas próximas semanas. Fale com a psicóloga pelo WhatsApp.">
          <a className="btn btn-fantasma" href={linkWhats(perfil.whatsapp)} target="_blank" rel="noreferrer"><MessageCircle size={18} />WhatsApp</a>
        </Vazio>
      ) : (
        <div className="agendar-grade">
          <div className="cartao calendario">
            <div className="cal-topo">
              <button className="icone-btn" disabled={!podeVoltar} onClick={() => setMes(m === 0 ? [ano - 1, 11] : [ano, m - 1])} aria-label="Mês anterior"><ChevronLeft size={20} /></button>
              <strong className="cap">{MESES[m]} {ano}</strong>
              <button className="icone-btn" disabled={!podeAvancar} onClick={() => setMes(m === 11 ? [ano + 1, 0] : [ano, m + 1])} aria-label="Próximo mês"><ChevronRight size={20} /></button>
            </div>
            <div className="cal-grade">
              {['S', 'T', 'Q', 'Q', 'S', 'S', 'D'].map((n, i) => <span key={i} className="cal-cab">{n}</span>)}
              {gradeMes(ano, m).map((iso) => {
                const fora = deIso(iso).getMonth() !== m
                const tem = !!mapa[iso]
                return (
                  <button key={iso} disabled={!tem || fora} className={'cal-dia' + (fora ? ' fora' : '') + (tem ? ' tem' : '') + (iso === dia ? ' sel' : '') + (iso === hoje ? ' hoje' : '')}
                    onClick={() => { setDia(iso); setHora('') }}>{deIso(iso).getDate()}</button>
                )
              })}
            </div>
            <p className="cal-legenda"><i /> dias com horário livre</p>
          </div>

          <div className="cartao horarios-livres">
            {dia ? (
              <>
                <h3 className="cap">{dataLonga(dia)}</h3>
                {Object.entries(grupos).map(([p, hs]) => (
                  <div key={p} className="grupo-horas">
                    <small>{p}</small>
                    <div className="chips">{hs.map((h) => <button key={h} className={'chip-hora grande' + (hora === h ? ' sel' : '')} onClick={() => setHora(h)}>{h}</button>)}</div>
                  </div>
                ))}
                {disp.modalidades?.length > 1 && (
                  <div className="grupo-horas"><small>Modalidade</small>
                    <Segmentado valor={modalidade} onChange={setModalidade} opcoes={disp.modalidades.map((x) => [x, x === 'online' ? 'Online' : 'Presencial'])} />
                  </div>
                )}
                <Botao className="btn-bloco" disabled={!hora} icone={Check} onClick={() => setRevisar(true)}>
                  {hora ? `Continuar com ${hora}` : 'Escolha um horário'}
                </Botao>
              </>
            ) : <Vazio icone={CalendarDays} titulo="Escolha um dia" texto="Toque em um dia destacado no calendário." />}
          </div>
        </div>
      )}

      <Sheet aberto={revisar} onFechar={() => setRevisar(false)} titulo="Confirme seu pedido">
        <div className="resumo-pedido">
          <div><CalendarCheck size={20} /><span className="cap">{dia && dataLonga(dia)}</span></div>
          <div><Clock size={20} /><span>{hora} – {hora && fimSessao(hora, disp?.duracaoMin)}</span></div>
          <div>{modalidade === 'presencial' ? <MapPin size={20} /> : <Video size={20} />}<span>{modalidade === 'presencial' ? 'Presencial' : 'Online'}</span></div>
        </div>
        <Campo rotulo="Quer contar algo antes da sessão? (opcional)"><textarea rows={3} value={obs} onChange={(e) => setObs(e.target.value)} maxLength={500} placeholder="Ex.: é minha primeira vez na terapia" /></Campo>
        <p className="texto-suave pequeno">O horário fica reservado para você e a {perfil.nomeCurto} confirma em seguida.</p>
        <div className="sheet-acoes">
          <Botao variante="fantasma" onClick={() => setRevisar(false)}>Voltar</Botao>
          <Botao icone={Check} carregando={enviando} onClick={marcar}>Solicitar horário</Botao>
        </div>
      </Sheet>
    </div>
  )
}

/* ------------------------------ ASSISTENTE ------------------------------ */
function PaginaAssistente() {
  const { usuario } = useAuth()
  return (
    <div className="pagina pagina-chat">
      <div className="cartao chat-cartao">
        <TopoAssistente />
        <ChatAssistente nomePaciente={usuario.nome} />
      </div>
    </div>
  )
}

/* -------------------------------- PLANOS -------------------------------- */
function Planos() {
  return (
    <div className="pagina">
      <Cabecalho titulo="Planos de acompanhamento" />
      <div className="cartao em-construcao">
        <span className="selo selo-amarelo"><i />Em breve</span>
        <h2>Acompanhamento individual com chat</h2>
        <p className="texto-suave">Você poderá contratar um plano para conversar com a psicóloga entre as sessões, receber exercícios e materiais personalizados e acompanhar sua evolução.</p>
        <ul className="lista-check"><li><Check size={18} />Chat seguro com a psicóloga</li><li><Check size={18} />Exercícios e registros entre sessões</li><li><Check size={18} />Lembretes e materiais personalizados</li></ul>
      </div>
    </div>
  )
}

/* ------------------------------ MEUS DADOS ------------------------------ */
function MeusDados() {
  const { usuario } = useAuth()
  const { toast } = useFeedback()
  const [f, setF] = useState({ nome: usuario.nome, ...usuario.endereco, emergNome: usuario.contatoEmergencia?.nome || '', emergTel: usuario.contatoEmergencia?.telefone || '' })
  const [salvando, setSalvando] = useState(false)
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }))
  const salvar = async (e) => {
    e.preventDefault(); setSalvando(true)
    try {
      await api.updateMyProfile({ nome: f.nome, endereco: { cep: f.cep || '', rua: f.rua || '', numero: f.numero || '', complemento: f.complemento || '', bairro: f.bairro || '', cidade: f.cidade || '', uf: f.uf || '' },
        contatoEmergencia: { nome: f.emergNome, telefone: f.emergTel.replace(/\D/g, '') } })
      toast('Dados atualizados')
    } catch (err) { toast(err.message, 'erro') } finally { setSalvando(false) }
  }
  return (
    <div className="pagina estreita">
      <Cabecalho titulo="Meus dados" />
      <div className="cartao dados-fixos">
        <p><span>CPF</span>{usuario.cpf ? formatarCpf(usuario.cpf) : '—'}</p>
        <p><span>E-mail</span>{usuario.email} {usuario.emailVerificado && <em className="ok">✓ confirmado</em>}</p>
        <p><span>Celular</span>{formatarTelefone(usuario.telefone)} {VERIFICAR_TELEFONE && usuario.telefoneVerificado &&<em className="ok">✓ confirmado</em>}</p>
        <small className="texto-suave">Para alterar CPF, e-mail ou celular, fale com a psicóloga.</small>
      </div>
      <form className="form cartao" onSubmit={salvar}>
        <Campo rotulo="Nome completo"><input value={f.nome} onChange={(e) => set('nome', e.target.value)} /></Campo>
        <div className="linha-2">
          <Campo rotulo="Rua"><input value={f.rua || ''} onChange={(e) => set('rua', e.target.value)} /></Campo>
          <Campo rotulo="Número"><input value={f.numero || ''} onChange={(e) => set('numero', e.target.value)} /></Campo>
        </div>
        <div className="linha-2">
          <Campo rotulo="Cidade"><input value={f.cidade || ''} onChange={(e) => set('cidade', e.target.value)} /></Campo>
          <Campo rotulo="UF"><input value={f.uf || ''} maxLength={2} onChange={(e) => set('uf', e.target.value.toUpperCase())} /></Campo>
        </div>
        <h3 className="sub">Contato de emergência</h3>
        <div className="linha-2">
          <Campo rotulo="Nome"><input value={f.emergNome} onChange={(e) => set('emergNome', e.target.value)} /></Campo>
          <Campo rotulo="Telefone"><input value={formatarTelefone(f.emergTel)} onChange={(e) => set('emergTel', e.target.value)} /></Campo>
        </div>
        <Botao carregando={salvando}>Salvar alterações</Botao>
      </form>
    </div>
  )
}
