import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { TARGET } from './config'
import './styles.css'

// Anti-clickjacking: o site não pode ser aberto "por dentro" de outra página (um site falso que
// mostra o nosso num quadro invisível para enganar cliques ou capturar a senha).
let emQuadro = false
try { emQuadro = window.top !== window.self } catch { emQuadro = true }
if (import.meta.env.PROD && TARGET === 'site' && emQuadro) {
  document.documentElement.style.display = 'none'
  try { window.top.location.replace(window.location.href) } catch { /* bloqueado pelo outro site: fica em branco */ }
} else {
  createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>)
}
