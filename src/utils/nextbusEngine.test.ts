import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialSeedStore } from '../data/nextbusSeed';
import {
  buildRiskExplanation,
  computeFare,
  computeLeftBehindForecast,
  computeRisk,
  getNextStationDepartures,
  planNextBusOptions,
} from './nextbusEngine';

const seed = createInitialSeedStore();

test('risk rule strictly follows >=10 Safe, 0..<10 Tight, <0 Likely late', () => {
  assert.deepEqual(computeRisk(15), { risk: 'safe', riskLabel: 'Safe' });
  assert.deepEqual(computeRisk(10), { risk: 'safe', riskLabel: 'Safe' });
  assert.deepEqual(computeRisk(9), { risk: 'tight', riskLabel: 'Tight' });
  assert.deepEqual(computeRisk(0), { risk: 'tight', riskLabel: 'Tight' });
  assert.deepEqual(computeRisk(-1), { risk: 'late', riskLabel: 'Likely late' });
  assert.deepEqual(computeRisk(-12), { risk: 'late', riskLabel: 'Likely late' });
});

test('Left-Behind Forecast gives meaningful estimates when fewer than 3 reports exist', () => {
  // 1 early "standing" report for Anjali at 9:00
  const few = computeLeftBehindForecast('anjali', 9, seed.crowdReports);
  assert.equal(few.status, 'estimated');
  assert.equal(few.label, 'Light crowd (est.)');
  assert.equal(few.level, 'low');
  assert.equal(few.chancePercent, null);

  // 0 reports during off-peak quiet hour
  const quiet = computeLeftBehindForecast('iskcon', 14, seed.crowdReports);
  assert.equal(quiet.status, 'estimated');
  assert.equal(quiet.label, 'Very low · Easy boarding');
  assert.equal(quiet.level, 'low');

  // 0 reports during peak hour
  const peak = computeLeftBehindForecast('iskcon', 18, seed.crowdReports);
  assert.equal(peak.status, 'estimated');
  assert.equal(peak.label, 'Moderate (est.)');
  assert.equal(peak.level, 'moderate');

  // 0 reports during shoulder hour
  const shoulder = computeLeftBehindForecast('iskcon', 8, seed.crowdReports);
  assert.equal(shoulder.status, 'estimated');
  assert.equal(shoulder.label, 'Light crowd (est.)');
  assert.equal(shoulder.level, 'low');

  // 3+ reports use exact rider percentage
  const enough = computeLeftBehindForecast('nehrunagar', 9, seed.crowdReports);
  assert.equal(enough.status, 'available');
  assert.equal(enough.level, 'high');
  assert.equal(enough.totalReports, 6);
  assert.equal(enough.leftBehindCount, 3);
  assert.equal(enough.chancePercent, 50);
});

test('buildRiskExplanation returns crisp instant text without Not enough data', () => {
  const options = planNextBusOptions({
    fromStopId: 'rto',
    toStopId: 'nehrunagar',
    arriveByTime: '09:30',
    timetable: seed.timetable,
    crowdReports: seed.crowdReports,
    comfort: { lessWalking: false, noStairs: false, preferAC: false, preferSeats: false },
  });
  assert.ok(options.length >= 1);
  const first = options[0];
  const alt = options.find((o) => o.tripId !== first.tripId && o.risk === 'safe' && o.spareMins > first.spareMins) || null;
  const en = buildRiskExplanation(first, alt, '09:30', 'en');
  assert.ok(en.includes(`BRTS ${first.routeCode}`));
  assert.ok(!/not enough data/i.test(en));
  const hi = buildRiskExplanation(first, alt, '09:30', 'hi');
  assert.ok(hi.includes(`BRTS ${first.routeCode}`));
  const gu = buildRiskExplanation(first, alt, '09:30', 'gu');
  assert.ok(gu.includes(`BRTS ${first.routeCode}`));
});

test('computeFare calculates expected sample BRTS tariffs', () => {
  assert.equal(computeFare('rto', 'ranip', false), 5);
  assert.equal(computeFare('rto', 'ranip', true), 10);
  assert.equal(computeFare('rto', 'maninagar', false), 20);
  assert.equal(computeFare('rto', 'maninagar', true), 25);
});

test('planNextBusOptions returns leave-by options with risk labels and fare', () => {
  const options = planNextBusOptions({
    fromStopId: 'rto',
    toStopId: 'nehrunagar',
    arriveByTime: '09:30',
    timetable: seed.timetable,
    crowdReports: seed.crowdReports,
    comfort: { lessWalking: false, noStairs: false, preferAC: false, preferSeats: false },
  });
  assert.ok(options.length >= 1, 'Expected at least 1 bus option');
  const first = options[0];
  assert.ok(first.leaveByDisplay.length > 0);
  assert.ok(first.fareInr >= 5 && first.fareInr <= 25);
  assert.ok(['safe', 'tight', 'late'].includes(first.risk));
});

test('Comfort Route ranks AC option above Non-AC when preferAC is selected', () => {
  const options = planNextBusOptions({
    fromStopId: 'maninagar',
    toStopId: 'rto',
    arriveByTime: '10:00',
    timetable: seed.timetable,
    crowdReports: seed.crowdReports,
    comfort: { lessWalking: false, noStairs: false, preferAC: true, preferSeats: false },
  });
  assert.ok(options.length >= 1);
  assert.equal(options[0].isAC, true);
});

test('planNextBusOptions combines BRTS, AMTS, Metro & Walk with transfer points and total fare/time', () => {
  // 1) Direct AMTS route (Gota -> Kalupur)
  const gotaKalupur = planNextBusOptions({
    fromStopId: 'gota',
    toStopId: 'kalupur_rly',
    arriveByTime: '10:00',
    timetable: seed.timetable,
    crowdReports: seed.crowdReports,
    comfort: { lessWalking: false, noStairs: false, preferAC: false, preferSeats: false },
  });
  assert.ok(gotaKalupur.some((o) => o.network === 'AMTS'), 'Expected direct AMTS route options for Gota → Kalupur');

  // 2) Direct Metro corridor (Vastral Gam -> Thaltej Gam)
  const metroTrip = planNextBusOptions({
    fromStopId: 'vastral_gam',
    toStopId: 'thaltej_gam',
    arriveByTime: '10:00',
    timetable: seed.timetable,
    crowdReports: seed.crowdReports,
    comfort: { lessWalking: false, noStairs: false, preferAC: false, preferSeats: false },
  });
  assert.ok(metroTrip.some((o) => o.network === 'METRO'), 'Expected direct Metro Blue Line option');

  // 3) Multi-Modal AMTS + Metro + Walk (Science City -> Vastral Gam)
  const multiModal = planNextBusOptions({
    fromStopId: 'science_city',
    toStopId: 'vastral_gam',
    arriveByTime: '10:00',
    timetable: seed.timetable,
    crowdReports: seed.crowdReports,
    comfort: { lessWalking: false, noStairs: false, preferAC: false, preferSeats: false },
  });
  const bestCombo = multiModal.find((o) => o.network === 'Multi-Modal');
  assert.ok(bestCombo, 'Expected a Multi-Modal route from Science City to Vastral Gam');
  assert.ok((bestCombo.legs?.length ?? 0) >= 2, 'Expected multiple journey legs');
  assert.ok((bestCombo.transferPoints?.length ?? 0) >= 1, 'Expected at least 1 transfer point');
  assert.ok(bestCombo.modesUsed?.includes('METRO'), 'Expected Metro in multi-modal combination');
  const sumLegFare = (bestCombo.legs || []).reduce((acc, l) => acc + l.fareInr, 0);
  assert.equal(bestCombo.fareInr, sumLegFare, 'Total fare should match sum of leg fares');
  assert.ok(bestCombo.totalTripMins >= bestCombo.travelMins, 'Total trip time should include walk + waits');

  // 4) Short Walk Direct option (Old High Court Metro -> Income Tax Circle)
  const shortWalk = planNextBusOptions({
    fromStopId: 'old_high_court',
    toStopId: 'income_tax',
    arriveByTime: '10:00',
    timetable: seed.timetable,
    crowdReports: seed.crowdReports,
    comfort: { lessWalking: false, noStairs: false, preferAC: false, preferSeats: false },
  });
  assert.ok(shortWalk.some((o) => o.modesUsed?.includes('WALK') && o.fareInr === 0), 'Expected ₹0 direct walk option');

  // 5) Station departures include BRTS, AMTS & Metro at Kalupur
  const deps = getNextStationDepartures('kalupur_rly', seed.timetable, '08:55', 15);
  assert.ok(deps.some((d) => d.network === 'METRO'), 'Expected Metro departures at Kalupur');
  assert.ok(deps.some((d) => d.network === 'AMTS'), 'Expected AMTS departures at Kalupur');
  assert.ok(deps.some((d) => d.network === 'BRTS'), 'Expected BRTS departures at Kalupur');
});
