import { esc, formatDate, formatMoney, formatRupeesPlain } from '../lib/format.js'
import { deleteEntry, getActiveEntries, getEntry, getState, subscribe, totals } from '../lib/store.js'
import { entryRowHtml, tableHead } from '../components/entries.js'
import { emptyState, pageHeader, toast } from '../lib/ui.js'
import { openReceipt } from '../lib/receipt.js'
import { firestoreErrorText } from '../lib/cloud.js'
import { navigate } from '../lib/router.js'
import { bindDateFields, dateFieldHtml } from '../lib/datepicker.js'

const filters = { from: '', to: '', site: '', type: '', q: '' }

function sorted(list) {
  return list.slice().sort(function (a, b) {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1
    return String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
  })
}

function matches(entry) {
  if (filters.from && entry.date < filters.from) return false
  if (filters.to && entry.date > filters.to) return false
  if (filters.site && entry.site !== filters.site) return false
  if (filters.type && entry.type !== filters.type) return false
  if (filters.q) {
    const hay = [entry.party, entry.phone, entry.address, entry.district, entry.site, entry.description,
      entry.mode, entry.receiptNo || '', formatRupeesPlain(entry.amount), formatDate(entry.date)]
      .join(' ').toLowerCase()
    if (hay.indexOf(filters.q) === -1) return false
  }
  return true
}

export function transactionsPage(root) {
  function paint(keepSearchFocus) {
    const all = sorted(getActiveEntries())
    const shown = all.filter(matches)
    const t = totals(shown)
    const sites = {}
    all.forEach(function (e) { if (e.site) sites[e.site] = true })
    const siteNames = Object.keys(sites).sort(function (a, b) { return a.localeCompare(b) })
    const binCount = getState().entries.length - all.length

    let html = pageHeader('Transactions', all.length + ' entries in Cloud Firestore.',
      '<a class="btn btn-primary" href="#/entry">+ New entry</a>' +
      '<a class="btn btn-ghost" href="#/recycle-bin">Recycle bin' +
        (binCount ? ' (' + binCount + ')' : '') + '</a>' +
      '<button type="button" class="btn btn-ghost" data-reset>Clear filters</button>')

    html += '<div class="panel mb-4">' +
      '<div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">' +
        '<div class="field"><label class="label" for="fFrom">From date</label>' +
          dateFieldHtml({ id: 'fFrom', value: filters.from, label: 'From date', placeholder: 'Any date' }) + '</div>' +
        '<div class="field"><label class="label" for="fTo">To date</label>' +
          dateFieldHtml({ id: 'fTo', value: filters.to, label: 'To date', placeholder: 'Any date' }) + '</div>' +
        '<div class="field"><label class="label" for="fType">Type</label>' +
          '<select class="input" id="fType">' +
            '<option value="">All types</option>' +
            '<option value="income"' + (filters.type === 'income' ? ' selected' : '') + '>Income</option>' +
            '<option value="expense"' + (filters.type === 'expense' ? ' selected' : '') + '>Expense</option>' +
          '</select></div>' +
        '<div class="field"><label class="label" for="fSite">Project / Site</label>' +
          '<select class="input" id="fSite"><option value="">All sites</option>' +
          siteNames.map(function (s) {
            return '<option value="' + esc(s) + '"' + (filters.site === s ? ' selected' : '') + '>' + esc(s) + '</option>'
          }).join('') +
          '</select></div>' +
        '<div class="field"><label class="label" for="fSearch">Search</label>' +
          '<input class="input" id="fSearch" type="text" placeholder="Name, phone, receipt no." value="' + esc(filters.q) + '" autocomplete="off"></div>' +
      '</div>' +
    '</div>'

    html += '<div class="panel">'
    if (!all.length) {
      html += emptyState('No transactions yet', 'Every income and expense entry will appear here.',
        '<a class="btn btn-primary" href="#/entry">Add an entry</a>')
    } else if (!shown.length) {
      html += emptyState('No entries match the filters', 'Change the dates, type or search text.')
    } else {
      html += '<div class="overflow-x-auto"><table class="data-table">' + tableHead() + '<tbody>' +
        shown.map(function (e) { return entryRowHtml(e) }).join('') + '</tbody></table></div>'
    }
    html += '<div class="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-slate-200 pt-3 text-sm dark:border-slate-700">' +
      '<span class="hint">' + shown.length + (shown.length === 1 ? ' entry' : ' entries') +
        (shown.length !== all.length ? ' of ' + all.length : '') + '</span>' +
      '<span class="flex flex-wrap gap-x-4 gap-y-1">' +
        '<span>Income <b class="text-emerald-700 dark:text-emerald-400">' + esc(formatMoney(t.income)) + '</b></span>' +
        '<span>Expense <b class="text-red-700 dark:text-red-400">' + esc(formatMoney(t.expense)) + '</b></span>' +
        '<span>Balance <b>' + esc(formatMoney(t.balance)) + '</b></span>' +
      '</span></div>'
    html += '</div>'

    root.innerHTML = html
    bindDateFields(root)

    root.querySelector('#fFrom').addEventListener('change', function () { filters.from = this.value; paint() })
    root.querySelector('#fTo').addEventListener('change', function () { filters.to = this.value; paint() })
    root.querySelector('#fType').addEventListener('change', function () { filters.type = this.value; paint() })
    root.querySelector('#fSite').addEventListener('change', function () { filters.site = this.value; paint() })
    let searchTimer = null
    root.querySelector('#fSearch').addEventListener('input', function () {
      const el = this
      clearTimeout(searchTimer)
      searchTimer = setTimeout(function () {
        filters.q = el.value.trim().toLowerCase()
        paint(true)
      }, 200)
    })
    if (keepSearchFocus) {
      const search = root.querySelector('#fSearch')
      search.focus()
      search.setSelectionRange(search.value.length, search.value.length)
    }
    root.querySelector('[data-reset]').addEventListener('click', function () {
      filters.from = ''; filters.to = ''; filters.site = ''; filters.type = ''; filters.q = ''
      paint()
    })

    root.querySelectorAll('button[data-act]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const entry = getEntry(btn.dataset.id)
        if (!entry) return
        if (btn.dataset.act === 'edit') navigate('/entry/' + entry.id)
        else if (btn.dataset.act === 'receipt') openReceipt(entry)
        else if (btn.dataset.act === 'delete') removeEntry(entry)
      })
    })
  }

  async function removeEntry(entry) {
    const message = 'Move this entry to the recycle bin?\n\n' + formatDate(entry.date) + ' · ' + entry.party + '\n' +
      formatMoney(entry.amount) + ' (' + (entry.type === 'income' ? 'Income' : 'Expense') + ')\n\n' +
      'It does not count in the totals. You can restore it from the recycle bin.' +
      (entry.receiptNo ? '\nReceipt ' + entry.receiptNo + ' is cancelled. That number is never used again.' : '')
    if (!window.confirm(message)) return
    try {
      if (await deleteEntry(entry.id)) toast('Entry moved to the recycle bin.')
      else toast('The entry could not be moved to the recycle bin.', 'error')
    } catch (error) {
      toast(firestoreErrorText(error), 'error')
    }
  }

  paint()
  return subscribe(function () { paint(false) })
}
