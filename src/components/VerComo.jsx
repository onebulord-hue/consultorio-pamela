// Seletor "Ver como" do administrador: alterna entre as telas do ADM, da psicóloga e do
// paciente (inclusive os estados do paciente) para acompanhar o visual de cada tipo de usuário.
import { useSyncExternalStore } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Eye, ChevronDown } from 'lucide-react'
import { ROTAS, areaDoCaminho } from '../config'

// Escolhas da pré-visualização (ficam só nesta aba do navegador)
const ouvintes = new Set()
const ler = (k, padrao) => { try { return sessionStorage.getItem('previa_' + k) || padrao } catch { return padrao } }
const estado = { paciente: ler('paciente', 'normal'), psicologa: ler('psicologa', '') }
function mudar(k, v) {
  estado[k] = v
  try { sessionStorage.setItem('previa_' + k, v) } catch { /* sem armazenamento */ }
  ouvintes.forEach((f) => f())
}
const assinar = (f) => { ouvintes.add(f); return () => ouvintes.delete(f) }

/** Estado simulado da tela do paciente: 'normal' | 'verificacao' | 'analise'. */
export const usePreviaPaciente = () => useSyncExternalStore(assinar, () => estado.paciente)
/** Psicóloga cuja agenda o ADM está vendo na tela da psicóloga. */
export const usePreviaPsicologa = () => [useSyncExternalStore(assinar, () => estado.psicologa), (v) => mudar('psicologa', v)]

const OPCOES = [
  ['admin', 'Administrador'],
  ['psicologa', 'Psicóloga'],
  ['paciente:normal', 'Paciente'],
  ['paciente:verificacao', 'Paciente · confirmar e-mail'],
  ['paciente:analise', 'Paciente · cadastro em análise'],
]

export const areaAtual = (pathname) => areaDoCaminho(pathname) || 'admin'

export function VerComo({ compacto }) {
  const { pathname } = useLocation()
  const nav = useNavigate()
  const area = areaAtual(pathname)
  const previa = usePreviaPaciente()
  const valor = area === 'paciente' ? `paciente:${previa}` : area
  const escolher = (v) => {
    const [a, sub] = v.split(':')
    if (a === 'paciente') mudar('paciente', sub)
    nav(ROTAS[a])
  }
  return (
    <label className={'ver-como' + (compacto ? ' compacto' : '')} title="Ver o sistema como cada tipo de usuário">
      <Eye size={compacto ? 15 : 16} />
      {!compacto && <span className="ver-como-rotulo">Ver como</span>}
      <select value={valor} onChange={(e) => escolher(e.target.value)} aria-label="Ver como">
        {OPCOES.map(([v, r]) => <option key={v} value={v}>{r}</option>)}
      </select>
      <ChevronDown size={15} className="ver-como-seta" />
    </label>
  )
}
