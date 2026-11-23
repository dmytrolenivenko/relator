import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { importTs } from './lib/ts.mjs';
import { buildCandidaturas } from '../candidaturas.mjs';

/*
 * Candidacies (what was on the ballot) against groups (what votes): the two levels of the Máscaras Fora plan §6. The files are the real ones.
 */
const C = await importTs('src/app/features/vota-tu/candidaturas.ts');
const ROOT = path.resolve(import.meta.dirname, '../..');
const DATA = path.join(ROOT, 'web/public/data');
const read = f => JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8'));
const file = read('candidaturas.json'), votes = read('votes.json');
const cands = file.candidaturas;
const frozen = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/frozen/eleicoes/ar-2025.json'), 'utf8'));
const programmes = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/programas/sources.json'), 'utf8'));
const mapSha = crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, frozen.source.copy))).digest('hex');

test('1. every group of votes.json belongs to exactly one candidacy, and sources.json agrees', () => {
  for (const g of votes.parties) assert.equal(cands.filter(c => c.groups.includes(g)).length, 1, `${g}`);
  assert.equal(new Set(cands.flatMap(c => c.groups)).size, votes.parties.length, 'a candidacy names a group that is not in the vote line');
  assert.deepEqual(file, buildCandidaturas(frozen, votes.parties, programmes, mapSha), 'candidaturas.json is not what its frozen source builds: run tools/candidaturas.mjs');
  assert.deepEqual(cands.find(c => c.code === 'AD').groups, ['PSD', 'CDS-PP']);
  assert.equal(cands.filter(c => c.government).length, 1);
});

test('1b. the build refuses a group with no candidacy, a group in two, a changed map and a programme that disagrees', () => {
  const clone = () => JSON.parse(JSON.stringify(frozen));
  assert.throws(() => buildCandidaturas(frozen, [...votes.parties, 'NOVO'], programmes, mapSha), /NOVO/);
  const two = clone(); two.candidaturas[1].groups.push('PSD');
  assert.throws(() => buildCandidaturas(two, votes.parties, programmes, mapSha), /PSD is in both/);
  assert.throws(() => buildCandidaturas(frozen, votes.parties, programmes, 'x'), /sha256/);
  const prog = JSON.parse(JSON.stringify(programmes)); prog.AD.parties = ['PSD'];
  assert.throws(() => buildCandidaturas(frozen, votes.parties, prog, mapSha), /programme AD/);
});

test('2. pooledByCand: AD lies between PSD and CDS-PP; a one-group candidacy equals its group', () => {
  const by = { PSD: { s: 11, m: 14, pct: 79 }, 'CDS-PP': { s: 10, m: 14, pct: 71 }, PS: { s: 5, m: 14, pct: 36 } };
  const p = C.pooledByCand(cands, by);
  assert.deepEqual(p.AD, { s: 21, m: 28, pct: 75 });
  assert.ok(p.AD.pct >= by['CDS-PP'].pct && p.AD.pct <= by.PSD.pct);
  assert.deepEqual(p.PS, by.PS);
  assert.equal(p.PSD, undefined);
});

test('3. topCands: with PSD 1st and CDS-PP 2nd by group, the first three candidacies are AD and the next two', () => {
  const ranked = ['PSD', 'CDS-PP', 'PS', 'CH', 'IL', 'L'].map(code => ({ code }));
  assert.deepEqual(C.topCands(cands, ranked, 3).map(r => r.code), ['PSD', 'PS', 'CH']);
  assert.deepEqual(C.topCands(cands, ranked, 5).map(r => C.candOf(cands, r.code)), ['AD', 'PS', 'CH', 'IL', 'L']);
});

test('4. candOfAuthors', () => {
  assert.equal(C.candOfAuthors(cands, ['Governo']), 'AD');
  assert.equal(C.candOfAuthors(cands, ['PSD', 'CDS-PP']), 'AD');
  assert.equal(C.candOfAuthors(cands, ['PSD', 'Governo']), 'AD');
  assert.equal(C.candOfAuthors(cands, ['PSD', 'PS']), null);
  assert.equal(C.candOfAuthors(cands, ['Cidadãos']), null);
  assert.equal(C.candOfAuthors(cands, ['PS']), 'PS');
  assert.equal(C.candOfAuthors(cands, []), null);
});

test('red lines, split and names', () => {
  assert.equal(C.crossesOfCand(cands, g => ({ PSD: 2, 'CDS-PP': 1 })[g] ?? 0, 'AD'), 1.5);
  assert.equal(C.crossesOfCand(cands, g => ({ PS: 3 })[g] ?? 0, 'PS'), 3);
  assert.equal(C.splitOn(cands, 'AD', { pos: { PSD: 'F', 'CDS-PP': 'C' } }), true);
  assert.equal(C.splitOn(cands, 'AD', { pos: { PSD: 'F', 'CDS-PP': 'F' } }), false);
  assert.equal(C.splitOn(cands, 'AD', { pos: { PSD: 'F', 'CDS-PP': null } }), false);
  assert.equal(C.ballotNameFor(cands, 'AD'), 'AD — COLIGAÇÃO PSD/CDS');
  assert.equal(C.ballotNameFor(cands, 'AD', 'Açores'), 'PSD/CDS/PPM');
  assert.equal(C.ballotNameFor(cands, 'PCP'), 'CDU — Coligação Democrática Unitária');
  assert.equal(C.candOf([], 'PSD'), 'PSD');
});

test('7. the practice ballot is built from candidacies: no row «PSD» and no row «CDS-PP»', () => {
  const rows = cands.map(c => c.code);
  assert.ok(!rows.includes('PSD') && !rows.includes('CDS-PP'));
  assert.equal(C.groupsOf(cands, 'AD').join('+'), 'PSD+CDS-PP');
});

const D = await importTs('src/app/features/vota-tu/vota-tu-data.ts');
const parties = read('parties.json');

test('units: AD once, no PSD and no CDS-PP; each law carries the joined position of AD; evidence stays by group', () => {
  const data = D.buildVotaTuData(votes, parties, () => null, undefined, undefined, undefined, null, cands);
  assert.equal(data.units.length, 9);
  assert.ok(data.units.includes('AD') && !data.units.includes('PSD') && !data.units.includes('CDS-PP'));
  assert.deepEqual(data.unitGroups.AD, ['PSD', 'CDS-PP']);
  assert.equal(data.names.AD, 'Coligação PSD e CDS-PP');
  assert.equal(data.seats.AD, data.seats.PSD + data.seats['CDS-PP']);
  for (const l of data.all.slice(0, 200)) {
    const both = [l.pos.PSD, l.pos['CDS-PP']].filter(Boolean);
    assert.equal(l.pos.AD ?? null, both.length === 0 ? null : both.length === 1 ? both[0] : both.join('|'), l.id);
  }
  assert.ok(data.all.some(l => l.pos.PSD && l.pos['CDS-PP'] && l.pos.PSD !== l.pos['CDS-PP'] && l.pos.AD.includes('|')), 'a split exists in the pool');
  assert.deepEqual(D.buildVotaTuData(votes, parties, () => null).units, votes.parties, 'without the file every group is its own unit');
});

test('8. no game names a party in code (the facts are in candidaturas.json): PSD, CDS-PP and AD appear nowhere in features/vota-tu', () => {
  const dir = path.join(ROOT, 'web/src/app/features/vota-tu');
  const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.ts') ? [path.join(d, e.name)] : []);
  // Diz e faz moved onto candidaturas.ts (plano §6.7, phase 3): no file is exempt any more.
  const LATER = new Set([]);
  const bad = [];
  for (const f of walk(dir)) {
    if (LATER.has(path.basename(f))) continue;
    fs.readFileSync(f, 'utf8').split('\n').forEach((line, i) => { if (/['"](PSD|CDS-PP|AD)['"]/.test(line)) bad.push(`${path.relative(dir, f)}:${i + 1}`); });
  }
  assert.deepEqual(bad, []);
});
