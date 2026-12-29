// Firebase: email/password login and the Firestore mirror of the data.
// The browser copy is always written first; the cloud copy is a second copy.

import { initializeApp, getApps } from 'firebase/app'
import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword,
  createUserWithEmailAndPassword, sendPasswordResetEmail, signOut, setPersistence, browserLocalPersistence
} from 'firebase/auth'
import {
  getFirestore, doc, getDoc, onSnapshot, runTransaction
} from 'firebase/firestore'
import {
  applyCloud, decide, hasLocalData, payload, setPushHook
} from './store.js'

// The Firebase web config is public by design. No secret goes here.
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyAE13iIh6H5jc7VxRyN_RXDrzuM4dY5gSc',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'nk-builders.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'nk-builders',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'nk-builders.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '389676489642',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:389676489642:web:9444af7c8819b7464de9d3'
}

export const CLOUD_COLLECTION = 'accounts'
export const CLOUD_DOC_ID = 'main'
export const DEMO_MODE = String(import.meta.env.VITE_DEMO_MODE || '').toLowerCase() === 'true'

let app = null
let auth = null
let db = null
let docRef = null
let unsubscribe = null
let pushTimer = null
let ready = false
let lastCloudSavedAt = ''

/* ---------- cloud status (shown in the header) ---------- */

const statusListeners = new Set()
let status = { kind: 'busy', text: 'Cloud: starting' }

export function getCloudStatus() {
  return status
}

export function subscribeCloudStatus(fn) {
  statusListeners.add(fn)
  fn(status)
  return function () { statusListeners.delete(fn) }
}

function setStatus(kind, text) {
  status = { kind, text }
  statusListeners.forEach(function (fn) { fn(status) })
}

/* ---------- app + auth ---------- */

export function getFirebaseApp() {
  if (!app) app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig)
  return app
}

export function getFirebaseAuth() {
  if (!auth) {
    auth = getAuth(getFirebaseApp())
    setPersistence(auth, browserLocalPersistence).catch(function () { /* not fatal */ })
  }
  return auth
}

export function watchAuth(callback) {
  return onAuthStateChanged(getFirebaseAuth(), callback)
}

export async function login(email, password) {
  return signInWithEmailAndPassword(getFirebaseAuth(), email, password)
}

export async function register(email, password) {
  return createUserWithEmailAndPassword(getFirebaseAuth(), email, password)
}

export async function resetPassword(email) {
  return sendPasswordResetEmail(getFirebaseAuth(), email)
}

export async function logout() {
  stopSync()
  await signOut(getFirebaseAuth())
}

/** Friendly text for the common Firebase errors. */
export function authErrorText(error) {
  const code = error && error.code ? String(error.code) : ''
  const map = {
    'auth/invalid-email': 'That email address is not valid.',
    'auth/missing-password': 'Enter your password.',
    'auth/weak-password': 'Use a password with at least 6 characters.',
    'auth/email-already-in-use': 'An account already uses this email. Sign in instead.',
    'auth/invalid-credential': 'Email or password is wrong.',
    'auth/wrong-password': 'Email or password is wrong.',
    'auth/user-not-found': 'Email or password is wrong.',
    'auth/too-many-requests': 'Too many tries. Wait a minute, then try again.',
    'auth/network-request-failed': 'No internet connection. Check the network and try again.',
    'auth/operation-not-allowed': 'Email/password sign-in is off. Turn it on in the Firebase console.',
    'auth/configuration-not-found': 'Email/password sign-in is off in Firebase, or this site is not an allowed domain. Check the Firebase console setup.',
    'auth/unauthorized-domain': 'This web address is not allowed in Firebase. Add it in Authentication → Settings → Authorized domains.'
  }
  if (map[code]) return map[code]
  return error && error.message ? error.message : 'Sign-in failed. Try again.'
}

/* ---------- sync ---------- */

export function startSync() {
  if (!docRef) {
    db = getFirestore(getFirebaseApp())
    docRef = doc(db, CLOUD_COLLECTION, CLOUD_DOC_ID)
  }
  if (unsubscribe) return
  ready = false
  setStatus('busy', 'Cloud: loading')
  initialLoad()
}

function stopSync() {
  if (unsubscribe) {
    unsubscribe()
    unsubscribe = null
  }
  ready = false
  lastCloudSavedAt = ''
  setStatus('busy', 'Cloud: signed out')
}

export function stopSyncForLogin() {
  stopSync()
}

async function initialLoad() {
  try {
    const snap = await getDoc(docRef)
    if (!snap.exists()) {
      if (hasLocalData()) {
        ready = true
        await pushLocal()
      } else {
        setStatus('ok', 'Cloud: ready')
      }
    } else {
      const remote = snap.data()
      lastCloudSavedAt = typeof remote.savedAt === 'string' ? remote.savedAt : ''
      const pick = decide(remote)
      if (pick === 'cloud') {
        applyCloud(remote)
        setStatus('ok', 'Cloud: loaded')
      } else if (pick === 'local') {
        ready = true
        await pushLocal()
      } else {
        setStatus('ok', 'Cloud: in sync')
      }
    }
    ready = true
    setPushHook(pushLocal)
    watchCloud()
  } catch (error) {
    ready = false
    setPushHook(null)
    console.warn('Cloud load failed:', error)
    setStatus('warn', cloudErrorText(error))
  }
}

function cloudErrorText(error) {
  const code = error && error.code ? String(error.code) : ''
  if (code.indexOf('permission-denied') >= 0) {
    return 'Cloud: the rules block access. Browser copy only'
  }
  if (code.indexOf('unavailable') >= 0 || code.indexOf('network') >= 0) {
    return 'Cloud: offline. Browser copy only'
  }
  return 'Cloud: not connected. Browser copy only'
}

function watchCloud() {
  if (unsubscribe) return
  unsubscribe = onSnapshot(docRef, function (snap) {
    if (!snap.exists()) return
    const data = snap.data()
    const saved = typeof data.savedAt === 'string' ? data.savedAt : ''
    if (!saved || saved === lastCloudSavedAt) return
    lastCloudSavedAt = saved
    if (decide(data) === 'cloud') {
      applyCloud(data)
      setStatus('ok', 'Cloud: updated from another device')
    } else {
      setStatus('ok', 'Cloud: in sync')
    }
  }, function (error) {
    console.warn('Live update stopped:', error)
    setStatus('warn', 'Cloud: live update stopped. Reload the page')
  })
}

export function pushNow() {
  clearTimeout(pushTimer)
  if (!ready) return
  pushTimer = setTimeout(pushLocal, 600)
}

async function pushLocal() {
  if (!ready || !docRef) return
  const data = payload()
  const base = lastCloudSavedAt
  setStatus('busy', 'Cloud: saving')
  try {
    await runTransaction(db, async function (tx) {
      const snap = await tx.get(docRef)
      const now = snap.exists() ? String(snap.data().savedAt || '') : ''
      if (base && now && now !== base) throw new Error('CONFLICT')
      tx.set(docRef, data)
    })
    lastCloudSavedAt = data.savedAt
    setStatus('ok', 'Cloud: saved')
  } catch (error) {
    if (error && error.message === 'CONFLICT') {
      setStatus('warn', 'Cloud: another device changed the data. Reload the page')
    } else {
      console.warn('Firestore save failed:', error)
      setStatus('warn', 'Cloud: not saved. The browser copy is safe')
    }
  }
}
