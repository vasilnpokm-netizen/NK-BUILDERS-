// Firestore's accounts/main document is the single source of truth.
// The first read is forced to the server. No write is allowed until that read succeeds.
// Amounts are stored and kept as integer paise.

import { doc, getDocFromServer, onSnapshot, runTransaction } from 'firebase/firestore'
import { firestoreErrorText, getDb, getFirebaseAuth } from './cloud.js'
import {
  cleanCompany, cleanEntry, emptyCompany, isDeleted, maxReceiptNumber, normalizeStateList, uid
} from './format.js'

export const VERSION = 4
export const LEGACY_KEY = 'nkbuilders.accounts.v1'
export const SAFETY_KEY = 'nkbuilders.accounts.safety.v1'

const ACCOUNT_DOC = ['accounts', 'main']

let state = {
  version: VERSION,
  entries: [],
  company: emptyCompany(),
  loading: true,
  error: '',
  loadedFromServer: false,
  receiptCounterNext: 1
}
const listeners = new Set()
let unsubAccount = null
let startPromise = null
let activeUid = null
let generation = 0

function emit() {
  listeners.forEach(function (fn) {
    try { fn(state) } catch (error) { console.error(error) }
  })
}

export function getState() {
  return state
}

export function subscribe(fn) {
  listeners.add(fn)
  return function () { listeners.delete(fn) }
}

function accountRef() {
  return doc(getDb(), ACCOUNT_DOC[0], ACCOUNT_DOC[1])
}

function rawEntryId(raw, index) {
  if (raw && typeof raw.id === 'string' && raw.id) return raw.id
  if (raw && typeof raw.entryId === 'string' && raw.entryId) return raw.entryId
  if (raw && typeof raw.uid === 'string' && raw.uid) return raw.uid
  return 'account-entry-' + index
}

function storedDate(value) {
  let input = value
  if (input && typeof input === 'object' && typeof input.toDate === 'function') {
    try { input = input.toDate() } catch (error) { return value }
  }
  if (input instanceof Date) {
    if (isNaN(input.getTime())) return value
    return input.getFullYear() + '-' + String(input.getMonth() + 1).padStart(2, '0') + '-' +
      String(input.getDate()).padStart(2, '0')
  }
  if (typeof input !== 'string') return input
  if (/^\d{4}-\d{2}-\d{2}$/.test(input)) return input
  const match = input.match(/^(\d{2})\/(\d{2})\/(\d{4})$/)
  return match ? match[3] + '-' + match[2] + '-' + match[1] : input
}

function normalizeDocumentEntries(list) {
  return list.map(function (raw, index) {
    if (!raw || typeof raw !== 'object') return null
    const id = rawEntryId(raw, index)
    const clean = cleanEntry(Object.assign({}, raw, { id, date: storedDate(raw.date) }))
    if (clean && Number(raw.receiptSeq) > 0) clean.receiptSeq = Math.floor(Number(raw.receiptSeq))
    return clean
  }).filter(Boolean)
}

function receiptSequence(entries) {
  let max = maxReceiptNumber(entries)
  ;(entries || []).forEach(function (entry) {
    const seq = Math.floor(Number(entry && entry.receiptSeq) || 0)
    if (seq > max) max = seq
  })
  return max
}

function accountState(raw) {
  if (!raw || !Array.isArray(raw.entries)) {
    throw new Error('The accounts/main document was read, but its entries field is not an array. No data was changed.')
  }
  const entries = normalizeDocumentEntries(raw.entries)
  const storedNext = Math.floor(Number(raw.receiptCounterNext || raw.counterNext) || 0)
  return {
    entries,
    company: cleanCompany(raw.company),
    receiptCounterNext: Math.max(storedNext, receiptSequence(entries) + 1, 1)
  }
}

function friendlyError(error) {
  if (error && error.message && !error.code) return error.message
  return firestoreErrorText(error)
}

/* ---------- status for the header pill ---------- */

export function cloudStatus() {
  if (state.loading) return { kind: 'busy', text: 'Cloud: loading accounts/main' }
  if (state.error) return { kind: 'warn', text: state.error }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { kind: 'warn', text: 'Cloud: offline; changes need a connection' }
  }
  return { kind: 'ok', text: 'Cloud: connected' }
}

/* ---------- server-first load and live account listener ---------- */

export function startStore() {
  if (unsubAccount || startPromise) return startPromise || Promise.resolve()
  const run = ++generation
  state = {
    version: VERSION,
    entries: [],
    company: emptyCompany(),
    loading: true,
    error: '',
    loadedFromServer: false,
    receiptCounterNext: 1
  }
  emit()

  startPromise = (async function () {
    try {
      const auth = getFirebaseAuth()
      if (typeof auth.authStateReady === 'function') await auth.authStateReady()
      if (run !== generation) return
      if (!auth.currentUser) throw new Error('Sign-in is not ready. Please sign in again before loading your accounts.')

      const ref = accountRef()
      const snap = await getDocFromServer(ref)
      if (run !== generation) return
      if (!snap.exists()) {
        throw new Error('The accounts/main document was not found on the server. The app will not create or overwrite it automatically.')
      }

      const loaded = accountState(snap.data())
      activeUid = auth.currentUser.uid
      state.entries = loaded.entries
      state.company = loaded.company
      state.receiptCounterNext = loaded.receiptCounterNext
      state.loadedFromServer = true
      state.loading = false
      state.error = ''
      emit()

      unsubAccount = onSnapshot(ref, { includeMetadataChanges: true }, function (liveSnap) {
        if (run !== generation || liveSnap.metadata.fromCache) return
        if (!liveSnap.exists()) {
          state.error = 'The accounts/main document is no longer available on the server. Writes are paused.'
          state.loading = false
          state.loadedFromServer = false
          emit()
          return
        }
        try {
          const latest = accountState(liveSnap.data())
          state.entries = latest.entries
          state.company = latest.company
          state.receiptCounterNext = latest.receiptCounterNext
          state.loadedFromServer = true
          state.loading = false
          state.error = ''
          emit()
        } catch (error) {
          state.error = friendlyError(error)
          state.loading = false
          state.loadedFromServer = false
          emit()
        }
      }, function (error) {
        if (run !== generation) return
        console.warn('accounts/main listener stopped:', error)
        state.loading = false
        state.error = friendlyError(error)
        emit()
      })
    } catch (error) {
      if (run !== generation) return
      console.error('Unable to load accounts/main from the server:', error)
      state.loading = false
      state.loadedFromServer = false
      state.error = friendlyError(error)
      emit()
    }
  })().finally(function () {
    if (run === generation) startPromise = null
  })
  return startPromise
}

export function stopStore() {
  generation += 1
  if (unsubAccount) { unsubAccount(); unsubAccount = null }
  startPromise = null
  activeUid = null
  state = {
    version: VERSION,
    entries: [],
    company: emptyCompany(),
    loading: true,
    error: '',
    loadedFromServer: false,
    receiptCounterNext: 1
  }
  emit()
}

function assertLoaded() {
  if (!state.loadedFromServer) {
    throw new Error('Your accounts have not loaded successfully from the Firebase server. Nothing was saved. Check the load error above, reconnect, then retry.')
  }
  const auth = getFirebaseAuth()
  if (!auth.currentUser || (activeUid && auth.currentUser.uid !== activeUid)) {
    throw new Error('Your sign-in session is not ready. Sign in again before changing account data.')
  }
}

/**
 * Every mutation re-reads accounts/main inside a Firestore transaction and
 * updates only the fields it owns. Unknown document fields and other entries
 * are retained. This also prevents stale tabs from overwriting the whole doc.
 */
async function transactAccount(mutator) {
  assertLoaded()
  const auth = getFirebaseAuth()
  if (typeof auth.authStateReady === 'function') await auth.authStateReady()
  assertLoaded()
  return runTransaction(getDb(), async function (tx) {
    const snap = await tx.get(accountRef())
    if (!snap.exists()) throw new Error('The accounts/main document no longer exists. No data was changed.')
    const raw = snap.data()
    if (!Array.isArray(raw.entries)) {
      throw new Error('The accounts/main document no longer has an entries array. No data was changed.')
    }
    const result = mutator(raw, raw.entries.slice())
    if (result && result.fields) {
      tx.update(accountRef(), Object.assign({}, result.fields, { updatedAt: new Date().toISOString() }))
    }
    return result ? result.value : undefined
  })
}

/* ---------- receipt numbers ---------- */

function receiptLabel(seq) {
  return 'NK-' + String(seq).padStart(4, '0')
}

function nextReceipt(raw, normalized) {
  const stored = Math.floor(Number(raw.receiptCounterNext || raw.counterNext) || 0)
  return Math.max(stored, receiptSequence(normalized) + 1, 1)
}

function addOrReplaceRaw(rawEntries, entry) {
  const index = rawEntries.findIndex(function (raw, i) {
    return rawEntryId(raw, i) === entry.id
  })
  const payload = index >= 0 ? Object.assign({}, rawEntries[index], entry) : entry
  if (index >= 0) rawEntries[index] = payload
  else rawEntries.push(payload)
  return rawEntries
}

/* ---------- entries ---------- */

export function getEntry(id) {
  return state.entries.filter(function (entry) { return entry.id === id })[0] || null
}

export async function addEntry(data) {
  const now = new Date().toISOString()
  const entry = cleanEntry(Object.assign({}, data, {
    id: uid(),
    createdAt: now,
    updatedAt: now
  }))
  if (!entry) throw new Error('The entry details are not valid.')

  return transactAccount(function (raw, rawEntries) {
    const current = normalizeDocumentEntries(rawEntries)
    let saved = entry
    const fields = {}
    if (entry.type === 'income') {
      const seq = nextReceipt(raw, current)
      saved = Object.assign({}, entry, { receiptNo: receiptLabel(seq), receiptSeq: seq })
      fields.receiptCounterNext = seq + 1
    }
    fields.entries = addOrReplaceRaw(rawEntries, saved)
    return { fields, value: saved }
  })
}

export async function updateEntry(id, data) {
  return transactAccount(function (raw, rawEntries) {
    const current = normalizeDocumentEntries(rawEntries)
    const existing = current.filter(function (entry) { return entry.id === id })[0]
    if (!existing) throw new Error('That entry is not there any more. Reload the page.')

    const merged = cleanEntry(Object.assign({}, existing, data, {
      id,
      createdAt: existing.createdAt,
      updatedAt: new Date().toISOString(),
      receiptNo: existing.type === 'income' ? existing.receiptNo : null
    }))
    if (!merged) throw new Error('The entry details are not valid.')

    const fields = {}
    let saved = merged
    if (merged.type === 'income' && !merged.receiptNo) {
      const seq = nextReceipt(raw, current)
      saved = Object.assign({}, merged, { receiptNo: receiptLabel(seq), receiptSeq: seq })
      fields.receiptCounterNext = seq + 1
    } else if (merged.type !== 'income') {
      saved = Object.assign({}, merged, { receiptNo: null, receiptSeq: null })
    } else {
      saved = Object.assign({}, merged, { receiptSeq: existing.receiptSeq || null })
    }
    fields.entries = addOrReplaceRaw(rawEntries, saved)
    return { fields, value: saved }
  })
}

/* ---------- recycle bin ---------- */

export function getActiveEntries() {
  return state.entries.filter(function (entry) { return !isDeleted(entry) })
}

export async function deleteEntry(id) {
  return transactAccount(function (raw, rawEntries) {
    const current = normalizeDocumentEntries(rawEntries)
    const entry = current.filter(function (item) { return item.id === id })[0]
    if (!entry || isDeleted(entry)) return { value: false }
    const now = new Date().toISOString()
    const fields = {
      entries: rawEntries.map(function (item, index) {
        return rawEntryId(item, index) === id
          ? Object.assign({}, item, { deletedAt: now, updatedAt: now })
          : item
      })
    }
    return { fields, value: true }
  })
}

export async function restoreEntry(id) {
  return transactAccount(function (raw, rawEntries) {
    const current = normalizeDocumentEntries(rawEntries)
    const entry = current.filter(function (item) { return item.id === id })[0]
    if (!entry || !isDeleted(entry)) return { value: false }
    const now = new Date().toISOString()
    const fields = {
      entries: rawEntries.map(function (item, index) {
        return rawEntryId(item, index) === id
          ? Object.assign({}, item, { deletedAt: null, updatedAt: now })
          : item
      })
    }
    return { fields, value: true }
  })
}

export async function purgeEntry(id) {
  return transactAccount(function (raw, rawEntries) {
    const next = rawEntries.filter(function (item, index) {
      return rawEntryId(item, index) !== id
    })
    if (next.length === rawEntries.length) return { value: false }
    return { fields: { entries: next }, value: true }
  })
}

export async function purgeDeleted() {
  return transactAccount(function (raw, rawEntries) {
    const deletedIds = new Set(normalizeDocumentEntries(rawEntries).filter(isDeleted).map(function (entry) { return entry.id }))
    if (!deletedIds.size) return { value: 0 }
    const next = rawEntries.filter(function (item, index) {
      return !deletedIds.has(rawEntryId(item, index))
    })
    return { fields: { entries: next }, value: rawEntries.length - next.length }
  })
}

/* ---------- company ---------- */

export async function saveCompany(raw) {
  const company = cleanCompany(raw)
  await transactAccount(function (documentData) {
    return {
      fields: { company: Object.assign({}, documentData.company || {}, company) },
      value: true
    }
  })
  return true
}

export async function clearCompany() {
  await transactAccount(function (documentData) {
    return {
      fields: { company: Object.assign({}, documentData.company || {}, emptyCompany()) },
      value: true
    }
  })
  return true
}

/* ---------- totals ---------- */

export function totals(list) {
  let income = 0
  let expense = 0
  ;(list || []).forEach(function (entry) {
    if (isDeleted(entry)) return
    if (entry.type === 'income') income += entry.amount
    else expense += entry.amount
  })
  return { income, expense, balance: income - expense }
}

/* ---------- safety copy (only used for undo) ---------- */

function keepSafetyCopy(entries, company) {
  try {
    localStorage.setItem(SAFETY_KEY, JSON.stringify({
      version: VERSION,
      entries: (entries || []).map(function (entry) { return entry }),
      company: company || emptyCompany()
    }))
  } catch (error) { /* not fatal */ }
}

export function hasSafetyCopy() {
  try { return !!localStorage.getItem(SAFETY_KEY) } catch (error) { return false }
}

export function readSafetyCopy() {
  try {
    const raw = localStorage.getItem(SAFETY_KEY)
    return raw ? parseBackup(JSON.parse(raw)) : null
  } catch (error) {
    return null
  }
}

/* ---------- backup, restore and clear ---------- */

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

export async function buildBackup() {
  assertLoaded()
  const entries = state.entries.slice().sort(function (a, b) {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1
    return String(a.createdAt || '').localeCompare(String(b.createdAt || ''))
  })
  return {
    app: 'NK BUILDERS Accounts',
    version: VERSION,
    exportedAt: new Date().toISOString(),
    company: cleanCompany(state.company),
    counterNext: state.receiptCounterNext,
    entries
  }
}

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
  list.forEach(function (entry) {
    if (isDeleted(entry)) {
      deleted += 1
      return
    }
    if (entry.type === 'income') income += entry.amount
    else expense += entry.amount
    if (!from || entry.date < from) from = entry.date
    if (!to || entry.date > to) to = entry.date
    if (entry.receiptNo) {
      receipts += 1
      if (!receiptFrom || entry.receiptNo < receiptFrom) receiptFrom = entry.receiptNo
      if (!receiptTo || entry.receiptNo > receiptTo) receiptTo = entry.receiptNo
    }
  })
  const company = parsed.company
  const companyFields = ['name', 'tagline', 'address', 'district', 'state', 'pin', 'phone', 'email', 'gstin']
    .filter(function (key) { return company[key] }).length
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
    nextSeq: Math.max(parsed.counterNext, receiptSequence(list) + 1),
    exportedAt: parsed.exportedAt,
    companyFields,
    hasCompany: companyFields > 0,
    company
  }
}

export async function restoreFrom(backup) {
  assertLoaded()
  const next = previewBackup(backup)
  if (!next || !next.entries.length) return false
  keepSafetyCopy(state.entries, state.company)
  return transactAccount(function (raw) {
    const currentCompany = cleanCompany(raw.company)
    const currentHasCompany = !!(currentCompany.address || currentCompany.phone ||
      currentCompany.email || currentCompany.gstin || currentCompany.district)
    const backupHasCompany = !!(next.company.address || next.company.phone ||
      next.company.email || next.company.gstin || next.company.district)
    const fields = {
      entries: next.entries,
      receiptCounterNext: Math.max(next.counterNext, next.nextSeq, nextReceipt(raw, normalizeDocumentEntries(raw.entries)))
    }
    if (!currentHasCompany && backupHasCompany) {
      fields.company = Object.assign({}, raw.company || {}, next.company)
    }
    return { fields, value: true }
  })
}

export async function undoRestore() {
  assertLoaded()
  const earlier = readSafetyCopy()
  if (!earlier) return false
  return transactAccount(function (raw) {
    return {
      fields: {
        entries: earlier.entries,
        receiptCounterNext: Math.max(
          Math.floor(Number(raw.receiptCounterNext || raw.counterNext) || 0),
          receiptSequence(earlier.entries) + 1,
          1
        )
      },
      value: true
    }
  })
}

export async function clearAllEntries() {
  assertLoaded()
  if (!state.entries.length) return false
  keepSafetyCopy(state.entries, state.company)
  return transactAccount(function () {
    return { fields: { entries: [] }, value: true }
  })
}

/* ---------- one-time import of the old browser data ---------- */

function readLegacy() {
  let raw = null
  try { raw = localStorage.getItem(LEGACY_KEY) } catch (error) { return null }
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw)
    const list = Array.isArray(parsed) ? parsed : (parsed && parsed.entries)
    if (!Array.isArray(list)) return null
    return normalizeStateList(list)
  } catch (error) {
    return null
  }
}

export function legacyEntryCount() {
  const list = readLegacy()
  return list ? list.length : 0
}

export async function importLegacyData() {
  assertLoaded()
  const list = readLegacy()
  if (!list || !list.length) return { imported: 0, skipped: 0, found: 0 }

  return transactAccount(function (raw, rawEntries) {
    const current = normalizeDocumentEntries(rawEntries)
    const knownIds = new Set(current.map(function (entry) { return entry.id }))
    const knownReceipts = new Set(current.filter(function (entry) { return entry.receiptNo }).map(function (entry) { return entry.receiptNo }))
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

    if (!toWrite.length) return { value: { imported: 0, skipped, found: list.length } }
    let updated = rawEntries.slice()
    toWrite.forEach(function (entry) { updated = addOrReplaceRaw(updated, entry) })
    const updatedNormalized = normalizeDocumentEntries(updated)
    return {
      fields: {
        entries: updated,
        receiptCounterNext: Math.max(nextReceipt(raw, current), receiptSequence(updatedNormalized) + 1)
      },
      value: { imported: toWrite.length, skipped, found: list.length }
    }
  })
}
