// Firebase setup. Other modules import { auth, db, googleProvider } from here.
// Values come from .env.local (VITE_FIREBASE_*). Restart the dev server after editing it.
//
// Note: a Firebase web config is not a secret (it identifies the project). Data is protected
// by Firestore security rules (see firestore.rules) and Authentication > Authorized domains.
import { initializeApp } from 'firebase/app'
import { GoogleAuthProvider, getAuth } from 'firebase/auth'
import { getFirestore } from 'firebase/firestore'

const env = import.meta.env

export const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
}

const ENV_NAMES = {
  apiKey: 'VITE_FIREBASE_API_KEY',
  authDomain: 'VITE_FIREBASE_AUTH_DOMAIN',
  projectId: 'VITE_FIREBASE_PROJECT_ID',
  appId: 'VITE_FIREBASE_APP_ID',
}

/** Env variable names that are required but empty. */
export const missingFirebaseEnv = Object.entries(ENV_NAMES)
  .filter(([key]) => !String(firebaseConfig[key] ?? '').trim())
  .map(([, name]) => name)

export const firebaseReady = missingFirebaseEnv.length === 0

// Initialize only when configured (empty values would throw on getAuth()).
export const app = firebaseReady ? initializeApp(firebaseConfig) : null
export const auth = app ? getAuth(app) : null
export const db = app ? getFirestore(app) : null

export const googleProvider = new GoogleAuthProvider()
googleProvider.setCustomParameters({ prompt: 'select_account' })
