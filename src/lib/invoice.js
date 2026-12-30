// The NK BUILDERS invoice. It is an A4 page, filled from one income entry.
// Company phone and email come from the saved Firestore company settings.
// The invoice is read-only: a change is made by editing the entry.

import {
  amountInWords, companyAddressLines, companyContactParts, companyName, companyTagline, esc, formatDate,
  formatMoney, isVoid, whatsappNumber
} from './format.js'
import { LOGO_SRC } from '../components/brand.js'
import { deleteEntry, getState, restoreEntry } from './store.js'
import { toast } from './ui.js'

/** The address that prints when Settings has no address. */
export const TEMPLATE_ADDRESS = 'Parappil Para, Vengara, Malappuram, Kerala, India'

/** Rupees with Indian grouping, no symbol: 123456 paise -> "1,234.56". */
export function rupeesText(paise) {
  const abs = Math.abs(Math.round(Number(paise) || 0))
  const rupees = Math.floor(abs / 100)
  const p = abs % 100
  return (paise < 0 ? '-' : '') + rupees.toLocaleString('en-IN', { maximumFractionDigits: 0 }) +
    '.' + String(p).padStart(2, '0')
}

/** The company address for the footer: the saved one, or the template one. */
export function footerAddressLines(company) {
  const lines = companyAddressLines(company || {})
  return lines.length ? lines : [TEMPLATE_ADDRESS]
}

function descriptionOf(entry) {
  return entry.description || entry.site || (entry.type === 'income' ? 'Payment received' : 'Payment made')
}

/** The A4 invoice, exactly as it prints. Matches NK_BUILDERS_Invoice.html. */
export function invoiceHtml(entry) {
  const c = getState().company || {}
  const voided = isVoid(entry)
  const name = companyName(c)
  const phone = c.phone || '________'
  const email = c.email || '________'
  const addressLines = footerAddressLines(c)
  const toAddress = [entry.address, entry.district].filter(Boolean).join(', ') || '—'
  const lineAmount = rupeesText(entry.amount)

  const footerSvg =
    '<svg class="inv-footer-art-left" viewBox="0 0 160 112" aria-hidden="true">' +
      '<path d="M0 0H72V112H0Z" fill="#2369b4"/>' +
      '<path d="M0 0H36V40C36 66 53 78 72 78V112C29 112 0 81 0 40Z" fill="#55c9e6"/>' +
      '<path d="M36 0H72V40H36Z" fill="#173366"/><path d="M72 0H110V58H72Z" fill="#55c9e6"/>' +
      '<path d="M110 0H160V28H110Z" fill="#173366"/><path d="M110 34H160V62H110Z" fill="#2369b4"/>' +
      '<path d="M72 70H160V112H72Z" fill="#173366"/>' +
      '<circle cx="20" cy="85" r="4" fill="#173366"/><circle cx="49" cy="85" r="4" fill="#173366"/>' +
      '<circle cx="20" cy="102" r="4" fill="#173366"/><circle cx="49" cy="102" r="4" fill="#173366"/>' +
    '</svg>'

  let html = '<div class="inv-page">'
  html += '<header class="inv-top">' +
    '<div class="inv-logo-box"><img alt="' + esc(name) + ' - Contracting and Engineering" src="' + LOGO_SRC + '"></div>' +
    '<div class="inv-title-band">' +
      '<h1>INVOICE</h1>' +
      '<span class="inv-accent-orb"></span><span class="inv-accent-dot"></span>' +
      (voided ? '<span class="inv-void-chip">VOID</span>' : '') +
    '</div>' +
  '</header>'

  html += '<section class="inv-meta-row">' +
    '<div class="inv-billto">' +
      '<div class="inv-kicker">INVOICE TO:</div>' +
      '<div class="inv-billto-fields">' +
        '<p class="inv-customer-name">' + esc(entry.party || '—') + '</p>' +
        '<div class="inv-contact-line"><span class="inv-contact-label">Phone</span>' +
          '<span class="inv-editable">' + esc(entry.phone || '—') + '</span></div>' +
        '<div class="inv-contact-line"><span class="inv-contact-label">Address</span>' +
          '<span class="inv-editable inv-contact-address">' + esc(toAddress) + '</span></div>' +
      '</div>' +
    '</div>' +
    '<div class="inv-info">' +
      '<div class="inv-info-line"><b>Invoice No:</b><span>' + esc(entry.receiptNo || '—') + '</span></div>' +
      '<div class="inv-info-line"><b>Invoice Date:</b><span>' + esc(formatDate(entry.date)) + '</span></div>' +
    '</div>' +
  '</section>'

  html += '<div class="inv-line"></div>'

  html += '<section class="inv-main">' +
    '<aside class="inv-sidebar">' +
      '<div class="inv-side-section"><h3>PAYMENT METHOD</h3>' +
        '<p class="inv-side-edit">' + esc(entry.mode || '—') + '</p></div>' +
      '<div class="inv-side-section"><h3>PROJECT / SITE</h3>' +
        '<p class="inv-side-edit">' + esc(entry.site || '—') + '</p></div>' +
    '</aside>' +
    '<section class="inv-table-area">' +
      '<table aria-label="Invoice item">' +
        '<thead><tr><th>DESCRIPTION</th><th>PRICE (₹)</th><th>QTY</th><th>AMOUNT (₹)</th></tr></thead>' +
        '<tbody><tr>' +
          '<td class="inv-desc">' + esc(descriptionOf(entry)) + '</td>' +
          '<td class="inv-num">' + esc(lineAmount) + '</td>' +
          '<td class="inv-qty">1</td>' +
          '<td class="inv-line-total">₹<span>' + esc(lineAmount) + '</span></td>' +
        '</tr></tbody>' +
      '</table>' +
      '<div class="inv-totals">' +
        '<div class="inv-total-line final"><strong>TOTAL</strong><strong>' + esc(formatMoney(entry.amount)) + '</strong></div>' +
        '<div class="inv-words"><span class="inv-words-label">Amount in words</span>' +
          '<p class="inv-words-text">' + esc(amountInWords(entry.amount)) + '</p></div>' +
        (voided ? '<p class="inv-void-note">This invoice is VOID. It does not count in the totals. ' +
          'The number stays used and is never given again.</p>' : '') +
      '</div>' +
    '</section>' +
  '</section>'

  html += '<div class="inv-foot-note">Thank you for your business. <strong>We appreciate your trust in ' + esc(name) + '.</strong></div>'

  html += '<footer class="inv-footer">' +
    footerSvg +
    '<div class="inv-footer-copy">' +
      '<strong>' + esc(name) + '</strong><br>' +
      addressLines.map(function (line) { return esc(line) }).join('<br>') +
      '<div class="inv-footer-contact">' +
        '<span>Phone: ' + esc(phone) + '</span>' +
        '<span>Email: ' + esc(email) + '</span>' +
      '</div>' +
    '</div>' +
    '<div class="inv-footer-art-right"></div>' +
  '</footer>'

  if (voided) html += '<div class="inv-void-stamp"><span>VOID</span></div>'
  html += '</div>'
  return html
}

/** The same invoice as plain text, for WhatsApp and the share sheet. */
export function invoiceText(entry) {
  const c = getState().company || {}
  const voided = isVoid(entry)
  const name = companyName(c)
  const lines = []
  lines.push('*' + name + '*')
  lines.push(companyTagline(c))
  lines.push('')
  lines.push('INVOICE' + (voided ? '  *** VOID ***' : ''))
  lines.push('Invoice No: ' + (entry.receiptNo || '—'))
  lines.push('Invoice Date: ' + formatDate(entry.date))
  lines.push('')
  lines.push('INVOICE TO:')
  lines.push(entry.party || '—')
  if (entry.phone) lines.push(entry.phone)
  if (entry.address) lines.push(entry.address)
  if (entry.district) lines.push(entry.district)
  lines.push('')
  lines.push('Payment method: ' + entry.mode)
  if (entry.site) lines.push('Project / Site: ' + entry.site)
  lines.push('Description: ' + descriptionOf(entry))
  lines.push('Price: ' + rupeesText(entry.amount) + ' x 1')
  lines.push('TOTAL: ' + formatMoney(entry.amount))
  lines.push('Amount in words: ' + amountInWords(entry.amount))
  if (voided) {
    lines.push('')
    lines.push('This invoice is VOID. It does not count in the totals. The number is never used again.')
  }
  lines.push('')
  lines.push('Thank you for your business. We appreciate your trust in ' + name + '.')
  lines.push('')
  footerAddressLines(c).forEach(function (line) { lines.push(line) })
  const contact = companyContactParts(c)
  if (contact.length) lines.push(contact.join(' | '))
  return lines.join('\n')
}

export function whatsappLink(entry) {
  const num = whatsappNumber(entry.phone)
  if (!num) return ''
  return 'https://wa.me/' + num + '?text=' + encodeURIComponent(invoiceText(entry))
}

/** Share the invoice text with the phone's share sheet, or copy it. */
export async function shareReceipt(entry) {
  const text = invoiceText(entry)
  if (navigator.share) {
    try {
      await navigator.share({
        title: 'Invoice ' + (entry.receiptNo || '') + ' — ' + companyName(getState().company),
        text: text
      })
      return
    } catch (error) {
      if (error && error.name === 'AbortError') return
    }
  }
  try {
    await navigator.clipboard.writeText(text)
    toast('Invoice copied. Paste it in WhatsApp or email.')
  } catch (error) {
    toast('The invoice could not be copied. Use WhatsApp or print instead.', 'warn')
  }
}

function fileName(entry) {
  const party = String(entry.party || 'invoice').replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '')
  return 'NK-BUILDERS-Invoice-' + (entry.receiptNo || '').replace(/[^A-Za-z0-9-]/g, '') +
    (party ? '-' + party : '') + '.pdf'
}

/**
 * Download the open invoice as a one-page A4 PDF.
 * The page is drawn as a picture, so the colours and the ₹ symbol stay exact.
 */
export async function downloadInvoicePdf(entry, page) {
  const target = page || document.querySelector('#overlay-root .inv-page')
  if (!target) return false
  const scaler = target.parentElement
  const previous = scaler ? scaler.getAttribute('style') : null
  try {
    const [{ jsPDF }, canvasModule] = await Promise.all([import('jspdf'), import('html2canvas-pro')])
    const html2canvas = canvasModule.default || canvasModule
    if (scaler) scaler.setAttribute('style', 'transform:none;height:auto;width:210mm')
    const canvas = await html2canvas(target, {
      scale: 2,
      backgroundColor: '#ffffff',
      useCORS: true,
      logging: false,
      windowWidth: target.scrollWidth,
      windowHeight: target.scrollHeight
    })
    const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true })
    pdf.addImage(canvas.toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, 210, 297, undefined, 'FAST')
    pdf.save(fileName(entry))
    return true
  } catch (error) {
    console.error('Invoice PDF failed:', error)
    toast('The PDF could not be made here. Use Print / Save PDF and choose Save as PDF.', 'warn')
    return false
  } finally {
    if (scaler) {
      if (previous == null) scaler.removeAttribute('style')
      else scaler.setAttribute('style', previous)
    }
  }
}

/** Fit the A4 page into the sheet, so it is one screen on a phone. */
function fitPage(sheet) {
  const scaler = sheet.querySelector('[data-scale]')
  const page = sheet.querySelector('.inv-page')
  const hold = sheet.querySelector('[data-hold]')
  if (!scaler || !page || !hold) return
  const natural = page.offsetWidth || 794
  const available = hold.clientWidth || natural
  const scale = Math.min(1, available / natural)
  scaler.style.transform = 'scale(' + scale + ')'
  scaler.style.height = Math.ceil(page.offsetHeight * scale) + 'px'
}

export function openReceipt(entry) {
  const root = document.getElementById('overlay-root')
  // Only one invoice can be open. A second open replaces the first one.
  root.querySelectorAll('.inv-overlay').forEach(function (old) { old.remove() })
  const printRoot = document.getElementById('print-root')
  if (printRoot) printRoot.innerHTML = ''
  const sheet = document.createElement('div')
  sheet.className = 'inv-overlay fixed inset-0 z-[70] overflow-y-auto bg-slate-900/60 p-3 sm:p-6'
  const wa = whatsappLink(entry)
  const voided = isVoid(entry)

  sheet.innerHTML =
    '<div class="sheet mx-auto my-2 w-full max-w-[820px] rounded-3xl bg-white p-4 shadow-2xl sm:p-6">' +
      '<div class="no-print mb-3 flex items-center justify-between gap-3">' +
        '<strong class="text-sm text-slate-700">Invoice ' + esc(entry.receiptNo || '') +
          (voided ? ' <span class="pill pill-void">VOID</span>' : '') + '</strong>' +
        '<button type="button" data-close class="btn btn-ghost btn-sm">Close</button>' +
      '</div>' +
      '<div data-hold class="iv-hold">' +
        '<div data-scale class="inv-scale">' + invoiceHtml(entry) + '</div>' +
      '</div>' +
      '<div class="no-print mt-4 flex flex-wrap gap-2">' +
        '<button type="button" data-print class="btn btn-primary">Print / Save PDF</button>' +
        '<button type="button" data-pdf class="btn btn-ghost">Download PDF</button>' +
        (wa
          ? '<a class="btn btn-ghost" href="' + esc(wa) + '" target="_blank" rel="noopener">WhatsApp</a>'
          : '') +
        '<button type="button" data-share class="btn btn-ghost">Share</button>' +
        (!voided
          ? '<button type="button" data-void class="btn btn-ghost text-red-600">Void invoice</button>'
          : '<button type="button" data-restore class="btn btn-ghost">Restore invoice</button>') +
      '</div>' +
      '<p class="no-print hint mt-2">' + (voided
        ? 'This invoice is VOID. It stays on record and does not count in the totals.'
        : 'The invoice is read-only. To change it, edit the entry. A void invoice keeps its number.') + '</p>' +
    '</div>'

  root.appendChild(sheet)
  document.body.style.overflow = 'hidden'
  document.body.classList.add('printing-receipt')

  // The print copy is one plain .inv-page outside the fixed, scaled preview.
  // Print CSS shows only #print-root, so exactly one invoice prints.
  if (printRoot) {
    printRoot.innerHTML = ''
    printRoot.appendChild(sheet.querySelector('.inv-page').cloneNode(true))
  }

  fitPage(sheet)
  const onResize = function () { fitPage(sheet) }
  window.addEventListener('resize', onResize)

  function close() {
    sheet.remove()
    if (printRoot) printRoot.innerHTML = ''
    document.body.style.overflow = ''
    document.body.classList.remove('printing-receipt')
    document.removeEventListener('keydown', onKey)
    window.removeEventListener('resize', onResize)
  }
  function onKey(ev) {
    if (ev.key === 'Escape') close()
  }

  sheet.querySelector('[data-close]').addEventListener('click', close)
  sheet.querySelector('[data-print]').addEventListener('click', function () { window.print() })
  sheet.querySelector('[data-pdf]').addEventListener('click', async function () {
    const btn = this
    if (btn.disabled) return
    btn.disabled = true
    const label = btn.textContent
    btn.textContent = 'Making PDF…'
    await downloadInvoicePdf(entry, sheet.querySelector('.inv-page'))
    btn.disabled = false
    btn.textContent = label
  })
  sheet.querySelector('[data-share]').addEventListener('click', function () { shareReceipt(entry) })

  const voidBtn = sheet.querySelector('[data-void]')
  if (voidBtn) {
    voidBtn.addEventListener('click', async function () {
      if (!window.confirm('Void invoice ' + (entry.receiptNo || '') + '?\n\n' + entry.party + '\n' +
        formatMoney(entry.amount) + '\n\nThe invoice stays on record as VOID. It does not count in the totals. ' +
        'The number ' + (entry.receiptNo || '') + ' is never used again.')) return
      try {
        await deleteEntry(entry.id)
        toast('Invoice ' + (entry.receiptNo || '') + ' is VOID.')
        close()
      } catch (error) {
        toast(error && error.message ? error.message : 'The invoice could not be voided.', 'error')
      }
    })
  }

  const backBtn = sheet.querySelector('[data-restore]')
  if (backBtn) {
    backBtn.addEventListener('click', async function () {
      if (!window.confirm('Bring invoice ' + (entry.receiptNo || '') + ' back? It counts in the totals again.')) return
      try {
        await restoreEntry(entry.id)
        toast('Invoice ' + (entry.receiptNo || '') + ' is active again.')
        close()
      } catch (error) {
        toast(error && error.message ? error.message : 'The invoice could not be restored.', 'error')
      }
    })
  }

  sheet.addEventListener('click', function (ev) {
    if (ev.target === sheet) close()
  })
  document.addEventListener('keydown', onKey)
  return close
}
