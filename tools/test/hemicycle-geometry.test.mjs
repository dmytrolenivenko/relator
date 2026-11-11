import test from 'node:test';
import assert from 'node:assert/strict';
import { importTs } from './lib/ts.mjs';

const { spotsFor, VIEW_W, VIEW_H, SEAT_R } = await importTs('src/app/features/home/hemicycle-geometry.ts');

test('spotsFor: one spot per seat, left to right, all inside the viewBox', () => {
  for (const total of [1, 10, 230]) {
    const s = spotsFor(total);
    assert.equal(s.length, total);
    for (const p of s) assert.ok(p.x - SEAT_R >= 0 && p.x + SEAT_R <= VIEW_W && p.y - SEAT_R >= 0 && p.y + SEAT_R <= VIEW_H, `${total}: ${p.x},${p.y}`);
    for (let i = 1; i < s.length; i++) assert.ok(s[i - 1].t >= s[i].t);
  }
  assert.deepEqual(spotsFor(0), []);
});
