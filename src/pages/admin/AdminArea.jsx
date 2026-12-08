import { useEffect, useState } from 'react'
import { Routes, Route, Navigate, Link } from 'react-router-dom'
import { LayoutDashboard, Users, CalendarDays, Clock, Database, ShieldCheck, Sparkles, Hourglass, UserCheck, Stethoscope, CalendarCheck, ShieldAlert, LockKeyhole } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { api, hojeIso } from '../../services/api'
import { Shell, Carregando, Campo, Vazio, Cabecalho, useFeedback } from '../../components/ui'
import { Hoje, Agenda, Pacientes, Horarios, useUsuarios, useConsultas } from '../psicologa/equipe'
import { MODO_DEMO, ROTAS } from '../../config'
import { diaHoje, LIMITE_CONTA, AVISO_CONTA } from '../../services/seguranca'
import { ASSISTENTE } from '../../services/assistente'

const R = ROTAS.admin
const abasAdm = (alertas) => [
  { para: R, rotulo: 'Visão geral', rotuloCurto: 'Geral', icone: LayoutDashboard, end: true, badge: alertas },
  { para: `${R}/usuarios`, rotulo: 'Usuários', icone: Users },
  { para: `${R}/agenda`, rotulo: 'Agenda', icone: CalendarDays },
  { para: `${R}/horarios`, rotulo: 'Horários', icone: Clock },
]

/** Tentativas de senha erradas de hoje (ao vivo), da mais grave para a menos grave. */
function useTentativasHoje() {
  const [lista, setLista] = useState(null)
  useEffect(() => api.watchTentativas(diaHoje(), (l) => setLista([...l].sort((a, b) => b.falhas - a.falhas)), () => setLista([])), [])
  return lista
}

function PainelSeguranca({ tentativas }) {
  const { confirmar, toast } = useFeedback()
  const travadas = tentativas.filter((t) => t.falhas >= LIMITE_CONTA)
  const liberar = async (t) => {
    if (!(await confirmar({ titulo: 'Liberar esta conta?', texto: `${t.email} volta a poder tentar entrar hoje. Faça isso só se a própria pessoa pediu.`, confirmar: 'Liberar' }))) return
    try { await api.liberarTentativas(t.id); toast('Conta liberada.') } catch (e) { toast(e.message, 'erro') }
  }
  return (
    <div className={'cartao seguranca' + (travadas.length ? ' em-alerta' : '')}>
      <h3>{travadas.length ? <ShieldAlert size={18} /> : <ShieldCheck size={18} />}Segurança de acesso · hoje</h3>
      {!tentativas.length && <p className="texto-suave">Nenhuma tentativa de senha errada hoje.</p>}
      {tentativas.length > 0 && (
        <ul className="seg-lista">
          {tentativas.map((t) => {
            const nivel = t.falhas >= LIMITE_CONTA ? 'travada' : t.falhas >= AVISO_CONTA ? 'suspeita' : 'normal'
            return (
              <li key={t.id} className={'seg-item ' + nivel}>
                <span className="seg-icone">{nivel === 'travada' ? <LockKeyhole size={16} /> : <ShieldAlert size={16} />}</span>
                <span className="seg-texto">
                  <strong>{t.email}</strong>
                  <small>{t.falhas} senha(s) errada(s){t.ultimaEm ? ` · última às ${new Date(t.ultimaEm).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : ''}</small>
                </span>
                <span className={'seg-selo ' + nivel}>{nivel === 'travada' ? 'Travada' : nivel === 'suspeita' ? 'Suspeita' : 'Erros'}</span>
                {nivel === 'travada' && <button className="btn btn-fantasma btn-pequeno" onClick={() => liberar(t)}>Liberar</button>}
              </li>
            )
          })}
        </ul>
      )}
      <p className="seg-nota">Com {LIMITE_CONTA} senhas erradas no mesmo dia, a conta trava até o dia seguinte em qualquer aparelho. O e-mail aparece mascarado.</p>
    </div>
  )
}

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

function VisaoGeral({ tentativas }) {
  const { usuario } = useAuth()
  const { lista: usuarios } = useUsuarios()
  const { lista: consultas } = useConsultas()
  if (!usuarios || !consultas) return <Carregando />
  const travadas = (tentativas || []).filter((t) => t.falhas >= LIMITE_CONTA).length
  const hoje = hojeIso()
  const n = (f) => usuarios.filter(f).length
  const futuras = consultas.filter((c) => c.data >= hoje && ['solicitado', 'confirmado'].includes(c.status)).length
  const cards = [
    [UserCheck, n((u) => u.role === 'paciente' && u.status === 'aprovado'), 'pacientes liberados'],
    [Hourglass, n((u) => u.status === 'pendente'), 'aguardando liberação', `${R}/usuarios`],
    [Stethoscope, n((u) => u.role === 'psicologa'), 'psicólogas'],
    [CalendarCheck, futuras, 'consultas futuras', `${R}/agenda`],
  ]
  return (
    <div className="pagina">
      <Cabecalho titulo="Painel do administrador" subtitulo={`Olá, ${usuario.nome.split(' ')[0]}. Acessos, permissões e agenda em um só lugar.`} />
      {travadas > 0 && (
        <div className="alerta alerta-erro alerta-seguranca"><ShieldAlert size={18} />
          <span><strong>Alerta de segurança:</strong> {travadas} conta(s) receberam {LIMITE_CONTA} ou mais tentativas de senha erradas hoje e foram travadas até amanhã. Veja abaixo.</span>
        </div>
      )}
      <div className="metricas">
        {cards.map(([I, v, r, para]) => {
          const corpo = <><span className="metrica-icone"><I size={20} /></span><div><strong>{v}</strong><span>{r}</span></div></>
          return para ? <Link key={r} to={para} className="metrica">{corpo}</Link> : <div key={r} className="metrica">{corpo}</div>
        })}
      </div>
      {tentativas && <PainelSeguranca tentativas={tentativas} />}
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
  const tentativas = useTentativasHoje()
  const alertas = (tentativas || []).filter((t) => t.falhas >= LIMITE_CONTA).length
  return (
    <Shell abas={abasAdm(alertas)}>
      <Routes>
        <Route index element={<VisaoGeral tentativas={tentativas} />} />
        <Route path="usuarios" element={<Pacientes podeMudarPapel />} />
        <Route path="agenda" element={<ComPsicologa>{(id) => <Agenda psicologaId={id} />}</ComPsicologa>} />
        <Route path="horarios" element={<ComPsicologa>{(id) => <Horarios psicologaId={id} />}</ComPsicologa>} />
        <Route path="*" element={<Navigate to={R} replace />} />
      </Routes>
    </Shell>
  )
}
