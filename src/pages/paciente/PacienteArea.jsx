import { useCallback, useEffect, useState } from 'react'
import { Routes, Route, Navigate, Link, useNavigate } from 'react-router-dom'
import { api, horariosLivres, dataLonga, hojeIso, DIAS } from '../../services/api'
import { useAuth } from '../../context/AuthContext'
import { Shell, Selo, Vazio, Alerta, Carregando, Campo, linkWhats } from '../../components/ui'
import { perfil } from '../../content/perfil'
import { formatarTelefone, formatarCpf } from '../../services/validacao'
import Verificacao from './Verificacao'

const ABAS = [
  { para: '/paciente', rotulo: 'Início', icone: '⌂', end: true },
  { para: '/paciente/agendar', rotulo: 'Agendar', icone: '＋' },
  { para: '/paciente/planos', rotulo: 'Planos', icone: '✦' },
  { para: '/paciente/dados', rotulo: 'Meus dados', icone: '☺' },
]

export default function PacienteArea() {
  const { usuario } = useAuth()
  const verificado = usuario.emailVerificado && usuario.telefoneVerificado
  if (!verificado && usuario.role === 'paciente') return <Shell abas={[]}><Verificacao /></Shell>
  return (
    <Shell abas={ABAS}>
      <Routes>
        <Route index element={<Inicio />} />
        <Route path="agendar" element={<Agendar />} />
        <Route path="planos" element={<Planos />} />
        <Route path="dados" element={<MeusDados />} />
        <Route path="*" element={<Navigate to="/paciente" replace />} />
      </Routes>
    </Shell>
  )
}

function AguardandoLiberacao() {
  return (
    <div className="cartao destaque-suave">
      <h2>Cadastro em análise</h2>
      <p>Recebemos seus dados! Assim que a {perfil.nomeCurto} liberar seu acesso, a agenda ficará disponível aqui para você marcar sua consulta.</p>
      <a className="btn btn-contorno" href={`https://wa.me/${perfil.whatsapp}?text=${encodeURIComponent('Olá! Acabei de me cadastrar no site e gostaria de agendar.')}`} target="_blank" rel="noreferrer">Avisar pelo WhatsApp</a>
    </div>
  )
}

function Inicio() {
  const { usuario } = useAuth()
  const [consultas, setConsultas] = useState(null)
  const [erro, setErro] = useState('')
  const carregar = useCallback(() => api.listAppointments({ pacienteId: usuario.uid }).then(setConsultas).catch((e) => setErro(e.message)), [usuario.uid])
  useEffect(() => { carregar() }, [carregar])

  const cancelar = async (c) => {
    const horas = (new Date(`${c.data}T${c.hora}:00`) - new Date()) / 36e5
    if (horas < 24 && !confirm('Faltam menos de 24h para a sessão. Cancelar mesmo assim? A psicóloga será avisada.')) return
    if (horas >= 24 && !confirm('Deseja cancelar esta consulta?')) return
    try { await api.updateAppointmentStatus(c.id, 'cancelado'); carregar() } catch (e) { setErro(e.message) }
  }

  if (consultas === null) return <Carregando />
  const hoje = hojeIso()
  const ordenar = (a, b) => (a.data + a.hora).localeCompare(b.data + b.hora)
  const proximas = consultas.filter((c) => c.data >= hoje && ['solicitado', 'confirmado'].includes(c.status)).sort(ordenar)
  const historico = consultas.filter((c) => !proximas.includes(c)).sort(ordenar).reverse()

  return (
    <div className="pagina">
      <h1>Olá, {usuario.nome.split(' ')[0]}!</h1>
      <Alerta tipo="erro">{erro}</Alerta>
      {usuario.status !== 'aprovado' ? <AguardandoLiberacao /> : (
        <>
          <div className="titulo-linha"><h2>Próximas consultas</h2><Link to="/paciente/agendar" className="btn btn-primario btn-pequeno">Agendar</Link></div>
          {proximas.length === 0
            ? <Vazio titulo="Nenhuma consulta marcada" texto="Escolha um horário que funcione para você."><Link to="/paciente/agendar" className="btn btn-primario">Ver horários</Link></Vazio>
            : <ul className="lista">{proximas.map((c) => (
                <li key={c.id} className="item-consulta">
                  <div className="data-bloco"><strong>{c.hora}</strong><span>{dataLonga(c.data)}</span></div>
                  <div className="item-info"><Selo status={c.status} /><small>{c.modalidade === 'presencial' ? 'Presencial' : 'Online'}</small></div>
                  <button className="btn btn-fantasma btn-pequeno" onClick={() => cancelar(c)}>Cancelar</button>
                </li>))}
              </ul>}
          {historico.length > 0 && (
            <>
              <h2>Histórico</h2>
              <ul className="lista compacta">{historico.map((c) => (
                <li key={c.id} className="item-consulta"><div className="data-bloco"><strong>{c.hora}</strong><span>{dataLonga(c.data)}</span></div><Selo status={c.status} /></li>))}
              </ul>
            </>
          )}
        </>
      )}
    </div>
  )
}

function Agendar() {
  const { usuario } = useAuth()
  const nav = useNavigate()
  const [psicologas, setPsicologas] = useState(null)
  const [psy, setPsy] = useState('')
  const [disp, setDisp] = useState(null)
  const [livres, setLivres] = useState([])
  const [dia, setDia] = useState(null)
  const [hora, setHora] = useState('')
  const [modalidade, setModalidade] = useState('online')
  const [obs, setObs] = useState('')
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  useEffect(() => { api.listPsychologists().then((l) => { setPsicologas(l); if (l[0]) setPsy(l[0].uid) }).catch((e) => setErro(e.message)) }, [])
  useEffect(() => {
    if (!psy) return
    Promise.all([api.getAvailability(psy), api.listBusy(psy)]).then(([d, o]) => {
      setDisp(d); const l = horariosLivres(d, o); setLivres(l); setDia(l[0]?.data || null); setHora('')
      setModalidade(d.modalidades?.[0] || 'online')
    }).catch((e) => setErro(e.message))
  }, [psy])

  if (usuario.status !== 'aprovado') return <div className="pagina"><AguardandoLiberacao /></div>
  if (psicologas === null) return <Carregando />
  if (!psicologas.length) return <div className="pagina"><Vazio titulo="Agenda indisponível" texto="Nenhuma psicóloga com agenda aberta no momento." /></div>

  const marcar = async () => {
    setErro(''); setEnviando(true)
    try {
      await api.createAppointment({ psicologaId: psy, data: dia, hora, modalidade, observacao: obs.trim(), duracaoMin: disp.duracaoMin || 50 })
      nav('/paciente')
    } catch (e) { setErro(e.message) } finally { setEnviando(false) }
  }
  const horasDoDia = livres.find((l) => l.data === dia)?.horas || []

  return (
    <div className="pagina">
      <h1>Agendar consulta</h1>
      {psicologas.length > 1 && (
        <Campo rotulo="Psicóloga"><select value={psy} onChange={(e) => setPsy(e.target.value)}>{psicologas.map((p) => <option key={p.uid} value={p.uid}>{p.nome}</option>)}</select></Campo>
      )}
      {!disp ? <Carregando /> : livres.length === 0 ? <Vazio titulo="Sem horários livres" texto="Não há horários disponíveis nas próximas 3 semanas. Tente novamente mais tarde ou fale pelo WhatsApp." /> : (
        <>
          <h2 className="sub">1. Escolha o dia</h2>
          <div className="dias-scroll">
            {livres.map((l) => {
              const d = new Date(l.data + 'T00:00:00')
              return (
                <button key={l.data} className={'dia' + (dia === l.data ? ' sel' : '')} onClick={() => { setDia(l.data); setHora('') }}>
                  <small>{DIAS[d.getDay()].slice(0, 3)}</small><strong>{d.getDate()}</strong><small>{d.toLocaleDateString('pt-BR', { month: 'short' })}</small>
                </button>
              )
            })}
          </div>
          <h2 className="sub">2. Escolha o horário</h2>
          <div className="horas">{horasDoDia.map((h) => <button key={h} className={'hora' + (hora === h ? ' sel' : '')} onClick={() => setHora(h)}>{h}</button>)}</div>
          {disp.modalidades?.length > 1 && (
            <>
              <h2 className="sub">3. Modalidade</h2>
              <div className="segmentado">{disp.modalidades.map((m) => <button key={m} className={modalidade === m ? 'sel' : ''} onClick={() => setModalidade(m)}>{m === 'online' ? 'Online' : 'Presencial'}</button>)}</div>
            </>
          )}
          <Campo rotulo="Quer contar algo antes da sessão? (opcional)"><textarea rows={3} value={obs} onChange={(e) => setObs(e.target.value)} maxLength={500} /></Campo>
          <Alerta tipo="erro">{erro}</Alerta>
          <div className="barra-confirmar">
            <span>{hora ? <><strong>{dataLonga(dia)}</strong> às <strong>{hora}</strong></> : 'Selecione um horário'}</span>
            <button className="btn btn-primario" disabled={!hora || enviando} onClick={marcar}>{enviando ? 'Enviando…' : 'Solicitar horário'}</button>
          </div>
        </>
      )}
    </div>
  )
}

function Planos() {
  return (
    <div className="pagina">
      <h1>Planos de acompanhamento</h1>
      <div className="cartao em-construcao">
        <span className="selo selo-amarelo">Em construção</span>
        <h2>Acompanhamento individual com chat</h2>
        <p>Em breve você poderá contratar um plano para conversar com a psicóloga pelo chat entre as sessões, receber exercícios e materiais personalizados e acompanhar sua evolução.</p>
        <ul className="lista-check"><li>Chat seguro com a psicóloga</li><li>Exercícios e registros entre sessões</li><li>Lembretes e materiais personalizados</li></ul>
      </div>
    </div>
  )
}

function MeusDados() {
  const { usuario } = useAuth()
  const [f, setF] = useState({ nome: usuario.nome, ...usuario.endereco, emergNome: usuario.contatoEmergencia?.nome || '', emergTel: usuario.contatoEmergencia?.telefone || '' })
  const [msg, setMsg] = useState(''); const [erro, setErro] = useState('')
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }))
  const salvar = async (e) => {
    e.preventDefault(); setMsg(''); setErro('')
    try {
      await api.updateMyProfile({ nome: f.nome, endereco: { cep: f.cep || '', rua: f.rua || '', numero: f.numero || '', complemento: f.complemento || '', bairro: f.bairro || '', cidade: f.cidade || '', uf: f.uf || '' },
        contatoEmergencia: { nome: f.emergNome, telefone: f.emergTel.replace(/\D/g, '') } })
      setMsg('Dados atualizados.')
    } catch (err) { setErro(err.message) }
  }
  return (
    <div className="pagina estreita">
      <h1>Meus dados</h1>
      <div className="cartao dados-fixos">
        <p><span>CPF</span>{usuario.cpf ? formatarCpf(usuario.cpf) : '—'}</p>
        <p><span>E-mail</span>{usuario.email} {usuario.emailVerificado && <em className="ok">✓ confirmado</em>}</p>
        <p><span>Celular</span>{formatarTelefone(usuario.telefone)} {usuario.telefoneVerificado && <em className="ok">✓ confirmado</em>}</p>
        <small className="texto-suave">Para alterar CPF, e-mail ou celular, fale com a psicóloga.</small>
      </div>
      <form className="form" onSubmit={salvar}>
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
        <Alerta tipo="sucesso">{msg}</Alerta><Alerta tipo="erro">{erro}</Alerta>
        <button className="btn btn-primario">Salvar</button>
      </form>
      <p className="texto-suave">Precisa falar com a psicóloga? <a href={linkWhats(perfil.whatsapp)} target="_blank" rel="noreferrer">WhatsApp</a></p>
    </div>
  )
}
