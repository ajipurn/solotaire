import { deckReady } from './art.js'

const install = document.getElementById('install')
const instructions = document.getElementById('install-guide')
const status = document.getElementById('offline-status')
const update = document.getElementById('update')
const standalone = matchMedia('(display-mode: standalone)')
let promptEvent
let installed = false

function displayInstall() {
  install.hidden = installed || standalone.matches || navigator.standalone === true
  instructions.hidden = true
}

function showUpdate(worker) {
  if (!worker || !navigator.serviceWorker.controller) return
  update.hidden = false
  document.getElementById('settings').classList.add('has-update')
  update.onclick = () => {
    update.disabled = true
    navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true })
    worker.postMessage('activate-update')
  }
}

async function setupOffline() {
  try {
    const registration = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
    showUpdate(registration.waiting)
    registration.addEventListener('updatefound', () => {
      const next = registration.installing
      next?.addEventListener('statechange', () => {
        if (next.state === 'installed') showUpdate(next)
        if (next.state === 'redundant' && !registration.active) status.textContent = 'Mode offline belum tersedia. Muat ulang saat terhubung.'
      })
    })
    let checked = Date.now()
    document.addEventListener('visibilitychange', () => {
      if (document.hidden || Date.now() - checked < 3600000) return
      checked = Date.now()
      registration.update().catch(() => {})
    })
    await navigator.serviceWorker.ready
    status.textContent = 'Siap dimainkan offline'
  } catch {
    status.textContent = 'Mode offline belum tersedia di browser ini.'
  }
}

if (import.meta.env.PROD) {
  document.getElementById('app-options').hidden = false
  displayInstall()
  standalone.addEventListener('change', displayInstall)
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault()
    promptEvent = event
    displayInstall()
  })
  window.addEventListener('appinstalled', () => {
    installed = true
    promptEvent = null
    displayInstall()
  })
  install.onclick = async () => {
    if (promptEvent) {
      const deferred = promptEvent
      promptEvent = null
      await deferred.prompt()
      return
    }
    instructions.hidden = !instructions.hidden
  }
  // Saving the game for offline use must not compete with loading it.
  if ('serviceWorker' in navigator) deckReady.then(setupOffline)
  else status.textContent = 'Gunakan HTTPS atau localhost untuk mengaktifkan mode offline.'
}
