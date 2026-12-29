import { METRO_ROUTES, METRO_STOP_META, MULTIMODAL_WALK_TRANSFERS, type MultimodalRoute } from '../data/metroData';
import { CORE_ROUTE_STATION_IDS, SEGMENT_MINUTES, STATION_MAP } from '../data/nextbusSeed';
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
  TransferPoint,
  TransportMode,
} from '../types/nextbus';

const CORE_COUNT = 8;

const ALL_MULTIMODAL_ROUTES: MultimodalRoute[] = [...ROUTES, ...METRO_ROUTES];
const ALL_WALK_TRANSFERS = [...WALK_TRANSFERS, ...MULTIMODAL_WALK_TRANSFERS];
const MULTI_HUB_IDS = new Set(['kalupur', 'old_high_court', 'ranip', 'shivranjani', 'vasna', 'navrangpura']);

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
  const a = STATION_MAP[fromStopId] || METRO_STOP_META[fromStopId];
  const b = STATION_MAP[toStopId] || METRO_STOP_META[toStopId];
  if (!a || !b) return 2;
  return coordsDistanceKm(a.lat, a.lng, b.lat, b.lng);
}

function getStopLabel(stopId: string): string {
  return STOP_MAP[stopId]?.name || METRO_STOP_META[stopId]?.name || STATION_MAP[stopId]?.name || stopId;
}

function formatModeName(mode: TransportMode): string {
  if (mode === 'METRO') return 'Metro';
  if (mode === 'WALK') return 'Walk';
  return mode;
}

/** Resolve any 107+ station ID to the nearest BRTS/AMTS/Metro multimodal node. */
function resolveTransitStop(seedStopId: string): { stopId: string; extraWalkMins: number; snappedFromName?: string } | null {
  if (STOP_MAP[seedStopId] || METRO_STOP_META[seedStopId]) {
    return { stopId: seedStopId, extraWalkMins: 0 };
  }
  const alias = SEED_TO_TRANSIT_ALIAS[seedStopId];
  if (alias && (STOP_MAP[alias] || METRO_STOP_META[alias])) {
    return { stopId: alias, extraWalkMins: 2 };
  }
  const station = STATION_MAP[seedStopId];
  if (!station) return null;

  const candidates: Array<{ id: string; lat: number; lng: number }> = [
    ...TRANSIT_STOPS,
    ...Object.values(METRO_STOP_META),
  ];

  let bestStopId: string | null = null;
  let bestKm = Infinity;
  for (const s of candidates) {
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
    const terminalId = direction === 'south' ? 'rto' : 'maninagar';
    const km = distanceKm(terminalId, stopId);
    mins = Math.max(4, Math.min(48, Math.round((km / 22) * 60)));
  }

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

/** Instant deterministic risk explanation in EN / HI / GU (supports BRTS, AMTS, Metro & Multi-Modal) */
export function buildRiskExplanation(
  opt: BusOption,
  alternative: BusOption | null,
  arriveByTime: string,
  lang: 'en' | 'hi' | 'gu' = 'en',
  forecastDisplayLabel?: string,
): string {
  const forecastLabel = forecastDisplayLabel || opt.forecast.label;
  const net = opt.network || 'BRTS';
  const isCombo = net === 'Multi-Modal' || net === 'BRTS + AMTS';
  const optBadge = isCombo
    ? opt.modeComboLabel || opt.routeCode
    : net === 'METRO'
      ? `Metro ${opt.routeCode}`
      : `${net} ${opt.routeCode}`;

  const altNet = alternative?.network || 'BRTS';
  const altIsCombo = altNet === 'Multi-Modal' || altNet === 'BRTS + AMTS';
  const altBadge = alternative
    ? altIsCombo
      ? alternative.modeComboLabel || alternative.routeCode
      : altNet === 'METRO'
        ? `Metro ${alternative.routeCode}`
        : `${altNet} ${alternative.routeCode}`
    : '';

  const hasBetterAlt =
    alternative &&
    alternative.tripId !== opt.tripId &&
    (opt.risk !== 'safe' || alternative.spareMins > opt.spareMins);

  const walkTotal = opt.totalWalkMins ?? opt.walkToStationMins;

  if (lang === 'hi') {
    const delayPart = opt.delayMins > 0 ? ` (${opt.delayMins} मिनट अनुमानित देरी और ${walkTotal} मिनट पैदल सहित)` : ` (${walkTotal} मिनट पैदल सहित)`;
    const riskText =
      opt.risk === 'safe'
        ? `${optBadge} (${opt.label}) सुरक्षित है क्योंकि यह ${arriveByTime} से ${opt.spareMins} मिनट पहले पहुँचती है${delayPart}।`
        : opt.risk === 'tight'
          ? `${optBadge} (${opt.label}) में समय कम है — ${arriveByTime} से सिर्फ ${opt.spareMins} मिनट अतिरिक्त हैं${delayPart}।`
          : `${optBadge} (${opt.label}) से ${Math.abs(opt.spareMins)} मिनट की देरी की संभावना है${delayPart}।`;
    const crowdText = ` भीड़ अनुमान: ${forecastLabel}। कुल यात्रा समय: ${opt.totalTripMins} मिनट, अनुमानित किराया ₹${opt.fareInr}।`;
    const altText = hasBetterAlt
      ? ` अधिक बफर के लिए ${altBadge} (${alternative.label}) लें — ${alternative.leaveByDisplay} ${alternative.leaveByPeriod} पर निकलें (${alternative.spareMins >= 0 ? `${alternative.spareMins} मिनट अतिरिक्त` : `${Math.abs(alternative.spareMins)} मिनट देरी`})।`
      : '';
    return `${riskText}${crowdText}${altText}`;
  }

  if (lang === 'gu') {
    const delayPart = opt.delayMins > 0 ? ` (${opt.delayMins} મિનિટ અંદાજિત મોડું અને ${walkTotal} મિનિટ ચાલવા સહિત)` : ` (${walkTotal} મિનિટ ચાલવા સહિત)`;
    const riskText =
      opt.risk === 'safe'
        ? `${optBadge} (${opt.label}) સલામત છે કારણ કે તે ${arriveByTime} પહેલાં ${opt.spareMins} મિનિટ વહેલી પહોંચે છે${delayPart}.`
        : opt.risk === 'tight'
          ? `${optBadge} (${opt.label}) માં ઓછો સમય છે — ${arriveByTime} પહેલાં ફક્ત ${opt.spareMins} મિનિટ વધારાની છે${delayPart}.`
          : `${optBadge} (${opt.label}) થી ${Math.abs(opt.spareMins)} મિનિટ મોડું થવાની શક્યતા છે${delayPart}.`;
    const crowdText = ` ભીડ અંદાજ: ${forecastLabel}. કુલ મુસાફરી સમય: ${opt.totalTripMins} મિનિટ, અંદાજિત ભાડું ₹${opt.fareInr}.`;
    const altText = hasBetterAlt
      ? ` વધુ સમય માટે ${altBadge} (${alternative.label}) લો — ${alternative.leaveByDisplay} ${alternative.leaveByPeriod} વાગ્યે નીકળો (${alternative.spareMins >= 0 ? `${alternative.spareMins} મિનિટ વધારાની` : `${Math.abs(alternative.spareMins)} મિનિટ મોડું`}).`
      : '';
    return `${riskText}${crowdText}${altText}`;
  }

  const delayClause =
    opt.delayMins > 0
      ? ` alongside a ${opt.delayMins}-minute delay and ${walkTotal} min walking`
      : ` with ${walkTotal} min walking`;
  const riskSentence =
    opt.risk === 'safe'
      ? `${optBadge} (${opt.label}) is Safe because it gives you ${opt.spareMins} spare minutes before ${arriveByTime}${delayClause}.`
      : opt.risk === 'tight'
        ? `${optBadge} (${opt.label}) is Tight with only ${opt.spareMins} spare minutes before ${arriveByTime}${delayClause}.`
        : `${optBadge} (${opt.label}) is Likely late by ${Math.abs(opt.spareMins)} minutes past ${arriveByTime}${delayClause}.`;
  const transferInfo =
    opt.transferPoints && opt.transferPoints.length > 0
      ? ` Transfer points: ${opt.transferPoints.map((tp) => tp.stopName).join(' → ')}.`
      : '';
  const crowdSentence =
    opt.forecast.status === 'available'
      ? ` Left-behind risk is ${forecastLabel} (${opt.forecast.leftBehindCount} of ${opt.forecast.totalReports} reports).`
      : ` Expected crowd: ${forecastLabel}.`;
  const summarySentence = ` Total time ${opt.totalTripMins} min · Estimated fare ₹${opt.fareInr}.`;
  const altSentence = hasBetterAlt
    ? ` For a larger buffer, take ${altBadge} (${alternative.label}), leaving at ${alternative.leaveByDisplay} ${alternative.leaveByPeriod} and arriving at ${alternative.arriveTimeDisplay} with ${alternative.spareMins >= 0 ? `${alternative.spareMins} spare minutes` : `${Math.abs(alternative.spareMins)} minutes late`}.`
    : '';
  return `${riskSentence}${transferInfo}${crowdSentence}${summarySentence}${altSentence}`;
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
  totalTripMins?: number;
  fareInr?: number;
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
    totalTripMins = 30,
    fareInr = 15,
  } = params;

  let comfortScore = 100;
  const comfortNotes: string[] = [];

  if (risk === 'late') comfortScore -= 60;
  else if (risk === 'tight') comfortScore -= 15;
  else comfortScore += 15;

  if (network === 'METRO') {
    comfortScore += 10; // fast grade-separated punctuality
  }
  if (network === 'Multi-Modal' || network === 'BRTS + AMTS') {
    comfortScore -= transferCount * 4;
  }

  // Reward faster total door-to-door trips & lower fares mildly
  comfortScore -= totalTripMins * 0.25;
  comfortScore -= fareInr * 0.15;

  if (comfort.lessWalking) {
    comfortScore -= walkToStationMins * 4;
    comfortNotes.push(`${walkToStationMins} min total walk`);
  }
  if (comfort.noStairs) {
    if (hasStairsOnlyBridge && !hasElevator) {
      comfortScore -= 30;
      comfortNotes.push(`Warning: ${stationName} bridge uses stairs`);
    } else {
      comfortScore += 18;
      comfortNotes.push('Step-free ramp/lift access');
    }
    if (!isLowFloor) comfortScore -= 25;
    else comfortNotes.push(network === 'METRO' ? 'Level Metro boarding' : 'Low-floor bus');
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
    } else if (isExpress || network === 'METRO') {
      comfortScore += 8;
      comfortNotes.push(network === 'METRO' ? 'Metro rapid service' : 'Faster express ride');
    } else {
      comfortScore += 12;
      comfortNotes.push(network === 'AMTS' ? 'AMTS city service' : 'Regular service');
    }
  }

  comfortScore -= Math.max(0, spareMins - 15) * 0.35;
  return { comfortScore, comfortNotes };
}

function getRouteSegmentInfo(
  route: MultimodalRoute,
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
  route: MultimodalRoute,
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

function getWalkTransferDetails(aStopId: string, bStopId: string): { walkMins: number; distanceMeters: number } | null {
  if (aStopId === bStopId) return { walkMins: 0, distanceMeters: 0 };
  for (const wt of ALL_WALK_TRANSFERS) {
    if (
      (wt.fromStopId === aStopId && wt.toStopId === bStopId) ||
      (wt.fromStopId === bStopId && wt.toStopId === aStopId)
    ) {
      return { walkMins: wt.walkMins, distanceMeters: wt.distanceMeters };
    }
  }
  return null;
}

interface TransitChainCandidate {
  legs: Array<{
    route: MultimodalRoute;
    fromId: string;
    toId: string;
    boardMin: number;
    arriveMin: number;
    travelMins: number;
    fareInr: number;
    stopsCount: number;
  }>;
  transfers: Array<{
    fromStopId: string;
    toStopId: string;
    fromMode: 'BRTS' | 'AMTS' | 'METRO';
    toMode: 'BRTS' | 'AMTS' | 'METRO';
    walkMins: number;
    distanceMeters: number;
    waitMins: number;
  }>;
  spareMins: number;
}

function buildMultiModalOptionFromChain(params: {
  chain: TransitChainCandidate;
  fromStopId: string;
  toStopId: string;
  fromNameRaw: string;
  toNameRaw: string;
  fromHasStairsOnlyBridge: boolean;
  fromHasElevator: boolean;
  direction: 'south' | 'north';
  initialAccessWalkMins: number;
  finalExitWalkMins: number;
  crowdReports: CrowdReport[];
  comfort: ComfortPreferences;
}): BusOption {
  const {
    chain,
    fromStopId,
    toStopId,
    fromNameRaw,
    toNameRaw,
    fromHasStairsOnlyBridge,
    fromHasElevator,
    direction,
    initialAccessWalkMins,
    finalExitWalkMins,
    crowdReports,
    comfort,
  } = params;

  const firstLeg = chain.legs[0];
  const lastLeg = chain.legs[chain.legs.length - 1];
  const leaveByMins = firstLeg.boardMin - initialAccessWalkMins - 2;
  const finalArriveMins = lastLeg.arriveMin + finalExitWalkMins;
  const leave12 = formatMinsTo12hParts(leaveByMins);

  const builtLegs: BusRouteLeg[] = [];
  const transferPoints: TransferPoint[] = [];

  if (initialAccessWalkMins > 0) {
    const startHubName = getStopLabel(firstLeg.fromId);
    builtLegs.push({
      network: 'WALK',
      routeCode: 'Walk',
      routeName: `Walk to ${startHubName}`,
      fromStopId,
      toStopId: firstLeg.fromId,
      fromStopName: fromNameRaw,
      toStopName: startHubName,
      boardTimeDisplay: leave12.full,
      arriveTimeDisplay: formatMinsTo12hParts(firstLeg.boardMin - 2).full,
      travelMins: initialAccessWalkMins,
      fareInr: 0,
      isAC: false,
      distanceMeters: Math.round(initialAccessWalkMins * 75),
    });
  }

  let totalWalkMins = initialAccessWalkMins + finalExitWalkMins;
  let totalFare = 0;
  let totalStops = 0;
  const fareParts: string[] = [];

  chain.legs.forEach((leg, idx) => {
    totalFare += leg.fareInr;
    totalStops += leg.stopsCount;
    fareParts.push(`${formatModeName(leg.route.network)} ₹${leg.fareInr}`);
    const tr = chain.transfers[idx];

    builtLegs.push({
      network: leg.route.network,
      routeCode: leg.route.code,
      routeName: leg.route.name,
      fromStopId: leg.fromId,
      toStopId: leg.toId,
      fromStopName: getStopLabel(leg.fromId),
      toStopName: getStopLabel(leg.toId),
      boardTimeDisplay: formatMinsTo12hParts(leg.boardMin).full,
      arriveTimeDisplay: formatMinsTo12hParts(leg.arriveMin).full,
      travelMins: leg.travelMins,
      fareInr: leg.fareInr,
      isAC: leg.route.isAC,
      transferWalkMins: tr?.walkMins,
      transferWaitMins: tr?.waitMins,
    });

    if (tr) {
      totalWalkMins += tr.walkMins;
      const fromHubName = getStopLabel(tr.fromStopId);
      const toHubName = getStopLabel(tr.toStopId);
      const sameHub = tr.fromStopId === tr.toStopId;
      const instruction = sameHub
        ? `Switch ${formatModeName(tr.fromMode)} → ${formatModeName(tr.toMode)} inside ${fromHubName} (${tr.waitMins}m wait)`
        : `Walk ${tr.walkMins}m (${tr.distanceMeters}m) from ${fromHubName} to ${toHubName} (${tr.waitMins}m wait)`;

      transferPoints.push({
        stopId: tr.fromStopId,
        stopName: fromHubName,
        toStopId: sameHub ? undefined : tr.toStopId,
        toStopName: sameHub ? undefined : toHubName,
        fromMode: tr.fromMode,
        toMode: tr.toMode,
        walkMins: tr.walkMins,
        waitMins: tr.waitMins,
        distanceMeters: tr.distanceMeters,
        instruction,
      });

      if (tr.walkMins > 0) {
        builtLegs.push({
          network: 'WALK',
          routeCode: 'Transfer Walk',
          routeName: `Walk to ${toHubName}`,
          fromStopId: tr.fromStopId,
          toStopId: tr.toStopId,
          fromStopName: fromHubName,
          toStopName: toHubName,
          boardTimeDisplay: formatMinsTo12hParts(leg.arriveMin).full,
          arriveTimeDisplay: formatMinsTo12hParts(leg.arriveMin + tr.walkMins).full,
          travelMins: tr.walkMins,
          fareInr: 0,
          isAC: false,
          distanceMeters: tr.distanceMeters,
        });
      }
    }
  });

  if (finalExitWalkMins > 0) {
    const endHubName = getStopLabel(lastLeg.toId);
    builtLegs.push({
      network: 'WALK',
      routeCode: 'Walk',
      routeName: `Walk to ${toNameRaw}`,
      fromStopId: lastLeg.toId,
      toStopId,
      fromStopName: endHubName,
      toStopName: toNameRaw,
      boardTimeDisplay: formatMinsTo12hParts(lastLeg.arriveMin).full,
      arriveTimeDisplay: formatMinsTo12hParts(finalArriveMins).full,
      travelMins: finalExitWalkMins,
      fareInr: 0,
      isAC: false,
      distanceMeters: Math.round(finalExitWalkMins * 75),
    });
  }

  const orderedUniqueModes: TransportMode[] = [];
  for (const l of builtLegs) {
    if (!orderedUniqueModes.includes(l.network)) orderedUniqueModes.push(l.network);
  }
  const modeComboLabel = orderedUniqueModes.map(formatModeName).join(' + ');
  const totalTripMins = Math.max(5, finalArriveMins - leaveByMins);
  const { risk, riskLabel } = computeRisk(chain.spareMins);
  const boardHour = Math.floor((((firstLeg.boardMin % 1440) + 1440) % 1440) / 60);
  const forecast = computeLeftBehindForecast(fromStopId, boardHour, crowdReports);
  const combinedAC = chain.legs.every((l) => l.route.isAC);
  const combinedLowFloor = chain.legs.every((l) => l.route.isLowFloor);

  const { comfortScore, comfortNotes } = scoreComfort({
    risk,
    spareMins: chain.spareMins,
    walkToStationMins: totalWalkMins,
    hasStairsOnlyBridge: fromHasStairsOnlyBridge,
    hasElevator: fromHasElevator,
    stationName: fromNameRaw,
    isAC: combinedAC,
    isLowFloor: combinedLowFloor,
    isExpress: chain.legs.some((l) => l.route.network === 'METRO'),
    forecast,
    comfort,
    network: 'Multi-Modal',
    transferCount: transferPoints.length,
    totalTripMins,
    fareInr: totalFare,
  });

  // Slightly reward smart Metro + Bus combos with fast travel times
  const hasMetro = chain.legs.some((l) => l.route.network === 'METRO');
  const adjustedScore = comfortScore + (hasMetro ? 6 : 0);

  const routeSignature = chain.legs
    .map((l) => `${l.route.network === 'METRO' ? 'Metro' : l.route.network} ${l.route.code}`)
    .join(' + ');
  const hubSummary = transferPoints.map((tp) => tp.stopName).join(' & ');

  return {
    tripId: `mm_${chain.legs.map((l) => `${l.route.id}_${l.fromId}`).join('__')}_${firstLeg.boardMin}`,
    network: 'Multi-Modal',
    modeComboLabel,
    modesUsed: orderedUniqueModes,
    routeCode: routeSignature,
    label: transferPoints.length === 1 ? `Transfer at ${hubSummary}` : `${transferPoints.length} transfers (${hubSummary})`,
    direction,
    fromStopId,
    toStopId,
    walkToStationMins: initialAccessWalkMins,
    totalWalkMins,
    leaveByTime: formatMinsTo24h(leaveByMins),
    leaveByDisplay: leave12.time,
    leaveByPeriod: leave12.period,
    boardTimeDisplay: formatMinsTo12hParts(firstLeg.boardMin).full,
    arriveTimeDisplay: formatMinsTo12hParts(finalArriveMins).full,
    boardMins: firstLeg.boardMin,
    arriveMins: finalArriveMins,
    travelMins: lastLeg.arriveMin - firstLeg.boardMin,
    totalTripMins,
    delayMins: chain.legs.some((l) => l.route.network === 'AMTS') ? 3 : 0,
    fareInr: totalFare,
    fareBreakdown: `${fareParts.join(' + ')} = ₹${totalFare}`,
    stopsCount: totalStops,
    isAC: combinedAC,
    isLowFloor: combinedLowFloor,
    isExpress: hasMetro,
    spareMins: chain.spareMins,
    risk,
    riskLabel,
    forecast,
    comfortScore: adjustedScore,
    comfortNotes: [...comfortNotes, `Via ${hubSummary}`],
    legs: builtLegs,
    transferPoints,
    transferSummary: transferPoints.map((tp) => tp.instruction).join(' · '),
  };
}

/** Find and deterministically rank BRTS, AMTS, Metro, Walk & Multi-Modal combinations */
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
  const metroOptions: BusOption[] = [];
  const multiModalOptions: BusOption[] = [];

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
    const totalTripMins = travelMins + walkToStationMins + 2;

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
      totalTripMins,
      fareInr,
    });

    brtsOptions.push({
      tripId: trip.id,
      network: 'BRTS',
      modesUsed: walkToStationMins > 0 ? ['WALK', 'BRTS'] : ['BRTS'],
      routeCode: trip.routeCode,
      label: trip.label,
      direction,
      fromStopId,
      toStopId,
      walkToStationMins,
      totalWalkMins: walkToStationMins,
      leaveByTime: formatMinsTo24h(leaveByMins),
      leaveByDisplay: leave12.time,
      leaveByPeriod: leave12.period,
      boardTimeDisplay: board12.full,
      arriveTimeDisplay: arrive12.full,
      boardMins,
      arriveMins,
      travelMins,
      totalTripMins,
      delayMins: trip.delayMins,
      fareInr,
      fareBreakdown: `BRTS ₹${fareInr}`,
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

  // 1b) Direct Walk-Only recommendation if short distance (<= 1.1 km / <= 13 mins)
  let walkDirectOpt: BusOption | undefined;
  if (approxKm <= 1.1) {
    const walkMins = Math.max(4, Math.round(approxKm * 12));
    const leaveByMins = arriveByMins - walkMins - 10;
    const arriveMins = leaveByMins + walkMins;
    const spareMins = arriveByMins - arriveMins;
    const leave12 = formatMinsTo12hParts(leaveByMins);
    const { risk, riskLabel } = computeRisk(spareMins);
    const forecast = computeLeftBehindForecast(fromStopId, Math.floor(leaveByMins / 60), crowdReports);
    walkDirectOpt = {
      tripId: `walk_direct_${fromStopId}_${toStopId}`,
      network: 'Multi-Modal',
      modeComboLabel: 'Walk Direct',
      modesUsed: ['WALK'],
      routeCode: 'Walk',
      label: `Walk direct (${(approxKm * 1000).toFixed(0)}m footpath)`,
      direction,
      fromStopId,
      toStopId,
      walkToStationMins: walkMins,
      totalWalkMins: walkMins,
      leaveByTime: formatMinsTo24h(leaveByMins),
      leaveByDisplay: leave12.time,
      leaveByPeriod: leave12.period,
      boardTimeDisplay: leave12.full,
      arriveTimeDisplay: formatMinsTo12hParts(arriveMins).full,
      boardMins: leaveByMins,
      arriveMins,
      travelMins: walkMins,
      totalTripMins: walkMins,
      delayMins: 0,
      fareInr: 0,
      fareBreakdown: 'Walk ₹0',
      stopsCount: 0,
      isAC: false,
      isLowFloor: true,
      isExpress: false,
      spareMins,
      risk,
      riskLabel,
      forecast,
      comfortScore: comfort.lessWalking ? 55 : 114,
      comfortNotes: ['Zero fare · Direct footpath'],
      legs: [
        {
          network: 'WALK',
          routeCode: 'Walk',
          routeName: 'Direct Pedestrian Route',
          fromStopId,
          toStopId,
          fromStopName: from.name,
          toStopName: to.name,
          boardTimeDisplay: leave12.full,
          arriveTimeDisplay: formatMinsTo12hParts(arriveMins).full,
          travelMins: walkMins,
          fareInr: 0,
          isAC: false,
          distanceMeters: Math.round(approxKm * 1000),
        },
      ],
      transferPoints: [],
    };
    multiModalOptions.push(walkDirectOpt);
  }

  // 2) Direct BRTS, AMTS, and Metro network routes + Multi-Modal combinations
  const tFrom = resolveTransitStop(fromStopId);
  const tTo = resolveTransitStop(toStopId);

  if (tFrom && tTo && tFrom.stopId !== tTo.stopId) {
    const accessWalkMins = walkToStationMins + tFrom.extraWalkMins;

    // 2b) Direct AMTS, Metro & cross-city BRTS routes
    for (const route of ALL_MULTIMODAL_ROUTES) {
      const seg = getRouteSegmentInfo(route, tFrom.stopId, tTo.stopId);
      if (!seg) continue;

      const desiredMinBoard = arriveByMins - 55 - seg.travelMins;
      const desiredMaxBoard = arriveByMins + 25 - seg.travelMins;
      const deps = getRouteDeparturesNear(route, desiredMinBoard, desiredMaxBoard);
      if (deps.length === 0) continue;

      let bestBoard = deps[0];
      let bestDelta = Infinity;
      for (const d of deps) {
        const spare = arriveByMins - (d + seg.travelMins + tTo.extraWalkMins);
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
      const totalWalkMins = accessWalkMins + tTo.extraWalkMins;
      const totalTripMins = Math.max(4, arriveMins - leaveByMins);

      const { comfortScore, comfortNotes } = scoreComfort({
        risk,
        spareMins,
        walkToStationMins: totalWalkMins,
        hasStairsOnlyBridge: from.hasStairsOnlyBridge,
        hasElevator: from.hasElevator,
        stationName: from.name,
        isAC: route.isAC,
        isLowFloor: route.isLowFloor,
        isExpress: route.network === 'BRTS' || route.network === 'METRO',
        forecast,
        comfort,
        network: route.network,
        totalTripMins,
        fareInr: seg.fareInr,
      });

      const entry: BusOption = {
        tripId: `net_${route.id}_${boardMins}`,
        network: route.network,
        modesUsed: totalWalkMins > 0 ? ['WALK', route.network] : [route.network],
        routeCode: route.code,
        label: route.name,
        direction,
        fromStopId,
        toStopId,
        walkToStationMins: accessWalkMins,
        totalWalkMins,
        leaveByTime: formatMinsTo24h(leaveByMins),
        leaveByDisplay: leave12.time,
        leaveByPeriod: leave12.period,
        boardTimeDisplay: board12.full,
        arriveTimeDisplay: arrive12.full,
        boardMins,
        arriveMins,
        travelMins: seg.travelMins,
        totalTripMins,
        delayMins: route.network === 'AMTS' ? 3 : 0,
        fareInr: seg.fareInr,
        fareBreakdown: `${formatModeName(route.network)} ₹${seg.fareInr}`,
        stopsCount: seg.stopsCount,
        isAC: route.isAC,
        isLowFloor: route.isLowFloor,
        isExpress: route.network === 'BRTS' || route.network === 'METRO',
        spareMins,
        risk,
        riskLabel,
        forecast,
        comfortScore,
        comfortNotes,
      };

      if (route.network === 'AMTS') amtsOptions.push(entry);
      else if (route.network === 'METRO') metroOptions.push(entry);
      else if (route.code !== '1') brtsOptions.push(entry);
    }

    // 3) 2-Leg Multi-Modal Combinations (BRTS + Metro, AMTS + Metro, BRTS + AMTS, Metro Red + Blue + Walk)
    for (const r1 of ALL_MULTIMODAL_ROUTES) {
      if (r1.stops.findIndex((s) => s.stopId === tFrom.stopId) === -1) continue;

      for (const r2 of ALL_MULTIMODAL_ROUTES) {
        if (r1.id === r2.id) continue;
        if (r2.stops.findIndex((s) => s.stopId === tTo.stopId) === -1) continue;
        // Encourage true multi-modal mixes (different networks, or Red <-> Blue Metro interchange)
        const isMetroInterchange = r1.network === 'METRO' && r2.network === 'METRO';
        if (r1.network === r2.network && !isMetroInterchange) continue;

        for (const s1 of r1.stops) {
          if (s1.stopId === tFrom.stopId || s1.stopId === tTo.stopId) continue;
          for (const s2 of r2.stops) {
            if (s2.stopId === tFrom.stopId || s2.stopId === tTo.stopId) continue;
            const walkInfo = getWalkTransferDetails(s1.stopId, s2.stopId);
            if (!walkInfo) continue;

            const seg1 = getRouteSegmentInfo(r1, tFrom.stopId, s1.stopId);
            const seg2 = getRouteSegmentInfo(r2, s2.stopId, tTo.stopId);
            if (!seg1 || !seg2) continue;

            const transferWait = 4;
            const totalBusSpan = seg1.travelMins + walkInfo.walkMins + transferWait + seg2.travelMins;
            if (totalBusSpan > 85) continue;

            const deps1 = getRouteDeparturesNear(
              r1,
              arriveByMins - 55 - totalBusSpan,
              arriveByMins + 20 - totalBusSpan,
            );
            if (deps1.length === 0) continue;

            let bestChain: TransitChainCandidate | null = null;
            let bestComboScore = Infinity;

            for (const d1 of deps1) {
              const a1 = d1 + seg1.travelMins;
              const minB2 = a1 + walkInfo.walkMins + 3;
              const deps2 = getRouteDeparturesNear(r2, minB2, minB2 + 22);
              if (deps2.length === 0) continue;
              const b2 = deps2[0];
              const a2 = b2 + seg2.travelMins;
              const spare = arriveByMins - (a2 + tTo.extraWalkMins);
              if (spare < -20 || spare > 55) continue;
              const wait2 = Math.max(3, b2 - a1 - walkInfo.walkMins);
              const penalty = (spare < 0 ? Math.abs(spare) * 4 + 40 : Math.abs(spare - 12)) + (b2 - a1);
              if (penalty < bestComboScore) {
                bestComboScore = penalty;
                bestChain = {
                  legs: [
                    { route: r1, fromId: tFrom.stopId, toId: s1.stopId, boardMin: d1, arriveMin: a1, ...seg1 },
                    { route: r2, fromId: s2.stopId, toId: tTo.stopId, boardMin: b2, arriveMin: a2, ...seg2 },
                  ],
                  transfers: [
                    {
                      fromStopId: s1.stopId,
                      toStopId: s2.stopId,
                      fromMode: r1.network,
                      toMode: r2.network,
                      walkMins: walkInfo.walkMins,
                      distanceMeters: walkInfo.distanceMeters,
                      waitMins: wait2,
                    },
                  ],
                  spareMins: spare,
                };
              }
            }

            if (!bestChain) continue;
            multiModalOptions.push(
              buildMultiModalOptionFromChain({
                chain: bestChain,
                fromStopId,
                toStopId,
                fromNameRaw: from.name,
                toNameRaw: to.name,
                fromHasStairsOnlyBridge: from.hasStairsOnlyBridge,
                fromHasElevator: from.hasElevator,
                direction,
                initialAccessWalkMins: accessWalkMins,
                finalExitWalkMins: tTo.extraWalkMins,
                crowdReports,
                comfort,
              }),
            );
          }
        }
      }
    }

    // 4) 3-Leg Multi-Modal Combinations via Major Metro/Bus Hubs (e.g., AMTS -> Metro -> BRTS + Walk)
    const middleCandidates = ALL_MULTIMODAL_ROUTES.filter((r) =>
      r.network === 'METRO' || r.stops.some((s) => MULTI_HUB_IDS.has(s.stopId)),
    );
    let threeLegFound = 0;
    for (const r1 of ALL_MULTIMODAL_ROUTES) {
      if (threeLegFound >= 18) break;
      if (r1.stops.findIndex((s) => s.stopId === tFrom.stopId) === -1) continue;

      for (const r2 of middleCandidates) {
        if (threeLegFound >= 18) break;
        if (r2.id === r1.id) continue;

        for (const r3 of ALL_MULTIMODAL_ROUTES) {
          if (threeLegFound >= 18) break;
          if (r3.id === r2.id || r3.id === r1.id) continue;
          const distinctModes = new Set([r1.network, r2.network, r3.network]);
          if (distinctModes.size < 2) continue;
          if (r3.stops.findIndex((s) => s.stopId === tTo.stopId) === -1) continue;

          // Connect r1 -> r2 at a hub
          const h1 = r1.stops.find((s) =>
            s.stopId !== tFrom.stopId &&
            MULTI_HUB_IDS.has(s.stopId) &&
            r2.stops.some((x) => x.stopId === s.stopId),
          );
          if (!h1) continue;
          // Connect r2 -> r3 at another hub
          const h2 = r2.stops.find((s) =>
            s.stopId !== h1.stopId &&
            s.stopId !== tTo.stopId &&
            MULTI_HUB_IDS.has(s.stopId) &&
            r3.stops.some((x) => x.stopId === s.stopId),
          );
          if (!h2) continue;

          const seg1 = getRouteSegmentInfo(r1, tFrom.stopId, h1.stopId);
          const seg2 = getRouteSegmentInfo(r2, h1.stopId, h2.stopId);
          const seg3 = getRouteSegmentInfo(r3, h2.stopId, tTo.stopId);
          if (!seg1 || !seg2 || !seg3) continue;

          const approxSpan = seg1.travelMins + seg2.travelMins + seg3.travelMins + 10;
          if (approxSpan > 92) continue;

          const deps1 = getRouteDeparturesNear(r1, arriveByMins - 55 - approxSpan, arriveByMins + 15 - approxSpan);
          if (deps1.length === 0) continue;

          for (const d1 of deps1.slice(0, 2)) {
            const a1 = d1 + seg1.travelMins;
            const deps2 = getRouteDeparturesNear(r2, a1 + 3, a1 + 18);
            if (deps2.length === 0) continue;
            const b2 = deps2[0];
            const a2 = b2 + seg2.travelMins;
            const deps3 = getRouteDeparturesNear(r3, a2 + 3, a2 + 18);
            if (deps3.length === 0) continue;
            const b3 = deps3[0];
            const a3 = b3 + seg3.travelMins;
            const spare = arriveByMins - (a3 + tTo.extraWalkMins);
            if (spare < -15 || spare > 55) continue;

            multiModalOptions.push(
              buildMultiModalOptionFromChain({
                chain: {
                  legs: [
                    { route: r1, fromId: tFrom.stopId, toId: h1.stopId, boardMin: d1, arriveMin: a1, ...seg1 },
                    { route: r2, fromId: h1.stopId, toId: h2.stopId, boardMin: b2, arriveMin: a2, ...seg2 },
                    { route: r3, fromId: h2.stopId, toId: tTo.stopId, boardMin: b3, arriveMin: a3, ...seg3 },
                  ],
                  transfers: [
                    {
                      fromStopId: h1.stopId,
                      toStopId: h1.stopId,
                      fromMode: r1.network,
                      toMode: r2.network,
                      walkMins: 2,
                      distanceMeters: 140,
                      waitMins: Math.max(2, b2 - a1 - 2),
                    },
                    {
                      fromStopId: h2.stopId,
                      toStopId: h2.stopId,
                      fromMode: r2.network,
                      toMode: r3.network,
                      walkMins: 2,
                      distanceMeters: 140,
                      waitMins: Math.max(2, b3 - a2 - 2),
                    },
                  ],
                  spareMins: spare,
                },
                fromStopId,
                toStopId,
                fromNameRaw: from.name,
                toNameRaw: to.name,
                fromHasStairsOnlyBridge: from.hasStairsOnlyBridge,
                fromHasElevator: from.hasElevator,
                direction,
                initialAccessWalkMins: accessWalkMins,
                finalExitWalkMins: tTo.extraWalkMins,
                crowdReports,
                comfort,
              }),
            );
            threeLegFound += 1;
            break;
          }
        }
      }
    }
  }

  const sortFn = (a: BusOption, b: BusOption) =>
    b.comfortScore - a.comfortScore || b.spareMins - a.spareMins;
  brtsOptions.sort(sortFn);
  amtsOptions.sort(sortFn);
  metroOptions.sort(sortFn);
  multiModalOptions.sort(sortFn);

  // Deduplicate Multi-Modal candidates by route combination signature, favoring Metro + Bus variety
  const uniqueMultiModal: BusOption[] = [];
  const seenCombos = new Set<string>();
  const bestMetroBus = multiModalOptions.find((m) => m.modesUsed?.includes('METRO'));
  if (bestMetroBus) {
    seenCombos.add(bestMetroBus.routeCode);
    uniqueMultiModal.push(bestMetroBus);
  }
  for (const m of multiModalOptions) {
    if (seenCombos.has(m.routeCode)) continue;
    seenCombos.add(m.routeCode);
    uniqueMultiModal.push(m);
    if (uniqueMultiModal.length >= 4) break;
  }

  if (uniqueMultiModal.length > 0) {
    uniqueMultiModal.sort(sortFn);
    const firstComboIdx = uniqueMultiModal.findIndex((m) => (m.transferPoints?.length ?? 0) > 0);
    const bestIdx = firstComboIdx !== -1 ? firstComboIdx : 0;
    uniqueMultiModal[bestIdx] = { ...uniqueMultiModal[bestIdx], isBestCombo: true };
  }

  const merged = [...brtsOptions, ...amtsOptions, ...metroOptions, ...uniqueMultiModal].sort(sortFn);
  const picked: BusOption[] = [];
  const pickedIds = new Set<string>();

  const addPick = (opt: BusOption | undefined) => {
    if (!opt || pickedIds.has(opt.tripId)) return;
    pickedIds.add(opt.tripId);
    picked.push(opt);
  };

  for (const opt of merged.slice(0, 4)) addPick(opt);
  addPick(uniqueMultiModal.find((m) => m.isBestCombo) || uniqueMultiModal[0]);
  addPick(walkDirectOpt);
  addPick(metroOptions[0]);
  addPick(amtsOptions[0]);
  addPick(brtsOptions[0]);
  for (const opt of merged) {
    if (picked.length >= 9) break;
    addPick(opt);
  }

  return picked.sort(sortFn);
}

/** Upcoming BRTS + AMTS + Metro departures from a single station (for Stations page) */
export function getNextStationDepartures(
  stationId: string,
  timetable: TimetableTrip[],
  referenceTimeHHMM: string,
  limit = 10,
): Array<{
  tripId: string;
  network: 'BRTS' | 'AMTS' | 'METRO';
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
    network: 'BRTS' | 'AMTS' | 'METRO';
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

  // Include AMTS, Metro & cross-city BRTS departures serving this stop
  const resolved = resolveTransitStop(stationId);
  if (resolved) {
    for (const route of ALL_MULTIMODAL_ROUTES) {
      if (route.id === 'brts_1') continue;
      const stopIdx = route.stops.findIndex((s) => s.stopId === resolved.stopId);
      if (stopIdx === -1) continue;
      const offset = route.stops[stopIdx].minutesFromStart;
      const nextStopDeps = getRouteDeparturesNear(route, refMins - offset, refMins + 90 - offset);
      for (const baseStart of nextStopDeps.slice(0, 2)) {
        const depMins = baseStart + offset;
        const diff = depMins - refMins;
        if (diff < 0 || diff > 90) continue;
        const destId =
          stopIdx < route.stops.length - 1
            ? route.stops[route.stops.length - 1].stopId
            : route.stops[0].stopId;
        const destStop = getStopLabel(destId);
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
