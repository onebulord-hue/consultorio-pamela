import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url)))

// Política de segurança de conteúdo (CSP) do site: o navegador só carrega código e só manda dados
// para os endereços desta lista (Firebase/Google, reCAPTCHA, fontes, ViaCEP). Se alguém conseguir
// injetar um script no site, ele não roda e não consegue enviar dados para fora.
// Só vai no site publicado (no app Android a página é local e o Capacitor injeta código próprio).
const CSP = [
  "default-src 'self'",
  "script-src 'self' https://www.google.com https://www.gstatic.com https://www.recaptcha.net https://apis.google.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https:",
  "media-src 'self' blob: mediastream:",
  "connect-src 'self' https://*.googleapis.com https://*.firebaseio.com wss://*.firebaseio.com https://*.firebaseapp.com https://www.google.com https://www.recaptcha.net https://viacep.com.br",
  "frame-src https://www.google.com https://www.recaptcha.net https://*.firebaseapp.com",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  'upgrade-insecure-requests',
].join('; ')

function segurancaDoSite(ehSite) {
  return {
    name: 'seguranca-do-site',
    apply: 'build',
    transformIndexHtml() {
      if (!ehSite) return []
      return [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' }]
    },
  }
}

// base './' para funcionar também dentro do app Android (Capacitor)
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const ehSite = (process.env.VITE_TARGET || env.VITE_TARGET) !== 'app'
  return {
    plugins: [react(), segurancaDoSite(ehSite)],
    base: './',
    build: { target: 'es2022', sourcemap: false },
    define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  }
})
