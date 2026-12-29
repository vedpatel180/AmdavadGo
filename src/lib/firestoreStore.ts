import {
  collection,
  deleteDoc,
  doc,
  getDocFromServer,
  getDocs,
  limit,
  query,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { createInitialSeedStore } from '../data/nextbusSeed';
import type {
  BarrierReport,
  CrowdReport,
  NextBusStoreData,
  ServiceAlert,
  TimetableTrip,
} from '../types/nextbus';
import { db, firebaseConfig } from './firebase';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | null;
    projectId: string;
  };
}

export function formatFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
  silent = false,
): string {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: null,
      projectId: firebaseConfig.projectId,
    },
  };
  const serialized = JSON.stringify(errInfo);
  if (!silent) {
    console.error('Firestore Error:', serialized);
  }
  return serialized;
}

export function isPermissionOrMissingDbError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /permission|insufficient|not-found|NOT_FOUND|unavailable|offline|timeout/i.test(msg);
}

/** On-demand connectivity check (avoids noisy startup errors when Firestore DB isn't created yet). */
export async function testFirestoreConnection(): Promise<{ ok: boolean; error?: string }> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('client is offline') || /unavailable|offline/i.test(msg)) {
      return {
        ok: false,
        error: `Firestore (${firebaseConfig.projectId}) is unreachable or not created yet. AmdavadGo is using the local sample store.`,
      };
    }
    if (/permission|insufficient/i.test(msg)) {
      return {
        ok: false,
        error: `Firestore (${firebaseConfig.projectId}) is reachable, but rules denied read access.`,
      };
    }
    return { ok: true };
  }
}

export interface FirestoreLoadResult {
  connected: boolean;
  empty: boolean;
  data: Partial<NextBusStoreData> | null;
  error?: string;
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const id = setTimeout(() => reject(new Error('firestore-timeout')), ms);
    promise.then(
      (val) => {
        clearTimeout(id);
        resolve(val);
      },
      (err) => {
        clearTimeout(id);
        reject(err);
      },
    );
  });
}

/** Load bounded collections from Firestore project amdavadgo-6355a with fast graceful fallback. */
export async function loadFromFirestore(): Promise<FirestoreLoadResult> {
  try {
    const [tripsSnap, alertsSnap, crowdSnap, barrierSnap] = await withTimeout(
      Promise.all([
        getDocs(query(collection(db, 'trips'), limit(100))),
        getDocs(query(collection(db, 'alerts'), limit(50))),
        getDocs(query(collection(db, 'crowdReports'), limit(200))),
        getDocs(query(collection(db, 'barrierReports'), limit(50))),
      ]),
      4500,
    );

    const timetable = tripsSnap.docs.map((d) => d.data() as TimetableTrip);
    const alerts = alertsSnap.docs
      .map((d) => d.data() as ServiceAlert)
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    const crowdReports = crowdSnap.docs
      .map((d) => d.data() as CrowdReport)
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    const barrierReports = barrierSnap.docs
      .map((d) => d.data() as BarrierReport)
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

    const empty =
      timetable.length === 0 &&
      alerts.length === 0 &&
      crowdReports.length === 0 &&
      barrierReports.length === 0;

    return {
      connected: true,
      empty,
      data: empty ? null : { timetable, alerts, crowdReports, barrierReports },
    };
  } catch (err) {
    const expectedFallback = isPermissionOrMissingDbError(err);
    const serialized = formatFirestoreError(
      err,
      OperationType.LIST,
      'trips|alerts|crowdReports|barrierReports',
      expectedFallback,
    );
    return {
      connected: false,
      empty: true,
      data: null,
      error: expectedFallback
        ? `Firestore (${firebaseConfig.projectId}) is offline or awaiting database/rules setup.`
        : serialized,
    };
  }
}

export async function saveTripToFirestore(trip: TimetableTrip): Promise<void> {
  try {
    await setDoc(doc(db, 'trips', trip.id), trip, { merge: true });
  } catch (err) {
    throw new Error(formatFirestoreError(err, OperationType.UPDATE, `trips/${trip.id}`));
  }
}

export async function saveAlertToFirestore(alert: ServiceAlert): Promise<void> {
  const payload: Record<string, unknown> = {
    id: alert.id,
    severity: alert.severity,
    title: alert.title.slice(0, 140),
    message: alert.message.slice(0, 400),
    createdAt: alert.createdAt,
  };
  if (alert.stationId) payload.stationId = alert.stationId;
  try {
    await setDoc(doc(db, 'alerts', alert.id), payload);
  } catch (err) {
    throw new Error(formatFirestoreError(err, OperationType.WRITE, `alerts/${alert.id}`));
  }
}

export async function deleteAlertFromFirestore(alertId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'alerts', alertId));
  } catch (err) {
    throw new Error(formatFirestoreError(err, OperationType.DELETE, `alerts/${alertId}`));
  }
}

export async function saveCrowdReportToFirestore(report: CrowdReport): Promise<void> {
  try {
    await setDoc(doc(db, 'crowdReports', report.id), {
      id: report.id,
      stationId: report.stationId,
      hourOfDay: report.hourOfDay,
      outcome: report.outcome,
      createdAt: report.createdAt,
    });
  } catch (err) {
    throw new Error(formatFirestoreError(err, OperationType.CREATE, `crowdReports/${report.id}`));
  }
}

export async function saveBarrierReportToFirestore(report: BarrierReport): Promise<void> {
  // Never store base64 image blobs inside Firestore documents (1 MB cap & quota efficiency).
  const payload: Record<string, unknown> = {
    id: report.id,
    stationId: report.stationId,
    category: report.category,
    severity: report.severity,
    title: report.title.slice(0, 140),
    description: report.description.slice(0, 600),
    suggestedAction: report.suggestedAction.slice(0, 240),
    hasPhoto: Boolean(report.hasPhoto),
    createdAt: report.createdAt,
    status: report.status,
  };
  try {
    await setDoc(doc(db, 'barrierReports', report.id), payload);
  } catch (err) {
    throw new Error(formatFirestoreError(err, OperationType.CREATE, `barrierReports/${report.id}`));
  }
}

/** Explicit user-triggered seed to populate amdavadgo-6355a with sample Route 1 data. */
export async function seedSampleDataToFirestore(): Promise<{ written: number }> {
  const seed = createInitialSeedStore();
  const batch = writeBatch(db);
  let written = 0;

  for (const trip of seed.timetable) {
    batch.set(doc(db, 'trips', trip.id), trip, { merge: true });
    written += 1;
  }
  for (const alert of seed.alerts) {
    batch.set(doc(db, 'alerts', alert.id), {
      id: alert.id,
      severity: alert.severity,
      title: alert.title,
      message: alert.message,
      ...(alert.stationId ? { stationId: alert.stationId } : {}),
      createdAt: alert.createdAt,
    });
    written += 1;
  }
  for (const report of seed.crowdReports) {
    batch.set(doc(db, 'crowdReports', report.id), report);
    written += 1;
  }
  for (const br of seed.barrierReports) {
    batch.set(doc(db, 'barrierReports', br.id), {
      id: br.id,
      stationId: br.stationId,
      category: br.category,
      severity: br.severity,
      title: br.title,
      description: br.description,
      suggestedAction: br.suggestedAction,
      hasPhoto: Boolean(br.hasPhoto),
      createdAt: br.createdAt,
      status: br.status,
    });
    written += 1;
  }

  try {
    await batch.commit();
    return { written };
  } catch (err) {
    throw new Error(formatFirestoreError(err, OperationType.WRITE, 'batch-seed'));
  }
}
