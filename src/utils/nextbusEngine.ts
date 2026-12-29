import { CORE_ROUTE_STATION_IDS, SEGMENT_MINUTES, STATION_MAP, STATIONS } from '../data/nextbusSeed';
import { ROUTES, STOP_MAP, STOPS as TRANSIT_STOPS, WALK_TRANSFERS } from '../data/transitData';
import type {
  BusOption,
  BusRouteLeg,
  ComfortPreferences,
  CrowdReport,
  LeftBehindForecast,
  RiskLevel,
  ServiceNetworkBadge,
  TimetableTrip,
} from '../types/nextbus';

const CORE_COUNT = 8;

const SEED_TO_TRANSIT_ALIAS: Record<string, string> = {
  kalupur_rly: 'kalupur',
  naroda_gam: 'naroda',
  ctm_cross: 'ctm',
  motera_cross_road: 'motera',
  sabarmati_railway: 'sabarmati',
  bopal_approach: 'bopal',
  science_city_approach: 'science_city',
  sola_bridge: 'sola_bhagwat',
  jhansi_rani: 'shivranjani',
  sarangpur: 'kalupur',
  raipur_darwaja: 'geeta_mandir',
  danapith: 'law_garden',
  m_j_library: 'law_garden',
  vs_hospital: 'paldi',
  ellis_bridge: 'paldi',
  university: 'navrangpura',
  ld_engineering: 'navrangpura',
  panjrapole: 'nehrunagar',
  himmatlal_park: 'shivranjani',
  andhjan_mandal: 'shivranjani',
  usmanpura: 'income_tax',
  gandhi_ashram: 'rto',
  subhash_bridge: 'rto',
};

function coordsDistanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * sinLng * sinLng;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h))) * 1.25;
}

function distanceKm(fromStopId: string, toStopId: string): number {
  const a = STATION_MAP[fromStopId];
  const b = STATION_MAP[toStopId];
  if (!a || !b) return 2;
  return coordsDistanceKm(a.lat, a.lng, b.lat, b.lng);
}

/** Resolve any 104-station ID to the nearest BRTS/AMTS multimodal stop in transitData. */
function resolveTransitStop(seedStopId: string): { stopId: string; extraWalkMins: number; snappedFromName?: string } | null {
  if (STOP_MAP[seedStopId]) {
    return { stopId: seedStopId, extraWalkMins: 0 };
  }
  const alias = SEED_TO_TRANSIT_ALIAS[seedStopId];
  if (alias && STOP_MAP[alias]) {
    return { stopId: alias, extraWalkMins: 2 };
  }
  const station = STATION_MAP[seedStopId];
  if (!station) return null;

  let bestStopId: string | null = null;
  let bestKm = Infinity;
  for (const s of TRANSIT_STOPS) {
    const km = coordsDistanceKm(station.lat, station.lng, s.lat, s.lng);
    if (km < bestKm) {
      bestKm = km;
      bestStopId = s.id;
    }
  }
  if (bestStopId && bestKm <= 2.4) {
    return {
      stopId: bestStopId,
      extraWalkMins: Math.max(2, Math.min(8, Math.round(bestKm * 4))),
      snappedFromName: station.name,
    };
  }
  return null;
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

/** Left-Behind Forecast from rider crowd reports (3+ reports) or honest time-of-day estimate */
export function computeLeftBehindForecast(
  stationId: string,
  hourOfDay: number,
  crowdReports: CrowdReport[],
): LeftBehindForecast {
  const matching = crowdReports.filter(
    (r) => r.stationId === stationId && r.hourOfDay === hourOfDay,
  );
  if (matching.length < 3) {
    const h = ((hourOfDay % 24) + 24) % 24;
    if (matching.length > 0) {
      const hasLeftBehind = matching.some((r) => r.outcome === 'left_behind');
      const hasStanding = matching.some((r) => r.outcome === 'standing');
      const countText = `${matching.length} early rider report${matching.length === 1 ? '' : 's'}`;
      if (hasLeftBehind) {
        return {
          status: 'estimated',
          level: 'moderate',
          totalReports: matching.length,
          leftBehindCount: matching.filter((r) => r.outcome === 'left_behind').length,
          chancePercent: null,
          label: 'Moderate (est.)',
          labelKey: 'crowdModerateEst',
          note: `Based on ${countText} around ${h}:00.`,
        };
      }
      if (hasStanding) {
        return {
          status: 'estimated',
          level: 'low',
          totalReports: matching.length,
          leftBehindCount: 0,
          chancePercent: null,
          label: 'Light crowd (est.)',
          labelKey: 'crowdLight',
          note: `Based on ${countText} around ${h}:00.`,
        };
      }
      return {
        status: 'estimated',
        level: 'low',
        totalReports: matching.length,
        leftBehindCount: 0,
        chancePercent: null,
        label: 'Seats likely (est.)',
        labelKey: 'crowdSeatsLikely',
        note: `Early reports show easy boarding around ${h}:00 (${countText}).`,
      };
    }

    // 0 reports: honest typical-hour crowd estimate
    if (h === 9 || h === 18 || h === 19) {
      return {
        status: 'estimated',
        level: 'moderate',
        totalReports: 0,
        leftBehindCount: 0,
        chancePercent: null,
        label: 'Moderate (est.)',
        labelKey: 'crowdModerateEst',
        note: `Typical peak-hour flow around ${h}:00 — no rider reports yet.`,
      };
    }
    if (h === 8 || h === 10 || h === 17 || h === 20) {
      return {
        status: 'estimated',
        level: 'low',
        totalReports: 0,
        leftBehindCount: 0,
        chancePercent: null,
        label: 'Light crowd (est.)',
        labelKey: 'crowdLight',
        note: `Usually light crowd around ${h}:00 — no rider reports yet.`,
      };
    }
    return {
      status: 'estimated',
      level: 'low',
      totalReports: 0,
      leftBehindCount: 0,
      chancePercent: null,
      label: 'Very low · Easy boarding',
      labelKey: 'crowdVeryLow',
      note: `Typically quiet around ${h}:00 — plenty of room expected.`,
    };
  }

  const leftBehindCount = matching.filter((r) => r.outcome === 'left_behind').length;
  const chancePercent = Math.round((leftBehindCount / matching.length) * 100);
  const level: 'low' | 'moderate' | 'high' =
    chancePercent >= 40 ? 'high' : chancePercent >= 20 ? 'moderate' : 'low';
  const label =
    chancePercent >= 40
      ? `High (${chancePercent}%)`
      : chancePercent >= 20
        ? `Moderate (${chancePercent}%)`
        : `Low (${chancePercent}%)`;
  return {
    status: 'available',
    level,
    totalReports: matching.length,
    leftBehindCount,
    chancePercent,
    label,
    note: `${leftBehindCount} of ${matching.length} riders reported full buses around ${hourOfDay}:00.`,
  };
}

/** Instant deterministic risk explanation in EN / HI / GU (no network latency) */
export function buildRiskExplanation(
  opt: BusOption,
  alternative: BusOption | null,
  arriveByTime: string,
  lang: 'en' | 'hi' | 'gu' = 'en',
  forecastDisplayLabel?: string,
): string {
  const forecastLabel = forecastDisplayLabel || opt.forecast.label;
  const net = opt.network || 'BRTS';
  const optBadge = net === 'BRTS + AMTS' ? opt.routeCode : `${net} ${opt.routeCode}`;
  const altNet = alternative?.network || 'BRTS';
  const altBadge =
    alternative ? (altNet === 'BRTS + AMTS' ? alternative.routeCode : `${altNet} ${alternative.routeCode}`) : '';

  const hasBetterAlt =
    alternative &&
    alternative.tripId !== opt.tripId &&
    (opt.risk !== 'safe' || alternative.spareMins > opt.spareMins);

  if (lang === 'hi') {
    const delayPart = opt.delayMins > 0 ? ` (${opt.delayMins} मिनट अनुमानित देरी और ${opt.walkToStationMins} मिनट पैदल सहित)` : ` (${opt.walkToStationMins} मिनट पैदल सहित)`;
    const riskText =
      opt.risk === 'safe'
        ? `${optBadge} (${opt.label}) सुरक्षित है क्योंकि यह ${arriveByTime} से ${opt.spareMins} मिनट पहले पहुँचती है${delayPart}।`
        : opt.risk === 'tight'
          ? `${optBadge} (${opt.label}) में समय कम है — ${arriveByTime} से सिर्फ ${opt.spareMins} मिनट अतिरिक्त हैं${delayPart}।`
          : `${optBadge} (${opt.label}) से ${Math.abs(opt.spareMins)} मिनट की देरी की संभावना है${delayPart}।`;
    const crowdText = ` भीड़ अनुमान: ${forecastLabel}।`;
    const altText = hasBetterAlt
      ? ` अधिक बफर के लिए ${altBadge} (${alternative.label}) लें — ${alternative.leaveByDisplay} ${alternative.leaveByPeriod} पर निकलें (${alternative.spareMins >= 0 ? `${alternative.spareMins} मिनट अतिरिक्त` : `${Math.abs(alternative.spareMins)} मिनट देरी`})।`
      : '';
    return `${riskText}${crowdText}${altText}`;
  }

  if (lang === 'gu') {
    const delayPart = opt.delayMins > 0 ? ` (${opt.delayMins} મિનિટ અંદાજિત મોડું અને ${opt.walkToStationMins} મિનિટ ચાલવા સહિત)` : ` (${opt.walkToStationMins} મિનિટ ચાલવા સહિત)`;
    const riskText =
      opt.risk === 'safe'
        ? `${optBadge} (${opt.label}) સલામત છે કારણ કે તે ${arriveByTime} પહેલાં ${opt.spareMins} મિનિટ વહેલી પહોંચે છે${delayPart}.`
        : opt.risk === 'tight'
          ? `${optBadge} (${opt.label}) માં ઓછો સમય છે — ${arriveByTime} પહેલાં ફક્ત ${opt.spareMins} મિનિટ વધારાની છે${delayPart}.`
          : `${optBadge} (${opt.label}) થી ${Math.abs(opt.spareMins)} મિનિટ મોડું થવાની શક્યતા છે${delayPart}.`;
    const crowdText = ` ભીડ અંદાજ: ${forecastLabel}.`;
    const altText = hasBetterAlt
      ? ` વધુ સમય માટે ${altBadge} (${alternative.label}) લો — ${alternative.leaveByDisplay} ${alternative.leaveByPeriod} વાગ્યે નીકળો (${alternative.spareMins >= 0 ? `${alternative.spareMins} મિનિટ વધારાની` : `${Math.abs(alternative.spareMins)} મિનિટ મોડું`}).`
      : '';
    return `${riskText}${crowdText}${altText}`;
  }

  const delayClause =
    opt.delayMins > 0
      ? ` alongside a ${opt.delayMins}-minute delay and a ${opt.walkToStationMins}-minute walk`
      : ` with a ${opt.walkToStationMins}-minute walk`;
  const riskSentence =
    opt.risk === 'safe'
      ? `${optBadge} (${opt.label}) is Safe because it gives you ${opt.spareMins} spare minutes before ${arriveByTime}${delayClause}.`
      : opt.risk === 'tight'
        ? `${optBadge} (${opt.label}) is Tight with only ${opt.spareMins} spare minutes before ${arriveByTime}${delayClause}.`
        : `${optBadge} (${opt.label}) is Likely late by ${Math.abs(opt.spareMins)} minutes past ${arriveByTime}${delayClause}.`;
  const crowdSentence =
    opt.forecast.status === 'available'
      ? ` Left-behind risk is ${forecastLabel} (${opt.forecast.leftBehindCount} of ${opt.forecast.totalReports} reports).`
      : ` Expected crowd: ${forecastLabel}.`;
  const altSentence = hasBetterAlt
    ? ` For a larger buffer, take the ${alternative.riskLabel} alternative, ${altBadge} (${alternative.label}), leaving at ${alternative.leaveByDisplay} ${alternative.leaveByPeriod} and arriving at ${alternative.arriveTimeDisplay} with ${alternative.spareMins >= 0 ? `${alternative.spareMins} spare minutes` : `${Math.abs(alternative.spareMins)} minutes late`}.`
    : '';
  return `${riskSentence}${crowdSentence}${altSentence}`;
}

function scoreComfort(params: {
  risk: RiskLevel;
  spareMins: number;
  walkToStationMins: number;
  hasStairsOnlyBridge: boolean;
  hasElevator: boolean;
  stationName: string;
  isAC: boolean;
  isLowFloor: boolean;
  isExpress: boolean;
  forecast: LeftBehindForecast;
  comfort: ComfortPreferences;
  network: ServiceNetworkBadge;
  transferCount?: number;
}): { comfortScore: number; comfortNotes: string[] } {
  const {
    risk,
    spareMins,
    walkToStationMins,
    hasStairsOnlyBridge,
    hasElevator,
    stationName,
    isAC,
    isLowFloor,
    isExpress,
    forecast,
    comfort,
    network,
    transferCount = 0,
  } = params;

  let comfortScore = 100;
  const comfortNotes: string[] = [];

  if (risk === 'late') comfortScore -= 60;
  else if (risk === 'tight') comfortScore -= 15;
  else comfortScore += 15;

  if (network === 'BRTS + AMTS') {
    comfortScore -= transferCount * 5;
  }

  if (comfort.lessWalking) {
    comfortScore -= walkToStationMins * 4;
    comfortNotes.push(`${walkToStationMins} min entrance walk`);
  }
  if (comfort.noStairs) {
    if (hasStairsOnlyBridge && !hasElevator) {
      comfortScore -= 30;
      comfortNotes.push(`Warning: ${stationName} bridge uses stairs`);
    } else {
      comfortScore += 18;
      comfortNotes.push('Step-free ramp access');
    }
    if (!isLowFloor) comfortScore -= 25;
    else comfortNotes.push('Low-floor bus');
  }
  if (comfort.preferAC) {
    if (isAC) {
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
    } else if (isExpress) {
      comfortScore += 8;
      comfortNotes.push('Faster express ride');
    } else {
      comfortScore += 12;
      comfortNotes.push(network === 'AMTS' ? 'AMTS city service' : 'Regular service');
    }
  }

  comfortScore -= Math.max(0, spareMins - 15) * 0.4;
  return { comfortScore, comfortNotes };
}

function getRouteSegmentInfo(
  route: (typeof ROUTES)[number],
  fromStopId: string,
  toStopId: string,
): { travelMins: number; stopsCount: number; fareInr: number } | null {
  const idxA = route.stops.findIndex((s) => s.stopId === fromStopId);
  const idxB = route.stops.findIndex((s) => s.stopId === toStopId);
  if (idxA === -1 || idxB === -1 || idxA === idxB) return null;

  const minA = route.stops[idxA].minutesFromStart;
  const minB = route.stops[idxB].minutesFromStart;
  const travelMins = Math.max(3, Math.abs(minB - minA));
  const stopsCount = Math.abs(idxB - idxA);
  const ratio = Math.min(1, stopsCount / Math.max(1, route.stops.length - 1));
  const rawFare = route.baseFare + ratio * (route.maxFare - route.baseFare);
  const fareInr = Math.max(5, Math.round(rawFare / 5) * 5);
  return { travelMins, stopsCount, fareInr };
}

function getRouteDeparturesNear(
  route: (typeof ROUTES)[number],
  targetBoardMin: number,
  targetBoardMax: number,
): number[] {
  const first = parseTimeToMins(route.firstBus);
  const last = parseTimeToMins(route.lastBus);
  const deps: number[] = [];
  let t = first;
  while (t <= last && deps.length < 180) {
    const h = Math.floor(t / 60);
    const isPeak = (h >= 7 && h <= 11) || (h >= 17 && h <= 20);
    const step = isPeak ? route.frequencyMinsPeak : route.frequencyMinsOffPeak;
    if (t >= targetBoardMin && t <= targetBoardMax) {
      deps.push(t);
    }
    t += Math.max(4, step);
  }
  return deps;
}

function getWalkTransferBetween(aStopId: string, bStopId: string): number | null {
  if (aStopId === bStopId) return 0;
  for (const wt of WALK_TRANSFERS) {
    if (
      (wt.fromStopId === aStopId && wt.toStopId === bStopId) ||
      (wt.fromStopId === bStopId && wt.toStopId === aStopId)
    ) {
      return wt.walkMins;
    }
  }
  return null;
}

/** Find and deterministically rank BRTS, AMTS, and Combined BRTS+AMTS bus options */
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

  const brtsOptions: BusOption[] = [];
  const amtsOptions: BusOption[] = [];
  const combinedOptions: BusOption[] = [];

  // 1) Sample BRTS Trunk Timetable options (honoring live Admin delays & active toggles)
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

    const spareMins = arriveByMins - arriveMins;
    if (spareMins > 55 || spareMins < -25) continue;

    const leaveByMins = boardMins - walkToStationMins - 2;
    const leave12 = formatMinsTo12hParts(leaveByMins);
    const board12 = formatMinsTo12hParts(boardMins);
    const arrive12 = formatMinsTo12hParts(arriveMins);

    const { risk, riskLabel } = computeRisk(spareMins);
    const fareInr = computeFare(fromStopId, toStopId, trip.isAC);
    const boardHour = Math.floor((((boardMins % 1440) + 1440) % 1440) / 60);
    const forecast = computeLeftBehindForecast(fromStopId, boardHour, crowdReports);

    const { comfortScore, comfortNotes } = scoreComfort({
      risk,
      spareMins,
      walkToStationMins,
      hasStairsOnlyBridge: from.hasStairsOnlyBridge,
      hasElevator: from.hasElevator,
      stationName: from.name,
      isAC: trip.isAC,
      isLowFloor: trip.isLowFloor,
      isExpress: trip.isExpress,
      forecast,
      comfort,
      network: 'BRTS',
    });

    brtsOptions.push({
      tripId: trip.id,
      network: 'BRTS',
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

  // 2) Direct AMTS + named BRTS network routes from transitData.ts
  const tFrom = resolveTransitStop(fromStopId);
  const tTo = resolveTransitStop(toStopId);

  if (tFrom && tTo && tFrom.stopId !== tTo.stopId) {
    const accessWalkMins = walkToStationMins + tFrom.extraWalkMins;

    for (const route of ROUTES) {
      const seg = getRouteSegmentInfo(route, tFrom.stopId, tTo.stopId);
      if (!seg) continue;

      const desiredMinBoard = arriveByMins - 55 - seg.travelMins;
      const desiredMaxBoard = arriveByMins + 25 - seg.travelMins;
      const deps = getRouteDeparturesNear(route, desiredMinBoard, desiredMaxBoard);
      if (deps.length === 0) continue;

      // Pick the single departure with best buffer closest to target (prefer ~10-18m spare)
      let bestBoard = deps[0];
      let bestDelta = Infinity;
      for (const d of deps) {
        const spare = arriveByMins - (d + seg.travelMins);
        const penalty = spare < 0 ? Math.abs(spare) * 4 + 40 : Math.abs(spare - 14);
        if (penalty < bestDelta) {
          bestDelta = penalty;
          bestBoard = d;
        }
      }

      const boardMins = bestBoard;
      const arriveMins = boardMins + seg.travelMins + tTo.extraWalkMins;
      const spareMins = arriveByMins - arriveMins;
      const leaveByMins = boardMins - accessWalkMins - 2;
      const leave12 = formatMinsTo12hParts(leaveByMins);
      const board12 = formatMinsTo12hParts(boardMins);
      const arrive12 = formatMinsTo12hParts(arriveMins);
      const { risk, riskLabel } = computeRisk(spareMins);
      const boardHour = Math.floor((((boardMins % 1440) + 1440) % 1440) / 60);
      const forecast = computeLeftBehindForecast(fromStopId, boardHour, crowdReports);

      const { comfortScore, comfortNotes } = scoreComfort({
        risk,
        spareMins,
        walkToStationMins: accessWalkMins,
        hasStairsOnlyBridge: from.hasStairsOnlyBridge,
        hasElevator: from.hasElevator,
        stationName: from.name,
        isAC: route.isAC,
        isLowFloor: route.isLowFloor,
        isExpress: route.network === 'BRTS',
        forecast,
        comfort,
        network: route.network,
      });

      const entry: BusOption = {
        tripId: `net_${route.id}_${boardMins}`,
        network: route.network,
        routeCode: route.code,
        label: route.name,
        direction,
        fromStopId,
        toStopId,
        walkToStationMins: accessWalkMins,
        leaveByTime: formatMinsTo24h(leaveByMins),
        leaveByDisplay: leave12.time,
        leaveByPeriod: leave12.period,
        boardTimeDisplay: board12.full,
        arriveTimeDisplay: arrive12.full,
        boardMins,
        arriveMins,
        travelMins: seg.travelMins,
        totalTripMins: seg.travelMins + accessWalkMins + tTo.extraWalkMins + 2,
        delayMins: route.network === 'AMTS' ? 3 : 0,
        fareInr: seg.fareInr,
        stopsCount: seg.stopsCount,
        isAC: route.isAC,
        isLowFloor: route.isLowFloor,
        isExpress: route.network === 'BRTS',
        spareMins,
        risk,
        riskLabel,
        forecast,
        comfortScore,
        comfortNotes,
      };

      if (route.network === 'AMTS') amtsOptions.push(entry);
      else if (route.code !== '1') brtsOptions.push(entry);
    }

    // 3) Combined BRTS + AMTS Multimodal Routes (best 2-leg combination mixing BRTS & AMTS)
    for (const r1 of ROUTES) {
      const idx1Start = r1.stops.findIndex((s) => s.stopId === tFrom.stopId);
      if (idx1Start === -1) continue;

      for (const r2 of ROUTES) {
        if (r1.network === r2.network) continue; // enforce mixed BRTS + AMTS combination
        const idx2End = r2.stops.findIndex((s) => s.stopId === tTo.stopId);
        if (idx2End === -1) continue;

        for (const s1 of r1.stops) {
          if (s1.stopId === tFrom.stopId || s1.stopId === tTo.stopId) continue;
          for (const s2 of r2.stops) {
            if (s2.stopId === tFrom.stopId || s2.stopId === tTo.stopId) continue;
            const walkTransfer = getWalkTransferBetween(s1.stopId, s2.stopId);
            if (walkTransfer === null) continue;

            const seg1 = getRouteSegmentInfo(r1, tFrom.stopId, s1.stopId);
            const seg2 = getRouteSegmentInfo(r2, s2.stopId, tTo.stopId);
            if (!seg1 || !seg2) continue;

            const transferWait = 4;
            const totalBusSpan = seg1.travelMins + walkTransfer + transferWait + seg2.travelMins;
            if (totalBusSpan > 85) continue;

            const deps1 = getRouteDeparturesNear(
              r1,
              arriveByMins - 55 - totalBusSpan,
              arriveByMins + 20 - totalBusSpan,
            );
            if (deps1.length === 0) continue;

            // Evaluate closest departure of r1 and matching r2 departure after transfer
            let chosenCombo: { board1: number; arrive1: number; board2: number; arrive2: number; spare: number } | null = null;
            let bestComboScore = Infinity;

            for (const d1 of deps1) {
              const a1 = d1 + seg1.travelMins;
              const minB2 = a1 + walkTransfer + 3;
              const deps2 = getRouteDeparturesNear(r2, minB2, minB2 + 22);
              if (deps2.length === 0) continue;
              const b2 = deps2[0];
              const a2 = b2 + seg2.travelMins + tTo.extraWalkMins;
              const spare = arriveByMins - a2;
              if (spare < -20 || spare > 55) continue;
              const penalty = (spare < 0 ? Math.abs(spare) * 4 + 40 : Math.abs(spare - 12)) + (b2 - a1);
              if (penalty < bestComboScore) {
                bestComboScore = penalty;
                chosenCombo = { board1: d1, arrive1: a1, board2: b2, arrive2: a2, spare };
              }
            }

            if (!chosenCombo) continue;

            const fromName1 = STOP_MAP[tFrom.stopId]?.name || from.name;
            const hubName1 = STOP_MAP[s1.stopId]?.name || s1.stopId;
            const hubName2 = STOP_MAP[s2.stopId]?.name || s2.stopId;
            const toName2 = STOP_MAP[tTo.stopId]?.name || to.name;

            const leg1: BusRouteLeg = {
              network: r1.network,
              routeCode: r1.code,
              routeName: r1.name,
              fromStopName: fromName1,
              toStopName: hubName1,
              boardTimeDisplay: formatMinsTo12hParts(chosenCombo.board1).full,
              arriveTimeDisplay: formatMinsTo12hParts(chosenCombo.arrive1).full,
              travelMins: seg1.travelMins,
              fareInr: seg1.fareInr,
              isAC: r1.isAC,
              transferWalkMins: walkTransfer,
              transferWaitMins: Math.max(3, chosenCombo.board2 - chosenCombo.arrive1 - walkTransfer),
            };
            const leg2: BusRouteLeg = {
              network: r2.network,
              routeCode: r2.code,
              routeName: r2.name,
              fromStopName: hubName2,
              toStopName: toName2,
              boardTimeDisplay: formatMinsTo12hParts(chosenCombo.board2).full,
              arriveTimeDisplay: formatMinsTo12hParts(chosenCombo.arrive2).full,
              travelMins: seg2.travelMins,
              fareInr: seg2.fareInr,
              isAC: r2.isAC,
            };

            const leaveByMins = chosenCombo.board1 - accessWalkMins - 2;
            const leave12 = formatMinsTo12hParts(leaveByMins);
            const { risk, riskLabel } = computeRisk(chosenCombo.spare);
            const boardHour = Math.floor((((chosenCombo.board1 % 1440) + 1440) % 1440) / 60);
            const forecast = computeLeftBehindForecast(fromStopId, boardHour, crowdReports);
            const combinedAC = r1.isAC && r2.isAC;
            const combinedLowFloor = r1.isLowFloor && r2.isLowFloor;

            const { comfortScore, comfortNotes } = scoreComfort({
              risk,
              spareMins: chosenCombo.spare,
              walkToStationMins: accessWalkMins + walkTransfer,
              hasStairsOnlyBridge: from.hasStairsOnlyBridge,
              hasElevator: from.hasElevator,
              stationName: from.name,
              isAC: combinedAC,
              isLowFloor: combinedLowFloor,
              isExpress: false,
              forecast,
              comfort,
              network: 'BRTS + AMTS',
              transferCount: 1,
            });

            const transferLabel =
              s1.stopId === s2.stopId
                ? `${hubName1} (${leg1.transferWaitMins}m wait)`
                : `${hubName1} → ${hubName2} (${walkTransfer}m walk)`;

            combinedOptions.push({
              tripId: `combo_${r1.id}_${r2.id}_${s1.stopId}_${chosenCombo.board1}`,
              network: 'BRTS + AMTS',
              routeCode: `${r1.network} ${r1.code} + ${r2.network} ${r2.code}`,
              label: `Transfer at ${hubName1}`,
              direction,
              fromStopId,
              toStopId,
              walkToStationMins: accessWalkMins + walkTransfer,
              leaveByTime: formatMinsTo24h(leaveByMins),
              leaveByDisplay: leave12.time,
              leaveByPeriod: leave12.period,
              boardTimeDisplay: leg1.boardTimeDisplay,
              arriveTimeDisplay: leg2.arriveTimeDisplay,
              boardMins: chosenCombo.board1,
              arriveMins: chosenCombo.arrive2,
              travelMins: chosenCombo.arrive2 - chosenCombo.board1,
              totalTripMins: chosenCombo.arrive2 - leaveByMins,
              delayMins: 3,
              fareInr: seg1.fareInr + seg2.fareInr,
              stopsCount: seg1.stopsCount + seg2.stopsCount,
              isAC: combinedAC,
              isLowFloor: combinedLowFloor,
              isExpress: false,
              spareMins: chosenCombo.spare,
              risk,
              riskLabel,
              forecast,
              comfortScore,
              comfortNotes: [...comfortNotes, `Switch at ${transferLabel}`],
              legs: [leg1, leg2],
              transferSummary: transferLabel,
            });
          }
        }
      }
    }
  }

  // Sort each bucket by comfortScore desc, tie-break by safe/closest arrival
  const sortFn = (a: BusOption, b: BusOption) =>
    b.comfortScore - a.comfortScore || b.spareMins - a.spareMins;
  brtsOptions.sort(sortFn);
  amtsOptions.sort(sortFn);
  combinedOptions.sort(sortFn);

  // Deduplicate combined options by route pair
  const uniqueCombined: BusOption[] = [];
  const seenComboCodes = new Set<string>();
  for (const c of combinedOptions) {
    if (seenComboCodes.has(c.routeCode)) continue;
    seenComboCodes.add(c.routeCode);
    uniqueCombined.push(c);
    if (uniqueCombined.length >= 2) break;
  }

  // Merge all candidates and ensure riders see BRTS, AMTS, and Best Combined BRTS+AMTS
  const merged = [...brtsOptions, ...amtsOptions, ...uniqueCombined].sort(sortFn);
  const picked: BusOption[] = [];
  const pickedIds = new Set<string>();

  const addPick = (opt: BusOption | undefined) => {
    if (!opt || pickedIds.has(opt.tripId)) return;
    pickedIds.add(opt.tripId);
    picked.push(opt);
  };

  // Guarantee top direct AMTS and top Combined BRTS+AMTS appear when available
  for (const opt of merged.slice(0, 4)) addPick(opt);
  addPick(amtsOptions[0]);
  addPick(uniqueCombined[0]);
  for (const opt of merged) {
    if (picked.length >= 7) break;
    addPick(opt);
  }

  return picked.sort(sortFn);
}

/** Upcoming BRTS + AMTS departures from a single station (for Stations page) */
export function getNextStationDepartures(
  stationId: string,
  timetable: TimetableTrip[],
  referenceTimeHHMM: string,
  limit = 8,
): Array<{
  tripId: string;
  network: 'BRTS' | 'AMTS';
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
    network: 'BRTS' | 'AMTS';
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
    if (CORE_ROUTE_STATION_IDS.has(stationId)) {
      if (trip.direction === 'south' && stop.order === CORE_COUNT - 1) continue;
      if (trip.direction === 'north' && stop.order === 0) continue;
    }

    const depMins = parseTimeToMins(trip.startTime) + offsetFromDirectionStart(stationId, trip.direction, trip.isExpress) + trip.delayMins;
    const diff = depMins - refMins;
    if (diff < 0 || diff > 120) continue;

    items.push({
      tripId: trip.id,
      network: 'BRTS',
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

  // Also include AMTS & cross-city BRTS departures serving this stop
  const resolved = resolveTransitStop(stationId);
  if (resolved) {
    for (const route of ROUTES) {
      if (route.id === 'brts_1') continue; // covered by live timetable above
      const stopIdx = route.stops.findIndex((s) => s.stopId === resolved.stopId);
      if (stopIdx === -1) continue;
      const offset = route.stops[stopIdx].minutesFromStart;
      const nextStopDeps = getRouteDeparturesNear(route, refMins - offset, refMins + 90 - offset);
      for (const baseStart of nextStopDeps.slice(0, 2)) {
        const depMins = baseStart + offset;
        const diff = depMins - refMins;
        if (diff < 0 || diff > 90) continue;
        const destStop =
          stopIdx < route.stops.length - 1
            ? STOP_MAP[route.stops[route.stops.length - 1].stopId]?.name
            : STOP_MAP[route.stops[0].stopId]?.name;
        items.push({
          tripId: `st_${route.id}_${depMins}`,
          network: route.network,
          routeCode: route.code,
          label: route.name,
          direction: 'south',
          directionLabel: destStop ? `Towards ${destStop}` : route.name,
          departsDisplay: formatMinsTo12hParts(depMins).full,
          inMins: diff,
          delayMins: route.network === 'AMTS' ? 2 : 0,
          isAC: route.isAC,
          isLowFloor: route.isLowFloor,
        });
      }
    }
  }

  return items.sort((a, b) => a.inMins - b.inMins).slice(0, limit);
}
