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
 *   node tools/explicacoes-opus.mjs status
 *
 * A scheduled run (GITHUB_EVENT_NAME=schedule) only goes on at 02:xx in Lisbon: the workflow has two crons, one for winter time and one for summer time.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { GLUED, OPUS_MODEL, poolIds, tierFor, withPages } from './lib/explicacoes.mjs';
import {
  AUTH_RE, LIMIT_RE, OPUS_BATCH, OPUS_LAWS_PER_RUN, OPUS_MAX_TRIES, SOURCE_BATCH, SOURCE_MAX_PAGES, SOURCE_NEW_PER_RUN, SOURCE_TODO_PER_RUN, isRunHour, judge, judgeSource, lawBlock, parseAnswer,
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

async function run() {
  if (process.env.GITHUB_EVENT_NAME === 'schedule' && !isRunHour(new Date())) { console.log('Not 02:xx in Lisbon: this is the other season\'s cron. Nothing to do.'); return; }
  if (process.env.CI && !process.env.CLAUDE_CODE_OAUTH_TOKEN) { console.error('::error title=Opus::The repo secret RELAY_TOKEN (the `claude setup-token` token) is empty or missing (Settings > Secrets > Actions). Nothing was done.'); process.exit(1); }
  const briefs = { write: fs.readFileSync(path.join(DIR, 'motor/briefs/BRIEF-writer-v5.md'), 'utf8'), votatu: fs.readFileSync(path.join(DIR, 'motor/briefs/BRIEF-votatu.md'), 'utf8') };
  const motor = readJson(path.join(DIR, 'motor/state.json')), resumos = readJson(path.join(ROOT, 'web/public/data/resumos.json')).items;
  const st = loadState(), gemini = dirJson(path.join(DIR, 'gemini')), titles = officialTitles(), model = motor.model;
  const opus = dirJson(path.join(DIR, 'votatu-opus')), opusIds = Object.keys(opus);
  // Strict = a law of the Vota tu pool (the games' cards): the Vota tu brief and checks. Every other law is relaxed: same structure, the writer brief alone.
  const pool = new Set(poolIds(readJson(path.join(ROOT, 'web/public/data/votes.json')).votes ?? []));
  const isStrict = id => !!motor.laws[id]?.votaTu || pool.has(id);
  /** The laws of the Vota tu pool go before all the others (they are the games' cards), each group newest first. */
  const strictFirst = ids => [...ids.filter(isStrict), ...ids.filter(id => !isStrict(id))];
  /** Batches of one kind of law each (a call has one system prompt): the strict laws first, then the relaxed ones. */
  const batchesOf = (ids, n) => { const out = []; for (const strict of [true, false]) { const l = ids.filter(id => isStrict(id) === strict); for (let i = 0; i < l.length; i += n) out.push({ strict, ids: l.slice(i, i + n) }); } return out; };
  const snap = () => ({ done: dirJson(path.join(OP, 'Done')), todo: dirJson(path.join(OP, 'ToDoSource')), human: dirJson(path.join(OP, 'NeedsHuman')) });
  const only = ids => (ONLY.length ? ids.filter(id => ONLY.includes(id)) : ids);
  const sourceQueue = s => pickSourceQueue({ resumos, geminiIds: Object.keys(gemini), laws: motor.laws, ...s, opus, isStrict, tries: st.tries }, { newLimit: ONLY.length ? 1e9 : NEW, todoLimit: ONLY.length ? 1e9 : PARKED });
  const polishQueue = (s, limit) => pickQueue({ geminiIds: Object.keys(gemini), opusIds, done: s.done, todo: { ...s.todo, ...s.human }, laws: motor.laws, resumos, tries: st.tries }, limit);

  const s0 = snap(), sq = sourceQueue(s0), srcIds = only([...sq.fresh, ...sq.parked]), queue = only(strictFirst(polishQueue(s0, 1e9)).slice(0, ONLY.length ? 1e9 : LAWS));
  console.log(`opus: source lane ${sq.fresh.length} new/changed + ${sq.parked.length} from ToDoSource (${SBATCH} per call); polish lane ${queue.length} laws (${BATCH} per call); model ${MODEL}, effort ${EFFORT}`);

  const c = { ok: 0, fixed: 0, todo: 0, written: 0, human: 0, retry: 0, calls: 0, cost: 0, tokensIn: 0, tokensOut: 0 };
  let stopped = 'queue ended', authFailed = false;
  const today = new Date().toISOString().slice(0, 10);
  const stop = () => stopped !== 'queue ended';
  const rm = (d, id) => { const f = path.join(OP, d, id + '.json'); if (fs.existsSync(f)) fs.unlinkSync(f); };

  /** One call; returns { answer } or { failure }. A limit or a bad login ends the run (`stopped`), it never spends a law's try. */
  async function ask(system, prompt) {
    try {
      const r = await callClaude(system, prompt);
      c.calls++; c.cost += r.cost ?? 0; c.tokensIn += (r.usage?.input_tokens ?? 0) + (r.usage?.cache_creation_input_tokens ?? 0) + (r.usage?.cache_read_input_tokens ?? 0); c.tokensOut += r.usage?.output_tokens ?? 0;
      const answer = parseAnswer(r.text);
      if (answer) return { answer };
      const dump = path.join(os.tmpdir(), `opus-bad-answer-${Date.now()}.txt`); fs.writeFileSync(dump, r.text);
      console.log(`  raw answer kept in ${dump} (${r.text.length} chars, starts: ${JSON.stringify(r.text.slice(0, 120))})`);
      return { failure: 'the answer was not JSON' };
    } catch (e) {
      if (e.limit) { stopped = `limit reached (${e.message})`; authFailed = !!e.auth; return {}; }
      return { failure: e.message };
    }
  }
  /** A refusal spends one try for this text; at OPUS_MAX_TRIES `giveUp()` parks the law. */
  function spend(id, sha, why, giveUp) {
    const t = st.tries[id]?.sha256 === sha ? st.tries[id] : { n: 0, sha256: sha };
    st.tries[id] = { ...t, n: t.n + 1, last: why.join('; ').slice(0, 300) }; c.retry++;
    console.log(`  ${id}: refused (try ${t.n + 1}/${OPUS_MAX_TRIES}): ${st.tries[id].last}`);
    if (st.tries[id].n >= OPUS_MAX_TRIES) { giveUp(st.tries[id].last); delete st.tries[id]; }
  }
  const toHuman = (id, sha, reason) => { writeJson(path.join(OP, 'NeedsHuman', id + '.json'), { id, sha256: sha, reason, on: today }); rm('ToDoSource', id); delete st.tries[id]; c.human++; };
  // Too long for one call: a person decides (no call is spent on them, and they no longer wait unseen).
  for (const id of only(sq.tooLong)) toHuman(id, resumos[id].sha256, `the text has ${resumos[id].pages} pages, over the ${SOURCE_MAX_PAGES} one call can take`);
  if (sq.tooLong.length) writeJson(STATE, st);

  // ---- Lane 1: the source lane. Opus gets the law's text. New laws first, then the ones parked in ToDoSource (newest first in each).
  if (srcIds.length && !havePdftotext()) console.log('::warning title=Opus::pdftotext is not installed: the source lane is skipped tonight.');
  else if (srcIds.length) {
    for (const { strict, ids: part } of batchesOf(srcIds, SBATCH)) {
      if (stop()) break;
      if (Date.now() > DEADLINE) { stopped = 'time limit'; break; }
      const system = writeSystem(briefs, strict), blocks = [], use = [];
      for (const id of part) {
        const r = resumos[id];
        let text;
        try { text = await lawText(id, r.link); } catch (e) { spend(id, r.sha256, [`text: ${e.message}`], why => toHuman(id, r.sha256, `the text could not be fetched or read: ${why}`)); continue; }
        // No text layer (a scan): nothing to read. Numbers run together (600800) in an otherwise readable text: sent with a warning, the number check still applies.
        if (text.replace(/=== pág\. \d+ ===|\s/g, '').length < 200) { toHuman(id, r.sha256, 'the PDF has no text layer (a scan): it needs the PDF itself, not the extracted text'); continue; }
        const tier = tierFor(r.pages, text), parked = sq.parked.includes(id) ? s0.todo[id] : null;
        blocks.push(sourceBlock({ id, officialTitle: titles[id], tier, text, draft: parked ? gemini[id] : undefined, doubt: parked?.reason, glued: (text.match(GLUED) ?? []).length > 0 }));
        use.push({ id, tier, text });
      }
      if (!blocks.length) { writeJson(STATE, st); continue; }
      const { answer, failure } = await ask(system, userMessageSource(blocks));
      if (stop()) break;
      const byId = Object.fromEntries((answer?.items ?? []).map(x => [String(x?.id), x]));
      for (const { id, tier, text } of use) {
        const sha = resumos[id].sha256, res = failure ? { kind: 'retry', why: [failure] } : judgeSource(id, byId[id], { tier, source: text, strict });
        if (res.kind === 'done') {
          writeJson(path.join(OP, 'Done', id + '.json'), { id, ...res.pkg, sha256: sha, made: { by: OPUS_MODEL, reviewedBy: null, on: today }, opus: { verdict: 'written', on: today, reason: res.reason || undefined, lane: 'source', strict } });
          rm('ToDoSource', id); delete st.tries[id]; c.written++;
        } else if (res.kind === 'human') toHuman(id, sha, res.reason);
        else spend(id, sha, res.why, last => toHuman(id, sha, `Opus's answer was refused ${OPUS_MAX_TRIES} times by the checks, even with the text: ${last}`));
      }
      writeJson(STATE, st);
    }
  }

  // ---- Lane 2: the polish lane (Gemini's explanations, no text), as before. What is left of the time after lane 1.
  if (!stop() && queue.length) {
    for (const { strict, ids } of batchesOf(queue, BATCH)) {
      if (stop()) break;
      if (Date.now() > DEADLINE) { stopped = 'time limit'; break; }
      const system = polishSystem(briefs, strict);
      const blocks = ids.map(id => { const L = motor.laws[id], pkg = gemini[id]; return lawBlock({ id, officialTitle: titles[id], tier: L.tier ?? tierFor(L.pages ?? 0, ''), pkg, notes: scriptNotes(pkg, L.tier ?? 300, strict) }); });
      const { answer, failure } = await ask(system, userMessage(blocks));
      if (stop()) break;
      const byId = Object.fromEntries((answer?.items ?? []).map(x => [String(x?.id), x]));
      for (const id of ids) {
        const L = motor.laws[id], tier = L.tier ?? 300;
        const res = failure ? { kind: 'retry', why: [failure] } : judge(id, byId[id], gemini[id], { tier, strict });
        if (res.kind === 'done') {
          writeJson(path.join(OP, 'Done', id + '.json'), { id, ...res.pkg, sha256: L.sha256, made: { by: model, reviewedBy: OPUS_MODEL, on: today }, opus: { verdict: res.verdict, on: today, reason: res.reason || undefined, strict } });
          rm('ToDoSource', id); delete st.tries[id]; c[res.verdict]++;
        } else if (res.kind === 'todo') {
          writeJson(path.join(OP, 'ToDoSource', id + '.json'), { id, sha256: L.sha256, reason: res.reason, on: today }); delete st.tries[id]; c.todo++;
        } else {
          // Three refusals in a row: Opus cannot do it from the package alone, so it waits for the text like the others.
          spend(id, L.sha256, res.why, last => { writeJson(path.join(OP, 'ToDoSource', id + '.json'), { id, sha256: L.sha256, reason: `Opus's answer was refused ${OPUS_MAX_TRIES} times by the checks: ${last}`, on: today }); c.todo++; });
        }
      }
      writeJson(STATE, st);
    }
  }

  st.runs = [...(st.runs ?? []).slice(-60), { on: new Date().toISOString(), ...c, cost: Math.round(c.cost * 1000) / 1000, stopped }];
  writeJson(STATE, st);
  const s1 = snap(), q1 = sourceQueue(s1), left = polishQueue(s1, 1e9).length, leftSrc = q1.fresh.length + q1.parked.length;
  console.log(`opus: source lane ${c.written} written, ${c.human} to NeedsHuman; polish lane ${c.ok} kept as they were, ${c.fixed} rewritten, ${c.todo} need the source; ${c.retry} refused by the checks; ${c.calls} calls, ${c.tokensIn} tokens in / ${c.tokensOut} out; still to do: ${leftSrc} source, ${left} polish; stopped: ${stopped}`);
  try {
    if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, [
      '## Opus: explicações desta noite', '', '| | |', '|---|---:|',
      `| Leis escritas a partir do texto | ${c.written} |`, `| Leis que precisam de uma pessoa (NeedsHuman) | ${c.human} |`,
      `| Boas como estavam (ficam) | ${c.ok} |`, `| Reescritas | ${c.fixed} |`, `| Precisam do texto (ToDoSource) | ${c.todo} |`, `| Recusadas pelas verificações | ${c.retry} |`,
      `| Ainda por fazer (texto / revisão) | ${leftSrc} / ${left} |`, `| Chamadas | ${c.calls} |`, `| Tokens (entrada / saída) | ${c.tokensIn} / ${c.tokensOut} |`, `| Como terminou | ${stopped} |`, ''].join('\n'));
  } catch { /* a summary must not fail a run */ }
  // A usage limit clears by itself (green, the next night carries on). A login that does not work does not: the run goes red so GitHub emails the owner.
  if (authFailed) { console.error(`::error title=Opus::Claude refused the login (${stopped}). Make a new token with \`claude setup-token\` and save it in the secret RELAY_TOKEN.`); process.exitCode = 1; }
}

function status() {
  const done = dirJson(path.join(OP, 'Done')), todo = idsIn(path.join(OP, 'ToDoSource')), human = idsIn(path.join(OP, 'NeedsHuman')), st = loadState();
  const v = k => Object.values(done).filter(x => x.opus?.verdict === k).length;
  console.log(`opus: Done ${Object.keys(done).length} (kept ${v('ok')}, rewritten ${v('fixed')}, written from the text ${v('written')}), ToDoSource ${todo.length}, NeedsHuman ${human.length}, retrying ${Object.keys(st.tries).length}`);
  const last = st.runs?.at(-1); if (last) console.log(`last run ${last.on}: ${last.ok} kept, ${last.fixed} rewritten, ${last.todo} need the source, ${last.calls} calls, stopped: ${last.stopped}`);
}

await ({ run, status }[process.argv[2] ?? 'status'] ?? (() => console.log('usage: node tools/explicacoes-opus.mjs [run|status]')))();
