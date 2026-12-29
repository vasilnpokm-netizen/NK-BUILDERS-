// Firebase setup: email/password login, Firestore with offline cache.
// The Firebase web config is public by design. No secret goes here.

import { initializeApp, getApps } from 'firebase/app'
import {
  browserLocalPersistence, getAuth, onAuthStateChanged, sendPasswordResetEmail,
  setPersistence, signInWithEmailAndPassword, signOut
} from 'firebase/auth'
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager
} from 'firebase/firestore'

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyAE13iIh6H5jc7VxRyN_RXDrzuM4dY5gSc',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'nk-builders.firebaseapp.com',
  projectId: 'nk-builders',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'nk-builders.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '389676489642',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:389676489642:web:e5b3323acfa369b34de9d3',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || 'G-LBKJ1K2C50'
}

let app = null
let auth = null
let db = null

export function getFirebaseApp() {
  if (!app) {
    const existing = getApps().filter(function (item) {
      return item.options.projectId === firebaseConfig.projectId
    })[0]
    if (existing) app = existing
    else if (getApps().length) {
      throw new Error('A Firebase app is already initialized for a different project. Expected nk-builders.')
    } else {
      app = initializeApp(firebaseConfig)
    }
  }
  return app
}

/** The Firestore database, with an offline cache that survives a reload. */
export function getDb() {
  if (!db) {
    db = initializeFirestore(getFirebaseApp(), {
      localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
    })
  }
  return db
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

export function login(email, password) {
  return signInWithEmailAndPassword(getFirebaseAuth(), email, password)
}

export function resetPassword(email) {
  return sendPasswordResetEmail(getFirebaseAuth(), email)
}

export function logout() {
  return signOut(getFirebaseAuth())
}

/** Friendly text for the common Firebase errors. */
export function authErrorText(error) {
  const code = error && error.code ? String(error.code) : ''
  const map = {
    'auth/invalid-email': 'That email address is not valid.',
    'auth/missing-password': 'Enter your password.',
    'auth/invalid-credential': 'Email or password is wrong.',
    'auth/wrong-password': 'Email or password is wrong.',
    'auth/user-not-found': 'Email or password is wrong.',
    'auth/user-disabled': 'This account is turned off. Ask the owner to turn it on.',
    'auth/too-many-requests': 'Too many tries. Wait a minute, then try again.',
    'auth/network-request-failed': 'No internet connection. Check the network and try again.',
    'auth/operation-not-allowed': 'Email/password sign-in is off. Turn it on in the Firebase console.',
    'auth/configuration-not-found': 'Email/password sign-in is off in Firebase, or this web address is not allowed. Check the Firebase console setup.',
    'auth/unauthorized-domain': 'This web address is not allowed in Firebase. Add it in Authentication → Settings → Authorized domains.'
  }
  if (map[code]) return map[code]
  return error && error.message ? error.message : 'Sign-in failed. Try again.'
}

/** Friendly text for Firestore errors. */
export function firestoreErrorText(error) {
  const code = error && error.code ? String(error.code) : ''
  const message = error && error.message ? String(error.message) : ''
  if (code.indexOf('permission-denied') >= 0) {
    return 'Firestore refused the change. Nothing was saved. Only the owner account may write. ' +
      'Sign in with the owner account, or publish firestore.rules in the Firebase console.'
  }
  if (code.indexOf('unavailable') >= 0 || code.indexOf('network') >= 0 || code.indexOf('offline') >= 0) {
    return 'No internet connection. A receipt number needs a live connection. Try again when you are online.'
  }
  if (code.indexOf('not-found') >= 0 || message.indexOf('database') >= 0) {
    return 'The Firestore database is not ready. Create it in the Firebase console.'
  }
  if (message) return message
  return 'The change did not reach Firestore. Try again.'
}
