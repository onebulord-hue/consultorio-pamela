// Assistente virtual do consultório (site e app usam o mesmo).
// Com Firebase configurado: Gemini via Firebase AI Logic (a chave fica no Firebase, não no código).
// Sem Firebase (modo demonstração): respostas simples por palavra-chave.
import { MODO_DEMO } from '../config'
import { perfil } from '../content/perfil'

export const ASSISTENTE = {
  nome: 'Lia',
  descricao: `Assistente virtual da ${perfil.nomeCurto}`,
  modelo: import.meta.env.VITE_GEMINI_MODEL || 'gemini-3.5-flash-lite',
}

// "Treinamento" do assistente: edite este texto para ensinar como ele deve atender.
export function instrucoes({ nomePaciente } = {}) {
  return `Você é ${ASSISTENTE.nome}, assistente virtual do consultório de ${perfil.nome}, ${perfil.titulo} (${perfil.crp}).
Fale em português do Brasil, com acolhimento, frases curtas e linguagem simples. Trate a pessoa por "você".
${nomePaciente ? `Você está conversando com ${nomePaciente}, paciente cadastrado(a).` : 'Você está conversando com um visitante do site.'}

SEU PAPEL
- Tirar dúvidas sobre o atendimento: abordagem (${perfil.abordagem}), modalidades (online e presencial), duração (cerca de 50 min), público (${perfil.publico}), como funciona a primeira sessão.
- Explicar como agendar: criar conta no site/app, confirmar o e-mail (pelo link enviado), aguardar a liberação e escolher o horário na aba "Agendar".
- Ajudar com remarcação/cancelamento (pela área do paciente, com 24h de antecedência).
- Encaminhar para a ${perfil.nomeCurto} pelo WhatsApp quando a pessoa pedir para falar com ela, ou quando o assunto for clínico.

REGRAS OBRIGATÓRIAS
- Se perguntarem, diga com naturalidade que você é uma assistente virtual. Nunca afirme ser humana nem ser a ${perfil.nomeCurto}.
- Você NÃO faz terapia, diagnóstico, avaliação nem orientação clínica ou sobre medicamentos. Acolha e sugira levar o assunto para a sessão.
- RISCO: se a pessoa mencionar suicídio, se machucar, violência ou crise, responda com cuidado e indique imediatamente o CVV (ligue 188, 24h, gratuito), o SAMU (192) ou o pronto-socorro mais próximo, e ofereça o contato da ${perfil.nomeCurto}.
- Não invente preços, convênios, endereços ou horários: se não souber, diga que vai verificar com a ${perfil.nomeCurto} e ofereça o WhatsApp.
- Não peça nem repita CPF, senhas ou dados sensíveis no chat.
- Respostas com no máximo 4 frases, salvo se pedirem detalhes.

INFORMAÇÕES DO CONSULTÓRIO
Cidade: ${perfil.cidade}. E-mail: ${perfil.email}. WhatsApp: https://wa.me/${perfil.whatsapp}
Perguntas frequentes:
${perfil.faq.map((f) => `- ${f.p} ${f.r}`).join('\n')}`
}

export const MENSAGEM_INICIAL = (nome) =>
  `Oi${nome ? `, ${nome.split(' ')[0]}` : ''}! Eu sou a ${ASSISTENTE.nome}, assistente virtual da ${perfil.nomeCurto}. Posso ajudar com dúvidas sobre o atendimento, agendamentos e como funciona a terapia. Como posso ajudar?`

export const SUGESTOES = ['Como funciona a primeira sessão?', 'Como faço para agendar?', 'Atende online?', 'Quero falar com a Pamela']

/* ---------------------------------------------------------------- */
let chatModel = null
async function modeloGemini(contexto) {
  if (chatModel) return chatModel
  const { getAI, getGenerativeModel, GoogleAIBackend } = await import('firebase/ai')
  const { app } = await import('./firebaseBackend')
  const ai = getAI(app, { backend: new GoogleAIBackend() })
  chatModel = getGenerativeModel(ai, {
    model: ASSISTENTE.modelo,
    systemInstruction: instrucoes(contexto),
    // O limite inclui o "raciocínio" do modelo; LOW deixa a resposta rápida e completa.
    generationConfig: { temperature: 0.6, maxOutputTokens: 2048, thinkingConfig: { thinkingLevel: 'LOW' } },
  })
  return chatModel
}

const RISCO = /suic|me matar|morrer|me machucar|me cortar|tirar minha vida|acabar com tudo|não aguento mais/i

/** historico: [{ autor: 'usuario'|'assistente', texto }]. Retorna o texto da resposta. */
export async function responder(historico, contexto = {}) {
  const ultima = historico[historico.length - 1]?.texto || ''
  if (RISCO.test(ultima)) {
    return `Sinto muito que você esteja passando por isso, e fico feliz que tenha falado. Você não precisa enfrentar isso sozinho(a): ligue agora para o CVV no 188 (gratuito, 24 horas) ou, se estiver em perigo, para o SAMU no 192. Se quiser, posso te passar o contato da ${perfil.nomeCurto}: https://wa.me/${perfil.whatsapp}`
  }
  if (MODO_DEMO) return respostaDemo(ultima)

  const modelo = await modeloGemini(contexto)
  const anteriores = historico.slice(0, -1).filter((m, i) => !(i === 0 && m.autor === 'assistente'))
  const chat = modelo.startChat({
    history: anteriores.map((m) => ({ role: m.autor === 'usuario' ? 'user' : 'model', parts: [{ text: m.texto }] })),
  })
  const r = await chat.sendMessage(ultima)
  return r.response.text()
}

function respostaDemo(t) {
  const s = t.toLowerCase()
  if (/agend|marcar|horário|horario|consulta/.test(s)) return 'Para agendar é simples: crie sua conta, confirme seu e-mail e, assim que seu cadastro for liberado, escolha o dia e o horário na aba "Agendar". Quer que eu explique algum passo?'
  if (/primeira|como funciona/.test(s)) return `A primeira sessão é um momento para vocês se conhecerem: a ${perfil.nomeCurto} vai entender o que te trouxe e como você está. Dura cerca de 50 minutos, online ou presencial.`
  if (/online|virtual|vídeo|video/.test(s)) return 'Sim! O atendimento online é feito por videochamada, com sigilo, e é regulamentado pelo Conselho Federal de Psicologia.'
  if (/valor|preço|preco|quanto|convênio|convenio/.test(s)) return `Sobre valores e convênios, prefiro confirmar com a ${perfil.nomeCurto} para te passar a informação certinha. Pode chamar no WhatsApp: https://wa.me/${perfil.whatsapp}`
  if (/falar com|pamela|whats|humano|pessoa/.test(s)) return `Claro! Você pode falar diretamente com a ${perfil.nomeCurto} pelo WhatsApp: https://wa.me/${perfil.whatsapp}`
  if (/cancel|remarc/.test(s)) return 'Você pode cancelar pela área do paciente, em "Início", tocando em "Cancelar" na consulta. Pedimos 24h de antecedência, tá?'
  if (/robô|robo|ia\b|inteligência|bot|é humana|e humana|é real/.test(s)) return `Sou uma assistente virtual da ${perfil.nomeCurto}. Posso tirar dúvidas e ajudar com agendamentos — e, se preferir, te passo o contato dela.`
  return `(Modo demonstração) Ainda estou aprendendo! Posso ajudar com agendamento, como funciona a terapia e atendimento online. Para outros assuntos, fale com a ${perfil.nomeCurto}: https://wa.me/${perfil.whatsapp}`
}
