import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ArrowUpRight, Menu, X, Video, MapPin, MessageCircle, Mail, AtSign } from 'lucide-react'
import { perfil } from '../content/perfil'
import { FaixaDemo } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { BalaoAssistente } from '../components/Assistente'
import '../landing.css'

// Página de apresentação (só no site). Textos em src/content/perfil.js.
// A área do paciente NÃO usa este arquivo: ela segue o visual do aplicativo.

const whats = (msg) => `https://wa.me/${perfil.whatsapp}?text=${encodeURIComponent(msg)}`
const irPara = (id) => (e) => { e.preventDefault(); document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }) }
const num = (i) => String(i + 1).padStart(2, '0')

const MENU = [['sobre', 'Sobre'], ['ajuda', 'Como ajudo'], ['atendimento', 'Atendimento'], ['duvidas', 'Dúvidas']]

export default function Landing() {
  const { usuario } = useAuth()
  const [menu, setMenu] = useState(false)
  const [rolou, setRolou] = useState(false)
  const logado = usuario && !usuario.semPerfil
  const destino = logado ? '/painel' : '/cadastro'

  useEffect(() => {
    const f = () => setRolou(window.scrollY > 24)
    f(); window.addEventListener('scroll', f, { passive: true })
    return () => window.removeEventListener('scroll', f)
  }, [])
  useEffect(() => { document.body.style.overflow = menu ? 'hidden' : ''; return () => { document.body.style.overflow = '' } }, [menu])

  return (
    <div className="lp">
      <FaixaDemo />

      {/* ---------- topo ---------- */}
      <header className={'lp-topo' + (rolou ? ' rolou' : '')}>
        <div className="lp-wrap lp-topo-in">
          <a href="#" className="lp-assinatura" onClick={irPara('inicio')}>
            <span className="lp-assinatura-nome">{perfil.nome}</span>
            <span className="lp-assinatura-sub">{perfil.titulo} · {perfil.crp}</span>
          </a>
          <nav className="lp-nav" aria-label="Seções">
            {MENU.map(([id, r]) => <a key={id} href={`#${id}`} onClick={irPara(id)}>{r}</a>)}
          </nav>
          <div className="lp-topo-acoes">
            <Link to={logado ? '/painel' : '/entrar'} className="lp-link-area">{logado ? 'Minha área' : 'Entrar'}</Link>
            <Link to={destino} className="lp-btn lp-btn-cheio lp-esconde-mobile">Agendar</Link>
            <button className="lp-menu-btn" aria-label="Abrir menu" onClick={() => setMenu(true)}><Menu size={22} /></button>
          </div>
        </div>
      </header>

      {/* menu mobile em tela cheia */}
      <div className={'lp-menu' + (menu ? ' aberto' : '')} aria-hidden={!menu}>
        <div className="lp-menu-topo">
          <span className="lp-assinatura-nome">{perfil.nomeCurto}</span>
          <button className="lp-menu-btn" aria-label="Fechar menu" onClick={() => setMenu(false)}><X size={24} /></button>
        </div>
        <nav onClick={() => setMenu(false)}>
          {MENU.map(([id, r], i) => (
            <a key={id} href={`#${id}`} onClick={irPara(id)}><small>{num(i)}</small>{r}</a>
          ))}
        </nav>
        <div className="lp-menu-rodape">
          <Link to={destino} className="lp-btn lp-btn-cheio" onClick={() => setMenu(false)}>Agendar consulta</Link>
          <Link to={logado ? '/painel' : '/entrar'} className="lp-btn lp-btn-linha" onClick={() => setMenu(false)}>{logado ? 'Minha área' : 'Área do paciente'}</Link>
        </div>
      </div>

      <main>
        {/* ---------- abertura ---------- */}
        <section id="inicio" className="lp-abertura">
          <div className="lp-wrap lp-abertura-grade">
            <div className="lp-abertura-texto">
              <p className="lp-rotulo">Psicoterapia para {perfil.publico.toLowerCase()}</p>
              <h1>Cuidar da mente é um ato de <em>coragem</em>.</h1>
              <p className="lp-abertura-frase">{perfil.frase}</p>
              <div className="lp-acoes">
                <Link to={destino} className="lp-btn lp-btn-cheio">Agendar primeira sessão <ArrowRight size={18} /></Link>
                <a href={whats(`Olá, ${perfil.nomeCurto}! Gostaria de saber mais sobre o atendimento.`)} target="_blank" rel="noreferrer" className="lp-btn lp-btn-linha">
                  <MessageCircle size={18} /> Conversar no WhatsApp
                </a>
              </div>
            </div>
            <figure className="lp-retrato">
              {perfil.foto
                ? <img src={perfil.foto} alt={`Foto de ${perfil.nome}`} />
                : <div className="lp-retrato-vazio"><span>{perfil.nomeCurto[0]}</span><small>Foto da {perfil.nomeCurto} aqui</small></div>}
              <figcaption>{perfil.nome}<span>{perfil.crp}</span></figcaption>
            </figure>
          </div>
          <div className="lp-wrap">
            <dl className="lp-fatos">
              <div><dt>Abordagem</dt><dd>{perfil.abordagem}</dd></div>
              <div><dt>Modalidades</dt><dd>Online e presencial</dd></div>
              <div><dt>Sessões</dt><dd>50 minutos, semanais</dd></div>
              <div><dt>Onde</dt><dd>{perfil.cidade}</dd></div>
            </dl>
          </div>
        </section>

        {/* ---------- sobre ---------- */}
        <section id="sobre" className="lp-secao">
          <div className="lp-wrap lp-duas">
            <header className="lp-marcador">
              <span>01</span>
              <p>Sobre mim</p>
            </header>
            <div className="lp-corpo">
              <h2>Olá, eu sou a {perfil.nomeCurto}.</h2>
              {perfil.sobre.map((p, i) => <p key={i} className={'lp-texto' + (i === 0 ? ' lp-capitular' : '')}>{p}</p>)}
              <div className="lp-formacao">
                <h3>Formação</h3>
                <ul>{perfil.formacao.map((f) => <li key={f}>{f}</li>)}</ul>
              </div>
            </div>
          </div>
        </section>

        {/* ---------- citação ---------- */}
        <section className="lp-citacao" aria-label="Sobre a terapia">
          <div className="lp-wrap">
            <blockquote>
              <p>“A terapia é um encontro: um lugar sem julgamentos, onde a gente olha junto para o que dói e constrói, no seu tempo, caminhos mais leves.”</p>
              <footer>— {perfil.nomeCurto}</footer>
            </blockquote>
          </div>
        </section>

        {/* ---------- demandas ---------- */}
        <section id="ajuda" className="lp-secao">
          <div className="lp-wrap lp-duas">
            <header className="lp-marcador">
              <span>02</span>
              <p>Como posso ajudar</p>
            </header>
            <div className="lp-corpo">
              <h2>Algumas das questões que acompanho no consultório</h2>
              <p className="lp-texto lp-suave">Se você se reconhece em alguma delas — ou em algo que não está nesta lista —, a terapia pode ser um bom lugar para começar.</p>
              <ol className="lp-demandas">
                {perfil.demandas.map((d, i) => (
                  <li key={d.titulo}>
                    <span className="lp-num">{num(i)}</span>
                    <div><h3>{d.titulo}</h3><p>{d.texto}</p></div>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        {/* ---------- atendimento ---------- */}
        <section id="atendimento" className="lp-secao lp-areia">
          <div className="lp-wrap lp-duas">
            <header className="lp-marcador">
              <span>03</span>
              <p>Atendimento</p>
            </header>
            <div className="lp-corpo">
              <h2>Do jeito que fizer mais sentido para você</h2>
              <div className="lp-modalidades">
                {perfil.modalidades.map((m) => (
                  <article key={m.titulo}>
                    {m.titulo.toLowerCase().includes('online') ? <Video size={22} /> : <MapPin size={22} />}
                    <h3>{m.titulo}</h3>
                    <p>{m.texto}</p>
                    <small>{m.detalhe}</small>
                  </article>
                ))}
              </div>

              <h3 className="lp-subtitulo">Como começar</h3>
              <ol className="lp-passos">
                {perfil.passos.map((p, i) => (
                  <li key={p.titulo}>
                    <span className="lp-passo-num">{i + 1}</span>
                    <div><strong>{p.titulo}</strong><p>{p.texto}</p></div>
                  </li>
                ))}
              </ol>
              <Link to={destino} className="lp-btn lp-btn-cheio">Criar minha conta <ArrowRight size={18} /></Link>
            </div>
          </div>
        </section>

        {/* ---------- dúvidas ---------- */}
        <section id="duvidas" className="lp-secao">
          <div className="lp-wrap lp-duas">
            <header className="lp-marcador">
              <span>04</span>
              <p>Dúvidas frequentes</p>
            </header>
            <div className="lp-corpo">
              <h2>Antes de começar</h2>
              <div className="lp-faq">
                {perfil.faq.map((f) => (
                  <details key={f.p}>
                    <summary>{f.p}<span aria-hidden="true" /></summary>
                    <p>{f.r}</p>
                  </details>
                ))}
              </div>
              <p className="lp-texto lp-suave lp-faq-mais">
                Ficou alguma dúvida? <a href={whats(`Olá, ${perfil.nomeCurto}! Tenho uma dúvida sobre o atendimento.`)} target="_blank" rel="noreferrer">Fale comigo pelo WhatsApp <ArrowUpRight size={15} /></a>
              </p>
            </div>
          </div>
        </section>
      </main>

      {/* ---------- convite + rodapé ---------- */}
      <footer className="lp-final">
        <div className="lp-wrap">
          <div className="lp-convite">
            <h2>Dar o primeiro passo pode ser mais simples do que parece.</h2>
            <div className="lp-acoes">
              <Link to={destino} className="lp-btn lp-btn-claro">Agendar consulta <ArrowRight size={18} /></Link>
              <a href={whats(`Olá, ${perfil.nomeCurto}! Gostaria de agendar uma consulta.`)} target="_blank" rel="noreferrer" className="lp-btn lp-btn-linha-claro">WhatsApp</a>
            </div>
          </div>

          <div className="lp-rodape">
            <div>
              <p className="lp-rodape-nome">{perfil.nome}</p>
              <p>{perfil.titulo} · {perfil.crp}</p>
              <p>{perfil.cidade}</p>
            </div>
            <div className="lp-rodape-lista">
              <a href={`mailto:${perfil.email}`}><Mail size={16} /> {perfil.email}</a>
              <a href={`https://instagram.com/${perfil.instagram}`} target="_blank" rel="noreferrer"><AtSign size={16} /> {perfil.instagram}</a>
              <Link to={logado ? '/painel' : '/entrar'}>Área do paciente</Link>
            </div>
            <div className="lp-rodape-lista">
              <a href="https://site.cfp.org.br/wp-content/uploads/2012/07/codigo-de-etica-psicologia.pdf" target="_blank" rel="noreferrer">Código de Ética do Psicólogo</a>
              <a href="https://site.cfp.org.br" target="_blank" rel="noreferrer">Conselho Federal de Psicologia</a>
              <a href="https://cadastro.cfp.org.br" target="_blank" rel="noreferrer">Consulte o registro (CFP)</a>
            </div>
          </div>

          <p className="lp-aviso">
            Este site não oferece atendimento de urgência. Em caso de crise, ligue para o CVV (188) ou SAMU (192).
          </p>
        </div>
      </footer>
      <BalaoAssistente />
    </div>
  )
}
