// Backend real: Firebase Authentication + Cloud Firestore.
// Site e aplicativo usam exatamente este mesmo arquivo e o mesmo banco.
import { initializeApp } from 'firebase/app'
import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword,
  signOut, sendEmailVerification, sendPasswordResetEmail, RecaptchaVerifier, linkWithPhoneNumber,
  deleteUser, updateProfile,
} from 'firebase/auth'
import {
  getFirestore, doc, getDoc, setDoc, updateDoc, collection, query, where, getDocs,
  onSnapshot, writeBatch, serverTimestamp,
} from 'firebase/firestore'
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check'
import { firebaseConfig, ROLES, STATUS } from '../config'

export const app = initializeApp(firebaseConfig)

// App Check: prova ao Google que o pedido veio do nosso site/app (exigido pela IA da Lia).
// Usa reCAPTCHA (Fraud Defense) com a chave pública do site; domínios liberados:
// onebulord-hue.github.io e localhost (o app Android roda internamente em https://localhost).
const chaveRecaptcha = import.meta.env.VITE_RECAPTCHA_SITE_KEY
if (chaveRecaptcha) {
  try {
    initializeAppCheck(app, { provider: new ReCaptchaEnterpriseProvider(chaveRecaptcha), isTokenAutoRefreshEnabled: true })
  } catch (e) { console.warn('App Check não iniciou:', e) }
}
export const auth = getAuth(app)
auth.languageCode = 'pt'
export const fs = getFirestore(app)

const traduzir = (e) => {
  const map = {
    'auth/invalid-credential': 'E-mail ou senha incorretos.',
    'auth/wrong-password': 'E-mail ou senha incorretos.',
    'auth/user-not-found': 'E-mail ou senha incorretos.',
    'auth/email-already-in-use': 'Já existe uma conta com este e-mail.',
    'auth/weak-password': 'A senha precisa ter pelo menos 6 caracteres.',
    'auth/invalid-verification-code': 'Código incorreto.',
    'auth/code-expired': 'O código expirou. Peça um novo.',
    'auth/too-many-requests': 'Muitas tentativas. Aguarde alguns minutos.',
    'auth/credential-already-in-use': 'Este telefone já está ligado a outra conta.',
    'auth/provider-already-linked': 'Este telefone já foi confirmado nesta conta.',
    'permission-denied': 'Sem permissão para esta ação.',
  }
  return new Error(map[e?.code] || e?.message || 'Erro inesperado.')
}
const tentar = (fn) => async (...args) => { try { return await fn(...args) } catch (e) { throw traduzir(e) } }

let recaptcha = null
let confirmacao = null

export const firebaseBackend = {
  modo: 'firebase',

  onAuth(cb) {
    let unsubPerfil = null
    const unsubAuth = onAuthStateChanged(auth, (user) => {
      unsubPerfil?.(); unsubPerfil = null
      if (!user) return cb(null)
      unsubPerfil = onSnapshot(doc(fs, 'users', user.uid), (snap) => {
        cb(snap.exists() ? { uid: user.uid, ...snap.data() } : { uid: user.uid, email: user.email, semPerfil: true })
      }, () => cb({ uid: user.uid, email: user.email, semPerfil: true }))
    })
    return () => { unsubPerfil?.(); unsubAuth() }
  },

  signIn: tentar((email, senha) => signInWithEmailAndPassword(auth, email.trim(), senha)),
  signOut: tentar(() => signOut(auth)),
  resetPassword: tentar((email) => sendPasswordResetEmail(auth, email.trim())),

  signUp: tentar(async (d) => {
    const { senha, ...perfil } = d
    const cred = await createUserWithEmailAndPassword(auth, d.email.trim(), senha)
    try {
      await updateProfile(cred.user, { displayName: d.nome })
      const batch = writeBatch(fs)
      // Trava de CPF único: o documento só pode ser criado uma vez (ver firestore.rules)
      batch.set(doc(fs, 'cpfs', d.cpf), { uid: cred.user.uid })
      batch.set(doc(fs, 'users', cred.user.uid), {
        ...perfil, uid: cred.user.uid, role: ROLES.PACIENTE, status: STATUS.PENDENTE,
        emailVerificado: false, telefoneVerificado: false, criadoEm: serverTimestamp(),
      })
      await batch.commit()
    } catch (e) {
      await deleteUser(cred.user).catch(() => {})
      if (e?.code === 'permission-denied') throw new Error('Este CPF já está cadastrado. Use "Esqueci a senha" para recuperar o acesso.')
      throw e
    }
    await sendEmailVerification(cred.user).catch(() => {})
  }),

  sendEmailVerification: tentar(() => sendEmailVerification(auth.currentUser)),
  checkEmailVerified: tentar(async () => {
    await auth.currentUser.reload()
    if (!auth.currentUser.emailVerified) return false
    await auth.currentUser.getIdToken(true)
    await updateDoc(doc(fs, 'users', auth.currentUser.uid), { emailVerificado: true })
    return true
  }),

  /** Envia SMS real. Precisa de um elemento <div id="recaptcha"> na tela. */
  startPhoneVerification: tentar(async (telefoneE164) => {
    if (!recaptcha) recaptcha = new RecaptchaVerifier(auth, 'recaptcha', { size: 'invisible' })
    confirmacao = await linkWithPhoneNumber(auth.currentUser, telefoneE164, recaptcha)
    return {}
  }),
  confirmPhoneCode: tentar(async (codigo) => {
    if (!confirmacao) throw new Error('Peça o código primeiro.')
    await confirmacao.confirm(codigo.trim())
    await auth.currentUser.getIdToken(true)
    await updateDoc(doc(fs, 'users', auth.currentUser.uid), { telefoneVerificado: true })
    confirmacao = null
  }),

  updateMyProfile: tentar(async (patch) => {
    const permitido = ['nome', 'nascimento', 'endereco', 'contatoEmergencia', 'telefone']
    const limpo = Object.fromEntries(Object.entries(patch).filter(([k]) => permitido.includes(k)))
    if ('telefone' in limpo) limpo.telefoneVerificado = false
    await updateDoc(doc(fs, 'users', auth.currentUser.uid), limpo)
  }),

  listUsers: tentar(async () => (await getDocs(collection(fs, 'users'))).docs.map((d) => ({ uid: d.id, ...d.data() }))),

  setUserAccess: tentar(async (uid, { role, status }) => {
    const patch = {}
    if (role) patch.role = role
    if (status) patch.status = status
    await updateDoc(doc(fs, 'users', uid), patch)
    // Lista pública só com nome das psicólogas (para o paciente escolher)
    // (só o ADM mexe nessa lista; ao liberar paciente a psicóloga não passa por aqui)
    const u = (await getDoc(doc(fs, 'users', uid))).data()
    if (u.role === ROLES.PSICOLOGA || role) {
      const ativa = u.role === ROLES.PSICOLOGA && u.status === STATUS.APROVADO
      await setDoc(doc(fs, 'psicologas', uid), { nome: u.nome, ativa })
    }
  }),

  listPsychologists: tentar(async () => {
    const snap = await getDocs(query(collection(fs, 'psicologas'), where('ativa', '==', true)))
    return snap.docs.map((d) => ({ uid: d.id, nome: d.data().nome }))
  }),

  getAvailability: tentar(async (psyId) => {
    const s = await getDoc(doc(fs, 'disponibilidade', psyId))
    return s.exists() ? s.data() : { semana: {}, duracaoMin: 50, modalidades: ['online'] }
  }),
  setAvailability: tentar((psyId, data) => setDoc(doc(fs, 'disponibilidade', psyId), data)),

  listBusy: tentar(async (psyId) => {
    const snap = await getDocs(query(collection(fs, 'ocupados'), where('psicologaId', '==', psyId)))
    return snap.docs.map((d) => ({ data: d.data().data, hora: d.data().hora }))
  }),

  createAppointment: tentar(async (a) => {
    const u = auth.currentUser
    const perfil = (await getDoc(doc(fs, 'users', u.uid))).data()
    const slotId = `${a.psicologaId}_${a.data}_${a.hora.replace(':', '')}`
    const ref = doc(collection(fs, 'consultas'))
    const batch = writeBatch(fs)
    batch.set(doc(fs, 'ocupados', slotId), { psicologaId: a.psicologaId, data: a.data, hora: a.hora, consultaId: ref.id, pacienteId: u.uid })
    batch.set(ref, { ...a, slotId, pacienteId: u.uid, pacienteNome: perfil.nome, pacienteTelefone: perfil.telefone,
      status: 'solicitado', criadoEm: serverTimestamp() })
    try { await batch.commit() } catch (e) {
      if (e?.code === 'permission-denied') throw new Error('Esse horário acabou de ser reservado ou seu cadastro ainda não foi liberado.')
      throw e
    }
    return ref.id
  }),

  listAppointments: tentar(async ({ pacienteId, psicologaId } = {}) => {
    const filtros = []
    if (pacienteId) filtros.push(where('pacienteId', '==', pacienteId))
    if (psicologaId) filtros.push(where('psicologaId', '==', psicologaId))
    const snap = await getDocs(query(collection(fs, 'consultas'), ...filtros))
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }))
  }),

  updateAppointmentStatus: tentar(async (id, status) => {
    const ref = doc(fs, 'consultas', id)
    const a = (await getDoc(ref)).data()
    const batch = writeBatch(fs)
    batch.update(ref, { status })
    if (status === 'cancelado') batch.delete(doc(fs, 'ocupados', a.slotId))
    await batch.commit()
  }),
}
