import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialSeedStore } from '../data/nextbusSeed';
import { computeBearingDeg, computeLiveBusPositions } from './busGps';

const seed = createInitialSeedStore();

test('computeBearingDeg computes accurate cardinal directions', () => {
  const north = computeBearingDeg({ lat: 23.0, lng: 72.5 }, { lat: 23.1, lng: 72.5 });
  assert.ok(north < 1 || north > 359, `Expected ~0 deg, got ${north}`);
  const east = computeBearingDeg({ lat: 23.0, lng: 72.5 }, { lat: 23.0, lng: 72.6 });
  assert.ok(east > 88 && east < 92, `Expected ~90 deg, got ${east}`);
  const south = computeBearingDeg({ lat: 23.1, lng: 72.5 }, { lat: 23.0, lng: 72.5 });
  assert.ok(south > 179 && south < 181, `Expected ~180 deg, got ${south}`);
});

test('computeLiveBusPositions produces 6 moving buses within Ahmedabad corridor bounds', () => {
  const t0 = 1_767_000_000_000;
  const b0 = computeLiveBusPositions(seed.timetable, t0);
  const b1 = computeLiveBusPositions(seed.timetable, t0 + 10_000);

  assert.equal(b0.length, 6);
  assert.equal(b1.length, 6);

  const southCount = b0.filter((b) => b.direction === 'south').length;
  const northCount = b0.filter((b) => b.direction === 'north').length;
  assert.equal(southCount, 3);
  assert.equal(northCount, 3);

  for (let i = 0; i < b0.length; i += 1) {
    const a = b0[i];
    const b = b1[i];
    assert.ok(a.lat >= 22.98 && a.lat <= 23.12, `lat out of bounds: ${a.lat}`);
    assert.ok(a.lng >= 72.50 && a.lng <= 72.65, `lng out of bounds: ${a.lng}`);
    assert.ok(a.speedKmh >= 12 && a.speedKmh <= 45);
    assert.ok(a.etaMins >= 1);
    assert.ok(a.lat !== b.lat || a.lng !== b.lng, 'Bus position should advance over time');
  }
});

test('computeLiveBusPositions omits inactive trips', () => {
  const allPaused = seed.timetable.map((t) => ({ ...t, active: false }));
  assert.deepEqual(computeLiveBusPositions(allPaused, Date.now()), []);
});
