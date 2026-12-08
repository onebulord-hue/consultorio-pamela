// Trava contra quem fica testando senhas (força bruta) e contra cadastros em massa.
//
// Três camadas:
//  1. Firebase/Google: já bloqueia por IP quem erra demais (erro "too-many-requests").
//  2. Conta: cada senha errada soma 1 no banco (coleção "tentativas", por dia e por conta).
//     Com 15 erros no mesmo dia a conta trava até o dia seguinte, em qualquer aparelho, e o ADM
//     recebe o alerta no painel (pode liberar antes).
//  3. Aparelho: espera crescente a partir do 3º erro e, com 20 erros no dia, o aparelho trava.
//
// O e-mail não vai para o banco: só um código (hash) e uma versão mascarada (pa•••@gmail.com).
import { api } from './api'

export const LIMITE_CONTA = 15      // erros no dia → conta travada
export const AVISO_CONTA = 10       // a partir daqui mostra "faltam X tentativas"
export const LIMITE_APARELHO = 20   // erros no dia neste aparelho → aparelho travado
export const LIMITE_CADASTROS = 3   // contas criadas por dia neste aparelho

/** Dia em UTC no formato 20261208 (o mesmo que as regras do banco calculam). */
export const diaHoje = (t = Date.now()) => {
  const d = new Date(t)
  return d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate()
}

/** Código da conta: SHA-256 do e-mail (com sal), 32 caracteres. */
export async function codigoConta(email) {
  const txt = 'pamela-seg-v1:' + email.trim().toLowerCase()
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(txt))
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 32)
}

export function mascararEmail(email) {
  const [u = '', d = ''] = email.trim().toLowerCase().split('@')
  return (u.slice(0, 2) + '•••@' + d).slice(0, 80)
}

// ---------------- registro local (este aparelho) ----------------
const CHAVE = 'seg_login'
function lerLocal() {
  try {
    const s = JSON.parse(localStorage.getItem(CHAVE) || 'null')
    if (s && s.dia === diaHoje()) return s
  } catch { /* ignora */ }
  return { dia: diaHoje(), total: 0, contas: {}, proximaEm: 0 }
}
const gravarLocal = (s) => { try { localStorage.setItem(CHAVE, JSON.stringify(s)) } catch { /* sem armazenamento */ } }

/** Espera depois de errar: 3º erro 5 s, 4º 10 s, 5º 20 s… até 5 min. */
const espera = (falhas) => (falhas < 3 ? 0 : Math.min(5000 * 2 ** (falhas - 3), 300000))

export function estadoAparelho() {
  const s = lerLocal()
  return { travado: s.total >= LIMITE_APARELHO, esperarAte: s.proximaEm || 0 }
}

/** Antes de tentar entrar: diz se pode e quantos erros a conta já tem hoje. */
export async function verificarAntes(email) {
  const s = lerLocal()
  if (s.total >= LIMITE_APARELHO) return { ok: false, motivo: 'aparelho' }
  if (Date.now() < (s.proximaEm || 0)) return { ok: false, motivo: 'espera', ate: s.proximaEm }
  const conta = await codigoConta(email)
  // Vale o número do banco (assim, quando o ADM libera, a conta volta a funcionar em todo lugar);
  // sem conexão com o banco, vale o que este aparelho anotou.
  let falhas = s.contas[conta] || 0
  try { falhas = await api.falhasDeLogin(diaHoje(), conta) } catch { /* sem conexão */ }
  if (falhas >= LIMITE_CONTA) return { ok: false, motivo: 'conta', conta }
  return { ok: true, conta, falhas }
}

/** Depois de uma senha errada: soma no aparelho e no banco. Devolve o total da conta hoje. */
export async function registrarFalha(email, conta) {
  const s = lerLocal()
  s.total += 1
  s.contas[conta] = (s.contas[conta] || 0) + 1
  s.proximaEm = Date.now() + espera(s.contas[conta])
  gravarLocal(s)
  try { return await api.registrarFalhaLogin({ dia: diaHoje(), conta, email: mascararEmail(email) }) } catch { return s.contas[conta] }
}

/** Entrou certo: zera a espera deste aparelho para a conta (o histórico no banco continua). */
export function registrarSucesso(conta) {
  const s = lerLocal()
  delete s.contas[conta]
  s.proximaEm = 0
  gravarLocal(s)
}

// ---------------- cadastro ----------------
const CHAVE_CAD = 'seg_cadastro'
export function podeCadastrar() {
  try {
    const s = JSON.parse(localStorage.getItem(CHAVE_CAD) || 'null')
    return !(s && s.dia === diaHoje() && s.n >= LIMITE_CADASTROS)
  } catch { return true }
}
export function contarCadastro() {
  try {
    const s = JSON.parse(localStorage.getItem(CHAVE_CAD) || 'null')
    const n = s && s.dia === diaHoje() ? s.n + 1 : 1
    localStorage.setItem(CHAVE_CAD, JSON.stringify({ dia: diaHoje(), n }))
  } catch { /* sem armazenamento */ }
}
