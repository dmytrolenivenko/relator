import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { importTs } from './lib/ts.mjs';

/* isPlayable: which pool laws the games may deal (F2). The files under web/public/data are the real ones. */
const D = await importTs('src/app/features/vota-tu/vota-tu-data.ts');
const T = await importTs('src/app/features/vota-tu/plain-title.ts');
const DATA = path.resolve(import.meta.dirname, '../../web/public/data');
const read = f => JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8'));
const votes = read('votes.json'), parties = read('parties.json'), resumos = read('resumos.json');
const PL = parties.parties.map(p => ({ code: p.code, name: p.name.value }));

test('isPlayable: a simple title decides when there is one; else a short text that does not name the author; else no', () => {
  assert.equal(T.isPlayable({ auth: 'PCP' }, { cardText: 'Aumenta o salário mínimo.' }, PL), true);
  assert.equal(T.isPlayable({ auth: 'Governo' }, { cardText: 'O Governo ficaria autorizado a baixar o IRS.' }, PL), false);
  assert.equal(T.isPlayable({ auth: 'Governo' }, { cardText: 'O Governo ficaria autorizado a baixar o IRS.' }, PL, 'Baixar o IRS dos primeiros escalões'), true);
  assert.equal(T.isPlayable({ auth: 'Governo' }, { cardText: 'O IRS baixaria nos primeiros escalões.' }, PL, 'Autorizar o Governo a baixar o IRS'), false);
  assert.equal(T.isPlayable({ auth: 'PCP' }, undefined, PL, 'Aumentar as pensões'), true);
  assert.equal(T.isPlayable({ auth: 'PCP' }, { tooLong: true }, PL, 'Aprovar o Orçamento'), false);
  assert.equal(T.isPlayable({ auth: 'PCP' }, { plainTitle: 'Aumenta as pensões' }, PL), true);
  assert.equal(T.isPlayable({ auth: 'Governo' }, { plainTitle: 'Autoriza o Governo a alterar o IRS' }, PL), false);
  assert.equal(T.isPlayable({ auth: 'PCP' }, { plainTitle: '   ' }, PL), false);
  assert.equal(T.isPlayable({ auth: 'PCP' }, {}, PL), false);
  assert.equal(T.isPlayable({ auth: 'PCP' }, null, PL), false);
});

test('buildVotaTuData with the summaries deals only playable laws; without them the whole pool stays', () => {
  const whole = D.buildVotaTuData(votes, parties, () => null).all;
  const cut = D.buildVotaTuData(votes, parties, () => null, undefined, undefined, undefined, law => T.isPlayable(law, resumos.items[law.iniId], PL)).all;
  assert.ok(cut.length <= whole.length && cut.length > 0);
  for (const l of cut) assert.ok(T.isPlayable(l, resumos.items[l.iniId], PL), `${l.id} is dealt but not playable`);
  assert.ok(whole.length - cut.length < whole.length * 0.15, `the cut drops ${whole.length - cut.length} of ${whole.length}: too many without a short text (report at G0)`);
});

test('the pool rule says that only laws with a short text enter', () => {
  assert.match(D.POOL_SCOPE, /texto curto/);
});
