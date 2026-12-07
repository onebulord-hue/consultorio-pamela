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
export function horariosLivres(disp, ocupados, dias = 21) {
  const ocupado = new Set(ocupados.map((o) => `${o.data} ${o.hora}`))
  const agora = new Date()
  const res = []
  for (let i = 0; i < dias; i++) {
    const d = new Date(); d.setDate(d.getDate() + i)
    const iso = isoData(d)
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
  solicitado: { rotulo: 'Aguardando confirmação', cor: 'amarelo' },
  confirmado: { rotulo: 'Confirmada', cor: 'verde' },
  realizado: { rotulo: 'Realizada', cor: 'cinza' },
  cancelado: { rotulo: 'Cancelada', cor: 'vermelho' },
  faltou: { rotulo: 'Não compareceu', cor: 'vermelho' },
}
