import { SEGMENT_MINUTES, STATIONS } from '../data/nextbusSeed';
import type { TimetableTrip } from '../types/nextbus';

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

const CORE_STATIONS = STATIONS.slice(0, 8);
const TOTAL_SEGMENTS = Math.max(1, CORE_STATIONS.length - 1);
const TOTAL_BASE_MINS = SEGMENT_MINUTES.reduce((acc, m) => acc + m, 0) || 35;

// Cumulative segment fractions along the core RTO -> Maninagar corridor
const CUMULATIVE_FRACS: number[] = (() => {
  const out = [0];
  let sum = 0;
  for (let i = 0; i < TOTAL_SEGMENTS; i += 1) {
    sum += (SEGMENT_MINUTES[i] ?? 5) / TOTAL_BASE_MINS;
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

/**
 * Compute authoritative simulated GPS positions for active BRTS buses at a given epoch timestamp.
 * Derived deterministically from the server's active timetable and station coordinates so every
 * connected client sees the exact same buses moving along the Ahmedabad BRTS corridor.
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
    const corridor = trip.direction === 'south' ? CORE_STATIONS : [...CORE_STATIONS].reverse();
    const cycleDurationMs = (trip.isExpress ? 190 : 240) * 1000; // ~3–4 min visual lap across corridor
    const phaseOffset = (idx / Math.max(1, tracked.length)) + (trip.direction === 'north' ? 0.14 : 0);
    const rawProgress = (nowEpochMs / cycleDurationMs + phaseOffset) % 1;
    const progress = rawProgress < 0 ? rawProgress + 1 : rawProgress;

    // Locate segment along cumulative segment durations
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

    // Smooth urban speed profile (slows slightly near station approaches)
    const stationFactor = Math.sin(localFrac * Math.PI);
    const baseSpeed = trip.isExpress ? 28 : 22;
    const speedKmh = Math.max(12, Math.round(baseSpeed - 6 + stationFactor * 10));

    const segMins = trip.direction === 'south'
      ? SEGMENT_MINUTES[segIdx] ?? 5
      : SEGMENT_MINUTES[TOTAL_SEGMENTS - 1 - segIdx] ?? 5;
    const remainingMins = Math.max(1, Math.ceil((1 - localFrac) * segMins * (trip.isExpress ? 0.8 : 1)));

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
      etaMins: remainingMins,
      progress: Number(progress.toFixed(3)),
      updatedAt,
    });
  }

  return buses;
}
