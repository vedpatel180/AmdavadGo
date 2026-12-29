import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import { ref as rtdbRef, remove as rtdbRemove, set as rtdbSet } from 'firebase/database';
import { db, getSafeStorage, rtdb } from './firebase';
import type {
  EmergencyAlertRecord,
  EmergencyContact,
  FavouriteRoute,
  FeedbackEntry,
  FeedbackResponse,
  IncidentReport,
  LeaderboardEntry,
  LostFoundItem,
  LostFoundMessage,
  RewardConfig,
  VerifiedJourneyRecord,
} from '../types/features';
import { DEFAULT_REWARD_CONFIG } from '../utils/ecoEngine';

function lsKey(scope: string, uid: string): string {
  return `amdavadgo_feat_${scope}_${uid}`;
}

function readLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeLocal<T>(key: string, val: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // ignore storage quota
  }
}

function withTimeout<T>(p: Promise<T>, ms = 4000): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const id = setTimeout(() => reject(new Error('timeout')), ms);
    p.then(
      (v) => {
        clearTimeout(id);
        resolve(v);
      },
      (e) => {
        clearTimeout(id);
        reject(e);
      },
    );
  });
}

/** Compress image client-side to a safe preview data URL (max 220 KB) for fallback previews. */
export async function compressImageToDataUrl(file: File): Promise<string | null> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return null;
  if (file.size > 5 * 1024 * 1024) return null;
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxW = 720;
        const scale = Math.min(1, maxW / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.72));
      };
      img.onerror = () => resolve(null);
      img.src = String(reader.result || '');
    };
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}

/** Upload photo to Firebase Storage; falls back safely to a local compressed preview if bucket rules deny upload. */
export async function uploadFeaturePhoto(
  folder: 'lostFound' | 'feedback',
  uid: string,
  file: File,
): Promise<{ url: string; mode: 'storage' | 'local_preview' } | null> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return null;
  if (file.size > 5 * 1024 * 1024) return null;

  const safeName = `${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 60)}`;
  try {
    const st = await getSafeStorage();
    if (!st) throw new Error('Storage unavailable');
    const { getDownloadURL, ref: storageRef, uploadBytes } = await import('firebase/storage');
    const fileRef = storageRef(st, `${folder}/${uid}/${safeName}`);
    await withTimeout(uploadBytes(fileRef, file, { contentType: file.type }), 6000);
    const url = await withTimeout(getDownloadURL(fileRef), 4000);
    return { url, mode: 'storage' };
  } catch {
    const preview = await compressImageToDataUrl(file);
    return preview ? { url: preview, mode: 'local_preview' } : null;
  }
}

// ============================================================
// FEATURE 1: EMERGENCY SOS & CONTACTS
// ============================================================

export async function loadEmergencyContacts(uid: string): Promise<EmergencyContact[]> {
  const key = lsKey('contacts', uid);
  const local = readLocal<EmergencyContact[]>(key, []);
  try {
    const snap = await withTimeout(
      getDocs(query(collection(db, 'emergencyContacts'), where('uid', '==', uid), limit(20))),
    );
    const remote = snap.docs.map((d) => d.data() as EmergencyContact);
    if (remote.length > 0) {
      writeLocal(key, remote);
      return remote;
    }
    return local;
  } catch {
    return local;
  }
}

export async function saveEmergencyContact(contact: EmergencyContact): Promise<{ synced: boolean }> {
  const key = lsKey('contacts', contact.uid);
  const curr = readLocal<EmergencyContact[]>(key, []).filter((c) => c.id !== contact.id);
  writeLocal(key, [contact, ...curr]);
  try {
    await withTimeout(setDoc(doc(db, 'emergencyContacts', contact.id), contact));
    return { synced: true };
  } catch {
    return { synced: false };
  }
}

export async function deleteEmergencyContact(uid: string, contactId: string): Promise<void> {
  const key = lsKey('contacts', uid);
  writeLocal(
    key,
    readLocal<EmergencyContact[]>(key, []).filter((c) => c.id !== contactId),
  );
  try {
    await withTimeout(deleteDoc(doc(db, 'emergencyContacts', contactId)));
  } catch {
    // local already updated
  }
}

export async function loadEmergencyAlerts(uid: string): Promise<EmergencyAlertRecord[]> {
  const key = lsKey('sos_alerts', uid);
  const local = readLocal<EmergencyAlertRecord[]>(key, []);
  try {
    const snap = await withTimeout(
      getDocs(query(collection(db, 'emergencyAlerts'), where('uid', '==', uid), limit(30))),
    );
    const remote = snap.docs
      .map((d) => d.data() as EmergencyAlertRecord)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    if (remote.length > 0) {
      writeLocal(key, remote);
      return remote;
    }
    return local;
  } catch {
    return local;
  }
}

/** Records an SOS alert honestly — returns exact deliveryStatus (never fakes SMS/push delivery). */
export async function recordEmergencyAlert(
  alert: Omit<EmergencyAlertRecord, 'deliveryStatus' | 'deliveryNote'>,
): Promise<EmergencyAlertRecord> {
  const key = lsKey('sos_alerts', alert.uid);
  let deliveryStatus: EmergencyAlertRecord['deliveryStatus'] = 'pending_local';
  let deliveryNote =
    'Alert saved on this device only (Firestore sync blocked or offline). Use the SMS / Call buttons below to reach contacts immediately.';

  try {
    const record: EmergencyAlertRecord = {
      ...alert,
      deliveryStatus: 'confirmed_firestore',
      deliveryNote:
        alert.contactCount > 0
          ? 'Alert logged securely in Firestore. Cloud Function push/SMS relay requires deployment — also tap SMS / WhatsApp below for immediate reach.'
          : 'Alert logged in Firestore. Add a trusted contact to notify them directly.',
    };
    await withTimeout(setDoc(doc(db, 'emergencyAlerts', record.id), record));
    const curr = readLocal<EmergencyAlertRecord[]>(key, []);
    writeLocal(key, [record, ...curr].slice(0, 30));
    return record;
  } catch {
    const record: EmergencyAlertRecord = {
      ...alert,
      deliveryStatus,
      deliveryNote,
    };
    const curr = readLocal<EmergencyAlertRecord[]>(key, []);
    writeLocal(key, [record, ...curr].slice(0, 30));
    return record;
  }
}

export async function publishLiveLocation(
  uid: string,
  lat: number,
  lng: number,
): Promise<'rtdb' | 'local_preview'> {
  if (!rtdb) return 'local_preview';
  try {
    await withTimeout(
      rtdbSet(rtdbRef(rtdb, `liveLocations/${uid}`), {
        lat,
        lng,
        active: true,
        updatedAt: Date.now(),
      }),
    );
    return 'rtdb';
  } catch {
    return 'local_preview';
  }
}

export async function stopLiveLocation(uid: string): Promise<void> {
  if (!rtdb) return;
  try {
    await withTimeout(rtdbRemove(rtdbRef(rtdb, `liveLocations/${uid}`)));
  } catch {
    // ignore if offline or unconfigured
  }
}

export async function loadIncidentReports(uid: string): Promise<IncidentReport[]> {
  const key = lsKey('incidents', uid);
  const local = readLocal<IncidentReport[]>(key, []);
  try {
    const snap = await withTimeout(
      getDocs(query(collection(db, 'incidentReports'), where('uid', '==', uid), limit(30))),
    );
    const remote = snap.docs
      .map((d) => d.data() as IncidentReport)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    if (remote.length > 0) {
      writeLocal(key, remote);
      return remote;
    }
    return local;
  } catch {
    return local;
  }
}

export async function saveIncidentReport(report: IncidentReport): Promise<IncidentReport> {
  const key = lsKey('incidents', report.uid);
  let saved = report;
  try {
    saved = { ...report, syncStatus: 'synced' };
    await withTimeout(setDoc(doc(db, 'incidentReports', report.id), saved));
  } catch {
    saved = { ...report, syncStatus: 'local' };
  }
  const curr = readLocal<IncidentReport[]>(key, []);
  writeLocal(key, [saved, ...curr].slice(0, 30));
  return saved;
}

// ============================================================
// FEATURE 2 & 4: TRAVEL HISTORY + GREEN REWARDS
// ============================================================

export async function loadRewardConfig(): Promise<RewardConfig> {
  try {
    const res = await withTimeout(fetch('/api/rewards/config'), 2500);
    if (res.ok) {
      const data = (await res.json()) as { config?: RewardConfig };
      if (data.config) return data.config;
    }
  } catch {
    // fallback to defaults
  }
  return DEFAULT_REWARD_CONFIG;
}

export async function loadTravelHistory(uid: string): Promise<VerifiedJourneyRecord[]> {
  const key = lsKey('travel_history', uid);
  const local = readLocal<VerifiedJourneyRecord[]>(key, []);
  try {
    const snap = await withTimeout(
      getDocs(query(collection(db, 'travelHistory'), where('uid', '==', uid), limit(100))),
    );
    const remote = snap.docs
      .map((d) => d.data() as VerifiedJourneyRecord)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    if (remote.length > 0) {
      writeLocal(key, remote);
      return remote;
    }
    return local;
  } catch {
    return local;
  }
}

export async function saveVerifiedJourney(record: VerifiedJourneyRecord): Promise<{
  synced: boolean;
  duplicate: boolean;
}> {
  const key = lsKey('travel_history', record.uid);
  const curr = readLocal<VerifiedJourneyRecord[]>(key, []);
  if (curr.some((j) => j.ticketCode.toUpperCase() === record.ticketCode.toUpperCase())) {
    return { synced: false, duplicate: true };
  }
  writeLocal(key, [record, ...curr].slice(0, 150));

  try {
    await withTimeout(setDoc(doc(db, 'travelHistory', record.id), record));
    await withTimeout(setDoc(doc(db, 'journeyRecords', record.id), record));
    return { synced: true, duplicate: false };
  } catch {
    return { synced: false, duplicate: false };
  }
}

export async function loadMonthlyLeaderboard(month: string): Promise<LeaderboardEntry[]> {
  try {
    const snap = await withTimeout(
      getDocs(query(collection(db, 'monthlyLeaderboard'), where('month', '==', month), limit(25))),
    );
    return snap.docs.map((d) => d.data() as LeaderboardEntry);
  } catch {
    return [];
  }
}

// ============================================================
// FEATURE 3: LOST & FOUND PORTAL (no public phone/email!)
// ============================================================

const GLOBAL_LF_KEY = 'amdavadgo_global_lost_found_v1';
const GLOBAL_LF_MSG_KEY = 'amdavadgo_global_lf_msgs_v1';

export async function loadLostFoundItems(): Promise<LostFoundItem[]> {
  const local = readLocal<LostFoundItem[]>(GLOBAL_LF_KEY, []);
  try {
    const [lostSnap, foundSnap] = await withTimeout(
      Promise.all([
        getDocs(query(collection(db, 'lostItems'), limit(60))),
        getDocs(query(collection(db, 'foundItems'), limit(60))),
      ]),
    );
    const merged = [
      ...lostSnap.docs.map((d) => d.data() as LostFoundItem),
      ...foundSnap.docs.map((d) => d.data() as LostFoundItem),
    ].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    if (merged.length > 0) {
      writeLocal(GLOBAL_LF_KEY, merged);
      return merged;
    }
    return local;
  } catch {
    return local;
  }
}

export async function saveLostFoundItem(item: LostFoundItem): Promise<{ synced: boolean }> {
  const col = item.kind === 'lost' ? 'lostItems' : 'foundItems';
  // Never store giant base64 photo strings directly in Firestore doc
  const firestorePayload: LostFoundItem = {
    ...item,
    ...(item.photoStorageMode === 'local_preview' ? { photoUrl: undefined } : {}),
  };
  const curr = readLocal<LostFoundItem[]>(GLOBAL_LF_KEY, []).filter((x) => x.id !== item.id);
  writeLocal(GLOBAL_LF_KEY, [item, ...curr]);
  try {
    await withTimeout(setDoc(doc(db, col, item.id), firestorePayload));
    return { synced: true };
  } catch {
    return { synced: false };
  }
}

export async function markLostFoundRecovered(item: LostFoundItem): Promise<void> {
  const updated: LostFoundItem = { ...item, status: 'recovered' };
  await saveLostFoundItem(updated);
}

export async function loadLostFoundMessages(itemId: string): Promise<LostFoundMessage[]> {
  const allLocal = readLocal<Record<string, LostFoundMessage[]>>(GLOBAL_LF_MSG_KEY, {});
  const local = allLocal[itemId] ?? [];
  try {
    const snap = await withTimeout(
      getDocs(query(collection(db, 'lostFoundMessages'), where('itemId', '==', itemId), limit(50))),
    );
    const remote = snap.docs
      .map((d) => d.data() as LostFoundMessage)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    if (remote.length > 0) {
      allLocal[itemId] = remote;
      writeLocal(GLOBAL_LF_MSG_KEY, allLocal);
      return remote;
    }
    return local;
  } catch {
    return local;
  }
}

export async function sendLostFoundMessage(msg: LostFoundMessage): Promise<{ synced: boolean }> {
  const allLocal = readLocal<Record<string, LostFoundMessage[]>>(GLOBAL_LF_MSG_KEY, {});
  const curr = allLocal[msg.itemId] ?? [];
  allLocal[msg.itemId] = [...curr, msg];
  writeLocal(GLOBAL_LF_MSG_KEY, allLocal);
  try {
    await withTimeout(setDoc(doc(db, 'lostFoundMessages', msg.id), msg));
    return { synced: true };
  } catch {
    return { synced: false };
  }
}

// ============================================================
// FEATURE 5: FEEDBACK & RATINGS
// ============================================================

const GLOBAL_FEEDBACK_KEY = 'amdavadgo_global_feedback_v1';

export async function loadFeedbackList(): Promise<FeedbackEntry[]> {
  const local = readLocal<FeedbackEntry[]>(GLOBAL_FEEDBACK_KEY, []);
  try {
    const [fbSnap, respSnap] = await withTimeout(
      Promise.all([
        getDocs(query(collection(db, 'feedback'), limit(80))),
        getDocs(query(collection(db, 'feedbackResponses'), limit(80))),
      ]),
    );
    const respMap = new Map<string, FeedbackResponse>();
    for (const d of respSnap.docs) {
      const r = d.data() as FeedbackResponse;
      respMap.set(r.feedbackId, r);
    }
    const remote = fbSnap.docs
      .map((d) => {
        const entry = d.data() as FeedbackEntry;
        return { ...entry, response: respMap.get(entry.id) ?? entry.response };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    if (remote.length > 0) {
      writeLocal(GLOBAL_FEEDBACK_KEY, remote);
      return remote;
    }
  } catch {
    // fallback to backend API / local
  }

  try {
    const res = await withTimeout(fetch('/api/feedback'), 2500);
    if (res.ok) {
      const data = (await res.json()) as { feedback?: FeedbackEntry[] };
      if (Array.isArray(data.feedback) && data.feedback.length > 0) {
        writeLocal(GLOBAL_FEEDBACK_KEY, data.feedback);
        return data.feedback;
      }
    }
  } catch {
    // ignore
  }
  return local;
}

export async function submitFeedbackEntry(
  entry: FeedbackEntry,
  photoStorageMode: 'storage' | 'local_preview' | 'none',
): Promise<{ synced: boolean }> {
  const curr = readLocal<FeedbackEntry[]>(GLOBAL_FEEDBACK_KEY, []).filter((f) => f.id !== entry.id);
  writeLocal(GLOBAL_FEEDBACK_KEY, [entry, ...curr]);

  const firestorePayload: FeedbackEntry = {
    ...entry,
    ...(photoStorageMode === 'local_preview' ? { photoUrl: undefined } : {}),
  };

  let synced = false;
  try {
    await withTimeout(setDoc(doc(db, 'feedback', entry.id), firestorePayload));
    await withTimeout(
      setDoc(doc(db, 'ratings', entry.id), {
        id: entry.id,
        uid: entry.uid,
        serviceType: entry.serviceType,
        routeCode: entry.routeCode,
        rating: entry.rating,
        createdAt: entry.createdAt,
      }),
    );
    synced = true;
  } catch {
    // fallback to Express store
  }

  try {
    await withTimeout(
      fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(firestorePayload),
      }),
      3000,
    );
    synced = true;
  } catch {
    // keep local
  }

  return { synced };
}

// ============================================================
// FAVOURITE ROUTES (Profile Dashboard)
// ============================================================

export function loadFavouriteRoutes(uid: string): FavouriteRoute[] {
  return readLocal<FavouriteRoute[]>(lsKey('favourites', uid), []);
}

export function saveFavouriteRoute(uid: string, route: FavouriteRoute): FavouriteRoute[] {
  const key = lsKey('favourites', uid);
  const curr = readLocal<FavouriteRoute[]>(key, []).filter(
    (r) => !(r.fromStopId === route.fromStopId && r.toStopId === route.toStopId),
  );
  const next = [route, ...curr].slice(0, 12);
  writeLocal(key, next);
  return next;
}

export function removeFavouriteRoute(uid: string, id: string): FavouriteRoute[] {
  const key = lsKey('favourites', uid);
  const next = readLocal<FavouriteRoute[]>(key, []).filter((r) => r.id !== id);
  writeLocal(key, next);
  return next;
}
