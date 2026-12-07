import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { Shell } from '../../components/ui'
import { Hoje, Agenda, Pacientes, Horarios } from './equipe'

const ABAS = [
  { para: '/psicologa', rotulo: 'Hoje', icone: '☀', end: true },
  { para: '/psicologa/agenda', rotulo: 'Agenda', icone: '▦' },
  { para: '/psicologa/pacientes', rotulo: 'Pacientes', icone: '☺' },
  { para: '/psicologa/horarios', rotulo: 'Horários', icone: '◷' },
]

export default function PsicologaArea() {
  const { usuario } = useAuth()
  // ADM que abre esta área vê a agenda da primeira psicóloga pelo painel ADM; aqui usa o próprio uid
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
