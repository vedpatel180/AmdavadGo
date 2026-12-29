import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { createInitialSeedStore } from '../data/nextbusSeed';
import type {
  BarrierReport,
  CrowdReport,
  NextBusStoreData,
  ServiceAlert,
  TimetableTrip,
} from '../types/nextbus';

/**
 * Local file-backed repository used while awaiting the user's Firebase Project ID.
 * Swap these async functions directly to Firestore (`adminDb.collection(...)`)
 * once FIREBASE_PROJECT_ID and credentials are supplied.
 */
const DATA_DIR = path.resolve(process.cwd(), '.data');
const STORE_FILE = path.join(DATA_DIR, 'nextbus-store.json');
const ADMIN_AUTH_FILE = path.join(DATA_DIR, 'nextbus-admin.json');

interface AdminAuthRecord {
  salt: string;
  hash: string;
  claimedAt: string;
}

const activeSessions = new Map<string, number>(); // token -> expiresAtMs
const SESSION_TTL_MS = 8 * 60 * 60 * 1000;
let memoryStore: NextBusStoreData | null = null;

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function loadStore(): NextBusStoreData {
  try {
    ensureDataDir();
    if (!fs.existsSync(STORE_FILE)) {
      const seed = memoryStore ?? createInitialSeedStore();
      memoryStore = seed;
      try {
        fs.writeFileSync(STORE_FILE, JSON.stringify(seed, null, 2), 'utf8');
      } catch {
        // Keep in-memory seed if filesystem is read-only
      }
      return seed;
    }
    const raw = fs.readFileSync(STORE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as NextBusStoreData;
    if (!Array.isArray(parsed.timetable) || !Array.isArray(parsed.alerts)) {
      throw new Error('Malformed store');
    }
    memoryStore = parsed;
    return parsed;
  } catch {
    if (!memoryStore) {
      memoryStore = createInitialSeedStore();
    }
    return memoryStore;
  }
}

export function saveStore(data: NextBusStoreData): NextBusStoreData {
  data.updatedAt = new Date().toISOString();
  memoryStore = data;
  try {
    ensureDataDir();
    fs.writeFileSync(STORE_FILE, JSON.stringify(data, null, 2), 'utf8');
  } catch {
    // Keep updated in-memory store on read-only environments
  }
  return data;
}

export function updateTrip(tripId: string, patch: Partial<Pick<TimetableTrip, 'delayMins' | 'isAC' | 'isLowFloor' | 'active' | 'startTime'>>): NextBusStoreData | null {
  const store = loadStore();
  const idx = store.timetable.findIndex((t) => t.id === tripId);
  if (idx === -1) return null;
  store.timetable[idx] = { ...store.timetable[idx], ...patch };
  return saveStore(store);
}

export function addAlert(alert: Omit<ServiceAlert, 'id' | 'createdAt'>): { store: NextBusStoreData; alert: ServiceAlert } {
  const store = loadStore();
  const created: ServiceAlert = {
    ...alert,
    id: `al_${crypto.randomBytes(4).toString('hex')}`,
    createdAt: new Date().toISOString(),
  };
  store.alerts.unshift(created);
  saveStore(store);
  return { store, alert: created };
}

export function deleteAlert(alertId: string): NextBusStoreData | null {
  const store = loadStore();
  const prevLen = store.alerts.length;
  store.alerts = store.alerts.filter((a) => a.id !== alertId);
  if (store.alerts.length === prevLen) return null;
  return saveStore(store);
}

export function addCrowdReport(report: Omit<CrowdReport, 'id' | 'createdAt'>): { store: NextBusStoreData; report: CrowdReport } {
  const store = loadStore();
  const created: CrowdReport = {
    ...report,
    id: `cr_${crypto.randomBytes(4).toString('hex')}`,
    createdAt: new Date().toISOString(),
  };
  store.crowdReports.unshift(created);
  // Keep latest 500 reports
  if (store.crowdReports.length > 500) {
    store.crowdReports = store.crowdReports.slice(0, 500);
  }
  saveStore(store);
  return { store, report: created };
}

export function addBarrierReport(report: Omit<BarrierReport, 'id' | 'createdAt' | 'status'>): { store: NextBusStoreData; report: BarrierReport } {
  const store = loadStore();
  const created: BarrierReport = {
    ...report,
    id: `br_${crypto.randomBytes(4).toString('hex')}`,
    createdAt: new Date().toISOString(),
    status: 'submitted',
  };
  store.barrierReports.unshift(created);
  if (store.barrierReports.length > 100) {
    store.barrierReports = store.barrierReports.slice(0, 100);
  }
  saveStore(store);
  return { store, report: created };
}

// ---- Admin Authentication (scrypt + env override + in-memory bearer tokens) ----

function hashPassword(password: string, saltHex?: string): { salt: string; hash: string } {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash: derived };
}

function loadClaimedAdmin(): AdminAuthRecord | null {
  ensureDataDir();
  if (!fs.existsSync(ADMIN_AUTH_FILE)) return null;
  try {
    const raw = JSON.parse(fs.readFileSync(ADMIN_AUTH_FILE, 'utf8')) as AdminAuthRecord;
    if (typeof raw?.salt === 'string' && typeof raw?.hash === 'string') return raw;
  } catch {
    return null;
  }
  return null;
}

export function getAdminAuthStatus(): { mode: 'env' | 'claimed' | 'unclaimed' } {
  const envPass = process.env.ADMIN_PASSCODE?.trim();
  if (envPass) return { mode: 'env' };
  if (loadClaimedAdmin()) return { mode: 'claimed' };
  return { mode: 'unclaimed' };
}

export function claimAdminPassword(newPassword: string): { ok: boolean; error?: string } {
  const envPass = process.env.ADMIN_PASSCODE?.trim();
  if (envPass) {
    return { ok: false, error: 'Admin passcode is managed via ADMIN_PASSCODE environment variable.' };
  }
  if (loadClaimedAdmin()) {
    return { ok: false, error: 'Admin password has already been claimed. Please sign in.' };
  }
  if (newPassword.length < 6) {
    return { ok: false, error: 'Password must be at least 6 characters.' };
  }
  ensureDataDir();
  const { salt, hash } = hashPassword(newPassword);
  const rec: AdminAuthRecord = { salt, hash, claimedAt: new Date().toISOString() };
  fs.writeFileSync(ADMIN_AUTH_FILE, JSON.stringify(rec, null, 2), 'utf8');
  return { ok: true };
}

export function verifyAdminPassword(candidate: string): boolean {
  const envPass = process.env.ADMIN_PASSCODE?.trim();
  if (envPass) {
    const a = Buffer.from(candidate);
    const b = Buffer.from(envPass);
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }
  const claimed = loadClaimedAdmin();
  if (!claimed) return false;
  const { hash } = hashPassword(candidate, claimed.salt);
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(claimed.hash, 'hex'));
}

export function createAdminSession(): string {
  const token = crypto.randomBytes(32).toString('hex');
  activeSessions.set(token, Date.now() + SESSION_TTL_MS);
  return token;
}

export function verifyAdminSession(authHeader: string | undefined): boolean {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return false;
  const token = authHeader.slice(7).trim();
  const exp = activeSessions.get(token);
  if (!exp) return false;
  if (Date.now() > exp) {
    activeSessions.delete(token);
    return false;
  }
  return true;
}

export function revokeAdminSession(authHeader: string | undefined): void {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return;
  activeSessions.delete(authHeader.slice(7).trim());
}
