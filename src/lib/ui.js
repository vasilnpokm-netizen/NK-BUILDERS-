import { esc } from './format.js'

/* ---------- toasts ---------- */

export function toast(message, kind) {
  const root = document.getElementById('toast-root')
  if (!root) return
  const el = document.createElement('div')
  const tone = kind === 'error'
    ? 'bg-red-600 text-white'
    : kind === 'warn'
      ? 'bg-amber-500 text-navy-950'
      : 'bg-navy-900 text-white dark:bg-gold-500 dark:text-navy-950'
  el.className = 'pointer-events-auto max-w-md rounded-xl px-4 py-2.5 text-sm font-semibold shadow-lg ' + tone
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
    '<span class="h-8 w-8 animate-spin rounded-full border-2 border-slate-300 border-t-gold-500 dark:border-slate-700 dark:border-t-gold-500"></span>' +
    '<p class="text-sm font-medium">' + esc(text || 'Loading…') + '</p></div>'
}

export function emptyState(title, message, actionHtml) {
  return '<div class="flex flex-col items-center justify-center gap-2 px-4 py-14 text-center">' +
    '<div class="mb-1 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-xl text-slate-400 dark:bg-slate-800 dark:text-slate-500">◇</div>' +
    '<p class="font-semibold text-slate-700 dark:text-slate-200">' + esc(title) + '</p>' +
    '<p class="max-w-sm text-sm text-slate-500 dark:text-slate-400">' + esc(message) + '</p>' +
    (actionHtml ? '<div class="mt-3">' + actionHtml + '</div>' : '') +
    '</div>'
}

export function pageHeader(title, subtitle, actionsHtml) {
  return '<div class="mb-5 flex flex-wrap items-end justify-between gap-3">' +
    '<div><h1 class="text-xl font-bold sm:text-2xl">' + esc(title) + '</h1>' +
    (subtitle ? '<p class="mt-0.5 text-sm text-slate-500 dark:text-slate-400">' + esc(subtitle) + '</p>' : '') +
    '</div>' +
    (actionsHtml ? '<div class="flex flex-wrap gap-2">' + actionsHtml + '</div>' : '') +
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
