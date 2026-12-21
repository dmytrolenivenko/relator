import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { importTs } from './lib/ts.mjs';

/*
 * The short text of a Vota tu card (resumos.json `cardText`) and which laws the games show: every law that follows the pool rule. No person
 * reviews anything first (user decision, 14 Nov 2026). A law with no short text leads with its plain title or the first sentence of its summary.
 * The files under web/public/data are the real ones.
 */
const D = await importTs('src/app/features/vota-tu/vota-tu-data.ts');
const DL = await importTs('src/app/features/vota-tu/deadline.ts');
const DATA = path.resolve(import.meta.dirname, '../../web/public/data');
const read = f => JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8'));
const votes = read('votes.json'), parties = read('parties.json'), resumos = read('resumos.json');
const pool = D.buildVotaTuData(votes, parties, () => null).all;

test('the games show every law that follows the pool rule, and nothing else (a law whose own period is over leaves: deadline.ts)', () => {
  const rule = votes.votes.filter(v => D.isPoolLaw(v) && !DL.pastDeadline(v.title.value, new Date().toISOString().slice(0, 10))).map(v => String(v.iniId)).sort();
  assert.deepEqual([...new Set(pool.map(l => String(l.iniId)))].sort(), [...new Set(rule)].sort());
  assert.equal(D.REVIEWED_LAWS, undefined, 'no review list');
});

test('a card text is plain prose and says nothing about how it was made', () => {
  for (const [id, e] of Object.entries(resumos.items)) {
    if (e.cardText === undefined) continue;
    const t = e.cardText;
    assert.equal(typeof t, 'string');
    assert.ok(t.trim().length >= 20, `${id}: card text too short`);
    assert.equal(t, t.trim(), `${id}: card text has spaces around it`);
    assert.ok(!/[\r\n*_#`]/.test(t), `${id}: card text must be one plain paragraph`);
    assert.ok(!/\b(Sonnet|Haiku|Opus|Claude|Anthropic)\b/i.test(t), `${id}: card text mentions how it was made`);
    assert.ok(!/\b(o resumo|do resumo|resumo antigo)\b/i.test(t), `${id}: card text talks about the summary instead of the law`);
  }
});

test('nothing stored in resumos.json calls a summary «manual»', () => {
  const bad = [];
  for (const [id, e] of Object.entries(resumos.items)) {
    for (const k of ['modelLabel', 'promptVersion', 'instruction']) if (/manual/i.test(e[k] ?? '')) bad.push(`${id}.${k}`);
  }
  for (const k of Object.keys(resumos.prompts)) if (/manual/i.test(k)) bad.push('prompts.' + k);
  assert.deepEqual(bad, []);
  // Every prompt version an entry points at is published word for word: the Acompanhar page shows it.
  for (const [id, e] of Object.entries(resumos.items)) if (e.promptVersion) assert.ok(resumos.prompts[e.promptVersion], `${id}: prompt ${e.promptVersion} is not in prompts`);
});

test('the short texts are there: at least 500 laws carry a cardText (the field cannot vanish unnoticed again)', () => {
  const n = Object.values(resumos.items).filter(e => typeof e.cardText === 'string' && e.cardText.trim()).length;
  assert.ok(n >= 500, `only ${n} items carry a cardText (525 expected): a merge or a refresh dropped them`);
});

// web/public/ia/ is never committed: `node tools/explicacoes.mjs publish` builds it. The deploys run this file again right after that step
// (deploy-master.yml, deploy-prod.yml: «Check every game law has its AI package»), so the check is never skipped where it matters.
const IA = path.resolve(import.meta.dirname, '../../web/public/ia');
const noIa = !fs.existsSync(path.join(IA, 'explicacoes.json')) && 'web/public/ia not built here (node tools/explicacoes.mjs publish); the deploys check it after publishing';
test('every law in the games has its full AI package: simple title, card text and the six sections (owner 19-12-2026)', { skip: noIa }, () => {
  const ex = JSON.parse(fs.readFileSync(path.join(IA, 'explicacoes.json'), 'utf8')).items;
  const titles = JSON.parse(fs.readFileSync(path.join(IA, 'titulos.json'), 'utf8'));
  const s = v => typeof v === 'string' && v.trim().length > 0;
  const bad = [];
  for (const id of new Set(pool.map(l => String(l.iniId)))) {
    const e = ex[id];
    if (!e) { bad.push(`${id}: no package`); continue; }
    for (const k of ['tituloSimples', 'cardText', 'hoje', 'quemSeriaAfetado', 'porque', 'quando', 'naPratica']) if (!s(e[k])) bad.push(`${id}: no ${k}`);
    if (!Array.isArray(e.oQueMudaria) || !e.oQueMudaria.some(s)) bad.push(`${id}: no oQueMudaria`);
    if (!s(titles[id])) bad.push(`${id}: not in titulos.json`);
    if (e.sha256 && resumos.items[id]?.sha256 && e.sha256 !== resumos.items[id].sha256) bad.push(`${id}: package made from another text`);
  }
  assert.deepEqual(bad, []);
});
