import {
  COMPANY_NAME, companyLocation, companyName, companyTagline, esc
} from '../lib/format.js'
import { cloudStatus, getState, subscribe } from '../lib/store.js'
import { currentTheme, setTheme } from '../lib/ui.js'
import { bindPwaUi } from '../lib/pwa.js'
import { LOGO_SRC, companyLines } from './brand.js'

export const NAV_ITEMS = [
  { path: '/dashboard', label: 'Dashboard', short: 'Home', icon: 'home' },
  { path: '/entry', label: 'Add Entry', short: 'Add', icon: 'plus' },
  { path: '/transactions', label: 'Transactions', short: 'Entries', icon: 'list' },
  { path: '/recycle-bin', label: 'Recycle Bin', short: 'Bin', icon: 'bin' },
  { path: '/receipts', label: 'Receipts', short: 'Receipts', icon: 'receipt' },
  { path: '/reports', label: 'Reports', short: 'Reports', icon: 'chart' },
  { path: '/settings', label: 'Settings', short: 'Settings', icon: 'cog' }
]

/** The tabs shown in the mobile bottom bar. */
const BOTTOM = ['/dashboard', '/transactions', '/entry', '/receipts', '/reports', '/settings']

function icon(name) {
  const paths = {
    home: '<path d="M4 10.6 12 4l8 6.6V20h-5v-5H9v5H4z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    list: '<path d="M4 7h16M4 12h16M4 17h10"/>',
    bin: '<path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 12.5h9L17.5 7"/>',
    receipt: '<path d="M6 3.5h12v17l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
    chart: '<path d="M4 20V11M9.3 20V5M14.7 20v-6M20 20V9"/>',
    cog: '<circle cx="12" cy="12" r="3.2"/><path d="M12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21M5.6 5.6l1.6 1.6M16.8 16.8l1.6 1.6M18.4 5.6l-1.6 1.6M7.2 16.8l-1.6 1.6"/>'
  }
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="nav-icon">' + (paths[name] || '') + '</svg>'
}

/** Logo, company name, tagline and location. Repainted when Settings change. */
export function brandHtml(company) {
  const c = company || {}
  const name = companyName(c)
  const tagline = companyTagline(c)
  const loc = companyLocation(c)
  return '<img class="brand-mark" src="' + LOGO_SRC + '" alt="' + esc(name) + ' logo">' +
    '<span class="brand-text">' +
      '<span class="brand-name">' + esc(name) + '</span>' +
      '<span class="brand-sub">' + esc(tagline + (loc ? ' · ' + loc : '')) + '</span>' +
    '</span>'
}

function initials(email) {
  const s = String(email || '').trim()
  if (!s) return 'NK'
  return s.slice(0, 2).toUpperCase()
}

function profileDetails(company) {
  const c = company || {}
  const lines = companyLines(c)
  const rows = lines.map(function (l) {
    return '<div><dt>' + esc(l.label) + '</dt><dd>' + esc(l.value) + '</dd></div>'
  }).join('')
  return '<div class="flex items-center gap-3">' +
      '<img src="' + LOGO_SRC + '" alt="" style="height:42px;width:auto" class="shrink-0">' +
      '<div class="min-w-0"><h4>' + esc(companyName(c)) + '</h4>' +
      '<p>' + esc(companyTagline(c)) + '</p>' +
      (companyLocation(c) ? '<p>' + esc(companyLocation(c)) + '</p>' : '') + '</div>' +
    '</div>' +
    (rows ? '<dl>' + rows + '</dl>' : '<p class="hint mt-3">Add the company details in Settings.</p>')
}

function profileHtml(company, email) {
  return '<div data-profile-details>' + profileDetails(company) + '</div>' +
    '<div class="mt-4 border-t border-slate-200 pt-3 dark:border-white/10">' +
      '<p class="hint mb-2 break-all">Signed in as <b>' + esc(email || '—') + '</b></p>' +
      '<div class="flex flex-wrap gap-2">' +
        '<a class="btn btn-ghost btn-sm" href="#/settings">Company settings</a>' +
        '<button type="button" id="signOutBtn" class="btn btn-ghost btn-sm hidden">Sign out</button>' +
      '</div>' +
    '</div>'
}

function cloudPillHtml() {
  const status = cloudStatus()
  return '<span id="cloudStatus" class="cloud-pill" data-kind="' + esc(status.kind) + '" title="' +
    esc(status.text) + '">' + esc(status.text) + '</span>'
}

/**
 * Paint the app shell and return the element for the page content.
 * @param {string} active path of the active page, e.g. '/dashboard'
 * @param {{email?: string}} options
 */
export function renderShell(active, options) {
  const email = (options && options.email) || ''
  const company = getState().company
  const app = document.getElementById('app')

  const tabs = NAV_ITEMS.map(function (item) {
    const isActive = item.path === active
    return '<a class="nav-link" href="#' + item.path + '"' + (isActive ? ' aria-current="page"' : '') + '>' +
      esc(item.label) + '</a>'
  }).join('')

  const bottom = NAV_ITEMS.filter(function (item) { return BOTTOM.indexOf(item.path) >= 0 }).map(function (item) {
    const isActive = item.path === active
    return '<a href="#' + item.path + '"' + (isActive ? ' aria-current="page"' : '') + '>' +
      icon(item.icon) + '<span>' + esc(item.short) + '</span></a>'
  }).join('')

  app.innerHTML =
    '<header class="app-header no-print">' +
      '<div class="topbar">' +
        '<a class="brand" href="#/dashboard" data-brand aria-label="' + esc(companyName(company)) + ' dashboard">' +
          brandHtml(company) +
        '</a>' +
        '<nav class="tabs" aria-label="Pages">' + tabs + '</nav>' +
        '<div class="top-actions">' +
          cloudPillHtml() +
          '<button type="button" id="installBtn" class="btn btn-ghost btn-sm hidden" title="Install this app on your device">Install</button>' +
          '<button type="button" id="themeToggle" class="icon-btn" aria-label="Switch light or dark mode" title="Switch light or dark mode">' +
            (currentTheme() === 'dark' ? '☀' : '☾') +
          '</button>' +
          '<details class="profile" id="profile">' +
            '<summary aria-label="Company profile and account">' + esc(initials(email)) + '</summary>' +
            '<div class="profile-menu" id="profileMenu">' + profileHtml(company, email) + '</div>' +
          '</details>' +
        '</div>' +
      '</div>' +
    '</header>' +
    '<main class="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6">' +
      '<div id="storageBanner"></div>' +
      '<div data-page></div>' +
    '</main>' +
    '<nav class="bottom-nav no-print" aria-label="Pages">' + bottom + '</nav>' +
    '<footer class="no-print px-4 pt-2 pb-24 text-center text-xs text-slate-500 md:pb-8 dark:text-slate-400">' +
      esc(companyName(company)) + ' · ' + esc(companyTagline(company)) +
      ' · The entries are saved in Cloud Firestore. Take a backup often.' +
    '</footer>'

  return app.querySelector('[data-page]')
}

/** Header buttons work on every page. Returns a cleanup function. */
export function bindShell() {
  const themeBtn = document.getElementById('themeToggle')
  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      setTheme(currentTheme() === 'dark' ? 'light' : 'dark')
      themeBtn.textContent = currentTheme() === 'dark' ? '☀' : '☾'
    })
  }

  const profile = document.getElementById('profile')
  function closeProfile(ev) {
    if (!profile || !profile.open) return
    if (ev && profile.contains(ev.target)) return
    profile.open = false
  }
  document.addEventListener('click', closeProfile)

  // Keep the brand, the profile card and the cloud pill in step with Firestore.
  const unsubscribeCloud = subscribe(function () {
    const status = cloudStatus()
    const pill = document.getElementById('cloudStatus')
    if (pill) {
      pill.className = 'cloud-pill'
      pill.dataset.kind = status.kind
      pill.textContent = status.text
      pill.setAttribute('title', status.text)
    }
    const state = getState()
    const brand = document.querySelector('[data-brand]')
    if (brand) brand.innerHTML = brandHtml(state.company)
    const details = document.querySelector('[data-profile-details]')
    if (details) details.innerHTML = profileDetails(state.company)
  })

  bindPwaUi()

  return function () {
    unsubscribeCloud()
    document.removeEventListener('click', closeProfile)
  }
}
