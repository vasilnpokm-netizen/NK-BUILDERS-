import { esc, formatDate, formatMoney } from '../lib/format.js'
import { getActiveEntries, subscribe } from '../lib/store.js'
import { emptyState, pageHeader } from '../lib/ui.js'
import { openReceipt, sendInvoiceToWhatsApp } from '../lib/receipt.js'

let query = ''

export function receiptsPage(root) {
  function paint(keepSearchFocus) {
    const income = getActiveEntries().filter(function (e) { return e.type === 'income' })
      .sort(function (a, b) {
        const na = parseInt(String(a.receiptNo || 'NK-0').slice(3), 10) || 0
        const nb = parseInt(String(b.receiptNo || 'NK-0').slice(3), 10) || 0
        return nb - na
      })
    const q = query.trim().toLowerCase()
    const shown = q
      ? income.filter(function (e) {
        return [e.party, e.receiptNo || '', e.phone, e.site].join(' ').toLowerCase().indexOf(q) >= 0
      })
      : income

    let html = pageHeader('Receipts', income.length + ' payment receipts. Numbers are never reused.',
      '<a class="btn btn-gold" href="#/entry">+ New income entry</a>' +
      '<button type="button" class="btn btn-ghost" data-print-list>Print list</button>')

    html += '<div class="panel mb-4">' +
      '<label class="label" for="rSearch">Search</label>' +
      '<input class="input" id="rSearch" type="text" placeholder="Name, receipt number, phone or site" value="' + esc(query) + '" autocomplete="off">' +
      '</div>'

    html += '<div class="panel">'
    if (!income.length) {
      html += emptyState('No receipts yet', 'A receipt is made for every income entry.',
        '<a class="btn btn-gold" href="#/entry">Add an income entry</a>')
    } else if (!shown.length) {
      html += emptyState('No receipts match the search', 'Try another name or receipt number.')
    } else {
      html += '<div class="overflow-x-auto"><table class="data-table">' +
        '<thead><tr><th>Receipt</th><th>Date</th><th>Name</th><th class="hidden sm:table-cell">Project / Site</th><th class="hidden sm:table-cell">Mode</th><th>Amount</th><th class="text-right">Open</th></tr></thead><tbody>'
      shown.forEach(function (e) {
        html += '<tr>' +
          '<td data-label="Receipt" class="font-mono text-xs font-bold text-navy-800 dark:text-gold-400">' + esc(e.receiptNo || '—') + '</td>' +
          '<td data-label="Date" class="whitespace-nowrap">' + esc(formatDate(e.date)) + '</td>' +
          '<td data-label="Name">' + esc(e.party) + '</td>' +
          '<td data-label="Project" class="hidden sm:table-cell">' + esc(e.site || '—') + '</td>' +
          '<td data-label="Mode" class="hidden sm:table-cell">' + esc(e.mode) + '</td>' +
          '<td data-label="Amount" class="money">' + esc(formatMoney(e.amount)) + '</td>' +
          '<td data-label="Open" class="whitespace-nowrap text-right">' +
            '<button type="button" class="btn btn-ghost btn-sm" data-receipt="' + esc(e.id) + '">Open</button>' +
            (e.phone ? ' <button type="button" class="btn btn-ghost btn-sm" data-whatsapp="' + esc(e.id) + '">WhatsApp</button>' : '') +
          '</td></tr>'
      })
      html += '</tbody></table></div>'
    }
    html += '</div>'

    root.innerHTML = html

    let timer = null
    root.querySelector('#rSearch').addEventListener('input', function () {
      const el = this
      clearTimeout(timer)
      timer = setTimeout(function () {
        query = el.value
        paint(true)
      }, 200)
    })
    if (keepSearchFocus) {
      const search = root.querySelector('#rSearch')
      search.focus()
      search.setSelectionRange(search.value.length, search.value.length)
    }

    root.querySelectorAll('button[data-receipt]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const entry = getActiveEntries().filter(function (e) { return e.id === btn.dataset.receipt })[0]
        if (entry) openReceipt(entry)
      })
    })

    root.querySelectorAll('button[data-whatsapp]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const entry = getActiveEntries().filter(function (e) { return e.id === btn.dataset.whatsapp })[0]
        if (entry) sendInvoiceToWhatsApp(entry)
      })
    })

    root.querySelector('[data-print-list]').addEventListener('click', function () {
      window.print()
    })
  }

  paint()
  return subscribe(function () { paint(false) })
}
