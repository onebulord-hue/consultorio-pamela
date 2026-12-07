// Telas da equipe (psicóloga e ADM reaproveitam os mesmos componentes).
import { useCallback, useEffect, useMemo, useState } from 'react'
import { api, dataLonga, hojeIso, DIAS } from '../../services/api'
import { Selo, Vazio, Alerta, Carregando, Campo, linkWhats } from '../../components/ui'
import { formatarCpf, formatarTelefone, idadeEmAnos } from '../../services/validacao'

const ordenar = (a, b) => (a.data + a.hora).localeCompare(b.data + b.hora)
const saudacao = () => { const h = new Date().getHours(); return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite' }

export function useConsultas(psicologaId) {
  const [lista, setLista] = useState(null)
  const [erro, setErro] = useState('')
  const recarregar = useCallback(() => api.listAppointments(psicologaId ? { psicologaId } : {}).then((l) => setLista(l.sort(ordenar))).catch((e) => setErro(e.message)), [psicologaId])
  useEffect(() => { recarregar() }, [recarregar])
  const mudar = async (id, status) => { try { await api.updateAppointmentStatus(id, status); recarregar() } catch (e) { setErro(e.message) } }
  return { lista, erro, recarregar, mudar }
}

export function useUsuarios() {
  const [lista, setLista] = useState(null)
  const [erro, setErro] = useState('')
  const recarregar = useCallback(() => api.listUsers().then(setLista).catch((e) => setErro(e.message)), [])
  useEffect(() => { recarregar() }, [recarregar])
  return { lista, erro, recarregar }
}

export function CartaoConsulta({ c, mudar, mostrarData = true }) {
  const futura = c.data >= hojeIso()
  return (
    <li className={'item-consulta equipe st-' + c.status}>
      <div className="data-bloco"><strong>{c.hora}</strong>{mostrarData && <span>{dataLonga(c.data)}</span>}</div>
      <div className="item-info">
        <strong>{c.pacienteNome}</strong>
        <small>{c.modalidade === 'presencial' ? 'Presencial' : 'Online'} · {c.duracaoMin || 50} min</small>
        {c.observacao && <small className="obs">“{c.observacao}”</small>}
        <Selo status={c.status} />
      </div>
      <div className="item-acoes">
        {c.status === 'solicitado' && <button className="btn btn-primario btn-pequeno" onClick={() => mudar(c.id, 'confirmado')}>Confirmar</button>}
        {c.status === 'confirmado' && !futura && <button className="btn btn-primario btn-pequeno" onClick={() => mudar(c.id, 'realizado')}>Realizada</button>}
        {c.status === 'confirmado' && !futura && <button className="btn btn-fantasma btn-pequeno" onClick={() => mudar(c.id, 'faltou')}>Faltou</button>}
        {['solicitado', 'confirmado'].includes(c.status) && futura &&
          <button className="btn btn-fantasma btn-pequeno" onClick={() => confirm('Cancelar esta consulta? O horário volta a ficar livre.') && mudar(c.id, 'cancelado')}>Cancelar</button>}
        {c.pacienteTelefone && <a className="btn btn-fantasma btn-pequeno" href={linkWhats(c.pacienteTelefone, `Olá, ${c.pacienteNome.split(' ')[0]}! Sobre sua consulta de ${dataLonga(c.data)} às ${c.hora}:`)} target="_blank" rel="noreferrer">WhatsApp</a>}
      </div>
    </li>
  )
}

/** Painel do dia: sessões de hoje, solicitações e novos cadastros. */
export function Hoje({ psicologaId, nome }) {
  const { lista, erro, mudar } = useConsultas(psicologaId)
  const { lista: usuarios } = useUsuarios()
  if (!lista) return <Carregando />
  const hoje = hojeIso()
  const deHoje = lista.filter((c) => c.data === hoje && c.status !== 'cancelado')
  const solicitacoes = lista.filter((c) => c.status === 'solicitado' && c.data >= hoje)
  const semana = lista.filter((c) => { const d = (new Date(c.data) - new Date(hoje)) / 864e5; return d >= 0 && d < 7 && c.status === 'confirmado' })
  const novos = (usuarios || []).filter((u) => u.role === 'paciente' && u.status === 'pendente')

  return (
    <div className="pagina">
      <h1>{saudacao()}{nome ? `, ${nome.split(' ')[0]}` : ''}!</h1>
      <p className="texto-suave cap">{dataLonga(hoje)}</p>
      <Alerta tipo="erro">{erro}</Alerta>
      <div className="metricas">
        <div className="metrica"><strong>{deHoje.length}</strong><span>sessões hoje</span></div>
        <div className="metrica"><strong>{solicitacoes.length}</strong><span>aguardando confirmação</span></div>
        <div className="metrica"><strong>{semana.length}</strong><span>confirmadas em 7 dias</span></div>
        <div className="metrica"><strong>{novos.length}</strong><span>novos cadastros</span></div>
      </div>
      {novos.length > 0 && <Alerta tipo="info"><strong>{novos.length} paciente(s) novo(s)</strong> aguardando liberação na aba Pacientes.</Alerta>}
      <h2>Hoje</h2>
      {deHoje.length ? <ul className="lista">{deHoje.map((c) => <CartaoConsulta key={c.id} c={c} mudar={mudar} mostrarData={false} />)}</ul>
        : <Vazio titulo="Nenhuma sessão hoje" />}
      <h2>Solicitações de horário</h2>
      {solicitacoes.length ? <ul className="lista">{solicitacoes.map((c) => <CartaoConsulta key={c.id} c={c} mudar={mudar} />)}</ul>
        : <Vazio titulo="Nada pendente" texto="Novas solicitações dos pacientes aparecem aqui." />}
    </div>
  )
}

export function Agenda({ psicologaId }) {
  const { lista, erro, mudar } = useConsultas(psicologaId)
  const [filtro, setFiltro] = useState('proximas')
  const grupos = useMemo(() => {
    if (!lista) return []
    const hoje = hojeIso()
    const f = lista.filter((c) => filtro === 'proximas' ? c.data >= hoje && c.status !== 'cancelado' : filtro === 'passadas' ? c.data < hoje : c.status === 'cancelado')
    if (filtro !== 'proximas') f.reverse()
    const m = new Map()
    f.forEach((c) => { if (!m.has(c.data)) m.set(c.data, []); m.get(c.data).push(c) })
    return [...m.entries()]
  }, [lista, filtro])
  if (!lista) return <Carregando />
  return (
    <div className="pagina">
      <h1>Agenda</h1>
      <div className="segmentado">
        {[['proximas', 'Próximas'], ['passadas', 'Passadas'], ['canceladas', 'Canceladas']].map(([k, r]) =>
          <button key={k} className={filtro === k ? 'sel' : ''} onClick={() => setFiltro(k)}>{r}</button>)}
      </div>
      <Alerta tipo="erro">{erro}</Alerta>
      {grupos.length === 0 ? <Vazio titulo="Nada por aqui" /> : grupos.map(([data, cs]) => (
        <section key={data} className="grupo-dia">
          <h3 className="cap">{dataLonga(data)}</h3>
          <ul className="lista">{cs.map((c) => <CartaoConsulta key={c.id} c={c} mudar={mudar} mostrarData={false} />)}</ul>
        </section>
      ))}
    </div>
  )
}

export function Pacientes({ podeMudarPapel = false }) {
  const { lista, erro, recarregar } = useUsuarios()
  const [busca, setBusca] = useState('')
  const [filtro, setFiltro] = useState('pendente')
  const [aberto, setAberto] = useState(null)
  const [erroAcao, setErroAcao] = useState('')
  if (!lista) return <Carregando />

  const acesso = async (uid, patch) => { setErroAcao(''); try { await api.setUserAccess(uid, patch); recarregar() } catch (e) { setErroAcao(e.message) } }
  const q = busca.trim().toLowerCase()
  const visiveis = lista
    .filter((u) => podeMudarPapel || u.role === 'paciente')
    .filter((u) => filtro === 'todos' || u.status === filtro)
    .filter((u) => !q || u.nome?.toLowerCase().includes(q) || u.email?.includes(q) || u.cpf?.includes(q.replace(/\D/g, '') || '§'))
    .sort((a, b) => a.nome.localeCompare(b.nome))
  const papelRotulo = { admin: 'ADM', psicologa: 'Psicóloga', paciente: 'Paciente' }

  return (
    <div className="pagina">
      <h1>{podeMudarPapel ? 'Usuários e permissões' : 'Pacientes'}</h1>
      <div className="filtros">
        <input className="busca" placeholder="Buscar por nome, e-mail ou CPF" value={busca} onChange={(e) => setBusca(e.target.value)} />
        <div className="segmentado">
          {[['pendente', 'Aguardando'], ['aprovado', 'Liberados'], ['bloqueado', 'Bloqueados'], ['todos', 'Todos']].map(([k, r]) =>
            <button key={k} className={filtro === k ? 'sel' : ''} onClick={() => setFiltro(k)}>{r} <small>({lista.filter((u) => (podeMudarPapel || u.role === 'paciente') && (k === 'todos' || u.status === k)).length})</small></button>)}
        </div>
      </div>
      <Alerta tipo="erro">{erro || erroAcao}</Alerta>
      {visiveis.length === 0 ? <Vazio titulo="Ninguém nesta lista" /> : (
        <ul className="lista">
          {visiveis.map((u) => (
            <li key={u.uid} className="item-usuario">
              <button className="item-usuario-topo" onClick={() => setAberto(aberto === u.uid ? null : u.uid)}>
                <span className="avatar">{u.nome?.[0]}</span>
                <span className="item-info"><strong>{u.nome}</strong><small>{u.email}</small></span>
                <span className="tags">
                  {podeMudarPapel && <span className="selo selo-cinza">{papelRotulo[u.role]}</span>}
                  <span className={`selo ${u.status === 'aprovado' ? 'selo-verde' : u.status === 'pendente' ? 'selo-amarelo' : 'selo-vermelho'}`}>{{ aprovado: 'Liberado', pendente: 'Aguardando', bloqueado: 'Bloqueado' }[u.status]}</span>
                </span>
              </button>
              {aberto === u.uid && (
                <div className="item-usuario-detalhe">
                  <dl className="ficha">
                    <div><dt>CPF</dt><dd>{u.cpf ? formatarCpf(u.cpf) : '—'}</dd></div>
                    <div><dt>Nascimento</dt><dd>{u.nascimento ? `${new Date(u.nascimento + 'T00:00:00').toLocaleDateString('pt-BR')} (${idadeEmAnos(u.nascimento)} anos)` : '—'}</dd></div>
                    <div><dt>Celular</dt><dd>{formatarTelefone(u.telefone)} {u.telefoneVerificado ? <em className="ok">✓</em> : <em className="nok">não confirmado</em>}</dd></div>
                    <div><dt>E-mail</dt><dd>{u.email} {u.emailVerificado ? <em className="ok">✓</em> : <em className="nok">não confirmado</em>}</dd></div>
                    {u.endereco && <div><dt>Endereço</dt><dd>{u.endereco.rua}, {u.endereco.numero} {u.endereco.complemento} — {u.endereco.bairro}, {u.endereco.cidade}/{u.endereco.uf}</dd></div>}
                    {u.contatoEmergencia && <div><dt>Emergência</dt><dd>{u.contatoEmergencia.nome} · {formatarTelefone(u.contatoEmergencia.telefone)}</dd></div>}
                    {u.responsavel && <div><dt>Responsável</dt><dd>{u.responsavel.nome} · CPF {formatarCpf(u.responsavel.cpf)}</dd></div>}
                  </dl>
                  <div className="botoes">
                    {u.status !== 'aprovado' && <button className="btn btn-primario btn-pequeno" onClick={() => acesso(u.uid, { status: 'aprovado' })}>Liberar acesso</button>}
                    {u.status !== 'bloqueado' && u.role !== 'admin' && <button className="btn btn-fantasma btn-pequeno" onClick={() => acesso(u.uid, { status: 'bloqueado' })}>Bloquear</button>}
                    {u.telefone && <a className="btn btn-fantasma btn-pequeno" href={linkWhats(u.telefone)} target="_blank" rel="noreferrer">WhatsApp</a>}
                    {u.telefone && <a className="btn btn-fantasma btn-pequeno" href={`tel:+55${u.telefone}`}>Ligar</a>}
                    {podeMudarPapel && (
                      <label className="papel-select">Papel:
                        <select value={u.role} onChange={(e) => confirm(`Mudar ${u.nome} para ${papelRotulo[e.target.value]}?`) && acesso(u.uid, { role: e.target.value, status: 'aprovado' })}>
                          <option value="paciente">Paciente</option><option value="psicologa">Psicóloga</option><option value="admin">ADM</option>
                        </select>
                      </label>
                    )}
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

const TODAS_HORAS = Array.from({ length: 15 }, (_, i) => `${String(7 + i).padStart(2, '0')}:00`)

export function Horarios({ psicologaId }) {
  const [disp, setDisp] = useState(null)
  const [msg, setMsg] = useState(''); const [erro, setErro] = useState('')
  useEffect(() => { setDisp(null); api.getAvailability(psicologaId).then(setDisp).catch((e) => setErro(e.message)) }, [psicologaId])
  if (!disp) return <Carregando />
  const alternar = (dia, h) => {
    const atual = new Set(disp.semana?.[dia] || [])
    atual.has(h) ? atual.delete(h) : atual.add(h)
    setDisp({ ...disp, semana: { ...disp.semana, [dia]: [...atual].sort() } }); setMsg('')
  }
  const alternarModalidade = (m) => {
    const s = new Set(disp.modalidades || []); s.has(m) ? s.delete(m) : s.add(m)
    if (s.size) setDisp({ ...disp, modalidades: [...s] })
  }
  const salvar = async () => { setErro(''); try { await api.setAvailability(psicologaId, disp); setMsg('Horários salvos! Os pacientes já veem a nova agenda.') } catch (e) { setErro(e.message) } }

  return (
    <div className="pagina">
      <h1>Meus horários de atendimento</h1>
      <p className="texto-suave">Toque nos horários em que você atende. Eles se repetem toda semana e ficam disponíveis para os pacientes liberados marcarem.</p>
      <div className="linha-2 estreita-form">
        <Campo rotulo="Duração da sessão">
          <select value={disp.duracaoMin || 50} onChange={(e) => setDisp({ ...disp, duracaoMin: Number(e.target.value) })}>
            {[30, 40, 45, 50, 60, 90].map((m) => <option key={m} value={m}>{m} minutos</option>)}
          </select>
        </Campo>
        <div className="campo"><span className="campo-rotulo">Modalidades</span>
          <div className="segmentado">{['online', 'presencial'].map((m) => <button key={m} className={disp.modalidades?.includes(m) ? 'sel' : ''} onClick={() => alternarModalidade(m)}>{m === 'online' ? 'Online' : 'Presencial'}</button>)}</div>
        </div>
      </div>
      <div className="grade-horarios">
        <div className="gh-cab" />
        {[1, 2, 3, 4, 5, 6, 0].map((d) => <div key={d} className="gh-cab">{DIAS[d].slice(0, 3)}</div>)}
        {TODAS_HORAS.map((h) => (
          <div key={h} className="gh-linha">
            <div className="gh-hora">{h}</div>
            {[1, 2, 3, 4, 5, 6, 0].map((d) => {
              const on = disp.semana?.[d]?.includes(h)
              return <button key={d} className={'gh-cel' + (on ? ' on' : '')} onClick={() => alternar(d, h)} aria-label={`${DIAS[d]} ${h}`} />
            })}
          </div>
        ))}
      </div>
      <Alerta tipo="sucesso">{msg}</Alerta><Alerta tipo="erro">{erro}</Alerta>
      <button className="btn btn-primario" onClick={salvar}>Salvar horários</button>
    </div>
  )
}
