import {
  amountInWords, companyAddressLines, companyContactParts, companyName, companyTagline, esc, formatDate,
  formatMoney, isVoid, whatsappNumber
} from './format.js'
import { LOGO_SRC } from '../components/brand.js'
import { deleteEntry, getState, restoreEntry } from './store.js'
import { toast } from './ui.js'

function row(label, value) {
  if (!value) return ''
  return '<tr><th>' + esc(label) + '</th><td>' + esc(value) + '</td></tr>'
}

/** The printable receipt. A cancelled receipt prints with a VOID mark. */
export function receiptHtml(entry) {
  const c = getState().company || {}
  const addr = companyAddressLines(c)
  const contact = companyContactParts(c)
  const voided = isVoid(entry)

  let html = '<div class="receipt">'
  if (voided) html += '<div class="rc-void"><span>VOID</span></div>'
  html += '<div class="flex items-start gap-3">' +
      '<img class="rc-logo" src="' + LOGO_SRC + '" alt="' + esc(companyName(c)) + ' logo">' +
      '<div>' +
        '<p class="rc-name">' + esc(companyName(c)) + '</p>' +
        '<p class="rc-tag">' + esc(companyTagline(c)) + '</p>'
  addr.forEach(function (line) { html += '<p class="rc-addr">' + esc(line) + '</p>' })
  if (contact.length) html += '<p class="rc-contact">' + esc(contact.join('  ·  ')) + '</p>'
  html += '</div></div>'
  html += '<div class="rc-rule"></div>'

  html += '<div class="mb-3 flex flex-wrap items-start justify-between gap-3">'
  html += '<h3>PAYMENT RECEIPT</h3>'
  html += '<table class="rc-meta" style="font-size:.78rem"><tbody>'
  html += '<tr><td style="color:#5d6b7c;text-align:right;padding-right:8px">Receipt No.</td><td><b>' +
    esc(entry.receiptNo || '-') + '</b></td></tr>'
  html += '<tr><td style="color:#5d6b7c;text-align:right;padding-right:8px">Date</td><td>' +
    esc(formatDate(entry.date)) + '</td></tr>'
  if (voided) {
    html += '<tr><td style="color:#b91c1c;text-align:right;padding-right:8px">Status</td>' +
      '<td style="color:#b91c1c;font-weight:800">VOID</td></tr>'
  }
  html += '</tbody></table></div>'

  html += '<div class="mb-3"><h4>Received from</h4><table class="lines"><tbody>'
  html += row('Name', entry.party)
  html += row('Address', entry.address)
  html += row('District', entry.district)
  html += row('Phone', entry.phone)
  html += '</tbody></table></div>'

  html += '<table class="lines"><tbody>'
  html += row('Project / Site', entry.site)
  html += row('Description', entry.description)
  html += row('Payment mode', entry.mode)
  html += row('Amount in words', amountInWords(entry.amount))
  html += '</tbody></table>'

  html += '<div class="mt-3 flex flex-wrap items-center justify-between gap-3">' +
    '<span style="font-size:.68rem;letter-spacing:1px;text-transform:uppercase;color:#5d6b7c">Amount</span>' +
    '<span class="rc-figure">' + esc(formatMoney(entry.amount)) + '</span></div>'

  if (voided) {
    html += '<p class="rc-void-note">This receipt is VOID. It does not count in the totals. ' +
      'The number stays used and is never given again.</p>'
  }

  html += '<div class="rc-sign"><div><b style="font-size:.76rem;color:#111">For ' + esc(companyName(c)) +
    '</b><br>Authorised Signatory</div></div>'
  html += '<p class="rc-foot">Thank you for your payment. This receipt is issued by ' + esc(companyName(c)) + '.</p>'
  html += '</div>'
  return html
}

export function receiptText(entry) {
  const c = getState().company || {}
  const voided = isVoid(entry)
  const lines = []
  lines.push('*' + companyName(c) + '*')
  lines.push(companyTagline(c))
  companyAddressLines(c).forEach(function (l) { lines.push(l) })
  const contact = companyContactParts(c)
  if (contact.length) lines.push(contact.join(' | '))
  lines.push('')
  lines.push('PAYMENT RECEIPT: ' + (entry.receiptNo || '-') + (voided ? '  *** VOID ***' : ''))
  lines.push('Date: ' + formatDate(entry.date))
  lines.push('Name: ' + entry.party)
  if (entry.address) lines.push('Address: ' + entry.address)
  if (entry.district) lines.push('District: ' + entry.district)
  if (entry.phone) lines.push('Phone: ' + entry.phone)
  if (entry.site) lines.push('Project / Site: ' + entry.site)
  if (entry.description) lines.push('Description: ' + entry.description)
  lines.push('Payment mode: ' + entry.mode)
  lines.push('Amount: ' + formatMoney(entry.amount))
  lines.push('Amount in words: ' + amountInWords(entry.amount))
  if (voided) {
    lines.push('')
    lines.push('This receipt is VOID. It does not count in the totals. The number is never used again.')
  }
  lines.push('')
  lines.push('Thank you for your payment.')
  lines.push('For ' + companyName(c) + ' — Authorised Signatory')
  return lines.join('\n')
}

export function whatsappLink(entry) {
  const num = whatsappNumber(entry.phone)
  if (!num) return ''
  return 'https://wa.me/' + num + '?text=' + encodeURIComponent(receiptText(entry))
}

/** Share the receipt text with the phone's share sheet, or copy it. */
export async function shareReceipt(entry) {
  const text = receiptText(entry)
  if (navigator.share) {
    try {
      await navigator.share({ title: 'Receipt ' + (entry.receiptNo || '') + ' — ' + companyName(getState().company), text: text })
      return
    } catch (error) {
      if (error && error.name === 'AbortError') return
    }
  }
  try {
    await navigator.clipboard.writeText(text)
    toast('Receipt copied. Paste it in WhatsApp or email.')
  } catch (error) {
    toast('The receipt could not be copied. Use WhatsApp or print instead.', 'warn')
  }
}

export function openReceipt(entry) {
  const root = document.getElementById('overlay-root')
  const sheet = document.createElement('div')
  sheet.className = 'fixed inset-0 z-[70] overflow-y-auto bg-slate-900/60 p-3 sm:p-6'
  const wa = whatsappLink(entry)
  const voided = isVoid(entry)

  sheet.innerHTML =
    '<div class="sheet mx-auto my-2 w-full max-w-[660px] rounded-3xl bg-white p-5 shadow-2xl sm:p-7">' +
      '<div class="no-print mb-3 flex items-center justify-between gap-3">' +
        '<strong class="text-sm text-slate-700">Receipt ' + esc(entry.receiptNo || '') +
          (voided ? ' <span class="pill pill-void">VOID</span>' : '') + '</strong>' +
        '<button type="button" data-close class="btn btn-ghost btn-sm">Close</button>' +
      '</div>' +
      '<div data-body>' + receiptHtml(entry) + '</div>' +
      '<div class="no-print mt-5 flex flex-wrap gap-2">' +
        '<button type="button" data-print class="btn btn-primary">Print / Save as PDF</button>' +
        '<button type="button" data-share class="btn btn-ghost">Share</button>' +
        (wa
          ? '<a class="btn btn-ghost" href="' + esc(wa) + '" target="_blank" rel="noopener">WhatsApp</a>'
          : '') +
        (!voided
          ? '<button type="button" data-void class="btn btn-ghost text-red-600">Void receipt</button>'
          : '<button type="button" data-restore class="btn btn-ghost">Restore receipt</button>') +
      '</div>' +
      '<p class="no-print hint mt-2">' + (voided
        ? 'This receipt is VOID. It stays on record and does not count in the totals.'
        : 'A void receipt keeps its number and never counts in the totals.') + '</p>' +
    '</div>'

  root.appendChild(sheet)
  document.body.style.overflow = 'hidden'
  document.body.classList.add('printing-receipt')

  function close() {
    sheet.remove()
    document.body.style.overflow = ''
    document.body.classList.remove('printing-receipt')
    document.removeEventListener('keydown', onKey)
  }
  function onKey(ev) {
    if (ev.key === 'Escape') close()
  }
  sheet.querySelector('[data-close]').addEventListener('click', close)
  sheet.querySelector('[data-print]').addEventListener('click', function () { window.print() })
  sheet.querySelector('[data-share]').addEventListener('click', function () { shareReceipt(entry) })

  const voidBtn = sheet.querySelector('[data-void]')
  if (voidBtn) {
    voidBtn.addEventListener('click', async function () {
      if (!window.confirm('Void receipt ' + (entry.receiptNo || '') + '?\n\n' + entry.party + '\n' +
        formatMoney(entry.amount) + '\n\nThe receipt stays on record as VOID. It does not count in the totals. ' +
        'The number ' + (entry.receiptNo || '') + ' is never used again.')) return
      try {
        await deleteEntry(entry.id)
        toast('Receipt ' + (entry.receiptNo || '') + ' is VOID.')
        close()
      } catch (error) {
        toast(error && error.message ? error.message : 'The receipt could not be voided.', 'error')
      }
    })
  }

  const backBtn = sheet.querySelector('[data-restore]')
  if (backBtn) {
    backBtn.addEventListener('click', async function () {
      if (!window.confirm('Bring receipt ' + (entry.receiptNo || '') + ' back? It counts in the totals again.')) return
      try {
        await restoreEntry(entry.id)
        toast('Receipt ' + (entry.receiptNo || '') + ' is active again.')
        close()
      } catch (error) {
        toast(error && error.message ? error.message : 'The receipt could not be restored.', 'error')
      }
    })
  }

  sheet.addEventListener('click', function (ev) {
    if (ev.target === sheet) close()
  })
  document.addEventListener('keydown', onKey)
  return close
}
