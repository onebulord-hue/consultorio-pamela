// Backend de DEMONSTRAÇÃO: mesma interface do firebaseBackend, mas guarda tudo
// no localStorage deste navegador. Serve para testar o fluxo sem nuvem.
import { ROLES, STATUS } from '../config'

const KEY = 'consultorio_demo_db_v2'
const SESSION = 'consultorio_demo_session'
const listeners = new Set()

function seed() {
  const agora = new Date().toISOString()
  const base = (uid, nome, email, role, status) => ({
    uid, nome, email, role, status, senha: '123456', cpf: '', telefone: '11999999999',
    emailVerificado: true, telefoneVerificado: true, criadoEm: agora,
  })
  const semana = { 1: ['09:00', '10:00', '11:00', '14:00', '15:00', '16:00'], 2: ['09:00', '10:00', '14:00', '15:00'],
    3: ['09:00', '10:00', '11:00', '14:00', '15:00', '16:00'], 4: ['14:00', '15:00', '16:00', '17:00'], 5: ['09:00', '10:00', '11:00'] }
  return {
    users: {
      'u-admin': base('u-admin', 'Administrador', 'admin@demo.com', ROLES.ADMIN, STATUS.APROVADO),
      'u-pamela': base('u-pamela', 'Pamela', 'pamela@demo.com', ROLES.PSICOLOGA, STATUS.APROVADO),
      'u-pac': { ...base('u-pac', 'Paciente Exemplo', 'paciente@demo.com', ROLES.PACIENTE, STATUS.APROVADO), cpf: '52998224725' },
      'u-novo': { ...base('u-novo', 'Novo Paciente', 'novo@demo.com', ROLES.PACIENTE, STATUS.PENDENTE), cpf: '11144477735' },
    },
    cpfs: { '52998224725': 'u-pac', '11144477735': 'u-novo' },
    availability: { 'u-pamela': { semana, duracaoMin: 50, modalidades: ['online', 'presencial'], bloqueios: [] } },
    appointments: exemplos(semana),
  }
}

// Consultas de exemplo espalhadas por esta semana e a próxima
function exemplos(semana) {
  const nomes = ['Paciente Exemplo', 'Ana Souza', 'Bruno Lima', 'Carla Mendes', 'Diego Rocha', 'Elisa Prado', 'Fábio Nunes']
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  const res = {}
  let k = 0
  for (let i = -3; i <= 10; i++) {
    const d = new Date(); d.setDate(d.getDate() + i)
    const horas = semana[d.getDay()] || []
    horas.forEach((h, j) => {
      if ((i * 7 + j * 3) % 5 > 1) return
      const nome = nomes[k++ % nomes.length]
      const data = iso(d)
      const passada = i < 0
      const status = passada ? (k % 6 === 0 ? 'faltou' : 'realizado') : (i > 1 && k % 3 === 0 ? 'solicitado' : 'confirmado')
      const id = `u-pamela_${data}_${h.replace(':', '')}`
      res[id] = { id, psicologaId: 'u-pamela', data, hora: h, modalidade: k % 3 ? 'online' : 'presencial', duracaoMin: 50,
        pacienteId: nome === 'Paciente Exemplo' ? 'u-pac' : 'u-ex' + (k % nomes.length), pacienteNome: nome, pacienteTelefone: '11987654321',
        observacao: status === 'solicitado' && k % 2 ? 'Gostaria de conversar sobre ansiedade no trabalho.' : '', status, criadoEm: new Date().toISOString() }
    })
  }
  return res
}

const load = () => {
  try { return JSON.parse(localStorage.getItem(KEY)) || seed() } catch { return seed() }
}
let db = load()
const save = () => { localStorage.setItem(KEY, JSON.stringify(db)); emit() }
const wait = (ms = 150) => new Promise((r) => setTimeout(r, ms))
const semSenha = (u) => { if (!u) return null; const { senha, ...rest } = u; return rest }
const atual = () => semSenha(db.users[localStorage.getItem(SESSION)])
function emit() { const u = atual(); listeners.forEach((cb) => cb(u)) }
function exigir() { const u = atual(); if (!u) throw new Error('Faça login novamente.'); return u }
const ehEquipe = (u) => u.role === ROLES.ADMIN || u.role === ROLES.PSICOLOGA

let codigoTelefone = null

export const demoBackend = {
  modo: 'demo',

  onAuth(cb) { listeners.add(cb); cb(atual()); return () => listeners.delete(cb) },

  async signIn(email, senha) {
    await wait()
    const u = Object.values(db.users).find((x) => x.email.toLowerCase() === email.trim().toLowerCase())
    if (!u || u.senha !== senha) throw new Error('E-mail ou senha incorretos.')
    localStorage.setItem(SESSION, u.uid); emit()
  },

  async signOut() { localStorage.removeItem(SESSION); emit() },

  async resetPassword() { await wait(); return true },

  async signUp(d) {
    await wait()
    if (Object.values(db.users).some((x) => x.email.toLowerCase() === d.email.toLowerCase()))
      throw new Error('Já existe uma conta com este e-mail.')
    if (db.cpfs[d.cpf]) throw new Error('Este CPF já está cadastrado. Use "Esqueci a senha" para recuperar o acesso.')
    const uid = 'u-' + Math.random().toString(36).slice(2, 10)
    const { senha, ...perfil } = d
    db.users[uid] = { ...perfil, uid, senha, role: ROLES.PACIENTE, status: STATUS.PENDENTE,
      emailVerificado: false, telefoneVerificado: false, criadoEm: new Date().toISOString() }
    db.cpfs[d.cpf] = uid
    localStorage.setItem(SESSION, uid); save()
  },

  async sendEmailVerification() { await wait(); return { demo: true } },
  async checkEmailVerified() {
    const u = exigir(); db.users[u.uid].emailVerificado = true; save(); return true
  },

  async startPhoneVerification(/* telefoneE164 */) {
    await wait()
    codigoTelefone = String(Math.floor(100000 + Math.random() * 900000))
    return { codigoDemo: codigoTelefone }
  },
  async confirmPhoneCode(codigo) {
    await wait()
    if (!codigoTelefone || codigo.trim() !== codigoTelefone) throw new Error('Código incorreto.')
    const u = exigir(); db.users[u.uid].telefoneVerificado = true; codigoTelefone = null; save()
  },

  async updateMyProfile(patch) {
    const u = exigir()
    const permitido = ['nome', 'nascimento', 'endereco', 'contatoEmergencia', 'telefone']
    const limpo = Object.fromEntries(Object.entries(patch).filter(([k]) => permitido.includes(k)))
    if (limpo.telefone && limpo.telefone !== db.users[u.uid].telefone) limpo.telefoneVerificado = false
    Object.assign(db.users[u.uid], limpo); save()
  },

  async listUsers() {
    const u = exigir(); if (!ehEquipe(u)) throw new Error('Sem permissão.')
    await wait(); return Object.values(db.users).map(semSenha)
  },

  async setUserAccess(uid, { role, status }) {
    const u = exigir()
    if (role && u.role !== ROLES.ADMIN) throw new Error('Só o administrador muda papéis.')
    if (!ehEquipe(u)) throw new Error('Sem permissão.')
    if (role) db.users[uid].role = role
    if (status) db.users[uid].status = status
    save()
  },

  async listPsychologists() {
    return Object.values(db.users).filter((x) => x.role === ROLES.PSICOLOGA && x.status === STATUS.APROVADO)
      .map((x) => ({ uid: x.uid, nome: x.nome }))
  },

  async getAvailability(psyId) { return db.availability[psyId] || { semana: {}, duracaoMin: 50, modalidades: ['online'] } },
  async setAvailability(psyId, data) { exigir(); db.availability[psyId] = data; save() },

  async listBusy(psyId) {
    return Object.values(db.appointments)
      .filter((a) => a.psicologaId === psyId && a.status !== 'cancelado')
      .map((a) => ({ data: a.data, hora: a.hora }))
  },

  async createAppointment(a) {
    const u = exigir()
    if (u.status !== STATUS.APROVADO) throw new Error('Seu cadastro ainda não foi liberado.')
    const id = `${a.psicologaId}_${a.data}_${a.hora.replace(':', '')}`
    const existente = db.appointments[id]
    if (existente && existente.status !== 'cancelado') throw new Error('Esse horário acabou de ser reservado. Escolha outro.')
    db.appointments[id] = { ...a, id, pacienteId: u.uid, pacienteNome: u.nome, pacienteTelefone: u.telefone,
      status: 'solicitado', criadoEm: new Date().toISOString() }
    save(); return id
  },

  async listAppointments({ pacienteId, psicologaId } = {}) {
    const u = exigir(); await wait(80)
    return Object.values(db.appointments).filter((a) => {
      if (u.role === ROLES.PACIENTE) return a.pacienteId === u.uid
      if (pacienteId && a.pacienteId !== pacienteId) return false
      if (psicologaId && a.psicologaId !== psicologaId) return false
      return true
    })
  },

  async updateAppointmentStatus(id, status) {
    const u = exigir(); const a = db.appointments[id]
    if (!a) throw new Error('Consulta não encontrada.')
    if (u.role === ROLES.PACIENTE && (a.pacienteId !== u.uid || status !== 'cancelado')) throw new Error('Sem permissão.')
    a.status = status; save()
  },

  resetDemo() { db = seed(); localStorage.removeItem(SESSION); save() },
}
