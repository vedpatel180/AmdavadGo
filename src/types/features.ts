export type ServiceType = 'BRTS' | 'AMTS';

export interface EmergencyContact {
  id: string;
  uid: string;
  name: string;
  relationship: string;
  phone: string;
  createdAt: string;
}

export type AlertDeliveryStatus =
  | 'confirmed_firestore'
  | 'pending_local'
  | 'failed_no_contacts';

export interface EmergencyAlertRecord {
  id: string;
  uid: string;
  passengerName: string;
  message: string;
  lat: number | null;
  lng: number | null;
  mapsLink: string | null;
  routeCode?: string;
  busNumber?: string;
  contactCount: number;
  deliveryStatus: AlertDeliveryStatus;
  deliveryNote: string;
  createdAt: string;
}

export interface IncidentReport {
  id: string;
  uid: string;
  category: 'harassment' | 'reckless_driving' | 'unsafe_stop' | 'medical' | 'theft' | 'other';
  severity: 'low' | 'medium' | 'high';
  serviceType: ServiceType;
  routeCode: string;
  stopName: string;
  description: string;
  createdAt: string;
  status: 'submitted' | 'reviewed';
  syncStatus: 'synced' | 'local';
}

export interface LiveLocationShareState {
  active: boolean;
  uid: string;
  lat: number | null;
  lng: number | null;
  updatedAt: string | null;
  channel: 'rtdb' | 'local_preview';
  error?: string;
}

export interface RewardConfig {
  pointsPerJourney: number;
  pointsPerKm: number;
  milestone10Bonus: number;
  milestone25Bonus: number;
  privateCarKgPerKm: number;
  motorbikeKgPerKm: number;
  publicBusKgPerKm: number;
}

export interface VerifiedJourneyRecord {
  id: string;
  uid: string;
  userName: string;
  serviceType: ServiceType;
  routeCode: string;
  busNumber: string;
  fromStopId: string;
  fromStopName: string;
  toStopId: string;
  toStopName: string;
  journeyDate: string; // YYYY-MM-DD
  journeyTime: string; // HH:MM
  distanceKm: number;
  fareInr: number | null;
  ticketCode: string; // deterministic unique verification code
  verificationMethod: 'rfid_tap_out' | 'qr_ticket' | 'ticket_receipt';
  pointsEarned: number;
  privateCarKg: number;
  publicTransitKg: number;
  carbonSavedKg: number;
  createdAt: string;
}

export interface UserBadge {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
  progressLabel: string;
}

export interface LeaderboardEntry {
  uid: string;
  username: string;
  month: string; // YYYY-MM
  totalJourneys: number;
  greenPoints: number;
  carbonSavedKg: number;
  isCurrentUser?: boolean;
}

export type LostFoundKind = 'lost' | 'found';
export type LostFoundCategory =
  | 'wallet'
  | 'phone'
  | 'bag'
  | 'documents'
  | 'keys'
  | 'electronics'
  | 'other';

export interface LostFoundItem {
  id: string;
  kind: LostFoundKind;
  ownerUid: string;
  ownerDisplayName: string; // safe public label, never email/phone
  itemName: string;
  category: LostFoundCategory;
  description: string;
  photoUrl?: string;
  photoStorageMode?: 'storage' | 'local_preview' | 'none';
  serviceType: ServiceType;
  busNumber: string;
  routeCode: string;
  location: string;
  date: string; // YYYY-MM-DD
  contactPreference: 'in_app_message' | 'station_desk';
  status: 'open' | 'recovered';
  createdAt: string;
}

export interface LostFoundMessage {
  id: string;
  itemId: string;
  senderUid: string;
  senderName: string;
  text: string;
  createdAt: string;
}

export type FeedbackCategory =
  | 'poor_service'
  | 'bus_delay'
  | 'driver_behaviour'
  | 'cleanliness'
  | 'overcrowding'
  | 'stop_maintenance'
  | 'safety'
  | 'other';

export interface FeedbackResponse {
  id: string;
  feedbackId: string;
  responderRole: 'admin';
  message: string;
  createdAt: string;
}

export interface FeedbackEntry {
  id: string;
  uid: string;
  authorName: string;
  serviceType: ServiceType;
  busNumber: string;
  routeCode: string;
  stopName: string;
  rating: 1 | 2 | 3 | 4 | 5;
  category: FeedbackCategory;
  description: string;
  photoUrl?: string;
  createdAt: string;
  response?: FeedbackResponse;
}

export interface FavouriteRoute {
  id: string;
  fromStopId: string;
  toStopId: string;
  label: string;
  createdAt: string;
}

export interface VoiceMatchResult {
  rawText: string;
  lang: 'en' | 'hi' | 'gu';
  intent: 'destination' | 'nearest_stop' | 'route_lookup' | 'unclear';
  matchedStopId?: string;
  matchedStopName?: string;
  matchingRoutes: Array<{
    id: string;
    network: ServiceType;
    code: string;
    name: string;
    frequencyMins: number;
    fareRange: string;
    viaStops: string[];
  }>;
  suggestions: Array<{ id: string; name: string }>;
  spokenResponse: string;
}
