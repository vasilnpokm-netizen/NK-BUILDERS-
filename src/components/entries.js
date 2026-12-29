import { esc, formatDate, formatMoney } from '../lib/format.js'

/** One table row for an entry. All user text is escaped. */
export function entryRowHtml(entry, options) {
  const opts = options || {}
  const isIncome = entry.type === 'income'
  let html = '<tr>'
  html += '<td data-label="Date" class="whitespace-nowrap">' + esc(formatDate(entry.date)) + '</td>'
  html += '<td data-label="Name"><span class="font-semibold">' + esc(entry.party) + '</span>' +
    (entry.phone ? '<div class="text-xs text-slate-500 dark:text-slate-400">' + esc(entry.phone) + '</div>' : '') +
    (entry.district ? '<div class="text-xs text-slate-500 dark:text-slate-400">' + esc(entry.district) + '</div>' : '') +
    '</td>'
  html += '<td data-label="Project / Site">' + esc(entry.site || entry.description || '—') +
    (isIncome && entry.receiptNo
      ? '<div class="font-mono text-xs text-navy-800 dark:text-cyanbrand">' + esc(entry.receiptNo) + '</div>'
      : '') +
    '</td>'
  html += '<td data-label="Type"><span class="pill ' + (isIncome ? 'pill-inc' : 'pill-exp') + '">' +
    (isIncome ? 'Income' : 'Expense') + '</span></td>'
  html += '<td data-label="Mode" class="hidden whitespace-nowrap sm:table-cell">' + esc(entry.mode) + '</td>'
  html += '<td data-label="Amount" class="money whitespace-nowrap ' +
    (isIncome ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400') + '">' +
    (isIncome ? '+' : '−') + esc(formatMoney(entry.amount)) + '</td>'
  if (!opts.hideActions) {
    html += '<td data-label="Actions" class="whitespace-nowrap">'
    html += '<div class="flex flex-wrap justify-end gap-1.5">'
    html += '<button type="button" class="btn btn-ghost btn-sm" data-act="edit" data-id="' + esc(entry.id) + '">Edit</button>'
    if (isIncome) html += '<button type="button" class="btn btn-ghost btn-sm" data-act="receipt" data-id="' + esc(entry.id) + '">Receipt</button>'
    html += '<button type="button" class="btn btn-ghost btn-sm text-red-600 dark:text-red-400" data-act="delete" data-id="' + esc(entry.id) + '">Delete</button>'
    html += '</div></td>'
  }
  html += '</tr>'
  return html
}

export function tableHead(withActions) {
  return '<thead><tr><th>Date</th><th>Name</th><th>Project / Site</th><th>Type</th><th class="hidden sm:table-cell">Mode</th><th>Amount</th>' +
    (withActions === false ? '' : '<th class="text-right">Actions</th>') +
    '</tr></thead>'
}
