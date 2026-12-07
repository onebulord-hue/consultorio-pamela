import { useEffect, useState } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { api, hojeIso } from '../../services/api'
import { Shell, Carregando, Campo, Vazio } from '../../components/ui'
import { Hoje, Agenda, Pacientes, Horarios, useUsuarios, useConsultas } from '../psicologa/equipe'
import { MODO_DEMO } from '../../config'

const ABAS = [
  { para: '/admin', rotulo: 'Visão geral', icone: '◉', end: true },
  { para: '/admin/usuarios', rotulo: 'Usuários', icone: '☺' },
  { para: '/admin/agenda', rotulo: 'Agenda', icone: '▦' },
  { para: '/admin/horarios', rotulo: 'Horários', icone: '◷' },
]

/** Seletor de psicóloga para o ADM ver a agenda de qualquer uma. */
function ComPsicologa({ children }) {
  const [lista, setLista] = useState(null)
  const [sel, setSel] = useState('')
  useEffect(() => { api.listPsychologists().then((l) => { setLista(l); setSel(l[0]?.uid || '') }) }, [])
  if (!lista) return <Carregando />
  if (!lista.length) return <div className="pagina"><Vazio titulo="Nenhuma psicóloga cadastrada" texto="Em Usuários, mude o papel de uma conta para Psicóloga." /></div>
  return (
    <>
      {lista.length > 1 && <div className="pagina-topo"><Campo rotulo="Psicóloga"><select value={sel} onChange={(e) => setSel(e.target.value)}>{lista.map((p) => <option key={p.uid} value={p.uid}>{p.nome}</option>)}</select></Campo></div>}
      {children(sel, lista.find((p) => p.uid === sel)?.nome)}
    </>
  )
}

function VisaoGeral() {
  const { usuario } = useAuth()
  const { lista: usuarios } = useUsuarios()
  const { lista: consultas } = useConsultas()
  if (!usuarios || !consultas) return <Carregando />
  const hoje = hojeIso()
  const n = (f) => usuarios.filter(f).length
  return (
    <div className="pagina">
      <h1>Painel do administrador</h1>
      <p className="texto-suave">Olá, {usuario.nome.split(' ')[0]}. Aqui você controla acessos, permissões e toda a agenda.</p>
      <div className="metricas">
        <div className="metrica"><strong>{n((u) => u.role === 'paciente' && u.status === 'aprovado')}</strong><span>pacientes liberados</span></div>
        <div className="metrica"><strong>{n((u) => u.status === 'pendente')}</strong><span>aguardando liberação</span></div>
        <div className="metrica"><strong>{n((u) => u.role === 'psicologa')}</strong><span>psicólogas</span></div>
        <div className="metrica"><strong>{consultas.filter((c) => c.data >= hoje && ['solicitado', 'confirmado'].includes(c.status)).length}</strong><span>consultas futuras</span></div>
      </div>
      <div className="grade-2">
        <div className="cartao">
          <h3>Sistema</h3>
          <p>Banco de dados: <strong>{MODO_DEMO ? 'Demonstração (local)' : 'Firebase (nuvem)'}</strong></p>
          <p>Versão: <strong>{__APP_VERSION__}</strong></p>
        </div>
        <div className="cartao">
          <h3>Como dar acesso à psicóloga</h3>
          <p>A psicóloga cria a conta pelo cadastro normal. Depois, em <strong>Usuários</strong>, abra a conta dela e mude o papel para <strong>Psicóloga</strong>.</p>
        </div>
      </div>
    </div>
  )
}

export default function AdminArea() {
  return (
    <Shell abas={ABAS}>
      <Routes>
        <Route index element={<VisaoGeral />} />
        <Route path="usuarios" element={<Pacientes podeMudarPapel />} />
        <Route path="agenda" element={<ComPsicologa>{(id, nome) => <><Hoje psicologaId={id} nome={nome} /><Agenda psicologaId={id} /></>}</ComPsicologa>} />
        <Route path="horarios" element={<ComPsicologa>{(id) => <Horarios psicologaId={id} />}</ComPsicologa>} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </Shell>
  )
}
