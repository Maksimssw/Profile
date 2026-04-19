// ==========================================
// Entry point — boots scene, shows loader, reveals galaxy when ready.
// ==========================================

import '../assets/styles/style.css'
import { start } from './core'
import { loadModel } from './modules/space.ts'

// Loading overlay (styles already live in style.css → #loading)
document.body.insertAdjacentHTML('afterbegin', `
  <div id="loading"><div class="label">Loading</div></div>
`)

start()

loadModel(() => {
  const el = document.getElementById('loading')
  if (!el) return
  el.style.transition = 'opacity 0.5s ease'
  el.style.opacity = '0'
  setTimeout(() => el.remove(), 550)
})
