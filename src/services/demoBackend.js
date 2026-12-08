// Backend de DEMONSTRAÇÃO: mesma interface do firebaseBackend, mas guarda tudo
// no localStorage deste navegador. Serve para testar o fluxo sem nuvem.
// Abas diferentes conversam entre si em tempo real (evento "storage"), e cada aba
// pode ficar com um usuário diferente — dá para testar chat e chamada entre paciente e psicóloga.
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
    conversas: {}, mensagens: {}, chamadas: {}, candidatos: {}, tentativas: {},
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
  let d
  try { d = JSON.parse(localStorage.getItem(KEY)) || seed() } catch { d = seed() }
  for (const k of ['conversas', 'mensagens', 'chamadas', 'candidatos', 'tentativas']) d[k] ||= {}
  return d
}
let db = load()
const wait = (ms = 150) => new Promise((r) => setTimeout(r, ms))
const semSenha = (u) => { if (!u) return null; const { senha, ...rest } = u; return rest }
// Sessão por aba (sessionStorage), com a última usada como padrão para abas novas
const sessaoAtual = () => sessionStorage.getItem(SESSION) || localStorage.getItem(SESSION)
const guardarSessao = (uid) => { sessionStorage.setItem(SESSION, uid); localStorage.setItem(SESSION, uid) }
const apagarSessao = () => { sessionStorage.removeItem(SESSION); localStorage.removeItem(SESSION) }
const atual = () => semSenha(db.users[sessaoAtual()])
let ultimoUsuario
function emit() {
  const u = atual(); const k = JSON.stringify(u)
  if (k === ultimoUsuario) return
  ultimoUsuario = k; listeners.forEach((cb) => cb(u))
}

// "Tempo real": cada observador recalcula sua consulta quando o banco muda (nesta aba ou em outra)
const observadores = new Set()
const notificar = () => observadores.forEach((o) => o())
function observar(selecionar, cb) {
  let ativo = true; let ultimo
  const o = () => {
    if (!ativo) return
    let v; try { v = selecionar() } catch { return }
    const k = JSON.stringify(v ?? null)
    if (k === ultimo) return
    ultimo = k; cb(JSON.parse(k))
  }
  observadores.add(o); setTimeout(o, 0)
  return () => { ativo = false; observadores.delete(o) }
}
const save = () => { localStorage.setItem(KEY, JSON.stringify(db)); emit(); notificar() }
/** Lê o banco atualizado antes de mexer (outra aba pode ter gravado), muda e salva. */
const mudar = (fn) => { db = load(); const r = fn(db); save(); return r }
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) { db = load(); emit(); notificar() }
    if (e.key === SESSION) emit()
  })
}
const novoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
function exigir() { const u = atual(); if (!u) throw new Error('Faça login novamente.'); return u }
const ehEquipe = (u) => u.role === ROLES.ADMIN || u.role === ROLES.PSICOLOGA

let codigoTelefone = null

export const demoBackend = {
  modo: 'demo',

  onAuth(cb) { listeners.add(cb); cb(atual()); return () => listeners.delete(cb) },

  async signIn(email, senha) {
    await wait()
    const u = Object.values(db.users).find((x) => x.email.toLowerCase() === email.trim().toLowerCase())
    if (!u || u.senha !== senha) throw Object.assign(new Error('E-mail ou senha incorretos.'), { code: 'auth/invalid-credential' })
    guardarSessao(u.uid); emit()
  },

  async signOut() { apagarSessao(); emit() },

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
    guardarSessao(uid); save()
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

  // ---------------- agenda em tempo real ----------------
  watchAppointments({ pacienteId, psicologaId } = {}, cb) {
    const u = atual()
    return observar(() => Object.values(db.appointments).filter((a) => {
      if (u?.role === ROLES.PACIENTE && a.pacienteId !== u.uid) return false
      if (pacienteId && a.pacienteId !== pacienteId) return false
      if (psicologaId && a.psicologaId !== psicologaId) return false
      return true
    }), cb)
  },

  async getAppointment(id) {
    const u = exigir(); const a = db.appointments[id]
    if (!a) return null
    if (u.role === ROLES.PACIENTE && a.pacienteId !== u.uid) throw new Error('Sem permissão para esta ação.')
    return { ...a }
  },

  // ---------------- chat ----------------
  watchConversations(uid, cb) {
    return observar(() => Object.values(db.conversas).filter((c) => c.membros.includes(uid)), cb)
  },

  async openConversation({ pacienteId, psicologaId, nomes }) {
    const u = exigir()
    if (u.uid !== pacienteId && u.uid !== psicologaId) throw new Error('Sem permissão para esta ação.')
    const id = `${pacienteId}_${psicologaId}`
    mudar((d) => {
      if (d.conversas[id]) return
      const agora = Date.now()
      d.conversas[id] = { id, pacienteId, psicologaId, membros: [pacienteId, psicologaId], nomes,
        lidoEm: {}, digitando: {}, ultimaMsg: null, criadoEm: agora, atualizadoEm: agora }
    })
    return id
  },

  watchMessages(cid, cb) { return observar(() => (db.mensagens[cid] || []).slice(-300), cb) },

  async sendMessage(cid, texto) {
    const u = exigir(); const t = String(texto).trim().slice(0, 2000)
    if (!t) return
    mudar((d) => {
      const c = d.conversas[cid]
      if (!c || !c.membros.includes(u.uid)) throw new Error('Sem permissão para esta ação.')
      const em = Date.now()
      ;(d.mensagens[cid] ||= []).push({ id: novoId(), autorId: u.uid, texto: t, em })
      c.ultimaMsg = { texto: t.slice(0, 160), autorId: u.uid, em }
      c.atualizadoEm = em; c.lidoEm[u.uid] = em; c.digitando[u.uid] = null
    })
  },

  async markRead(cid) { const u = exigir(); mudar((d) => { if (d.conversas[cid]) d.conversas[cid].lidoEm[u.uid] = Date.now() }) },
  async setTyping(cid, on) { const u = exigir(); mudar((d) => { if (d.conversas[cid]) d.conversas[cid].digitando[u.uid] = on ? Date.now() : null }) },

  // ---------------- videochamada (sinalização) ----------------
  watchCall(id, cb) { return observar(() => db.chamadas[id] || null, cb) },
  async callPresence(id, papel, estado) {
    mudar((d) => { const c = (d.chamadas[id] ||= {}); c[papel] = { ...(c[papel] || {}), ...estado, vistoEm: Date.now() } })
  },
  async callOffer(id, offer) { mudar((d) => { const c = (d.chamadas[id] ||= {}); c.offer = offer; delete c.answer }) },
  async callAnswer(id, answer) { mudar((d) => { (d.chamadas[id] ||= {}).answer = answer }) },
  async callCandidate(id, c) { mudar((d) => { (d.candidatos[id] ||= []).push({ id: novoId(), ...JSON.parse(JSON.stringify(c)) }) }) },
  watchCandidates(id, sessao, cb) { return observar(() => (db.candidatos[id] || []).filter((c) => c.sessao === sessao), cb) },

  async falhasDeLogin(dia, conta) { return db.tentativas[`${dia}_${conta}`]?.falhas || 0 },
  async registrarFalhaLogin({ dia, conta, email }) {
    const id = `${dia}_${conta}`; let n = 1
    mudar((d) => { const t = d.tentativas[id]; n = (t?.falhas || 0) + 1; d.tentativas[id] = { dia, conta, email, falhas: n, ultimaEm: Date.now() } })
    return n
  },
  watchTentativas(dia, cb) { return observar(() => Object.entries(db.tentativas).filter(([, t]) => t.dia === dia).map(([id, t]) => ({ id, ...t })), cb) },
  async liberarTentativas(id) { mudar((d) => { delete d.tentativas[id] }) },

  resetDemo() { db = seed(); apagarSessao(); save() },
}
