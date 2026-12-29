import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_REWARD_CONFIG,
  calculateTripEmissions,
  computeUnlockedBadges,
  isValidTicketCode,
  rankMonthlyLeaderboard,
} from './ecoEngine';

test('calculateTripEmissions estimates CO2 savings and green points accurately', () => {
  const est = calculateTripEmissions(10, 'BRTS', DEFAULT_REWARD_CONFIG);
  assert.equal(est.distanceKm, 10);
  assert.equal(est.privateCarKg, 1.92);
  assert.equal(est.publicTransitKg, 0.32);
  assert.equal(est.savedVsCarKg, 1.6);
  assert.equal(est.pointsEarned, 40);
});

test('computeUnlockedBadges unlocks 10 and 25 journey milestones correctly', () => {
  const b9 = computeUnlockedBadges(9, 8, 9, 0);
  assert.equal(b9.find((b) => b.id === 'milestone_10')?.unlocked, false);

  const b10 = computeUnlockedBadges(10, 12, 8, 2);
  assert.equal(b10.find((b) => b.id === 'milestone_10')?.unlocked, true);
  assert.equal(b10.find((b) => b.id === 'carbon_10kg')?.unlocked, true);
  assert.equal(b10.find((b) => b.id === 'multimodal')?.unlocked, true);
  assert.equal(b10.find((b) => b.id === 'milestone_25')?.unlocked, false);

  const b25 = computeUnlockedBadges(25, 20, 20, 5);
  assert.equal(b25.find((b) => b.id === 'milestone_25')?.unlocked, true);
});

test('isValidTicketCode validates approved verification ticket formats', () => {
  assert.equal(isValidTicketCode('BRTS-AB12CD'), true);
  assert.equal(isValidTicketCode('AMTS-9921'), true);
  assert.equal(isValidTicketCode('RFID-10293'), true);
  assert.equal(isValidTicketCode('FAKE'), false);
  assert.equal(isValidTicketCode('12345'), false);
});

test('rankMonthlyLeaderboard ranks current user accurately by points', () => {
  const month = '2026-12';
  const ranked = rankMonthlyLeaderboard(
    [{ uid: 'u2', username: 'Riya', month, totalJourneys: 1, greenPoints: 30, carbonSavedKg: 1.2 }],
    [
      {
        id: 'j1',
        uid: 'u1',
        userName: 'Aarav',
        serviceType: 'BRTS',
        routeCode: '1',
        busNumber: 'GJ-01-BRTS-101',
        fromStopId: 'rto',
        fromStopName: 'RTO Circle',
        toStopId: 'maninagar',
        toStopName: 'Maninagar',
        journeyDate: '2026-12-20',
        journeyTime: '09:15',
        distanceKm: 12,
        fareInr: 20,
        ticketCode: 'BRTS-TEST1',
        verificationMethod: 'qr_ticket',
        pointsEarned: 44,
        privateCarKg: 2.3,
        publicTransitKg: 0.38,
        carbonSavedKg: 1.92,
        createdAt: '2026-12-20T09:15:00Z',
      },
    ],
    'u1',
    'Aarav',
    month,
  );
  assert.equal(ranked[0].uid, 'u1');
  assert.equal(ranked[0].greenPoints, 44);
});
