import type {
  BarrierReport,
  CrowdReport,
  NextBusStoreData,
  ServiceAlert,
  Station,
  TimetableTrip,
} from '../types/nextbus';

/**
 * Single sample corridor: Ahmedabad BRTS Route 1 (RTO Circle <-> Maninagar)
 * All timetables, delays, crowd reports, and fares are SAMPLE/SIMULATED values
 * for a college project demonstration. Not an official BRTS website.
 */
export const SAMPLE_ROUTE_CODE = '1';
export const SAMPLE_ROUTE_NAME = 'BRTS Route 1 (Sample): RTO Circle ↔ Maninagar';

export const STATIONS: Station[] = [
  {
    id: 'rto',
    order: 0,
    name: 'RTO Circle',
    nameHi: 'आर.टी.ओ. सर्कल',
    nameGu: 'આર.ટી.ઓ. સર્કલ',
    lat: 23.0604,
    lng: 72.58,
    landmark: 'Subhash Bridge Junction',
    walkFromEntranceMins: 3,
    hasRamp: true,
    hasElevator: true,
    hasStairsOnlyBridge: false,
    hasTactilePaving: true,
    hasShadedShelter: true,
    isWellLit: true,
    accessibilityNote: 'Step-free ramp + working lift from east gate.',
    lastMileAutoFare: '₹20–₹30',
    lastMileNote: 'Shared autos to Sabarmati & Ranip outside Gate 1.',
  },
  {
    id: 'ranip',
    order: 1,
    name: 'Ranip',
    nameHi: 'राणीप',
    nameGu: 'રાણીપ',
    lat: 23.0748,
    lng: 72.572,
    landmark: 'Ranip Metro / GSRTC',
    walkFromEntranceMins: 4,
    hasRamp: true,
    hasElevator: true,
    hasStairsOnlyBridge: false,
    hasTactilePaving: true,
    hasShadedShelter: true,
    isWellLit: true,
    accessibilityNote: 'Ramp access available; metro skywalk has lift.',
    lastMileAutoFare: '₹15–₹25',
    lastMileNote: '3 min walk to Ranip Metro entrance.',
  },
  {
    id: 'shivranjani',
    order: 2,
    name: 'Shivranjani',
    nameHi: 'शिवरंजनी',
    nameGu: 'શિવરંજની',
    lat: 23.0241,
    lng: 72.5322,
    landmark: '132ft Ring Road / Satellite',
    walkFromEntranceMins: 5,
    hasRamp: true,
    hasElevator: false,
    hasStairsOnlyBridge: true,
    hasTactilePaving: true,
    hasShadedShelter: true,
    isWellLit: true,
    accessibilityNote: 'Footbridge uses stairs; use street-level zebra crossing for step-free ramp.',
    lastMileAutoFare: '₹20–₹40',
    lastMileNote: 'Autos available toward Satellite & Prahladnagar.',
  },
  {
    id: 'nehrunagar',
    order: 3,
    name: 'Nehrunagar',
    nameHi: 'नेहरूनगर',
    nameGu: 'નેહરુનગર',
    lat: 23.0218,
    lng: 72.5446,
    landmark: 'Nehrunagar Circle / College Rd',
    walkFromEntranceMins: 3,
    hasRamp: true,
    hasElevator: true,
    hasStairsOnlyBridge: false,
    hasTactilePaving: true,
    hasShadedShelter: true,
    isWellLit: true,
    accessibilityNote: 'Wide level-boarding ramp; covered waiting bay.',
    lastMileAutoFare: '₹15–₹25',
    lastMileNote: 'Frequent e-rickshaws to Ambawadi & University area.',
  },
  {
    id: 'anjali',
    order: 4,
    name: 'Anjali Cross Road',
    nameHi: 'अंजलि चौराहा',
    nameGu: 'અંજલી ચાર રસ્તા',
    lat: 23.0038,
    lng: 72.56,
    landmark: 'Anjali Underpass',
    walkFromEntranceMins: 6,
    hasRamp: false,
    hasElevator: false,
    hasStairsOnlyBridge: true,
    hasTactilePaving: false,
    hasShadedShelter: true,
    isWellLit: true,
    accessibilityNote: 'West footbridge has stairs only; ramp temporarily blocked during repair (sample alert).',
    lastMileAutoFare: '₹20–₹35',
    lastMileNote: 'Auto stand near Paldi side exit; avoid underpass in heavy rain.',
  },
  {
    id: 'geeta_mandir',
    order: 5,
    name: 'Geeta Mandir',
    nameHi: 'गीता मंदिर',
    nameGu: 'ગીતા મંદિર',
    lat: 23.0124,
    lng: 72.5919,
    landmark: 'GSRTC Central Bus Port',
    walkFromEntranceMins: 4,
    hasRamp: true,
    hasElevator: true,
    hasStairsOnlyBridge: false,
    hasTactilePaving: true,
    hasShadedShelter: true,
    isWellLit: true,
    accessibilityNote: 'Fully accessible hub with lift and level platform doors.',
    lastMileAutoFare: '₹15–₹30',
    lastMileNote: 'Direct covered walk to GSRTC intercity bus bays.',
  },
  {
    id: 'kankaria',
    order: 6,
    name: 'Kankaria Lake',
    nameHi: 'कांकरिया तालाब',
    nameGu: 'કાંકરિયા તળાવ',
    lat: 23.0063,
    lng: 72.6012,
    landmark: 'Gate 1 / Zoo Road',
    walkFromEntranceMins: 3,
    hasRamp: true,
    hasElevator: false,
    hasStairsOnlyBridge: false,
    hasTactilePaving: true,
    hasShadedShelter: true,
    isWellLit: true,
    accessibilityNote: 'Gentle street-level ramp directly beside signal.',
    lastMileAutoFare: '₹10–₹20',
    lastMileNote: '3 min walk to Kankaria Lakefront Gate 1.',
  },
  {
    id: 'maninagar',
    order: 7,
    name: 'Maninagar',
    nameHi: 'मणिनगर',
    nameGu: 'મણિનગર',
    lat: 22.9963,
    lng: 72.6033,
    landmark: 'Maninagar Railway Station',
    walkFromEntranceMins: 3,
    hasRamp: true,
    hasElevator: true,
    hasStairsOnlyBridge: false,
    hasTactilePaving: true,
    hasShadedShelter: true,
    isWellLit: true,
    accessibilityNote: 'Full wheelchair ramp, wide doors, and tactile floor tiles.',
    lastMileAutoFare: '₹15–₹25',
    lastMileNote: 'Shared autos to CTM & Isanpur outside railway exit.',
  },
];

export const STATION_MAP: Record<string, Station> = Object.fromEntries(
  STATIONS.map((s) => [s.id, s]),
);

/** Travel minutes between consecutive stops along Sample BRTS Route 1 */
export const SEGMENT_MINUTES: number[] = [
  5, // rto <-> ranip
  12, // ranip <-> shivranjani
  4, // shivranjani <-> nehrunagar
  6, // nehrunagar <-> anjali
  8, // anjali <-> geeta_mandir
  4, // geeta_mandir <-> kankaria
  4, // kankaria <-> maninagar
];

export function getStationName(station: Station, lang: 'en' | 'hi' | 'gu'): string {
  if (lang === 'hi') return station.nameHi;
  if (lang === 'gu') return station.nameGu;
  return station.name;
}

/** Generate clean sample timetable covering 06:30 to 22:30 in both directions */
function buildSampleTimetable(): TimetableTrip[] {
  const trips: TimetableTrip[] = [];
  const morningTimes = [
    '07:30', '07:45', '08:00', '08:12', '08:25', '08:38', '08:50', '09:02',
    '09:15', '09:28', '09:42', '10:00', '10:20', '10:45', '11:15', '11:45',
    '12:15', '12:45', '13:15', '13:45', '14:15', '14:45', '15:15', '15:45',
    '16:15', '16:40', '17:00', '17:20', '17:40', '18:00', '18:20', '18:45',
    '19:15', '19:45', '20:15', '20:45', '21:15', '21:45', '22:15',
  ];

  morningTimes.forEach((time, idx) => {
    const isExpress = idx % 4 === 1;
    const delayMins = idx % 5 === 2 ? 4 : idx === 6 ? 6 : 0;
    trips.push({
      id: `south_${idx + 1}`,
      routeCode: isExpress ? '1E' : '1',
      label: isExpress ? 'Express AC' : 'Regular AC',
      direction: 'south',
      startTime: time,
      delayMins,
      isAC: true,
      isLowFloor: idx % 3 !== 0 || true,
      isExpress,
      active: true,
    });
    trips.push({
      id: `north_${idx + 1}`,
      routeCode: isExpress ? '1E' : '1',
      label: isExpress ? 'Express AC' : 'Regular AC',
      direction: 'north',
      startTime: time,
      delayMins: idx % 6 === 3 ? 5 : 0,
      isAC: idx % 5 !== 4,
      isLowFloor: true,
      isExpress,
      active: true,
    });
  });

  return trips;
}

const SAMPLE_ALERTS: ServiceAlert[] = [
  {
    id: 'al_anjali_ramp',
    severity: 'warning',
    title: 'Ramp repair at Anjali Cross Road (Sample)',
    message: 'West ramp is partially blocked for surface repair. Wheelchair riders should use Nehrunagar or Geeta Mandir stations.',
    stationId: 'anjali',
    createdAt: new Date(Date.now() - 45 * 60_000).toISOString(),
  },
  {
    id: 'al_peak_crowd',
    severity: 'info',
    title: 'College rush 8:30–10:00 AM (Sample)',
    message: 'Higher boarding demand expected near Nehrunagar and Shivranjani. Allow 10 extra minutes for exams.',
    stationId: 'nehrunagar',
    createdAt: new Date(Date.now() - 120 * 60_000).toISOString(),
  },
];

/**
 * Sample crowd reports:
 * - Nehrunagar (hour 9): 6 reports -> 50% left-behind (shows percentage!)
 * - Shivranjani (hour 9): 5 reports -> 40% left-behind (shows percentage!)
 * - RTO Circle (hour 9): 4 reports -> 25% left-behind (shows percentage!)
 * - Geeta Mandir (hour 9): 4 reports -> 0% left-behind (shows low chance!)
 * - Kankaria / Ranip / Maninagar / Anjali: 0–2 reports -> intentionally shows "Not enough data"!
 */
const SAMPLE_CROWD_REPORTS: CrowdReport[] = [
  { id: 'cr1', stationId: 'nehrunagar', hourOfDay: 9, outcome: 'left_behind', createdAt: '2026-12-28T03:30:00.000Z' },
  { id: 'cr2', stationId: 'nehrunagar', hourOfDay: 9, outcome: 'left_behind', createdAt: '2026-12-28T03:35:00.000Z' },
  { id: 'cr3', stationId: 'nehrunagar', hourOfDay: 9, outcome: 'left_behind', createdAt: '2026-12-28T03:40:00.000Z' },
  { id: 'cr4', stationId: 'nehrunagar', hourOfDay: 9, outcome: 'standing', createdAt: '2026-12-28T03:42:00.000Z' },
  { id: 'cr5', stationId: 'nehrunagar', hourOfDay: 9, outcome: 'standing', createdAt: '2026-12-28T03:48:00.000Z' },
  { id: 'cr6', stationId: 'nehrunagar', hourOfDay: 9, outcome: 'easy', createdAt: '2026-12-28T03:50:00.000Z' },

  { id: 'cr7', stationId: 'shivranjani', hourOfDay: 9, outcome: 'left_behind', createdAt: '2026-12-28T03:31:00.000Z' },
  { id: 'cr8', stationId: 'shivranjani', hourOfDay: 9, outcome: 'left_behind', createdAt: '2026-12-28T03:36:00.000Z' },
  { id: 'cr9', stationId: 'shivranjani', hourOfDay: 9, outcome: 'standing', createdAt: '2026-12-28T03:41:00.000Z' },
  { id: 'cr10', stationId: 'shivranjani', hourOfDay: 9, outcome: 'easy', createdAt: '2026-12-28T03:46:00.000Z' },
  { id: 'cr11', stationId: 'shivranjani', hourOfDay: 9, outcome: 'easy', createdAt: '2026-12-28T03:52:00.000Z' },

  { id: 'cr12', stationId: 'rto', hourOfDay: 9, outcome: 'left_behind', createdAt: '2026-12-28T03:33:00.000Z' },
  { id: 'cr13', stationId: 'rto', hourOfDay: 9, outcome: 'standing', createdAt: '2026-12-28T03:39:00.000Z' },
  { id: 'cr14', stationId: 'rto', hourOfDay: 9, outcome: 'easy', createdAt: '2026-12-28T03:45:00.000Z' },
  { id: 'cr15', stationId: 'rto', hourOfDay: 9, outcome: 'easy', createdAt: '2026-12-28T03:51:00.000Z' },

  { id: 'cr16', stationId: 'geeta_mandir', hourOfDay: 9, outcome: 'easy', createdAt: '2026-12-28T03:34:00.000Z' },
  { id: 'cr17', stationId: 'geeta_mandir', hourOfDay: 9, outcome: 'easy', createdAt: '2026-12-28T03:38:00.000Z' },
  { id: 'cr18', stationId: 'geeta_mandir', hourOfDay: 9, outcome: 'standing', createdAt: '2026-12-28T03:43:00.000Z' },
  { id: 'cr19', stationId: 'geeta_mandir', hourOfDay: 9, outcome: 'easy', createdAt: '2026-12-28T03:49:00.000Z' },

  // Evening rush sample for Shivranjani & Nehrunagar
  { id: 'cr20', stationId: 'nehrunagar', hourOfDay: 18, outcome: 'left_behind', createdAt: '2026-12-28T12:30:00.000Z' },
  { id: 'cr21', stationId: 'nehrunagar', hourOfDay: 18, outcome: 'left_behind', createdAt: '2026-12-28T12:35:00.000Z' },
  { id: 'cr22', stationId: 'nehrunagar', hourOfDay: 18, outcome: 'standing', createdAt: '2026-12-28T12:40:00.000Z' },

  // Deliberately only 1 report for Anjali so UI demonstrates "Not enough data"
  { id: 'cr23', stationId: 'anjali', hourOfDay: 9, outcome: 'standing', createdAt: '2026-12-28T03:44:00.000Z' },
];

const SAMPLE_BARRIER_REPORTS: BarrierReport[] = [
  {
    id: 'br_sample_1',
    stationId: 'anjali',
    category: 'broken_ramp',
    severity: 'high',
    title: 'Cracked concrete curb at west ramp (Sample)',
    description: 'Wheelchair approach slope has loose tiles near the ticket gate making entry difficult.',
    suggestedAction: 'Patch concrete edge and place temporary metal ramp plate.',
    hasPhoto: false,
    createdAt: new Date(Date.now() - 6 * 3600_000).toISOString(),
    status: 'acknowledged',
  },
];

export function createInitialSeedStore(): NextBusStoreData {
  return {
    routeName: SAMPLE_ROUTE_NAME,
    isSampleData: true,
    timetable: buildSampleTimetable(),
    alerts: SAMPLE_ALERTS,
    crowdReports: SAMPLE_CROWD_REPORTS,
    barrierReports: SAMPLE_BARRIER_REPORTS,
    updatedAt: new Date().toISOString(),
  };
}
