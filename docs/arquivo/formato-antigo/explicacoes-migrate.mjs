/**
 * explicacoes-migrate.mjs: the one-off move of the AI law explanations from the three old folders
 * (tools/explicacoes-gemini/, tools/explicacoes-votatu/, tools/explicacoes-claro/) to tools/explicacoes/{votatu-opus,gemini,por-fazer,motor}
 * (plan: docs/ToDo/plano-organizar-explicacoes.md).
 *
 * A pure function of the old folders (+ web/public/data/resumos.json): run again on a restored copy of them it gives the same result.
 * It stops, writing nothing, when the old folders are gone or tools/explicacoes/ already exists (delete it first to run again).
 * Delete this file once the merge to `release` is done.
 *
 *   node tools/explicacoes-migrate.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { checkDraft, OPUS_MODEL } from './lib/explicacoes.mjs';

const T = import.meta.dirname, ROOT = path.join(T, '..');
const OLD = { gemini: path.join(T, 'explicacoes-gemini'), votatu: path.join(T, 'explicacoes-votatu'), claro: path.join(T, 'explicacoes-claro') };
const NEW = path.join(T, 'explicacoes');
const N = (...p) => path.join(NEW, ...p);
if (!fs.existsSync(OLD.gemini)) { console.log('tools/explicacoes-gemini/ does not exist: nothing to migrate (already done).'); process.exit(0); }
if (fs.existsSync(NEW)) { console.log('tools/explicacoes/ already exists: delete it first to migrate again.'); process.exit(1); }

const readJson = p => JSON.parse(fs.readFileSync(p, 'utf8').replace(/^﻿/, ''));
const ids = d => (fs.existsSync(d) ? fs.readdirSync(d).filter(x => x.endsWith('.json')).map(x => x.slice(0, -5)).sort() : []);
const dirJson = d => Object.fromEntries(ids(d).map(id => [id, readJson(path.join(d, id + '.json'))]));
const st = readJson(path.join(OLD.gemini, 'state.json'));
const resumos = readJson(path.join(ROOT, 'web/public/data/resumos.json')).items;
const sonnet = dirJson(path.join(OLD.votatu, 'done')), claro = dirJson(path.join(OLD.claro, 'done'));
const ready = new Set(ids(path.join(OLD.gemini, 'ready'))), draft = new Set(ids(path.join(OLD.gemini, 'draft')));
const FIELDS = ['tituloSimples', 'cardText', 'hoje', 'oQueMudaria', 'quemSeriaAfetado', 'porque', 'quando', 'naPratica'];
const REDO_DROP = ['badLog', 'blind', 'doneOn', 'lastWords', 'lastVerdict', 'note', 'stuck', 'revives', 'revivedOn', 'solo', 'issues'];

for (const d of ['votatu-opus', 'gemini', 'por-fazer', 'motor/briefs', 'motor/trabalho']) fs.mkdirSync(N(d), { recursive: true });
const out = (dir, id, j) => fs.writeFileSync(N(dir, id + '.json'), JSON.stringify(j, null, 1));
const laws = {}, where = {}, redo = [], notApplied = [];

/** The package `publish` made for a law from its Opus rewrite (old buildPackages + withClaro), or null when that rewrite was not applied. */
function opusPackage(id) {
  const c = claro[id], L = st.laws[id], r = resumos[id], j = sonnet[id];
  if (!c || !L || !r || !c.sha256) return null;
  let by, on, sha;
  if (j) { if (j.sha256 && r.sha256 && j.sha256 !== r.sha256) return null; by = 'Claude (Sonnet)'; sha = j.sha256 ?? r.sha256 ?? null; }
  else {
    if (!ready.has(id) && !(L.status === 'publish' && draft.has(id))) return null;
    if (L.sha256 && r.sha256 && L.sha256 !== r.sha256) return null;
    by = st.model; sha = L.sha256 ?? r.sha256 ?? null;
  }
  if (c.sha256 !== sha) return null;
  const p = Object.fromEntries(FIELDS.filter(k => c[k] !== undefined).map(k => [k, c[k]]));
  if (checkDraft(id, { id, ...p }, { stage: 'draft' }).length) return null;
  return { id, ...p, sha256: sha, made: { by, reviewedBy: OPUS_MODEL, on: c.doneOn ?? null }, ...(c.notas ? { notas: c.notas } : {}) };
}

const newFormat = j => 'naPratica' in j && !('oQueOTextoNaoDiz' in j);
const stub = (id, L) => ({ id, porFazer: true, link: L.link, pages: L.pages, sha256: L.sha256 });
const work = id => ['report', 'bad', 'history'].flatMap(d => (fs.existsSync(path.join(OLD.gemini, d)) ? fs.readdirSync(path.join(OLD.gemini, d)).filter(x => x.startsWith(id + '.')).map(x => [d, x]) : []));

for (const [id, L0] of Object.entries(st.laws)) {
  const L = { ...L0 };
  const op = opusPackage(id);
  if (op) {
    out('votatu-opus', id, op); delete L.note;
    laws[id] = { ...L, stage: 'done', status: 'opus', votaTu: true }; where[id] = 'votatu-opus'; continue;
  }
  if (claro[id]) notApplied.push(id);
  const rf = path.join(OLD.gemini, 'ready', id + '.json');
  const j = ready.has(id) ? readJson(rf) : null;
  if (j && newFormat(j) && !claro[id]) {
    fs.copyFileSync(rf, N('gemini', id + '.json'));
    laws[id] = L.status === 'publish' ? L : { ...L, stage: 'done', status: 'publish' }; where[id] = 'gemini'; continue;
  }
  if (j) {
    // the old format (no naPratica, or still the old sixth section): Gemini redoes it, from nothing
    for (const k of REDO_DROP) delete L[k];
    laws[id] = { ...L, stage: 'write', round: 0, tries: 0, status: null, redo: true };
    out('por-fazer', id, stub(id, L)); where[id] = 'por-fazer'; redo.push(id); continue;
  }
  // never done (null), stuck (review) or a Sonnet/claro law whose rewrite could not be applied and has no ready file
  if (L.status === 'sonnet') { for (const k of REDO_DROP) delete L[k]; Object.assign(L, { stage: 'write', round: 0, tries: 0, status: null, redo: true }); redo.push(id); laws[id] = L; out('por-fazer', id, stub(id, L)); where[id] = 'por-fazer'; continue; }
  laws[id] = L; where[id] = 'por-fazer';
  if (draft.has(id) && !L.status?.startsWith('sonnet')) fs.copyFileSync(path.join(OLD.gemini, 'draft', id + '.json'), N('por-fazer', id + '.json'));
  else out('por-fazer', id, stub(id, L));
  for (const [d, x] of work(id)) fs.copyFileSync(path.join(OLD.gemini, d, x), N('motor/trabalho', x));
}
fs.writeFileSync(N('motor/state.json'), JSON.stringify({ ...st, laws }, null, 1));

// briefs and cache
for (const f of fs.readdirSync(path.join(OLD.gemini, 'briefs'))) fs.copyFileSync(path.join(OLD.gemini, 'briefs', f), N('motor/briefs', f));
fs.copyFileSync(path.join(OLD.votatu, 'BRIEF-votatu.md'), N('motor/briefs/BRIEF-votatu.md'));
fs.copyFileSync(path.join(OLD.claro, 'BRIEF.md'), N('motor/briefs/BRIEF-claro.md'));
if (fs.existsSync(path.join(OLD.gemini, '.cache'))) fs.renameSync(path.join(OLD.gemini, '.cache'), N('motor/.cache'));
for (const d of Object.values(OLD)) fs.rmSync(d, { recursive: true, force: true });

const count = f => Object.values(where).filter(w => w === f).length;
console.log(`laws ${Object.keys(laws).length}: votatu-opus ${count('votatu-opus')}, gemini ${count('gemini')}, por-fazer ${count('por-fazer')} (of which redo ${redo.length})`);
console.log(`Opus rewrites not applied (law goes to por-fazer or stays as Gemini): ${notApplied.length}${notApplied.length ? ' ' + notApplied.join(',') : ''}`);
