import type { WalkTransfer } from '../types/transit';

export interface MultimodalRoute {
  id: string;
  code: string;
  network: 'BRTS' | 'AMTS' | 'METRO';
  name: string;
  frequencyMinsPeak: number;
  frequencyMinsOffPeak: number;
  isAC: boolean;
  isLowFloor: boolean;
  firstBus: string;
  lastBus: string;
  baseFare: number;
  maxFare: number;
  stops: Array<{ stopId: string; minutesFromStart: number }>;
}

export interface MultimodalStopMeta {
  id: string;
  name: string;
  lat: number;
  lng: number;
}

export const METRO_STOP_META: Record<string, MultimodalStopMeta> = {
  old_high_court: { id: 'old_high_court', name: 'Old High Court Metro', lat: 23.0355, lng: 72.5702 },
  thaltej_gam: { id: 'thaltej_gam', name: 'Thaltej Gam Metro', lat: 23.0504, lng: 72.5025 },
  apparel_park: { id: 'apparel_park', name: 'Apparel Park Metro', lat: 23.0235, lng: 72.6122 },
  vastral_gam: { id: 'vastral_gam', name: 'Vastral Gam Metro', lat: 23.0029, lng: 72.6717 },
  rakhial: { id: 'rakhial', name: 'Rakhial Metro', lat: 23.0211, lng: 72.6203 },
  vadaj: { id: 'vadaj', name: 'Vadaj Metro', lat: 23.0558, lng: 72.5702 },
  usmanpura: { id: 'usmanpura', name: 'Usmanpura Metro', lat: 23.0488, lng: 72.5701 },
};

/** Sample Ahmedabad Metro corridors interconnecting with BRTS & AMTS hubs */
export const METRO_ROUTES: MultimodalRoute[] = [
  {
    id: 'metro_red',
    code: 'M-Red',
    network: 'METRO',
    name: 'Motera – Old High Court – APMC Vasna (Metro Red Line)',
    frequencyMinsPeak: 8,
    frequencyMinsOffPeak: 12,
    isAC: true,
    isLowFloor: true,
    firstBus: '06:20',
    lastBus: '22:30',
    baseFare: 5,
    maxFare: 20,
    stops: [
      { stopId: 'motera', minutesFromStart: 0 },
      { stopId: 'sabarmati', minutesFromStart: 4 },
      { stopId: 'ranip', minutesFromStart: 8 },
      { stopId: 'vadaj', minutesFromStart: 11 },
      { stopId: 'usmanpura', minutesFromStart: 13 },
      { stopId: 'old_high_court', minutesFromStart: 16 },
      { stopId: 'paldi', minutesFromStart: 21 },
      { stopId: 'vasna', minutesFromStart: 26 },
    ],
  },
  {
    id: 'metro_blue',
    code: 'M-Blue',
    network: 'METRO',
    name: 'Vastral Gam – Kalupur – Old High Court – Thaltej (Metro Blue Line)',
    frequencyMinsPeak: 8,
    frequencyMinsOffPeak: 12,
    isAC: true,
    isLowFloor: true,
    firstBus: '06:20',
    lastBus: '22:30',
    baseFare: 5,
    maxFare: 25,
    stops: [
      { stopId: 'vastral_gam', minutesFromStart: 0 },
      { stopId: 'rakhial', minutesFromStart: 9 },
      { stopId: 'apparel_park', minutesFromStart: 11 },
      { stopId: 'kalupur', minutesFromStart: 15 },
      { stopId: 'old_high_court', minutesFromStart: 22 },
      { stopId: 'navrangpura', minutesFromStart: 25 },
      { stopId: 'thaltej_gam', minutesFromStart: 33 },
    ],
  },
];

/** Pedestrian transfer links connecting Metro stations to BRTS & AMTS stops */
export const MULTIMODAL_WALK_TRANSFERS: WalkTransfer[] = [
  { fromStopId: 'old_high_court', toStopId: 'income_tax', distanceMeters: 240, walkMins: 3, isShaded: true, isWellLit: true },
  { fromStopId: 'old_high_court', toStopId: 'navrangpura', distanceMeters: 420, walkMins: 5, isShaded: true, isWellLit: true },
  { fromStopId: 'ranip', toStopId: 'rto', distanceMeters: 450, walkMins: 5, isShaded: true, isWellLit: true },
  { fromStopId: 'thaltej_gam', toStopId: 'iskcon', distanceMeters: 740, walkMins: 9, isShaded: false, isWellLit: true },
  { fromStopId: 'thaltej_gam', toStopId: 'sola_bhagwat', distanceMeters: 680, walkMins: 8, isShaded: true, isWellLit: true },
  { fromStopId: 'vasna', toStopId: 'anjali', distanceMeters: 350, walkMins: 4, isShaded: true, isWellLit: true },
  { fromStopId: 'rakhial', toStopId: 'ctm', distanceMeters: 580, walkMins: 7, isShaded: false, isWellLit: true },
  { fromStopId: 'apparel_park', toStopId: 'kankaria', distanceMeters: 590, walkMins: 7, isShaded: true, isWellLit: true },
  { fromStopId: 'vadaj', toStopId: 'rto', distanceMeters: 510, walkMins: 6, isShaded: true, isWellLit: true },
  { fromStopId: 'usmanpura', toStopId: 'income_tax', distanceMeters: 430, walkMins: 5, isShaded: true, isWellLit: true },
];
