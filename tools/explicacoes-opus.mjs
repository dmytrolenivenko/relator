/**
 * explicacoes-opus.mjs — relator.pt
 *
 * The nightly Opus pass over Gemini's law explanations (started 2026-12-17). Gemini (tools/explicacoes.mjs) writes every law's package; this reads it,
 * with the official title and NEVER the law's text, and keeps it as it is when it is good enough, rewrites it to the Vota tu standard (card 15-35 words,
 * neutral words, author secret, published length) when it can be clearly better, or parks it in ToDoSource/ when only the text can settle a doubt.
 * Rules, pure and tested: tools/lib/explicacoes-opus.mjs.
 *
 *   tools/explicacoes/opus/Done/<id>.json         the package to publish (ok: Gemini's own; fixed: Opus's), with sha256, made and opus.{verdict,on,reason}
 *   tools/explicacoes/opus/ToDoSource/<id>.json   {id, sha256, reason, on}: Opus could not settle it without the text; the Gemini package stays on the site
 *   tools/explicacoes/opus/state.json             tries per law, and one line per run
 *
 * It runs on the Claude SUBSCRIPTION, not the API: `claude -p` (Claude Code, headless) with CLAUDE_CODE_OAUTH_TOKEN (`claude setup-token`), no tools,
 * one turn, BATCH laws per call, OPUS_LAWS_PER_RUN laws a night. A call refused for the subscription's limit ends the run (the next night carries on).
 * `publish` (tools/explicacoes.mjs) reads Done/ before gemini/: a Done package wins over Gemini's for the same text (same sha256).
 *
 *   node tools/explicacoes-opus.mjs run        VP_OPUS_LAWS=50 VP_OPUS_BATCH=5 VP_OPUS_MODEL=opus VP_OPUS_EFFORT=medium VP_OPUS_ONLY=id,id
 *   node tools/explicacoes-opus.mjs status     (also: due = does a scheduled run go on now; VP_OPUS_LANE=source|polish|both)
 *
 * A scheduled run (GITHUB_EVENT_NAME=schedule) goes on once a night, the first one between 02:00 and 09:59 in Lisbon (nightlyRunDue): GitHub may start a cron hours late.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { GLUED, OPUS_MODEL, poolIds, tierFor, withPages } from './lib/explicacoes.mjs';
import {
  AUTH_RE, LIMIT_RE, OPUS_BATCH, OPUS_LAWS_PER_RUN, OPUS_MAX_TRIES, SOURCE_BATCH, SOURCE_MAX_PAGES, SOURCE_NEW_PER_RUN, SOURCE_TODO_PER_RUN, nightlyRunDue, judge, judgeSource, lawBlock, parseAnswer,
  pickQueue, pickSourceQueue, polishSystem, scriptNotes, sourceBlock, userMessage, userMessageSource, writeSystem
} from './lib/explicacoes-opus.mjs';

const T = import.meta.dirname, ROOT = path.join(T, '..'), DIR = path.join(T, 'explicacoes'), OP = path.join(DIR, 'opus');
const LAWS = Number(process.env.VP_OPUS_LAWS ?? OPUS_LAWS_PER_RUN), BATCH = Number(process.env.VP_OPUS_BATCH ?? OPUS_BATCH);
const NEW = Number(process.env.VP_OPUS_NEW ?? SOURCE_NEW_PER_RUN), PARKED = Number(process.env.VP_OPUS_PARKED ?? SOURCE_TODO_PER_RUN), SBATCH = Number(process.env.VP_OPUS_SOURCE_BATCH ?? SOURCE_BATCH);
const MODEL = process.env.VP_OPUS_MODEL || 'opus', EFFORT = process.env.VP_OPUS_EFFORT || 'medium';
const ONLY = (process.env.VP_OPUS_ONLY ?? '').split(',').map(s => s.trim()).filter(Boolean);
const CALL_MS = Number(process.env.VP_OPUS_CALL_MINUTES ?? 10) * 60_000, DEADLINE = Date.now() + Number(process.env.VP_OPUS_MINUTES ?? 35) * 60_000;
for (const d of ['Done', 'ToDoSource', 'NeedsHuman']) fs.mkdirSync(path.join(OP, d), { recursive: true });

const readJson = p => JSON.parse(fs.readFileSync(p, 'utf8').replace(/^﻿/, ''));
const writeJson = (p, o) => { fs.writeFileSync(p + '.tmp', JSON.stringify(o, null, 1) + '\n'); fs.renameSync(p + '.tmp', p); };
const idsIn = d => (fs.existsSync(d) ? fs.readdirSync(d).filter(x => x.endsWith('.json')).map(x => x.slice(0, -5)).sort() : []);
const dirJson = d => Object.fromEntries(idsIn(d).map(id => [id, readJson(path.join(d, id + '.json'))]));
const STATE = path.join(OP, 'state.json');
const loadState = () => (fs.existsSync(STATE) ? readJson(STATE) : { tries: {}, runs: [] });

function officialTitles() {
  const f = path.join(ROOT, 'web/public/data/votes.json');
  if (!fs.existsSync(f)) return {};
  const out = {};
  for (const v of readJson(f).votes ?? []) if (v?.iniId && v.title?.value) out[String(v.iniId)] = v.title.value;
  return out;
}

/** One headless Claude Code call. Resolves { text } or rejects with { limit, message }. */
function callClaude(system, prompt) {
  return new Promise((resolve, reject) => {
    const sp = path.join(OP, '.system-prompt.tmp');
    fs.writeFileSync(sp, system);
    const p = spawn('claude', ['-p', '--model', MODEL, '--effort', EFFORT, '--tools', process.platform === 'win32' ? '""' : '', '--no-session-persistence', '--output-format', 'json', '--system-prompt-file', sp],
      { stdio: ['pipe', 'pipe', 'pipe'], shell: process.platform === 'win32' });
    let out = '', err = '';
    const timer = setTimeout(() => { p.kill(); reject({ limit: false, message: `call timed out after ${CALL_MS / 60_000} min` }); }, CALL_MS);
    p.stdout.on('data', d => { out += d; }); p.stderr.on('data', d => { err += d; });
    p.on('error', e => { clearTimeout(timer); reject({ limit: false, message: String(e.message ?? e) }); });
    p.on('close', code => {
      clearTimeout(timer);
      try { fs.unlinkSync(sp); } catch { /* gone */ }
      let j; try { j = JSON.parse(out); } catch { /* not JSON */ }
      const text = typeof j?.result === 'string' ? j.result : '';
      const msg = (j?.is_error ? text : '') || err || (code ? out : '');
      if (code || j?.is_error || !text) return reject({ limit: LIMIT_RE.test(msg) || LIMIT_RE.test(out), auth: AUTH_RE.test(msg) || AUTH_RE.test(out), message: String(msg).slice(0, 300) || `exit ${code}` });
      resolve({ text, usage: j.usage, cost: j.total_cost_usd });
    });
    p.stdin.end(prompt);
  });
}

const TEXT_CACHE = path.join(os.tmpdir(), 'relator-opus-src'); // downloaded PDFs and their text: never in the repo
const havePdftotext = () => !spawnSync('pdftotext', ['-v'], { stdio: 'ignore' }).error;
/** The law's official text with «=== pág. N ===» markers: downloaded once, then read with pdftotext (poppler-utils). */
async function lawText(id, link) {
  fs.mkdirSync(TEXT_CACHE, { recursive: true });
  const pdf = path.join(TEXT_CACHE, id + '.pdf'), txt = path.join(TEXT_CACHE, id + '.txt');
  if (!fs.existsSync(txt)) {
    let buf, last;
    for (let a = 0; a < 3 && !buf; a++) {
      try {
        const res = await fetch(link, { redirect: 'follow' });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        buf = Buffer.from(await res.arrayBuffer());
      } catch (e) { last = e; await new Promise(r => setTimeout(r, 1500 * (a + 1))); }
    }
    if (!buf) throw new Error('download failed: ' + last);
    if (buf.subarray(0, 4).toString('latin1') !== '%PDF') throw new Error('not a PDF');
    fs.writeFileSync(pdf, buf);
    fs.writeFileSync(txt, withPages(execFileSync('pdftotext', ['-enc', 'UTF-8', pdf, '-'], { maxBuffer: 256 * 1024 * 1024 }).toString('utf8')));
  }
  return fs.readFileSync(txt, 'utf8');
}

// ---------------------------------------------------------------- logging (GitHub Actions folds a ::group:: in the log; elsewhere it is a plain line)
const GH = !!process.env.GITHUB_ACTIONS;
const group = t => console.log(GH ? `::group::${t}` : `\n== ${t}`), endGroup = () => GH && console.log('::endgroup::');
const short = (s, n = 80) => { s = String(s ?? '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const secs = ms => `${Math.round(ms / 1000)}s`;
const ghOut = kv => { if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, Object.entries(kv).map(([k, v]) => `${k}=${v}\n`).join('')); };
const ghSummary = lines => { try { if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join('\n') + '\n'); } catch { /* a summary must not fail a run */ } };
const mdCell = s => String(s ?? '').replace(/\|/g, '\\|').replace(/\s+/g, ' ');
const LANE = process.env.VP_OPUS_LANE || 'both'; // source | polish | both

/** Everything both lanes and the report need: the files, the pool, and the two queues as they stand now. */
function context() {
  const motor = readJson(path.join(DIR, 'motor/state.json')), resumos = readJson(path.join(ROOT, 'web/public/data/resumos.json')).items;
  const st = loadState(), gemini = dirJson(path.join(DIR, 'gemini')), titles = officialTitles();
  const opus = dirJson(path.join(DIR, 'votatu-opus')), opusIds = Object.keys(opus);
  // Strict = a law of the Vota tu pool (the games' cards): the Vota tu brief and checks. Every other law is relaxed: same structure, the writer brief alone.
  const pool = new Set(poolIds(readJson(path.join(ROOT, 'web/public/data/votes.json')).votes ?? []));
  const isStrict = id => !!motor.laws[id]?.votaTu || pool.has(id);
  const snap = () => ({ done: dirJson(path.join(OP, 'Done')), todo: dirJson(path.join(OP, 'ToDoSource')), human: dirJson(path.join(OP, 'NeedsHuman')) });
  const only = ids => (ONLY.length ? ids.filter(id => ONLY.includes(id)) : ids);
  const sourceQueue = s => pickSourceQueue({ resumos, geminiIds: Object.keys(gemini), laws: motor.laws, ...s, opus, isStrict, tries: st.tries }, { newLimit: ONLY.length ? 1e9 : NEW, todoLimit: ONLY.length ? 1e9 : PARKED });
  const polishQueue = (s, limit) => pickQueue({ geminiIds: Object.keys(gemini), opusIds, done: s.done, todo: { ...s.todo, ...s.human }, laws: motor.laws, resumos, tries: st.tries }, limit);
  /** The laws of the Vota tu pool go before all the others (they are the games' cards), each group newest first. */
  const strictFirst = ids => [...ids.filter(isStrict), ...ids.filter(id => !isStrict(id))];
  return { motor, resumos, st, gemini, titles, opus, opusIds, pool, isStrict, snap, only, sourceQueue, polishQueue, strictFirst };
}

/** The workflow's first job: does a scheduled run go on now? (A run by hand always does.) Writes go=true|false for the other jobs. */
function due() {
  const now = new Date(), sched = process.env.GITHUB_EVENT_NAME === 'schedule', runs = loadState().runs ?? [];
  const lisbon = new Intl.DateTimeFormat('pt-PT', { timeZone: 'Europe/Lisbon', dateStyle: 'short', timeStyle: 'short' }).format(now);
  const go = !sched || nightlyRunDue(now, runs);
  const last = runs.filter(r => r.event === 'schedule').at(-1);
  console.log(`Now: ${now.toISOString()} (Lisbon ${lisbon}). Event: ${process.env.GITHUB_EVENT_NAME || 'local'}.`);
  console.log(`Last scheduled run: ${last ? `${last.on} (${last.lane ?? 'both'} lane, stopped: ${last.stopped})` : 'none'}.`);
  console.log(go ? (sched ? 'Tonight\'s run has not happened yet and this is inside 02:00-09:59 in Lisbon: GO.' : 'Run by hand: GO.')
    : 'SKIP: outside 02:00-09:59 in Lisbon, or tonight\'s run is already done (another cron of the same night).');
  ghOut({ go: String(go) });
  ghSummary([`## Opus: ${go ? 'esta noite corre' : 'nada a fazer'}`, '', `Lisboa ${lisbon} · evento ${process.env.GITHUB_EVENT_NAME || 'local'} · última corrida agendada: ${last ? last.on : 'nenhuma'}`, '']);
}

async function run() {
  if (process.env.CI && !process.env.CLAUDE_CODE_OAUTH_TOKEN) { console.error('::error title=Opus::The repo secret RELAY_TOKEN (the `claude setup-token` token) is empty or missing (Settings > Secrets > Actions). Nothing was done.'); process.exit(1); }
  const doSource = LANE !== 'polish', doPolish = LANE !== 'source';
  const briefs = { write: fs.readFileSync(path.join(DIR, 'motor/briefs/BRIEF-writer-v5.md'), 'utf8'), votatu: fs.readFileSync(path.join(DIR, 'motor/briefs/BRIEF-votatu.md'), 'utf8') };
  const { motor, resumos, st, gemini, titles, isStrict, snap, only, sourceQueue, polishQueue, strictFirst } = context(), model = motor.model;
  /** Batches of one kind of law each (a call has one system prompt): the strict laws first, then the relaxed ones. */
  const batchesOf = (ids, n) => { const out = []; for (const strict of [true, false]) { const l = ids.filter(id => isStrict(id) === strict); for (let i = 0; i < l.length; i += n) out.push({ strict, ids: l.slice(i, i + n) }); } return out; };
  const kind = id => (isStrict(id) ? 'Vota tu' : 'other');
  const title = id => short(titles[id] ?? resumos[id]?.plainTitle ?? '(no title)', 90);

  const s0 = snap(), sq = sourceQueue(s0);
  const srcIds = doSource ? only([...sq.fresh, ...sq.parked]) : [], queue = doPolish ? only(strictFirst(polishQueue(s0, 1e9)).slice(0, ONLY.length ? 1e9 : LAWS)) : [];
  console.log(`opus: lane ${LANE}; model ${MODEL}, effort ${EFFORT}; time budget ${Math.round((DEADLINE - Date.now()) / 60_000)} min, ${CALL_MS / 60_000} min per call at most`);
  if (doSource) {
    group(`Source lane queue: ${sq.fresh.length} new/changed, ${sq.parked.length} from ToDoSource, ${sq.tooLong.length} too long (${SBATCH} laws per call)`);
    for (const id of srcIds) console.log(`  ${id}  ${sq.parked.includes(id) ? 'parked' : 'new   '}  ${kind(id).padEnd(7)}  ${String(resumos[id].pages).padStart(3)} p.  ${title(id)}`);
    for (const id of sq.tooLong) console.log(`  ${id}  too long (${resumos[id].pages} p.): to NeedsHuman  ${title(id)}`);
    if (!srcIds.length && !sq.tooLong.length) console.log('  (nothing)');
    endGroup();
  }
  if (doPolish) {
    group(`Polish lane queue: ${queue.length} laws, ${queue.filter(isStrict).length} of them Vota tu (${BATCH} per call)`);
    for (const id of queue) console.log(`  ${id}  ${kind(id).padEnd(7)}  ${title(id)}`);
    if (!queue.length) console.log('  (nothing)');
    endGroup();
  }

  const c = { ok: 0, fixed: 0, todo: 0, written: 0, human: 0, retry: 0, calls: 0, cost: 0, tokensIn: 0, tokensOut: 0 };
  const rows = []; // one per law, for the log and the summary table
  const note = (lane, id, result, detail = '') => { rows.push({ lane, id, result, detail }); console.log(`  ${id}  ${result}${detail ? `: ${short(detail, 220)}` : ''}`); };
  let stopped = 'queue ended', authFailed = false;
  const today = new Date().toISOString().slice(0, 10);
  const stop = () => stopped !== 'queue ended';
  const rm = (d, id) => { const f = path.join(OP, d, id + '.json'); if (fs.existsSync(f)) fs.unlinkSync(f); };

  /** One call; returns { answer } or { failure }. A limit or a bad login ends the run (`stopped`), it never spends a law's try. */
  async function ask(system, prompt) {
    const t0 = Date.now();
    console.log(`  calling Opus (${Math.round(prompt.length / 1000)}k chars of laws, ${Math.round(system.length / 1000)}k chars of rules)…`);
    try {
      const r = await callClaude(system, prompt);
      const tin = (r.usage?.input_tokens ?? 0) + (r.usage?.cache_creation_input_tokens ?? 0) + (r.usage?.cache_read_input_tokens ?? 0), tout = r.usage?.output_tokens ?? 0;
      c.calls++; c.cost += r.cost ?? 0; c.tokensIn += tin; c.tokensOut += tout;
      console.log(`  answer in ${secs(Date.now() - t0)}: ${tin} tokens in, ${tout} out`);
      const answer = parseAnswer(r.text);
      if (answer) return { answer };
      const dump = path.join(os.tmpdir(), `opus-bad-answer-${Date.now()}.txt`); fs.writeFileSync(dump, r.text);
      console.log(`  raw answer kept in ${dump} (${r.text.length} chars, starts: ${JSON.stringify(r.text.slice(0, 120))})`);
      return { failure: 'the answer was not JSON' };
    } catch (e) {
      console.log(`  the call failed after ${secs(Date.now() - t0)}: ${short(e.message, 300)}`);
      if (e.limit) { stopped = `${e.auth ? 'login refused' : 'limit reached'} (${short(e.message, 160)})`; authFailed = !!e.auth; return {}; }
      return { failure: e.message };
    }
  }
  /** A refusal spends one try for this text; at OPUS_MAX_TRIES `giveUp()` parks the law. */
  function spend(lane, id, sha, why, giveUp) {
    const t = st.tries[id]?.sha256 === sha ? st.tries[id] : { n: 0, sha256: sha };
    st.tries[id] = { ...t, n: t.n + 1, last: why.join('; ').slice(0, 300) }; c.retry++;
    const last = st.tries[id].n >= OPUS_MAX_TRIES;
    note(lane, id, last ? `refused ${OPUS_MAX_TRIES}/${OPUS_MAX_TRIES}, parked` : `refused (try ${t.n + 1}/${OPUS_MAX_TRIES}), again next night`, st.tries[id].last);
    if (last) { giveUp(st.tries[id].last); delete st.tries[id]; }
  }
  const toHuman = (id, sha, reason) => { writeJson(path.join(OP, 'NeedsHuman', id + '.json'), { id, sha256: sha, reason, on: today }); rm('ToDoSource', id); delete st.tries[id]; c.human++; };

  // ---- Lane 1: the source lane. Opus gets the law's text. New laws first (Vota tu ones first), then the ones parked in ToDoSource.
  if (doSource) {
    // Too long for one call: a person decides (no call is spent on them, and they no longer wait unseen).
    for (const id of only(sq.tooLong)) { toHuman(id, resumos[id].sha256, `the text has ${resumos[id].pages} pages, over the ${SOURCE_MAX_PAGES} one call can take`); note('source', id, 'NeedsHuman', `${resumos[id].pages} pages, too long for one call`); }
    if (sq.tooLong.length) writeJson(STATE, st);
  }
  if (srcIds.length && !havePdftotext()) console.log('::warning title=Opus::pdftotext is not installed: the source lane is skipped tonight.');
  else if (srcIds.length) {
    const batches = batchesOf(srcIds, SBATCH);
    for (const [bi, { strict, ids: part }] of batches.entries()) {
      if (stop()) break;
      if (Date.now() > DEADLINE) { stopped = 'time limit'; break; }
      group(`Source ${bi + 1}/${batches.length} (${strict ? 'Vota tu, strict rules' : 'other laws, relaxed rules'}): ${part.join(', ')}`);
      const system = writeSystem(briefs, strict), blocks = [], use = [];
      for (const id of part) {
        const r = resumos[id];
        console.log(`  ${id}  ${title(id)}`);
        let text;
        const t0 = Date.now();
        try { text = await lawText(id, r.link); } catch (e) { spend('source', id, r.sha256, [`text: ${e.message}`], why => { toHuman(id, r.sha256, `the text could not be fetched or read: ${why}`); note('source', id, 'NeedsHuman', 'text could not be fetched'); }); continue; }
        const chars = text.replace(/=== pág\. \d+ ===|\s/g, '').length, glued = (text.match(GLUED) ?? []).length;
        console.log(`  ${id}  text: ${r.pages} p., ${Math.round(chars / 1000)}k characters${glued ? `, ${glued} numbers run together` : ''} (${secs(Date.now() - t0)})`);
        // No text layer (a scan): nothing to read. Numbers run together (600800) in an otherwise readable text: sent with a warning, the number check still applies.
        if (chars < 200) { toHuman(id, r.sha256, 'the PDF has no text layer (a scan): it needs the PDF itself, not the extracted text'); note('source', id, 'NeedsHuman', 'a scan: no text layer'); continue; }
        const tier = tierFor(r.pages, text), parked = sq.parked.includes(id) ? s0.todo[id] : null;
        if (parked) console.log(`  ${id}  parked because: ${short(parked.reason, 200)}`);
        blocks.push(sourceBlock({ id, officialTitle: titles[id], tier, text, draft: parked ? gemini[id] : undefined, doubt: parked?.reason, glued: glued > 0 }));
        use.push({ id, tier, text });
      }
      if (!blocks.length) { writeJson(STATE, st); endGroup(); continue; }
      const { answer, failure } = await ask(system, userMessageSource(blocks));
      if (stop()) { endGroup(); break; }
      const byId = Object.fromEntries((answer?.items ?? []).map(x => [String(x?.id), x]));
      for (const { id, tier, text } of use) {
        const sha = resumos[id].sha256, res = failure ? { kind: 'retry', why: [failure] } : judgeSource(id, byId[id], { tier, source: text, strict });
        if (res.kind === 'done') {
          writeJson(path.join(OP, 'Done', id + '.json'), { id, ...res.pkg, sha256: sha, made: { by: OPUS_MODEL, reviewedBy: null, on: today }, opus: { verdict: 'written', on: today, reason: res.reason || undefined, lane: 'source', strict } });
          rm('ToDoSource', id); delete st.tries[id]; c.written++;
          note('source', id, 'written from the text', `«${short(res.pkg.cardText, 160)}»`);
        } else if (res.kind === 'human') { toHuman(id, sha, res.reason); note('source', id, 'NeedsHuman', res.reason); }
        else spend('source', id, sha, res.why, last => toHuman(id, sha, `Opus's answer was refused ${OPUS_MAX_TRIES} times by the checks, even with the text: ${last}`));
      }
      writeJson(STATE, st);
      endGroup();
    }
  }

  // ---- Lane 2: the polish lane (Gemini's explanations, no text). Vota tu laws first.
  if (!stop() && queue.length) {
    const batches = batchesOf(queue, BATCH);
    for (const [bi, { strict, ids }] of batches.entries()) {
      if (stop()) break;
      if (Date.now() > DEADLINE) { stopped = 'time limit'; break; }
      group(`Polish ${bi + 1}/${batches.length} (${strict ? 'Vota tu, strict rules' : 'other laws, relaxed rules'}): ${ids.join(', ')}`);
      for (const id of ids) console.log(`  ${id}  ${title(id)}`);
      const system = polishSystem(briefs, strict);
      const blocks = ids.map(id => { const L = motor.laws[id], pkg = gemini[id]; return lawBlock({ id, officialTitle: titles[id], tier: L.tier ?? tierFor(L.pages ?? 0, ''), pkg, notes: scriptNotes(pkg, L.tier ?? 300, strict) }); });
      const { answer, failure } = await ask(system, userMessage(blocks));
      if (stop()) { endGroup(); break; }
      const byId = Object.fromEntries((answer?.items ?? []).map(x => [String(x?.id), x]));
      for (const id of ids) {
        const L = motor.laws[id], tier = L.tier ?? 300;
        const res = failure ? { kind: 'retry', why: [failure] } : judge(id, byId[id], gemini[id], { tier, strict });
        if (res.kind === 'done') {
          writeJson(path.join(OP, 'Done', id + '.json'), { id, ...res.pkg, sha256: L.sha256, made: { by: model, reviewedBy: OPUS_MODEL, on: today }, opus: { verdict: res.verdict, on: today, reason: res.reason || undefined, strict } });
          rm('ToDoSource', id); delete st.tries[id]; c[res.verdict]++;
          note('polish', id, res.verdict === 'ok' ? 'kept as it was' : 'rewritten', res.verdict === 'ok' ? res.reason : `«${short(res.pkg.cardText, 160)}»`);
        } else if (res.kind === 'todo') {
          writeJson(path.join(OP, 'ToDoSource', id + '.json'), { id, sha256: L.sha256, reason: res.reason, on: today }); delete st.tries[id]; c.todo++;
          note('polish', id, 'needs the text (ToDoSource)', res.reason);
        } else {
          // Three refusals in a row: Opus cannot do it from the package alone, so it waits for the text like the others.
          spend('polish', id, L.sha256, res.why, last => { writeJson(path.join(OP, 'ToDoSource', id + '.json'), { id, sha256: L.sha256, reason: `Opus's answer was refused ${OPUS_MAX_TRIES} times by the checks: ${last}`, on: today }); c.todo++; });
        }
      }
      writeJson(STATE, st);
      endGroup();
    }
  }

  st.runs = [...(st.runs ?? []).slice(-60), { on: new Date().toISOString(), event: process.env.GITHUB_EVENT_NAME || 'local', lane: LANE, ...c, cost: Math.round(c.cost * 1000) / 1000, stopped }];
  writeJson(STATE, st);
  const s1 = snap(), q1 = sourceQueue(s1), left = polishQueue(s1, 1e9).length, leftSrc = q1.fresh.length + q1.parked.length;
  console.log(`opus (${LANE}): source lane ${c.written} written, ${c.human} to NeedsHuman; polish lane ${c.ok} kept as they were, ${c.fixed} rewritten, ${c.todo} need the source; ${c.retry} refused by the checks; ${c.calls} calls, ${c.tokensIn} tokens in / ${c.tokensOut} out; still to do: ${leftSrc} source, ${left} polish; stopped: ${stopped}`);
  if (stopped.startsWith('limit')) console.log('::notice title=Opus::The subscription\'s limit was reached: the rest waits for the next night.');
  if (stopped === 'time limit') console.log('::notice title=Opus::The time budget ran out: the rest waits for the next night.');
  ghOut({ stopped: stopped.startsWith('limit') ? 'limit' : stopped.startsWith('login') ? 'auth' : stopped === 'time limit' ? 'time' : 'done' });
  const laneName = { source: 'a partir do texto', polish: 'revisão das explicações do Gemini', both: 'as duas' }[LANE];
  ghSummary([
    `## Opus: ${laneName}`, '', '| | |', '|---|---:|',
    ...(doSource ? [`| Leis escritas a partir do texto | ${c.written} |`, `| Leis que precisam de uma pessoa (NeedsHuman) | ${c.human} |`] : []),
    ...(doPolish ? [`| Boas como estavam (ficam) | ${c.ok} |`, `| Reescritas | ${c.fixed} |`, `| Precisam do texto (ToDoSource) | ${c.todo} |`] : []),
    `| Recusadas pelas verificações | ${c.retry} |`, `| Ainda por fazer (texto / revisão) | ${leftSrc} / ${left} |`, `| Chamadas | ${c.calls} |`,
    `| Tokens (entrada / saída) | ${c.tokensIn} / ${c.tokensOut} |`, `| Como terminou | ${mdCell(stopped)} |`, '',
    ...(rows.length ? ['| Lei | Tipo | Título | Resultado | Detalhe |', '|---|---|---|---|---|',
      ...rows.map(r => `| ${r.id} | ${kind(r.id)} | ${mdCell(title(r.id))} | ${mdCell(r.result)} | ${mdCell(short(r.detail, 200))} |`), ''] : ['Nenhuma lei nesta parte.', ''])
  ]);
  // A usage limit clears by itself (green, the next night carries on). A login that does not work does not: the run goes red so GitHub emails the owner.
  if (authFailed) { console.error(`::error title=Opus::Claude refused the login (${stopped}). Make a new token with \`claude setup-token\` and save it in the secret RELAY_TOKEN.`); process.exitCode = 1; }
}

/** Where the explanations stand: the folders, the Vota tu pool, what is left in each lane, and the last runs. Also the workflow's last job. */
function status() {
  const { resumos, st, gemini, opus, pool, snap, sourceQueue, polishQueue } = context(), s = snap();
  const v = k => Object.values(s.done).filter(x => x.opus?.verdict === k).length;
  const fresh = (j, id) => j?.sha256 && j.sha256 === resumos[id]?.sha256;
  const poolOpus = [...pool].filter(id => fresh(opus[id], id) || (fresh(s.done[id], id) && s.done[id].opus?.strict === true)).length;
  const sq = sourceQueue(s), pq = polishQueue(s, 1e9);
  const lines = [
    `Done ${Object.keys(s.done).length} (kept ${v('ok')}, rewritten ${v('fixed')}, written from the text ${v('written')}), ToDoSource ${Object.keys(s.todo).length}, NeedsHuman ${Object.keys(s.human).length}, retrying ${Object.keys(st.tries).length}`,
    `Vota tu pool: ${poolOpus} of ${pool.size} laws have an Opus explanation with the strict rules (${pool.size - poolOpus} to go)`,
    `Still to do: source lane ${sq.fresh.length + sq.parked.length} (${sq.fresh.length} new/changed, ${sq.parked.length} parked), polish lane ${pq.length} of ${Object.keys(gemini).length} Gemini explanations (about ${Math.ceil(pq.length / OPUS_LAWS_PER_RUN)} nights at ${OPUS_LAWS_PER_RUN} a night)`
  ];
  for (const l of lines) console.log('opus: ' + l);
  const runs = (st.runs ?? []).slice(-6);
  for (const r of runs) console.log(`  run ${r.on} ${r.event ?? ''} ${r.lane ?? 'both'}: ${r.written ?? 0} written, ${r.ok} kept, ${r.fixed} rewritten, ${r.todo} to ToDoSource, ${r.human ?? 0} to NeedsHuman, ${r.retry} refused, ${r.calls} calls; stopped: ${r.stopped}`);
  if (Object.keys(s.human).length) { console.log('NeedsHuman:'); for (const [id, j] of Object.entries(s.human)) console.log(`  ${id}  ${short(j.reason, 200)}`); }
  ghSummary(['## Opus: onde estamos', '', ...lines.map(l => `- ${l}`), '',
    ...(Object.keys(s.human).length ? ['### Precisam de uma pessoa (NeedsHuman)', '', ...Object.entries(s.human).map(([id, j]) => `- ${id}: ${mdCell(short(j.reason, 200))}`), ''] : [])]);
}

await ({ due, run, status }[process.argv[2] ?? 'status'] ?? (() => console.log('usage: node tools/explicacoes-opus.mjs [due|run|status]')))();
