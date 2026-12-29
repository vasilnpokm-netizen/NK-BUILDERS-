// Formatting, validation and data-cleaning helpers.
// Money is always kept as whole paise (integers), so totals stay exact.

export const COMPANY_NAME = 'NK BUILDERS'
export const COMPANY_TAGLINE = 'CONTRACTING AND ENGINEERING'
export const MODES = ['Cash', 'UPI', 'Bank', 'Cheque']
export const DISTRICTS = [
  'Thiruvananthapuram', 'Kollam', 'Pathanamthitta', 'Alappuzha', 'Kottayam', 'Idukki',
  'Ernakulam', 'Thrissur', 'Palakkad', 'Malappuram', 'Kozhikode', 'Wayanad', 'Kannur', 'Kasaragod'
]

export function esc(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export function uid() {
  if (window.crypto && window.crypto.randomUUID) return window.crypto.randomUUID()
  return 'e' + Date.now().toString(36) + Math.random().toString(36).slice(2, 9)
}

export function pad2(n) {
  return String(n).padStart(2, '0')
}

export function todayISO() {
  const d = new Date()
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate())
}

export function isValidISODate(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  const p = s.split('-').map(Number)
  const d = new Date(p[0], p[1] - 1, p[2])
  return d.getFullYear() === p[0] && d.getMonth() === p[1] - 1 && d.getDate() === p[2]
}

function dateObject(value) {
  let input = value
  if (input && typeof input === 'object' && typeof input.toDate === 'function') {
    try { input = input.toDate() } catch (error) { return null }
  }
  if (input instanceof Date) return isNaN(input.getTime()) ? null : input
  if (typeof input === 'number' || typeof input === 'string') {
    const parsed = new Date(input)
    return isNaN(parsed.getTime()) ? null : parsed
  }
  return null
}

/** Display a date as DD/MM/YYYY. Accepts ISO strings, Date and Firestore Timestamp. */
export function formatDate(value) {
  if (value == null || value === '') return ''

  let input = value
  if (input && typeof input === 'object' && typeof input.toDate === 'function') {
    try { input = input.toDate() } catch (error) { return '' }
  }

  if (typeof input === 'string') {
    const trimmed = input.trim()
    if (!trimmed) return ''

    // Handle date-only strings without parsing them as UTC.
    const iso = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/)
    if (iso) {
      if (!isValidISODate(trimmed)) return trimmed
      return iso[3] + '/' + iso[2] + '/' + iso[1]
    }

    // Avoid re-parsing a date that is already in the requested display format.
    const dmy = trimmed.match(/^(\d{2})\/(\d{2})\/(\d{4})$/)
    if (dmy) return trimmed
  }

  const date = dateObject(input)
  if (!date) return String(value)
  return pad2(date.getDate()) + '/' + pad2(date.getMonth() + 1) + '/' + date.getFullYear()
}

/** Display a timestamp as DD/MM/YYYY HH:MM (24-hour local time). */
export function formatDateTime(value) {
  if (value == null || value === '') return ''
  let input = value
  if (input && typeof input === 'object' && typeof input.toDate === 'function') {
    try { input = input.toDate() } catch (error) { return '' }
  }
  const date = dateObject(input)
  if (!date) return formatDate(value)
  return formatDate(date) + ' ' + pad2(date.getHours()) + ':' + pad2(date.getMinutes())
}

export function formatMoney(paise) {
  const neg = paise < 0
  const abs = Math.abs(Math.round(paise))
  const rupees = Math.floor(abs / 100)
  const p = abs % 100
  const grouped = rupees.toLocaleString('en-IN', { maximumFractionDigits: 0 })
  return (neg ? '-' : '') + '\u20B9' + grouped + '.' + pad2(p)
}

export function formatRupeesPlain(paise) {
  const abs = Math.abs(Math.round(paise))
  const rupees = Math.floor(abs / 100)
  const p = abs % 100
  return (paise < 0 ? '-' : '') + String(rupees) + '.' + pad2(p)
}

/** "1,234.50" -> 123450 paise, or null. */
export function parsePaise(raw) {
  const s = String(raw == null ? '' : raw).trim().replace(/[\u20B9,\s]/g, '')
  if (!s) return null
  if (!/^\d{1,12}(\.\d{1,2})?$/.test(s)) return null
  const parts = s.split('.')
  const rupees = parseInt(parts[0], 10)
  const paise = parts[1] ? parseInt((parts[1] + '00').slice(0, 2), 10) : 0
  if (!isFinite(rupees)) return null
  const total = rupees * 100 + paise
  if (total <= 0) return null
  return total
}

const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
  'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen']
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety']

function twoDigitWords(n) {
  if (n < 20) return ONES[n]
  const t = Math.floor(n / 10)
  const u = n % 10
  return TENS[t] + (u ? ' ' + ONES[u] : '')
}

function threeDigitWords(n) {
  const h = Math.floor(n / 100)
  const r = n % 100
  let out = ''
  if (h) out += ONES[h] + ' Hundred'
  if (r) out += (out ? ' ' : '') + twoDigitWords(r)
  return out
}

/** Indian numbering: arab / crore / lakh / thousand. */
function integerWords(n) {
  if (!isFinite(n) || n < 0) return ''
  if (n === 0) return 'Zero'
  if (n >= 1e9) {
    const a = Math.floor(n / 1e9)
    const ar = n % 1e9
    return integerWords(a) + ' Arab' + (ar ? ' ' + integerWords(ar) : '')
  }
  if (n >= 1e7) {
    const c = Math.floor(n / 1e7)
    const cr = n % 1e7
    return integerWords(c) + ' Crore' + (cr ? ' ' + integerWords(cr) : '')
  }
  const out = []
  const lakh = Math.floor(n / 1e5)
  if (lakh) { out.push(twoDigitWords(lakh) + ' Lakh'); n %= 1e5 }
  const thousand = Math.floor(n / 1000)
  if (thousand) { out.push(twoDigitWords(thousand) + ' Thousand'); n %= 1000 }
  if (n) out.push(threeDigitWords(n))
  return out.join(' ')
}

export function amountInWords(paise) {
  const rupees = Math.floor(paise / 100)
  const p = paise % 100
  let text = 'Rupees ' + integerWords(rupees)
  if (p) text += ' and ' + twoDigitWords(p) + ' Paise'
  return text + ' Only'
}

export function normalizePhone(raw) {
  let digits = String(raw == null ? '' : raw).replace(/\D/g, '')
  if (!digits) return ''
  if (digits.length === 12 && digits.indexOf('91') === 0) digits = digits.slice(2)
  if (digits.length === 11 && digits.charAt(0) === '0') digits = digits.slice(1)
  return digits
}

export function isValidPhone(raw) {
  const d = normalizePhone(raw)
  return d === '' || /^[6-9]\d{9}$/.test(d)
}

export function whatsappNumber(raw) {
  const d = normalizePhone(raw)
  return /^[6-9]\d{9}$/.test(d) ? '91' + d : ''
}

export function text(value, max) {
  return String(value == null ? '' : value).replace(/\s+/g, ' ').trim().slice(0, max)
}

export function csvCell(value) {
  let s = String(value == null ? '' : value)
  if (/[",\n\r]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"'
  return s
}

export const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December']

export function monthLabel(ym) {
  const parts = String(ym).split('-')
  const idx = Number(parts[1]) - 1
  return (MONTH_NAMES[idx] || parts[1]) + ' ' + parts[0]
}

/* ---------- company ---------- */

export function emptyCompany() {
  return { name: '', tagline: '', address: '', district: '', state: '', pin: '', phone: '', email: '', gstin: '' }
}

/** The company name: the saved one, or the default. */
export function companyName(c) {
  return (c && c.name) || COMPANY_NAME
}

/** The tagline: the saved one, or the default. */
export function companyTagline(c) {
  return (c && c.tagline) || COMPANY_TAGLINE
}

/** Where the company works, from the saved district and state. */
export function companyLocation(c) {
  return [c && c.district, c && c.state].filter(Boolean).join(', ')
}

export function cleanCompany(raw) {
  const c = emptyCompany()
  if (!raw || typeof raw !== 'object') return c
  c.name = text(raw.name, 80)
  c.tagline = text(raw.tagline, 80)
  c.address = String(raw.address == null ? '' : raw.address).replace(/[ \t]+/g, ' ').trim().slice(0, 200)
  c.district = text(raw.district, 40)
  c.state = text(raw.state, 60)
  c.pin = String(raw.pin == null ? '' : raw.pin).replace(/\D/g, '').slice(0, 6)
  c.phone = normalizePhone(raw.phone)
  c.email = text(raw.email, 80)
  c.gstin = String(raw.gstin == null ? '' : raw.gstin).replace(/\s+/g, '').toUpperCase().slice(0, 15)
  return c
}

export function companyHasDetails(c) {
  return !!(c && (c.address || c.district || c.state || c.pin || c.phone || c.email || c.gstin))
}

/** Address block lines, empty parts skipped. */
export function companyAddressLines(c) {
  const lines = []
  if (!c) return lines
  if (c.address) lines.push(c.address)
  const town = [c.district, c.state].filter(Boolean).join(', ')
  const tail = [town, c.pin].filter(Boolean).join(' - ')
  if (tail) lines.push(tail)
  return lines
}

export function companyContactParts(c) {
  const out = []
  if (!c) return out
  if (c.phone) out.push('Phone: ' + c.phone)
  if (c.email) out.push('Email: ' + c.email)
  if (c.gstin) out.push('GSTIN: ' + c.gstin)
  return out
}

/* ---------- entries ---------- */

export function cleanEntry(raw) {
  if (!raw || typeof raw !== 'object') return null
  const type = raw.type === 'expense' ? 'expense' : (raw.type === 'income' ? 'income' : null)
  if (!type) return null
  let amount = raw.amount
  if (typeof amount === 'string') amount = parsePaise(amount)
  if (typeof amount !== 'number' || !isFinite(amount)) return null
  amount = Math.round(amount)
  if (amount <= 0) return null
  const date = typeof raw.date === 'string' && isValidISODate(raw.date) ? raw.date : null
  if (!date) return null
  const mode = MODES.indexOf(raw.mode) >= 0 ? raw.mode : 'Cash'
  const now = new Date().toISOString()
  const entry = {
    id: typeof raw.id === 'string' && raw.id ? raw.id : uid(),
    type,
    date,
    party: String(raw.party == null ? '' : raw.party).slice(0, 80),
    phone: normalizePhone(raw.phone).slice(0, 10),
    address: String(raw.address == null ? '' : raw.address).trim().slice(0, 160),
    district: text(raw.district, 40),
    site: String(raw.site == null ? '' : raw.site).slice(0, 120),
    description: String(raw.description == null ? '' : raw.description).slice(0, 120),
    amount,
    mode,
    receiptNo: null,
    // A deleted entry stays in the data with the time it went to the recycle bin.
    deletedAt: typeof raw.deletedAt === 'string' && raw.deletedAt ? raw.deletedAt : null,
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : now,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : now
  }
  if (type === 'income' && typeof raw.receiptNo === 'string' && /^NK-\d+$/.test(raw.receiptNo)) {
    entry.receiptNo = raw.receiptNo
  }
  return entry
}

/** True when the entry is in the recycle bin. */
export function isDeleted(entry) {
  return !!(entry && entry.deletedAt)
}

/** A cancelled receipt is shown as VOID. It stays on record and never counts. */
export function isVoid(entry) {
  return !!(entry && entry.deletedAt)
}

/** The entries that count: the recycle bin is left out. */
export function activeEntries(list) {
  return (list || []).filter(function (e) { return !isDeleted(e) })
}

/** Clean a list of raw entries. Bad rows are dropped. */
export function normalizeStateList(list) {
  const out = []
  ;(list || []).forEach(function (raw) {
    const entry = cleanEntry(raw)
    if (entry) out.push(entry)
  })
  return out
}

export function maxReceiptNumber(entries) {
  let max = 0
  ;(entries || []).forEach(function (e) {
    if (e && e.receiptNo && /^NK-(\d+)$/.test(e.receiptNo)) {
      const n = parseInt(e.receiptNo.slice(3), 10)
      if (n > max) max = n
    }
  })
  return max
}
