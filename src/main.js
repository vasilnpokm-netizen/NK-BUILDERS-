import './style.css'
import { getStorageError, initStore, subscribe } from './lib/store.js'
import { bindShell, renderShell } from './components/layout.js'
import { startSync, stopSyncForLogin, watchAuth } from './lib/cloud.js'
import { currentPath, navigate, startRouter } from './lib/router.js'
import { spinner } from './lib/ui.js'
import { loginPage } from './pages/login.js'
import { dashboardPage } from './pages/dashboard.js'
import { entryPage } from './pages/entry.js'
import { transactionsPage } from './pages/transactions.js'
import { receiptsPage } from './pages/receipts.js'
import { reportsPage } from './pages/reports.js'
import { settingsPage } from './pages/settings.js'

const app = document.getElementById('app')
const PAGES = {
  dashboard: { path: '/dashboard', render: dashboardPage },
  entry: { path: '/entry', render: entryPage },
  transactions: { path: '/transactions', render: transactionsPage },
  receipts: { path: '/receipts', render: receiptsPage },
  reports: { path: '/reports', render: reportsPage },
  settings: { path: '/settings', render: settingsPage }
}

// Local testing only: VITE_DEMO_MODE=true skips Firebase login.
// The normal build leaves it off, so the Login page is always used.
const DEMO_MODE = String(import.meta.env.VITE_DEMO_MODE || '').toLowerCase() === 'true'

let user = null
let booted = false
let cleanupPage = null
let cleanupShell = null
let authResolved = false

initStore()

function clearAll() {
  if (cleanupPage) { try { cleanupPage() } catch (e) { console.error(e) } cleanupPage = null }
  if (cleanupShell) { try { cleanupShell() } catch (e) { console.error(e) } cleanupShell = null }
}

function paintLogin() {
  clearAll()
  app.innerHTML = ''
  loginPage(app)
}

function showBootSpinner() {
  clearAll()
  app.innerHTML = '<div class="flex min-h-screen items-center justify-center">' + spinner('Starting NK BUILDERS accounts…') + '</div>'
}

function paintApp() {
  clearAll()
  const raw = currentPath()
  const parts = raw.replace(/^\//, '').split('/')
  const name = PAGES[parts[0]] ? parts[0] : 'dashboard'
  const params = { id: parts[1] || null }
  const page = PAGES[name]

  const content = renderShell(page.path, { email: user ? user.email : '' })
  const banner = document.getElementById('storageBanner')
  if (banner && getStorageError()) {
    banner.innerHTML = '<p class="mb-3 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200" role="alert">' +
      getStorageError() + '</p>'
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
  cleanupPage = page.render(content, params) || null
}

function route() {
  if (!booted) return
  if (!user) {
    paintLogin()
    return
  }
  paintApp()
}

function boot() {
  booted = true
  startRouter(function () {
    // A hash change repaints the current page.
    route()
  })
  route()
}

if (DEMO_MODE) {
  authResolved = true
  user = { email: 'demo@local' }
  boot()
} else {
// One auth listener drives the whole app.
watchAuth(function (nextUser) {
  authResolved = true
  const wasSignedIn = !!user
  user = nextUser
  if (nextUser) {
    startSync()
    if (!booted) boot()
    else route()
  } else {
    stopSyncForLogin()
    if (!booted) boot()
    else route()
  }
  if (wasSignedIn && !nextUser) {
    navigate('/dashboard')
  }
})
}

// Fallback: if Firebase Auth cannot load, say so instead of a blank page.
setTimeout(function () {
  if (!authResolved && !app.innerHTML.trim()) {
    showBootSpinner()
  }
}, 400)

window.addEventListener('online', function () { if (user) startSync() })
subscribe(function () { /* store changes are handled by each page */ })
