import { initializeApp, getApps } from 'firebase/app'
import { getAuth, GoogleAuthProvider } from 'firebase/auth'
import { getFirestore } from 'firebase/firestore'
import { initializeAnalytics as initializeFirebaseAnalytics, isSupported, logEvent, setAnalyticsCollectionEnabled } from 'firebase/analytics'

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
}
const requiredFirebaseConfig = [config.apiKey, config.authDomain, config.projectId, config.appId]
export const firebaseConfigured = requiredFirebaseConfig.every(Boolean)
const app = firebaseConfigured ? (getApps().length ? getApps()[0] : initializeApp(config)) : null
export const firebaseAnalyticsConfigured = Boolean(app && config.measurementId)
export const auth = app ? getAuth(app) : null
export const db = app ? getFirestore(app) : null
export const googleProvider = new GoogleAuthProvider()

let analyticsPromise = null

// Analytics must not be constructed until the visitor has opted in.
export async function initializeAnalytics() {
  if (!firebaseAnalyticsConfigured) return null
  if (!analyticsPromise) {
    analyticsPromise = (async () => {
      if (!(await isSupported())) return null
      return initializeFirebaseAnalytics(app, { config: { send_page_view: false } })
    })().catch(error => {
      analyticsPromise = null
      console.warn('Firebase Analytics could not be initialized.', error)
      return null
    })
  }
  return analyticsPromise
}

export async function recordPageView(pagePath, isConsentCurrent = () => true) {
  const analytics = await initializeAnalytics()
  if (analytics && isConsentCurrent()) {
    setAnalyticsCollectionEnabled(analytics, true)
    logEvent(analytics, 'page_view', { page_path: pagePath })
  }
}

export async function disableAnalyticsCollection() {
  if (!analyticsPromise) return
  const analytics = await analyticsPromise
  if (analytics) setAnalyticsCollectionEnabled(analytics, false)
}
