export type Lang = 'en' | 'hi' | 'gu';

export type PageId =
  | 'plan'
  | 'voice'
  | 'stations'
  | 'card'
  | 'report'
  | 'safety'
  | 'rewards'
  | 'lostfound'
  | 'history'
  | 'feedback'
  | 'profile'
  | 'admin';

export type RiskLevel = 'safe' | 'tight' | 'late';

export type CrowdReportType = 'easy' | 'standing' | 'left_behind';

export interface Station {
  id: string;
  order: number;
  name: string;
  nameHi: string;
  nameGu: string;
  lat: number;
  lng: number;
  landmark: string;
  walkFromEntranceMins: number;
  hasRamp: boolean;
  hasElevator: boolean;
  hasStairsOnlyBridge: boolean;
  hasTactilePaving: boolean;
  hasShadedShelter: boolean;
  isWellLit: boolean;
  accessibilityNote: string;
  lastMileAutoFare: string;
  lastMileNote: string;
}

export interface TimetableTrip {
  id: string;
  routeCode: string; // e.g., "1" or "1-AC"
  label: string; // e.g., "Regular AC" or "Express"
  direction: 'south' | 'north'; // south = RTO -> Maninagar, north = Maninagar -> RTO
  /** Departure time from the FIRST stop of that direction, formatted HH:MM (24h) */
  startTime: string;
  /** Offset in minutes between each consecutive stop is computed from segment durations + delayMins */
  delayMins: number;
  isAC: boolean;
  isLowFloor: boolean;
  /** Fewer stops or faster priority corridor */
  isExpress: boolean;
  active: boolean;
}

export interface ServiceAlert {
  id: string;
  severity: 'info' | 'warning' | 'disruption';
  title: string;
  message: string;
  stationId?: string;
  createdAt: string;
}

export interface CrowdReport {
  id: string;
  stationId: string;
  hourOfDay: number; // 0-23
  outcome: CrowdReportType;
  createdAt: string;
}

export interface BarrierReport {
  id: string;
  stationId: string;
  category: 'broken_ramp' | 'blocked_path' | 'missing_sign' | 'lighting' | 'elevator_out' | 'other';
  severity: 'low' | 'medium' | 'high';
  title: string;
  description: string;
  suggestedAction: string;
  hasPhoto: boolean;
  photoDataUrl?: string; // small compressed preview thumbnail stored locally for demo only
  createdAt: string;
  status: 'submitted' | 'acknowledged';
}

export interface ComfortPreferences {
  lessWalking: boolean;
  noStairs: boolean;
  preferAC: boolean;
  preferSeats: boolean;
}

export interface LeftBehindForecast {
  status: 'available' | 'estimated';
  level: 'low' | 'moderate' | 'high';
  totalReports: number;
  leftBehindCount: number;
  chancePercent: number | null;
  label: string;
  labelKey?: 'crowdVeryLow' | 'crowdLight' | 'crowdSeatsLikely' | 'crowdModerateEst';
  note: string;
}

export type TransportMode = 'BRTS' | 'AMTS' | 'METRO' | 'WALK';

export type ServiceNetworkBadge = 'BRTS' | 'AMTS' | 'METRO' | 'BRTS + AMTS' | 'Multi-Modal';

export interface TransferPoint {
  stopId: string;
  stopName: string;
  toStopId?: string;
  toStopName?: string;
  fromMode: TransportMode;
  toMode: TransportMode;
  walkMins: number;
  waitMins: number;
  distanceMeters?: number;
  instruction: string;
}

export interface BusRouteLeg {
  network: TransportMode;
  routeCode: string;
  routeName: string;
  fromStopId?: string;
  toStopId?: string;
  fromStopName: string;
  toStopName: string;
  boardTimeDisplay: string;
  arriveTimeDisplay: string;
  travelMins: number;
  fareInr: number;
  isAC: boolean;
  distanceMeters?: number;
  transferWalkMins?: number;
  transferWaitMins?: number;
}

export interface BusOption {
  tripId: string;
  network?: ServiceNetworkBadge;
  modeComboLabel?: string;
  modesUsed?: TransportMode[];
  routeCode: string;
  label: string;
  direction: 'south' | 'north';
  fromStopId: string;
  toStopId: string;
  walkToStationMins: number;
  totalWalkMins?: number;
  /** HH:MM formatted 24h & 12h labels */
  leaveByTime: string; // HH:MM (24h)
  leaveByDisplay: string; // e.g., "9:05"
  leaveByPeriod: string; // "AM" | "PM"
  boardTimeDisplay: string;
  arriveTimeDisplay: string;
  boardMins: number;
  arriveMins: number;
  travelMins: number;
  totalTripMins: number;
  delayMins: number;
  fareInr: number;
  fareBreakdown?: string;
  stopsCount: number;
  isAC: boolean;
  isLowFloor: boolean;
  isExpress: boolean;
  /** Spare minutes relative to rider's arriveBy target (arriveBy - arriveMins) */
  spareMins: number;
  risk: RiskLevel;
  riskLabel: 'Safe' | 'Tight' | 'Likely late';
  forecast: LeftBehindForecast;
  comfortScore: number;
  comfortNotes: string[];
  legs?: BusRouteLeg[];
  transferPoints?: TransferPoint[];
  transferSummary?: string;
  isBestCombo?: boolean;
}

export interface RfidCardState {
  cardId: string; // simulated ID, never a real card number
  balanceInr: number;
  activeTapInStopId: string | null;
  activeTapInTime: string | null;
  history: Array<{
    id: string;
    type: 'ride' | 'topup';
    summary: string;
    amountInr: number;
    balanceAfterInr: number;
    timestamp: string;
  }>;
}

export interface DeadlineGuardianResult {
  understood: boolean;
  targetTime: string | null; // HH:MM 24h
  fromStopId: string | null;
  toStopId: string | null;
  comfortNeeds: Partial<ComfortPreferences>;
  needsClarification: boolean;
  clarificationQuestion: string | null;
  summary: string;
  source: 'ai';
}

export interface BarrierDraftResult {
  title: string;
  category: BarrierReport['category'];
  severity: BarrierReport['severity'];
  description: string;
  suggestedAction: string;
  possibleFaceWarning: boolean;
  stationSuggestionId?: string;
}

export interface NextBusStoreData {
  routeName: string;
  isSampleData: true;
  timetable: TimetableTrip[];
  alerts: ServiceAlert[];
  crowdReports: CrowdReport[];
  barrierReports: BarrierReport[];
  updatedAt: string;
}
