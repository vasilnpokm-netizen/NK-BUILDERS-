import { COMPANY_NAME, COMPANY_TAGLINE, esc } from '../lib/format.js'
import { emblemSvg } from './emblem.js'
import { subscribeCloudStatus } from '../lib/cloud.js'
import { currentTheme, setTheme } from '../lib/ui.js'

export const NAV_ITEMS = [
  { path: '/dashboard', label: 'Dashboard' },
  { path: '/entry', label: 'Add Entry' },
  { path: '/transactions', label: 'Transactions' },
  { path: '/receipts', label: 'Receipts' },
  { path: '/reports', label: 'Reports' },
  { path: '/settings', label: 'Settings' }
]

function cloudTone(kind) {
  if (kind === 'ok') return 'border-emerald-400/40 bg-emerald-400/10 text-emerald-200'
  if (kind === 'warn') return 'border-amber-400/50 bg-amber-400/10 text-amber-200'
  return 'border-white/25 bg-white/10 text-slate-200'
}

export function applyCloudPill(el, status) {
  if (!el) return
  el.className = 'hidden max-w-[15rem] truncate rounded-full border px-2.5 py-1 text-[0.68rem] font-semibold sm:inline-block ' +
    cloudTone(status.kind)
  el.textContent = status.text
  el.setAttribute('title', status.text)
}

/**
 * Paint the app shell and return the element for the page content.
 * @param {string} active path of the active page, e.g. '/dashboard'
 * @param {{email?: string}} options
 */
export function renderShell(active, options) {
  const user = (options && options.email) || ''
  const app = document.getElementById('app')
  const nav = NAV_ITEMS.map(function (item) {
    const isActive = item.path === active || (active === '/entry' && item.path === '/entry')
    return '<a class="nav-link" href="#' + item.path + '"' + (isActive ? ' aria-current="page"' : '') + '>' +
      esc(item.label) + '</a>'
  }).join('')

  app.innerHTML =
    '<header class="sticky top-0 z-40 border-b border-white/10 bg-navy-900 text-white shadow-lg no-print">' +
      '<div class="mx-auto w-full max-w-6xl px-4">' +
        '<div class="flex items-center justify-between gap-3 py-3">' +
          '<a href="#/dashboard" class="flex min-w-0 items-center gap-3 rounded-xl">' +
            emblemSvg(40) +
            '<span class="min-w-0">' +
              '<span class="block truncate font-[var(--font-display)] text-base font-extrabold tracking-[0.12em] text-white sm:text-lg">' +
                esc(COMPANY_NAME) + '</span>' +
              '<span class="block truncate text-[0.6rem] font-semibold tracking-[0.22em] text-slate-300">' +
                esc(COMPANY_TAGLINE) + '</span>' +
            '</span>' +
          '</a>' +
          '<div class="flex items-center gap-2">' +
            '<span id="cloudStatus" class="hidden max-w-[15rem] truncate rounded-full border border-white/25 bg-white/10 px-2.5 py-1 text-[0.68rem] font-semibold sm:inline-block">Cloud: starting</span>' +
            '<button type="button" id="themeToggle" class="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/20 text-sm text-slate-200 hover:bg-white/10" aria-label="Switch light or dark mode" title="Switch light or dark mode">' +
              (currentTheme() === 'dark' ? '☀' : '☾') +
            '</button>' +
            '<button type="button" id="signOutBtn" class="hidden items-center rounded-xl border border-white/20 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/10 md:inline-flex" title="' +
              esc(user) + '">Sign out</button>' +
          '</div>' +
        '</div>' +
        '<nav class="flex gap-1 overflow-x-auto pb-1" aria-label="Pages">' + nav + '</nav>' +
      '</div>' +
    '</header>' +
    '<main class="mx-auto w-full max-w-6xl px-4 py-6 pb-16">' +
      '<div id="storageBanner"></div>' +
      '<div data-page></div>' +
    '</main>' +
    '<footer class="border-t border-slate-200 bg-white/60 px-4 py-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900/40 dark:text-slate-400 no-print">' +
      esc(COMPANY_NAME) + ' · ' + esc(COMPANY_TAGLINE) +
      ' · Data is saved in this browser and in Firestore when the cloud is connected. Take backups.' +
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
  const pill = document.getElementById('cloudStatus')
  if (pill) applyCloudPill(pill, { kind: 'busy', text: 'Cloud: starting' })
  const unsubscribeCloud = subscribeCloudStatus(function (status) {
    applyCloudPill(document.getElementById('cloudStatus'), status)
  })
  return function () {
    unsubscribeCloud()
  }
}
