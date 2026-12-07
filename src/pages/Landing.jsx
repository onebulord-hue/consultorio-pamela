import { useState } from 'react'
import { Link } from 'react-router-dom'
import { perfil } from '../content/perfil'
import { Logo, FaixaDemo } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { BalaoAssistente } from '../components/Assistente'

const whats = (msg) => `https://wa.me/${perfil.whatsapp}?text=${encodeURIComponent(msg)}`

export default function Landing() {
  const { usuario } = useAuth()
  const [menu, setMenu] = useState(false)
  const logado = usuario && !usuario.semPerfil

  return (
    <div className="landing">
      <FaixaDemo />
      <header className="topo">
        <div className="container topo-inner">
          <Logo para="/" />
          <button className="menu-botao" aria-label="Menu" onClick={() => setMenu(!menu)}>☰</button>
          <nav className={'topo-nav' + (menu ? ' aberto' : '')} onClick={() => setMenu(false)}>
            <a href="#sobre" onClick={(e) => { e.preventDefault(); document.getElementById('sobre')?.scrollIntoView({ behavior: 'smooth' }) }}>Sobre</a>
            <a href="#ajuda" onClick={(e) => { e.preventDefault(); document.getElementById('ajuda')?.scrollIntoView({ behavior: 'smooth' }) }}>Como posso ajudar</a>
            <a href="#atendimento" onClick={(e) => { e.preventDefault(); document.getElementById('atendimento')?.scrollIntoView({ behavior: 'smooth' }) }}>Atendimento</a>
            <a href="#faq" onClick={(e) => { e.preventDefault(); document.getElementById('faq')?.scrollIntoView({ behavior: 'smooth' }) }}>Dúvidas</a>
            <Link to={logado ? '/painel' : '/entrar'} className="btn btn-primario btn-pequeno">
              {logado ? 'Minha área' : 'Área do paciente'}
            </Link>
          </nav>
        </div>
      </header>

      <section className="hero">
        <div className="container hero-grid">
          <div>
            <p className="sobretitulo">{perfil.titulo} · {perfil.crp}</p>
            <h1>Cuidar da mente é um ato de coragem.</h1>
            <p className="hero-frase">{perfil.frase}</p>
            <div className="hero-acoes">
              <Link to={logado ? '/painel' : '/cadastro'} className="btn btn-primario">Agendar consulta</Link>
              <a href={whats('Olá, Pamela! Gostaria de saber mais sobre o atendimento.')} target="_blank" rel="noreferrer" className="btn btn-contorno">Conversar no WhatsApp</a>
            </div>
            <ul className="hero-tags">
              <li>{perfil.abordagem}</li><li>Online e presencial</li><li>{perfil.publico}</li>
            </ul>
          </div>
          <div className="hero-foto">
            {perfil.foto
              ? <img src={perfil.foto} alt={`Foto de ${perfil.nome}`} />
              : <div className="foto-placeholder"><span>{perfil.nomeCurto[0]}</span><small>Foto da Pamela aqui</small></div>}
            <div className="hero-cartao">
              <strong>{perfil.nome}</strong>
              <span>{perfil.crp}</span>
            </div>
          </div>
        </div>
      </section>

      <section id="sobre" className="secao">
        <div className="container sobre-grid">
          <div>
            <p className="sobretitulo">Sobre mim</p>
            <h2>Olá, eu sou a {perfil.nomeCurto}.</h2>
            {perfil.sobre.map((p, i) => <p key={i} className="texto">{p}</p>)}
          </div>
          <aside className="cartao formacao">
            <h3>Formação</h3>
            <ul>{perfil.formacao.map((f) => <li key={f}>{f}</li>)}</ul>
            <h3>Abordagem</h3>
            <p>{perfil.abordagem}: uma abordagem estruturada e colaborativa, focada em entender como pensamentos, emoções e comportamentos se conectam — e em desenvolver estratégias práticas para o dia a dia.</p>
          </aside>
        </div>
      </section>

      <section id="ajuda" className="secao secao-tom">
        <div className="container">
          <p className="sobretitulo centro">Como posso ajudar</p>
          <h2 className="centro">Demandas que acompanho na clínica</h2>
          <div className="grade-3">
            {perfil.demandas.map((d) => (
              <article key={d.titulo} className="cartao demanda">
                <h3>{d.titulo}</h3>
                <p>{d.texto}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="atendimento" className="secao">
        <div className="container">
          <p className="sobretitulo centro">Atendimento</p>
          <h2 className="centro">Do jeito que for melhor para você</h2>
          <div className="grade-2">
            {perfil.modalidades.map((m) => (
              <article key={m.titulo} className="cartao modalidade">
                <h3>{m.titulo}</h3>
                <p>{m.texto}</p>
                <span className="detalhe">{m.detalhe}</span>
              </article>
            ))}
          </div>
          <h3 className="centro passos-titulo">Como começar</h3>
          <ol className="passos">
            {perfil.passos.map((p, i) => (
              <li key={p.titulo}><span className="passo-num">{i + 1}</span><strong>{p.titulo}</strong><p>{p.texto}</p></li>
            ))}
          </ol>
          <div className="centro"><Link to="/cadastro" className="btn btn-primario">Criar minha conta</Link></div>
        </div>
      </section>

      <section id="faq" className="secao secao-tom">
        <div className="container estreito">
          <p className="sobretitulo centro">Dúvidas frequentes</p>
          <h2 className="centro">Antes de começar</h2>
          {perfil.faq.map((f) => (
            <details key={f.p} className="faq-item">
              <summary>{f.p}</summary>
              <p>{f.r}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="secao cta-final">
        <div className="container estreito centro">
          <h2>Dar o primeiro passo pode ser mais simples do que parece.</h2>
          <p className="texto">Marque sua primeira sessão pelo site ou pelo aplicativo.</p>
          <div className="hero-acoes centro-flex">
            <Link to="/cadastro" className="btn btn-claro">Agendar consulta</Link>
            <a href={whats('Olá, Pamela! Gostaria de agendar uma consulta.')} target="_blank" rel="noreferrer" className="btn btn-contorno-claro">WhatsApp</a>
          </div>
        </div>
      </section>

      <footer className="rodape">
        <div className="container rodape-grid">
          <div>
            <strong>{perfil.nome}</strong>
            <p>{perfil.titulo} · {perfil.crp}</p>
            <p>{perfil.cidade}</p>
          </div>
          <div>
            <p><a href={`mailto:${perfil.email}`}>{perfil.email}</a></p>
            <p><a href={`https://instagram.com/${perfil.instagram}`} target="_blank" rel="noreferrer">@{perfil.instagram}</a></p>
          </div>
          <div className="rodape-links">
            <a href="https://site.cfp.org.br/wp-content/uploads/2012/07/codigo-de-etica-psicologia.pdf" target="_blank" rel="noreferrer">Código de Ética do Psicólogo</a>
            <a href="https://site.cfp.org.br" target="_blank" rel="noreferrer">Conselho Federal de Psicologia</a>
            <a href="https://cadastro.cfp.org.br" target="_blank" rel="noreferrer">Consulte o registro (CFP)</a>
          </div>
        </div>
        <p className="container rodape-aviso">
          Este site não oferece atendimento de urgência. Em caso de crise, ligue para o CVV (188) ou SAMU (192).
        </p>
      </footer>
      <BalaoAssistente />
    </div>
  )
}
