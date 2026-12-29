import { STATION_MAP } from '../data/nextbusSeed';
import type { Station, TimetableTrip } from '../types/nextbus';

export interface LiveBusTelemetry {
  id: string;
  tripId: string;
  routeCode: string;
  label: string;
  direction: 'south' | 'north';
  directionLabel: string;
  lat: number;
  lng: number;
  headingDeg: number;
  speedKmh: number;
  delayMins: number;
  isAC: boolean;
  isExpress: boolean;
  nextStopId: string;
  nextStopName: string;
  etaMins: number;
  progress: number; // 0..1 along core corridor
  updatedAt: string;
}

/**
 * Sequential stations along Ahmedabad BRTS Route 1 (RTO Circle -> 132ft Ring Rd ->
 * Nehrunagar -> Anjali -> Jamalpur -> Geeta Mandir -> Kankaria -> Maninagar)
 * so both the corridor line and live GPS markers trace actual streets accurately.
 */
export const BRTS_CORRIDOR_STOP_IDS: string[] = [
  'rto',
  'ranip',
  'akhbarnagar',
  'pragatinagar',
  'shastrinagar',
  'memnagar',
  'helmet_circle',
  'andhjan_mandal',
  'shivranjani',
  'jhansi_rani',
  'nehrunagar',
  'manekbaug',
  'dharnidhar',
  'anjali',
  'paldi',
  'jamalpur',
  'astodia',
  'raipur_darwaja',
  'geeta_mandir',
  'kankaria',
  'maninagar',
];

export const CORRIDOR_STATIONS: Station[] = BRTS_CORRIDOR_STOP_IDS
  .map((id) => STATION_MAP[id])
  .filter((s): s is Station => Boolean(s));

const TOTAL_SEGMENTS = Math.max(1, CORRIDOR_STATIONS.length - 1);

function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const x =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}

const SEGMENT_KMS: number[] = Array.from({ length: TOTAL_SEGMENTS }, (_, i) =>
  Math.max(0.25, haversineKm(CORRIDOR_STATIONS[i], CORRIDOR_STATIONS[i + 1])),
);
const TOTAL_CORRIDOR_KM = SEGMENT_KMS.reduce((acc, km) => acc + km, 0) || 16;

// Cumulative geodesic-distance fractions along the RTO -> Maninagar BRTS corridor
const CUMULATIVE_FRACS: number[] = (() => {
  const out = [0];
  let sum = 0;
  for (let i = 0; i < TOTAL_SEGMENTS; i += 1) {
    sum += SEGMENT_KMS[i] / TOTAL_CORRIDOR_KM;
    out.push(sum);
  }
  out[out.length - 1] = 1;
  return out;
})();

/** Compass bearing in degrees (0 = North, 90 = East, 180 = South, 270 = West). */
export function computeBearingDeg(
  from: { lat: number; lng: number },
  to: { lat: number; lng: number },
): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const toDeg = (r: number) => (r * 180) / Math.PI;
  const dLng = toRad(to.lng - from.lng);
  const lat1 = toRad(from.lat);
  const lat2 = toRad(to.lat);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return ((toDeg(Math.atan2(y, x)) % 360) + 360) % 360;
}

/** Pick up to 6 representative active trips spanning both directions for live tracking. */
function selectTrackedTrips(timetable: TimetableTrip[]): TimetableTrip[] {
  const active = timetable.filter((t) => t.active);
  const south = active.filter((t) => t.direction === 'south');
  const north = active.filter((t) => t.direction === 'north');

  const picked: TimetableTrip[] = [];
  const step = (arr: TimetableTrip[], count: number): TimetableTrip[] => {
    if (arr.length <= count) return arr;
    const out: TimetableTrip[] = [];
    for (let i = 0; i < count; i += 1) {
      const idx = Math.floor((i * arr.length) / count);
      out.push(arr[idx]);
    }
    return out;
  };

  picked.push(...step(south, 3), ...step(north, 3));
  return picked;
}

function parseStartTimeMins(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 480;
  return h * 60 + m;
}

/**
 * Compute realistic GPS positions for active BRTS buses along real intermediate corridor stops
 * using geodesic segment lengths and realistic urban BRTS travel times (~30–40 min per corridor).
 */
export function computeLiveBusPositions(
  timetable: TimetableTrip[],
  nowEpochMs: number,
): LiveBusTelemetry[] {
  const tracked = selectTrackedTrips(timetable);
  const updatedAt = new Date(nowEpochMs).toISOString();
  const buses: LiveBusTelemetry[] = [];

  for (let idx = 0; idx < tracked.length; idx += 1) {
    const trip = tracked[idx];
    const corridor = trip.direction === 'south' ? CORRIDOR_STATIONS : [...CORRIDOR_STATIONS].reverse();

    // Realistic full ~16 km corridor traversal: ~32 min Express (~30 km/h) / ~40 min Regular (~24 km/h)
    const cycleDurationMs = (trip.isExpress ? 32 * 60 : 40 * 60) * 1000;
    const schedulePhase = ((parseStartTimeMins(trip.startTime) + trip.delayMins) % 40) / 40;
    const slotSpread = idx / Math.max(1, tracked.length);
    const phaseOffset = (slotSpread * 0.72 + schedulePhase * 0.28 + (trip.direction === 'north' ? 0.08 : 0)) % 1;
    const rawProgress = (nowEpochMs / cycleDurationMs + phaseOffset) % 1;
    const progress = rawProgress < 0 ? rawProgress + 1 : rawProgress;

    // Locate segment along cumulative geodesic fractions
    let segIdx = 0;
    for (let i = 0; i < TOTAL_SEGMENTS; i += 1) {
      const segStart = trip.direction === 'south' ? CUMULATIVE_FRACS[i] : 1 - CUMULATIVE_FRACS[TOTAL_SEGMENTS - i];
      const segEnd = trip.direction === 'south' ? CUMULATIVE_FRACS[i + 1] : 1 - CUMULATIVE_FRACS[TOTAL_SEGMENTS - i - 1];
      if (progress >= segStart && progress <= segEnd) {
        segIdx = i;
        break;
      }
      segIdx = i;
    }

    const segStart = trip.direction === 'south' ? CUMULATIVE_FRACS[segIdx] : 1 - CUMULATIVE_FRACS[TOTAL_SEGMENTS - segIdx];
    const segEnd = trip.direction === 'south' ? CUMULATIVE_FRACS[segIdx + 1] : 1 - CUMULATIVE_FRACS[TOTAL_SEGMENTS - segIdx - 1];
    const segSpan = Math.max(0.0001, segEnd - segStart);
    const localFrac = Math.min(1, Math.max(0, (progress - segStart) / segSpan));

    const fromStop = corridor[segIdx];
    const toStop = corridor[Math.min(corridor.length - 1, segIdx + 1)];
    if (!fromStop || !toStop) continue;

    const lat = Number((fromStop.lat + (toStop.lat - fromStop.lat) * localFrac).toFixed(6));
    const lng = Number((fromStop.lng + (toStop.lng - fromStop.lng) * localFrac).toFixed(6));
    const headingDeg = Math.round(computeBearingDeg(fromStop, toStop));

    // Smooth urban speed profile (slows realistically near station approaches)
    const stationFactor = Math.sin(localFrac * Math.PI);
    const baseSpeed = trip.isExpress ? 30 : 24;
    const speedKmh = Math.max(14, Math.round(baseSpeed - 5 + stationFactor * 8));

    const segKm = trip.direction === 'south'
      ? SEGMENT_KMS[segIdx] ?? 0.8
      : SEGMENT_KMS[TOTAL_SEGMENTS - 1 - segIdx] ?? 0.8;
    const remainingKm = Math.max(0.05, (1 - localFrac) * segKm);
    const etaMins = Math.max(1, Math.round((remainingKm / speedKmh) * 60));

    buses.push({
      id: `live_${trip.id}`,
      tripId: trip.id,
      routeCode: trip.routeCode,
      label: trip.label,
      direction: trip.direction,
      directionLabel: trip.direction === 'south' ? 'Towards Maninagar' : 'Towards RTO Circle',
      lat,
      lng,
      headingDeg,
      speedKmh,
      delayMins: trip.delayMins,
      isAC: trip.isAC,
      isExpress: trip.isExpress,
      nextStopId: toStop.id,
      nextStopName: toStop.name,
      etaMins,
      progress: Number(progress.toFixed(3)),
      updatedAt,
    });
  }

  return buses;
}
