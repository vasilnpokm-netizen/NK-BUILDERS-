import { COMPANY_NAME, COMPANY_TAGLINE, esc, formatDate, formatMoney, monthLabel, todayISO } from '../lib/format.js'
import { getActiveEntries, subscribe, totals } from '../lib/store.js'
import { emptyState, pageHeader } from '../lib/ui.js'
import { downloadText } from '../lib/ui.js'
import { bindDateFields, dateFieldHtml } from '../lib/datepicker.js'
import { LOGO_SRC } from '../components/brand.js'

function monthStart() {
  return todayISO().slice(0, 7) + '-01'
}

const range = { from: monthStart(), to: todayISO() }

function groupTotals(list, keyFn) {
  const map = new Map()
  list.forEach(function (e) {
    const key = keyFn(e)
    if (!map.has(key)) map.set(key, { income: 0, expense: 0, count: 0 })
    const row = map.get(key)
    if (e.type === 'income') row.income += e.amount
    else row.expense += e.amount
    row.count += 1
  })
  return Array.from(map.entries()).map(function (pair) {
    return { key: pair[0], income: pair[1].income, expense: pair[1].expense, count: pair[1].count }
  })
}

function rowsHtml(rows, labelHead, emptyText, sortFn) {
  if (!rows.length) return '<p class="hint py-3">' + esc(emptyText) + '</p>'
  const sorted = rows.slice().sort(sortFn || function (a, b) { return (b.income + b.expense) - (a.income + a.expense) })
  return '<div class="overflow-x-auto"><table class="data-table"><thead><tr><th>' + esc(labelHead) +
    '</th><th>Entries</th><th>Income</th><th>Expense</th><th>Balance</th></tr></thead><tbody>' +
    sorted.map(function (r) {
      return '<tr><td data-label="' + esc(labelHead) + '" class="font-semibold">' + esc(r.label) + '</td>' +
        '<td data-label="Entries">' + r.count + '</td>' +
        '<td data-label="Income" class="money text-emerald-700 dark:text-emerald-400">' + esc(formatMoney(r.income)) + '</td>' +
        '<td data-label="Expense" class="money text-red-700 dark:text-red-400">' + esc(formatMoney(r.expense)) + '</td>' +
        '<td data-label="Balance" class="money">' + esc(formatMoney(r.income - r.expense)) + '</td></tr>'
    }).join('') + '</tbody></table></div>'
}

export function reportsPage(root) {
  function paint() {
    const inRange = getActiveEntries().filter(function (e) {
      if (range.from && e.date < range.from) return false
      if (range.to && e.date > range.to) return false
      return true
    })
    const t = totals(inRange)

    const byMonth = groupTotals(inRange, function (e) { return e.date.slice(0, 7) }).map(function (r) {
      return Object.assign({ label: monthLabel(r.key) }, r)
    })
    const bySite = groupTotals(inRange, function (e) { return e.site || 'No project / site' }).map(function (r) {
      return Object.assign({ label: r.key }, r)
    })
    const byMode = groupTotals(inRange, function (e) { return e.mode }).map(function (r) {
      return Object.assign({ label: r.key }, r)
    })

    let html = pageHeader('Reports', 'Totals for the chosen dates. Print this page or save it as a PDF.',
      '<button type="button" class="btn btn-ghost" data-csv>Download CSV</button>' +
      '<button type="button" class="btn" data-print>Print report</button>')

    html += '<div class="panel mb-4 no-print">' +
      '<div class="grid gap-3 sm:grid-cols-3">' +
        '<div class="field"><label class="label" for="repFrom">From date</label>' +
          dateFieldHtml({ id: 'repFrom', value: range.from, label: 'From date' }) + '</div>' +
        '<div class="field"><label class="label" for="repTo">To date</label>' +
          dateFieldHtml({ id: 'repTo', value: range.to, label: 'To date' }) + '</div>' +
        '<div class="field"><span class="label">&nbsp;</span>' +
          '<button type="button" class="btn btn-ghost" data-this-month>This month</button></div>' +
      '</div>' +
    '</div>'

    html += '<div class="panel">' +
      '<div class="mb-4 flex flex-wrap items-center gap-3 border-b border-slate-200 pb-3 dark:border-slate-700">' +
        '<img src="' + LOGO_SRC + '" alt="" style="height:46px;width:auto">' +
        '<div>' +
          '<p class="text-lg font-extrabold tracking-[0.06em] text-navy-900 dark:text-white">' + esc(COMPANY_NAME) + '</p>' +
          '<p class="text-[0.6rem] font-semibold tracking-[0.24em] text-slate-500 dark:text-slate-400">' + esc(COMPANY_TAGLINE) + '</p>' +
          '<p class="hint mt-1">Period: ' + esc(formatDate(range.from) || 'start') + ' to ' + esc(formatDate(range.to) || 'today') + '</p>' +
        '</div>' +
      '</div>' +
      '<div class="mb-4 grid gap-3 sm:grid-cols-3">' +
        '<div><span class="label">Income</span><p class="text-lg font-extrabold text-emerald-700 tabular-nums dark:text-emerald-400">' + esc(formatMoney(t.income)) + '</p></div>' +
        '<div><span class="label">Expense</span><p class="text-lg font-extrabold text-red-700 tabular-nums dark:text-red-400">' + esc(formatMoney(t.expense)) + '</p></div>' +
        '<div><span class="label">Balance</span><p class="text-lg font-extrabold tabular-nums">' + esc(formatMoney(t.balance)) + '</p></div>' +
      '</div>'

    if (!inRange.length) {
      html += emptyState('No entries in this period', 'Change the dates to see a report.')
    } else {
      html += '<h3 class="mt-4 mb-1 text-sm">Month</h3>' + rowsHtml(byMonth, 'Month', 'No entries.', function (a, b) { return a.key < b.key ? 1 : -1 })
      html += '<h3 class="mt-5 mb-1 text-sm">Project / Site</h3>' + rowsHtml(bySite, 'Project / Site', 'No entries with a project name.')
      html += '<h3 class="mt-5 mb-1 text-sm">Payment mode</h3>' + rowsHtml(byMode, 'Payment mode', 'No entries.')
    }
    html += '</div>'

    root.innerHTML = html
    bindDateFields(root)

    root.querySelector('#repFrom').addEventListener('change', function () { range.from = this.value; paint() })
    root.querySelector('#repTo').addEventListener('change', function () { range.to = this.value; paint() })
    root.querySelector('[data-this-month]').addEventListener('click', function () {
      range.from = monthStart()
      range.to = todayISO()
      paint()
    })
    root.querySelector('[data-print]').addEventListener('click', function () { window.print() })
    root.querySelector('[data-csv]').addEventListener('click', function () {
      const lines = ['Date,Type,Party,Amount (INR),Mode,Receipt No']
      inRange.forEach(function (e) {
        lines.push([formatDate(e.date), e.type === 'income' ? 'Income' : 'Expense', e.party,
          (e.amount / 100).toFixed(2), e.mode, e.receiptNo || '']
          .map(function (v) { return /[",\n]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : v })
          .join(','))
      })
      downloadText('nk-builders-report-' + range.from + '-to-' + range.to + '.csv',
        '\uFEFF' + lines.join('\r\n') + '\r\n', 'text/csv;charset=utf-8')
    })
  }

  paint()
  return subscribe(paint)
}
