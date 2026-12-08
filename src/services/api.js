// Ponto único de acesso aos dados. Site e app importam daqui.
import { MODO_DEMO } from '../config'
import { demoBackend } from './demoBackend'

let backend = demoBackend
if (!MODO_DEMO) backend = (await import('./firebaseBackend')).firebaseBackend

export const api = backend

// ---------- utilidades de agenda ----------
export const hojeIso = () => isoData(new Date())
export function isoData(d) {
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}
export const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']
export function dataLonga(iso) {
  const d = new Date(iso + 'T00:00:00')
  return d.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' })
}
export const dataCurta = (iso) => new Date(iso + 'T00:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })

/** Gera os horários livres dos próximos `dias` dias a partir da disponibilidade semanal. */
export function horariosLivres(disp, ocupados, dias = 45) {
  const ocupado = new Set(ocupados.map((o) => `${o.data} ${o.hora}`))
  const bloqueados = new Set(disp.bloqueios || [])
  const agora = new Date()
  const res = []
  for (let i = 0; i < dias; i++) {
    const d = new Date(); d.setDate(d.getDate() + i)
    const iso = isoData(d)
    if (bloqueados.has(iso)) continue
    const horas = (disp.semana?.[d.getDay()] || []).filter((h) => {
      if (ocupado.has(`${iso} ${h}`)) return false
      const [hh, mm] = h.split(':').map(Number)
      const quando = new Date(d); quando.setHours(hh, mm, 0, 0)
      return quando.getTime() - agora.getTime() > 2 * 3600 * 1000 // mínimo 2h de antecedência
    })
    if (horas.length) res.push({ data: iso, horas })
  }
  return res
}

export const STATUS_CONSULTA = {
  solicitado: { rotulo: 'Aguardando', cor: 'amarelo' },
  confirmado: { rotulo: 'Confirmada', cor: 'verde' },
  realizado: { rotulo: 'Realizada', cor: 'azul' },
  cancelado: { rotulo: 'Cancelada', cor: 'vermelho' },
  faltou: { rotulo: 'Faltou', cor: 'vermelho' },
}

// ---------- calendário ----------
export const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
export const deIso = (iso) => new Date(iso + 'T00:00:00')
export const somarDias = (iso, n) => { const d = deIso(iso); d.setDate(d.getDate() + n); return isoData(d) }
/** Segunda-feira da semana da data. */
export const inicioSemana = (iso) => { const d = deIso(iso); const dow = (d.getDay() + 6) % 7; d.setDate(d.getDate() - dow); return isoData(d) }
export const diasDaSemana = (iso) => Array.from({ length: 7 }, (_, i) => somarDias(inicioSemana(iso), i))
/** Grade do mês (semanas começando na segunda), com dias de fora do mês. */
export function gradeMes(ano, mes) {
  const primeiro = isoData(new Date(ano, mes, 1))
  const inicio = inicioSemana(primeiro)
  return Array.from({ length: 42 }, (_, i) => somarDias(inicio, i))
}
export const periodo = (h) => { const n = Number(h.slice(0, 2)); return n < 12 ? 'Manhã' : n < 18 ? 'Tarde' : 'Noite' }
export const minutosAte = (iso, hora) => Math.round((new Date(`${iso}T${hora}:00`) - new Date()) / 60000)
export function emQuanto(iso, hora) {
  const m = minutosAte(iso, hora)
  if (m < 0) return m > -60 ? 'agora' : 'passou'
  if (m < 60) return `em ${m} min`
  if (m < 24 * 60) return `em ${Math.round(m / 60)} h`
  const d = Math.round(m / 1440)
  return d === 1 ? 'amanhã' : `em ${d} dias`
}
export const fimSessao = (hora, min = 50) => { const [h, m] = hora.split(':').map(Number); const t = h * 60 + m + min; return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}` }

// ---------- chat e videochamada ----------
export const idConversa = (pacienteId, psicologaId) => `${pacienteId}_${psicologaId}`

/** Minutos antes do início em que o botão "Entrar na chamada" aparece. */
export const ANTECEDENCIA = { paciente: 5, psicologa: 10 }
/** Depois do fim da sessão, a sala ainda fica aberta por este tempo (atrasos). */
const TOLERANCIA_FIM_MIN = 30

/** Horários da sala de uma consulta online, do ponto de vista de quem vai entrar. */
export function janelaChamada(c, papel, agora = Date.now()) {
  const inicio = new Date(`${c.data}T${c.hora}:00`).getTime()
  const fim = inicio + (c.duracaoMin || 50) * 60000
  const abre = inicio - (ANTECEDENCIA[papel] ?? 5) * 60000
  const fecha = fim + TOLERANCIA_FIM_MIN * 60000
  const online = c.modalidade !== 'presencial'
  return {
    inicio, fim, abre, fecha, online,
    aberta: online && c.status === 'confirmado' && agora >= abre && agora <= fecha,
    emAndamento: agora >= inicio && agora <= fim,
    passou: agora > fecha,
  }
}

export const horaDe = (msOuData) => new Date(msOuData).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
