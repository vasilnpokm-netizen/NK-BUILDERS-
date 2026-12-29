import { esc, formatDate, formatDateTime, formatMoney, isDeleted } from '../lib/format.js'
import { getState, purgeDeleted, purgeEntry, restoreEntry, subscribe, totals } from '../lib/store.js'
import { emptyState, pageHeader, toast } from '../lib/ui.js'
import { firestoreErrorText } from '../lib/cloud.js'

const filters = { q: '', site: '' }

function failText(error) {
  if (error && error.message && !error.code) return error.message
  return firestoreErrorText(error)
}

function binList() {
  return getState().entries.filter(isDeleted).sort(function (a, b) {
    return String(b.deletedAt || '').localeCompare(String(a.deletedAt || ''))
  })
}

function matches(entry) {
  if (filters.site && entry.site !== filters.site) return false
  if (filters.q) {
    const hay = [entry.party, entry.phone, entry.site, entry.description, entry.mode,
      entry.receiptNo || '', formatMoney(entry.amount)].join(' ').toLowerCase()
    if (hay.indexOf(filters.q.toLowerCase()) === -1) return false
  }
  return true
}

export function recycleBinPage(root) {
  let busy = false

  function paint(keepSearchFocus) {
    const all = binList()
    const shown = all.filter(matches)
    const sites = {}
    all.forEach(function (e) { if (e.site) sites[e.site] = true })
    const siteNames = Object.keys(sites).sort(function (a, b) { return a.localeCompare(b) })

    const subtitle = all.length === 0
      ? 'Deleted entries come here first. They do not count in the totals.'
      : all.length + (all.length === 1
        ? ' deleted entry. It does not count in the totals.'
        : ' deleted entries. They do not count in the totals.')

    let html = pageHeader('Recycle Bin', subtitle,
      '<button type="button" class="btn btn-danger" data-purge-all' + (all.length ? '' : ' disabled') +
        '>Delete all for good</button>')

    html += '<div class="panel mb-4">' +
      '<div class="grid gap-3 sm:grid-cols-2">' +
        '<div class="field"><label class="label" for="bSearch">Search</label>' +
          '<input class="input" id="bSearch" type="text" placeholder="Name, phone, receipt no." value="' +
            esc(filters.q) + '" autocomplete="off"></div>' +
        '<div class="field"><label class="label" for="bSite">Project / Site</label>' +
          '<select class="input" id="bSite"><option value="">All sites</option>' +
          siteNames.map(function (s) {
            return '<option value="' + esc(s) + '"' + (filters.site === s ? ' selected' : '') + '>' + esc(s) + '</option>'
          }).join('') +
          '</select></div>' +
      '</div>' +
    '</div>'

    html += '<div class="panel">'
    if (!all.length) {
      html += emptyState('The recycle bin is empty', 'A deleted entry comes here first. You can restore it later.',
        '<a class="btn btn-primary" href="#/transactions">All transactions</a>')
    } else if (!shown.length) {
      html += emptyState('No deleted entries match', 'Change the search text or the site.')
    } else {
      html += '<div class="overflow-x-auto"><table class="data-table">' +
        '<thead><tr><th>Date</th><th>Name</th><th class="hidden sm:table-cell">Project / Site</th>' +
        '<th class="hidden sm:table-cell">Type</th><th>Amount</th><th class="hidden sm:table-cell">Deleted</th>' +
        '<th class="text-right">Actions</th></tr></thead><tbody>'
      shown.forEach(function (e) {
        const isIncome = e.type === 'income'
        html += '<tr>' +
          '<td data-label="Date" class="whitespace-nowrap">' + esc(formatDate(e.date)) + '</td>' +
          '<td data-label="Name"><span class="font-semibold">' + esc(e.party) + '</span>' +
            (e.receiptNo ? '<div class="font-mono text-xs text-slate-500 dark:text-slate-400">' + esc(e.receiptNo) + '</div>' : '') +
          '</td>' +
          '<td data-label="Project" class="hidden sm:table-cell">' + esc(e.site || e.description || '—') + '</td>' +
          '<td data-label="Type" class="hidden sm:table-cell"><span class="pill ' +
            (isIncome ? 'pill-inc' : 'pill-exp') + '">' + (isIncome ? 'Income' : 'Expense') + '</span></td>' +
          '<td data-label="Amount" class="money whitespace-nowrap">' + esc(formatMoney(e.amount)) + '</td>' +
          '<td data-label="Deleted" class="hidden whitespace-nowrap sm:table-cell">' +
            esc(formatDateTime(e.deletedAt)) + '</td>' +
          '<td data-label="Actions" class="whitespace-nowrap text-right">' +
            '<div class="flex flex-wrap justify-end gap-1.5">' +
              '<button type="button" class="btn btn-ghost btn-sm" data-restore="' + esc(e.id) + '">Restore</button>' +
              '<button type="button" class="btn btn-ghost btn-sm text-red-600 dark:text-red-400" data-purge="' +
                esc(e.id) + '">Delete for good</button>' +
            '</div></td>' +
          '</tr>'
      })
      html += '</tbody></table></div>'
      const t = totals(shown)
      html += '<div class="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-slate-200 pt-3 text-sm dark:border-slate-700">' +
        '<span class="hint">' + shown.length + (shown.length === 1 ? ' entry' : ' entries') +
          (shown.length !== all.length ? ' of ' + all.length : '') + ' · not in the totals</span>' +
        '<span class="flex flex-wrap gap-x-4 gap-y-1">' +
          '<span>Income <b class="text-emerald-700 dark:text-emerald-400">' + esc(formatMoney(t.income)) + '</b></span>' +
          '<span>Expense <b class="text-red-700 dark:text-red-400">' + esc(formatMoney(t.expense)) + '</b></span>' +
        '</span></div>'
      html += '<p class="hint mt-2">A restored receipt keeps its number. A number is never used again.</p>'
    }
    html += '</div>'

    root.innerHTML = html

    const search = root.querySelector('#bSearch')
    let timer = null
    search.addEventListener('input', function () {
      const el = this
      clearTimeout(timer)
      timer = setTimeout(function () {
        filters.q = el.value.trim()
        paint(true)
      }, 200)
    })
    if (keepSearchFocus) {
      search.focus()
      search.setSelectionRange(search.value.length, search.value.length)
    }
    root.querySelector('#bSite').addEventListener('change', function () {
      filters.site = this.value
      paint()
    })

    root.querySelectorAll('button[data-restore]').forEach(function (btn) {
      btn.addEventListener('click', function () { bringBack(btn.dataset.restore) })
    })
    root.querySelectorAll('button[data-purge]').forEach(function (btn) {
      btn.addEventListener('click', function () { removeForGood(btn.dataset.purge) })
    })
    root.querySelector('[data-purge-all]').addEventListener('click', removeAllForGood)
  }

  async function bringBack(id) {
    if (busy) return
    const entry = getState().entries.filter(function (e) { return e.id === id })[0]
    if (!entry) return
    if (!window.confirm('Restore this entry?\n\n' + formatDate(entry.date) + ' · ' + entry.party + '\n' +
      formatMoney(entry.amount) + ' (' + (entry.type === 'income' ? 'Income' : 'Expense') + ')')) return
    busy = true
    try {
      await restoreEntry(id)
      toast('Entry restored: ' + entry.party)
    } catch (error) {
      toast(failText(error), 'error')
    }
    busy = false
  }

  async function removeForGood(id) {
    if (busy) return
    const entry = getState().entries.filter(function (e) { return e.id === id })[0]
    if (!entry) return
    if (!window.confirm('Delete this entry for good?\n\n' + formatDate(entry.date) + ' · ' + entry.party + '\n' +
      'This cannot be undone. Take a backup first.')) return
    if (!window.confirm('Are you sure? The entry is removed from the cloud.')) return
    busy = true
    try {
      await purgeEntry(id)
      toast('Entry removed for good.')
    } catch (error) {
      toast(failText(error), 'error')
    }
    busy = false
  }

  async function removeAllForGood() {
    if (busy) return
    const all = binList()
    if (!all.length) return toast('The recycle bin is empty.', 'warn')
    if (!window.confirm('Delete all ' + all.length + ' entries in the recycle bin for good? This cannot be undone.')) return
    if (!window.confirm('Are you sure? Take a backup first if you may need these entries.')) return
    busy = true
    try {
      const n = await purgeDeleted()
      toast(n + (n === 1 ? ' entry' : ' entries') + ' removed for good.')
    } catch (error) {
      toast(failText(error), 'error')
    }
    busy = false
  }

  paint()
  return subscribe(function () { paint(false) })
}

/** The number shown on the Transactions link. */
export function deletedCount() {
  return getState().entries.filter(isDeleted).length
}

