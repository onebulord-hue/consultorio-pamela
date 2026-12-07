import { Routes, Route, Navigate } from 'react-router-dom'
import { Sun, CalendarDays, Users, Clock } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { Shell } from '../../components/ui'
import { Hoje, Agenda, Pacientes, Horarios } from './equipe'

const ABAS = [
  { para: '/psicologa', rotulo: 'Hoje', icone: Sun, end: true },
  { para: '/psicologa/agenda', rotulo: 'Agenda', icone: CalendarDays },
  { para: '/psicologa/pacientes', rotulo: 'Pacientes', icone: Users },
  { para: '/psicologa/horarios', rotulo: 'Horários', icone: Clock },
]

export default function PsicologaArea() {
  const { usuario } = useAuth()
  const id = usuario.uid
  return (
    <Shell abas={ABAS}>
      <Routes>
        <Route index element={<Hoje psicologaId={id} nome={usuario.nome} />} />
        <Route path="agenda" element={<Agenda psicologaId={id} />} />
        <Route path="pacientes" element={<Pacientes />} />
        <Route path="horarios" element={<Horarios psicologaId={id} />} />
        <Route path="*" element={<Navigate to="/psicologa" replace />} />
      </Routes>
    </Shell>
  )
}
