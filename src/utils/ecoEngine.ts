import type {
  LeaderboardEntry,
  RewardConfig,
  ServiceType,
  UserBadge,
  VerifiedJourneyRecord,
} from '../types/features';

export const DEFAULT_REWARD_CONFIG: RewardConfig = {
  pointsPerJourney: 20,
  pointsPerKm: 2,
  milestone10Bonus: 100,
  milestone25Bonus: 250,
  // Documented average emission factors (kg CO2 per passenger-km, estimates only)
  privateCarKgPerKm: 0.192,
  motorbikeKgPerKm: 0.103,
  publicBusKgPerKm: 0.032,
};

export interface EmissionEstimate {
  distanceKm: number;
  privateCarKg: number;
  motorbikeKg: number;
  publicTransitKg: number;
  savedVsCarKg: number;
  savedVsBikeKg: number;
  pointsEarned: number;
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Calculate estimated CO2 emissions saved and green points for a verified BRTS/AMTS journey. */
export function calculateTripEmissions(
  distanceKm: number,
  _serviceType: ServiceType = 'BRTS',
  config: RewardConfig = DEFAULT_REWARD_CONFIG,
): EmissionEstimate {
  const km = Math.max(0.5, Math.min(80, Number.isFinite(distanceKm) ? distanceKm : 1));
  const privateCarKg = round2(km * config.privateCarKgPerKm);
  const motorbikeKg = round2(km * config.motorbikeKgPerKm);
  const publicTransitKg = round2(km * config.publicBusKgPerKm);
  const savedVsCarKg = round2(Math.max(0, privateCarKg - publicTransitKg));
  const savedVsBikeKg = round2(Math.max(0, motorbikeKg - publicTransitKg));
  const pointsEarned = Math.max(
    config.pointsPerJourney,
    Math.round(config.pointsPerJourney + km * config.pointsPerKm),
  );

  return {
    distanceKm: round2(km),
    privateCarKg,
    motorbikeKg,
    publicTransitKg,
    savedVsCarKg,
    savedVsBikeKg,
    pointsEarned,
  };
}

/** Deterministic badge unlock evaluation from verified journeys only. */
export function computeUnlockedBadges(
  totalJourneys: number,
  totalSavedKg: number,
  brtsCount: number,
  amtsCount: number,
): UserBadge[] {
  return [
    {
      id: 'first_ride',
      title: 'First Green Ride',
      description: 'Complete 1 verified BRTS or AMTS journey.',
      unlocked: totalJourneys >= 1,
      progressLabel: `${Math.min(totalJourneys, 1)} / 1`,
    },
    {
      id: 'eco_commuter_5',
      title: 'Steady Commuter',
      description: 'Complete 5 verified public transit journeys.',
      unlocked: totalJourneys >= 5,
      progressLabel: `${Math.min(totalJourneys, 5)} / 5`,
    },
    {
      id: 'milestone_10',
      title: 'Green Ten Club',
      description: 'Complete 10 verified journeys to unlock a milestone badge.',
      unlocked: totalJourneys >= 10,
      progressLabel: `${Math.min(totalJourneys, 10)} / 10`,
    },
    {
      id: 'milestone_25',
      title: 'City Transit Champion',
      description: 'Complete 25 verified journeys for the higher-level badge.',
      unlocked: totalJourneys >= 25,
      progressLabel: `${Math.min(totalJourneys, 25)} / 25`,
    },
    {
      id: 'carbon_10kg',
      title: '10 kg CO₂ Saver',
      description: 'Save at least 10 kg of estimated carbon emissions.',
      unlocked: totalSavedKg >= 10,
      progressLabel: `${round2(Math.min(totalSavedKg, 10))} / 10 kg`,
    },
    {
      id: 'multimodal',
      title: 'BRTS + AMTS Explorer',
      description: 'Complete verified rides on both BRTS and AMTS networks.',
      unlocked: brtsCount >= 1 && amtsCount >= 1,
      progressLabel: `${brtsCount > 0 ? 1 : 0}+${amtsCount > 0 ? 1 : 0} networks`,
    },
  ];
}

/** Validate ticket / QR receipt code format before claiming green reward points. */
export function isValidTicketCode(code: string): boolean {
  const cleaned = code.trim().toUpperCase();
  return /^(BRTS|AMTS|RFID)-[A-Z0-9]{4,12}$/.test(cleaned);
}

/** Rank monthly leaderboard strictly by green points desc, carbon saved desc. */
export function rankMonthlyLeaderboard(
  entries: LeaderboardEntry[],
  currentUserJourneys: VerifiedJourneyRecord[],
  currentUid: string,
  currentName: string,
  month: string,
  config: RewardConfig = DEFAULT_REWARD_CONFIG,
): LeaderboardEntry[] {
  const monthJourneys = currentUserJourneys.filter((j) => j.journeyDate.startsWith(month));
  const totalJourneys = monthJourneys.length;
  const bonus =
    (totalJourneys >= 25 ? config.milestone25Bonus : 0) +
    (totalJourneys >= 10 ? config.milestone10Bonus : 0);
  const greenPoints = monthJourneys.reduce((s, j) => s + j.pointsEarned, 0) + bonus;
  const carbonSavedKg = round2(monthJourneys.reduce((s, j) => s + j.carbonSavedKg, 0));

  const merged = entries.filter((e) => e.uid !== currentUid);
  merged.push({
    uid: currentUid,
    username: currentName || 'You',
    month,
    totalJourneys,
    greenPoints,
    carbonSavedKg,
    isCurrentUser: true,
  });

  return merged.sort(
    (a, b) =>
      b.greenPoints - a.greenPoints ||
      b.carbonSavedKg - a.carbonSavedKg ||
      b.totalJourneys - a.totalJourneys,
  );
}
