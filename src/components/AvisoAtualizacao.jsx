import { useEffect, useState } from 'react'
import { TARGET } from '../config'

// No aplicativo: ao abrir, consulta o version.json publicado junto com o site.
// Se houver versão mais nova, mostra a faixa "Atualizar" no topo.
const URL_VERSAO = import.meta.env.VITE_UPDATE_URL
const VERSAO_ATUAL = __APP_VERSION__

const maior = (a, b) => {
  const pa = a.split('.').map(Number), pb = b.split('.').map(Number)
  for (let i = 0; i < 3; i++) if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0)
  return false
}

export default function AvisoAtualizacao() {
  const [nova, setNova] = useState(null)
  const [fechado, setFechado] = useState(false)

  useEffect(() => {
    if (TARGET !== 'app' || !URL_VERSAO) return
    fetch(`${URL_VERSAO}?t=${Date.now()}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((v) => { if (v?.versao && maior(v.versao, VERSAO_ATUAL)) setNova(v) })
      .catch(() => {})
  }, [])

  if (!nova || (fechado && !nova.obrigatoria)) return null
  return (
    <div className="aviso-atualizacao" role="alert">
      <div>
        <strong>Nova versão disponível ({nova.versao})</strong>
        {nova.novidades && <span> · {nova.novidades}</span>}
      </div>
      <div className="aviso-acoes">
        <a className="btn btn-claro btn-pequeno" href={nova.apk} target="_blank" rel="noreferrer">Atualizar</a>
        {!nova.obrigatoria && <button className="btn-link" onClick={() => setFechado(true)}>Depois</button>}
      </div>
    </div>
  )
}
