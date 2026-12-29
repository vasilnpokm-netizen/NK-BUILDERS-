import { esc, formatDate, formatMoney, isVoid } from '../lib/format.js'
import { getState, subscribe, totals } from '../lib/store.js'
import { emptyState } from '../lib/ui.js'
import { openReceipt, shareReceipt, whatsappLink } from '../lib/receipt.js'

let query = ''
let show = 'all'

function receiptNumber(entry) {
  return parseInt(String(entry.receiptNo || 'NK-0').slice(3), 10) || 0
}

function allReceipts() {
  return getState().entries
    .filter(function (e) { return e.type === 'income' })
    .sort(function (a, b) { return receiptNumber(b) - receiptNumber(a) })
}

function matches(entry) {
  if (show === 'live' && isVoid(entry)) return false
  if (show === 'void' && !isVoid(entry)) return false
  const q = query.trim().toLowerCase()
  if (!q) return true
  return [entry.party, entry.receiptNo || '', entry.phone, entry.site, entry.district, formatMoney(entry.amount)]
    .join(' ').toLowerCase().indexOf(q) >= 0
}

function chip(label, value, current, count) {
  const active = current === value
  return '<button type="button" class="btn btn-sm ' + (active ? 'btn-primary' : 'btn-ghost') +
    '" data-show="' + value + '" aria-pressed="' + (active ? 'true' : 'false') + '">' +
    esc(label) + (count != null ? ' (' + count + ')' : '') + '</button>'
}

export function receiptsPage(root) {
  function paint(keepSearchFocus) {
    const all = allReceipts()
    const live = all.filter(function (e) { return !isVoid(e) })
    const voided = all.filter(isVoid)
    const shown = all.filter(matches)
    const sums = totals(live)

    let html = '<div class="mb-5 flex flex-wrap items-end justify-between gap-3">' +
      '<div><h1>Receipts</h1>' +
        '<p class="hint mt-1">A number is never used again. A cancelled receipt stays as VOID.</p></div>' +
      '<div class="flex flex-wrap gap-2">' +
        '<a class="btn btn-primary" href="#/entry?type=income">+ New income</a>' +
        '<button type="button" class="btn btn-ghost no-print" data-print-list>Print list</button>' +
      '</div></div>'

    html += '<div class="mb-4 grid gap-3 sm:grid-cols-3">' +
      '<div class="stat-card"><span class="label">Receipts on record</span>' +
        '<span class="text-xl font-extrabold tabular-nums">' + all.length + '</span>' +
        '<span class="hint">' + live.length + ' live · ' + voided.length + ' void</span></div>' +
      '<div class="stat-card"><span class="label">Received (live receipts)</span>' +
        '<span class="text-xl font-extrabold tabular-nums text-emerald-700 dark:text-emerald-400">' +
          esc(formatMoney(sums.income)) + '</span>' +
        '<span class="hint">Void receipts are not counted</span></div>' +
      '<div class="stat-card"><span class="label">Last receipt number</span>' +
        '<span class="text-xl font-extrabold tabular-nums">' +
          esc(all.length ? (all[0].receiptNo || '—') : '—') + '</span>' +
        '<span class="hint">The next number does not reuse a void one</span></div>' +
    '</div>'

    html += '<div class="panel mb-4 no-print"><div class="grid gap-3 sm:grid-cols-[1fr_auto]">' +
      '<div class="field"><label class="label" for="rSearch">Search</label>' +
        '<input class="input" id="rSearch" type="text" placeholder="Name, receipt number, phone or site" value="' +
          esc(query) + '" autocomplete="off"></div>' +
      '<div class="field"><span class="label">Show</span><div class="flex flex-wrap gap-2">' +
        chip('All', 'all', show, all.length) +
        chip('Live', 'live', show, live.length) +
        chip('Void', 'void', show, voided.length) +
      '</div></div>' +
    '</div></div>'

    html += '<div class="panel">'
    if (!all.length) {
      html += emptyState('No receipts yet', 'A receipt is made for every income entry.',
        '<a class="btn btn-primary" href="#/entry?type=income">Add an income entry</a>')
    } else if (!shown.length) {
      html += emptyState('No receipts match', 'Try another name, number or the Live / Void filter.')
    } else {
      html += '<div class="overflow-x-auto"><table class="data-table"><thead><tr>' +
        '<th>Receipt</th><th>Date</th><th>Name</th><th class="hidden sm:table-cell">Project / Site</th>' +
        '<th class="hidden sm:table-cell">Mode</th><th>Amount</th><th class="no-print text-right">Open</th>' +
        '</tr></thead><tbody>'
      shown.forEach(function (e) {
        const voided2 = isVoid(e)
        html += '<tr' + (voided2 ? ' class="opacity-80"' : '') + '>' +
          '<td data-label="Receipt" class="whitespace-nowrap">' +
            '<span class="font-mono text-xs font-bold text-navy-900 dark:text-cyanbrand">' + esc(e.receiptNo || '—') + '</span>' +
            (voided2 ? ' <span class="pill pill-void">VOID</span>' : '') + '</td>' +
          '<td data-label="Date" class="whitespace-nowrap">' + esc(formatDate(e.date)) + '</td>' +
          '<td data-label="Name">' + esc(e.party) + '</td>' +
          '<td data-label="Project" class="hidden sm:table-cell">' + esc(e.site || '—') + '</td>' +
          '<td data-label="Mode" class="hidden sm:table-cell">' + esc(e.mode) + '</td>' +
          '<td data-label="Amount" class="money' + (voided2 ? ' line-through text-slate-400' : '') + '">' +
            esc(formatMoney(e.amount)) + '</td>' +
          '<td data-label="Open" class="no-print whitespace-nowrap text-right">' +
            '<div class="flex flex-wrap justify-end gap-1.5">' +
              '<button type="button" class="btn btn-ghost btn-sm" data-receipt="' + esc(e.id) + '">' +
                (voided2 ? 'View VOID' : 'Open') + '</button>' +
              '<button type="button" class="btn btn-ghost btn-sm" data-share="' + esc(e.id) + '">Share</button>' +
              (whatsappLink(e)
                ? '<a class="btn btn-ghost btn-sm" target="_blank" rel="noopener" href="' +
                  esc(whatsappLink(e)) + '">WhatsApp</a>'
                : '') +
            '</div></td></tr>'
      })
      html += '</tbody></table></div>'
      html += '<p class="hint mt-3">Void receipts stay on record, print with a VOID mark and never count in the totals.</p>'
    }
    html += '</div>'

    root.innerHTML = html

    let timer = null
    const search = root.querySelector('#rSearch')
    search.addEventListener('input', function () {
      const el = this
      clearTimeout(timer)
      timer = setTimeout(function () {
        query = el.value
        paint(true)
      }, 200)
    })
    if (keepSearchFocus) {
      search.focus()
      search.setSelectionRange(search.value.length, search.value.length)
    }

    root.querySelectorAll('[data-show]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        show = btn.dataset.show
        paint()
      })
    })

    function findEntry(id) {
      return getState().entries.filter(function (e) { return e.id === id })[0] || null
    }

    root.querySelectorAll('button[data-receipt]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const entry = findEntry(btn.dataset.receipt)
        if (entry) openReceipt(entry)
      })
    })
    root.querySelectorAll('button[data-share]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const entry = findEntry(btn.dataset.share)
        if (entry) shareReceipt(entry)
      })
    })

    root.querySelector('[data-print-list]').addEventListener('click', function () {
      window.print()
    })
  }

  paint()
  return subscribe(function () { paint(false) })
}
