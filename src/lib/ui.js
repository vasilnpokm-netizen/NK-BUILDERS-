import { esc } from './format.js'

/* ---------- toasts ---------- */

export function toast(message, kind) {
  const root = document.getElementById('toast-root')
  if (!root) return
  const el = document.createElement('div')
  const tone = kind === 'error'
    ? 'background:#dc2626;color:#ffffff'
    : kind === 'warn'
      ? 'background:#f59e0b;color:#1f2937'
      : 'background:#142b59;color:#ffffff'
  el.setAttribute('style', tone + ';border-radius:14px;padding:10px 16px;font-size:.84rem;font-weight:600;' +
    'box-shadow:0 18px 40px -18px rgba(8,18,34,.6);max-width:28rem')
  el.className = 'pointer-events-auto'
  el.textContent = message
  root.appendChild(el)
  setTimeout(function () {
    el.style.transition = 'opacity .3s'
    el.style.opacity = '0'
    setTimeout(function () { el.remove() }, 320)
  }, 3600)
}

/* ---------- small building blocks ---------- */

export function spinner(text) {
  return '<div class="flex flex-col items-center justify-center gap-3 py-16 text-slate-500 dark:text-slate-400">' +
    '<span class="h-9 w-9 animate-spin rounded-full border-[3px] border-slate-200 border-t-[color:var(--blue)] dark:border-slate-700 dark:border-t-[color:var(--cyan)]"></span>' +
    '<p class="text-sm font-medium">' + esc(text || 'Loading…') + '</p></div>'
}

export function emptyState(title, message, actionHtml) {
  return '<div class="flex flex-col items-center justify-center gap-2 px-4 py-14 text-center">' +
    '<div class="mb-1 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-lg text-slate-400 dark:bg-white/5 dark:text-slate-500">◇</div>' +
    '<p class="font-semibold text-slate-700 dark:text-slate-200">' + esc(title) + '</p>' +
    '<p class="max-w-sm text-sm text-slate-500 dark:text-slate-400">' + esc(message) + '</p>' +
    (actionHtml ? '<div class="mt-3">' + actionHtml + '</div>' : '') +
    '</div>'
}

export function pageHeader(title, subtitle, actionsHtml) {
  return '<div class="mb-5 flex flex-wrap items-end justify-between gap-3">' +
    '<div><h1>' + esc(title) + '</h1>' +
    (subtitle ? '<p class="hint mt-1">' + esc(subtitle) + '</p>' : '') +
    '</div>' +
    (actionsHtml ? '<div class="flex flex-wrap gap-2 no-print">' + actionsHtml + '</div>' : '') +
    '</div>'
}

export function errorBanner(text) {
  return '<p class="mb-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300" role="alert">' +
    esc(text) + '</p>'
}

/* ---------- theme ---------- */

export function currentTheme() {
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light'
}

export function setTheme(theme) {
  document.documentElement.classList.toggle('dark', theme === 'dark')
  try { localStorage.setItem('nkbuilders.theme', theme) } catch (e) { /* not fatal */ }
}

export function toggleTheme() {
  setTheme(currentTheme() === 'dark' ? 'light' : 'dark')
}

/* ---------- downloads ---------- */

export function downloadText(filename, text, mime) {
  const blob = new Blob([text], { type: mime || 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(function () { URL.revokeObjectURL(url) }, 1500)
}
