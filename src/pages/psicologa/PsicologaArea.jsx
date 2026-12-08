import { useEffect, useState } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { Sun, CalendarDays, Users, Clock, MessageCircle } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { api } from '../../services/api'
import { Shell, Carregando } from '../../components/ui'
import { Conversas, useConversas } from '../../components/Conversas'
import { usePreviaPsicologa } from '../../components/VerComo'
import { Hoje, Agenda, Pacientes, Horarios } from './equipe'
import { ROTAS } from '../../config'

const R = ROTAS.psicologa

export default function PsicologaArea() {
  const { usuario } = useAuth()
  const ehAdmin = usuario.role === 'admin'
  const { naoLidas } = useConversas({ avisar: true })
  const [psicologas, setPsicologas] = useState(null)
  const [escolhida, escolher] = usePreviaPsicologa()
  useEffect(() => { if (ehAdmin) api.listPsychologists().then(setPsicologas).catch(() => setPsicologas([])) }, [ehAdmin])

  const abas = [
    { para: R, rotulo: 'Hoje', icone: Sun, end: true },
    { para: R + '/agenda', rotulo: 'Agenda', icone: CalendarDays },
    { para: R + '/conversas', rotulo: 'Conversas', rotuloCurto: 'Chat', icone: MessageCircle, badge: naoLidas },
    { para: R + '/pacientes', rotulo: 'Pacientes', icone: Users },
    { para: R + '/horarios', rotulo: 'Horários', icone: Clock },
  ]
  if (ehAdmin && !psicologas) return <Shell abas={abas}><Carregando /></Shell>

  // O ADM vê a agenda de uma psicóloga cadastrada (as conversas são sempre as dele: o chat é sigiloso)
  const vista = ehAdmin ? (psicologas.find((p) => p.uid === escolhida) || psicologas[0]) : null
  const id = vista?.uid || usuario.uid
  const nome = vista?.nome || usuario.nome
  const previa = ehAdmin && psicologas.length > 0 && (
    <select value={id} onChange={(e) => escolher(e.target.value)} aria-label="Agenda de qual psicóloga">
      {psicologas.map((p) => <option key={p.uid} value={p.uid}>Agenda de {p.nome}</option>)}
    </select>
  )

  return (
    <Shell abas={abas} previa={previa}>
      <Routes>
        <Route index element={<Hoje psicologaId={id} nome={nome} />} />
        <Route path="agenda" element={<Agenda psicologaId={id} />} />
        <Route path="conversas/*" element={<Conversas papel="psicologa" base={R + '/conversas'} />} />
        <Route path="pacientes" element={<Pacientes podeConversar />} />
        <Route path="horarios" element={<Horarios psicologaId={id} />} />
        <Route path="*" element={<Navigate to={R} replace />} />
      </Routes>
    </Shell>
  )
}
