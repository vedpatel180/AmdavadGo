import { ROUTES, ROUTE_MAP, STOP_MAP, WALK_TRANSFERS } from '../data/transitData';
import type {
  CrowdInfo,
  FareCalculationResult,
  JourneyItinerary,
  JourneyLeg,
  NetworkType,
  RiderType,
  RoutingPreferences,
  TransitRoute,
  UpcomingDeparture,
} from '../types/transit';

function deterministicHash(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i += 1) {
    h = (h * 31 + str.charCodeAt(i)) >>> 0;
  }
  return h;
}

/** Calculate segment fare for a transit route leg */
export function calculateLegFare(route: TransitRoute, durationMins: number): { cash: number; janmitra: number } {
  const ratio = Math.min(1, Math.max(0.2, durationMins / Math.max(15, route.stops[route.stops.length - 1]?.minutesFromStart || 30)));
  const raw = route.baseFare + ratio * (route.maxFare - route.baseFare);
  const cash = Math.max(route.baseFare, Math.min(route.maxFare, Math.round(raw / 5) * 5));
  // Janmitra card gives ~20% discount on BRTS and ~10% on AMTS
  const discountRate = route.network === 'BRTS' ? 0.8 : 0.9;
  const janmitra = Math.max(4, Math.round(cash * discountRate));
  return { cash, janmitra };
}

/** Format arrival time relative to a base Date */
export function formatTimeAfterMins(baseDate: Date, addMins: number): string {
  const d = new Date(baseDate.getTime() + addMins * 60_000);
  const hours = d.getHours();
  const mins = d.getMinutes().toString().padStart(2, '0');
  const suffix = hours >= 12 ? 'PM' : 'AM';
  const h12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${h12}:${mins} ${suffix}`;
}

/** Estimate realistic 3-dot crowd indicator */
export function estimateCrowdLevel(
  route: TransitRoute,
  hourOfDay: number,
  nextInMins: number,
  followingInMins: number,
  weatherSafe: boolean,
  seedSuffix = '',
): CrowdInfo {
  const isMorningPeak = hourOfDay >= 8 && hourOfDay <= 11;
  const isEveningPeak = hourOfDay >= 17 && hourOfDay <= 20;
  const isStadiumEvening = route.stops.some((s) => s.stopId === 'motera') && hourOfDay >= 17 && hourOfDay <= 22;
  const hash = deterministicHash(`${route.id}_${hourOfDay}_${seedSuffix}`);

  let score = 1;
  if (isMorningPeak || isEveningPeak) score += 1;
  if (isStadiumEvening) score += 1;
  if (route.network === 'BRTS' && route.isAC && weatherSafe) score += 0.4;
  if (route.frequencyMinsPeak >= 12) score += 0.4;
  if (hash % 5 === 0) score += 0.6;
  if (hash % 4 === 1) score -= 0.5;

  if (score >= 2.4) {
    return {
      level: 'packed',
      dots: 3,
      label: 'Packed',
      note: `Bus in ${nextInMins} min is likely full · Next in ${followingInMins} min has standing/seats`,
    };
  }
  if (score >= 1.45) {
    return {
      level: 'moderate',
      dots: 2,
      label: 'Moderate',
      note: `Seats available near back · Next in ${followingInMins} min is lighter`,
    };
  }
  return {
    level: 'low',
    dots: 1,
    label: 'Low',
    note: `Plenty of seats · Smooth boarding expected`,
  };
}

interface DirectedRideEdge {
  type: 'RIDE';
  route: TransitRoute;
  fromStopId: string;
  toStopId: string;
  stopIds: string[];
  durationMins: number;
  platform: string;
}

interface WalkEdge {
  type: 'WALK';
  fromStopId: string;
  toStopId: string;
  distanceMeters: number;
  walkMins: number;
  isShaded: boolean;
  isWellLit: boolean;
}

type GraphEdge = DirectedRideEdge | WalkEdge;

/** Build an adjacency list allowing boarding at any stop and alighting at any later stop (both directions). */
function buildTransitAdjacency(): Map<string, GraphEdge[]> {
  const adj = new Map<string, GraphEdge[]>();

  const push = (from: string, edge: GraphEdge) => {
    const arr = adj.get(from) || [];
    arr.push(edge);
    adj.set(from, arr);
  };

  for (const route of ROUTES) {
    const n = route.stops.length;
    for (let i = 0; i < n; i += 1) {
      for (let j = 0; j < n; j += 1) {
        if (i === j) continue;
        const a = route.stops[i];
        const b = route.stops[j];
        const durationMins = Math.max(3, Math.abs(b.minutesFromStart - a.minutesFromStart));
        const stopIds =
          i < j
            ? route.stops.slice(i, j + 1).map((s) => s.stopId)
            : route.stops
                .slice(j, i + 1)
                .map((s) => s.stopId)
                .reverse();
        push(a.stopId, {
          type: 'RIDE',
          route,
          fromStopId: a.stopId,
          toStopId: b.stopId,
          stopIds,
          durationMins,
          platform: a.platform,
        });
      }
    }
  }

  for (const wt of WALK_TRANSFERS) {
    push(wt.fromStopId, {
      type: 'WALK',
      fromStopId: wt.fromStopId,
      toStopId: wt.toStopId,
      distanceMeters: wt.distanceMeters,
      walkMins: wt.walkMins,
      isShaded: wt.isShaded,
      isWellLit: wt.isWellLit,
    });
    push(wt.toStopId, {
      type: 'WALK',
      fromStopId: wt.toStopId,
      toStopId: wt.fromStopId,
      distanceMeters: wt.distanceMeters,
      walkMins: wt.walkMins,
      isShaded: wt.isShaded,
      isWellLit: wt.isWellLit,
    });
  }

  return adj;
}

const ADJACENCY = buildTransitAdjacency();

/** Convert raw edge chain into a scored JourneyItinerary */
function buildItineraryFromEdges(
  edges: GraphEdge[],
  prefs: RoutingPreferences,
  nowDate: Date,
  idIndex: number,
  overrideTag?: JourneyItinerary['tag'],
): JourneyItinerary {
  const hour = nowDate.getHours();
  const isPeak = (hour >= 8 && hour <= 11) || (hour >= 17 && hour <= 20);

  let totalDurationMins = 0;
  let totalWalkMins = 0;
  let totalFare = 0;
  let janmitraFare = 0;
  let busLegsCount = 0;
  const legs: JourneyLeg[] = [];

  let firstDepartureMins = 3;

  edges.forEach((edge, idx) => {
    if (edge.type === 'WALK') {
      totalDurationMins += edge.walkMins;
      totalWalkMins += edge.walkMins;
      legs.push({
        type: 'WALK',
        fromStopId: edge.fromStopId,
        toStopId: edge.toStopId,
        stopIds: [edge.fromStopId, edge.toStopId],
        durationMins: edge.walkMins,
        fare: 0,
        janmitraFare: 0,
        distanceMeters: edge.distanceMeters,
        isShaded: edge.isShaded,
        isWellLit: edge.isWellLit,
      });
    } else {
      busLegsCount += 1;
      const freq = isPeak ? edge.route.frequencyMinsPeak : edge.route.frequencyMinsOffPeak;
      const hash = deterministicHash(`${edge.route.id}_${edge.fromStopId}_${idx}`);
      const nextIn = Math.max(1, (hash % freq) + 1);
      const followingIn = nextIn + freq;
      if (busLegsCount === 1) {
        firstDepartureMins = nextIn;
      } else {
        // Add transfer wait time
        totalDurationMins += Math.min(6, Math.max(2, Math.round(freq / 2)));
      }
      const { cash, janmitra } = calculateLegFare(edge.route, edge.durationMins);
      totalDurationMins += edge.durationMins;
      totalFare += cash;
      // Unified multimodal rebate when combining multiple buses on Janmitra card
      janmitraFare += busLegsCount > 1 ? Math.max(4, janmitra - 2) : janmitra;

      const crowd = estimateCrowdLevel(edge.route, hour, nextIn, followingIn, prefs.weatherSafe, edge.fromStopId);
      legs.push({
        type: edge.route.network,
        routeId: edge.route.id,
        routeCode: edge.route.code,
        routeName: edge.route.name,
        fromStopId: edge.fromStopId,
        toStopId: edge.toStopId,
        stopIds: edge.stopIds,
        durationMins: edge.durationMins,
        fare: cash,
        janmitraFare: busLegsCount > 1 ? Math.max(4, janmitra - 2) : janmitra,
        isAC: edge.route.isAC,
        isLowFloor: edge.route.isLowFloor,
        platform: edge.platform,
        nextBusInMins: nextIn,
        crowd,
      });
    }
  });

  const busLegs = legs.filter((l) => l.type !== 'WALK');
  const maxCrowd = busLegs.reduce<CrowdInfo>(
    (worst, l) => ((l.crowd?.dots || 1) > worst.dots ? l.crowd! : worst),
    busLegs[0]?.crowd || { level: 'low', dots: 1, label: 'Low', note: 'Seats available' },
  );

  const transfers = Math.max(0, busLegsCount - 1);
  const transferBufferMins = transfers > 0 ? Math.max(3, Math.min(7, 4 + (deterministicHash(edges.map((e) => e.fromStopId).join('_')) % 3))) : undefined;

  const hasAllShaded = legs.every((l) => {
    if (l.type === 'WALK') return l.isShaded;
    const fs = STOP_MAP[l.fromStopId];
    return Boolean(l.isAC && fs?.hasShadedShelter);
  });
  const hasWaterlogging = legs.some((l) => l.stopIds.some((id) => STOP_MAP[id]?.waterloggingRisk));
  const allAccessible = legs.every((l) => {
    if (l.type === 'WALK') return true;
    return Boolean(l.isLowFloor && STOP_MAP[l.fromStopId]?.isAccessible && STOP_MAP[l.toStopId]?.isAccessible);
  });
  const allWellLit = legs.every((l) => {
    if (l.type === 'WALK') return Boolean(l.isWellLit);
    return Boolean(STOP_MAP[l.fromStopId]?.isWellLit && STOP_MAP[l.toStopId]?.isWellLit);
  });

  const routeKey = legs
    .map((l) => (l.type === 'WALK' ? `W:${l.fromStopId}-${l.toStopId}` : `${l.routeId}:${l.fromStopId}-${l.toStopId}`))
    .join('|');

  return {
    id: `it_${idIndex}_${deterministicHash(routeKey).toString(36)}`,
    tag: overrideTag,
    fromStopId: edges[0].fromStopId,
    toStopId: edges[edges.length - 1].toStopId,
    totalDurationMins,
    totalWalkMins,
    totalFare,
    janmitraFare,
    transfers,
    legs,
    departureInMins: firstDepartureMins,
    arrivalTimeLabel: formatTimeAfterMins(nowDate, firstDepartureMins + totalDurationMins),
    overallCrowd: maxCrowd,
    weatherNote: prefs.weatherSafe
      ? hasAllShaded && !hasWaterlogging
        ? 'AC coaches · Shaded shelters · Dry corridor'
        : hasWaterlogging
          ? 'Passes Anjali/low-lying zone — expect waterlogging'
          : 'Partial non-AC or open shelter segment'
      : undefined,
    safetyScoreNote: prefs.safeNight
      ? allWellLit
        ? 'Well-lit major corridors & active bays'
        : 'Includes dimmer roadside stop after 9 PM'
      : prefs.accessible
        ? allAccessible
          ? 'Low-floor buses & accessible bays'
          : 'Includes standard high-floor bus step'
        : undefined,
    isDelayedRescueCandidate: transfers > 0,
    transferBufferMins,
  };
}

function computePenalty(it: JourneyItinerary, prefs: RoutingPreferences): number {
  let score = it.totalDurationMins;

  if (prefs.sort === 'cheapest') {
    score = it.totalFare * 3 + it.totalDurationMins * 0.5;
  } else if (prefs.sort === 'least_walk') {
    score = it.totalWalkMins * 6 + it.totalDurationMins * 0.7 + it.transfers * 5;
  } else {
    // Fastest still lightly discourages unnecessary transfers
    score = it.totalDurationMins + it.transfers * 4 + it.totalWalkMins * 0.6;
  }

  if (prefs.weatherSafe) {
    for (const leg of it.legs) {
      if (leg.type === 'WALK') {
        score += leg.durationMins * (leg.isShaded ? 1.5 : 4.5);
      } else {
        if (!leg.isAC) score += 16;
        if (!STOP_MAP[leg.fromStopId]?.hasShadedShelter) score += 6;
        if (leg.stopIds.some((id) => STOP_MAP[id]?.waterloggingRisk)) score += 12;
      }
    }
  }

  if (prefs.accessible) {
    score += it.totalWalkMins * 3;
    for (const leg of it.legs) {
      if (leg.type !== 'WALK') {
        if (!leg.isLowFloor) score += 22;
        if (!STOP_MAP[leg.fromStopId]?.isAccessible) score += 10;
        if (!STOP_MAP[leg.toStopId]?.isAccessible) score += 10;
      }
    }
  }

  if (prefs.safeNight) {
    for (const leg of it.legs) {
      if (leg.type === 'WALK') {
        score += leg.isWellLit ? 3 : 20;
      } else {
        const route = leg.routeId ? ROUTE_MAP[leg.routeId] : undefined;
        if (route && !route.isLateNightSafe) score += 15;
        if (!STOP_MAP[leg.fromStopId]?.isWellLit) score += 14;
        if (!STOP_MAP[leg.toStopId]?.isWellLit) score += 14;
      }
    }
  }

  return score;
}

/**
 * Find up to 4 diverse multimodal BRTS + AMTS journeys between two stops.
 * Guarantees at least one distinct backup route when a transfer exists so the
 * Missed Connection Rescue Router can always offer an actionable switch.
 */
export function findJourneys(
  fromStopId: string,
  toStopId: string,
  prefs: RoutingPreferences,
  nowDate: Date = new Date('2026-12-27T09:15:00'),
  avoidHubStopId?: string,
): JourneyItinerary[] {
  if (!fromStopId || !toStopId || fromStopId === toStopId) return [];
  if (!STOP_MAP[fromStopId] || !STOP_MAP[toStopId]) return [];

  const candidates: GraphEdge[][] = [];

  // 0-transfer (direct ride)
  const edges0 = ADJACENCY.get(fromStopId) || [];
  for (const e1 of edges0) {
    if (e1.type === 'RIDE' && e1.toStopId === toStopId) {
      candidates.push([e1]);
    }
  }

  // 1-leg hop (ride+ride, walk+ride, ride+walk)
  for (const e1 of edges0) {
    if (e1.toStopId === fromStopId) continue;
    if (avoidHubStopId && e1.toStopId === avoidHubStopId && e1.toStopId !== toStopId) continue;

    const edges1 = ADJACENCY.get(e1.toStopId) || [];
    for (const e2 of edges1) {
      if (e2.toStopId !== toStopId) continue;
      if (e1.type === 'WALK' && e2.type === 'WALK') continue;
      if (e1.type === 'RIDE' && e2.type === 'RIDE' && e1.route.id === e2.route.id) continue;
      candidates.push([e1, e2]);
    }
  }

  // 2-transfer (max 3 edges, strictly avoiding loops)
  if (candidates.length < 18) {
    for (const e1 of edges0) {
      if (e1.toStopId === fromStopId || e1.toStopId === toStopId) continue;
      if (avoidHubStopId && e1.toStopId === avoidHubStopId) continue;
      // Only consider reasonable intermediate hubs or direct first legs
      const e1Dest = STOP_MAP[e1.toStopId];
      if (!e1Dest?.isHub && e1.type === 'RIDE') continue;

      const edges1 = ADJACENCY.get(e1.toStopId) || [];
      for (const e2 of edges1) {
        if (e2.toStopId === fromStopId || e2.toStopId === e1.toStopId || e2.toStopId === toStopId) continue;
        if (avoidHubStopId && e2.toStopId === avoidHubStopId) continue;
        if (e1.type === 'WALK' && e2.type === 'WALK') continue;
        if (e1.type === 'RIDE' && e2.type === 'RIDE' && e1.route.id === e2.route.id) continue;

        const edges2 = ADJACENCY.get(e2.toStopId) || [];
        for (const e3 of edges2) {
          if (e3.toStopId !== toStopId) continue;
          if (e2.type === 'WALK' && e3.type === 'WALK') continue;
          if (e2.type === 'RIDE' && e3.type === 'RIDE' && e2.route.id === e3.route.id) continue;
          if (e1.type === 'RIDE' && e3.type === 'RIDE' && e1.route.id === e3.route.id) continue;
          candidates.push([e1, e2, e3]);
        }
      }
    }
  }

  // Deduplicate by route signature and keep the lowest-penalty variant per signature
  const bestBySig = new Map<string, JourneyItinerary>();
  candidates.forEach((edgeList, idx) => {
    const sig = edgeList
      .map((e) => (e.type === 'WALK' ? `W` : e.route.id))
      .join('>');
    const it = buildItineraryFromEdges(edgeList, prefs, nowDate, idx);
    const prev = bestBySig.get(sig);
    if (!prev || computePenalty(it, prefs) < computePenalty(prev, prefs)) {
      bestBySig.set(sig, it);
    }
  });

  const sorted = Array.from(bestBySig.values()).sort((a, b) => computePenalty(a, prefs) - computePenalty(b, prefs));

  const top = sorted.slice(0, 4);
  if (top.length > 0) {
    if (avoidHubStopId) {
      top[0].tag = 'Backup Route';
    } else if (prefs.weatherSafe) {
      top[0].tag = 'Weather-Safe';
    } else if (prefs.accessible) {
      top[0].tag = 'Accessible';
    } else if (prefs.safeNight) {
      top[0].tag = 'Safe Night';
    } else if (prefs.sort === 'cheapest') {
      top[0].tag = 'Cheapest';
    } else if (prefs.sort === 'least_walk') {
      top[0].tag = 'Least Walking';
    } else {
      top[0].tag = 'Fastest';
    }
  }

  // Tag one distinct cheaper or least-walk option if available
  if (top.length > 1 && !avoidHubStopId) {
    const cheapestIdx = top.reduce((best, item, idx) => (item.totalFare < top[best].totalFare ? idx : best), 0);
    if (cheapestIdx > 0 && !top[cheapestIdx].tag) {
      top[cheapestIdx].tag = 'Cheapest';
    }
    const leastWalkIdx = top.reduce((best, item, idx) => (item.totalWalkMins < top[best].totalWalkMins ? idx : best), 0);
    if (leastWalkIdx > 0 && !top[leastWalkIdx].tag) {
      top[leastWalkIdx].tag = 'Least Walking';
    }
  }

  return top;
}

/** Find a backup route that avoids the given transfer hub for Missed Connection Rescue */
export function findBackupRoute(
  primary: JourneyItinerary,
  prefs: RoutingPreferences,
  nowDate: Date = new Date('2026-12-27T09:15:00'),
): JourneyItinerary | null {
  const firstBusLeg = primary.legs.find((l) => l.type !== 'WALK');
  const hubToAvoid = firstBusLeg?.toStopId && firstBusLeg.toStopId !== primary.toStopId ? firstBusLeg.toStopId : undefined;

  const alt = findJourneys(primary.fromStopId, primary.toStopId, prefs, nowDate, hubToAvoid);
  const different = alt.find((it) => it.legs.map((l) => l.routeId).join(',') !== primary.legs.map((l) => l.routeId).join(','));
  if (different) {
    return { ...different, tag: 'Backup Route' };
  }

  const all = findJourneys(primary.fromStopId, primary.toStopId, prefs, nowDate);
  const fallback = all.find((it) => it.legs.map((l) => l.routeId).join(',') !== primary.legs.map((l) => l.routeId).join(','));
  return fallback ? { ...fallback, tag: 'Backup Route' } : null;
}

/** Generate live upcoming departures for a specific stop */
export function getUpcomingDepartures(
  stopId: string,
  nowDate: Date = new Date(),
  networkFilter: 'ALL' | NetworkType = 'ALL',
  weatherSafe = false,
): UpcomingDeparture[] {
  const hour = nowDate.getHours();
  const isPeak = (hour >= 8 && hour <= 11) || (hour >= 17 && hour <= 20);
  const minuteSeed = nowDate.getMinutes();

  const list: UpcomingDeparture[] = [];

  for (const route of ROUTES) {
    if (networkFilter !== 'ALL' && route.network !== networkFilter) continue;
    const stopIndex = route.stops.findIndex((s) => s.stopId === stopId);
    if (stopIndex === -1) continue;

    const timing = route.stops[stopIndex];
    const freq = isPeak ? route.frequencyMinsPeak : route.frequencyMinsOffPeak;

    // Pick terminal direction that isn't the current stop
    const destId = stopIndex === route.stops.length - 1 ? route.fromStopId : route.toStopId;
    const destStop = STOP_MAP[destId];
    if (!destStop) continue;

    const offset = deterministicHash(`${route.id}_${stopId}`) % freq;
    const etaMins = Math.max(1, ((freq - ((minuteSeed + offset) % freq)) % freq) || freq);
    const nextEtaMins = etaMins + freq;
    const crowd = estimateCrowdLevel(route, hour, etaMins, nextEtaMins, weatherSafe, stopId);
    const status: UpcomingDeparture['status'] =
      etaMins <= 2 ? 'Approaching' : stopId === 'anjali' && route.network === 'BRTS' ? 'Slight Delay' : 'On Time';

    list.push({
      routeId: route.id,
      routeCode: route.code,
      network: route.network,
      destination: destStop.name,
      destinationGu: destStop.nameGu,
      destinationHi: destStop.nameHi,
      etaMins,
      nextEtaMins,
      isAC: route.isAC,
      isLowFloor: route.isLowFloor,
      platform: timing.platform,
      side: timing.side,
      crowd,
      status,
      fareFromHere: route.baseFare + (route.isAC ? 5 : 0),
    });
  }

  return list.sort((a, b) => a.etaMins - b.etaMins);
}

/** Smart Pass & Monthly Savings Calculator */
export function calculateFareComparison(params: {
  singleCashFare: number;
  singleJanmitraFare: number;
  daysPerWeek: number;
  tripsPerDay: number;
  riderType: RiderType;
  usesBRTS: boolean;
  usesAMTS: boolean;
}): FareCalculationResult {
  const { singleCashFare, singleJanmitraFare, daysPerWeek, tripsPerDay, riderType, usesBRTS, usesAMTS } = params;
  const monthlyTrips = Math.max(1, Math.round(daysPerWeek * 4.33 * tripsPerDay));

  const riderMultiplier =
    riderType === 'student' ? 0.45 : riderType === 'senior' ? 0.6 : riderType === 'divyang' ? 0.25 : 1.0;

  const adjustedCashPerTrip = Math.max(3, Math.round(singleCashFare * (riderType === 'general' ? 1 : 0.85)));
  const adjustedJanmitraPerTrip = Math.max(3, Math.round(singleJanmitraFare * (riderType === 'general' ? 1 : 0.8)));

  const monthlyCashTotal = monthlyTrips * adjustedCashPerTrip;
  const monthlyJanmitraTotal = monthlyTrips * adjustedJanmitraPerTrip;

  // Realistic Ahmedabad civic pass tariffs (INR/month)
  const amtsPassCost = Math.round(600 * riderMultiplier);
  const brtsPassCost = Math.round(900 * riderMultiplier);
  const unifiedPassCost = Math.round(1250 * riderMultiplier);

  const options: Array<{
    key: FareCalculationResult['bestOption'];
    label: string;
    cost: number;
  }> = [
    { key: 'cash', label: 'Pay-per-ride Cash / QR', cost: monthlyCashTotal },
    { key: 'janmitra', label: 'Janmitra Smart Card', cost: monthlyJanmitraTotal },
  ];

  if (usesAMTS && !usesBRTS) {
    options.push({ key: 'amts_pass', label: 'AMTS Monthly Pass', cost: amtsPassCost });
  } else if (usesBRTS && !usesAMTS) {
    options.push({ key: 'brts_pass', label: 'Janmarg BRTS Monthly Pass', cost: brtsPassCost });
  } else {
    options.push({ key: 'amts_pass', label: 'AMTS Monthly Pass (feeder)', cost: amtsPassCost + Math.round(monthlyJanmitraTotal * 0.45) });
    options.push({ key: 'brts_pass', label: 'BRTS Monthly Pass (trunk)', cost: brtsPassCost + Math.round(monthlyJanmitraTotal * 0.35) });
    options.push({ key: 'unified_pass', label: 'Unified BRTS + AMTS Commuter Pass', cost: unifiedPassCost });
  }

  options.sort((a, b) => a.cost - b.cost);
  const winner = options[0];
  const monthlySavingsVsCash = Math.max(0, monthlyCashTotal - winner.cost);

  const breakdownNote =
    winner.key === 'unified_pass'
      ? `Covers unlimited BRTS & AMTS rides across ${monthlyTrips} monthly trips.`
      : winner.key === 'janmitra'
        ? `At ${monthlyTrips} trips/month, tap-and-go Janmitra beats monthly passes.`
        : winner.key === 'brts_pass'
          ? `Best for frequent Janmarg corridor commuters (${daysPerWeek} days/wk).`
          : winner.key === 'amts_pass'
            ? `Lowest cost for daily AMTS feeder travel (${monthlyTrips} trips/month).`
            : `Single tickets remain lowest for occasional travel.`;

  return {
    singleCashFare: adjustedCashPerTrip,
    singleJanmitraFare: adjustedJanmitraPerTrip,
    monthlyTrips,
    monthlyCashTotal,
    monthlyJanmitraTotal,
    amtsPassCost,
    brtsPassCost,
    unifiedPassCost,
    bestOption: winner.key,
    bestOptionLabel: winner.label,
    bestMonthlyCost: winner.cost,
    monthlySavingsVsCash,
    breakdownNote,
  };
}
