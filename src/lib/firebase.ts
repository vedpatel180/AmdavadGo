import { getAnalytics, isSupported, type Analytics } from 'firebase/analytics';
import { initializeApp } from 'firebase/app';
import { initializeFirestore } from 'firebase/firestore';

export const firebaseConfig = {
  apiKey: 'AIzaSyDfQ8p1geZJZzYPxWwumc8oeGVMLQTmZoA',
  authDomain: 'amdavadgo-6355a.firebaseapp.com',
  projectId: 'amdavadgo-6355a',
  storageBucket: 'amdavadgo-6355a.firebasestorage.app',
  messagingSenderId: '1010862674301',
  appId: '1:1010862674301:web:ebbdc5a6d9017279b47c14',
  measurementId: 'G-F0NCNHQ59D',
};

export const firebaseApp = initializeApp(firebaseConfig);
export const db = initializeFirestore(firebaseApp, {
  experimentalForceLongPolling: true,
  ignoreUndefinedProperties: true,
});

let analyticsPromise: Promise<Analytics | null> | null = null;

/** Guarded Analytics initialization (avoids errors in unsupported or blocked browsers). */
export function initFirebaseAnalytics(): Promise<Analytics | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (!analyticsPromise) {
    analyticsPromise = isSupported()
      .then((supported) => (supported ? getAnalytics(firebaseApp) : null))
      .catch(() => null);
  }
  return analyticsPromise;
}
