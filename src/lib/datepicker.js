// A custom date picker: pick a month and a year, tap a day, or tap Today.
// The stored value is still YYYY-MM-DD, so nothing in the data changes.

import { MONTH_NAMES, esc, formatDate, isValidISODate, pad2, todayISO } from './format.js'

function calendarIcon() {
  return '<svg class="dp-icon" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">' +
    '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3.2v3.4M16 3.2v3.4"/></svg>'
}

/**
 * Markup for a date field.
 * @param {{id: string, value?: string, label?: string, placeholder?: string}} opts
 */
export function dateFieldHtml(opts) {
  const value = opts.value && isValidISODate(opts.value) ? opts.value : ''
  const text = value ? formatDate(value) : (opts.placeholder || 'dd/mm/yyyy')
  return '<div class="dp" data-dp>' +
    '<input type="hidden" id="' + esc(opts.id) + '" value="' + esc(value) + '">' +
    '<button type="button" class="dp-btn" data-dp-open aria-label="' + esc(opts.label || 'Choose a date') + '">' +
      '<span class="dp-text' + (value ? '' : ' is-empty') + '" data-dp-text>' + esc(text) + '</span>' +
      calendarIcon() +
    '</button>' +
  '</div>'
}

function daysInMonth(year, month) {
  return new Date(year, month + 1, 0).getDate()
}

function openPicker(hidden) {
  const current = hidden.value && isValidISODate(hidden.value) ? hidden.value : todayISO()
  const parts = current.split('-').map(Number)
  const view = { year: parts[0], month: parts[1] - 1 }
  const selected = hidden.value && isValidISODate(hidden.value) ? hidden.value : ''

  const root = document.getElementById('overlay-root')
  const pop = document.createElement('div')
  pop.className = 'dp-pop'
  root.appendChild(pop)

  const thisYear = new Date().getFullYear()
  const years = []
  for (let y = thisYear + 5; y >= 2000; y--) years.push(y)

  function close() {
    pop.remove()
    document.removeEventListener('keydown', onKey)
  }
  function onKey(ev) { if (ev.key === 'Escape') close() }

  function choose(iso) {
    const text = hidden.parentNode.querySelector('[data-dp-text]')
    hidden.value = iso
    text.textContent = iso ? formatDate(iso) : 'dd/mm/yyyy'
    text.classList.toggle('is-empty', !iso)
    hidden.dispatchEvent(new Event('change', { bubbles: true }))
    close()
  }

  function header() {
    return '<div class="dp-head">' +
      '<button type="button" class="dp-nav" data-step="-1" aria-label="Previous month">‹</button>' +
      '<select class="dp-select" data-month aria-label="Month">' +
        MONTH_NAMES.map(function (m, i) {
          return '<option value="' + i + '"' + (i === view.month ? ' selected' : '') + '>' + esc(m) + '</option>'
        }).join('') +
      '</select>' +
      '<select class="dp-select" data-year aria-label="Year" style="max-width:6.5rem">' +
        years.map(function (y) {
          return '<option value="' + y + '"' + (y === view.year ? ' selected' : '') + '>' + y + '</option>'
        }).join('') +
      '</select>' +
      '<button type="button" class="dp-nav" data-step="1" aria-label="Next month">›</button>' +
    '</div>'
  }

  function grid() {
    const first = new Date(view.year, view.month, 1).getDay()
    const total = daysInMonth(view.year, view.month)
    const today = todayISO()
    let html = '<div class="dp-grid">'
    ;['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].forEach(function (d) {
      html += '<span class="dp-dow">' + d + '</span>'
    })
    for (let i = 0; i < first; i++) html += '<span class="dp-day is-blank"></span>'
    for (let d = 1; d <= total; d++) {
      const iso = view.year + '-' + pad2(view.month + 1) + '-' + pad2(d)
      const cls = 'dp-day' + (iso === selected ? ' is-selected' : '') + (iso === today ? ' is-today' : '')
      html += '<button type="button" class="' + cls + '" data-day="' + iso + '"' +
        (iso === selected ? ' aria-selected="true"' : '') + '>' + d + '</button>'
    }
    html += '</div>'
    return html
  }

  function paint() {
    pop.innerHTML = '<div class="dp-card" role="dialog" aria-modal="true" aria-label="Choose a date">' +
      header() + grid() +
      '<div class="dp-foot">' +
        '<button type="button" class="btn btn-ghost btn-sm" data-today>Today</button>' +
        '<span class="flex gap-2">' +
          '<button type="button" class="btn btn-ghost btn-sm" data-clear>Clear</button>' +
          '<button type="button" class="btn btn-primary btn-sm" data-done>Done</button>' +
        '</span>' +
      '</div>' +
      '<p class="hint mt-2" style="text-align:center">' + esc(formatDate(current)) + '</p>' +
    '</div>'

    pop.querySelector('[data-month]').addEventListener('change', function () {
      view.month = Number(this.value)
      paint()
    })
    pop.querySelector('[data-year]').addEventListener('change', function () {
      view.year = Number(this.value)
      paint()
    })
    pop.querySelectorAll('[data-step]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const step = Number(btn.dataset.step)
        let month = view.month + step
        let year = view.year
        if (month < 0) { month = 11; year -= 1 }
        if (month > 11) { month = 0; year += 1 }
        view.month = month
        view.year = year
        paint()
      })
    })
    pop.querySelectorAll('[data-day]').forEach(function (btn) {
      btn.addEventListener('click', function () { choose(btn.dataset.day) })
    })
    pop.querySelector('[data-today]').addEventListener('click', function () { choose(todayISO()) })
    pop.querySelector('[data-clear]').addEventListener('click', function () { choose('') })
    pop.querySelector('[data-done]').addEventListener('click', close)
    pop.addEventListener('click', function (ev) { if (ev.target === pop) close() })
  }

  paint()
  document.addEventListener('keydown', onKey)
}

/** Wire every date field inside the page. Safe to call after each repaint. */
export function bindDateFields(root) {
  if (!root || root.dataset.dpBound === '1') return
  root.dataset.dpBound = '1'
  root.addEventListener('click', function (ev) {
    const btn = ev.target.closest ? ev.target.closest('[data-dp-open]') : null
    if (!btn || !root.contains(btn)) return
    const hidden = btn.parentNode.querySelector('input[type="hidden"]')
    if (hidden) openPicker(hidden)
  })
}
