// One source of truth for the app data.
// Every change is written to localStorage first, then pushed to Firestore
// through the hook that src/lib/cloud.js registers.

import {
  cleanCompany, cleanEntry, emptyCompany, maxReceiptNumber, text
} from './format.js'

export const VERSION = 2
export const LS_KEY = 'nkbuilders.accounts.v1'
export const SAFETY_KEY = 'nkbuilders.accounts.safety.v1'

let state = null
let loadFailed = false
const listeners = new Set()
let pushHook = null

export function emptyState() {
  return { version: VERSION, entries: [], nextReceipt: 1, company: emptyCompany(), savedAt: null }
}

export function normalizeState(data) {
  let entries = []
  if (data && Array.isArray(data.entries)) entries = data.entries
  else if (Array.isArray(data)) entries = data
  else return null

  const clean = []
  entries.forEach(function (e) {
    const c = cleanEntry(e)
    if (c) clean.push(c)
  })

  let next = 1
  if (data && typeof data.nextReceipt === 'number' && data.nextReceipt > 1) next = Math.floor(data.nextReceipt)
  next = Math.max(next, maxReceiptNumber(clean) + 1)

  return {
    version: VERSION,
    entries: clean,
    nextReceipt: next,
    company: data && data.company ? cleanCompany(data.company) : emptyCompany(),
    savedAt: data && typeof data.savedAt === 'string' ? data.savedAt : null
  }
}

function readLocal() {
  let raw = null
  try {
    raw = localStorage.getItem(LS_KEY)
  } catch (e) {
    loadFailed = true
    setStorageError('Browser storage is not available. Data cannot be saved in this browser.')
    return emptyState()
  }
  if (!raw) return emptyState()
  try {
    const norm = normalizeState(JSON.parse(raw))
    if (!norm) throw new Error('bad shape')
    return norm
  } catch (e) {
    loadFailed = true
    setStorageError('The saved data in this browser cannot be read. To keep it safe, nothing new is saved. Restore from a backup instead.')
    return emptyState()
  }
}

let storageError = ''
function setStorageError(message) {
  storageError = message
  emit()
}

export function getStorageError() {
  return loadFailed ? storageError : ''
}

export function initStore() {
  state = readLocal()
  emit()
}

export function getState() {
  if (!state) state = emptyState()
  return state
}

export function subscribe(fn) {
  listeners.add(fn)
  return function () {
    listeners.delete(fn)
  }
}

function emit() {
  listeners.forEach(function (fn) {
    try { fn(getState()) } catch (e) { console.error(e) }
  })
}

export function setPushHook(fn) {
  pushHook = fn
}

export function saveState() {
  if (loadFailed) {
    setStorageError('Cannot save: the old saved data has a read problem.')
    return false
  }
  const savedAt = new Date().toISOString()
  const snapshot = JSON.stringify({
    version: VERSION,
    entries: state.entries,
    nextReceipt: state.nextReceipt,
    company: state.company,
    savedAt
  })
  try {
    localStorage.setItem(LS_KEY, snapshot)
  } catch (e) {
    window.alert('Data could not be saved. Browser storage may be full.')
    return false
  }
  state.savedAt = savedAt
  emit()
  if (pushHook) pushHook()
  return true
}

export function replaceState(next) {
  state = next
  emit()
}

/* ---------- entries ---------- */

export function nextReceiptNo() {
  const n = Math.max(state.nextReceipt || 1, maxReceiptNumber(state.entries) + 1)
  state.nextReceipt = n + 1
  return 'NK-' + String(n).padStart(4, '0')
}

export function addEntry(data) {
  const now = new Date().toISOString()
  const entry = {
    id: (window.crypto && window.crypto.randomUUID) ? window.crypto.randomUUID() : 'e' + Date.now().toString(36),
    type: data.type,
    date: data.date,
    party: data.party,
    phone: data.phone,
    address: data.address,
    district: data.district,
    site: data.site,
    description: data.description,
    amount: data.amount,
    mode: data.mode,
    receiptNo: data.type === 'income' ? nextReceiptNo() : null,
    createdAt: now,
    updatedAt: now
  }
  state.entries.push(entry)
  if (!saveState()) {
    state.entries.pop()
    return null
  }
  return entry
}

export function updateEntry(id, data) {
  const entry = state.entries.filter(function (e) { return e.id === id })[0]
  if (!entry) return null
  const previous = Object.assign({}, entry)
  entry.date = data.date
  entry.party = data.party
  entry.phone = data.phone
  entry.address = data.address
  entry.district = data.district
  entry.site = data.site
  entry.description = data.description
  entry.amount = data.amount
  entry.mode = data.mode
  entry.type = data.type
  entry.updatedAt = new Date().toISOString()
  if (data.type !== 'income') entry.receiptNo = null // the number stays used, never reused
  if (data.type === 'income' && !entry.receiptNo) entry.receiptNo = nextReceiptNo()
  if (!saveState()) {
    Object.assign(entry, previous)
    return null
  }
  return entry
}

export function deleteEntry(id) {
  const entry = state.entries.filter(function (e) { return e.id === id })[0]
  if (!entry) return false
  const idx = state.entries.indexOf(entry)
  state.entries.splice(idx, 1)
  if (!saveState()) {
    state.entries.splice(idx, 0, entry)
    return false
  }
  return true
}

export function getEntry(id) {
  return state.entries.filter(function (e) { return e.id === id })[0] || null
}

/* ---------- company ---------- */

export function saveCompany(raw) {
  state.company = cleanCompany(raw)
  return saveState()
}

export function clearCompany() {
  state.company = emptyCompany()
  return saveState()
}

/* ---------- restore / undo / clear ---------- */

export function totals(list) {
  let income = 0
  let expense = 0
  ;(list || []).forEach(function (e) {
    if (e.type === 'income') income += e.amount
    else expense += e.amount
  })
  return { income, expense, balance: income - expense }
}

function keepSafetyCopy() {
  try {
    if (state.entries.length || state.company) localStorage.setItem(SAFETY_KEY, JSON.stringify(state))
  } catch (e) { /* not fatal */ }
}

export function hasSafetyCopy() {
  try { return !!localStorage.getItem(SAFETY_KEY) } catch (e) { return false }
}

export function readSafetyCopy() {
  try {
    const raw = localStorage.getItem(SAFETY_KEY)
    return raw ? normalizeState(JSON.parse(raw)) : null
  } catch (e) {
    return null
  }
}

export function restoreFrom(backup) {
  const norm = normalizeState(backup)
  if (!norm) return false
  keepSafetyCopy()
  const next = Math.max(
    state.nextReceipt || 1,
    norm.nextReceipt || 1,
    maxReceiptNumber(state.entries) + 1,
    maxReceiptNumber(norm.entries) + 1
  )
  const company = state.company && (state.company.address || state.company.phone || state.company.email)
    ? state.company
    : (norm.company || emptyCompany())
  state = { version: VERSION, entries: norm.entries, nextReceipt: next, company, savedAt: null }
  return saveState()
}

export function undoRestore() {
  const norm = readSafetyCopy()
  if (!norm) return false
  state = {
    version: VERSION,
    entries: norm.entries,
    nextReceipt: Math.max(norm.nextReceipt, state.nextReceipt || 1),
    company: state.company,
    savedAt: null
  }
  return saveState()
}

export function clearAllEntries() {
  if (!state.entries.length) return false
  keepSafetyCopy()
  state = {
    version: VERSION,
    entries: [],
    nextReceipt: Math.max(state.nextReceipt || 1, maxReceiptNumber(state.entries) + 1),
    company: state.company,
    savedAt: null
  }
  return saveState()
}

export function applyCompanyPatch(patch) {
  state.company = cleanCompany(Object.assign({}, state.company, patch))
  return saveState()
}

export function cleanSite(value) {
  return text(value, 120)
}

/* ---------- cloud contract (used by src/lib/cloud.js) ---------- */

export function hasLocalData() {
  return state.entries.length > 0 || !!(state.company && (state.company.address || state.company.district ||
    state.company.state || state.company.pin || state.company.phone || state.company.email || state.company.gstin))
}

export function payload() {
  return {
    version: VERSION,
    entries: state.entries,
    nextReceipt: state.nextReceipt,
    company: state.company,
    savedAt: state.savedAt || new Date().toISOString()
  }
}

/** 'cloud', 'local' or 'none': which copy is newer. */
export function decide(remote) {
  const rs = remote && typeof remote.savedAt === 'string' ? remote.savedAt : ''
  const ls = state.savedAt || ''
  if (!hasLocalData()) return rs ? 'cloud' : 'none'
  if (!rs) return 'local'
  if (rs > ls) return 'cloud'
  if (ls > rs) return 'local'
  return 'none'
}

/** Load the Firestore copy. The browser copy is kept as the undo copy. */
export function applyCloud(remote) {
  if (loadFailed) return false
  const norm = normalizeState(remote)
  if (!norm) return false
  keepSafetyCopy()
  norm.nextReceipt = Math.max(
    norm.nextReceipt || 1,
    state.nextReceipt || 1,
    maxReceiptNumber(state.entries) + 1,
    maxReceiptNumber(norm.entries) + 1
  )
  norm.savedAt = typeof remote.savedAt === 'string' && remote.savedAt ? remote.savedAt : new Date().toISOString()
  state = norm
  try { localStorage.setItem(LS_KEY, JSON.stringify(state)) } catch (e) { /* not fatal */ }
  emit()
  return true
}

export { loadFailed }
