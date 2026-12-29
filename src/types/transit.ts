export type Language = 'en' | 'gu' | 'hi';

export type NetworkType = 'BRTS' | 'AMTS';

export type CrowdLevel = 'low' | 'moderate' | 'packed';

export type RoutingSort = 'fastest' | 'cheapest' | 'least_walk';

export type RiderType = 'general' | 'student' | 'senior' | 'divyang';

export type ActiveTab = 'plan' | 'lines' | 'fares' | 'alerts';

export type MapMode = 'schematic' | 'street';

export type AlertSeverity = 'info' | 'warning' | 'disruption';

export type AlertCategory = 'traffic' | 'event' | 'metro' | 'weather';

export interface Stop {
  id: string;
  name: string;
  nameGu: string;
  nameHi: string;
  zone: 'West' | 'Central' | 'East' | 'North' | 'South';
  lat: number;
  lng: number;
  /** Schematic SVG coordinates in [0..1000, 0..760] viewBox */
  x: number;
  y: number;
  networks: NetworkType[];
  landmark: string;
  hasShadedShelter: boolean;
  isWellLit: boolean;
  isAccessible: boolean;
  waterloggingRisk: boolean;
  isHub?: boolean;
}

export interface RouteStopTiming {
  stopId: string;
  minutesFromStart: number;
  platform: string;
  side: string;
}

export interface TransitRoute {
  id: string;
  code: string; // e.g., "1", "2", "40", "137"
  network: NetworkType;
  name: string;
  fromStopId: string;
  toStopId: string;
  frequencyMinsPeak: number;
  frequencyMinsOffPeak: number;
  isAC: boolean;
  isLowFloor: boolean;
  firstBus: string;
  lastBus: string;
  baseFare: number;
  maxFare: number;
  color: string;
  stops: RouteStopTiming[];
  isLateNightSafe: boolean;
  corridorNote: string;
}

export interface ServiceAlert {
  id: string;
  network: NetworkType | 'ALL';
  category: AlertCategory;
  severity: AlertSeverity;
  title: string;
  titleGu: string;
  titleHi: string;
  description: string;
  descriptionGu: string;
  descriptionHi: string;
  affectedRoutes: string[];
  affectedStopIds: string[];
  alternativeFromStopId: string;
  alternativeToStopId: string;
  alternativeText: string;
  updatedAt: string;
}

export interface WalkTransfer {
  fromStopId: string;
  toStopId: string;
  distanceMeters: number;
  walkMins: number;
  isShaded: boolean;
  isWellLit: boolean;
}

export interface RoutingPreferences {
  weatherSafe: boolean; // Prioritize AC BRTS, shaded shelters, avoid waterlogging
  accessible: boolean; // Low-floor buses, well-lit major stops, shortest walk
  safeNight: boolean; // Well-lit major corridors, safe terminals after 9 PM
  sort: RoutingSort;
}

export interface CrowdInfo {
  level: CrowdLevel;
  dots: 1 | 2 | 3;
  label: string;
  note: string;
}

export interface JourneyLeg {
  type: NetworkType | 'WALK';
  routeId?: string;
  routeCode?: string;
  routeName?: string;
  fromStopId: string;
  toStopId: string;
  stopIds: string[];
  durationMins: number;
  fare: number;
  janmitraFare: number;
  distanceMeters?: number;
  isAC?: boolean;
  isLowFloor?: boolean;
  platform?: string;
  nextBusInMins?: number;
  crowd?: CrowdInfo;
  isShaded?: boolean;
  isWellLit?: boolean;
}

export interface JourneyItinerary {
  id: string;
  tag?: 'Fastest' | 'Cheapest' | 'Least Walking' | 'Weather-Safe' | 'Accessible' | 'Safe Night' | 'Backup Route';
  fromStopId: string;
  toStopId: string;
  totalDurationMins: number;
  totalWalkMins: number;
  totalFare: number;
  janmitraFare: number;
  transfers: number;
  legs: JourneyLeg[];
  departureInMins: number;
  arrivalTimeLabel: string;
  overallCrowd: CrowdInfo;
  safetyScoreNote?: string;
  weatherNote?: string;
  isDelayedRescueCandidate?: boolean;
  transferBufferMins?: number;
}

export interface UpcomingDeparture {
  routeId: string;
  routeCode: string;
  network: NetworkType;
  destination: string;
  destinationGu: string;
  destinationHi: string;
  etaMins: number;
  nextEtaMins: number;
  isAC: boolean;
  isLowFloor: boolean;
  platform: string;
  side: string;
  crowd: CrowdInfo;
  status: 'On Time' | 'Slight Delay' | 'Approaching';
  fareFromHere: number;
}

export interface FareCalculationResult {
  singleCashFare: number;
  singleJanmitraFare: number;
  monthlyTrips: number;
  monthlyCashTotal: number;
  monthlyJanmitraTotal: number;
  amtsPassCost: number;
  brtsPassCost: number;
  unifiedPassCost: number;
  bestOption: 'cash' | 'janmitra' | 'amts_pass' | 'brts_pass' | 'unified_pass';
  bestOptionLabel: string;
  bestMonthlyCost: number;
  monthlySavingsVsCash: number;
  breakdownNote: string;
}

export interface RecentSearch {
  fromStopId: string;
  toStopId: string;
  timestamp: number;
}

export interface SathiSuggestedRoute {
  fromStopId: string;
  toStopId: string;
  fromName: string;
  toName: string;
  summary: string;
  estimatedMins: number;
  estimatedFare: number;
  recommendedLeaveBy?: string;
  modeMix: string;
}

export interface SathiResponse {
  reply: string;
  detectedLanguage: string;
  suggestedRoutes: SathiSuggestedRoute[];
  error?: string;
}

export interface StopScanResult {
  stopName: string;
  matchedStopId?: string;
  networkDetected: string;
  confidence: string;
  buses: Array<{
    routeCode: string;
    network: NetworkType;
    destination: string;
    frequencyMins?: string;
    lastBusTonight: string;
    isAC?: boolean;
  }>;
  accessibilityNote?: string;
  rawSummary: string;
}
