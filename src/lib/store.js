// Cloud Firestore holds the entries, the company details and the receipt counter.
// Firestore keeps a copy in the browser, so the app also works offline.
// A receipt number comes from a Firestore transaction, so it is never used twice.

import {
  collection, deleteDoc, doc, getDoc, onSnapshot, runTransaction, setDoc, writeBatch
} from 'firebase/firestore'
import { firestoreErrorText, getDb } from './cloud.js'
import {
  cleanCompany, cleanEntry, emptyCompany, isDeleted, maxReceiptNumber, normalizeStateList, uid
} from './format.js'

export const VERSION = 3
/** Old browser key from the version that kept the data in localStorage. */
export const LEGACY_KEY = 'nkbuilders.accounts.v1'
/** The copy kept before a restore or a clear, for "bring back earlier data". */
export const SAFETY_KEY = 'nkbuilders.accounts.safety.v1'

const COLLECTION = 'entries'
const COMPANY_DOC = ['settings', 'company']
const COUNTER_DOC = ['counters', 'receipt']

let state = { version: VERSION, entries: [], company: emptyCompany(), loading: true, error: '' }
const listeners = new Set()
let unsubEntries = null
let unsubCompany = null
let highestReceipt = 0

function emit() {
  listeners.forEach(function (fn) {
    try { fn(state) } catch (e) { console.error(e) }
  })
}

export function getState() {
  return state
}

export function subscribe(fn) {
  listeners.add(fn)
  return function () { listeners.delete(fn) }
}

/* ---------- status for the header pill ---------- */

export function cloudStatus() {
  if (state.loading) return { kind: 'busy', text: 'Cloud: loading' }
  if (state.error) return { kind: 'warn', text: state.error }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { kind: 'warn', text: 'Cloud: offline, showing the saved copy' }
  }
  return { kind: 'ok', text: 'Cloud: in sync' }
}

/* ---------- start and stop the two live listeners ---------- */

export function startStore() {
  if (unsubEntries) return
  state = { version: VERSION, entries: [], company: emptyCompany(), loading: true, error: '' }
  highestReceipt = 0
  emit()

  const db = getDb()
  unsubEntries = onSnapshot(collection(db, COLLECTION), function (snap) {
    const entries = []
    snap.forEach(function (d) {
      const raw = d.data()
      const entry = cleanEntry(Object.assign({ id: d.id }, raw))
      if (!entry) return
      const seq = Number(raw.receiptSeq)
      if (seq > 0) entry.receiptSeq = seq
      entries.push(entry)
    })
    state.entries = entries
    highestReceipt = Math.max(highestReceipt, maxReceiptNumber(entries))
    state.loading = false
    state.error = ''
    emit()
  }, function (error) {
    console.warn('Entries listener stopped:', error)
    state.loading = false
    state.error = firestoreErrorText(error)
    emit()
  })

  unsubCompany = onSnapshot(doc(db, COMPANY_DOC[0], COMPANY_DOC[1]), function (snap) {
    state.company = snap.exists() ? cleanCompany(snap.data()) : emptyCompany()
    emit()
  }, function (error) {
    console.warn('Company listener stopped:', error)
  })
}

export function stopStore() {
  if (unsubEntries) { unsubEntries(); unsubEntries = null }
  if (unsubCompany) { unsubCompany(); unsubCompany = null }
  highestReceipt = 0
  state = { version: VERSION, entries: [], company: emptyCompany(), loading: true, error: '' }
  emit()
}

/* ---------- receipt numbers ---------- */

function receiptLabel(seq) {
  return 'NK-' + String(seq).padStart(4, '0')
}

/**
 * Take the next receipt number inside a transaction and write the entry in the
 * same transaction. Only one writer gets a number, so a number is never reused.
 */
async function writeIncomeEntry(entry) {
  const db = getDb()
  const counterRef = doc(db, COUNTER_DOC[0], COUNTER_DOC[1])
  const entryRef = doc(db, COLLECTION, entry.id)
  const now = new Date().toISOString()

  const seq = await runTransaction(db, async function (tx) {
    const snap = await tx.get(counterRef)
    const stored = snap.exists() ? Math.floor(Number(snap.data().next) || 0) : 0
    const next = Math.max(stored, highestReceipt + 1, 1)
    tx.set(counterRef, { next: next + 1, updatedAt: now }, { merge: true })
    tx.set(entryRef, Object.assign({}, entry, { receiptNo: receiptLabel(next), receiptSeq: next }))
    return next
  })

  highestReceipt = Math.max(highestReceipt, seq)
  return Object.assign({}, entry, { receiptNo: receiptLabel(seq), receiptSeq: seq })
}

/** Keep the counter above a number that is already in use. */
async function raiseCounter(maxUsed) {
  if (!maxUsed) return
  const db = getDb()
  const counterRef = doc(db, COUNTER_DOC[0], COUNTER_DOC[1])
  await runTransaction(db, async function (tx) {
    const snap = await tx.get(counterRef)
    const stored = snap.exists() ? Math.floor(Number(snap.data().next) || 0) : 0
    const next = Math.max(stored, maxUsed + 1, 1)
    if (next === stored) return
    tx.set(counterRef, { next, updatedAt: new Date().toISOString() }, { merge: true })
  })
}

/* ---------- entries ---------- */

export function getEntry(id) {
  return state.entries.filter(function (e) { return e.id === id })[0] || null
}

export async function addEntry(data) {
  const now = new Date().toISOString()
  const entry = cleanEntry(Object.assign({}, data, {
    id: uid(), createdAt: now, updatedAt: now
  }))
  if (!entry) throw new Error('The entry details are not valid.')
  if (entry.type === 'income') return writeIncomeEntry(entry)
  await setDoc(doc(getDb(), COLLECTION, entry.id), entry)
  return entry
}

export async function updateEntry(id, data) {
  const existing = getEntry(id)
  if (!existing) throw new Error('That entry is not there any more. Reload the page.')
  const merged = cleanEntry(Object.assign({}, existing, data, {
    id,
    createdAt: existing.createdAt,
    updatedAt: new Date().toISOString(),
    receiptNo: existing.type === 'income' ? existing.receiptNo : null
  }))
  if (!merged) throw new Error('The entry details are not valid.')

  // An income entry keeps its number. A new income entry takes a new number.
  if (merged.type === 'income' && !merged.receiptNo) return writeIncomeEntry(merged)
  const payload = Object.assign({}, merged, {
    receiptNo: merged.type === 'income' ? merged.receiptNo : null,
    receiptSeq: merged.type === 'income' ? (existing.receiptSeq || null) : null
  })
  await setDoc(doc(getDb(), COLLECTION, id), payload)
  return payload
}

/* ---------- recycle bin ---------- */

/** The entries that count in the totals: the recycle bin is left out. */
export function getActiveEntries() {
  return state.entries.filter(function (e) { return !isDeleted(e) })
}

/** Move an entry to the recycle bin. Its receipt number stays used. */
export async function deleteEntry(id) {
  const entry = getEntry(id)
  if (!entry || isDeleted(entry)) return false
  const now = new Date().toISOString()
  await setDoc(doc(getDb(), COLLECTION, id), { deletedAt: now, updatedAt: now }, { merge: true })
  return true
}

/** Take an entry back out of the recycle bin. */
export async function restoreEntry(id) {
  const entry = getEntry(id)
  if (!entry || !isDeleted(entry)) return false
  await setDoc(doc(getDb(), COLLECTION, id),
    { deletedAt: null, updatedAt: new Date().toISOString() }, { merge: true })
  return true
}

/** Remove one entry from the cloud for good. */
export async function purgeEntry(id) {
  const entry = getEntry(id)
  if (!entry) return false
  await deleteDoc(doc(getDb(), COLLECTION, id))
  return true
}

/** Remove every entry in the recycle bin for good. */
export async function purgeDeleted() {
  const list = state.entries.filter(isDeleted)
  if (!list.length) return 0
  const db = getDb()
  for (let i = 0; i < list.length; i += 400) {
    const batch = writeBatch(db)
    list.slice(i, i + 400).forEach(function (e) { batch.delete(doc(db, COLLECTION, e.id)) })
    await batch.commit()
  }
  return list.length
}

/* ---------- company ---------- */

export async function saveCompany(raw) {
  await setDoc(doc(getDb(), COMPANY_DOC[0], COMPANY_DOC[1]), cleanCompany(raw))
}

export async function clearCompany() {
  await deleteDoc(doc(getDb(), COMPANY_DOC[0], COMPANY_DOC[1]))
}

/* ---------- totals ---------- */

export function totals(list) {
  let income = 0
  let expense = 0
  ;(list || []).forEach(function (e) {
    // A deleted entry stays in the recycle bin and never counts.
    if (isDeleted(e)) return
    if (e.type === 'income') income += e.amount
    else expense += e.amount
  })
  return { income, expense, balance: income - expense }
}

/* ---------- safety copy (only used for undo) ---------- */

function keepSafetyCopy(entries, company) {
  try {
    localStorage.setItem(SAFETY_KEY, JSON.stringify({
      version: VERSION,
      entries: (entries || []).map(function (e) { return e }),
      company: company || emptyCompany()
    }))
  } catch (e) { /* not fatal */ }
}

export function hasSafetyCopy() {
  try { return !!localStorage.getItem(SAFETY_KEY) } catch (e) { return false }
}

export function readSafetyCopy() {
  try {
    const raw = localStorage.getItem(SAFETY_KEY)
    return raw ? parseBackup(JSON.parse(raw)) : null
  } catch (e) {
    return null
  }
}

/* ---------- backup, restore, clear ---------- */

function parseBackup(data) {
  const list = Array.isArray(data) ? data : (data && data.entries)
  if (!Array.isArray(list)) return null
  return {
    entries: normalizeStateList(list),
    company: data && data.company ? cleanCompany(data.company) : emptyCompany(),
    counterNext: data && typeof data.counterNext === 'number' ? Math.floor(data.counterNext) : 0,
    exportedAt: data && typeof data.exportedAt === 'string' ? data.exportedAt : ''
  }
}

/** Drop a second copy of the same entry or the same receipt number. */
function dedupeEntries(list) {
  const ids = new Set()
  const receipts = new Set()
  const out = []
  let repeats = 0
  ;(list || []).forEach(function (entry) {
    if (ids.has(entry.id) || (entry.receiptNo && receipts.has(entry.receiptNo))) {
      repeats += 1
      return
    }
    ids.add(entry.id)
    if (entry.receiptNo) receipts.add(entry.receiptNo)
    out.push(entry)
  })
  return { entries: out, repeats }
}

/** A full copy of the Firestore data: all entries (with the recycle bin), company details and the counter. */
export async function buildBackup() {
  const snap = await getDoc(doc(getDb(), COUNTER_DOC[0], COUNTER_DOC[1]))
  const counterNext = snap.exists() ? Math.floor(Number(snap.data().next) || 0) : 0
  const entries = state.entries.slice().sort(function (a, b) {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1
    return String(a.createdAt || '').localeCompare(String(b.createdAt || ''))
  })
  return {
    app: 'NK BUILDERS Accounts',
    version: VERSION,
    exportedAt: new Date().toISOString(),
    company: cleanCompany(state.company),
    counterNext,
    entries
  }
}

/** What a backup file holds, before anything is changed. */
export function previewBackup(data) {
  const parsed = parseBackup(data)
  if (!parsed) return null
  const unique = dedupeEntries(parsed.entries)
  const list = unique.entries
  let income = 0
  let expense = 0
  let from = ''
  let to = ''
  let receiptFrom = ''
  let receiptTo = ''
  let receipts = 0
  let deleted = 0
  list.forEach(function (e) {
    if (isDeleted(e)) {
      deleted += 1
      return
    }
    if (e.type === 'income') income += e.amount
    else expense += e.amount
    if (!from || e.date < from) from = e.date
    if (!to || e.date > to) to = e.date
    if (e.receiptNo) {
      receipts += 1
      if (!receiptFrom || e.receiptNo < receiptFrom) receiptFrom = e.receiptNo
      if (!receiptTo || e.receiptNo > receiptTo) receiptTo = e.receiptNo
    }
  })
  const company = parsed.company
  const companyFields = ['name', 'tagline', 'address', 'district', 'state', 'pin', 'phone', 'email', 'gstin']
    .filter(function (k) { return company[k] }).length
  return {
    entries: list,
    found: parsed.entries.length,
    repeats: unique.repeats,
    deleted,
    income,
    expense,
    balance: income - expense,
    from,
    to,
    receipts,
    receiptFrom,
    receiptTo,
    counterNext: parsed.counterNext,
    // A restore keeps the counter above every number in the file, so a number is never used twice.
    nextSeq: Math.max(parsed.counterNext, maxReceiptNumber(list) + 1),
    exportedAt: parsed.exportedAt,
    companyFields,
    hasCompany: companyFields > 0,
    company
  }
}

async function deleteAllEntryDocs() {
  const db = getDb()
  const snapEntries = state.entries.slice()
  for (let i = 0; i < snapEntries.length; i += 400) {
    const batch = writeBatch(db)
    snapEntries.slice(i, i + 400).forEach(function (e) {
      batch.delete(doc(db, COLLECTION, e.id))
    })
    await batch.commit()
  }
}

async function writeEntries(list) {
  const db = getDb()
  for (let i = 0; i < list.length; i += 400) {
    const batch = writeBatch(db)
    list.slice(i, i + 400).forEach(function (e) {
      batch.set(doc(db, COLLECTION, e.id), e)
    })
    await batch.commit()
  }
}

export async function restoreFrom(backup) {
  const next = previewBackup(backup)
  if (!next || !next.entries.length) return false
  keepSafetyCopy(state.entries, state.company)
  await deleteAllEntryDocs()
  await writeEntries(next.entries)
  // The counter never goes down, so a number is never used twice.
  const usedByCounter = next.counterNext > 0 ? next.counterNext - 1 : 0
  await raiseCounter(Math.max(maxReceiptNumber(next.entries), usedByCounter))
  const keepCompany = state.company && (state.company.address || state.company.phone ||
    state.company.email || state.company.gstin || state.company.district)
  if (!keepCompany) {
    const c = next.company
    if (c && (c.address || c.phone || c.email || c.gstin || c.district)) {
      await setDoc(doc(getDb(), COMPANY_DOC[0], COMPANY_DOC[1]), c)
    }
  }
  return true
}

export async function undoRestore() {
  const earlier = readSafetyCopy()
  if (!earlier) return false
  await deleteAllEntryDocs()
  await writeEntries(earlier.entries)
  await raiseCounter(maxReceiptNumber(earlier.entries))
  return true
}

export async function clearAllEntries() {
  if (!state.entries.length) return false
  keepSafetyCopy(state.entries, state.company)
  await deleteAllEntryDocs()
  return true
}

/* ---------- one-time import of the old browser data ---------- */

function readLegacy() {
  let raw = null
  try { raw = localStorage.getItem(LEGACY_KEY) } catch (e) { return null }
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw)
    const list = Array.isArray(parsed) ? parsed : (parsed && parsed.entries)
    if (!Array.isArray(list)) return null
    return normalizeStateList(list)
  } catch (e) {
    return null
  }
}

/** How many entries the old browser data holds. Zero when there is none. */
export function legacyEntryCount() {
  const list = readLegacy()
  return list ? list.length : 0
}

/**
 * Copy the old browser entries into Firestore.
 * An entry with the same id, or the same receipt number, is skipped.
 * Running it twice changes nothing.
 */
export async function importLegacyData() {
  const list = readLegacy()
  if (!list || !list.length) return { imported: 0, skipped: 0, found: 0 }

  const knownIds = new Set(state.entries.map(function (e) { return e.id }))
  const knownReceipts = new Set(
    state.entries.filter(function (e) { return e.receiptNo }).map(function (e) { return e.receiptNo })
  )

  const toWrite = []
  let skipped = 0
  list.forEach(function (entry) {
    const receipt = entry.receiptNo || ''
    if (knownIds.has(entry.id) || (receipt && knownReceipts.has(receipt))) {
      skipped += 1
      return
    }
    toWrite.push(entry)
    knownIds.add(entry.id)
    if (receipt) knownReceipts.add(receipt)
  })

  if (toWrite.length) {
    await writeEntries(toWrite)
    await raiseCounter(maxReceiptNumber(toWrite))
  }
  return { imported: toWrite.length, skipped, found: list.length }
}
