// PWA glue: register the service worker, offer the Install button,
// and show the "Update available" prompt when a new version is waiting.

let deferredPrompt = null
let waitingWorker = null
let reloading = false
let bannerShown = false

function isStandalone() {
  return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
    window.navigator.standalone === true
}

function isIos() {
  const ua = navigator.userAgent || ''
  return /iPad|iPhone|iPod/.test(ua) && !window.MSStream
}

function isSafari() {
  const ua = navigator.userAgent || ''
  return /Safari/.test(ua) && !/Chrome|CriOS|Android|Edg/.test(ua)
}

/* ---------- update prompt ---------- */

function showUpdate(worker) {
  waitingWorker = worker || waitingWorker
  if (!waitingWorker || bannerShown) return
  bannerShown = true
  const el = document.createElement('div')
  el.className = 'pwa-banner no-print'
  el.setAttribute('role', 'status')
  el.innerHTML = '<span>A new version is ready.</span>' +
    '<button type="button" class="btn btn-cyan btn-sm" data-update>Refresh</button>'
  el.querySelector('[data-update]').addEventListener('click', function () {
    if (!waitingWorker) { window.location.reload(); return }
    waitingWorker.postMessage('SKIP_WAITING')
    setTimeout(function () { if (!reloading) window.location.reload() }, 1500)
  })
  document.body.appendChild(el)
}

/* ---------- install button ---------- */

function openIosHelp() {
  const root = document.getElementById('overlay-root')
  const sheet = document.createElement('div')
  sheet.className = 'dp-pop'
  sheet.innerHTML =
    '<div class="dp-card" style="max-width:24rem">' +
      '<h3 style="font-size:1rem">Add to Home Screen</h3>' +
      '<p class="hint" style="margin:6px 0 10px">On iPhone or iPad, use Safari to install NK BUILDERS as an app.</p>' +
      '<ol style="display:grid;gap:8px;padding-left:18px;font-size:.85rem;list-style:decimal">' +
        '<li>Open this page in <b>Safari</b>.</li>' +
        '<li>Tap the <b>Share</b> button (the square with an arrow).</li>' +
        '<li>Scroll down and tap <b>Add to Home Screen</b>.</li>' +
        '<li>Tap <b>Add</b>. The NK BUILDERS icon appears on your home screen.</li>' +
      '</ol>' +
      '<div style="margin-top:14px;display:flex;justify-content:flex-end">' +
        '<button type="button" class="btn btn-primary btn-sm" data-close>Got it</button>' +
      '</div>' +
    '</div>'
  root.appendChild(sheet)
  sheet.querySelector('[data-close]').addEventListener('click', function () { sheet.remove() })
  sheet.addEventListener('click', function (ev) { if (ev.target === sheet) sheet.remove() })
}

function refreshInstallButton() {
  const btn = document.getElementById('installBtn')
  if (!btn) return
  const canInstall = !isStandalone() && (!!deferredPrompt || (isIos() && isSafari()))
  btn.classList.toggle('hidden', !canInstall)
}

export function bindPwaUi() {
  refreshInstallButton()
  const btn = document.getElementById('installBtn')
  if (!btn) return
  btn.addEventListener('click', async function () {
    if (deferredPrompt) {
      const prompt = deferredPrompt
      deferredPrompt = null
      prompt.prompt()
      try { await prompt.userChoice } catch (e) { /* not fatal */ }
      refreshInstallButton()
      return
    }
    openIosHelp()
  })
}

export function initPwa() {
  window.addEventListener('beforeinstallprompt', function (event) {
    event.preventDefault()
    deferredPrompt = event
    refreshInstallButton()
  })
  window.addEventListener('appinstalled', function () {
    deferredPrompt = null
    refreshInstallButton()
  })
  if (!('serviceWorker' in navigator)) return

  navigator.serviceWorker.addEventListener('controllerchange', function () {
    if (reloading) return
    reloading = true
    window.location.reload()
  })

  window.addEventListener('load', function () {
    navigator.serviceWorker.register('/sw.js').then(function (reg) {
      if (reg.waiting) showUpdate(reg.waiting)
      reg.addEventListener('updatefound', function () {
        const next = reg.installing
        if (!next) return
        next.addEventListener('statechange', function () {
          if (next.state === 'installed' && navigator.serviceWorker.controller) showUpdate(next)
        })
      })
      // Check for a new version when the app comes back to the screen.
      document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'visible') reg.update().catch(function () { /* offline */ })
      })
    }).catch(function (error) {
      console.warn('Service worker was not registered:', error)
    })
  })
}
