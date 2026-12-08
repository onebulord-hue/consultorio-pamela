import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../services/api'
import { Campo, Alerta } from '../components/ui'
import { TelaAuth } from '../components/TelaAuth'
import { podeCadastrar, contarCadastro } from '../services/seguranca'
import {
  cpfValido, formatarCpf, formatarTelefone, celularValido, emailValido, somenteDigitos, idadeEmAnos,
} from '../services/validacao'

const UFS = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ')

const inicial = {
  nome: '', cpf: '', nascimento: '', email: '', telefone: '', senha: '', senha2: '',
  cep: '', rua: '', numero: '', complemento: '', bairro: '', cidade: '', uf: '',
  emergNome: '', emergTel: '', respNome: '', respCpf: '', lgpd: false,
}

export default function Cadastro() {
  const nav = useNavigate()
  const [passo, setPasso] = useState(1)
  const [f, setF] = useState(inicial)
  const [erros, setErros] = useState({})
  const [erroGeral, setErroGeral] = useState('')
  const [enviando, setEnviando] = useState(false)
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }))
  // Contra robôs: campo-isca invisível (gente não preenche) e tempo mínimo de preenchimento
  const abertoEm = useRef(Date.now())
  const isca = useRef(null)
  const menor = f.nascimento && idadeEmAnos(f.nascimento) < 18

  const buscarCep = async (cep) => {
    const d = somenteDigitos(cep)
    if (d.length !== 8) return
    try {
      const r = await (await fetch(`https://viacep.com.br/ws/${d}/json/`)).json()
      if (!r.erro) setF((x) => ({ ...x, rua: r.logradouro, bairro: r.bairro, cidade: r.localidade, uf: r.uf }))
    } catch { /* sem internet: preenche manualmente */ }
  }

  const validar = (p) => {
    const e = {}
    if (p === 1) {
      if (f.nome.trim().split(/\s+/).length < 2) e.nome = 'Informe nome e sobrenome.'
      if (!cpfValido(f.cpf)) e.cpf = 'CPF inválido. Confira os números.'
      if (!f.nascimento) e.nascimento = 'Informe a data de nascimento.'
      else { const i = idadeEmAnos(f.nascimento); if (i < 0 || i > 120) e.nascimento = 'Data inválida.' }
      if (!emailValido(f.email)) e.email = 'E-mail inválido.'
      if (!celularValido(f.telefone)) e.telefone = 'Informe um celular com DDD, ex.: (11) 98765-4321.'
      if (f.senha.length < 8) e.senha = 'Use pelo menos 8 caracteres.'
      else if (!/\d/.test(f.senha) || !/[a-zA-Z]/.test(f.senha)) e.senha = 'Misture letras e números.'
      if (f.senha2 !== f.senha) e.senha2 = 'As senhas não conferem.'
    }
    if (p === 2) {
      if (somenteDigitos(f.cep).length !== 8) e.cep = 'CEP inválido.'
      if (!f.rua.trim()) e.rua = 'Obrigatório.'
      if (!f.numero.trim()) e.numero = 'Obrigatório.'
      if (!f.cidade.trim()) e.cidade = 'Obrigatório.'
      if (!f.uf) e.uf = 'Obrigatório.'
      if (f.emergNome.trim().length < 2) e.emergNome = 'Informe um contato de emergência.'
      if (somenteDigitos(f.emergTel).length < 10) e.emergTel = 'Telefone inválido.'
    }
    if (p === 3) {
      if (menor) {
        if (f.respNome.trim().split(/\s+/).length < 2) e.respNome = 'Informe o nome completo do responsável.'
        if (!cpfValido(f.respCpf)) e.respCpf = 'CPF do responsável inválido.'
      }
      if (!f.lgpd) e.lgpd = 'É necessário aceitar para continuar.'
    }
    setErros(e)
    return Object.keys(e).length === 0
  }

  const avancar = (e) => { e.preventDefault(); if (validar(passo)) setPasso(passo + 1) }

  const enviar = async (e) => {
    e.preventDefault()
    if (!validar(3)) return
    if (isca.current?.value || Date.now() - abertoEm.current < 8000) { setErroGeral('Não foi possível criar a conta agora. Tente de novo em instantes.'); return }
    if (!podeCadastrar()) { setErroGeral('Por segurança, este aparelho já criou contas demais hoje. Tente de novo amanhã ou fale com o consultório.'); return }
    setEnviando(true); setErroGeral('')
    try {
      await api.signUp({
        nome: f.nome.trim(), cpf: somenteDigitos(f.cpf), nascimento: f.nascimento,
        email: f.email.trim().toLowerCase(), telefone: somenteDigitos(f.telefone), senha: f.senha,
        endereco: { cep: somenteDigitos(f.cep), rua: f.rua, numero: f.numero, complemento: f.complemento, bairro: f.bairro, cidade: f.cidade, uf: f.uf },
        contatoEmergencia: { nome: f.emergNome.trim(), telefone: somenteDigitos(f.emergTel) },
        responsavel: menor ? { nome: f.respNome.trim(), cpf: somenteDigitos(f.respCpf) } : null,
        consentimentoLgpd: new Date().toISOString(),
      })
      contarCadastro()
      nav('/paciente')
    } catch (err) {
      setErroGeral(err.message)
      if (/CPF|e-mail/i.test(err.message)) setPasso(1)
    } finally { setEnviando(false) }
  }

  return (
    <TelaAuth largo titulo="Criar sua conta" subtitulo="Leva poucos minutos. Depois é só marcar sua primeira sessão.">
        <div className="progresso">
          {['Seus dados', 'Endereço', 'Confirmação'].map((t, i) => (
            <span key={t} className={passo === i + 1 ? 'ativo' : passo > i + 1 ? 'feito' : ''}>{i + 1}. {t}</span>
          ))}
        </div>
        <Alerta tipo="erro">{erroGeral}</Alerta>
        <input ref={isca} className="campo-isca" type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />

        {passo === 1 && (
          <form className="form" onSubmit={avancar} noValidate>
            <Campo rotulo="Nome completo" erro={erros.nome}><input value={f.nome} onChange={(e) => set('nome', e.target.value)} autoComplete="name" /></Campo>
            <div className="linha-2">
              <Campo rotulo="CPF" erro={erros.cpf}><input inputMode="numeric" value={f.cpf} onChange={(e) => set('cpf', formatarCpf(e.target.value))} placeholder="000.000.000-00" /></Campo>
              <Campo rotulo="Data de nascimento" erro={erros.nascimento}><input type="date" value={f.nascimento} onChange={(e) => set('nascimento', e.target.value)} /></Campo>
            </div>
            <Campo rotulo="E-mail" erro={erros.email} dica="Enviaremos um link de confirmação."><input type="email" value={f.email} onChange={(e) => set('email', e.target.value)} autoComplete="email" /></Campo>
            <Campo rotulo="Celular (WhatsApp)" erro={erros.telefone} dica="Usado para falar com você sobre as sessões."><input inputMode="tel" value={f.telefone} onChange={(e) => set('telefone', formatarTelefone(e.target.value))} placeholder="(11) 98765-4321" autoComplete="tel-national" /></Campo>
            <div className="linha-2">
              <Campo rotulo="Senha" erro={erros.senha}><input type="password" value={f.senha} onChange={(e) => set('senha', e.target.value)} autoComplete="new-password" /></Campo>
              <Campo rotulo="Repita a senha" erro={erros.senha2}><input type="password" value={f.senha2} onChange={(e) => set('senha2', e.target.value)} autoComplete="new-password" /></Campo>
            </div>
            <button className="btn btn-primario btn-bloco">Continuar</button>
          </form>
        )}

        {passo === 2 && (
          <form className="form" onSubmit={avancar} noValidate>
            <div className="linha-2">
              <Campo rotulo="CEP" erro={erros.cep}><input inputMode="numeric" value={f.cep} onChange={(e) => { const v = e.target.value; set('cep', v); buscarCep(v) }} placeholder="00000-000" /></Campo>
              <Campo rotulo="Número" erro={erros.numero}><input value={f.numero} onChange={(e) => set('numero', e.target.value)} /></Campo>
            </div>
            <Campo rotulo="Rua" erro={erros.rua}><input value={f.rua} onChange={(e) => set('rua', e.target.value)} /></Campo>
            <div className="linha-2">
              <Campo rotulo="Complemento"><input value={f.complemento} onChange={(e) => set('complemento', e.target.value)} /></Campo>
              <Campo rotulo="Bairro"><input value={f.bairro} onChange={(e) => set('bairro', e.target.value)} /></Campo>
            </div>
            <div className="linha-2">
              <Campo rotulo="Cidade" erro={erros.cidade}><input value={f.cidade} onChange={(e) => set('cidade', e.target.value)} /></Campo>
              <Campo rotulo="UF" erro={erros.uf}>
                <select value={f.uf} onChange={(e) => set('uf', e.target.value)}><option value="">—</option>{UFS.map((u) => <option key={u}>{u}</option>)}</select>
              </Campo>
            </div>
            <h3 className="sub">Contato de emergência</h3>
            <div className="linha-2">
              <Campo rotulo="Nome" erro={erros.emergNome}><input value={f.emergNome} onChange={(e) => set('emergNome', e.target.value)} /></Campo>
              <Campo rotulo="Telefone" erro={erros.emergTel}><input inputMode="tel" value={f.emergTel} onChange={(e) => set('emergTel', formatarTelefone(e.target.value))} /></Campo>
            </div>
            <div className="botoes">
              <button type="button" className="btn btn-fantasma" onClick={() => setPasso(1)}>Voltar</button>
              <button className="btn btn-primario">Continuar</button>
            </div>
          </form>
        )}

        {passo === 3 && (
          <form className="form" onSubmit={enviar} noValidate>
            {menor && (
              <>
                <Alerta tipo="info">Pacientes menores de 18 anos precisam de um responsável legal.</Alerta>
                <div className="linha-2">
                  <Campo rotulo="Nome do responsável" erro={erros.respNome}><input value={f.respNome} onChange={(e) => set('respNome', e.target.value)} /></Campo>
                  <Campo rotulo="CPF do responsável" erro={erros.respCpf}><input inputMode="numeric" value={f.respCpf} onChange={(e) => set('respCpf', formatarCpf(e.target.value))} /></Campo>
                </div>
              </>
            )}
            <div className="resumo">
              <p><strong>{f.nome}</strong> · CPF {f.cpf}</p>
              <p>{f.email} · {f.telefone}</p>
              <p>{f.rua}, {f.numero} — {f.cidade}/{f.uf}</p>
            </div>
            <label className={'check' + (erros.lgpd ? ' com-erro' : '')}>
              <input type="checkbox" checked={f.lgpd} onChange={(e) => set('lgpd', e.target.checked)} />
              <span>Autorizo o uso dos meus dados pessoais para agendamento e contato sobre meu atendimento, conforme a Lei Geral de Proteção de Dados (LGPD). Meus dados não serão compartilhados com terceiros.</span>
            </label>
            {erros.lgpd && <span className="campo-erro">{erros.lgpd}</span>}
            <div className="botoes">
              <button type="button" className="btn btn-fantasma" onClick={() => setPasso(2)}>Voltar</button>
              <button className="btn btn-primario" disabled={enviando}>{enviando ? 'Criando conta…' : 'Criar conta'}</button>
            </div>
          </form>
        )}
        <p className="auth-rodape">Já tem conta? <Link to="/entrar">Entrar</Link></p>
    </TelaAuth>
  )
}
