import { esc, formatDate, formatMoney, monthLabel } from '../lib/format.js'
import { getActiveEntries, getState, subscribe, totals } from '../lib/store.js'
import { entryRowHtml, tableHead } from '../components/entries.js'
import { emptyState, pageHeader } from '../lib/ui.js'
import { openReceipt } from '../lib/receipt.js'
import { navigate } from '../lib/router.js'

function cards(income, expense, balance, small) {
  return '<div class="mb-5 grid gap-3 sm:grid-cols-3">' +
    '<div class="stat-card border-l-emerald-500">' +
      '<span class="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">Total income</span>' +
      '<p class="mt-1 text-xl font-extrabold break-words text-emerald-700 tabular-nums sm:text-2xl dark:text-emerald-400">' + esc(formatMoney(income)) + '</p>' +
      (small ? '<p class="hint mt-1">' + esc(small) + '</p>' : '') +
    '</div>' +
    '<div class="stat-card border-l-red-500">' +
      '<span class="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">Total expense</span>' +
      '<p class="mt-1 text-xl font-extrabold break-words text-red-700 tabular-nums sm:text-2xl dark:text-red-400">' + esc(formatMoney(expense)) + '</p>' +
    '</div>' +
    '<div class="stat-card border-l-gold-500">' +
      '<span class="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">Balance</span>' +
      '<p class="mt-1 text-xl font-extrabold break-words text-navy-900 tabular-nums sm:text-2xl dark:text-white">' + esc(formatMoney(balance)) + '</p>' +
    '</div>' +
  '</div>'
}

export function dashboardPage(root) {
  function paint() {
    const state = getState()
    const active = getActiveEntries()
    const binCount = state.entries.length - active.length
    const all = totals(active)
    const ym = new Date().toISOString().slice(0, 7)
    const month = totals(active.filter(function (e) { return e.date.slice(0, 7) === ym }))

    const recent = active.slice().sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? 1 : -1
      return String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
    }).slice(0, 6)

    const actions = '<a class="btn btn-gold" href="#/entry">+ New entry</a>' +
      '<a class="btn btn-ghost" href="#/transactions">All transactions</a>'

    let html = pageHeader('Dashboard', 'A quick view of the accounts of ' + (state.company.district || 'the company') + '.', actions)
    html += cards(all.income, all.expense, all.balance, monthLabel(ym) + ': income ' + formatMoney(month.income) + ', expense ' + formatMoney(month.expense))

    html += '<div class="panel">' +
      '<div class="mb-3 flex flex-wrap items-center justify-between gap-2">' +
        '<h2 class="text-base">Recent entries</h2>' +
        (active.length ? '<span class="hint">' + active.length + ' total · ' + binCount + ' in the recycle bin</span>' : '') +
      '</div>'

    if (!active.length) {
      html += emptyState('No entries yet', 'Add the first income or expense entry. Receipt numbers start at NK-0001.',
        '<a class="btn btn-gold" href="#/entry">Add the first entry</a>')
    } else {
      html += '<div class="overflow-x-auto"><table class="data-table">' + tableHead() + '<tbody>' +
        recent.map(function (e) { return entryRowHtml(e) }).join('') +
        '</tbody></table></div>'
    }
    html += '</div>'

    html += '<div class="mt-5 grid gap-3 sm:grid-cols-3">' +
      '<a class="panel transition hover:ring-gold-400" href="#/receipts"><h3 class="text-sm">Receipts</h3><p class="hint mt-1">Open, print or share a payment receipt.</p></a>' +
      '<a class="panel transition hover:ring-gold-400" href="#/reports"><h3 class="text-sm">Reports</h3><p class="hint mt-1">Month, site and payment mode totals.</p></a>' +
      '<a class="panel transition hover:ring-gold-400" href="#/settings"><h3 class="text-sm">Settings</h3><p class="hint mt-1">Company details and backups.</p></a>' +
      '</div>'

    root.innerHTML = html

    root.querySelectorAll('button[data-act="receipt"]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const entry = getActiveEntries().filter(function (e) { return e.id === btn.dataset.id })[0]
        if (entry) openReceipt(entry)
      })
    })
    root.querySelectorAll('button[data-act="edit"]').forEach(function (btn) {
      btn.addEventListener('click', function () { navigate('/entry/' + btn.dataset.id) })
    })
    root.querySelectorAll('button[data-act="delete"]').forEach(function (btn) {
      btn.addEventListener('click', function () { navigate('/transactions') })
    })
  }

  paint()
  return subscribe(paint)
}

export { formatDate }
