// Validações de cadastro compartilhadas entre site e aplicativo.

export const somenteDigitos = (v = '') => String(v).replace(/\D/g, '')

/**
 * Valida o CPF pelos dígitos verificadores (algoritmo oficial da Receita).
 * Isso garante que o número é matematicamente válido. Confirmar que ele
 * pertence de fato à pessoa exige consulta paga a um serviço autorizado
 * (ex.: Serpro / Datavalid) — fica preparado em `verificarCpfNaReceita`.
 */
export function cpfValido(cpf) {
  const d = somenteDigitos(cpf)
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false
  const calc = (n) => {
    let soma = 0
    for (let i = 0; i < n; i++) soma += Number(d[i]) * (n + 1 - i)
    const resto = (soma * 10) % 11
    return resto === 10 ? 0 : resto
  }
  return calc(9) === Number(d[9]) && calc(10) === Number(d[10])
}

export function formatarCpf(v) {
  const d = somenteDigitos(v).slice(0, 11)
  return d
    .replace(/^(\d{3})(\d)/, '$1.$2')
    .replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d)/, '.$1-$2')
}

export function formatarTelefone(v) {
  const d = somenteDigitos(v).slice(0, 11)
  if (d.length <= 2) return d
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
}

/** Celular brasileiro: DDD válido + 9 dígitos começando com 9. */
export function celularValido(v) {
  const d = somenteDigitos(v)
  return d.length === 11 && Number(d.slice(0, 2)) >= 11 && d[2] === '9'
}

export const telefoneE164 = (v) => `+55${somenteDigitos(v)}`

export const emailValido = (v = '') => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim())

export function idadeEmAnos(dataIso) {
  if (!dataIso) return 0
  const n = new Date(dataIso + 'T00:00:00')
  const h = new Date()
  let idade = h.getFullYear() - n.getFullYear()
  const m = h.getMonth() - n.getMonth()
  if (m < 0 || (m === 0 && h.getDate() < n.getDate())) idade--
  return idade
}

/** Ponto de extensão: consulta real do CPF (Serpro Datavalid / similar) — a fazer no servidor. */
export async function verificarCpfNaReceita(/* cpf, nome, nascimento */) {
  return { verificado: false, motivo: 'Consulta à Receita ainda não ativada' }
}
