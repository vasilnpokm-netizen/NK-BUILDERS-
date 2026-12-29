import { MONTH_NAMES, companyName, esc, formatDate, formatMoney, monthLabel, todayISO } from '../lib/format.js'
import { getActiveEntries, getState, subscribe, totals } from '../lib/store.js'
import { entryRowHtml, tableHead } from '../components/entries.js'
import { emptyState } from '../lib/ui.js'
import { openReceipt } from '../lib/receipt.js'
import { navigate } from '../lib/router.js'

const view = { q: '', type: '', site: '' }

function greeting() {
  const h = new Date().getHours()
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}

function ymOf(date) {
  return date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0')
}

/** The last n months, oldest first. */
function lastMonths(n) {
  const out = []
  const now = new Date()
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    out.push({
      ym: ymOf(d),
      label: MONTH_NAMES[d.getMonth()].slice(0, 3) + (d.getMonth() === 0 || i === n - 1 ? '' : '')
    })
  }
  return out
}

/** The change from last month, as text and a direction. */
function change(current, previous) {
  if (!previous) return { text: current ? 'new this month' : 'no entries yet', up: current > 0 }
  const diff = current - previous
  const pct = Math.round((diff / previous) * 100)
  if (diff === 0) return { text: 'no change from last month', up: null }
  return {
    text: (diff > 0 ? '▲ ' : '▼ ') + Math.abs(pct) + '% from last month',
    up: diff > 0
  }
}

function changeClass(dir) {
  if (dir === true) return 'text-emerald-600 dark:text-emerald-400'
  if (dir === false) return 'text-red-600 dark:text-red-400'
  return 'text-slate-500 dark:text-slate-400'
}

function chartHtml(months, monthTotals, max) {
  let html = '<div class="chart" role="img" aria-label="Income and expense for the last six months">'
  months.forEach(function (m) {
    const t = monthTotals[m.ym] || { income: 0, expense: 0 }
    const inH = Math.round((t.income / max) * 100)
    const outH = Math.round((t.expense / max) * 100)
    html += '<div class="chart-col">' +
      '<div class="chart-bars">' +
        '<span class="chart-bar chart-in" style="height:' + inH + '%" title="' + esc(m.label) + ' income ' + esc(formatMoney(t.income)) + '"></span>' +
        '<span class="chart-bar chart-out" style="height:' + outH + '%" title="' + esc(m.label) + ' expense ' + esc(formatMoney(t.expense)) + '"></span>' +
      '</div>' +
      '<span class="chart-label">' + esc(m.label) + '</span></div>'
  })
  html += '</div>'
  return html
}

export function dashboardPage(root) {
  function paint(keepSearchFocus) {
    const state = getState()
    const active = getActiveEntries()
    const binCount = state.entries.length - active.length
    const all = totals(active)
    const now = todayISO().slice(0, 7)
    const prevDate = new Date()
    prevDate.setDate(1)
    prevDate.setMonth(prevDate.getMonth() - 1)
    const prev = ymOf(prevDate)

    const thisMonth = totals(active.filter(function (e) { return e.date.slice(0, 7) === now }))
    const lastMonth = totals(active.filter(function (e) { return e.date.slice(0, 7) === prev }))
    const incomeChange = change(thisMonth.income, lastMonth.income)
    const expenseChange = change(thisMonth.expense, lastMonth.expense)

    const months = lastMonths(6)
    const monthTotals = {}
    months.forEach(function (m) { monthTotals[m.ym] = { income: 0, expense: 0 } })
    active.forEach(function (e) {
      const key = e.date.slice(0, 7)
      if (!monthTotals[key]) return
      if (e.type === 'income') monthTotals[key].income += e.amount
      else monthTotals[key].expense += e.amount
    })
    const max = Math.max(1, ...months.map(function (m) {
      return Math.max(monthTotals[m.ym].income, monthTotals[m.ym].expense)
    }))

    const sites = {}
    active.forEach(function (e) { if (e.site) sites[e.site] = true })
    const siteNames = Object.keys(sites).sort(function (a, b) { return a.localeCompare(b) })

    const q = view.q.trim().toLowerCase()
    const recent = active.slice().sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? 1 : -1
      return String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
    }).filter(function (e) {
      if (view.type && e.type !== view.type) return false
      if (view.site && e.site !== view.site) return false
      if (!q) return true
      return [e.party, e.phone, e.site, e.description, e.mode, e.receiptNo || '', formatDate(e.date), formatMoney(e.amount)]
        .join(' ').toLowerCase().indexOf(q) >= 0
    }).slice(0, 8)

    let html = '<div class="mb-5 flex flex-wrap items-end justify-between gap-3">' +
      '<div><h1 class="text-2xl font-extrabold sm:text-3xl">' + greeting() + ', ' + esc(companyName(state.company)) + '</h1>' +
        '<p class="hint mt-1">Income, expense and balance on ' + esc(formatDate(todayISO())) +
        (binCount ? ' · ' + binCount + ' in the recycle bin' : '') + '</p></div>' +
      '<div class="flex flex-wrap gap-2 no-print">' +
        '<a class="btn btn-ghost" href="#/transactions">All entries</a>' +
        '<a class="btn btn-ghost" href="#/reports">Reports</a>' +
      '</div></div>'

    html += '<div class="grid gap-4 lg:grid-cols-3">'

    // Balance card
    html += '<div class="hero-card lg:col-span-1">' +
      '<p class="hero-label">Balance in hand</p>' +
      '<p class="hero-amount">' + esc(formatMoney(all.balance)) + '</p>' +
      '<p class="relative mt-1 text-xs font-medium text-white/70">' +
        esc(formatMoney(all.income)) + ' in · ' + esc(formatMoney(all.expense)) + ' out</p>' +
      '<div class="relative mt-5 flex flex-wrap gap-2">' +
        '<a class="btn btn-cyan" href="#/entry?type=income">+ New Income</a>' +
        '<a class="btn" style="background:rgba(255,255,255,.14);border-color:rgba(255,255,255,.28)" href="#/entry?type=expense">− New Expense</a>' +
      '</div></div>'

    // Income / expense cards
    html += '<div class="grid gap-4 sm:grid-cols-2 lg:col-span-2">' +
      '<div class="stat-card">' +
        '<div class="flex items-center justify-between"><span class="label" style="margin:0">Income · ' + esc(monthLabel(now)) + '</span>' +
          '<span class="pill pill-inc">In</span></div>' +
        '<span class="mt-1 text-2xl font-extrabold tabular-nums text-emerald-700 dark:text-emerald-400">' +
          esc(formatMoney(thisMonth.income)) + '</span>' +
        '<span class="hint ' + changeClass(incomeChange.up) + '">' + esc(incomeChange.text) + '</span>' +
        '<span class="hint">All time: ' + esc(formatMoney(all.income)) + '</span>' +
      '</div>' +
      '<div class="stat-card">' +
        '<div class="flex items-center justify-between"><span class="label" style="margin:0">Expense · ' + esc(monthLabel(now)) + '</span>' +
          '<span class="pill pill-exp">Out</span></div>' +
        '<span class="mt-1 text-2xl font-extrabold tabular-nums text-red-700 dark:text-red-400">' +
          esc(formatMoney(thisMonth.expense)) + '</span>' +
        '<span class="hint ' + changeClass(expenseChange.up === null ? null : !expenseChange.up) + '">' +
          esc(expenseChange.text) + '</span>' +
        '<span class="hint">All time: ' + esc(formatMoney(all.expense)) + '</span>' +
      '</div>' +
      '<div class="panel sm:col-span-2">' +
        '<div class="mb-3 flex flex-wrap items-center justify-between gap-2">' +
          '<h2 class="text-base">Last 6 months</h2>' +
          '<span class="hint"><span class="legend-dot" style="background:linear-gradient(180deg,#55C9E6,#2369B4)"></span>Income' +
            '<span class="legend-dot ml-3" style="background:#d7dfea"></span>Expense</span>' +
        '</div>' +
        chartHtml(months, monthTotals, max) +
        '<p class="hint mt-2">This month: ' + esc(formatMoney(thisMonth.balance)) + ' balance.</p>' +
      '</div>' +
    '</div></div>'

    // Recent entries with search and filter
    html += '<div class="panel mt-4">' +
      '<div class="mb-3 flex flex-wrap items-center justify-between gap-2">' +
        '<h2 class="text-base">Recent entries</h2>' +
        '<span class="hint">' + active.length + ' entries</span>' +
      '</div>' +
      '<div class="mb-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr] no-print">' +
        '<div class="field"><label class="label" for="dSearch">Search</label>' +
          '<input class="input" id="dSearch" type="text" placeholder="Name, phone, receipt no." value="' +
            esc(view.q) + '" autocomplete="off"></div>' +
        '<div class="field"><label class="label" for="dType">Type</label>' +
          '<select class="input" id="dType"><option value="">All types</option>' +
            '<option value="income"' + (view.type === 'income' ? ' selected' : '') + '>Income</option>' +
            '<option value="expense"' + (view.type === 'expense' ? ' selected' : '') + '>Expense</option>' +
          '</select></div>' +
        '<div class="field"><label class="label" for="dSite">Project / Site</label>' +
          '<select class="input" id="dSite"><option value="">All sites</option>' +
            siteNames.map(function (s) {
              return '<option value="' + esc(s) + '"' + (view.site === s ? ' selected' : '') + '>' + esc(s) + '</option>'
            }).join('') +
          '</select></div>' +
      '</div>'

    if (!active.length) {
      html += emptyState('No entries yet', 'Add the first income or expense entry. Receipt numbers start at NK-0001.',
        '<a class="btn btn-primary" href="#/entry">Add the first entry</a>')
    } else if (!recent.length) {
      html += emptyState('No entries match', 'Change the search text, the type or the site.')
    } else {
      html += '<div class="overflow-x-auto"><table class="data-table">' + tableHead() + '<tbody>' +
        recent.map(function (e) { return entryRowHtml(e) }).join('') + '</tbody></table></div>' +
        '<div class="mt-3 no-print"><a class="btn btn-ghost btn-sm" href="#/transactions">See all transactions</a></div>'
    }
    html += '</div>'

    root.innerHTML = html

    let timer = null
    root.querySelector('#dSearch').addEventListener('input', function () {
      const el = this
      clearTimeout(timer)
      timer = setTimeout(function () {
        view.q = el.value
        paint(true)
      }, 200)
    })
    if (keepSearchFocus) {
      const search = root.querySelector('#dSearch')
      search.focus()
      search.setSelectionRange(search.value.length, search.value.length)
    }
    root.querySelector('#dType').addEventListener('change', function () { view.type = this.value; paint() })
    root.querySelector('#dSite').addEventListener('change', function () { view.site = this.value; paint() })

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
  return subscribe(function () { paint(false) })
}

export { formatDate }
