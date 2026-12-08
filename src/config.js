const env = import.meta.env

export const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
}

/** Sem chaves do Firebase, roda em modo demonstração (dados salvos só no navegador). */
export const MODO_DEMO = !firebaseConfig.apiKey

/** 'app' = aplicativo (sem página de apresentação); 'site' = site completo. */
export const TARGET = env.VITE_TARGET === 'app' ? 'app' : 'site'

/** Confirmação do celular por código SMS. Desligada: o SMS real exige o plano Blaze (pago).
 *  O telefone continua obrigatório no cadastro. Para religar: VITE_VERIFICAR_TELEFONE=true no .env */
export const VERIFICAR_TELEFONE = env.VITE_VERIFICAR_TELEFONE === 'true'

/** Endereços das áreas internas. As áreas da equipe (ADM e psicóloga) usam caminhos discretos,
 *  difíceis de adivinhar; quem não tem permissão vê "Página não encontrada" (nem sabe que existem).
 *  A proteção de verdade dos dados continua nas regras do banco (firestore.rules). */
export const ROTAS = { admin: '/gestao-k7q2x', psicologa: '/consultorio-m4t8w', paciente: '/paciente' }
/** Área ('admin' | 'psicologa' | 'paciente') a partir do endereço atual. */
export const areaDoCaminho = (pathname) => {
  const seg = '/' + (pathname.split('/')[1] || '')
  return Object.keys(ROTAS).find((k) => ROTAS[k] === seg) || null
}

export const ROLES = { ADMIN: 'admin', PSICOLOGA: 'psicologa', PACIENTE: 'paciente' }
export const STATUS = { PENDENTE: 'pendente', APROVADO: 'aprovado', BLOQUEADO: 'bloqueado' }
