# Consultório Pamela — site + aplicativo

Um único código React que gera **o site** (com a página de apresentação) e **o aplicativo Android**
(sem a apresentação, abre direto no login). Site e app usam o mesmo banco (Firebase).

## Perfis de acesso

| Perfil | O que vê |
|---|---|
| **ADM** | Tudo: usuários, troca de papéis (paciente → psicóloga → ADM), agenda e horários de qualquer psicóloga |
| **Psicóloga** | Painel do dia, agenda, solicitações, liberação de pacientes, horários de atendimento |
| **Paciente** | Agendar (só depois de liberado), minhas consultas, meus dados, Planos (em construção) |

Fluxo do paciente: cadastro (nome, CPF validado, nascimento, e-mail, celular, endereço com CEP automático,
contato de emergência, responsável se menor, aceite LGPD) → confirma e-mail (link) e celular (código SMS)
→ fica "Aguardando" → psicóloga/ADM libera → agenda.

## Rodar no computador

```bash
npm install
npm run dev          # http://localhost:5173
```

Sem o arquivo `.env.local` o sistema roda em **modo demonstração** (dados só no navegador, contas de teste
na tela de login, senha `123456`). Com as chaves do Firebase em `.env.local` (modelo em `.env.example`)
passa a usar a nuvem.

## Firebase (banco de dados na nuvem)

1. Criar projeto no console do Firebase e um app **Web**; copiar a configuração para `.env.local`.
2. Authentication → ativar **E-mail/senha** e **Telefone**. Em *Domínios autorizados* adicionar o domínio do GitHub Pages.
3. Firestore → criar banco (região `southamerica-east1`) e publicar as regras de `firestore.rules`.
4. Primeiro ADM: criar a conta pelo site e, no Firestore, mudar em `users/<uid>` o campo `role` para `admin` e `status` para `aprovado`.

## Publicar (GitHub)

A cada `git push` na `main`, o GitHub Actions (`.github/workflows/publicar.yml`):
- gera o **APK assinado** e cria o Release `vX.Y.Z` (só quando a versão muda);
- publica o **site** no GitHub Pages junto com `version.json`.

O app, ao abrir, lê o `version.json`; se houver versão maior que a dele, mostra a faixa
**"Nova versão disponível — Atualizar"**, que baixa o APK novo.

**Para lançar uma atualização do app:** mude `version` (e `novidades`) no `package.json` e faça push.
`"atualizacaoObrigatoria": true` esconde o botão "Depois".

Secrets necessários no repositório (Settings → Secrets → Actions):
`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` e os `VITE_FIREBASE_*`.

> A chave de assinatura (`.jks`) **não** vai para o Git. Guarde uma cópia segura: sem ela não é possível
> publicar atualizações do mesmo app (nem na Play Store).

## Estrutura

```
src/content/perfil.js        textos da apresentação (trocar os [ ] pelos dados reais)
src/services/api.js          ponto único de dados (escolhe demo ou Firebase)
src/services/firebaseBackend.js / demoBackend.js
src/services/validacao.js    CPF, celular, e-mail
src/pages/Landing.jsx        apresentação (só no site)
src/pages/paciente|psicologa|admin
firestore.rules              segurança: cada paciente só acessa os próprios dados
```

## Próximos passos

- Fotos e textos reais da Pamela; número do CRP.
- SMS no app Android: usar o plugin nativo `@capacitor-firebase/authentication` (o reCAPTCHA web não roda bem no WebView).
- Consulta do CPF na Receita (Serpro Datavalid — serviço pago, via servidor).
- Planos + chat com a psicóloga; IA (Gemini via Firebase AI Logic).
- Notificações (lembrete de consulta) e publicação na Play Store.
