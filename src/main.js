import './style.css'
import { getState, startStore, stopStore, subscribe } from './lib/store.js'
import { bindShell, renderShell } from './components/layout.js'
import { watchAuth } from './lib/cloud.js'
import { currentPath, navigate, startRouter } from './lib/router.js'
import { spinner, errorBanner } from './lib/ui.js'
import { initPwa } from './lib/pwa.js'
import { loginPage } from './pages/login.js'
import { dashboardPage } from './pages/dashboard.js'
import { entryPage } from './pages/entry.js'
import { transactionsPage } from './pages/transactions.js'
import { receiptsPage } from './pages/receipts.js'
import { recycleBinPage } from './pages/recyclebin.js'
import { reportsPage } from './pages/reports.js'
import { settingsPage } from './pages/settings.js'

const app = document.getElementById('app')
const PAGES = {
  dashboard: { path: '/dashboard', render: dashboardPage },
  entry: { path: '/entry', render: entryPage },
  transactions: { path: '/transactions', render: transactionsPage },
  receipts: { path: '/receipts', render: receiptsPage },
  'recycle-bin': { path: '/recycle-bin', render: recycleBinPage },
  reports: { path: '/reports', render: reportsPage },
  settings: { path: '/settings', render: settingsPage }
}

let user = null
let booted = false
let cleanupPage = null
let cleanupShell = null
let lastLoading = null
let lastError = null
let lastLoaded = null

function clearPage() {
  if (cleanupPage) { try { cleanupPage() } catch (e) { console.error(e) } cleanupPage = null }
  if (cleanupShell) { try { cleanupShell() } catch (e) { console.error(e) } cleanupShell = null }
}

function paintLogin() {
  clearPage()
  lastLoading = null
  lastError = null
  lastLoaded = null
  app.innerHTML = ''
  loginPage(app)
}

function paintApp() {
  clearPage()
  const raw = currentPath()
  const split = raw.indexOf('?')
  const pathname = split >= 0 ? raw.slice(0, split) : raw
  const search = new URLSearchParams(split >= 0 ? raw.slice(split + 1) : '')
  const parts = pathname.slice(1).split('/')
  const name = PAGES[parts[0]] ? parts[0] : 'dashboard'
  const params = { id: parts[1] || null, query: search, type: search.get('type') }
  const page = PAGES[name]
  const state = getState()

  const content = renderShell(page.path, { email: user ? user.email : '' })
  lastLoading = state.loading
  lastError = state.error
  lastLoaded = state.loadedFromServer

  const banner = document.getElementById('storageBanner')
  if (banner && state.error && state.loadedFromServer) {
    banner.innerHTML = errorBanner(state.error)
  }

  cleanupShell = bindShell()
  const signOut = document.getElementById('signOutBtn')
  if (signOut) {
    signOut.classList.toggle('hidden', !user)
    signOut.addEventListener('click', async function () {
      const { logout } = await import('./lib/cloud.js')
      await logout()
    })
  }

  if (state.loading) {
    content.innerHTML = spinner('Loading your accounts from Firebase…')
    cleanupPage = null
    return
  }

  // Do not show an empty dashboard or enable page actions until the
  // account document has been confirmed by the server.
  if (!state.loadedFromServer) {
    content.innerHTML =
      '<section class="panel mx-auto max-w-2xl" aria-live="polite">' +
        '<h1 class="text-lg font-bold">Your accounts could not be loaded</h1>' +
        '<div class="mt-3">' + errorBanner(state.error || 'No successful server read is available. No changes have been saved.') + '</div>' +
        '<p class="hint mb-4">Your Firestore data has not been changed. Reconnect and retry, or sign out and check the Firebase account and Firestore rules.</p>' +
        '<div class="flex flex-wrap gap-2">' +
          '<button type="button" class="btn btn-primary" data-retry-load>Retry loading</button>' +
          '<button type="button" class="btn btn-ghost" data-error-signout>Sign out</button>' +
        '</div>' +
      '</section>'
    content.querySelector('[data-retry-load]').addEventListener('click', function () {
      stopStore()
      startStore()
    })
    content.querySelector('[data-error-signout]').addEventListener('click', async function () {
      const { logout } = await import('./lib/cloud.js')
      await logout()
    })
    cleanupPage = null
    return
  }

  cleanupPage = page.render(content, params) || null
}

function route() {
  if (!user) {
    paintLogin()
    return
  }
  paintApp()
}

function boot() {
  if (booted) return
  booted = true
  startRouter(function () { route() })
  // Repaint for first-load success/failure and for a later listener error.
  subscribe(function () {
    const state = getState()
    if (state.loading !== lastLoading ||
        state.error !== lastError ||
        state.loadedFromServer !== lastLoaded) {
      if (user) route()
    }
  })
}

// One auth listener drives the whole app. The store waits for authStateReady()
// and a server-confirmed accounts/main read before any write can be attempted.
watchAuth(function (nextUser) {
  const wasSignedIn = !!user
  const previousUid = user && user.uid
  user = nextUser
  if (nextUser) {
    // A different signed-in account must never inherit the previous account's state.
    if (previousUid && previousUid !== nextUser.uid) stopStore()
    startStore()
    boot()
    route()
  } else {
    stopStore()
    boot()
    route()
  }
  if (wasSignedIn && !nextUser) navigate('/dashboard')
})

// Fallback: if Firebase Auth cannot load, say so instead of a blank page.
setTimeout(function () {
  if (!app.innerHTML.trim()) {
    app.innerHTML = '<div class="flex min-h-screen items-center justify-center">' +
      spinner('Starting NK BUILDERS accounts…') + '</div>'
  }
}, 600)

window.addEventListener('online', function () {
  if (user) {
    stopStore()
    startStore()
  }
})

initPwa()
