import {
  COMPANY_NAME, COMPANY_TAGLINE, amountInWords, companyAddressLines, companyContactParts,
  esc, formatDate, formatMoney, whatsappNumber
} from './format.js'
import { emblemSvg } from '../components/emblem.js'
import { getState } from './store.js'

function row(label, value) {
  if (!value) return ''
  return '<tr><th>' + esc(label) + '</th><td>' + esc(value) + '</td></tr>'
}

export function receiptHtml(entry) {
  const c = getState().company || {}
  const addr = companyAddressLines(c)
  const contact = companyContactParts(c)

  let html = '<div class="receipt">'
  html += '<div class="flex items-start gap-3">' + emblemSvg(54) + '<div>'
  html += '<p class="rc-name">' + esc(COMPANY_NAME) + '</p>'
  html += '<p class="rc-tag">' + esc(COMPANY_TAGLINE) + '</p>'
  addr.forEach(function (line) { html += '<p class="rc-addr">' + esc(line) + '</p>' })
  if (contact.length) html += '<p class="rc-contact">' + esc(contact.join('  ·  ')) + '</p>'
  html += '</div></div>'
  html += '<div class="rc-rule"><span></span></div>'

  html += '<div class="mb-3 flex flex-wrap items-start justify-between gap-3">'
  html += '<h3>PAYMENT RECEIPT</h3>'
  html += '<table class="rc-meta" style="font-size:.78rem"><tbody>'
  html += '<tr><td style="color:#5d6b7c;text-align:right;padding-right:8px">Receipt No.</td><td><b>' +
    esc(entry.receiptNo || '-') + '</b></td></tr>'
  html += '<tr><td style="color:#5d6b7c;text-align:right;padding-right:8px">Date</td><td>' +
    esc(formatDate(entry.date)) + '</td></tr>'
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

  html += '<div class="rc-sign"><div><b style="font-size:.76rem;color:#111">For ' + esc(COMPANY_NAME) +
    '</b><br>Authorised Signatory</div></div>'
  html += '<p class="rc-foot">Thank you for your payment. This receipt is issued by ' + esc(COMPANY_NAME) + '.</p>'
  html += '</div>'
  return html
}

export function receiptText(entry) {
  const c = getState().company || {}
  const lines = []
  lines.push('*' + COMPANY_NAME + '*')
  lines.push(COMPANY_TAGLINE)
  companyAddressLines(c).forEach(function (l) { lines.push(l) })
  const contact = companyContactParts(c)
  if (contact.length) lines.push(contact.join(' | '))
  lines.push('')
  lines.push('PAYMENT RECEIPT: ' + (entry.receiptNo || '-'))
  lines.push('Date: ' + formatDate(entry.date))
  lines.push('Received from: ' + entry.party)
  if (entry.address) lines.push('Address: ' + entry.address)
  if (entry.district) lines.push('District: ' + entry.district)
  if (entry.phone) lines.push('Phone: ' + entry.phone)
  if (entry.site) lines.push('Project / Site: ' + entry.site)
  if (entry.description) lines.push('Description: ' + entry.description)
  lines.push('Payment mode: ' + entry.mode)
  lines.push('Amount: ' + formatMoney(entry.amount))
  lines.push('Amount in words: ' + amountInWords(entry.amount))
  lines.push('')
  lines.push('Thank you for your payment.')
  lines.push('For ' + COMPANY_NAME + ' — Authorised Signatory')
  return lines.join('\n')
}

export function whatsappLink(entry) {
  const num = whatsappNumber(entry && (entry.phone || entry.mobile))
  return 'https://wa.me/' + num + '?text=' + encodeURIComponent(receiptText(entry || {}))
}

/** Open the prepared receipt message in WhatsApp from a direct user click. */
export function sendInvoiceToWhatsApp(entry) {
  const url = whatsappLink(entry)
  window.open(url, '_blank', 'noopener,noreferrer')
  return url
}

export function openReceipt(entry) {
  const root = document.getElementById('overlay-root')
  const sheet = document.createElement('div')
  sheet.className = 'fixed inset-0 z-[70] overflow-y-auto bg-slate-900/60 p-3 sm:p-6'

  const wa = whatsappNumber(entry.phone)
  sheet.innerHTML =
    '<div class="sheet mx-auto my-2 w-full max-w-[660px] rounded-2xl bg-white p-5 shadow-2xl sm:p-7">' +
      '<div class="no-print mb-3 flex items-center justify-between gap-3">' +
        '<strong class="text-sm text-slate-700">Receipt ' + esc(entry.receiptNo || '') + '</strong>' +
        '<button type="button" data-close class="btn btn-ghost btn-sm">Close</button>' +
      '</div>' +
      '<div data-body>' + receiptHtml(entry) + '</div>' +
      '<div class="no-print mt-5 flex flex-wrap gap-2">' +
        '<button type="button" data-print class="btn">Print / Save as PDF</button>' +
        (wa
          ? '<a class="btn btn-gold" href="' + esc(whatsappLink(entry)) + '" target="_blank" rel="noopener">Send on WhatsApp</a>'
          : '<span class="hint self-center">Add a phone number to send on WhatsApp.</span>') +
      '</div>' +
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
  sheet.addEventListener('click', function (ev) {
    if (ev.target === sheet) close()
  })
  document.addEventListener('keydown', onKey)
  return close
}
