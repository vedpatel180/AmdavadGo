import { getAnalytics, isSupported, type Analytics } from 'firebase/analytics';
import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { getDatabase, type Database } from 'firebase/database';
import { initializeFirestore } from 'firebase/firestore';
import type { FirebaseStorage } from 'firebase/storage';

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

export const auth = getAuth(firebaseApp);

// Lazy guarded Storage loader (never crashes startup if Storage isn't provisioned yet)
export async function getSafeStorage(): Promise<FirebaseStorage | null> {
  try {
    const mod = await import('firebase/storage');
    return mod.getStorage(firebaseApp);
  } catch {
    return null;
  }
}

// Optional Realtime Database handle (guarded so missing databaseURL never crashes startup)
export const rtdb: Database | null = (() => {
  try {
    const dbUrl = (import.meta.env.VITE_FIREBASE_DATABASE_URL as string | undefined)?.trim();
    return dbUrl ? getDatabase(firebaseApp, dbUrl) : null;
  } catch {
    return null;
  }
})();

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export { onAuthStateChanged, type User };

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signInWithEmail(email: string, password: string): Promise<User> {
  const result = await signInWithEmailAndPassword(auth, email.trim(), password);
  return result.user;
}

export async function signUpWithEmail(
  email: string,
  password: string,
  displayName?: string,
): Promise<User> {
  const result = await createUserWithEmailAndPassword(auth, email.trim(), password);
  const trimmedName = displayName?.trim();
  if (trimmedName) {
    await updateProfile(result.user, { displayName: trimmedName });
  }
  return result.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

/** Convert Firebase Auth errors into clear, actionable messages for riders. */
export function formatAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';

  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'Sign-in popup was closed before finishing. Please try again.';
    case 'auth/cancelled-popup-request':
      return 'Another sign-in popup is already open.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the Google sign-in popup. Please allow popups for this site or sign in with email.';
    case 'auth/unauthorized-domain':
      return 'This domain is not yet listed under Firebase Console → Authentication → Settings → Authorized domains. Please add it there and try again.';
    case 'auth/operation-not-allowed':
    case 'auth/configuration-not-found':
      return 'This sign-in method is not enabled yet in Firebase Console → Authentication → Sign-in method. Please enable Google and Email/Password there.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password. Please check your details or create an account.';
    case 'auth/email-already-in-use':
      return 'An account already exists with this email. Switch to Sign in instead.';
    case 'auth/weak-password':
      return 'Please choose a password with at least 6 characters.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    case 'auth/network-request-failed':
      return 'Network error while signing in. Please check your connection and try again.';
    default:
      return err instanceof Error && err.message
        ? err.message
        : 'Unable to sign in right now. Please try again.';
  }
}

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
