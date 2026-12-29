import { CORE_ROUTE_STATION_IDS, SEGMENT_MINUTES, STATION_MAP, STATIONS } from '../data/nextbusSeed';
import type {
  BusOption,
  ComfortPreferences,
  CrowdReport,
  LeftBehindForecast,
  RiskLevel,
  TimetableTrip,
} from '../types/nextbus';

const CORE_COUNT = 8;

function distanceKm(fromStopId: string, toStopId: string): number {
  const a = STATION_MAP[fromStopId];
  const b = STATION_MAP[toStopId];
  if (!a || !b) return 2;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  // ~1.25x factor converts straight-line km into realistic urban road corridor km
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h))) * 1.25;
}

/** Parse "HH:MM" into minutes since midnight */
export function parseTimeToMins(hhmm: string): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return 9 * 60;
  const h = Math.min(23, Math.max(0, Number(m[1])));
  const min = Math.min(59, Math.max(0, Number(m[2])));
  return h * 60 + min;
}

/** Format minutes since midnight to 24h "HH:MM" */
export function formatMinsTo24h(totalMins: number): string {
  const wrapped = ((Math.round(totalMins) % 1440) + 1440) % 1440;
  const h = Math.floor(wrapped / 60).toString().padStart(2, '0');
  const m = (wrapped % 60).toString().padStart(2, '0');
  return `${h}:${m}`;
}

/** Format minutes since midnight to 12h parts: { time: "9:05", period: "AM" } */
export function formatMinsTo12hParts(totalMins: number): { time: string; period: string; full: string } {
  const wrapped = ((Math.round(totalMins) % 1440) + 1440) % 1440;
  const h24 = Math.floor(wrapped / 60);
  const m = (wrapped % 60).toString().padStart(2, '0');
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return { time: `${h12}:${m}`, period, full: `${h12}:${m} ${period}` };
}

/** Exact requested Risk Rule: >= 10 Safe, 0 to < 10 Tight, < 0 Likely late */
export function computeRisk(spareMins: number): { risk: RiskLevel; riskLabel: 'Safe' | 'Tight' | 'Likely late' } {
  if (spareMins >= 10) return { risk: 'safe', riskLabel: 'Safe' };
  if (spareMins >= 0) return { risk: 'tight', riskLabel: 'Tight' };
  return { risk: 'late', riskLabel: 'Likely late' };
}

/** Deterministic sample BRTS fare (₹5 base up to ₹25 AC) */
export function computeFare(fromStopId: string, toStopId: string, isAC: boolean): number {
  const a = STATION_MAP[fromStopId];
  const b = STATION_MAP[toStopId];
  if (!a || !b) return 10;
  if (CORE_ROUTE_STATION_IDS.has(fromStopId) && CORE_ROUTE_STATION_IDS.has(toStopId)) {
    const stops = Math.abs(b.order - a.order);
    const base = stops <= 1 ? 5 : stops <= 3 ? 10 : stops <= 5 ? 15 : 20;
    return isAC ? Math.min(25, base + 5) : base;
  }
  const km = distanceKm(fromStopId, toStopId);
  const base = km <= 2.5 ? 5 : km <= 6 ? 10 : km <= 11 ? 15 : 20;
  return isAC ? Math.min(25, base + 5) : base;
}

/** Compute travel minutes from route start to a given stop in direction south/north */
export function offsetFromDirectionStart(stopId: string, direction: 'south' | 'north', isExpress: boolean): number {
  const stop = STATION_MAP[stopId];
  if (!stop) return 0;

  let mins = 0;
  if (CORE_ROUTE_STATION_IDS.has(stopId)) {
    if (direction === 'south') {
      for (let i = 0; i < stop.order; i += 1) {
        mins += SEGMENT_MINUTES[i] ?? 5;
      }
    } else {
      const lastIdx = CORE_COUNT - 1;
      for (let i = lastIdx; i > stop.order; i -= 1) {
        mins += SEGMENT_MINUTES[i - 1] ?? 5;
      }
    }
  } else {
    // Estimate realistic corridor offset using city distance from nearest terminal (~22 km/h BRTS speed)
    const terminalId = direction === 'south' ? 'rto' : 'maninagar';
    const km = distanceKm(terminalId, stopId);
    mins = Math.max(4, Math.min(48, Math.round((km / 22) * 60)));
  }

  // Express buses shave ~20% time via fewer intermediate stops
  return isExpress ? Math.max(2, Math.round(mins * 0.8)) : mins;
}

/** Left-Behind Forecast strictly derived from rider crowd reports (minimum 3 reports) */
export function computeLeftBehindForecast(
  stationId: string,
  hourOfDay: number,
  crowdReports: CrowdReport[],
): LeftBehindForecast {
  const matching = crowdReports.filter(
    (r) => r.stationId === stationId && r.hourOfDay === hourOfDay,
  );
  if (matching.length < 3) {
    return {
      status: 'insufficient_data',
      totalReports: matching.length,
      leftBehindCount: 0,
      chancePercent: null,
      label: 'Not enough data',
      note: `Only ${matching.length} rider report${matching.length === 1 ? '' : 's'} for this hour (need 3+).`,
    };
  }
  const leftBehindCount = matching.filter((r) => r.outcome === 'left_behind').length;
  const chancePercent = Math.round((leftBehindCount / matching.length) * 100);
  const label =
    chancePercent >= 40
      ? `High (${chancePercent}%)`
      : chancePercent >= 20
        ? `Moderate (${chancePercent}%)`
        : `Low (${chancePercent}%)`;
  return {
    status: 'available',
    totalReports: matching.length,
    leftBehindCount,
    chancePercent,
    label,
    note: `${leftBehindCount} of ${matching.length} riders reported full buses around ${hourOfDay}:00.`,
  };
}

/** Find and deterministically rank bus options for a rider's trip & Arrive-By deadline */
export function planNextBusOptions(params: {
  fromStopId: string;
  toStopId: string;
  arriveByTime: string; // "HH:MM"
  timetable: TimetableTrip[];
  crowdReports: CrowdReport[];
  comfort: ComfortPreferences;
}): BusOption[] {
  const { fromStopId, toStopId, arriveByTime, timetable, crowdReports, comfort } = params;
  const from = STATION_MAP[fromStopId];
  const to = STATION_MAP[toStopId];
  if (!from || !to || from.id === to.id) return [];

  const bothCore = CORE_ROUTE_STATION_IDS.has(fromStopId) && CORE_ROUTE_STATION_IDS.has(toStopId);
  const direction: 'south' | 'north' = bothCore
    ? to.order > from.order ? 'south' : 'north'
    : to.lat <= from.lat ? 'south' : 'north';
  const arriveByMins = parseTimeToMins(arriveByTime);
  const approxKm = distanceKm(fromStopId, toStopId);
  const stopsCount = bothCore
    ? Math.abs(to.order - from.order)
    : Math.max(1, Math.round(approxKm / 1.1));
  const walkToStationMins = from.walkFromEntranceMins;

  const options: BusOption[] = [];

  for (const trip of timetable) {
    if (!trip.active || trip.direction !== direction) continue;

    const startMins = parseTimeToMins(trip.startTime);
    const boardOffset = offsetFromDirectionStart(fromStopId, direction, trip.isExpress);
    const boardMins = startMins + boardOffset + trip.delayMins;
    const rawTravel = bothCore
      ? Math.max(2, offsetFromDirectionStart(toStopId, direction, trip.isExpress) - boardOffset)
      : Math.max(4, Math.round((approxKm / (trip.isExpress ? 26 : 21)) * 60));
    const arriveMins = boardMins + rawTravel;
    const travelMins = rawTravel;

    // Show candidate buses arriving within [arriveBy - 50 min, arriveBy + 20 min]
    const spareMins = arriveByMins - arriveMins;
    if (spareMins > 55 || spareMins < -25) continue;

    const leaveByMins = boardMins - walkToStationMins - 2; // 2 min boarding buffer
    const leave12 = formatMinsTo12hParts(leaveByMins);
    const board12 = formatMinsTo12hParts(boardMins);
    const arrive12 = formatMinsTo12hParts(arriveMins);

    const { risk, riskLabel } = computeRisk(spareMins);
    const fareInr = computeFare(fromStopId, toStopId, trip.isAC);
    const boardHour = Math.floor(((boardMins % 1440) + 1440) % 1440 / 60);
    const forecast = computeLeftBehindForecast(fromStopId, boardHour, crowdReports);

    // Comfort score calculation (higher = better match)
    let comfortScore = 100;
    const comfortNotes: string[] = [];

    // Penalize arriving late strongly in default ranking
    if (risk === 'late') comfortScore -= 60;
    else if (risk === 'tight') comfortScore -= 15;
    else comfortScore += 15;

    if (comfort.lessWalking) {
      comfortScore -= walkToStationMins * 4;
      comfortNotes.push(`${walkToStationMins} min entrance walk`);
    }
    if (comfort.noStairs) {
      if (from.hasStairsOnlyBridge && !from.hasElevator) {
        comfortScore -= 30;
        comfortNotes.push(`Warning: ${from.name} bridge uses stairs`);
      } else {
        comfortScore += 18;
        comfortNotes.push('Step-free ramp access');
      }
      if (!trip.isLowFloor) comfortScore -= 25;
      else comfortNotes.push('Low-floor bus');
    }
    if (comfort.preferAC) {
      if (trip.isAC) {
        comfortScore += 22;
        comfortNotes.push('AC coach');
      } else {
        comfortScore -= 35;
        comfortNotes.push('Non-AC coach');
      }
    }
    if (comfort.preferSeats) {
      if (forecast.status === 'available' && (forecast.chancePercent ?? 0) >= 35) {
        comfortScore -= 25;
        comfortNotes.push(`Crowding risk: ${forecast.chancePercent}%`);
      } else if (trip.isExpress) {
        comfortScore += 8;
        comfortNotes.push('Faster express ride');
      } else {
        comfortScore += 12;
        comfortNotes.push('Regular service');
      }
    }

    // Prefer leaving reasonably close to deadline rather than 50m too early
    comfortScore -= Math.max(0, spareMins - 15) * 0.4;

    options.push({
      tripId: trip.id,
      routeCode: trip.routeCode,
      label: trip.label,
      direction,
      fromStopId,
      toStopId,
      walkToStationMins,
      leaveByTime: formatMinsTo24h(leaveByMins),
      leaveByDisplay: leave12.time,
      leaveByPeriod: leave12.period,
      boardTimeDisplay: board12.full,
      arriveTimeDisplay: arrive12.full,
      boardMins,
      arriveMins,
      travelMins,
      totalTripMins: travelMins + walkToStationMins + 2,
      delayMins: trip.delayMins,
      fareInr,
      stopsCount,
      isAC: trip.isAC,
      isLowFloor: trip.isLowFloor,
      isExpress: trip.isExpress,
      spareMins,
      risk,
      riskLabel,
      forecast,
      comfortScore,
      comfortNotes,
    });
  }

  // Sort by comfortScore desc, tie-break by safe/closest arrival
  options.sort((a, b) => b.comfortScore - a.comfortScore || b.spareMins - a.spareMins);
  return options.slice(0, 5);
}

/** Upcoming departures from a single station (for Stations page) */
export function getNextStationDepartures(
  stationId: string,
  timetable: TimetableTrip[],
  referenceTimeHHMM: string,
  limit = 6,
): Array<{
  tripId: string;
  routeCode: string;
  label: string;
  directionLabel: string;
  direction: 'south' | 'north';
  departsDisplay: string;
  inMins: number;
  delayMins: number;
  isAC: boolean;
  isLowFloor: boolean;
}> {
  const refMins = parseTimeToMins(referenceTimeHHMM);
  const items: Array<{
    tripId: string;
    routeCode: string;
    label: string;
    directionLabel: string;
    direction: 'south' | 'north';
    departsDisplay: string;
    inMins: number;
    delayMins: number;
    isAC: boolean;
    isLowFloor: boolean;
  }> = [];

  for (const trip of timetable) {
    if (!trip.active) continue;
    const stop = STATION_MAP[stationId];
    if (!stop) continue;
    // Skip departures originating past core Route 1 terminals only for core stations
    if (CORE_ROUTE_STATION_IDS.has(stationId)) {
      if (trip.direction === 'south' && stop.order === CORE_COUNT - 1) continue;
      if (trip.direction === 'north' && stop.order === 0) continue;
    }

    const depMins = parseTimeToMins(trip.startTime) + offsetFromDirectionStart(stationId, trip.direction, trip.isExpress) + trip.delayMins;
    const diff = depMins - refMins;
    if (diff < 0 || diff > 120) continue;

    items.push({
      tripId: trip.id,
      routeCode: trip.routeCode,
      label: trip.label,
      direction: trip.direction,
      directionLabel: trip.direction === 'south' ? 'Towards Maninagar' : 'Towards RTO Circle',
      departsDisplay: formatMinsTo12hParts(depMins).full,
      inMins: diff,
      delayMins: trip.delayMins,
      isAC: trip.isAC,
      isLowFloor: trip.isLowFloor,
    });
  }

  return items.sort((a, b) => a.inMins - b.inMins).slice(0, limit);
}
