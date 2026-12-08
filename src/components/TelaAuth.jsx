// Moldura das telas de entrar e de cadastro.
// Celular: cartão centralizado na tela. Computador e tablet deitado: painel verde da marca à
// esquerda e o formulário à direita.
import { useState } from 'react'
import { CalendarCheck, MessageCircle, Video, ShieldCheck, Eye, EyeOff } from 'lucide-react'
import { Logo, FaixaDemo } from './ui'
import { perfil } from '../content/perfil'

export function TelaAuth({ titulo, subtitulo, largo, children }) {
  return (
    <div className="auth">
      <FaixaDemo />
      <div className="auth-tela">
        <aside className="auth-marca">
          <Logo />
          <div className="auth-marca-meio">
            <h2>Um espaço seguro para cuidar de você.</h2>
            <ul>
              <li><span><CalendarCheck size={18} /></span>Marque suas sessões em poucos toques</li>
              <li><span><MessageCircle size={18} /></span>Converse com a {perfil.nomeCurto} pelo chat</li>
              <li><span><Video size={18} /></span>Sessões online por videochamada</li>
            </ul>
          </div>
          <small><ShieldCheck size={16} /> Atendimento em sigilo e dados protegidos pela LGPD.</small>
        </aside>

        <main className="auth-lado">
          <div className={'auth-cartao' + (largo ? ' largo' : '')}>
            <div className="auth-cab">
              <div className="auth-cab-logo"><Logo /></div>
              <h1>{titulo}</h1>
              {subtitulo && <p>{subtitulo}</p>}
            </div>
            {children}
          </div>
          <p className="auth-seguro"><ShieldCheck size={14} /> Seus dados ficam protegidos e em sigilo.</p>
        </main>
      </div>
    </div>
  )
}

/** Campo com ícone à esquerda (e botão de mostrar a senha quando for senha). */
export function EntradaIcone({ icone: Icone, type = 'text', ...props }) {
  const [ver, setVer] = useState(false)
  const senha = type === 'password'
  return (
    <span className={'entrada-icone' + (senha ? ' com-olho' : '')}>
      <Icone size={18} className="entrada-icone-ic" aria-hidden />
      <input type={senha && ver ? 'text' : type} {...props} />
      {senha && (
        <button type="button" className="entrada-olho" onClick={() => setVer((v) => !v)} aria-label={ver ? 'Esconder senha' : 'Mostrar senha'}>
          {ver ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      )}
    </span>
  )
}
