import test from 'node:test';
import assert from 'node:assert/strict';
import { importTs } from './lib/ts.mjs';

/* «O teu percurso» with a friend (percurso-par.ts): the link carries rounded points and a result, nothing else; two maps compared. */
const P = await importTs('src/app/features/vota-tu/percurso-par.ts');
const U = ['AD', 'CH', 'PS', 'IL', 'L', 'PCP', 'BE', 'PAN', 'JPP'];

test('a journey goes into the link and comes back the same, rounded and clamped; nothing but known parties', () => {
  const code = P.encodePar({ s: { AD: -3.4, CH: 5.6, PS: 120, L: 0, XX: 9 }, w: ['L', 'XX'] }, U);
  assert.equal(code, 'AD.-3_CH.6_PS.99_L.0~L');
  assert.deepEqual(P.decodePar(code, U), { s: { AD: -3, CH: 6, PS: 99, L: 0 }, w: ['L'] });
});

test('a broken or foreign link is no link: too few parties, words, huge numbers, script', () => {
  for (const raw of [null, '', 'AD.1_CH.2~AD', 'AD.x_CH.y_PS.z~', 'AD.1000_CH.2_PS.3~', '<script>alert(1)</script>', 'a'.repeat(500)]) assert.equal(P.decodePar(raw, U), null, String(raw).slice(0, 30));
  assert.deepEqual(P.decodePar('AD.1_CH.-2_PS.3_ZZ.4~PS.<b>', U), { s: { AD: 1, CH: -2, PS: 3 }, w: ['PS'] });
});

test('closeness: the same map is 1, the mirror is −1, too few in common or all equal says nothing', () => {
  const a = { AD: 5, CH: 3, PS: 1, L: -2, BE: -4 };
  assert.equal(P.closeness(a, a, U).toFixed(6), '1.000000');
  assert.equal(P.closeness(a, Object.fromEntries(Object.entries(a).map(([k, v]) => [k, -v])), U).toFixed(6), '-1.000000');
  assert.equal(P.closeness({ AD: 1, CH: 2 }, { AD: 1, CH: 2 }, U), null);
  assert.equal(P.closeness(a, { AD: 2, CH: 2, PS: 2, L: 2, BE: 2 }, U), null);
  assert.equal(P.parLevel(0.9), 'igual'); assert.equal(P.parLevel(0), 'meio'); assert.equal(P.parLevel(-0.9), 'oposto');
});

test('the plate shows each one\'s first three, at most five rows, closest first; both scaled 0..1 on their own map', () => {
  const me = { AD: -5, CH: -3, PS: 4, IL: -1, L: 9, PCP: 6, BE: 8, PAN: 2, JPP: 0 }, them = { AD: 7, CH: 9, PS: 1, IL: 8, L: -4, PCP: -6, BE: -5, PAN: 0, JPP: -1 };
  const rows = P.parRows(me, them, U);
  assert.ok(rows.length <= 5);
  for (const u of ['L', 'CH']) assert.ok(rows.some(r => r.u === u), `${u} is someone's first`);
  for (const r of rows) for (const v of [r.me, r.them]) assert.ok(v === null || (v >= 0 && v <= 1));
  assert.equal(rows.find(r => r.u === 'L').me, 1);
});
