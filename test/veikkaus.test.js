'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fixture = require('./fixtures/live-2026-11-27.json');
const { normalize, clockSeconds, isAlert } = require('../lib/veikkaus');

const NOW = Date.parse('2026-11-27T21:21:18Z');
const byName = (ms, s) => ms.find((m) => m.name.includes(s));

test('normalisoi joukkueet, tilanteen ja jakson', () => {
  const ms = normalize(fixture);
  assert.strictEqual(ms.length, 4);
  const w = byName(ms, 'Werder');
  assert.strictEqual(w.home, 'Werder Bremen');
  assert.strictEqual(w.away, 'Borussia Monchengladbach');
  assert.strictEqual(w.scoreHome, 2);
  assert.strictEqual(w.scoreAway, 3);
  assert.strictEqual(w.period, 'SECOND_HALF'); // viimeksi alkanut jakso, vaikka ei listan viimeinen
  assert.strictEqual(byName(ms, 'Nacional').period, 'HALF_TIME');
});

test('kello lasketaan offsetista ja lastUpdatesta', () => {
  const w = byName(normalize(fixture), 'Werder');
  // 45:00 + (21:21:18 - 20:36:14) = 45:00 + 45:04 = 90:04
  assert.strictEqual(clockSeconds(w.clock, NOW), 90 * 60 + 4);
  // Pysäytetty kello ei juokse
  assert.strictEqual(clockSeconds(byName(normalize(fixture), 'Nacional').clock, NOW), 2700);
});

test('hälytys vain 2. puoliajalla yli rajan', () => {
  const ms = normalize(fixture);
  assert.strictEqual(isAlert(byName(ms, 'Werder'), 80, NOW), true); // 90 min
  assert.strictEqual(isAlert(byName(ms, 'Alebrijes'), 80, NOW), true); // ~86 min
  assert.strictEqual(isAlert(byName(ms, 'Nottingham'), 80, NOW), false); // ~62 min
  assert.strictEqual(isAlert(byName(ms, 'Nacional'), 40, NOW), false); // tauko
  assert.strictEqual(isAlert(byName(ms, 'Alebrijes'), 87, NOW), false);
});
