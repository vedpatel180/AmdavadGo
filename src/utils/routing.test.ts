import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateFareComparison,
  findBackupRoute,
  findJourneys,
  getUpcomingDepartures,
} from './routing';
import type { RoutingPreferences } from '../types/transit';

const DEFAULT_PREFS: RoutingPreferences = {
  weatherSafe: false,
  accessible: false,
  safeNight: false,
  sort: 'fastest',
};

const MORNING_PEAK = new Date('2026-12-27T09:15:00');

test('finds multimodal journey from Science City to Maninagar', () => {
  const results = findJourneys('science_city', 'maninagar', DEFAULT_PREFS, MORNING_PEAK);
  assert.ok(results.length >= 1, 'Expected at least 1 route from Science City to Maninagar');
  const first = results[0];
  assert.equal(first.fromStopId, 'science_city');
  assert.equal(first.toStopId, 'maninagar');
  assert.ok(first.totalDurationMins > 15 && first.totalDurationMins < 120);
  assert.ok(first.totalFare >= 10);
  assert.ok(first.janmitraFare <= first.totalFare);
});

test('finds direct BRTS route from Bopal to Kalupur Railway Station', () => {
  const results = findJourneys('bopal', 'kalupur', DEFAULT_PREFS, MORNING_PEAK);
  assert.ok(results.length >= 1);
  const direct = results.find((r) => r.transfers === 0);
  assert.ok(direct, 'Expected a direct BRTS 2 option from Bopal to Kalupur');
  assert.equal(direct!.legs[0].routeCode, '2');
  assert.equal(direct!.legs[0].type, 'BRTS');
});

test('returns empty list when origin equals destination', () => {
  assert.deepEqual(findJourneys('maninagar', 'maninagar', DEFAULT_PREFS, MORNING_PEAK), []);
});

test('Missed Connection Rescue finds a distinct backup route', () => {
  const primary = findJourneys('science_city', 'maninagar', DEFAULT_PREFS, MORNING_PEAK).find((r) => r.transfers > 0);
  assert.ok(primary, 'Expected at least one route with transfer for rescue check');
  const backup = findBackupRoute(primary!, DEFAULT_PREFS, MORNING_PEAK);
  assert.ok(backup, 'Expected a backup route to be available');
  assert.equal(backup!.tag, 'Backup Route');
  assert.notEqual(
    backup!.legs.map((l) => l.routeId).join(','),
    primary!.legs.map((l) => l.routeId).join(','),
  );
});

test('weather-safe preference annotates routes with weather guidance', () => {
  const prefs: RoutingPreferences = { ...DEFAULT_PREFS, weatherSafe: true };
  const results = findJourneys('naroda', 'prahladnagar', prefs, MORNING_PEAK);
  assert.ok(results.length >= 1);
  assert.ok(results[0].weatherNote, 'Expected weatherNote on weather-safe itinerary');
  assert.equal(results[0].tag, 'Weather-Safe');
});

test('upcoming departures sorted chronologically with crowd metadata', () => {
  const deps = getUpcomingDepartures('kalupur', MORNING_PEAK, 'ALL');
  assert.ok(deps.length >= 4);
  for (let i = 1; i < deps.length; i += 1) {
    assert.ok(deps[i].etaMins >= deps[i - 1].etaMins);
  }
  assert.ok(['low', 'moderate', 'packed'].includes(deps[0].crowd.level));
});

test('smart pass calculator recommends savings for daily student commuter', () => {
  const res = calculateFareComparison({
    singleCashFare: 25,
    singleJanmitraFare: 20,
    daysPerWeek: 6,
    tripsPerDay: 2,
    riderType: 'student',
    usesBRTS: true,
    usesAMTS: true,
  });
  assert.equal(res.bestOption, 'unified_pass');
  assert.ok(res.monthlySavingsVsCash > 300, 'Expected substantial monthly savings for daily student');
  assert.ok(res.bestMonthlyCost < res.monthlyCashTotal);
});
