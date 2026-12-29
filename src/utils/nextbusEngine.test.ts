import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialSeedStore } from '../data/nextbusSeed';
import {
  computeFare,
  computeLeftBehindForecast,
  computeRisk,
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

test('Left-Behind Forecast shows Not enough data when fewer than 3 reports exist', () => {
  const few = computeLeftBehindForecast('anjali', 9, seed.crowdReports);
  assert.equal(few.status, 'insufficient_data');
  assert.equal(few.label, 'Not enough data');
  assert.equal(few.chancePercent, null);

  const enough = computeLeftBehindForecast('nehrunagar', 9, seed.crowdReports);
  assert.equal(enough.status, 'available');
  assert.equal(enough.totalReports, 6);
  assert.equal(enough.leftBehindCount, 3);
  assert.equal(enough.chancePercent, 50);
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
