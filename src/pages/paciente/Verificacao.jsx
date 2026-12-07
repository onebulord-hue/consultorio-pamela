import { useState } from 'react'
import { api } from '../../services/api'
import { useAuth } from '../../context/AuthContext'
import { Alerta } from '../../components/ui'
import { formatarTelefone, telefoneE164 } from '../../services/validacao'
import { MODO_DEMO, VERIFICAR_TELEFONE } from '../../config'

/** Confirmação de contatos do paciente. Hoje só o e-mail é obrigatório (SMS desligado em config.js). */
export default function Verificacao() {
  const { usuario } = useAuth()
  const [msgEmail, setMsgEmail] = useState('')
  const [erroEmail, setErroEmail] = useState('')
  const [codigo, setCodigo] = useState('')
  const [enviado, setEnviado] = useState(false)
  const [codigoDemo, setCodigoDemo] = useState('')
  const [erroTel, setErroTel] = useState('')
  const [ocupado, setOcupado] = useState(false)

  const reenviarEmail = async () => {
    setErroEmail('')
    try { await api.sendEmailVerification(); setMsgEmail('Link enviado! Confira sua caixa de entrada e o spam.') } catch (e) { setErroEmail(e.message) }
  }
  const jaConfirmei = async () => {
    setErroEmail('')
    try { const ok = await api.checkEmailVerified(); if (!ok) setErroEmail('Ainda não identificamos a confirmação. Clique no link do e-mail e tente de novo.') } catch (e) { setErroEmail(e.message) }
  }
  const enviarSms = async () => {
    setErroTel(''); setOcupado(true)
    try { const r = await api.startPhoneVerification(telefoneE164(usuario.telefone)); setEnviado(true); if (r.codigoDemo) setCodigoDemo(r.codigoDemo) }
    catch (e) { setErroTel(e.message) } finally { setOcupado(false) }
  }
  const confirmar = async (e) => {
    e.preventDefault(); setErroTel(''); setOcupado(true)
    try { await api.confirmPhoneCode(codigo) } catch (err) { setErroTel(err.message) } finally { setOcupado(false) }
  }

  return (
    <div className="pagina estreita">
      <h1>{VERIFICAR_TELEFONE ? 'Confirme seus contatos' : 'Confirme seu e-mail'}</h1>
      <p className="texto-suave">
        {VERIFICAR_TELEFONE
          ? 'Para sua segurança e para que a psicóloga consiga falar com você, confirme seu e-mail e seu celular.'
          : 'Para sua segurança, confirme seu e-mail. Depois disso você já pode usar sua área.'}
      </p>

      <section className={'cartao verificacao' + (usuario.emailVerificado ? ' ok' : '')}>
        <div className="verif-topo"><span className="verif-icone">{usuario.emailVerificado ? '✓' : '1'}</span>
          <div><strong>E-mail</strong><p>{usuario.email}</p></div></div>
        {!usuario.emailVerificado && (
          <>
            <p className="texto-suave">{MODO_DEMO ? 'No modo demonstração nenhum e-mail é enviado: clique em "Já confirmei".' : 'Enviamos um link para o seu e-mail. Clique nele e depois volte aqui.'}</p>
            <Alerta tipo="sucesso">{msgEmail}</Alerta><Alerta tipo="erro">{erroEmail}</Alerta>
            <div className="botoes">
              <button className="btn btn-fantasma" onClick={reenviarEmail}>Reenviar link</button>
              <button className="btn btn-primario" onClick={jaConfirmei}>Já confirmei</button>
            </div>
          </>
        )}
      </section>

      {VERIFICAR_TELEFONE && (
        <section className={'cartao verificacao' + (usuario.telefoneVerificado ? ' ok' : '')}>
          <div className="verif-topo"><span className="verif-icone">{usuario.telefoneVerificado ? '✓' : '2'}</span>
            <div><strong>Celular</strong><p>{formatarTelefone(usuario.telefone)}</p></div></div>
          {!usuario.telefoneVerificado && (
            <>
              {!enviado ? (
                <button className="btn btn-primario" onClick={enviarSms} disabled={ocupado}>{ocupado ? 'Enviando…' : 'Enviar código por SMS'}</button>
              ) : (
                <form className="form linha-codigo" onSubmit={confirmar}>
                  <input className="input-codigo" inputMode="numeric" maxLength={6} value={codigo} onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ''))} placeholder="000000" autoComplete="one-time-code" />
                  <button className="btn btn-primario" disabled={ocupado || codigo.length !== 6}>Confirmar</button>
                  <button type="button" className="btn-link" onClick={enviarSms}>Reenviar</button>
                </form>
              )}
              {codigoDemo && <Alerta tipo="info">Modo demonstração — seu código é <strong>{codigoDemo}</strong> (na versão real ele chega por SMS).</Alerta>}
              <Alerta tipo="erro">{erroTel}</Alerta>
            </>
          )}
          <div id="recaptcha" />
        </section>
      )}
    </div>
  )
}
