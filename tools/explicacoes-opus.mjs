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
import { spawn } from 'node:child_process';
import { OPUS_MODEL, tierFor } from './lib/explicacoes.mjs';
import {
  LIMIT_RE, OPUS_BATCH, OPUS_LAWS_PER_RUN, OPUS_MAX_TRIES, isRunHour, judge, lawBlock, parseAnswer, pickQueue, polishSystem, scriptNotes, userMessage
} from './lib/explicacoes-opus.mjs';

const T = import.meta.dirname, ROOT = path.join(T, '..'), DIR = path.join(T, 'explicacoes'), OP = path.join(DIR, 'opus');
const LAWS = Number(process.env.VP_OPUS_LAWS ?? OPUS_LAWS_PER_RUN), BATCH = Number(process.env.VP_OPUS_BATCH ?? OPUS_BATCH);
const MODEL = process.env.VP_OPUS_MODEL || 'opus', EFFORT = process.env.VP_OPUS_EFFORT || 'medium';
const ONLY = (process.env.VP_OPUS_ONLY ?? '').split(',').map(s => s.trim()).filter(Boolean);
const CALL_MS = Number(process.env.VP_OPUS_CALL_MINUTES ?? 10) * 60_000, DEADLINE = Date.now() + Number(process.env.VP_OPUS_MINUTES ?? 35) * 60_000;
for (const d of ['Done', 'ToDoSource']) fs.mkdirSync(path.join(OP, d), { recursive: true });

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
      if (code || j?.is_error || !text) return reject({ limit: LIMIT_RE.test(msg) || LIMIT_RE.test(out), message: String(msg).slice(0, 300) || `exit ${code}` });
      resolve({ text, usage: j.usage, cost: j.total_cost_usd });
    });
    p.stdin.end(prompt);
  });
}

async function run() {
  if (process.env.GITHUB_EVENT_NAME === 'schedule' && !isRunHour(new Date())) { console.log('Not 02:xx in Lisbon: this is the other season\'s cron. Nothing to do.'); return; }
  if (process.env.CI && !process.env.CLAUDE_CODE_OAUTH_TOKEN) { console.error('::error title=Opus::The secret CLAUDE_CODE_OAUTH_TOKEN is empty or missing (run `claude setup-token`, add it under Settings > Secrets > Actions). Nothing was done.'); process.exit(1); }
  const briefs = { write: fs.readFileSync(path.join(DIR, 'motor/briefs/BRIEF-writer-v5.md'), 'utf8'), votatu: fs.readFileSync(path.join(DIR, 'motor/briefs/BRIEF-votatu.md'), 'utf8') };
  const system = polishSystem(briefs);
  const motor = readJson(path.join(DIR, 'motor/state.json')), resumos = readJson(path.join(ROOT, 'web/public/data/resumos.json')).items;
  const st = loadState(), done = dirJson(path.join(OP, 'Done')), todo = dirJson(path.join(OP, 'ToDoSource'));
  const gemini = dirJson(path.join(DIR, 'gemini')), titles = officialTitles();
  const model = motor.model;
  let queue = pickQueue({ geminiIds: Object.keys(gemini), opusIds: idsIn(path.join(DIR, 'votatu-opus')), done, todo, laws: motor.laws, resumos, tries: st.tries }, ONLY.length ? 1e9 : LAWS);
  if (ONLY.length) queue = queue.filter(id => ONLY.includes(id));
  console.log(`opus: ${queue.length} laws tonight (${idsIn(path.join(OP, 'Done')).length} done, ${idsIn(path.join(OP, 'ToDoSource')).length} in ToDoSource so far), ${BATCH} per call, model ${MODEL}, effort ${EFFORT}`);

  const c = { ok: 0, fixed: 0, todo: 0, retry: 0, calls: 0, cost: 0, tokensIn: 0, tokensOut: 0 };
  let stopped = 'queue ended';
  const today = new Date().toISOString().slice(0, 10);
  for (let i = 0; i < queue.length && stopped === 'queue ended'; i += BATCH) {
    if (Date.now() > DEADLINE) { stopped = 'time limit'; break; }
    const ids = queue.slice(i, i + BATCH);
    const blocks = ids.map(id => { const L = motor.laws[id], pkg = gemini[id]; return lawBlock({ id, officialTitle: titles[id], tier: L.tier ?? tierFor(L.pages ?? 0, ''), pkg, notes: scriptNotes(pkg, L.tier ?? 300) }); });
    let answer, failure;
    try {
      const r = await callClaude(system, userMessage(blocks));
      c.calls++; c.cost += r.cost ?? 0; c.tokensIn += (r.usage?.input_tokens ?? 0) + (r.usage?.cache_creation_input_tokens ?? 0) + (r.usage?.cache_read_input_tokens ?? 0); c.tokensOut += r.usage?.output_tokens ?? 0;
      answer = parseAnswer(r.text);
      if (!answer) { failure = 'the answer was not JSON'; const dump = path.join(os.tmpdir(), `opus-bad-answer-${Date.now()}.txt`); fs.writeFileSync(dump, r.text); console.log(`  raw answer kept in ${dump} (${r.text.length} chars, starts: ${JSON.stringify(r.text.slice(0, 120))})`); }
    } catch (e) {
      if (e.limit) { stopped = `limit reached (${e.message})`; break; }
      failure = e.message;
    }
    const byId = Object.fromEntries((answer?.items ?? []).map(x => [String(x?.id), x]));
    for (const id of ids) {
      const L = motor.laws[id], tier = L.tier ?? 300;
      const res = failure ? { kind: 'retry', why: [failure] } : judge(id, byId[id], gemini[id], { tier });
      if (res.kind === 'done') {
        const rec = { id, ...res.pkg, sha256: L.sha256, made: { by: model, reviewedBy: OPUS_MODEL, on: today }, opus: { verdict: res.verdict, on: today, reason: res.reason || undefined } };
        writeJson(path.join(OP, 'Done', id + '.json'), rec);
        const t = path.join(OP, 'ToDoSource', id + '.json'); if (fs.existsSync(t)) fs.unlinkSync(t);
        delete st.tries[id]; c[res.verdict]++;
      } else if (res.kind === 'todo') {
        writeJson(path.join(OP, 'ToDoSource', id + '.json'), { id, sha256: L.sha256, reason: res.reason, on: today });
        delete st.tries[id]; c.todo++;
      } else {
        const t = st.tries[id]?.sha256 === L.sha256 ? st.tries[id] : { n: 0, sha256: L.sha256 };
        st.tries[id] = { ...t, n: t.n + 1, last: res.why.join('; ').slice(0, 300) }; c.retry++;
        console.log(`  ${id}: refused (try ${t.n + 1}/${OPUS_MAX_TRIES}): ${st.tries[id].last}`);
        // Three refusals in a row: Opus cannot do it from the package alone, so it waits for the text like the others.
        if (st.tries[id].n >= OPUS_MAX_TRIES) { writeJson(path.join(OP, 'ToDoSource', id + '.json'), { id, sha256: L.sha256, reason: `Opus's answer was refused ${OPUS_MAX_TRIES} times by the checks: ${st.tries[id].last}`, on: today }); delete st.tries[id]; c.todo++; }
      }
    }
    writeJson(STATE, st);
  }
  st.runs = [...(st.runs ?? []).slice(-60), { on: new Date().toISOString(), ...c, cost: Math.round(c.cost * 1000) / 1000, stopped }];
  writeJson(STATE, st);
  const left = pickQueue({ geminiIds: Object.keys(gemini), opusIds: idsIn(path.join(DIR, 'votatu-opus')), done: dirJson(path.join(OP, 'Done')), todo: dirJson(path.join(OP, 'ToDoSource')), laws: motor.laws, resumos, tries: st.tries }, 1e9).length;
  console.log(`opus: ${c.ok} kept as they were, ${c.fixed} rewritten, ${c.todo} need the source, ${c.retry} refused by the checks; ${c.calls} calls, ${c.tokensIn} tokens in / ${c.tokensOut} out; ${left} laws still to look at; stopped: ${stopped}`);
  try {
    if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, [
      '## Opus: explicações desta noite', '', '| | |', '|---|---:|',
      `| Boas como estavam (ficam) | ${c.ok} |`, `| Reescritas | ${c.fixed} |`, `| Precisam do texto (ToDoSource) | ${c.todo} |`, `| Recusadas pelas verificações | ${c.retry} |`,
      `| Ainda por ver | ${left} |`, `| Chamadas | ${c.calls} |`, `| Tokens (entrada / saída) | ${c.tokensIn} / ${c.tokensOut} |`, `| Como terminou | ${stopped} |`, ''].join('\n'));
  } catch { /* a summary must not fail a run */ }
}

function status() {
  const done = dirJson(path.join(OP, 'Done')), todo = idsIn(path.join(OP, 'ToDoSource')), st = loadState();
  const v = k => Object.values(done).filter(x => x.opus?.verdict === k).length;
  console.log(`opus: Done ${Object.keys(done).length} (kept ${v('ok')}, rewritten ${v('fixed')}), ToDoSource ${todo.length}, retrying ${Object.keys(st.tries).length}`);
  const last = st.runs?.at(-1); if (last) console.log(`last run ${last.on}: ${last.ok} kept, ${last.fixed} rewritten, ${last.todo} need the source, ${last.calls} calls, stopped: ${last.stopped}`);
}

await ({ run, status }[process.argv[2] ?? 'status'] ?? (() => console.log('usage: node tools/explicacoes-opus.mjs [run|status]')))();
