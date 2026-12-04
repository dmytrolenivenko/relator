// Lives in tools/explicacoes-votatu/ (moved from the deleted .resumos-fix/run on 2026-11-17). Run from this folder.
// Resumable work queue for the Vota tu "explicações" job, SUBSCRIPTION mode (Claude Code sub-agents, no API money).
//
//   node queue.cjs prep              build/refresh state.json from the Vota tu pool, download PDFs, extract text (safe to re-run any time)
//   node queue.cjs ingest            validate every output file that exists and advance the laws (safe to re-run any time; run it FIRST each session)
//   node queue.cjs next [--count 3] [--stage auto|write|check|fix] [--pages 70] [--laws 8]
//                                    print ready-to-spawn agent batches (prompt text) for the next wave
//   node queue.cjs status            counts per stage/status, today's progress, what is stuck
//   node queue.cjs export            write done/<id>.json (tracked in git) for every law that reached publish; ingest runs it too
//
// Rules: the shared briefs (tools/explicacoes-gemini/briefs/) + BRIEF-votatu.md here (the game's card rules, which override). Validation is
// the shared library's (tools/lib/explicacoes.mjs): checkDraft, checkVotaTuReport, budgetIssues, votaTuIssues, afterCheck. done/ is what
// `node tools/explicacoes.mjs publish` (deploy steps 6c/8b) turns into the site's packages, ahead of ready/ and Gemini.
//
// THE RULE THAT MAKES IT RESTARTABLE: state.json only moves in `ingest`, and only when an agent's OUTPUT FILE exists and validates.
// Agents write one file per law at a path that is unique per stage+round. A session that dies mid-wave loses nothing that was written,
// and re-issues nothing that was not (the law simply stays at its stage and is picked up again). No claims, no locks: run ONE session at a time.
//
// Flow per law:  write -> check(r0) -> [publish -> done]  or  fix(r1) -> check(r1) -> [publish -> done] or fix(r2) -> check(r2) -> done (publish | review)
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const W = path.join(__dirname, 'run');     // work files (PDFs, text, drafts, state): git-ignored, rebuilt by `prep`
const ROOT = path.join(__dirname, '..', '..'); // the repo root
const PILOT = path.join(ROOT, 'tools', 'explicacoes-gemini', 'briefs'); // the shared briefs (file names v5/v2, content up to v7/v4), also the Gemini job's
const VOTATU_BRIEF = path.join(__dirname, 'BRIEF-votatu.md');             // the Vota tu card rules, read by every stage after the shared brief
const DONE = path.join(__dirname, 'done');                                 // exported packages, tracked in git: what publish reads
let lib; const useLib = async () => (lib ||= await import('../lib/explicacoes.mjs'));
const D = n => path.join(W, n);
for (const d of ['txt', 'pdf', 'draft', 'report', 'fixed', 'history', 'bad', 'batches']) fs.mkdirSync(D(d), { recursive: true });

const STATE = D('state.json');
const MAX_PAGES = 100;     // same rule as the summary job: longer texts stay title-only
const MAX_FIX_ROUNDS = 1; // one fix round (2026-11-19, cost): what a checker still finds after it goes to review and keeps its old card
const MAX_TRIES = 3;       // a law handed out this many times for the same step without a valid file is parked as `review` (stuck)
const BRIEFS = { write: 'BRIEF-writer-v5.md', check: 'BRIEF-checker-v2.md', fix: 'BRIEF-fix-v5.md' };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const load = () => (fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, 'utf8')) : { laws: {}, log: [] });
const save = s => { fs.writeFileSync(STATE + '.tmp', JSON.stringify(s, null, 1)); fs.renameSync(STATE + '.tmp', STATE); };
const today = () => new Date().toISOString().slice(0, 10);
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; };

// ---------------------------------------------------------------- pool (mirror of isPoolLaw in web/.../vota-tu-data.ts)
const REGIONAL = /\bAçores\b|[Rr]egi(?:ão|ões) [Aa]ut[oó]nomas?|\b(?:da|na|à|de) Madeira\b|\bMadeira-[Cc]ontinente\b|\bcontinuidade territorial\b/;
function poolIds() {
  const votes = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/public/data/votes.json'), 'utf8')).votes;
  const ids = new Set();
  for (const v of votes) {
    const res = v.result?.value;
    if (v.kind === 'lei' && !v.duplicateOf && v.vote?.positions && (v.theme?.id || v.jointTheme?.id) && v.dates?.generalidade &&
      (res === 'Aprovado' || res === 'Rejeitado') && !REGIONAL.test(v.title.value) &&
      (v.authors.kind === 'grupo' || v.authors.kind === 'outro') && v.authors.names.length > 0) ids.add(String(v.iniId));
  }
  return [...ids].sort();
}

// ---------------------------------------------------------------- text / tiers / glued numbers
const GLUED = /(?<![\d.,\/\-–])\d{6,}(?![\d.,\/\-–])/g;   // 600800: two amounts run together (old struck through + new). Dates/refs use separators.
function tierFor(pages, text) {
  if (/autoriza[çc][ãa]o legislativa|autoriza o Governo/i.test(text) && /decreto-lei/i.test(text) && /anexo|projeto de decreto/i.test(text)) return 500;
  return pages > 20 ? 400 : 300; // writer may raise a short but dense law to 400 itself; the checker judges that
}

async function fetchPdf(id, entry, rep) {
  const pdf = D('pdf/' + id + '.pdf');
  if (fs.existsSync(pdf)) return true;
  // (the old pilot PDF cache is gone; every PDF is downloaded)
  let buf, last;
  for (let a = 0; a < 3 && !buf; a++) {
    try {
      const res = await fetch(entry.link, { redirect: 'follow' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      buf = Buffer.from(await res.arrayBuffer());
    } catch (e) { last = e; await sleep(1500 * (a + 1)); }
  }
  if (!buf) { rep.errors.push({ id, why: String(last) }); return false; }
  if (buf.subarray(0, 4).toString('latin1') !== '%PDF') { rep.errors.push({ id, why: 'not a PDF' }); return false; }
  if (crypto.createHash('sha256').update(buf).digest('hex') !== entry.sha256) rep.shaChanged.push(id);
  fs.writeFileSync(pdf, buf);
  return true;
}

function extract(id) {
  const txt = D('txt/' + id + '.txt');
  if (fs.existsSync(txt)) return true;
  try { execFileSync('pdftotext', ['-enc', 'UTF-8', D('pdf/' + id + '.pdf'), txt], { stdio: 'ignore' }); } catch { return false; }
  const s = fs.readFileSync(txt, 'utf8').split('\f');
  if (s.length && !s[s.length - 1].trim()) s.pop();
  fs.writeFileSync(txt, s.map((p, k) => `=== pág. ${k + 1} ===\n${p.trim()}\n`).join('\n'));
  return true;
}

async function prep() {
  const st = load();
  const resumos = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/public/data/resumos.json'), 'utf8')).items;
  const ids = poolIds();
  console.log(`pool: ${ids.length} laws (the plan expects 525)`);
  const rep = { errors: [], shaChanged: [] };
  for (const id of ids) {
    const e = resumos[id];
    const L = (st.laws[id] ||= { stage: 'write', round: 0, tries: 0, status: null });
    if (L.status) continue; // finished laws are never reopened by prep
    if (!e) { L.status = 'parked'; L.note = 'no entry in resumos.json (no PDF link)'; continue; }
    L.pages = e.pages; L.link = e.link; L.sha256 = e.sha256;
    if (e.pages > MAX_PAGES) { L.status = 'title-only'; L.stage = 'done'; L.note = `${e.pages} pages > ${MAX_PAGES}`; }
  }
  const todo = ids.filter(id => !st.laws[id].status && !fs.existsSync(D('txt/' + id + '.txt')));
  console.log(`${todo.length} PDFs to fetch/extract`);
  let i = 0, n = 0;
  await Promise.all([0, 1, 2].map(async () => {
    while (i < todo.length) {
      const id = todo[i++];
      if (await fetchPdf(id, resumos[id], rep) && !extract(id)) rep.errors.push({ id, why: 'pdftotext failed' });
      await sleep(300);
      if (++n % 25 === 0) { console.log(`  ${n}/${todo.length}`); save(st); }
    }
  }));
  for (const id of ids) {
    const L = st.laws[id];
    if (L.status || !fs.existsSync(D('txt/' + id + '.txt'))) { if (!L.status) { L.status = 'parked'; L.note = 'download/extract failed'; } continue; }
    const t = fs.readFileSync(D('txt/' + id + '.txt'), 'utf8');
    L.glued = (t.match(GLUED) || []).length;
    L.scanned = t.replace(/=== pág\. \d+ ===|\s/g, '').length < 200;
    L.tier = tierFor(L.pages, t);
    if (L.scanned) L.glued = 1; // no text layer: only the PDF pages are readable
  }
  // Seed the two pilot gold standards (checker verdict "publish") so they are not paid for twice.
  for (const id of ['377218', '315163']) {
    const f = path.join(ROOT, 'tools', 'explicacoes-gemini', 'ready', id + '.json');
    const L = st.laws[id];
    if (L && !L.status && fs.existsSync(f)) {
      fs.copyFileSync(f, D('draft/' + id + '.json'));
      Object.assign(L, { stage: 'done', status: 'publish', note: 'seeded from the pilot gold standard (now in explicacoes-gemini/ready)', issues: { high: 0, medium: 0, low: 3 } });
    }
  }
  save(st);
  fs.writeFileSync(D('prep-report.json'), JSON.stringify(rep, null, 1));
  console.log(`prep done. errors ${rep.errors.length}, bytes-changed-since-summary ${rep.shaChanged.length}. Run: node queue.cjs status`);
}

// ---------------------------------------------------------------- validation (the shared library's rules: one source for both jobs)
const words = s => s.split(/\s+/).filter(Boolean).length;
const sectionsText = j => [j.hoje, ...(j.oQueMudaria || []), j.quemSeriaAfetado, j.porque, j.quando, j.oQueOTextoNaoDiz, j.naPratica].filter(Boolean).join(' ');
/** A draft or fixed file: the shape, the simple title, the card's 12-45 words, no party or tooling word, and the DRAFT cap of its tier (450/600/800). */
// Vota tu packages (2026-11-18): the sixth section is "naPratica" (a worked example, or null when none is honest), never "oQueOTextoNaoDiz".
const checkDraft = (id, j, L) => {
  const bad = [];
  if (j && typeof j === 'object') {
    if (!('naPratica' in j)) bad.push('naPratica missing (write null when there is no honest example)');
    if ('oQueOTextoNaoDiz' in j) bad.push('oQueOTextoNaoDiz is replaced by naPratica in the Vota tu packages: remove it');
  }
  return bad.length ? bad : lib.checkDraft(id, j, { tier: L.tier, stage: 'draft' });
};
const readJson = f => { try { return [JSON.parse(fs.readFileSync(f, 'utf8')), null]; } catch (e) { return [null, 'invalid JSON: ' + e.message]; } };
function reject(st, id, file, why) {
  const L = st.laws[id];
  fs.renameSync(file, D('bad/' + path.basename(file, '.json') + '.' + Date.now() + '.json'));
  (L.badLog ||= []).push(`${L.stage} r${L.round}: ${why}`);
  st.log.push(`${new Date().toISOString()} ${id} rejected ${L.stage} r${L.round}: ${why}`);
}

async function ingest() {
  await useLib();
  const st = load();
  let moved = 0, rejected = 0;
  for (const [id, L] of Object.entries(st.laws)) {
    if (L.status) continue;
    for (let hop = 0; hop < 4; hop++) { // a law can jump several steps if several files are already on disk
      let file, validate;
      if (L.stage === 'write') { file = D(`draft/${id}.json`); validate = j => checkDraft(id, j, L); }
      else if (L.stage === 'check') { file = D(`report/${id}.r${L.round}.json`); validate = j => lib.checkVotaTuReport(id, j); }
      else if (L.stage === 'fix') { file = D(`fixed/${id}.r${L.round + 1}.json`); validate = j => checkDraft(id, j, L); }
      else break;
      if (!fs.existsSync(file)) break;
      const [j, err] = readJson(file);
      const bad = err ? [err] : validate(j);
      if (bad.length) { reject(st, id, file, bad.join('; ')); rejected++; break; }
      if (L.stage === 'write') {
        fs.copyFileSync(file, D(`history/${id}.draft0.json`));
        Object.assign(L, { stage: 'check', tries: 0, lastWords: words(sectionsText(j)) });
      } else if (L.stage === 'fix') {
        fs.copyFileSync(file, D(`draft/${id}.json`));
        fs.copyFileSync(file, D(`history/${id}.draft${L.round + 1}.json`));
        // Cost (2026-11-19): a fix of wording-only problems is not read by a second checker; the script's own checks decide.
        const [prev] = readJson(D(`report/${id}.r${L.round}.json`));
        const scriptBlock = lib.votaTuIssues(j, {}, { round: 0, maxRounds: 99 }).filter(x => x.severity !== 'low');
        if (prev && (L.noRecheck || !lib.needsRecheck(prev)) && !scriptBlock.length) {
          Object.assign(L, { stage: 'done', status: 'publish', round: L.round + 1, tries: 0, doneOn: today(), lastWords: words(sectionsText(j)), note: 'published after a wording-only fix, no second check' });
        } else Object.assign(L, { stage: 'check', round: L.round + 1, tries: 0, lastWords: words(sectionsText(j)) });
      } else { // check: the script's issues join the checker's (written into the report, so the fixer sees them), then the verdict
        const draft = JSON.parse(fs.readFileSync(D(`draft/${id}.json`), 'utf8'));
        const own = j.issues.filter(x => x.by !== 'script'); // idempotent: an ingest cut off after this write adds them only once
        const added = [...lib.budgetIssues(draft, { tier: L.tier, round: L.round, maxRounds: MAX_FIX_ROUNDS }), ...lib.votaTuIssues(draft, j, { round: L.round, maxRounds: MAX_FIX_ROUNDS })].map(x => ({ ...x, by: 'script' }));
        j.issues = [...own, ...added];
        fs.writeFileSync(file, JSON.stringify(j, null, 1));
        // publish = no high and no medium (a must-cover article left out counts as medium); the checker's own verdict is ignored
        const v = lib.afterCheck(L.round, j, { maxRounds: MAX_FIX_ROUNDS });
        L.issues = v.issues; L.lastVerdict = j.verdict;
        if (v.status) Object.assign(L, { stage: 'done', status: v.status, tries: 0, doneOn: today() });
        else Object.assign(L, { stage: 'fix', tries: 0 });
      }
      moved++;
    }
  }
  save(st);
  console.log(`ingest: ${moved} steps advanced, ${rejected} files rejected (see state.json badLog / bad/)`);
  exportDone(st);
}

// ---------------------------------------------------------------- batches
const ABS = p => path.resolve(p).replace(/\\/g, '/');
function lawBlock(stage, id, L) {
  const src = L.glued ? `PDF (read pages with the Read tool, 20 pages at a time — the text layer has glued/unreadable numbers): ${ABS(D('pdf/' + id + '.pdf'))}` : `text: ${ABS(D('txt/' + id + '.txt'))}`;
  if (stage === 'write') return `- law ${id} (${L.pages} p., tier ${L.tier} words)\n    original ${src}\n    WRITE → ${ABS(D(`draft/${id}.json`))}`;
  if (stage === 'check') return `- law ${id} (${L.pages} p., tier ${L.tier} words)\n    original ${src}\n    explanation ${ABS(D(`draft/${id}.json`))}\n    WRITE REPORT → ${ABS(D(`report/${id}.r${L.round}.json`))}`;
  return `- law ${id} (${L.pages} p., tier ${L.tier} words)\n    original ${src}\n    explanation ${ABS(D(`draft/${id}.json`))}\n    checker report ${ABS(D(`report/${id}.r${L.round}.json`))}\n    WRITE FIXED VERSION → ${ABS(D(`fixed/${id}.r${L.round + 1}.json`))}`;
}
function prompt(stage, ids, st) {
  const role = { write: 'WRITER', check: 'independent CHECKER', fix: 'FIXER' }[stage];
  return `You are the ${role} for the Vota tu law-explanation job. Read these briefs completely before anything else, in this order:\n1. ${ABS(path.join(PILOT, BRIEFS[stage]))}` +
    (stage === 'fix' ? `\n2. the writing rules it points to: ${ABS(path.join(PILOT, BRIEFS.write))}` : '') +
    `\n${stage === 'fix' ? 3 : 2}. the Vota tu rules, which OVERRIDE the briefs above where they differ (read the part for your role): ${ABS(VOTATU_BRIEF)}` +
    `\n\nYou have ${ids.length} law(s) below. Treat EACH as a completely separate job, exactly as the brief describes it for one law: read ALL of its original (for a PDF, every page), do the work, write its file, then move to the next. Carry nothing from one law to the next. ` +
    `Do not read any file that is not listed for the law you are on. Do not count words yourself (a script does). ` +
    (stage === 'fix' ? `Fix ONLY the issues with severity high or medium; leave every low issue alone, and change nothing else in the explanation. Length is a target, never a reason to cut a rule, condition, number or deadline. ` : '') +
    `Every output file must be valid JSON in exactly the shape the brief gives, including "id". If you cannot finish a law, write NOTHING for it and say so in your reply — never a partial file.\n\n` +
    `Laws:\n${ids.map(id => lawBlock(stage, id, st.laws[id])).join('\n')}\n\n` +
    `Reply with one line per law: id, the path written (or "SKIPPED: reason"). Nothing else.`;
}
function next() {
  const st = load();
  const count = +arg('count', 3), maxPages = +arg('pages', 70), maxLaws = +arg('laws', 8), want = arg('stage', 'auto');
  const order = want === 'auto' ? ['fix', 'check', 'write'] : [want]; // finish what is in flight before starting new laws
  const batches = [];
  for (const stage of order) {
    const pool = Object.entries(st.laws).filter(([, L]) => !L.status && L.stage === stage).sort((a, b) => a[1].pages - b[1].pages);
    const textLeft = Object.values(st.laws).some(L => !L.status && !L.glued);
    for (const mode of (arg('mixed', '') ? [null] : [false, true])) { // text laws first; PDF-mode laws (glued numbers) only at the END, once no text law is left, in full-size batches so the per-agent cost is shared
      if (mode === true && textLeft && !arg('mixed', '')) continue;
      let cur = null;
      for (const [id, L] of pool.filter(([, L]) => mode === null || !!L.glued === mode)) {
        const lim = { p: maxPages, n: maxLaws };
        if (!cur || cur.pages + L.pages > lim.p || cur.ids.length >= lim.n) { if (batches.length + (cur ? 1 : 0) >= count && cur) { cur = null; break; } cur = { stage, mode, ids: [], pages: 0 }; batches.push(cur); }
        if (batches.length > count) break;
        cur.ids.push(id); cur.pages += L.pages;
      }
    }
    if (batches.length >= count) break;
  }
  const out = batches.slice(0, count);
  for (const b of out) for (const id of b.ids) {
    const L = st.laws[id];
    L.tries = (L.tries || 0) + 1;
    if (L.tries > MAX_TRIES) { Object.assign(L, { status: 'review', stage: 'done', note: `stuck: ${MAX_TRIES} attempts at ${b.stage} r${L.round} gave no valid file`, stuck: true }); }
  }
  save(st);
  const live = out.map(b => ({ ...b, ids: b.ids.filter(id => !st.laws[id].status) })).filter(b => b.ids.length);
  if (!live.length) { console.log('NOTHING TO ISSUE. ' + (Object.values(st.laws).some(L => !L.status) ? 'Laws are in flight: run `ingest` first.' : 'Queue finished.')); return; }
  live.forEach((b, k) => {
    const name = `${new Date().toISOString().replace(/[:.]/g, '-')}-${b.stage}-${k + 1}`;
    fs.writeFileSync(D(`batches/${name}.md`), prompt(b.stage, b.ids, st));
    console.log(`\n##### BATCH ${k + 1}/${live.length}  stage=${b.stage}  laws=${b.ids.length}  pages=${b.pages}${b.mode ? '  (PDF mode)' : ''}  file=${ABS(D(`batches/${name}.md`))}`);
    console.log(prompt(b.stage, b.ids, st));
  });
}

// ---------------------------------------------------------------- status / export
function status() {
  const st = load(), L = Object.values(st.laws);
  const by = (f, key) => L.filter(f).reduce((m, x) => ((m[key(x)] = (m[key(x)] || 0) + 1), m), {});
  console.log(`laws in pool: ${L.length}`);
  console.log('finished:', JSON.stringify(by(x => x.status, x => x.status)));
  console.log('in flight:', JSON.stringify(by(x => !x.status, x => x.stage + (x.stage === 'write' ? '' : ' r' + x.round))));
  console.log(`glued/PDF-mode among unfinished: ${L.filter(x => !x.status && x.glued).length}`);
  const doneToday = L.filter(x => x.doneOn === today()).length;
  console.log(`finished today (${today()}): ${doneToday}`);
  const left = L.filter(x => !x.status);
  const steps = left.reduce((n, x) => n + (x.stage === 'write' ? 2.8 : x.stage === 'check' ? 2.0 : 1.5), 0);
  console.log(`rough work left: ~${Math.round(steps)} laws-steps, ~${Math.ceil(steps / 6)} batch runs of ~6 laws`);
  const stuck = Object.entries(st.laws).filter(([, x]) => x.stuck || (x.badLog || []).length >= 2);
  if (stuck.length) console.log('attention:', stuck.map(([id, x]) => `${id}${x.stuck ? ' STUCK' : ''}(${(x.badLog || []).slice(-1)})`).join(' | '));
  const pub = L.filter(x => x.status === 'publish').length, rev = L.filter(x => x.status === 'review').length;
  if (pub + rev) console.log(`publish rate so far: ${pub}/${pub + rev} (${Math.round(100 * pub / (pub + rev))}%)  — plan expects about half`);
}
/**
 * done/<id>.json for every law that reached 'publish' (tracked in git; run/ is not). Only the published fields + id, sha256 and doneOn: notes for
 * the tool builders (duvidas, notas) stay out. A law that ended in 'review' gets no file: it keeps its old card. The two pilot laws seeded from
 * ready/ are left to ready/ (they carry their reviewer). Rewrites only changed files, so a re-run is a no-op.
 */
const PUBLISHED = ['tituloSimples', 'cardText', 'hoje', 'oQueMudaria', 'quemSeriaAfetado', 'porque', 'quando', 'naPratica'];
function exportDone(st = load()) {
  fs.mkdirSync(DONE, { recursive: true });
  let n = 0, wrote = 0;
  for (const [id, L] of Object.entries(st.laws)) {
    if (L.status !== 'publish' || /^seeded/.test(L.note ?? '')) continue;
    const f = D('draft/' + id + '.json'); if (!fs.existsSync(f)) continue;
    const j = JSON.parse(fs.readFileSync(f, 'utf8')), out = { id };
    for (const k of PUBLISHED) if (j[k] !== undefined) out[k] = j[k];
    Object.assign(out, { sha256: L.sha256 ?? null, doneOn: L.doneOn ?? null });
    const file = path.join(DONE, id + '.json'), text = JSON.stringify(out, null, 1) + '\n';
    n++;
    if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text) { fs.writeFileSync(file, text); wrote++; }
  }
  console.log(`export: ${n} published laws in done/ (${wrote} written now). They reach the site through \`node tools/explicacoes.mjs publish\` (deploy step 6c) once done/ is committed.`);
}


// Reset laws to the write step and delete their drafts/reports/fixes/done file (used when a step was done without being able to read the PDF pages).
function requeue(ids) {
  const st = load();
  for (const id of ids) {
    const L = st.laws[id]; if (!L) { console.log('requeue: unknown law ' + id); continue; }
    for (const k of ['issues', 'lastVerdict', 'lastWords', 'doneOn', 'stuck', 'note']) delete L[k];
    Object.assign(L, { stage: 'write', round: 0, tries: 0, status: null });
    for (const sub of ['draft', 'report', 'fixed', 'bad']) {
      const dir = D(sub); if (!fs.existsSync(dir)) continue;
      for (const f of fs.readdirSync(dir)) if (f.startsWith(id + '.')) fs.unlinkSync(path.join(dir, f));
    }
    const dn = path.join(DONE, id + '.json'); if (fs.existsSync(dn)) fs.unlinkSync(dn);
    console.log('requeue: ' + id + ' back to write');
  }
  save(st);
}

// Mark laws as published from a hand-made run/draft/<id>.json that passes the draft rules, with no write/check/fix cycle. Used to add "naPratica" to
// packages that were already checked against the source (2026-11-18): the example is made from the package's own sections, so the source is not read again.
async function adopt(ids) {
  await useLib();
  const st = load();
  for (const id of ids) {
    const L = st.laws[id], f = D('draft/' + id + '.json');
    if (!L || !fs.existsSync(f)) { console.log('adopt: ' + id + ': no law or no draft file'); continue; }
    const [j, err] = readJson(f), bad = err ? [err] : checkDraft(id, j, L);
    if (bad.length) { console.log('adopt: ' + id + ' REFUSED: ' + bad.join('; ')); continue; }
    Object.assign(L, { stage: 'done', status: 'publish', tries: 0, doneOn: L.doneOn ?? today(), note: 'adopted: naPratica added from the package itself, source not re-read' });
    console.log('adopt: ' + id + ' published');
  }
  save(st); exportDone(st);
}

const cmd = process.argv[2];
({ prep, ingest, next, status, export: () => exportDone(), requeue: () => requeue(process.argv.slice(3)), adopt: () => adopt(process.argv.slice(3)) }[cmd] || (() => console.log('usage: node queue.cjs prep|ingest|next|status|export|requeue <id...>|adopt <id...>')))();
