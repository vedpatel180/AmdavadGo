import test from 'node:test';
import assert from 'node:assert/strict';
import { matchVoiceBusQuery } from './voiceSearch';

test('matchVoiceBusQuery handles English, Hindi, and Gujarati Maninagar queries', () => {
  const en = matchVoiceBusQuery('I want to go to Maninagar', 'en');
  assert.equal(en.intent, 'destination');
  assert.equal(en.matchedStopId, 'maninagar');
  assert.ok(en.matchingRoutes.length >= 1);

  const hi = matchVoiceBusQuery('मुझे मणिनगर जाना है।', 'hi');
  assert.equal(hi.lang, 'hi');
  assert.equal(hi.intent, 'destination');
  assert.equal(hi.matchedStopId, 'maninagar');

  const gu = matchVoiceBusQuery('મારે મણિનગર જવું છે.', 'gu');
  assert.equal(gu.lang, 'gu');
  assert.equal(gu.intent, 'destination');
  assert.equal(gu.matchedStopId, 'maninagar');
});

test('matchVoiceBusQuery handles SG Highway and nearest stop intents', () => {
  const sg = matchVoiceBusQuery('Show buses going to SG Highway', 'en');
  assert.equal(sg.intent, 'destination');
  assert.equal(sg.matchedStopId, 'iskcon');

  const nearestGu = matchVoiceBusQuery('નજીકનું બસ સ્ટેન્ડ બતાવો.', 'gu');
  assert.equal(nearestGu.intent, 'nearest_stop');

  const nearestHi = matchVoiceBusQuery('नजदीकी बस स्टॉप दिखाओ।', 'hi');
  assert.equal(nearestHi.intent, 'nearest_stop');
});

test('matchVoiceBusQuery handles route numbers and unclear suggestions', () => {
  const route = matchVoiceBusQuery('bus 137', 'en');
  assert.equal(route.intent, 'route_lookup');
  assert.equal(route.matchingRoutes[0].code, '137');

  const unclear = matchVoiceBusQuery('xyz unknown place', 'en');
  assert.equal(unclear.intent, 'unclear');
  assert.ok(unclear.suggestions.length >= 2);
});
