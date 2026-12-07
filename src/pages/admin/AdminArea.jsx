import { useEffect, useState } from 'react'
import { Routes, Route, Navigate, Link } from 'react-router-dom'
import { LayoutDashboard, Users, CalendarDays, Clock, Database, ShieldCheck, Sparkles, Hourglass, UserCheck, Stethoscope, CalendarCheck } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { api, hojeIso } from '../../services/api'
import { Shell, Carregando, Campo, Vazio, Cabecalho } from '../../components/ui'
import { Hoje, Agenda, Pacientes, Horarios, useUsuarios, useConsultas } from '../psicologa/equipe'
import { MODO_DEMO } from '../../config'
import { ASSISTENTE } from '../../services/assistente'

const ABAS = [
  { para: '/admin', rotulo: 'Visão geral', rotuloCurto: 'Geral', icone: LayoutDashboard, end: true },
  { para: '/admin/usuarios', rotulo: 'Usuários', icone: Users },
  { para: '/admin/agenda', rotulo: 'Agenda', icone: CalendarDays },
  { para: '/admin/horarios', rotulo: 'Horários', icone: Clock },
]

/** Seletor de psicóloga para o ADM ver a agenda de qualquer uma. */
function ComPsicologa({ children }) {
  const [lista, setLista] = useState(null)
  const [sel, setSel] = useState('')
  useEffect(() => { api.listPsychologists().then((l) => { setLista(l); setSel(l[0]?.uid || '') }) }, [])
  if (!lista) return <Carregando />
  if (!lista.length) return <div className="pagina"><Vazio icone={Stethoscope} titulo="Nenhuma psicóloga cadastrada" texto="Em Usuários, abra a ficha de uma conta e mude a permissão para Psicóloga." /></div>
  return (
    <>
      {lista.length > 1 && <div className="pagina larga seletor-psi"><Campo rotulo="Psicóloga"><select value={sel} onChange={(e) => setSel(e.target.value)}>{lista.map((p) => <option key={p.uid} value={p.uid}>{p.nome}</option>)}</select></Campo></div>}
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
  const futuras = consultas.filter((c) => c.data >= hoje && ['solicitado', 'confirmado'].includes(c.status)).length
  const cards = [
    [UserCheck, n((u) => u.role === 'paciente' && u.status === 'aprovado'), 'pacientes liberados'],
    [Hourglass, n((u) => u.status === 'pendente'), 'aguardando liberação', '/admin/usuarios'],
    [Stethoscope, n((u) => u.role === 'psicologa'), 'psicólogas'],
    [CalendarCheck, futuras, 'consultas futuras', '/admin/agenda'],
  ]
  return (
    <div className="pagina">
      <Cabecalho titulo="Painel do administrador" subtitulo={`Olá, ${usuario.nome.split(' ')[0]}. Acessos, permissões e agenda em um só lugar.`} />
      <div className="metricas">
        {cards.map(([I, v, r, para]) => {
          const corpo = <><span className="metrica-icone"><I size={20} /></span><div><strong>{v}</strong><span>{r}</span></div></>
          return para ? <Link key={r} to={para} className="metrica">{corpo}</Link> : <div key={r} className="metrica">{corpo}</div>
        })}
      </div>
      <div className="grade-2">
        <div className="cartao info-sistema">
          <h3><Database size={18} />Sistema</h3>
          <p><span>Banco de dados</span><strong>{MODO_DEMO ? 'Demonstração (local)' : 'Firebase (nuvem)'}</strong></p>
          <p><span>Assistente</span><strong>{ASSISTENTE.nome} · {MODO_DEMO ? 'respostas de teste' : ASSISTENTE.modelo}</strong></p>
          <p><span>Versão</span><strong>{__APP_VERSION__}</strong></p>
        </div>
        <div className="cartao info-sistema">
          <h3><ShieldCheck size={18} />Dar acesso à psicóloga</h3>
          <p className="texto-suave">A psicóloga cria a conta pelo cadastro normal. Depois, em <strong>Usuários</strong>, abra a ficha dela e mude a permissão para <strong>Psicóloga</strong>.</p>
          <h3><Sparkles size={18} />Treinar a assistente</h3>
          <p className="texto-suave">O jeito de atender da {ASSISTENTE.nome} fica no arquivo <code>src/services/assistente.js</code>.</p>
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
        <Route path="agenda" element={<ComPsicologa>{(id) => <Agenda psicologaId={id} />}</ComPsicologa>} />
        <Route path="horarios" element={<ComPsicologa>{(id) => <Horarios psicologaId={id} />}</ComPsicologa>} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </Shell>
  )
}
