/**
 * explicacoes.mjs — relator.pt
 *
 * The AI explanation of every law (simple title, card text, six sections) lives in three folders of tools/explicacoes/, plus one for the machine:
 *   votatu-opus/<id>.json  final package written by Claude Opus (the Vota tu laws): on the site
 *   gemini/<id>.json       final package written by Gemini (six sections with «Na prática»): on the site
 *   por-fazer/<id>.json    a law still to do: a stub ({ porFazer: true, link, pages, sha256 }) or Gemini's draft in progress; NOT on the site.
 *                          A finished law (status publish) moves to gemini/ by itself; `redo` laws (their official text changed) wait here until written again.
 *   motor/                 state.json (where each law is), briefs/, trabalho/ (checker reports, refused answers, drafts of laws in progress), .cache/ (PDFs)
 * Each law is in exactly one of the three folders: status opus → votatu-opus, publish → gemini, null or review → por-fazer.
 * Gemini loop: write → check → fix → check (at most 2 fix rounds, rules in lib/explicacoes.mjs); no human review. `publish` writes the site's
 * file, web/public/ia/explicacoes.json (buildPackages), from votatu-opus/ and gemini/ only. Not part of `npm run data`: deploy-prod.yml runs
 * `publish` before the build and `run` + `publish` after the deploy; the daily job (explicacoes-gemini.yml) commits tools/explicacoes/.
 *
 * Restartable: motor/state.json says where each law is, and every answer is saved the moment it is valid. A run stops at its call cap, its
 * deadline or a daily-quota answer; the next run carries on from the files. Laws already in flight finish first.
 *
 *   *_GEMINI_API_KEY         one or more keys: every variable ending in _GEMINI_API_KEY (GitHub secrets given only to this step; variables locally).
 *                            A key refused for the day (daily quota, billing, 401/403) is retired and the next one takes over; the run ends when none is left.
 *   VP_EXPL_MAX_CALLS        optional cap on API calls per run (default: none; every attempt counts). The run records the call at which Gemini refuses
 *   VP_EXPL_MINUTES=40       start no call after this many minutes
 *   VP_EXPL_GIVEUP_MINUTES=15  end the run when no call was accepted for this long (a 503 "high demand" is the model being full: waits double 20 s → 5 min)
 *   VP_EXPL_MODEL            default gemini-3.5-flash-lite
 *   VP_EXPL_BATCH=3          laws per call (short ones only: each ≤ 10 pages, ≤ 24 together; longer laws and PDF-fed ones go alone; 1 = batching off)
 *   VP_EXPL_ONLY=377218,...  only these law ids (a local trial)
 *
 * Usage: node tools/explicacoes.mjs [run|status|publish|numbers|validate]
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  BATCH_MAX_LAWS, BATCH_MAX_PAGES, MAX_TRIES, MODEL as DEFAULT_MODEL, SOLO_ABOVE_PAGES, afterCheck, answerText, batchSystemPrompt, checkDraft, checkReport,
  needsPdf, parseJson, planBatches, poolIds, request, splitBatch, tierFor, userPartsBatch, withPages, words, sectionsText,
  checkWarnings, cutWithoutSource, numbersLost, budgetIssues, buildPackages, checkVotaTuDraft, checkVotaTuReport, votaTuIssues,
  BLIND_BATCH, BLIND_SYSTEM, blindParts, acceptBlind, needsRecheck
} from './lib/explicacoes.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const DIR = path.join(HERE, 'explicacoes');
const CACHE = path.join(DIR, 'motor', '.cache'); // PDFs and extracted text: rebuilt on demand, never committed
/**
 * Every environment variable whose name ends in _GEMINI_API_KEY is a key (DMYTRO_GEMINI_API_KEY, …; the old plain GEMINI_API_KEY is gone), so adding a key is one line in the
 * workflow. Each key should belong to its own Google project: the daily quota is per project, two keys of one project share it.
 */
const KEYS = [...new Set(Object.entries(process.env).filter(([n, v]) => /_GEMINI_API_KEY$/.test(n) && v?.trim()).map(([, v]) => v.trim()))]
  .map(key => ({ key, dead: null, uses: 0 }));
const KEY = KEYS.length > 0;
const MODEL = process.env.VP_EXPL_MODEL || DEFAULT_MODEL;
// No call cap by default: the run goes on until every key has been refused for the day (or the deadline). VP_EXPL_MAX_CALLS still sets one, e.g. for a trial.
const MAX_CALLS = Number(process.env.VP_EXPL_MAX_CALLS ?? Infinity);
const DEADLINE = Date.now() + Number(process.env.VP_EXPL_MINUTES ?? 40) * 60_000;
const CONCURRENCY = 3 * Math.max(KEYS.length, 1);
const BATCH = Number(process.env.VP_EXPL_BATCH ?? BATCH_MAX_LAWS); // laws per call; 1 = the old one-law-per-call behaviour
const ONLY = (process.env.VP_EXPL_ONLY ?? '').split(',').map(s => s.trim()).filter(Boolean);
for (const d of ['votatu-opus', 'gemini', 'por-fazer', 'motor/trabalho', 'motor/briefs', 'motor/.cache']) fs.mkdirSync(path.join(DIR, d), { recursive: true });

const F = (...p) => path.join(DIR, ...p);
const WORK = (...p) => F('motor', 'trabalho', ...p); // checker reports, refused answers and drafts: only of the laws still in progress
const STATE = F('motor', 'state.json');
const load = () => (fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, 'utf8')) : { model: MODEL, laws: {}, runs: [] });
const save = s => { fs.writeFileSync(STATE + '.tmp', JSON.stringify(s, null, 1)); fs.renameSync(STATE + '.tmp', STATE); };
const idsIn = d => (fs.existsSync(F(d)) ? fs.readdirSync(F(d)).filter(x => x.endsWith('.json')).map(x => x.slice(0, -5)) : []);
const readIf = (...p) => (fs.existsSync(F(...p)) ? JSON.parse(fs.readFileSync(F(...p), 'utf8')) : undefined);
const dirJson = d => Object.fromEntries(idsIn(d).map(id => [id, readIf(d, id + '.json')]));
/** A stub in por-fazer/ is a law waiting for its first draft (no card text yet); a draft in progress has one. */
const isStub = j => !j?.cardText;
const resumosItems = () => JSON.parse(fs.readFileSync(path.join(ROOT, 'web/public/data/resumos.json'), 'utf8')).items;
const stubOf = (id, L) => ({ id, porFazer: true, link: L.link, pages: L.pages, sha256: L.sha256 });
/** A law's files in motor/trabalho/ (reports, refused answers, drafts) go when the law is done: the git history keeps them. */
const clearWork = id => { for (const x of fs.readdirSync(WORK())) if (x.startsWith(id + '.')) fs.unlinkSync(WORK(x)); };
/**
 * A finished law (status publish) has its file moved por-fazer/ → gemini/ and its working files deleted; nobody moves files by hand.
 * Runs at the start and the end of every run, also without a key, so finished work never waits in por-fazer/.
 */
function promoteFinished(st) {
  let n = 0;
  for (const [id, L] of Object.entries(st.laws)) {
    const d = F('por-fazer', id + '.json');
    if (L.status !== 'publish' || !fs.existsSync(d) || isStub(readIf('por-fazer', id + '.json'))) continue;
    fs.renameSync(d, F('gemini', id + '.json')); clearWork(id); delete L.redo; n++;
  }
  if (n) { save(st); console.log(`${n} finished law(s) moved from por-fazer/ to gemini/`); }
}
/** How the site names the models a package was made or reviewed with (Sonnet: `made.by` of the Vota tu packages Opus rewrote). */
const MODEL_LABELS = { 'gemini-3.5-flash-lite': 'Gemini 3.5 Flash-Lite', 'Claude (Sonnet)': 'Claude Sonnet', 'Claude (Opus)': 'Claude Opus' };
const today = () => new Date().toISOString().slice(0, 10);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const briefs = Object.fromEntries([['write', 'BRIEF-writer-v5.md'], ['check', 'BRIEF-checker-v2.md'], ['fix', 'BRIEF-fix-v5.md']]
  .map(([k, f]) => [k, fs.readFileSync(F('motor', 'briefs', f), 'utf8')]));
/** The Vota tu game rules (card, neutral words, secret author, blind test), appended to the prompt of a pool law. */
const VOTATU_BRIEF = fs.readFileSync(F('motor', 'briefs', 'BRIEF-votatu.md'), 'utf8');

// ---------------------------------------------------------------- the pool
/**
 * Who gets a Gemini explanation: every initiative with a text in resumos.json. A Vota tu pool law is marked `votaTu` and gets the game's rules
 * (BRIEF-votatu.md, the blind test, votaTuIssues). Folders and state agree here: a law with an Opus file whose sha256 still matches resumos.json is
 * `opus`; one whose text changed loses its Opus file (git keeps it) and goes back to Gemini. A new law gets a stub in por-fazer/, and every law
 * without a status (or stuck in review) has a file there.
 */
function syncPool(st) {
  const votes = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/public/data/votes.json'), 'utf8')).votes;
  const resumos = resumosItems();
  const pool = new Set(poolIds(votes));
  const isLei = new Set(votes.filter(v => v.kind === 'lei').map(v => String(v.iniId)));
  for (const id of idsIn('votatu-opus')) {
    const L = st.laws[id], r = resumos[id], j = readIf('votatu-opus', id + '.json');
    // Only a law whose text really changed (same law, new sha256) loses its Opus package. Missing from today's resumos.json, missing from
    // state, or an unreadable file: left alone (a data hiccup must never delete Opus work).
    if (!L || !r?.sha256 || !j?.sha256 || j.sha256 === r.sha256) { if (L && j?.sha256 === r?.sha256 && L.status !== 'opus') Object.assign(L, { stage: 'done', status: 'opus', votaTu: true }); continue; }
    // The law's text changed since the Opus package was written: the package goes (git keeps it), Gemini writes the law again.
    fs.unlinkSync(F('votatu-opus', id + '.json'));
    if (L) Object.assign(L, { stage: 'write', round: 0, tries: 0, status: null, redo: true });
  }
  for (const [id, e] of Object.entries(resumos)) {
    if (st.laws[id]) continue;
    if (!e?.link || !e.pages) continue; // no text, or no readable page count: nothing to explain
    st.laws[id] = { stage: 'write', round: 0, tries: 0, status: null, pages: e.pages, link: e.link, sha256: e.sha256, lei: isLei.has(id), ...(pool.has(id) ? { votaTu: true } : {}) };
  }
  for (const [id, L] of Object.entries(st.laws)) {
    // The official text changed (same law, new sha256): a Gemini package or a draft of the old text is worthless, and publish would hide it for
    // good (sha256 mismatch). The law starts again from the new text, first in the queue; its old package goes (git keeps it).
    const r = resumos[id];
    if (L.status !== 'opus' && r?.sha256 && L.sha256 && r.sha256 !== L.sha256 && r.link && r.pages) {
      for (const k of ['tier', 'usePdf', 'solo', 'blind', 'badLog', 'doneOn', 'lastWords', 'lastVerdict', 'note', 'stuck', 'revives', 'revivedOn', 'issues']) delete L[k];
      Object.assign(L, { sha256: r.sha256, link: r.link, pages: r.pages, stage: 'write', round: 0, tries: 0, status: null, redo: true });
      if (fs.existsSync(F('gemini', id + '.json'))) fs.unlinkSync(F('gemini', id + '.json'));
      fs.writeFileSync(F('por-fazer', id + '.json'), JSON.stringify(stubOf(id, L), null, 1));
      clearWork(id);
      for (const x of [id + '.pdf', id + '.txt']) if (fs.existsSync(path.join(CACHE, x))) fs.unlinkSync(path.join(CACHE, x));
      console.log(`${id}: official text changed, explained again`);
    }
    if (!L.status && pool.has(id)) L.votaTu = true;
    // No page limit: laws parked as title-only for being over 100 pages go back into the queue. Long ones run alone (SOLO_ABOVE_PAGES).
    if (L.status === 'title-only' && /pages > \d+/.test(L.note ?? '')) Object.assign(L, { status: null, stage: 'write', round: 0, tries: 0, note: undefined });
    if ((!L.status || L.status === 'review') && !fs.existsSync(F('por-fazer', id + '.json'))) fs.writeFileSync(F('por-fazer', id + '.json'), JSON.stringify(stubOf(id, L), null, 1));
  }
}

/** The law's original: the PDF bytes (always cached) and its extracted text. Needs pdftotext (poppler-utils). */
async function source(id, L) {
  const pdf = path.join(CACHE, id + '.pdf'), txt = path.join(CACHE, id + '.txt');
  if (!fs.existsSync(pdf)) {
    let buf, last;
    for (let a = 0; a < 3 && !buf; a++) {
      try {
        const res = await fetch(L.link, { redirect: 'follow' });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        buf = Buffer.from(await res.arrayBuffer());
      } catch (e) { last = e; await sleep(1500 * (a + 1)); }
    }
    if (!buf) throw new Error('download failed: ' + last);
    if (buf.subarray(0, 4).toString('latin1') !== '%PDF') throw new Error('not a PDF');
    fs.writeFileSync(pdf, buf);
  }
  if (!fs.existsSync(txt)) {
    const raw = execFileSync('pdftotext', ['-enc', 'UTF-8', pdf, '-'], { maxBuffer: 256 * 1024 * 1024 }).toString('utf8');
    fs.writeFileSync(txt, withPages(raw));
  }
  const original = fs.readFileSync(txt, 'utf8');
  if (!L.tier) { L.usePdf = needsPdf(original); L.tier = tierFor(L.pages, original); }
  return { original, pdf: L.usePdf ? fs.readFileSync(pdf) : null };
}

// ---------------------------------------------------------------- the API
let calls = 0, tokensIn = 0, tokensOut = 0, halted = null;
// "This model is currently experiencing high demand" (503) is the model being full, for every key at once: asking again in 20 s only adds load
// (23 Nov 2026: 369 of 388 calls refused, the step ran its whole 40 minutes). So refusals of that kind are counted across calls, the wait doubles
// with each one in a row (20 s up to 5 min), any accepted call starts it over, and a run that has had no accepted call for GIVE_UP_MS ends.
let overloadStreak = 0, lastOkAt = Date.now();
const GIVE_UP_MS = Number(process.env.VP_EXPL_GIVEUP_MINUTES ?? 15) * 60_000;
const overloadWait = streak => Math.min(20_000 * 2 ** (streak - 1), 5 * 60_000);
/** Every call the API did not accept, with the number of the call it was (counted from 1 in this run) and the time. */
const events = [];
// A quota or key refusal is kept whole (it names the quota and its limit, which we need to know); anything else is cut to 300 characters.
const note = (status, msg) => { const e = { call: calls, at: new Date().toISOString(), status, msg: String(msg).slice(0, [401, 403, 429].includes(status) ? 4000 : 300) }; events.push(e); console.log(`::warning title=Gemini recusou a chamada ${e.call}::${e.status} ${e.msg}`); };
const URL = m => `https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`;
/** The live key that has been used least (so the keys share the work); null when every key has been refused for the day. */
const nextKey = () => KEYS.filter(k => !k.dead).sort((a, b) => a.uses - b.uses)[0] ?? null;
/** A refusal that lasts the rest of the day (daily quota, billing, a bad or blocked key): that key is done, the others carry on. A per-minute limit is waited out. */
const keyIsOut = (status, text) => status === 401 || status === 403 || (status === 429 && /per\s?day|daily|billing/i.test(text));
async function callGemini(body) {
  for (let attempt = 1; ; attempt++) {
    if (halted) throw new Error('halted: ' + halted);
    if (calls >= MAX_CALLS) { halted = `call cap ${MAX_CALLS} reached`; throw new Error('halted: ' + halted); }
    if (Date.now() > DEADLINE) { halted = 'deadline'; throw new Error('halted: deadline'); }
    const k = nextKey();
    if (!k) { halted = `every key refused: ${KEYS.map((x, i) => `#${i + 1} ${x.dead}`).join(' | ')}`; throw new Error('halted: ' + halted); }
    calls++; k.uses++;
    let res, text;
    try {
      res = await fetch(URL(MODEL), { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': k.key }, body: JSON.stringify(body), signal: AbortSignal.timeout(5 * 60_000) });
      text = await res.text();
    } catch (e) { note('network', e.message ?? e); if (attempt >= 3) throw e; await sleep(20_000 * attempt); continue; }
    if (res.ok) {
      const j = JSON.parse(text);
      tokensIn += j.usageMetadata?.promptTokenCount ?? 0; tokensOut += j.usageMetadata?.candidatesTokenCount ?? 0;
      overloadStreak = 0; lastOkAt = Date.now();
      return j;
    }
    note(res.status, text);
    // A daily or billing limit retires this key and the call goes to the next one (the run ends only when none is left); a per-minute limit or an outage is waited out.
    if (keyIsOut(res.status, text)) {
      k.dead = `${res.status} at call ${calls}`;
      console.log(`::warning title=Chave Gemini #${KEYS.indexOf(k) + 1} esgotada::${res.status}; ${KEYS.filter(x => !x.dead).length} of ${KEYS.length} keys left`);
      attempt--; continue;
    }
    if (res.status >= 500) {
      overloadStreak++;
      const wait = overloadWait(overloadStreak);
      if (Date.now() - lastOkAt > GIVE_UP_MS || Date.now() + wait > DEADLINE) {
        halted = `model overloaded (${res.status}): no call accepted for ${Math.round((Date.now() - lastOkAt) / 60_000)} min, ${overloadStreak} refusals in a row; the laws stay queued for the next run`;
        throw new Error('halted: ' + halted);
      }
      if (attempt < 4) { console.log(`Gemini ${res.status}: ${overloadStreak} refusal(s) in a row, waiting ${wait / 1000} s`); await sleep(wait); continue; }
      // The model's outage is not the law's fault: callers leave the laws as they are (no try spent) and ask again later.
      throw Object.assign(new Error(`${res.status} ${text.slice(0, 300)}`), { transient: true });
    }
    if (res.status === 429 && attempt < 4) { await sleep(65_000); continue; }
    throw new Error(`${res.status} ${text.slice(0, 300)}`);
  }
}

// ---------------------------------------------------------------- one call, one stage, one or several laws
/**
 * Until 23 Nov 2026 a 503 "high demand" (the model full, nothing to do with the law) was counted as a refused answer, and three of them marked the law
 * stuck for good (26 Vota tu laws that day). A stuck law whose every refusal was a 5xx goes back to the stage it failed at, with its tries back.
 */
function unstickOutages(st) {
  let n = 0;
  for (const L of Object.values(st.laws)) {
    if (!L.stuck || L.status !== 'review' || !L.badLog?.length) continue;
    const m = L.badLog.map(b => /^(write|check|fix|blind) r\d+(?: \(batch\))?: 5\d\d\b/.exec(b));
    if (m.some(x => !x)) continue;
    Object.assign(L, { stage: m.at(-1)[1] === 'blind' ? 'check' : m.at(-1)[1], status: null, tries: 0, badLog: [] });
    delete L.stuck; delete L.note; n++;
  }
  if (n) console.log(`${n} law(s) stuck only by model outages (503) put back to work`);
}

/**
 * Nothing stays without an explanation for good (2026-12-02): a law parked as stuck (Gemini refused its answers three times, or its text could not
 * be read) gets a fresh set of tries on a later day, back at the stage it stopped at: once a day for the first MAX_REVIVES times, then once a
 * week for good, so every law is tried again sooner or later at a cost of MAX_TRIES calls a week at most. The refusals are kept (badLog): the
 * retry prompt tells Gemini why its earlier answers were refused (lib head()). A `review` without `stuck` (the checker still found fault after
 * every fix round) starts again from nothing a week later, for good: a new draft, new checks. It never reaches gemini/ until it passes.
 */
const MAX_REVIVES = 3;
const daysSince = d => (d ? (Date.parse(today()) - Date.parse(d)) / 86_400_000 : Infinity);
function reviveStuck(st) {
  let n = 0;
  for (const [id, L] of Object.entries(st.laws)) {
    if (L.status === 'review' && !L.stuck) {
      if (daysSince(L.revivedOn ?? L.doneOn) < 7) continue;
      for (const k of ['blind', 'badLog', 'doneOn', 'lastWords', 'lastVerdict', 'note', 'issues', 'solo']) delete L[k];
      Object.assign(L, { stage: 'write', round: 0, tries: 0, status: null, revives: (L.revives ?? 0) + 1, revivedOn: today() });
      clearWork(id);
      fs.writeFileSync(F('por-fazer', id + '.json'), JSON.stringify(stubOf(id, L), null, 1));
      n++;
      continue;
    }
    if (!L.stuck || L.status !== 'review' || daysSince(L.revivedOn) < ((L.revives ?? 0) >= MAX_REVIVES ? 7 : 1)) continue;
    const m = /at (write|check|fix|blind) r(\d+)/.exec(L.note ?? '');
    Object.assign(L, { stage: !m ? 'write' : m[1] === 'blind' ? 'check' : m[1], round: m ? Number(m[2]) : 0, status: null, tries: 0, badLog: (L.badLog ?? []).slice(-6), revives: (L.revives ?? 0) + 1, revivedOn: today() });
    delete L.stuck; delete L.note; n++;
  }
  if (n) console.log(`${n} law(s) that failed (stuck or refused by the checker) tried again`);
}

/** A refused answer for one law: a try is spent, the bad answer is kept, and a law that failed inside a batch goes alone from now on. */
function refuse(st, id, stage, bad, j, inBatch) {
  const L = st.laws[id];
  L.tries = (L.tries || 0) + 1;
  if (inBatch) L.solo = true;
  (L.badLog ||= []).push(`${stage} r${L.round}${inBatch ? ' (batch)' : ''}: ${bad.join('; ')}`);
  if (j) fs.writeFileSync(WORK(`${id}.${stage}.r${L.round}.${Date.now()}.json`), JSON.stringify(j, null, 1));
  if (L.tries >= MAX_TRIES) Object.assign(L, { stage: 'done', status: 'review', stuck: true, note: `stuck: ${MAX_TRIES} answers at ${stage} r${L.round} were refused` });
}

/** A valid answer for one law: save it and move the law to its next stage. */
function accept(st, id, stage, j) {
  const L = st.laws[id];
  L.tries = 0;
  if (stage === 'write') {
    fs.writeFileSync(F('por-fazer', id + '.json'), JSON.stringify(j, null, 1));
    fs.writeFileSync(WORK(`${id}.draft0.json`), JSON.stringify(j, null, 1));
    Object.assign(L, { stage: 'check', lastWords: words(sectionsText(j)) });
  } else if (stage === 'fix') {
    fs.writeFileSync(F('por-fazer', id + '.json'), JSON.stringify(j, null, 1));
    fs.writeFileSync(WORK(`${id}.draft${L.round + 1}.json`), JSON.stringify(j, null, 1));
    // A shortcut to save calls: a fix of wording-only problems (no high, no left-out must-cover article, no blind-test tell, no
    // content issue by the checker) is published by the script's own checks, with no second checker. A Vota tu card must also pass the game's script checks.
    const prev = JSON.parse(fs.readFileSync(WORK(`${id}.r${L.round}.json`), 'utf8'));
    const scriptBlock = L.votaTu ? votaTuIssues(j, {}, { round: 0, maxRounds: 99 }).filter(x => x.severity !== 'low') : [];
    if (!needsRecheck(prev) && !scriptBlock.length) Object.assign(L, { stage: 'done', status: 'publish', round: L.round + 1, lastWords: words(sectionsText(j)), doneOn: today(), note: 'published after a wording-only fix, no second check' });
    else Object.assign(L, { stage: 'check', round: L.round + 1, lastWords: words(sectionsText(j)) });
  } else {
    // No review after the loop: the published cap and the simple title are the loop's job now (lib budgetIssues), while a fix round is left.
    // A Vota tu law also gets the game's script issues (card length, legal words, card opening, every blind-test tell: medium, it blocks).
    const draft = JSON.parse(fs.readFileSync(F('por-fazer', id + '.json'), 'utf8'));
    const extra = [...budgetIssues(draft, { tier: L.tier, round: L.round }), ...(L.votaTu ? votaTuIssues(draft, j, { round: L.round }) : [])].map(x => ({ ...x, by: 'script' }));
    if (extra.length) j.issues = [...j.issues, ...extra];
    fs.writeFileSync(WORK(`${id}.r${L.round}.json`), JSON.stringify(j, null, 1));
    const next = afterCheck(L.round, j);
    L.lastVerdict = j.verdict;
    Object.assign(L, next, next.status ? { doneOn: today() } : {});
  }
}

/** One API call for these laws, all at the same stage (planBatches made sure). Each law's answer is judged on its own: a good one is kept even if its neighbour's was not. */
async function stepBatch(st, ids) {
  const stage = st.laws[ids[0]].stage;
  const vt = !!st.laws[ids[0]].votaTu; // planBatches never mixes Vota tu and plain laws in one call
  const inBatch = ids.length > 1;
  const laws = [];
  for (const id of ids) {
    const L = st.laws[id];
    const ctx = { ...(await source(id, L)) };
    if (stage !== 'write') ctx.draft = JSON.parse(fs.readFileSync(F('por-fazer', id + '.json'), 'utf8'));
    if (stage === 'fix') ctx.report = JSON.parse(fs.readFileSync(WORK(`${id}.r${L.round}.json`), 'utf8'));
    laws.push({ id, L, ctx });
  }
  let answers, why;
  try {
    const j = parseJson(answerText(await callGemini(request(stage, batchSystemPrompt(stage, briefs, ids.length, vt ? VOTATU_BRIEF : null), userPartsBatch(stage, laws)))));
    answers = splitBatch(ids, j);
  } catch (e) {
    if (halted || e.transient) throw e;
    why = String(e.message ?? e);
  }
  for (const id of ids) {
    const j = answers?.[id];
    const txtFile = path.join(CACHE, id + '.txt');
    const opts = { tier: st.laws[id].tier, stage: 'draft', source: fs.existsSync(txtFile) ? fs.readFileSync(txtFile, 'utf8') : '' };
    // A Vota tu report carries the blind test of the separate call (title and card only), whatever the checker wrote there.
    if (vt && stage === 'check' && j && typeof j === 'object') { const b = st.laws[id].blind; if (b?.round === st.laws[id].round) j.blind = { guess: b.guess, tells: b.tells }; else delete j.blind; }
    const bad = why ? [why] : j === undefined ? ['not in the answer'] : stage === 'check' ? (vt ? checkVotaTuReport : checkReport)(id, j) : (vt ? checkVotaTuDraft : checkDraft)(id, j, opts);
    if (bad.length) refuse(st, id, stage, bad, j, inBatch); else accept(st, id, stage, j);
  }
  save(st);
}

/** A Vota tu law at check whose current draft has no blind test yet (a fix makes a new draft, so it needs a new one). */
const needsBlind = L => L.votaTu && !L.status && L.stage === 'check' && L.blind?.round !== L.round;
/**
 * The blind test of these Vota tu laws, BLIND_BATCH per call: the model sees only each law's simple title and card, so its guess cannot lean on
 * the original or the six sections (the checker, who reads everything, skips rule R). The result is kept in state.json (L.blind, for this round)
 * and put into the checker's report by stepBatch. A law with no valid answer spends a try and is asked again in the next window.
 */
async function blindStep(st, ids) {
  for (let k = 0; k < ids.length && !halted; k += BLIND_BATCH) {
    const batch = ids.slice(k, k + BLIND_BATCH).map(id => ({ id, ...JSON.parse(fs.readFileSync(F('por-fazer', id + '.json'), 'utf8')) }));
    let ok = {}, why = null;
    try { ok = acceptBlind(parseJson(answerText(await callGemini(request('check', BLIND_SYSTEM, blindParts(batch))))), batch); }
    catch (e) { if (halted) return; if (e.transient) continue; why = String(e.message ?? e); }
    for (const { id } of batch) {
      if (ok[id]) Object.assign(st.laws[id], { blind: { round: st.laws[id].round, ...ok[id] }, tries: 0 });
      else refuse(st, id, 'blind', [why ?? 'no valid blind answer'], null, false);
    }
    save(st);
  }
}

/** A law that cannot even be read (download, text) spends a try; after MAX_TRIES it is parked for review. */
function failLaw(st, id, e) {
  const L = st.laws[id];
  (L.badLog ||= []).push(`${L.stage}: ${e.message ?? e}`);
  L.tries = (L.tries || 0) + 1;
  if (L.tries >= MAX_TRIES) Object.assign(L, { stage: 'done', status: 'review', stuck: true, note: `stuck: ${e.message ?? e}` });
  save(st);
  console.log(`::warning title=Explicação não feita::${id}: ${e.message ?? e}`);
}

async function run() {
  promoteFinished(load());
  if (!KEY) { console.log('::warning title=Explicações: sem chamadas à IA::No *_GEMINI_API_KEY is set. Nothing else was done.'); return; }
  const st = load();
  st.model = MODEL;
  syncPool(st);
  unstickOutages(st);
  reviveStuck(st);
  // What is in flight finishes before a new law starts (fix, check, write); then the laws to redo (their official text changed, first in the queue),
  // then Vota tu laws (the games), then 'lei' kinds, then the rest, shortest first. A law no longer in resumos.json (its text withdrawn) waits, no call spent.
  const resumos = resumosItems();
  const rank = { fix: 0, check: 1, write: 2 };
  const queue = Object.entries(st.laws)
    .filter(([id, L]) => !L.status && resumos[id] && (!ONLY.length || ONLY.includes(id)))
    .sort((a, b) => rank[a[1].stage] - rank[b[1].stage] || (b[1].redo ? 1 : 0) - (a[1].redo ? 1 : 0) || (b[1].votaTu ? 1 : 0) - (a[1].votaTu ? 1 : 0) || (b[1].lei ? 1 : 0) - (a[1].lei ? 1 : 0) || a[1].pages - b[1].pages)
    .map(([id]) => id);
  save(st);
  console.log(`explicações (${MODEL}): ${queue.length} laws waiting, ${KEYS.length} key(s), cap ${MAX_CALLS} calls, up to ${BATCH} laws per call (each ≤ ${SOLO_ABOVE_PAGES} pages, ≤ ${BATCH_MAX_PAGES} together)`);
  const count = () => { const c = { publish: 0, review: 0 }; for (const L of Object.values(st.laws)) if (L.status in c) c[L.status]++; return c; };
  const before = count();
  const WINDOW = CONCURRENCY * Math.max(BATCH, 1); // laws open at once: they go write → check → fix … to the end before the next ones are taken
  while (!halted) {
    const open = queue.filter(id => !st.laws[id].status).slice(0, WINDOW);
    if (!open.length) break;
    // Its source (download, text) says whether a law goes by PDF, and that decides whether it can share a call.
    for (const id of open) { try { await source(id, st.laws[id]); } catch (e) { failLaw(st, id, e); } }
    // Vota tu laws about to be checked get their blind test first (one call per BLIND_BATCH laws); one still without it waits for the next window.
    const blind = open.filter(id => needsBlind(st.laws[id]));
    if (blind.length) await blindStep(st, blind);
    if (halted) break;
    const plan = planBatches(open.filter(id => !st.laws[id].status && st.laws[id].tier && !needsBlind(st.laws[id])).map(id => { const L = st.laws[id]; return { id, stage: L.stage, group: L.votaTu ? 'votatu' : '', pages: L.pages, solo: L.solo || L.usePdf }; }), { maxLaws: BATCH });
    let next = 0;
    await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
      while (next < plan.length && !halted) {
        const ids = plan[next++];
        try { await stepBatch(st, ids); } catch (e) {
          if (halted) return;
          if (e.transient) continue; // an outage of the model: these laws are asked again, no try is spent
          for (const id of ids) { if (ids.length > 1) st.laws[id].solo = true; failLaw(st, id, e); }
        }
      }
    }));
  }
  st.runs.push({ on: new Date().toISOString(), calls, tokensIn, tokensOut, stopped: halted ?? 'queue ended', rejected: events });
  save(st);
  promoteFinished(st);
  const after = count(), explained = after.publish - before.publish, parked = after.review - before.review;
  runSummary({ explained, parked, calls, tokensIn, tokensOut, stopped: halted ?? 'queue ended', st });
  console.log(`explicações: ${explained + parked} laws finished this run, ${calls} calls (cap ${MAX_CALLS}; per key ${KEYS.map(k => k.uses).join('/')}) (${events.length} not accepted by the API${events.length ? `, the first was call ${events[0].call} at ${events[0].at}: ${events[0].status}` : ''}), ${tokensIn} tokens in / ${tokensOut} out; stopped: ${halted ?? 'queue ended'}`);
  status();
}

/**
 * What the run did, on the GitHub run page itself (2026-12-04): a ::notice annotation (top of the Annotations list) and a table on the run's Summary
 * tab (GITHUB_STEP_SUMMARY, set only on GitHub). Never throws: a summary must not fail a run.
 */
function runSummary({ explained, parked, calls, tokensIn, tokensOut, stopped, st }) {
  try {
    const laws = Object.values(st.laws);
    const done = laws.filter(L => L.status === 'publish' || L.status === 'opus').length;
    const stuck = laws.filter(L => L.stuck).length;
    const left = laws.filter(L => !L.status).length;
    console.log(`::notice title=Explicações desta corrida::${explained} leis explicadas (${parked} presas), ${done} de ${laws.length} feitas, ${left} por fazer`);
    const md = [
      '## Explicações Gemini desta corrida', '',
      `### ${explained} leis explicadas nesta corrida`, '',
      '| | |', '|---|---:|',
      `| Leis explicadas e publicadas nesta corrida | **${explained}** |`,
      `| Leis que ficaram presas (a rever) nesta corrida | ${parked} |`,
      `| Total feito (todas as corridas) | ${done} de ${laws.length} |`,
      `| Ainda por fazer | ${left} |`,
      `| Presas no total | ${stuck} |`,
      `| Chamadas ao Gemini | ${calls} |`,
      `| Tokens (entrada / saída) | ${tokensIn} / ${tokensOut} |`,
      `| Como terminou | ${stopped} |`, ''
    ].join('\n');
    if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
  } catch (e) { console.log('summary skipped: ' + e.message); }
}


function status() {
  const L = Object.values(load().laws);
  const n = f => L.filter(f).length;
  const pub = n(x => x.status === 'publish'), rev = n(x => x.status === 'review');
  console.log(`laws ${L.length}: opus ${n(x => x.status === 'opus')}, publish ${pub}, review ${rev} (${n(x => x.stuck)} stuck), in flight ${n(x => !x.status)} (Vota tu ${n(x => !x.status && x.votaTu)}), text changed ${n(x => !x.status && x.redo)}`);
  console.log(`files: votatu-opus/ ${idsIn('votatu-opus').length}, gemini/ ${idsIn('gemini').length}, por-fazer/ ${idsIn('por-fazer').length}`);
  const vt = L.filter(x => x.votaTu && (x.status === 'publish' || x.status === 'review'));
  if (vt.length) console.log(`Vota tu by Gemini: publish ${vt.filter(x => x.status === 'publish').length}, review ${vt.filter(x => x.status === 'review').length}`);
  if (pub + rev) console.log(`publish rate: ${Math.round(100 * pub / (pub + rev))}% of the ${pub + rev} finished`);
}

/**
 * `publish`: the site's file, web/public/ia/explicacoes.json (outside data/, which run.mjs replaces whole). Rewritten only when a package changed,
 * so a day with nothing new makes no commit. Needs no key and calls nothing: it reads state.json, votatu-opus/, opus/Done/ (the nightly Opus pass, tools/explicacoes-opus.mjs), gemini/ and resumos.json.
 */
function publish() {
  const st = load();
  // votatu-opus/ wins over opus/Done/, unless its text is no longer the law's: then the newer Done package (written from the new text) goes up.
  const resumos = resumosItems(), vt = dirJson('votatu-opus'), opus = { ...vt };
  for (const [id, j] of Object.entries(dirJson('opus/Done'))) if (!vt[id] || vt[id].sha256 !== resumos[id]?.sha256) opus[id] = j;
  const items = buildPackages({ laws: st.laws, opus, gemini: dirJson('gemini'), resumos, model: st.model ?? MODEL });
  const out = path.join(ROOT, 'web/public/ia/explicacoes.json');
  const old = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : null;
  const n = Object.keys(items).length;
  // The lists' index: id → simple title only (about 100 KB for every law), so a closed row can show it without loading the packages.
  const titlesOut = path.join(ROOT, 'web/public/ia/titulos.json');
  const index = Object.fromEntries(Object.entries(items).filter(([, p]) => p.tituloSimples).map(([id, p]) => [id, p.tituloSimples]));
  const oldIndex = fs.existsSync(titlesOut) ? fs.readFileSync(titlesOut, 'utf8') : null;
  if (oldIndex !== JSON.stringify(index)) { fs.mkdirSync(path.dirname(titlesOut), { recursive: true }); fs.writeFileSync(titlesOut, JSON.stringify(index)); console.log(`publish: ${Object.keys(index).length} simple titles written to web/public/ia/titulos.json`); }
  // The games' index: id → card text (the one sentence a card leads with), loaded with the game so a card never shows the official title while
  // its package is on its way (panel final round: all five testers answered on titles and saw the sentence only afterwards).
  const cardsOut = path.join(ROOT, 'web/public/ia/cartas.json');
  const cards = Object.fromEntries(Object.entries(items).filter(([, p]) => p.cardText).map(([id, p]) => [id, p.cardText]));
  const oldCards = fs.existsSync(cardsOut) ? fs.readFileSync(cardsOut, 'utf8') : null;
  if (oldCards !== JSON.stringify(cards)) { fs.writeFileSync(cardsOut, JSON.stringify(cards)); console.log(`publish: ${Object.keys(cards).length} card texts written to web/public/ia/cartas.json`); }
  if (old && JSON.stringify(old.items) === JSON.stringify(items)) { console.log(`publish: ${n} explanations, unchanged`); return; }
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify({ generatedAt: new Date().toISOString(), modelLabels: MODEL_LABELS, items }));
  console.log(`publish: ${n} explanations written to web/public/ia/explicacoes.json (was ${old ? Object.keys(old.items).length : 0})`);
}

/** The ids `numbers` works on: the ones named on the command line, else every draft in progress (a stub is not a draft). */
function pending(args) {
  if (args.length) return args;
  return idsIn('por-fazer').filter(id => !isStub(readIf('por-fazer', id + '.json'))).sort();
}

/**
 * `numbers [id...]`: every number written in a draft must appear in the law's own text (free: nothing is sent anywhere). Prints the ones that do not,
 * which is where a draft is worth a second look. A law with none missing is 'ok'.
 */
async function numbers(args) {
  const st = load();
  const norm = t => t.replace(/\s+/g, ' ').replace(/(\d)\s+%/g, '$1%');
  for (const id of pending(args)) {
    const file = ['por-fazer', 'gemini', 'votatu-opus'].map(d => F(d, id + '.json')).find(f => fs.existsSync(f) && !isStub(JSON.parse(fs.readFileSync(f, 'utf8'))));
    if (!file || !st.laws[id]) { console.log(`${id}  no draft or not in state.json`); continue; }
    try {
      const { original } = await source(id, st.laws[id]);
      const j = JSON.parse(fs.readFileSync(file, 'utf8')), text = norm(sectionsText(j) + ' ' + j.cardText), orig = norm(original);
      const nums = [...new Set(text.match(/\d[\d.,]*\d%?|\d%?/g) || [])];
      const missing = nums.filter(n => !orig.includes(n) && !orig.includes(n.replace('.', ' ')) && !orig.includes(n.replace(/%$/, ' %')));
      console.log(`${id}  ${missing.length ? 'NOT FOUND in the text: ' + missing.join(' ') : 'ok'}  (${nums.length} numbers)`);
    } catch (e) { console.log(`${id}  ${e.message ?? e}`); }
  }
}

/**
 * `validate [id...]`: the script rules (checkDraft, with the PUBLISHED cap of the law's tier from state.json) on every file in gemini/ and
 * votatu-opus/ (or on the ids given). Exit code 1 if any file is refused. Warnings (never a refusal): sentences over 25 words, a "hoje" that gives up,
 * numbers lost compared with Gemini's first draft (motor/trabalho/<id>.draft0.json, only while the law is in progress), and an "oQueMudaria" cut without opening the source.
 */
function validate(args) {
  const st = load();
  const ids = args.length ? args : [...idsIn('votatu-opus'), ...idsIn('gemini')].sort();
  let bad = 0, warned = 0;
  for (const id of ids) {
    const j = readIf('gemini', id + '.json') ?? readIf('votatu-opus', id + '.json');
    if (!j) { console.log(`${id}  no file in gemini/ or votatu-opus/`); bad++; continue; }
    const why = [...checkDraft(id, j, { tier: st.laws[id]?.tier ?? 300, stage: 'ready', wordRules: false }), ...('naPratica' in j ? [] : ['naPratica missing']), ...(j.revisao && !j.revisao.fonte ? ['revisao.fonte missing'] : [])];
    if (why.length) { bad++; console.log(`${id}  REFUSED: ${why.join('; ')}`); }
    const warn = checkWarnings(j);
    const d0 = WORK(`${id}.draft0.json`);
    if (fs.existsSync(d0)) {
      const draft = JSON.parse(fs.readFileSync(d0, 'utf8'));
      const lost = numbersLost(draft, j);
      if (lost.rules.length) warn.push('numbers in a rule section of the draft that are gone: ' + lost.rules.join(' '));
      if (lost.background.length) warn.push('(background numbers cut, usually fine: ' + lost.background.join(' ') + ')');
      const cut = cutWithoutSource(draft, j);
      if (cut) warn.push(cut);
    }
    if (warn.length) { warned++; console.log(`${id}  warn: ${warn.join(' | ')}`); }
  }
  console.log(`validate: ${ids.length} files, ${bad} refused, ${warned} with warnings`);
  if (bad) process.exitCode = 1;
}

const cmd = process.argv[2] ?? 'run';
await ({ run, status, publish, numbers: () => numbers(process.argv.slice(3)), validate: () => validate(process.argv.slice(3)) }[cmd] ?? (() => console.log('usage: node tools/explicacoes.mjs run|status|publish|numbers|validate')))();
