import './style.css'
import { getState, startStore, stopStore, subscribe } from './lib/store.js'
import { bindShell, renderShell } from './components/layout.js'
import { watchAuth } from './lib/cloud.js'
import { currentPath, navigate, startRouter } from './lib/router.js'
import { spinner } from './lib/ui.js'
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

function clearPage() {
  if (cleanupPage) { try { cleanupPage() } catch (e) { console.error(e) } cleanupPage = null }
  if (cleanupShell) { try { cleanupShell() } catch (e) { console.error(e) } cleanupShell = null }
}

function paintLogin() {
  clearPage()
  lastLoading = null
  app.innerHTML = ''
  loginPage(app)
}

function paintApp() {
  clearPage()
  const raw = currentPath()
  const split = raw.indexOf('?')
  const pathname = split >= 0 ? raw.slice(0, split) : raw
  const search = new URLSearchParams(split >= 0 ? raw.slice(split + 1) : '')
  const parts = pathname.replace(/^\//, '').split('/')
  const name = PAGES[parts[0]] ? parts[0] : 'dashboard'
  const params = { id: parts[1] || null, query: search, type: search.get('type') }
  const page = PAGES[name]
  const state = getState()

  const content = renderShell(page.path, { email: user ? user.email : '' })
  lastLoading = state.loading

  const banner = document.getElementById('storageBanner')
  if (banner && state.error) {
    banner.innerHTML = '<p class="mb-3 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200" role="alert">' +
      state.error + '</p>'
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
    content.innerHTML = spinner('Loading the entries from Firestore…')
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
  // Repaint when the first Firestore snapshot arrives.
  subscribe(function () {
    const loading = getState().loading
    if (loading !== lastLoading) {
      lastLoading = loading
      if (user) route()
    }
  })
}

// One auth listener drives the whole app.
watchAuth(function (nextUser) {
  const wasSignedIn = !!user
  user = nextUser
  if (nextUser) {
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
  if (user) { startStore(); route() }
})

initPwa()
