/*
 * Simulated readers playing the REAL «O teu percurso» (vota-tu-percurso.ts), end to end, on the real data files.
 *
 * Nothing of the game is copied: the journey is the game's own createShared + createPercurso, played through its own act()
 * calls (the actions the buttons send: 'life', 'pm-mark', 'b-ans', 'ans', 'mark', 'unmask', 'ff-diz', …). Only what a
 * browser draws is stubbed (swipe, flip, scroll). The result is read with the game's probe(): the verdict the result screen shows.
 *
 * Variants (VARIANTS below): text patches on the game's TypeScript, applied before transpiling; each must match exactly once or
 * the run stops. «habit1» is literally the game with that one line changed. Every variant plays the SAME readers on the SAME
 * seeds (a paired comparison: a difference is the change, not the luck of the draw).
 *
 * Readers (each run is a new reader in a fresh browser: nothing seen, nothing saved):
 *   clone X, noise e — answers every card, proposal, red line and debate as party X voted (a bill X wrote: «queria»), signs
 *                      X's quotes; a share e of its yes/no answers flipped at random. Where X abstained: abstains / «não sei».
 *   mood p           — no party in mind: yes / «queria» with probability p (0.3 «no-sayer», 0.5 coin, 0.7 yes-sayer);
 *                      each quote signed 25 %, refused 10 %; 1–3 red lines, «tem de passar» with probability p.
 * Act 1 as people play it: life cards (the default door), «Escolher por tema» in 30 % of runs; 1 to 3 picks. All parties play.
 *
 * Self-checks, every run: (1) the points are recomputed from the logged answers with an independent formula and must equal the
 * game's ledger (proof by proof); (2) a run that throws is counted and reported, never dropped; (3) --det replays seeds to
 * prove the same seed gives the same journey.
 *
 * Usage: node tools/sim/percurso-sim.mjs [--variants base,habit1] [--clones 60] [--moods 300] [--out file.json] [--det]
 */
import { createRequire } from 'node:module';
import { fork } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const ROOT = path.resolve(import.meta.dirname, '../..');
const WEB = path.join(ROOT, 'web');
const PUB = path.join(WEB, 'public');
const UNITS = ['AD', 'CH', 'PS', 'IL', 'L', 'PCP', 'BE', 'PAN', 'JPP'];

/* ---------- Variants: the game with one change ---------- */

const PP = 'src/app/features/vota-tu/percurso-pontos.ts';
const GAME = 'src/app/features/vota-tu/vota-tu-percurso.ts';
const RULES = 'src/app/features/vota-tu/percurso-rules.ts';
export const VARIANTS = {
  // Length (round 15, every tester: 12 to 25 minutes): fewer act 3 cards, fewer debate rounds, at most 6 proposals in act 2.
  cards4: { label: 'Act 3: 4 cards instead of 6', patches: { [GAME]: [['const N_CARDS = 6, MIN_LINES = 1;', 'const N_CARDS = 4, MIN_LINES = 1;']] } },
  diz2: { label: 'Debate: 2 sentence rounds instead of 3', patches: { [RULES]: [['N_FRENTE_BILLS = 2, N_FRENTE_DIZ = 3;', 'N_FRENTE_BILLS = 2, N_FRENTE_DIZ = 2;']] } },
  short: { label: '4 cards, 2 debate rounds, at most 6 proposals', patches: {
    [GAME]: [['const N_CARDS = 6, MIN_LINES = 1;', 'const N_CARDS = 4, MIN_LINES = 1;'], ['P.pq = P.bills.map(b => b.law); P.bi = 0;', 'P.bills = P.bills.slice(0, 6); P.pq = P.bills.map(b => b.law); P.bi = 0;']],
    [RULES]: [['N_FRENTE_BILLS = 2, N_FRENTE_DIZ = 3;', 'N_FRENTE_BILLS = 2, N_FRENTE_DIZ = 2;']] } },
  long6: { label: 'Before 28-12-2026: 6 proposals, 5 red-line laws', patches: {
    [GAME]: [['  const BILLS_MAX = 4; // owner 28-12-2026: every act about 4 answers (was 6)', '  const BILLS_MAX = 6;'], ['  const LINES_SHOWN = 4; // owner 28-12-2026: every act about 4 answers', '  const LINES_SHOWN = 5;']] } },
  bills5: { label: 'Act 2 at 5 proposals', patches: { [GAME]: [['  const BILLS_MAX = 4; // owner 28-12-2026: every act about 4 answers (was 6)', '  const BILLS_MAX = 5;']] } },
  base: { label: 'Today (W_AUTHOR 1, HABIT 0.5)', patches: {} },
  // How close counts as a tie (the result names two when the second is within CLOSE_POINTS of the first, on the shown points).
  close1: { label: 'A tie only within 1 point', patches: { [RULES]: [['export const CLOSE_POINTS = 2,', 'export const CLOSE_POINTS = 1,']] } },
  close0: { label: 'A tie only on equal shown points', patches: { [RULES]: [['export const CLOSE_POINTS = 2,', 'export const CLOSE_POINTS = 0,']] } },
  habit1: { label: 'HABIT 1 (a vote read against the party\'s full habit)', patches: { [PP]: [['export const HABIT = 0.5;', 'export const HABIT = 1;']] } },
  author2: { label: 'W_AUTHOR 2 (writing a law = two votes)', patches: { [PP]: [['export const W_AUTHOR = 1,', 'export const W_AUTHOR = 2,']] } },
  author2habit1: { label: 'W_AUTHOR 2 + HABIT 1', patches: { [PP]: [['export const W_AUTHOR = 1,', 'export const W_AUTHOR = 2,'], ['export const HABIT = 0.5;', 'export const HABIT = 1;']] } },
  habit0: { label: 'HABIT 0 (plain ±1, before round 13)', patches: { [PP]: [['export const HABIT = 0.5;', 'export const HABIT = 0;']] } },
  habit75: { label: 'HABIT 0.75', patches: { [PP]: [['export const HABIT = 0.5;', 'export const HABIT = 0.75;']] } },
  vote05: { label: 'W_VOTE 0.5 (a vote = half a proposal)', patches: { [PP]: [['W_AUTHOR = 1, W_VOTE = 1,', 'W_AUTHOR = 1, W_VOTE = 0.5,']] } },
  // Act 4: once 2 cards are answered, the next card is first sought among laws on which the current top 3 (the map's own ranking) split.
  leaders3: { label: 'Act 4 cards split the current top 3', patches: { [GAME]: [
    ['const close = said < 2 ? PARTIES : scoring.keepTop(PARTIES, scoring.scoreOf(PARTIES, P.ans.filter(Boolean)), 8);', 'const close = said < 2 ? PARTIES : ranked().slice(0, 3);'],
    ['    for (const ok of prefsHere) {', '    for (const ok of [...(said >= 2 ? prefsHere.map(f => (l: Law): boolean => f(l) && scoring.spread(l, close) >= 2) : []), ...prefsHere]) {']
  ] } }
};

/* ---------- Loader: the game's TypeScript, transpiled with a variant's patches ---------- */

function loader(name, patches = {}) {
  const ts = createRequire(path.join(WEB, 'package.json'))('typescript');
  const OUT = fs.mkdtempSync(path.join(os.tmpdir(), `percurso-sim-${name}-`));
  const done = new Set(), hit = new Map();
  const outFile = f => path.join(OUT, path.relative(WEB, f).replace(/\.ts$/, '.mjs'));
  const resolve = (from, spec) => { const b = path.resolve(path.dirname(from), spec); for (const c of [`${b}.ts`, path.join(b, 'index.ts')]) if (fs.existsSync(c)) return c; throw new Error(`${from} imports ${spec}`); };
  function transpile(file) {
    if (done.has(file)) return; done.add(file);
    let src = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
    const rel = path.relative(WEB, file).split(path.sep).join('/');
    for (const [from, to] of patches[rel] ?? []) {
      const n = src.split(from).length - 1;
      if (n !== 1) throw new Error(`variant ${name}: patch on ${rel} matches ${n} times: ${from.slice(0, 80)}`);
      src = src.replace(from, () => to); hit.set(rel, (hit.get(rel) ?? 0) + 1);
    }
    let out = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 } }).outputText;
    out = out.replace(/(\bfrom\s+|\bimport\s+)(['"])(\.{1,2}\/[^'"]+)\2/g, (_m, kw, q, spec) => {
      const dep = resolve(file, spec); transpile(dep);
      let r = path.relative(path.dirname(outFile(file)), outFile(dep)).split(path.sep).join('/'); if (!r.startsWith('.')) r = `./${r}`;
      return `${kw}${q}${r}${q}`;
    });
    fs.mkdirSync(path.dirname(outFile(file)), { recursive: true }); fs.writeFileSync(outFile(file), out);
  }
  return {
    async import(rel) { const f = path.join(WEB, rel); transpile(f); return import(pathToFileURL(outFile(f)).href); },
    check() { for (const [rel, ps] of Object.entries(patches)) if ((hit.get(rel) ?? 0) !== ps.length) throw new Error(`variant ${name}: ${rel} never loaded, its patches did not apply`); },
    cleanup() { try { fs.rmSync(OUT, { recursive: true, force: true }); } catch { /* temp */ } }
  };
}

/* ---------- A browser with no screen ---------- */

function browser() {
  const store = () => { const m = new Map(); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), clear: () => m.clear() }; };
  globalThis.localStorage = store(); globalThis.sessionStorage = store();
  globalThis.window = globalThis;
  globalThis.matchMedia = () => ({ matches: true });
  globalThis.requestAnimationFrame = () => 0;
  globalThis.confirm = () => true;
  globalThis.fetch = async url => {
    const f = path.join(PUB, String(url).replace(/^\/+/, '').split('?')[0]);
    if (!fs.existsSync(f)) return { ok: false, json: async () => null };
    const j = JSON.parse(fs.readFileSync(f, 'utf8'));
    return { ok: true, json: async () => j };
  };
}
const flush = () => new Promise(r => setImmediate(r));
/** mulberry32 */
const rngOf = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const readJson = f => JSON.parse(fs.readFileSync(path.join(PUB, f), 'utf8'));
function shuffle(xs, r) { const a = [...xs]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

/* ---------- One game per variant ---------- */

export async function makeGame(name) {
  browser();
  const v = VARIANTS[name]; if (!v) throw new Error(`no variant ${name}`);
  const L = loader(name, v.patches);
  const D = await L.import('src/app/features/vota-tu/vota-tu-data.ts');
  const T = await L.import('src/app/features/vota-tu/plain-title.ts');
  const SH = await L.import('src/app/features/vota-tu/vota-tu-shared.ts');
  const PC = await L.import(GAME);
  const PM = await L.import('src/app/features/vota-tu/percurso-prometem.ts');
  const V = await L.import('src/app/features/vota-tu/vida.ts');
  const K = await L.import(PP);
  const SC = await L.import('src/app/features/vota-tu/scoring.ts');
  L.check();
  // The inputs of vota-tu.component.ts: votes, parties, the playable cut (summaries + AI titles), the ballot lists.
  const votes = readJson('data/votes.json'), parties = readJson('data/parties.json'), resumos = readJson('data/resumos.json');
  const cf = readJson('data/candidaturas.json'), titles = fs.existsSync(path.join(PUB, 'ia/titulos.json')) ? readJson('ia/titulos.json') : {};
  const PL = parties.parties.map(p => ({ code: p.code, name: p.name.value }));
  const data = D.buildVotaTuData(votes, parties, () => null, async () => null, async () => [], async () => null, law => T.isPlayable(law, resumos.items[law.iniId], PL, titles[law.iniId]), cf.candidaturas, async () => null);
  data.simple = id => titles[id] ?? resumos.items[id]?.plainTitle ?? null; // as vota-tu.component.ts gives it (twin detection)
  const scr = { querySelector: () => null, querySelectorAll: () => [], className: '', innerHTML: '', getBoundingClientRect: () => ({ top: 0, left: 0 }) };
  const S = SH.createShared(scr, data, () => { /* no counting */ });
  Object.assign(S, { render: () => {}, bindSwipe: () => {}, flipIn: () => true, loadPlain: () => {}, later: () => {} });
  const G = PC.createPercurso(S);
  return { name, G, S, PM, V, K: { W_AUTHOR: K.W_AUTHOR, HABIT: K.HABIT, W_QUOTE: K.W_QUOTE, W_VOTE: K.W_VOTE, W_LINE: SC.W_LINE, W_LINE_ABST: SC.W_LINE_ABST, LINE_CAP: SC.LINE_CAP }, def: readJson('programas/defendem.json'), cleanup: L.cleanup };
}

/* ---------- Readers ---------- */

/**
 * Flags: Y only turns a no into a yes (agrees too easily), N only a yes into a no; Q signs no quote (only the laws decide);
 * F plays with 5 candidacies (X and 4 drawn at random) instead of all.
 */
export function clone(X, e, flags = '') {
  const bias = flags.includes('Y') ? 'y' : flags.includes('N') ? 'n' : '';
  const flip = (r, v) => (bias === 'y' && v) || (bias === 'n' && !v) ? v : r() < e ? !v : v;
  return {
    id: `clone${flags}:${X}:${e}`, X, e, quiet: flags.includes('Q'), field: flags.includes('F') ? r => [X, ...shuffle(UNITS.filter(u => u !== X), r).slice(0, 4)] : null,
    card(r, l, pr) { const p = pr.posOf(l, X); if (p === 'A') return 'A'; if (!p) return 'skip'; return flip(r, p === 'F') ? 'F' : 'C'; },
    bill(r, l, pr) { const p = pr.authorsOf(l).includes(X) ? 'F' : pr.posOf(l, X); if (p !== 'F' && p !== 'C') return 's'; return flip(r, p === 'F') ? 'y' : 'n'; },
    quotes(r, round, units) {
      if (this.quiet) return { star: [], veto: [] };
      const own = round.quotes[X], others = units.filter(u => u !== X && round.quotes[u]);
      if (r() < e && others.length) return { star: [round.quotes[others[Math.floor(r() * others.length)]].id], veto: [] };
      return { star: own ? [own.id] : [], veto: [] };
    },
    lines(r, lines, pr) {
      const ok = lines.filter(l => { const p = pr.posOf(l, X); return p === 'F' || p === 'C'; });
      const pool = ok.length ? ok : lines, n = Math.min(pool.length, 1 + Math.floor(r() * 3));
      return shuffle(pool, r).slice(0, n).map(l => { const p = pr.posOf(l, X); return [l.id, p === 'F' || p === 'C' ? (flip(r, p === 'F') ? 'F' : 'C') : (r() < 0.5 ? 'F' : 'C')]; });
    },
    duel(r, fd, duo) {
      if (this.quiet) return 'none';
      const q = fd.quotes[X], others = duo.filter(u => u !== X && fd.quotes[u]);
      if (r() < e && others.length) return fd.quotes[others[Math.floor(r() * others.length)]].id;
      return q ? q.id : 'none';
    }
  };
}
export function mood(p, flags = '') {
  return {
    id: `mood${flags}:${p}`, p, quiet: flags.includes('Q'), field: flags.includes('F') ? r => shuffle(UNITS, r).slice(0, 5) : null,
    card(r) { return r() < p ? 'F' : 'C'; },
    bill(r) { return r() < p ? 'y' : 'n'; },
    quotes(r, round, units) { if (this.quiet) return { star: [], veto: [] }; const star = [], veto = []; for (const u of units) { const q = round.quotes[u]; if (!q) continue; const x = r(); if (x < 0.25) star.push(q.id); else if (x < 0.35) veto.push(q.id); } return { star, veto }; },
    lines(r, lines) { const n = Math.min(lines.length, 1 + Math.floor(r() * 3)); return shuffle(lines, r).slice(0, n).map(l => [l.id, r() < p ? 'F' : 'C']); },
    duel(r, fd, duo) { if (this.quiet) return 'none'; const qs = duo.flatMap(u => fd.quotes[u] ? [fd.quotes[u].id] : []); return qs.length ? qs[Math.floor(r() * qs.length)] : 'none'; }
  };
}
const readerOf = id => { const [k, a, b] = id.split(':'); return k.startsWith('clone') ? clone(a, Number(b), k.slice(5)) : mood(Number(a), k.slice(4)); };

/* ---------- One journey ---------- */

export async function play(game, reader, seed) {
  const { G, S, PM, V, def } = game;
  const r = rngOf(seed), realRandom = Math.random, realNow = Date.now;
  Math.random = rngOf(seed ^ 0x51ED); Date.now = () => 1_766_000_000_000 + seed * 7919;
  localStorage.clear(); sessionStorage.clear(); S.SEEN.clear();
  const log = { bills: [], cards: [], lines: [], marks: [], final: [], quotes: [], duel: [], steps: 0 };
  const act = async (a, arg) => { G.act(a, arg); G.after(); await flush(); if (++log.steps > 3000) throw new Error(`stuck at ${G.probe().CH}`); };
  try {
    G.act('restart'); G.enter();
    await act('p-go');
    for (let k = 0; k < 50 && !G.probe().defReady; k++) await flush();
    if (!G.probe().defReady) throw new Error('programmes did not load');
    if (reader.field) { for (const u of reader.field(r)) await act('field', u); if (G.probe().parties.length !== 5) throw new Error('field of 5 not set'); }
    const n = 1 + Math.floor(r() * 3);
    if (r() < 0.3) {
      await act('by-theme');
      // The official themes (owner 21-12-2026: no topics), as the tiles show them: a theme with no voted law is not on screen.
      const keys = S.PICKS.flatMap(t => t.subs.length ? t.subs.map(x => x.key) : [t.key]).filter(k => G.probe().lawsOf(k) > 0);
      const order = shuffle(keys, r);
      for (const k of order) { if (G.probe().P.themes.length >= n) break; await act('pick-theme', k); }
      await act('p-done');
      // As a person does with the law meter: another theme until Continuar opens.
      for (const k of order) { if (G.probe().CH !== 'temas') break; if (G.probe().P.themes.includes(k)) continue; await act('pick-theme', k); await act('p-done'); }
      log.door = 'tema';
    } else {
      for (const id of shuffle(V.VIDA.map(v => v.id), r).slice(0, n)) await act('life', id);
      log.door = 'vida';
    }
    if (!G.probe().P.topics.length && !G.probe().P.themes.length) throw new Error('act 1: nothing picked');
    log.picks = [...G.probe().P.topics, ...G.probe().P.themes];
    if (G.probe().CH === 'temas') await act('p-done');
    let last = '';
    for (;;) {
      const pr = G.probe(), P = pr.P;
      const here = `${pr.CH}|${P.cover}|${P.i}|${P.pmi}|${P.bi}|${P.ff}|${P.fdi}|${P.lx}|${P.fans.length}`;
      if (here === last) throw new Error(`no progress at ${here}`); last = here;
      if (P.cover) { if (pr.CH === 'boletim') break; await act('p-go'); continue; }
      switch (pr.CH) {
        case 'prometem': {
          const round = pr.rounds[P.pmi];
          if (round) {
            const pick = reader.quotes(r, round, pr.parties), who = id => pr.parties.find(x => round.quotes[x]?.id === id);
            for (const id of pick.star) await act('pm-mark', `${id}|${who(id)}|s`);
            for (const id of pick.veto) await act('pm-mark', `${id}|${who(id)}|x`);
            log.quotes.push({ star: pick.star.map(who), veto: pick.veto.map(who) });
          }
          await act('pm-next'); break;
        }
        case 'queres': { const b = P.bills[P.bi]; if (!b) { await act('p-done'); break; } const v = reader.bill(r, b.law, pr); log.bills.push({ law: b.law, v }); await act('b-ans', v); if (P.bi % 2 === 0) await act('b-peek'); await act('b-next'); break; } // «Quem foi?» on every other bill (no rng drawn)
        case 'cartas': { const l = P.q[P.i]; if (!l) { await act('p-done'); break; } const a = reader.card(r, l, pr); log.cards.push({ law: l, a }); await act('ans', a); await act('next'); break; }
        case 'linhas': {
          if (!P.lx) { log.lines = [...P.lines]; log.marks = reader.lines(r, P.lines, pr); for (const [id, m] of log.marks) await act('mark', `${id}|${m}`); }
          await act('p-done'); break;
        }
        case 'dossie': { await act('unmask'); await act('dos-in'); break; }
        case 'final': {
          if (P.ff === 0 && P.fds[P.fdi]) { const fd = P.fds[P.fdi], q = reader.duel(r, fd, P.duo); log.duel.push(q === 'none' ? null : P.duo.find(u => fd.quotes[u]?.id === q)); await act('ff-diz', q); await act('ff-next'); break; }
          const l = P.fq[P.i];
          if (l && P.fans[P.i] === undefined) { const a = reader.card(r, l, pr); log.final.push({ law: l, a }); await act('ans', a); }
          const ch0 = P.ch, i0 = P.i;
          await act('next');
          if (G.probe().P.i === i0 && G.probe().P.ch === ch0) await act('ff-end');
          break;
        }
        default: throw new Error(`unexpected chapter ${pr.CH}`);
      }
    }
    const pr = G.probe();
    const mismatch = recheck(game, pr, log);
    const A = l => pr.authorsOf(l);
    return {
      seed, reader: reader.id, door: log.door, picks: log.picks, parties: pr.parties, verdict: pr.verdict, who: pr.who, fin: [...pr.P.fin], duo: [...pr.P.duo],
      total: Object.fromEntries(Object.entries(pr.total).map(([u, x]) => [u, { pts: x.pts, diz: x.diz, faz: x.faz, vota: x.vota, linha: x.linha, n: x.n }])),
      dealt: { bills: log.bills.map(x => A(x.law)), cards: log.cards.map(x => A(x.law)), lines: log.lines.map(A), final: log.final.map(x => A(x.law)) },
      yes: { bills: log.bills.map(x => Object.fromEntries(UNITS.map(u => [u, pr.posOf(x.law, u)]))), cards: log.cards.map(x => Object.fromEntries(UNITS.map(u => [u, pr.posOf(x.law, u)]))) },
      mismatch,
      // Laws dealt from outside the reader's own topics or life cards (owner 18-12-2026: every act follows the chosen themes).
      off: [...log.bills.map(x => x.law), ...log.cards.map(x => x.law), ...log.lines, ...log.final.map(x => x.law)].filter(l => !pr.mine(l)).map(l => l.title),
      offBy: { bills: log.bills.filter(x => !pr.mine(x.law)).length, cards: log.cards.filter(x => !pr.mine(x.law)).length, lines: log.lines.filter(l => !pr.mine(l)).length, final: log.final.filter(x => !pr.mine(x.law)).length },
      // What the reader saw, for theme audits (tools/sim/percurso-themes.mjs): titles per act, the debate's topics and sentences.
      seen: { topics: [...pr.P.topics], bills: log.bills.map(x => x.law.title), cards: log.cards.map(x => x.law.title), lines: log.lines.map(l => l.title), final: log.final.map(x => x.law.title),
        acts1: pr.rounds.map(r => r.topic.label), duel: (pr.P.fds ?? []).map(r => ({ topic: r.topic.label, q: Object.values(r.quotes).filter(Boolean).map(q => q.q) })) }
    };
  } finally { Math.random = realRandom; Date.now = realNow; }
}

/**
 * The independent ledger: every point recomputed from the answers this file logged, with the published rule written out
 * again here (not the game's function): a law «queria»/«a favor» = sign +1, «não queria»/«contra» = −1; the author ±W_AUTHOR;
 * any other with one position: (±1 for F/C − HABIT·lean) × sign, abstention 0; a quote ★ +1 ✕ −1; the debate ★ +1 to the duo;
 * a red line −W_LINE against, −W_LINE_ABST abstained (a split candidacy pays its groups' share), at most LINE_CAP in all.
 * Returns the proofs that differ by more than 1e-6 (an empty list = the game scored exactly what the reader answered).
 */
function recheck(game, pr, log) {
  const { K, S } = game, units = pr.parties, duo = pr.P.duo.length ? pr.P.duo : units;
  const parts = v => typeof v === 'string' ? v.split('|') : [v];
  const one = v => { const s = new Set(parts(v)); const x = [...s][0]; return s.size === 1 && (x === 'F' || x === 'A' || x === 'C') ? x : null; };
  const lean = {}; for (const u of S.UNITS_ALL) { let t = 0, n = 0; for (const l of S.ALL) { const p = one(l.pos[u]); if (!p) continue; t += p === 'F' ? 1 : p === 'C' ? -1 : 0; n++; } lean[u] = n ? t / n : 0; }
  const got = Object.fromEntries(units.map(u => [u, { diz: 0, faz: 0, vota: 0, linha: 0 }]));
  const law = (l, sign, proof, us) => { const au = pr.authorsOf(l); for (const u of us) { if (au.includes(u)) { got[u][proof] += sign * K.W_AUTHOR; continue; } const p = one(l.pos[u]); if (p === null || p === 'A') continue; got[u][proof] += ((p === 'F' ? 1 : -1) - K.HABIT * lean[u]) * sign * K.W_VOTE; } };
  for (const b of log.bills) if (b.v !== 's') law(b.law, b.v === 'y' ? 1 : -1, 'faz', units);
  for (const c of log.cards) if (c.a === 'F' || c.a === 'C') law(c.law, c.a === 'F' ? 1 : -1, 'vota', units);
  for (const c of log.final) if (c.a === 'F' || c.a === 'C') law(c.law, c.a === 'F' ? 1 : -1, 'vota', duo);
  for (const q of log.quotes) { for (const u of q.star) got[u].diz += K.W_QUOTE; for (const u of q.veto) got[u].diz -= K.W_QUOTE; }
  for (const u of log.duel) if (u) got[u].diz += K.W_QUOTE;
  const byId = new Map(log.lines.map(l => [l.id, l]));
  for (const u of units) {
    let left = K.LINE_CAP;
    for (const [id, m] of log.marks) { const ps = parts(byId.get(id).pos[u]); const c = ps.reduce((t, p) => t + ((m === 'F' && p === 'C') || (m === 'C' && p === 'F') ? K.W_LINE : p === 'A' ? K.W_LINE_ABST : 0), 0) / ps.length; const x = Math.min(c, left); left -= x; got[u].linha -= x; }
  }
  const bad = [];
  for (const u of units) for (const k of ['diz', 'faz', 'vota', 'linha']) if (Math.abs((pr.total[u][k] ?? 0) - got[u][k]) > 1e-6) bad.push(`${u}.${k} game ${pr.total[u][k]} vs ${got[u][k]}`);
  return bad;
}

/* ---------- Batch: workers, then the report ---------- */

const seedOf = (reader, i) => { let h = 2166136261; for (const c of `${reader}#${i}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

async function worker() {
  const jobs = JSON.parse(process.env.SIM_JOBS);
  const games = {};
  for (const j of jobs) {
    games[j.v] ??= await makeGame(j.v);
    let res;
    try { res = await play(games[j.v], readerOf(j.reader), j.seed); res.v = j.v; }
    catch (e) { res = { v: j.v, reader: j.reader, seed: j.seed, error: String(e?.stack ?? e).slice(0, 600) }; }
    process.send(res);
  }
  for (const g of Object.values(games)) g.cleanup();
  process.exit(0);
}

export const READER_SETS = {
  /** Round 3: laws only (no quotes), laws only and agreeing too easily, a field of 5. */
  robust: (clones, moods) => [...UNITS.flatMap(X => ['cloneQ:%:0.15', 'cloneQY:%:0.25', 'cloneF:%:0.15'].map(t => ({ id: t.replace('%', X), n: clones }))), ...['moodQ:0.3', 'moodQ:0.5', 'moodQ:0.7', 'moodF:0.5', 'moodF:0.7'].map(id => ({ id, n: moods }))]
};
export async function runAll({ variants, clones, moods, set = '', noises = [0, 0.15, 0.3], ps = [0.3, 0.5, 0.7], workers = Math.max(1, os.cpus().length - 1) }) {
  const readers = set ? READER_SETS[set](clones, moods) : [...UNITS.flatMap(X => [...noises.map(e => ({ id: `clone:${X}:${e}`, n: clones })), { id: `cloneY:${X}:0.25`, n: clones }, { id: `cloneN:${X}:0.25`, n: clones }]), ...ps.map(p => ({ id: `mood:${p}`, n: moods }))];
  const jobs = variants.flatMap(v => readers.flatMap(rd => Array.from({ length: rd.n }, (_, i) => ({ v, reader: rd.id, seed: seedOf(rd.id, i) }))));
  const chunks = Array.from({ length: workers }, () => []);
  // Each worker gets a share of every variant (a worker builds a game once per variant it meets).
  jobs.forEach((j, k) => chunks[k % workers].push(j));
  const out = [];
  const t0 = Date.now();
  await Promise.all(chunks.filter(c => c.length).map(c => new Promise((ok, ko) => {
    const ch = fork(fileURLToPath(import.meta.url), ['--worker'], { env: { ...process.env, SIM_JOBS: JSON.stringify(c) }, stdio: ['ignore', 'inherit', 'inherit', 'ipc'] });
    ch.on('message', m => { out.push(m); if (out.length % 500 === 0) process.stderr.write(`  ${out.length}/${jobs.length} runs, ${Math.round((Date.now() - t0) / 1000)} s\n`); });
    ch.on('exit', code => code === 0 ? ok() : ko(new Error(`worker exit ${code}`)));
  })));
  return out;
}

/* ---------- Main ---------- */

if (process.argv.includes('--worker')) await worker();
else if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
  const variants = arg('--variants', 'base').split(',');
  if (process.argv.includes('--det')) {
    const g = await makeGame(variants[0]); let same = 0, n = 0;
    for (const id of ['clone:PS:0.15', 'clone:AD:0', 'mood:0.7']) for (let i = 0; i < 4; i++) {
      const a = await play(g, readerOf(id), seedOf(id, i)), b = await play(g, readerOf(id), seedOf(id, i));
      n++; if (JSON.stringify(a) === JSON.stringify(b)) same++; else console.log('NOT DETERMINISTIC', id, i);
    }
    console.log(`determinism: ${same}/${n} replays identical`); g.cleanup(); process.exit(same === n ? 0 : 1);
  }
  const res = await runAll({ variants, clones: Number(arg('--clones', 60)), moods: Number(arg('--moods', 300)), set: arg('--set', '') });
  const file = arg('--out', path.join(os.tmpdir(), 'percurso-sim.json'));
  fs.writeFileSync(file, JSON.stringify(res));
  console.log(`${res.length} runs → ${file}`);
}
