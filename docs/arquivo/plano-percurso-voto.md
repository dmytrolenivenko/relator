# Plan: "O teu percurso" — one 15-minute journey to a vote, with receipts

> **2026-11-12:** the journey became a **funnel of parties in 8 chapters**: 12 cards (6 parties stay) → 10 duels (4 stay) → red lines (3 finalists) → the reveal (who left, and why) → **O dossiê** (new: per finalist, in the reader's themes, what it proposed and what became of it, what it voted against, who it votes with, and the reader reacts «convence-me» / «não me convence»; with 3 finalists the least convincing leaves) → the final → the result with «Porque ganhou» and «Como chegaste aqui». Pure rules: `scoring.ts` (`keepTop`, `finalistsOf`), `dossier.ts`; tests `tools/test/vota-tu-dossier.test.mjs`. See `funcionalidades.md` 1.30.

> **2026-11-11:** the journey moved out of the Funil into its own module, `vota-tu-percurso.ts` (`/vota-tu/percurso`), as 7 chapters; `/vota-tu` is now three doors (Decidir / Perceber / Jogar) and the Vota tu dropdown menu was removed. See `funcionalidades.md` 1.30. The text below is the original plan and is not rewritten; where it describes the Funil journey mode, the door, the gate or the six-step bar, it is superseded.

Written 10-11-2026. Branch `percurso-voto`, from `master`, in `c:\repos\relator` itself (`git checkout -b percurso-voto master`; **never a worktree**).

This plan is written so that an implementer makes **no design decisions**: every file, function, signature, `data-act`, CSS class, pt-PT sentence and test case is given. Where the plan says "word for word", copy the text exactly, including «» quotes and the final full stop. Where it says "as is", move code without changing a character except the import path. If something in the code does not match what this plan says it finds, **stop and report the difference** instead of improvising.

## 0. How to work

1. One phase at a time, in order A → B → C → D → E → F → G. Do not start a phase before the previous one is committed.
2. Before editing, read every file the phase names, in full.
3. After each phase: `npm test` (repo root) and `npm --prefix web run build` must pass. Phase C also runs `SMOKE_ONLY=/vota-tu npm run smoke` (needs `CHROME=` set, see `tools/test/e2e/smoke.mjs` header).
4. Every phase edits the docs it lists, in the **same commit** as the code. A phase without its doc edits is not done.
5. Commit message = the one given at the end of the phase, plus the attribution line the session requires.
6. Do not touch: `vota-tu-cartas.ts`, `vota-tu-cegas.ts`, `vota-tu-hub.ts`, `web/public/explicador/*` (except Phase G), any file outside `web/src/app/features/vota-tu/`, `web/src/app/core/site/analytics.service.ts`, `worker/`, `tools/test/`, and the docs named, unless a phase names it.
7. Never store or send an answer, a party, a score, a theme or a district to `/api/*`. Never add a yellow box. Never add a third share button. Never rank parties in our own words.

## 1. What we are building and why

**The person:** 18–25, phone only, does not follow politics, has 15 minutes and one question: *who, and why am I sure*. Today `/vota-tu` opens a hub with three doors (Funil, Cartas, Às cegas): a choice before understanding. The answer already exists inside Funil, scattered.

**The product:** one journey, no choice up front, that ends in a **proof card** ("a tua prova"). The three games stay behind the result as "Jogar outro jogo".

**Rules that do not move** (`docs/produto.md` §2, `docs/design.md` §13.1): the game decides; official titles word for word; the E3 summary only as a labelled fold; answers never leave the browser; no aggregates (Lei 10/2000); no yellow boxes; end buttons in one column; less text, the path folded.

| # | Phase | Size |
|---|---|---|
| A | Scoring in one pure module + tests | ½ day |
| B | Game events | ½ day |
| C | The journey (door, six steps, "Onde discordaste", proof card) | 2 days |
| D | "O que é isto?" on every card (E3 summaries) | ½ day |
| E | "O teu deputado" | 1 day |
| F | Proof poster (9:16 PNG) + share | 1 day |
| G | Explainer → journey bridge | ½ day |

A + B + C are one PR; C2 one PR. Then **Part II** (R1–R8, below Phase C2's section): R1+R2+R3 one PR, R4 one, R6 one, R7 one; then D, E, R8, G one each. Phase F is superseded by R8.

---

## Phase A — scoring in one pure module, tested

### A.1 What exists

- `web/src/app/features/vota-tu/vota-tu-shared.ts`, inside `createShared(scr, d)`: `const pts = …` (line ~108), `function scoreOf(answers)`, `const rankOf = …`, `const FUNNEL = 5`, `function shortlist(answers)`, `const isTie = …`. They close over `PARTIES` (= `d.parties`).
- `web/src/app/features/vota-tu/vota-tu-funil.ts`, inside `createFunil(S)`: `const crossedOn = (k, law, p) => …`, `const crosses = (p) => …` (uses `marked()` and `F.marks`), `function finalWins(parties)` (uses `F.fans`, `F.fq`), `function finalState()`; and inside `result()`: `const goOn = (skip?) => …`.
- Types in `vota-tu-types.ts`: `Ans`, `FinalAns`, `Answered`, `FinalItem`, `Score`, `isPair`, `has`. `Position` in `core/models/vote.models.ts`. `Law` in `vota-tu-data.ts`.
- Tests: `node --test "tools/test/*.test.mjs"` (root `package.json`). No test runner in `web/`. `web/tsconfig.json` has no `allowJs`.

### A.2 Create `web/src/app/features/vota-tu/scoring.ts`

Header comment, word for word:

```ts
/*
 * The published rules of Vota tu as pure functions: no DOM, no closures, no randomness. Every number a result screen
 * shows comes from here, and tools/test/vota-tu-scoring.test.mjs pins each rule. The rule texts shown to the player
 * (RULE_SCORE, RULE_LINES, RULE_FINAL) stay next to the screens; change a rule here and change its text there.
 */
```

Exports (exact signatures; bodies are the existing ones with `PARTIES` replaced by the `parties` argument and `F.*` replaced by arguments):

```ts
import { Position } from '../../core/models/vote.models';
import { Law } from './vota-tu-data';
import { Ans, Answered, FinalAns, FinalItem, Score, has, isPair } from './vota-tu-types';

export const FUNNEL = 5;
export type Mark = 'F' | 'C';
export interface Line { law: Law; mark: Mark }

export function pts(a: Ans, p: Position | null | undefined): 0 | 1 | 2 | null
export function scoreOf(parties: string[], answers: Answered[]): Record<string, Score>
export function rankOf(parties: string[], answers: Answered[]): ({ p: string; i: number } & Score)[]
export function shortlist(parties: string[], answers: Answered[], funnel = FUNNEL): { top: string[]; tied: string[]; pct: number | null }
export function isTie(s: { top: string[]; tied: string[] }, funnel = FUNNEL): boolean
export function crossedOn(mark: Mark | undefined, law: Law, party: string): boolean
export function crosses(lines: Line[], party: string): number
/** The parties that crossed the fewest lines (all of them when no line is marked). `skipLawId` leaves one line out. */
export function survivors(top: string[], lines: Line[], skipLawId?: string): string[]
export function finalWins(finalists: string[], items: FinalItem[], answers: FinalAns[]): Record<string, number>
export function finalState(finalists: string[], items: FinalItem[], answers: FinalAns[]): { w: Record<string, number>; sorted: [string, number][]; leaders: string[]; winner: string | null }
/** Cards where `party` scored 0 against the answer (voted the opposite way), newest first (by law.date desc, then id desc). */
export function disagreements(party: string, answers: Answered[]): Answered[]
/** For the proof card: n = answers that count (not skip, party has a position), m = those where the party scored 2. */
export function provaCounts(party: string, answers: Answered[]): { n: number; m: number }
```

`survivors` body: `const c = top.map(p => [p, lines.filter(l => l.law.id !== skipLawId && crossedOn(l.mark, l.law, p)).length] as const); const m = Math.min(...c.map(x => x[1])); return c.filter(x => x[1] === m).map(x => x[0]);` (this is today's `goOn`, verbatim, with arguments).

`disagreements` body: `answers.filter(x => x.a !== 'skip' && pts(x.a, x.law.pos[party]) === 0).sort((a, b) => b.law.date.localeCompare(a.law.date) || b.law.id.localeCompare(a.law.id))`.

`provaCounts` body: `let n = 0, m = 0; for (const x of answers) { const v = pts(x.a, x.law.pos[party]); if (v === null) continue; n++; if (v === 2) m++; } return { n, m };`

### A.3 Replace the local copies

- `vota-tu-shared.ts`: delete the local `pts`, `scoreOf`, `rankOf`, `FUNNEL`, `shortlist`, `isTie`; import them from `./scoring`; keep the same names in the returned object by wrapping: `const scoreOf = (a: Answered[]) => scoring.scoreOf(PARTIES, a)` etc. (so no other file changes). `import * as scoring from './scoring'`.
- `vota-tu-funil.ts`: delete `crossedOn`, `crosses`, `finalWins`, `finalState`, `goOn`; define locals that call the module with `F`:
  - `const markedLines = (): Line[] => marked().map(l => ({ law: l, mark: F.marks[l.id] as Mark }))` (**not** `lines`: the Funil object already has a `lines()` screen method)
  - `const crosses = (p: string) => scoring.crosses(markedLines(), p)`
  - `const finalState = () => scoring.finalState(F.fin, F.fq, F.fans)`
  - in `result()`: `const goOn = (skip?: string) => scoring.survivors(F.top, markedLines(), skip)`
  - `crossedOn` call sites → `scoring.crossedOn(F.marks[l.id], l, p)`.
- Build must pass; the screens must render identically (play one Funil to the result before committing).

### A.4 The test helper `tools/test/lib/ts.mjs`

```js
/* Imports one pure TypeScript module from web/ into a node test: transpiled with the typescript package installed under web/, no bundler. */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
const WEB = path.resolve(import.meta.dirname, '../../../web');
export async function importTs(relFromWeb) {
  let ts;
  try { ts = createRequire(path.join(WEB, 'package.json'))('typescript'); }
  catch { throw new Error('tools/test/lib/ts.mjs: typescript not found under web/node_modules. Run: npm --prefix web ci'); }
  const file = path.join(WEB, relFromWeb);
  const src = fs.readFileSync(file, 'utf8');
  const out = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 } }).outputText;
  // Type-only imports vanish in transpile; a remaining relative import means the module is not pure. Fail loudly.
  if (/^\s*import\s.*from\s+['"]\./m.test(out)) throw new Error(`${relFromWeb} imports a sibling module at runtime; a tested module must be pure`);
  return import('data:text/javascript;base64,' + Buffer.from(out).toString('base64'));
}
```

`scoring.ts` must therefore import only types (`import type { … }` / `import { type … }`) so the transpiled output has no runtime imports. `isPair` and `has` are runtime: **copy their two one-line bodies into `scoring.ts`** as local consts (do not import them).

### A.5 `tools/test/vota-tu-scoring.test.mjs`

Fixture: `const P = ['A', 'B', 'C', 'D', 'E', 'F', 'G']` and a `law(id, pos, date = '2026-01-01')` helper returning `{ id, date, pos, title: id, num: '', res: 'Aprovado', auth: '', solo: null, theme: 't', note: null, phase: null, link: '', iniId: '' }`. One `test()` per bullet, named exactly as the bullet:

1. `pts: same = 2, abstain on one side = 1, opposite = 0` — F/F→2, A/A→2, F/A→1, A/C→1, F/C→0, C/F→0.
2. `pts: skip and no position count nothing` — ('skip','F')→null, ('F',null)→null, ('F','X')→null, ('F','M')→null, ('F',undefined)→null.
3. `scoreOf: pct = round(100·s/m), null without a maximum` — 2 cards, A votes F,F, answers F,C → A: s 2, m 4, pct 50; B with no positions → pct null.
4. `scoreOf: double doubles points and maximum` — one card F/F with `double: true` → s 4, m 4; one card F/C double → s 0, m 4.
5. `rankOf: pct desc, nulls last, ties keep file order` — build pcts 50, 100, null, 50 for A..D → order B, A, D, C.
6. `shortlist: top five plus everyone tied with the fifth` — 7 parties with pcts 100, 90, 80, 70, 60, 60, 10 → top [A,B,C,D], tied [E,F], pct 60; `isTie` true.
7. `shortlist: five or fewer scored parties means everybody, no tie` — 4 scored → top = those 4, tied [], pct null, `isTie` false.
8. `crossedOn: only the opposite vote crosses` — ('F', pos C)→true, ('C', pos F)→true, ('F', pos A)→false, ('F', pos X)→false, (undefined, pos C)→false.
9. `survivors: no lines means everybody` — `survivors(P, [])` deep-equals P.
10. `survivors: the fewest crossers go on` — one line 'F' where A voted C, others F → every party but A.
11. `survivors: everybody crossed one means everybody` — all voted C on an 'F' line → P.
12. `survivors: skipping a decisive line changes the set` — two lines where only A crosses line 1, only B crosses line 2 → survivors = P minus A and B; with `skipLawId` = line 1's id → P minus B.
13. `finalWins: 2/1/0 per card, skip and pairs score nothing` — finalists [A,B], items [law1, law2, {pair:[law1,law2]}], answers ['F','skip','F'] → A gets pts of law1 only.
14. `finalState: a tie has no winner` — equal points → `winner === null`, `leaders` both.
15. `disagreements: only pts 0, newest first` — three cards, party A opposite on two (dates 2026-02-01 and 2026-03-01) → ids in order [march, feb].
16. `provaCounts: n counts positions, m counts full agreement` — cards: F/F, F/A, F/C, F/null, skip/F → { n: 3, m: 1 }.

### A.6 Docs

- `docs/funcionalidades.md`, "Game decisions → Scoring": replace `` `web/src/app/core/scoring.ts` `` with `` `web/src/app/features/vota-tu/scoring.ts` (pure, tested in `tools/test/vota-tu-scoring.test.mjs`) ``.
- `docs/arquitetura.md`, the tests paragraph: add one sentence: "A pure TypeScript module from `web/` is tested with `tools/test/lib/ts.mjs` (transpiled by the `typescript` package under `web/node_modules`); such a module may import only types."

Commit: `test(vota-tu): scoring rules in one pure module, with tests`

---

## Phase B — game events

### B.1 What exists

- `web/src/app/core/site/analytics.service.ts`: `AnalyticsEvent = 'view' | 'search' | 'download' | 'feedback' | 'claim'`; `event(name, detail?: { path?; q? })` posts `{ e, p, q? }` to `/api/event`.
- `worker/lib.mjs`: `export const EVENTS = ['view', 'search', 'download', 'feedback', 'claim']` (line 17); `handle()` writes `blobs: ['event', body.e, cleanPath(body.p), q, day()]`.
- `tools/test/worker.test.mjs` tests `handle()` with a fake `env.EVENTS.writeDataPoint`.
- Nothing in `features/vota-tu/` imports `AnalyticsService`.

### B.2 `analytics.service.ts`

- `AnalyticsEvent` gains `| 'game'`.
- `event()` signature becomes `event(name: AnalyticsEvent, detail?: { path?: string; q?: string | null; g?: string }): void`.
- Body type gains `g?: string`; after the `search` line add: `if (name === 'game') body.g = detail?.g ?? '';`.
- Class doc gains one sentence: "A `game` event carries `g`: what happened in Vota tu (`start:`, `step:`, `finish:`, `share:`, `again:` + a name), never an answer, a party, a theme or a score."

### B.3 `worker/lib.mjs`

- `EVENTS` adds `'game'`.
- Add `const GAME = /^(start|step|finish|share|again):[a-z0-9-]{1,24}$/;` next to `EVENTS`.
- In `handle()`, the `/api/event` branch: after the `q` line add `const g = body.e === 'game' ? String(body.g ?? '') : ''; if (body.e === 'game' && !GAME.test(g)) return noContent();` and write `blobs: ['event', body.e, cleanPath(body.p), body.e === 'game' ? g : q, day()]`.

### B.4 `tools/test/worker.test.mjs`, three new tests

- `game: a well-formed g is stored in the fourth blob` — body `{ e: 'game', p: '/vota-tu', g: 'start:percurso' }` → one data point, `blobs[3] === 'start:percurso'`.
- `game: a malformed g is dropped` — `g: 'start'`, `g: 'start:PS'` (upper case), `g: 'score:80'`, `g: 'x'.repeat(40)` → no data point each.
- `game: nothing but e, p, g reaches storage` — body with extra `answer: 'F'` → blobs contain no `'F'`.

### B.5 Wiring in the widget

- `vota-tu-shared.ts`: `createShared(scr, d, track: (g: string) => void = () => {})`; add `track` to the returned object.
- One name per thing counted: `percurso` (the journey, Phase C), `funil` (the plain Funil), `cartas`, `cegas`. In Funil add `const gameName = () => F.journey ? 'percurso' : 'funil';` (until Phase C, `F.journey` does not exist: return `'funil'`).
- `vota-tu-engine.ts`: `mountVotaTu(scr, d, track?: (g: string) => void)` → `createShared(scr, d, track)`. In `go(g)`: `if ((g === 'cartas' || g === 'cegas') && G !== g) S.track('start:' + g);` (Funil's starts are sent by Funil itself, below). In `onClick`: `if (a === 'share') { S.track('share:' + (G === 'funil' ? funil.gameName() : G)); void share(); return; }`; before `GAMES[G].act(a, arg)` add `if (a === 'restart') S.track('again:' + (G === 'funil' ? funil.gameName() : G));`. Expose `gameName()` on Funil's returned object.
- `vota-tu.component.ts`: `private readonly analytics = inject(AnalyticsService);` and pass `g => this.analytics.event('game', { g })` as the third argument of `mountVotaTu`.
- `vota-tu-funil.ts`: `S.track('start:funil')` in `restartPlain()` and `preset()` (Phase C adds `S.track('start:percurso')` in `startJourney()`); `begin()` (hand-over from Cartas/Cegas) sends nothing (that game's start was counted). In `act()`, at the end before `render(...)`: `if (F.step !== stepBefore) { S.track('step:' + F.step); if (F.step === 'result') S.track('finish:' + gameName()); }` where `const stepBefore = F.step` is taken at the top. Cartas and Cegas get only their `start:` (above); their steps are **not** wired in this plan (rule 6).

### B.6 Docs

- `docs/dinheiro/build-spec.md` §12: add the row `game | /vota-tu | g = start:/step:/finish:/share:/again: + name | never an answer, a party, a theme or a score`.
- `docs/ToDo/checklist-lancamento.md` §5: tick "Tracking: games started, games finished, where people drop off, shares" and append "(drop-off = start minus finish, last `step:` seen)".
- `docs/funcionalidades.md` Vota tu "Game decisions": add bullet "**Counting:** `game` events (started, step reached, finished, shared, again) with no answer, party, theme or score; `docs/dinheiro/build-spec.md` §12."

Commit: `feat(vota-tu): count games started, finished and shared, never answers`

---

## Phase C — the journey

### C.1 Design decision (made here, not by the implementer)

The journey is **a mode of Funil**, not a new game: `F.journey: boolean`, two new steps `door` and `disagree`, a six-step bar, and a proof block at the top of `result()`. Reasons: every screen but three already exists in Funil; a separate machine driving Funil from outside would need its private state exposed. The hub is kept as a screen reachable by `?jogo=hub` and from the result.

### C.2 `vota-tu-funil.ts` — state

- `type FStep = 'door' | 'themes' | 'swipe' | 'd1' | 'lines' | 'd2' | 'final' | 'disagree' | 'result';`
- `FState` gains `journey: boolean; extra: number;` (`extra` = how many "Mais 10 cartas" rounds were played, 0..2).
- `freshF()` sets `step: 'themes', journey: false, extra: 0` (unchanged default: Cartas/Cegas hand-overs and `?tema=` links keep the plain Funil).
- New methods on the returned object: `startJourney(): void { F = freshF(); F.journey = true; F.step = 'door'; S.track('start:percurso'); }` and `restartPlain(): void { F = freshF(); S.track('start:funil'); }`.
- `stageOf()`: add `door: 0, disagree: 3` to the map.
- `endFinal(ranOut)`: `F.step = F.journey ? 'disagree' : 'result'` (everything else as is). The `saveCad` calls stay.

### C.3 The step bar

`stepName()` returns, when `F.journey`:

| step | text |
|---|---|
| door | `''` |
| themes | `1 de 6 · O que te preocupa` |
| swipe | `2 de 6 · Cartas` |
| d1 | `3 de 6 · O teu funil` |
| lines, d2 | `4 de 6 · Linhas vermelhas` |
| final | `5 de 6 · Final` |
| disagree, result | `6 de 6 · A tua prova` |

When not `F.journey`: unchanged.

`bar()` in `vota-tu-shared.ts` gains a third parameter `left: string = 'Jogos'` used as the first button's text; Funil calls `bar(F.journey ? 'O teu percurso' : 'Funil', this.stepName(), F.journey ? 'Vota tu' : 'Jogos')`. The `data-act="home"` stays (it goes to the hub).

`view()`: `const screens` gains `door: () => this.door(), disagree: () => this.disagree()`. On the `door` step the funnel strip is not drawn: `(F.step === 'door' ? '' : this.funnel())`.

### C.4 Screen: `door()`

```ts
door(): string {
  const fromExplainer = /\/explicador\//.test(document.referrer);
  return `<div class="scr door">
    <p class="door-k">Vota tu · Relator.pt</p>
    <h1>${fromExplainer ? 'Já viste como funciona. Agora decide.' : 'Não sabes em quem votar?'}</h1>
    <p class="lede">Em 15 minutos sabes. Zero opiniões: só o que cada partido votou no Parlamento.</p>
    <ol class="door-steps"><li>Escolhes o que te preocupa.</li><li>Respondes a leis reais, sem veres quem as propôs.</li><li>Marcas o que é inegociável.</li><li>Sais com a tua prova: as leis, os votos, as ligações.</li></ol>
    <button class="btn primary wide" data-act="go-start">Começar</button>
    ${fromExplainer ? '' : '<a class="door-primer" href="/explicador/">Antes: como funciona o Parlamento? <small>3 histórias curtas · 3 min</small></a>'}
    <p class="not">Não é uma recomendação de voto. No fim, ficas com os votos e as regras, não com a nossa opinião.</p>
  </div>`;
}
```

`act()` gains `case 'go-start': F.step = 'themes'; break;`.

### C.5 Screen: `disagree()`

```ts
disagree(): string {
  const fs = finalState(), who = fs.winner ? [fs.winner] : fs.leaders;
  const answered = [...F.ans, ...F.fq.map((it, i) => ({ law: it, a: F.fans[i] })).filter(x => !isPair(x.law) && x.a !== undefined && x.a !== 'none' && typeof x.a === 'string') as Answered[]];
  const blocks = who.map(p => {
    const rows = scoring.disagreements(p, answered).slice(0, 3);
    const body = rows.length
      ? rows.map(x => `<div class="rl"><span class="rl-t">«${esc(x.law.title.trim())}» · disseste <b>${ANS_LABEL[x.a]}</b></span>${posLine(x.law, [p])}${srcOf(x.law)}</div>`).join('')
      : `<p class="rep-t">Em todas as cartas a que respondeste, ${esc(p)} votou como tu ou absteve-se.</p>`;
    return `<section class="dis"><h2>Onde ${esc(p)} votou contra ti</h2>${body}</section>`;
  }).join('');
  return `<div class="dec"><p class="dec-k">Antes de teres a certeza</p>${blocks}
    <p class="dec-next">Isto também faz parte da tua prova. Agora vê o resultado.</p>
    <button class="btn primary wide" data-act="go-result">Ver a minha prova</button></div>`;
}
```

`act()` gains `case 'go-result': F.step = 'result'; break;`. Note `answered` must be computed once in a helper `allAnswered(): Answered[]` (used again in C.6); put it next to `realAnswers()`.

### C.6 The proof block (top of `result()`, only when `F.journey`)

Add to `result()` right after `const fs = …`: `const prova = F.journey ? this.prova(fs) : '';` and place `${prova}` as the **first** child of the returned `<div class="dec res">`, before `${hero}`.

```ts
prova(fs: ReturnType<typeof finalState>): string {
  const who = fs.winner ? [fs.winner] : fs.leaders, ans = allAnswered();
  const line = (p: string) => { const { n, m } = scoring.provaCounts(p, ans); return `Em <b>${n} leis reais</b> desta legislatura, ${esc(p)} votou como eu em <b>${m}</b>.`; };
  const marks = marked().map(l => `<li><span class="mk ${F.marks[l.id] === 'F' ? 'must' : 'never'}">${F.marks[l.id] === 'F' ? 'Tem de passar' : 'Não pode passar'}</span> <span class="lt clamp">${esc(l.title)}</span></li>`).join('');
  const goOn = (skip?: string) => scoring.survivors(F.top, markedLines(), skip);
  const decisive = marked().filter(l => { const w = goOn(l.id); return w.length !== F.fin.length || w.some(p => !F.fin.includes(p)); });
  // The one card that separated the winner from the runner-up most (same rule as separating(): biggest gap in points, newest first).
  const runnerUp = who.length === 1 && F.fin.length > 1 ? fs.sorted.map(([p]) => p).find(p => p !== who[0]) ?? null : null;
  const gap = (x: Answered, a: string, b: string) => Math.abs((pts(x.a, x.law.pos[a]) ?? 0) - (pts(x.a, x.law.pos[b]) ?? 0));
  const separator = runnerUp ? ans.filter(x => x.a !== 'skip' && has(x.law.pos[who[0]]) && has(x.law.pos[runnerUp]) && gap(x, who[0], runnerUp) > 0).sort((p, q) => gap(q, who[0], runnerUp) - gap(p, who[0], runnerUp) || byDate(p.law, q.law))[0] ?? null : null;
  const decided = [
    ...decisive.map(l => `<li><span class="lt clamp">${esc(l.title)}</span> <small>linha vermelha decisiva</small> ${srcOf(l)}</li>`),
    separator ? `<li><span class="lt clamp">${esc(separator.law.title)}</span> <small>separou ${esc(who[0])} de ${esc(runnerUp as string)}</small> ${srcOf(separator.law)}</li>` : ''
  ].filter(Boolean).join('');
  const dis = who.map(p => scoring.disagreements(p, ans).slice(0, 2).map(x => `<li><span class="lt clamp">${esc(x.law.title)}</span> <small>${esc(p)} votou ${POS_SHORT[posKey(x.law.pos[p])]}, eu disse ${ANS_LABEL[x.a]}</small></li>`).join('')).join('');
  const n = Math.max(...who.map(p => scoring.provaCounts(p, ans).n));
  return `<div class="prova"><p class="prova-k">A tua prova · Vota tu, Relator.pt · ${dt(TODAY)}</p>
    <div class="big-who">${who.map(p => `<span><i style="background:${colorOf(p)}"></i>${esc(p)}</span>`).join('')}</div>
    <p class="fullname">${who.map(p => esc(nameOf(p))).join(' · ')}</p>
    ${who.map(p => `<p class="prova-line">${line(p)}</p>`).join('')}
    ${marks ? `<h3>Linhas vermelhas</h3><ul class="prova-l">${marks}</ul>` : ''}
    ${decided ? `<h3>Decidiram</h3><ul class="prova-l">${decided}</ul>` : ''}
    ${dis ? `<h3>Onde discordámos</h3><ul class="prova-l">${dis}</ul>` : ''}
    <p class="not">Não é uma recomendação de voto. São os votos registados no Parlamento, com as regras publicadas no jogo.</p>
    <p class="prova-s">Solidez: ${n} leis. Com 20 tens mais certeza.${F.extra < 2 ? ' <button class="link" data-act="more-cards">Mais 10 cartas</button>' : ''}</p>
  </div>`;
}
```

`import * as scoring from './scoring'` and `import { has, isPair } from './vota-tu-types'` at the top of the file (`pts`, `POS_SHORT`, `posKey` come from `S`; add `POS_SHORT, posKey` to the destructuring at the top of `createFunil`).

### C.7 "Mais 10 cartas"

`act()` gains:

```ts
case 'more-cards': {
  if (!F.journey || F.extra >= 2) break;
  const used = usedF(), fresh = dealCards(F.themes, 10).filter(l => !used.has(l.id));
  const more = fresh.length >= 10 ? fresh : [...fresh, ...balanced(ALL.filter(l => !used.has(l.id) && !fresh.includes(l)), 10 - fresh.length, inMine)];
  if (!more.length) break;
  F.extra++; F.q = [...F.q, ...more]; F.i = F.q.length - more.length; F.rev = false; F.justRev = false; F.tb = null; F.step = 'swipe';
  break;
}
```

`afterSwipe()` recomputes `F.top` from `F.ans` (now with the extra cards) and sets `F.step = 'd1'`. **The red lines already marked are kept** (do not call `startLines()`, which resets `F.marks`): in `d1()`'s button, when `F.journey && F.extra > 0 && marked().length >= MIN_LINES`, the `data-act` is `go-d2` (text `Ver quem cruzou as minhas linhas`) instead of `go-lines`; the existing `go-d2` case recomputes `F.fin`/`F.out` against the new `F.top` with the marks as they are. If fewer than `MIN_LINES` are marked (cannot happen after a full round, but guard it) the button stays `go-lines`. From `d2` the player plays a fresh final (`go-final` already resets `F.fq`/`F.fans`) and reaches `disagree` → `result` with the larger `n`.

### C.8 The front door and the hub

- `vota-tu-engine.ts`: replace the last `go('hub')` with `funil.startJourney(); go('funil');`. `home()` becomes `{ funil.startJourney(); go('funil'); }` (the header button restarts the journey at the door). `open(g)` accepts `'hub'` too: `if (g === 'hub' || g === 'funil' || …) go(g)` — for `'funil'` call `funil.restartPlain()` (defined in C.2) first, so `?jogo=funil` is the plain Funil as today.
- `theme(...)`: unchanged (`preset` already builds a plain Funil).
- `vota-tu-hub.ts`: no change. The result's "Jogar outro jogo" (`data-act="home"`) must go to the **hub**, not the door: in `onClick`, `if (a === 'home') return G === 'funil' && funil.isJourney() && funil.step() !== 'door' ? go('hub') : (funil.startJourney(), go('funil'));`. Add `isJourney(): boolean { return F.journey; }` and `step(): FStep { return F.step; }` to Funil's returned object. (Plain reading: the "Vota tu" bar link and "Jogar outro jogo" open the hub when you are inside the journey; the header button restarts the journey.)

### C.9 CSS (`vota-tu.component.css`, append under a `/* Journey */` comment)

```css
.vt .door { display: grid; gap: 14px; max-width: 560px; }
.vt .door-k { font-size: 13px; letter-spacing: .06em; text-transform: uppercase; color: var(--muted); }
.vt .door h1 { font-size: 30px; line-height: 1.1; }
.vt .door-steps { display: grid; gap: 6px; padding-left: 22px; font-size: 15px; }
.vt .door-primer { display: grid; gap: 2px; padding: 12px 14px; border: 1px solid var(--line); border-radius: 14px; text-decoration: none; color: var(--ink); }
.vt .door-primer small { color: var(--muted); }
.vt .dis { display: grid; gap: 8px; margin-bottom: 14px; }
.vt .dis h2 { font-size: 20px; }
.vt .prova { display: grid; gap: 10px; padding: 18px 16px 22px; background: #FFF7DD; border-radius: 14px 14px 0 0;
  clip-path: polygon(0 0, 100% 0, 100% calc(100% - 8px), 97.5% 100%, 95% calc(100% - 8px), 92.5% 100%, 90% calc(100% - 8px), 87.5% 100%, 85% calc(100% - 8px), 82.5% 100%, 80% calc(100% - 8px), 77.5% 100%, 75% calc(100% - 8px), 72.5% 100%, 70% calc(100% - 8px), 67.5% 100%, 65% calc(100% - 8px), 62.5% 100%, 60% calc(100% - 8px), 57.5% 100%, 55% calc(100% - 8px), 52.5% 100%, 50% calc(100% - 8px), 47.5% 100%, 45% calc(100% - 8px), 42.5% 100%, 40% calc(100% - 8px), 37.5% 100%, 35% calc(100% - 8px), 32.5% 100%, 30% calc(100% - 8px), 27.5% 100%, 25% calc(100% - 8px), 22.5% 100%, 20% calc(100% - 8px), 17.5% 100%, 15% calc(100% - 8px), 12.5% 100%, 10% calc(100% - 8px), 7.5% 100%, 5% calc(100% - 8px), 2.5% 100%, 0 calc(100% - 8px)); }
.vt .prova-k { font-size: 12px; letter-spacing: .06em; text-transform: uppercase; color: var(--muted); }
.vt .prova h3 { font-size: 13px; letter-spacing: .04em; text-transform: uppercase; color: var(--muted); margin-top: 6px; }
.vt .prova-line { font-size: 17px; }
.vt .prova-l { display: grid; gap: 8px; padding-left: 0; list-style: none; }
.vt .prova-l li { display: grid; gap: 2px; padding-left: 10px; border-left: 3px solid var(--line); font-size: 14px; }
.vt .prova-l small { color: var(--muted); }
.vt .prova-s { font-size: 13px; color: var(--muted); }
```

(Checked 10-11-2026: the file has no zig-zag rule yet, only the `vt-print` keyframe; the `clip-path` above is the first and only one. Do not look for another.)

### C.10 Tests and checks

- `tools/test/vota-tu-scoring.test.mjs` already covers `disagreements` and `provaCounts` (Phase A, cases 15–16).
- Build; then `SMOKE_ONLY=/vota-tu npm run smoke`: one `h1` (the door's), no console errors, no sideways scroll at 390×844 and 1280×900.
- Manual: `/vota-tu` → door → Começar → themes → 8 cards → d1 → lines (3 marks) → d2 → final → disagree → result with `.prova` first. Then "Mais 10 cartas" once → 10 more cards → d1 → … → result with larger `n`. Then `?jogo=hub` shows the hub; `?jogo=funil` shows the plain Funil at themes with the "Jogos" link; `?tema=social` shows the plain Funil with Social chosen.
- Playtesters: spawn `mika`, `jimmy`, `jessica` (model sonnet, effort medium) on the built journey; apply the fixes two of three agree on; then report.

### C.11 Docs

- `docs/funcionalidades.md`, Vota tu table, new row: `| 1.30 | **O teu percurso (Nov 2026)**: `/vota-tu` opens one journey, no hub: door → temas → cartas → funil → linhas vermelhas → final → "Onde discordaste" (the cards where the party you ended with voted the opposite of you, up to 3) → "A tua prova" (who; "Em n leis reais … votou como eu em m"; the red lines; the decisive lines and the card that separated the finalists, each with its source; "Onde discordámos"; the fixed sentence; "Solidez: n leis", "Mais 10 cartas" up to twice). The hub is at `?jogo=hub` and behind "Jogar outro jogo". Scoring unchanged | ✅ |`.
- Same file, hub row 1.28: append "(since Nov 2026 behind the journey, see 1.30)".
- `docs/design.md` §13.1: new paragraph "**The journey (Nov 2026).** The front door is the journey, a mode of the Funil with a six-step bar (`N de 6`), a door screen (`.door`), a "Onde discordaste" screen (`.dis`) and the proof block (`.prova`, cream `#FFF7DD`, zig-zag bottom, party colour only on the chip) at the top of the result. The hub keeps the `.feat` shape and is reached from the result or `?jogo=hub`."
- `docs/produto.md` §4 tree: the `[Vota tu]` line becomes "the button: the journey, then the three games behind the result".
- `docs/fluxos/`: add `vota-tu-percurso.html` following the structure of the existing flow pages there (copy the nearest one), with the nine steps as boxes and the two `data-act`s that leave the line (`more-cards`, `home`).
- `docs/ToDo/checklist-lancamento.md` §1: tick "At least one Vota tu game works end to end on a phone" only after the playtesters pass.

Commit: `feat(vota-tu): one journey from the door to a proof card; the hub moves behind the result`

---

---

# Part II — "És o deputado 231": the record, not the quiz

Added 10-11-2026 after the user chose this direction. **Part I (A → C2) stays as written**: the journey is the best first 15 minutes and becomes the first votes in the record. Part II makes the record the product. Order after C2: **R1 → R2 → R3 → R4 → R6 → R7 → D → E → R8 → G**. Phase F is superseded by R8.

## The idea in one paragraph

Every voting-advice tool is a quiz: a result, then nothing. Here the person is the 231st deputy. Every game, the journey, and the week's real votes write into **one voting record kept only in this browser**. The record gives the person a **seat** on the home page's hemicycle, on the floor in front of the bench that voted most like them; a **comparison** "o teu Parlamento vs. o real"; a **record page** with every vote they cast, the official outcome and the link; and a **two-player mode on one phone**. Nothing leaves the device. Relator never matches; it counts, with published rules, and the person reads the count.

## R1 — The record (`core/reader/registo.service.ts`)

### R1.1 Storage

- Key `relator.votaTu.registo`, JSON, schema:

```ts
export interface Registo { v: 1; votes: Record<string, RegistoVote> }
export interface RegistoVote { a: 'F' | 'A' | 'C'; at: string /* YYYY-MM-DD */; via: 'percurso' | 'funil' | 'cartas' | 'dia' | 'duo' }
```

- One entry per **vote id** (`Law.id`, the official vote id); a later answer to the same law replaces the earlier one. `skip` is never stored. Às cegas does not write (its picks are not F/A/C answers).
- Copy the shape of `core/reader/follow.service.ts` (signals, `try/catch` around every storage call, written only on a user action, removed when empty).

### R1.2 API

```ts
@Injectable({ providedIn: 'root' })
export class RegistoService {
  readonly votes: Signal<Record<string, RegistoVote>>;   // the record as read at start, updated on every write
  readonly count: Signal<number>;
  record(id: string, a: 'F' | 'A' | 'C', via: RegistoVote['via']): void;
  recordMany(items: { id: string; a: 'F' | 'A' | 'C' }[], via: RegistoVote['via']): void;
  clear(): void;
  /** The record joined to the pool: every stored vote whose law is in `laws`, as Answered[] for scoring.ts. */
  answered(laws: Law[]): Answered[];
}
```

`answered()` ignores ids no longer in the pool (a vote that left the legislature's file) and never throws.

### R1.3 Who writes

- `mountVotaTu(scr, d, track, registo?: { record(items, via): void })`: the widget never touches `localStorage` for this; it calls back.
- Funil: in `afterSwipe()` (end of the card round) and in `endFinal()` (the final's cards): `S.registo.record(F.ans.filter(x => x.a !== 'skip').map(x => ({ id: x.law.id, a: x.a })), gameName())` and the same for the final's single laws (`!isPair`). Cartas: at the hand's result (`vota-tu-cartas.ts`, where `saveCad('cartas', …)` is called): `record(K.ans…, 'cartas')` — this is the one allowed edit to that file.
- The home vote card (`home-vote.component.ts`, R4) writes `via: 'dia'`.

### R1.4 Delete and privacy

- `privacy.component.ts`: extend the Phase E paragraph: `… a última jogada de cada jogo (a «caderneta»), o seu registo de votos no Vota tu (as leis a que respondeu e a sua resposta) e, se o indicar, o seu círculo eleitoral. Nunca são enviados para nós; pode apagá-los em «O meu registo» ou ao limpar os dados do site.`
- The record page (R6) has `Apagar o meu registo` (confirm with a second tap: the button becomes `Confirmar: apagar tudo` for 4 s).

### R1.5 Tests

`tools/test/registo.test.mjs` via `ts.mjs`: the pure part of the service must live in `core/reader/registo-rules.ts` (`merge(record, items, via, today)`, `toAnswered(record, laws)`) so it is testable: later answer replaces; skip never stored; unknown ids dropped by `toAnswered`; `v` mismatch → empty record (never a crash).

Commit: `feat(registo): one voting record in this browser, written by the games`

## R2 — The seat rule (`scoring.ts`, pure)

```ts
export interface Seat { code: string | null; pct: number | null; n: number; measurable: boolean; reason: 'poucos' | 'empate' | 'curto' | null }
/** Where the person sits: the party with the highest agreement over their whole record; not measurable with fewer than MIN_VOTES counted, on a tie, or with a lead under MIN_LEAD points of pct. */
export const MIN_VOTES = 10, MIN_LEAD = 5;
export function seatOf(parties: string[], answers: Answered[]): Seat
```

Rule text (published on the record page and in the hemicycle caption, word for word): "O teu lugar é ao lado do partido com maior percentagem de votos iguais aos teus em todo o teu registo, pela mesma regra dos jogos. Só conta a partir de 10 leis; com empate no primeiro lugar, ou com menos de 5 pontos de avanço, o lugar fica por decidir."

Tests (`vota-tu-scoring.test.mjs`): fewer than 10 counted → `measurable false, reason 'poucos'`; tie → `'empate'`; lead 4 → `'curto'`; lead 5 → measurable with the code.

Commit: `feat(scoring): the seat rule`

## R3 — Your seat on the home hemicycle

### R3.1 `hemicycle.component.ts`

- New input `you = input<{ code: string | null; label: string } | null>(null)`.
- New computed `youSeat`: when `you()?.code`, the mean angle of that party's seats (`seats()` filtered by `code`, angle = `atan2(y - CY, x - CX)`), placed at radius `R0 - 24` (the floor in front of the bench): `{ x: CX + (R0 - 24) * cos(a), y: CY + (R0 - 24) * sin(a) }`. When `you()` exists but `code` is null: `{ x: CX, y: CY - 40 }` (the centre of the floor), grey.
- Template, after the seats loop: `@if (you(); as u) { <g class="you" [class.grey]="!u.code"><circle [attr.cx]="youSeat().x" [attr.cy]="youSeat().y" [attr.r]="seatR * 1.3" [attr.fill]="u.code ? color(u.code) : '#C2C8C4'" /><text [attr.x]="youSeat().x" [attr.y]="youSeat().y + 18" text-anchor="middle" class="you-l">{{ u.label }}</text></g> }` with `.you circle { stroke: #1C2621; stroke-width: 1.5 }` (the only outlined dot: it is you) and `.you-l { font-size: 9px; font-weight: 700; fill: #1C2621 }`.
- When the `code` changes between renders, the dot moves with a CSS transition on `cx`/`cy` (600 ms, `cubic-bezier(.2,.8,.2,1)`), honouring `prefers-reduced-motion`.

### R3.2 Home block "O teu lugar" — DECIDED 10-11-2026: the party is hidden until the reader taps «Mostrar o meu lugar» (not remembered); the link for «por decidir» goes to /vota-tu until R6 exists

In `home.component.html`, above the hemicycle: a `<p class="you-cap">` from `RegistoService` + `seatOf`:
- no record: `Ainda não votaste. Começa pelo percurso: 15 minutos, leis reais.` + link `/vota-tu`.
- `poucos`: `Votaste em ${n} ${n === 1 ? 'lei' : 'leis'}. A partir de 10, tens lugar.` + link `Votar mais` → `/vota-tu`.
- `empate` / `curto`: `${n} leis. O teu lugar ainda está por decidir: ${reason === 'empate' ? 'dois partidos empatados' : 'menos de 5 pontos entre os dois primeiros'}.` + link to `/vota-tu/registo`.
- measurable: `O teu lugar é ao lado de ${code}: ${pct}% de votos iguais em ${n} leis.` + link `Ver o meu registo`.
The hemicycle gets `[you]="{ code, label: 'tu' }"` whenever the record is not empty.

Commit: `feat(home): the 231st seat`

## R4 — "Esta semana votaram": vote with the real calendar

### R4.1 What exists and what does not

- `home-vote.component.ts` already shows one real first-reading vote, three answers, from `summary.json`'s `latestVotes`.
- **There is no future plenary agenda in the data** (checked 10-11-2026: `percurso.json` has 0 events dated after today; `plenario.json` carries motions, not scheduled votes). "Vota antes deles" needs a new source (parlamento.pt's Agenda Parlamentar); it is listed under decisions (R9). What works today is **"votaram esta semana; vota tu agora"**.

### R4.2 The deck of the week — BUILT 10-11-2026 with a change: summary.json now carries `deckVotes` (10 newest contested votes) and the deck is "the latest ones not yet answered" (no 7-day window: nothing newer than 28 Oct exists today); the end state replaces the silent fallback

- `vota-tu-data.ts`: `weekDeck(d: VotaTuData, record: Record<string, RegistoVote>, today: string): Law[]` = laws in `d.all` with `date` within the last 7 days (`today` minus 7 ≤ `date` ≤ `today`), not in `record`, newest first, max 10. Pure; test it (`week deck: last seven days, not yet voted, newest first, ten at most`).
- `home-vote.component.ts`: its pool becomes `weekDeck(...)` when non-empty, else today's behaviour; the heading becomes `Esta semana no Parlamento: ${k} ${k === 1 ? 'lei' : 'leis'} que ainda não votaste.`; each answer calls `registo.record(id, a, 'dia')`; the back of the card keeps what it shows today (seats that voted like you, result, authors) and adds the one-line outcome in words: `Passou` / `Não passou` + `na generalidade`.
- After the last card of the deck: `Votaste em ${k} leis desta semana. ${seat sentence from R3.2}`.
- Events: `start:dia` at the first answer of a visit, `finish:dia` at the deck's end.

### R4.3 "Novas desde a última vez"

`relator.votaTu.visto` = the date of the last visit to the home vote card (the only new key; privacy paragraph gains "a data da última visita ao cartão da semana"). The heading says `${k} novas desde ${dt(visto)}` when `visto` exists.

Commit: `feat(home): the week's real votes, written to the record`

## R6 — The record page `/vota-tu/registo`

New route and component `features/vota-tu/registo.component.ts` (plain Angular, outside the widget; imports `scoring.ts` and `RegistoService`). Page skeleton as `docs/design.md` §6.5 "L3"; sections, top to bottom:

1. **O teu lugar**: the hemicycle (`vp-hemicycle [you]`) and the R3.2 sentence; the rule text from R2 behind "Regra".
2. **O teu Parlamento vs. o real** (counts only, template fixed): over the record's laws with a result: `Se o Parlamento votasse como tu, passavam ${a} destas ${n} leis. Na realidade passaram ${r}.` Then `Quiseste e não passou: ${x}` with the three parties that voted `C` most often on those laws (`countsAgainst(parties, answers)` in `scoring.ts`: for each party, the number of record laws where `a === 'F'`, `res === 'Rejeitado'` and `pos[p] === 'C'`; sorted desc; ties by file order; show up to 3 with their counts) and `Não quiseste e passou: ${y}` symmetrically (`pos[p] === 'F'`, `res === 'Aprovado'`, `a === 'C'`). Rule text behind "Regra": "Contagem simples sobre as leis do teu registo com resultado na generalidade: «passava» = disseste concordo; «passou» = resultado oficial. Os partidos listados são os que mais vezes votaram ao contrário de ti nessas leis."
3. **Onde discordas de ${code}** (only when measurable): `disagreements(code, answered)` up to 5, same row markup as C.5.
4. **Todos os teus votos**: one row per record entry, newest first: date, title (clamped), your answer as a chip, the result word, `Ler a iniciativa ↗`; the `via` as a small label (`percurso`, `jogo`, `semana`, `a dois`).
5. **Os meus dados**: `Descarregar (JSON)` (C2.6 moves here: the JSON is the record joined to titles and links) and `Apagar o meu registo` (R1.4).

Linked from: the proof card footer (`Ver o meu registo →`), the home block, the hub (a fourth quiet row under the caderneta). Event `view` is already counted per path; nothing else.

Prerender: add `/vota-tu/registo` to `tools/sitemap.mjs` statics only if other per-browser pages (`/seguidos`) are there; otherwise leave it out (it is empty without a record). Smoke: route must pass the generic checks with an empty record (state: "Ainda não votaste." and the link).

Commit: `feat(vota-tu): the record page: your seat, your Parliament vs the real one, every vote`

## R7 — "A dois": two people, one phone

### R7.1 Flow (a Funil mode, `F.duo: boolean`, with `F.ans2: Answered[]`)

- The door (C.4) gets a second, quiet button under "Começar": `Jogar a dois (um telemóvel)` → `data-act="go-duo"`: `F.duo = true; F.step = 'themes'`. Themes are chosen together (one pick).
- Card round, 8 cards, each in two halves: a bar above the card says `Pessoa 1` (left colour `#C3BAA8`) or `Pessoa 2` (`#B5ADA5`) — the explainer's citizen greys, never a party colour. Person 1 swipes → the card does **not** flip; a screen `Passa o telemóvel à Pessoa 2` with one button `Sou a Pessoa 2` (so nothing is seen by accident) → Person 2 swipes → **then** the back face shows both answers (`Pessoa 1: concordo · Pessoa 2: discordo`) and the official positions, as today.
- After 8 cards: `d1` becomes the duo result (`duoResult()`): `Concordaram em ${k} de 8.` Then the cards where they split, each with both answers and `posLine` of all parties that voted like each one; then two columns `Mais perto da Pessoa 1` / `da Pessoa 2`, each the top 3 of `rankOf` on that person's answers (bars, as `res-cards`). No funnel, no red lines, no final in duo mode (one phone, two people: the red lines are personal).
- End buttons (one column): `Partilhar o jogo` (link only), `Guardar as minhas respostas (Pessoa 1) no meu registo` → `record(ans, 'duo')` once, then the button reads `Guardado`; `Jogar outra vez`. Person 2's answers are never stored (it is not their device).
- Events: `start:duo` in `go-duo`, `finish:duo` at `duoResult`.

### R7.2 Rule text (behind "Regra" on the result, word for word)

"A dois: as mesmas 8 cartas, cada pessoa responde à sua vez sem ver a resposta da outra; os votos dos partidos só aparecem depois das duas. «Concordaram» conta as cartas com a mesma resposta. «Mais perto de» é a regra dos jogos aplicada às respostas de cada pessoa, sem linhas vermelhas nem final. Só a Pessoa 1 pode guardar as suas respostas, neste aparelho."

Commit: `feat(vota-tu): "A dois", two people on one phone`

## R8 — The seat card to share (replaces Phase F's poster)

`vota-tu-poster.ts` as in F.2, but the picture is the **hemicycle with your seat**, drawn from the same geometry constants as `hemicycle.component.ts` (`ROWS, CX, CY, R0, DR, SEAT_R` — export them from a new `features/home/hemicycle-geometry.ts` used by both, so the two never drift), parties in their colours, your dot outlined, and the text: `O meu lugar: ao lado de ${code}` / `${pct}% de votos iguais em ${n} leis` / `Não é uma recomendação de voto. São os votos.` / `relator.pt/vota-tu`. When not measurable, the dot is grey in the centre and the line reads `O meu lugar ainda está por decidir · ${n} leis`. Share flow as F.3. The proof card (journey) keeps its own text share; the seat card is shared from the home block and the record page.

Commit: `feat(vota-tu): the seat as an image to share`

## R9 — Decisions needed before building (not in R1–R8)

| Idea | What it adds | What blocks it |
|---|---|---|
| **"Vota antes deles"**: the plenary agenda (parlamento.pt *Agenda Parlamentar*) as a source, so the week's deck shows the laws **to be** voted and the person votes first, then sees the result the same evening | The only tool in the world where you vote at the same time as Parliament | A new official source to assess in `fontes.md` (index page, stability, a fixed reading rule); must stop when the shape changes, like every other source. |
| **Both sides in their own words**: the proposer's *exposição de motivos* (in the official PDF, already linked) and the *declarações de voto* | Understanding without AI | The declarations are not in any file the pipeline reads; the motives are in a PDF with no fixed position. Both need a source assessment. |
| **Duelo** on top of "A dois": two phones, a code, results unlock when both finish | Spread between friends | A Worker KV room (one hour), no accounts; answers travel to our server, encrypted or not: a rule-10 decision. |
| **Classroom** | Schools and grants | As C2.8. |

## R10 — Docs for Part II (each phase edits its own; this is the full list)

- `docs/produto.md` §1: the sentence "**The site has three data tabs and one game**" gains "; the game keeps a voting record in the reader's browser and gives them a seat (the 231st)". §4 tree: `[Vota tu]` → "the button: the journey, the week's votes, the record page, the three games".
- `docs/funcionalidades.md`: rows 1.32 Registo, 1.33 O teu lugar, 1.34 Esta semana votaram, 1.35 O meu registo (page), 1.36 A dois, 1.37 seat card; each with the status, the rule text and the data column; 1.22 corrected (F.4).
- `docs/design.md` §13.1: "The record and the seat" (the outlined dot is the only outlined dot on the site; citizen greys for the two players; the record page skeleton).
- `docs/fontes.md`: a "To assess" line for the Agenda Parlamentar and the declarações de voto.
- `docs/verificabilidade.md`: one paragraph: the record is the reader's; every row links to the official vote; the seat and the comparison are counts with the rules quoted on the page.
- `docs/fluxos/vota-tu-registo.html`: what writes the record, what reads it.
- `docs/ToDo/checklist-lancamento.md` §3: the record is political opinion kept only in the browser; the privacy page names it; nothing is sent.

## R11 — Definition of done for Part II

- [ ] `npm test` green: registo rules, `seatOf`, `weekDeck`, `countsAgainst`.
- [ ] Build + smoke green on `/`, `/vota-tu`, `/vota-tu/registo` at both sizes, with and without a record (set one in the smoke via `localStorage` before load, as `privacy.mjs` does for its keys).
- [ ] `tools/test/e2e/privacy.mjs` extended: after a full journey, a week deck and an "A dois" game, **no request** to `/api/*` carries an answer, a party, a theme, a district or a date beyond the event name.
- [ ] A fresh browser: home says "Ainda não votaste"; after the journey (10 cards + final), the home shows "Votaste em N leis"; after 10 counted, the seat appears and moves when a new week deck changes the leader.
- [ ] Mika, Jimmy and Jessica: the record page and "A dois" (two of them on one run, hands changing), fixes two of three agree on.
- [ ] All R10 docs edited in the same commits.

---

## Phase D — "O que é isto?" on every card

### D.1 What exists

- `web/public/data/resumos.json` = `ResumosFile` (`core/models/resumos.models.ts`): `items: Record<IniId, ResumoItem>`, `modelLabel`, `noText?: string[]`, `waiting?: string[]`. `ResumoItem.sentences: { text, pages[] }[]`, `tooLong`, `failed`, `link` (the PDF).
- `features/initiatives/resumo.component.ts` renders it on the initiative page (read it for the exact label markup and the page-link format, then copy that markup as a string).
- `votes.json` rows carry `iniId`. `Law` (`vota-tu-data.ts`) does not.
- Find the service that loads `resumos.json` with `rg "resumos.json" web/src`; if none, create `core/data/resumos.service.ts` by copying `core/data/votes.service.ts` and changing the path and type.

### D.2 Changes

1. `vota-tu-data.ts`: `Law` gains `/** IniId: the key of resumos.json. */ iniId: string;`; `buildVotaTuData` sets `iniId: v.iniId`. `VotaTuData` gains `resumo: (iniId: string) => ResumoItem | null; resumoLabel: string;` and `buildVotaTuData(votes, parties, gloss, resumo, resumoLabel)`.
2. `vota-tu.component.ts`: load the resumos file as a third `toSignal`; `checkedFiles` includes it; pass `iniId => file.items[iniId] ?? null` and `file.modelLabel`. If the file has not loaded yet, pass `() => null` and `''` (the widget mounts once; the fold then says "Ainda sem resumo." — acceptable, the three files load together in practice).
3. `vota-tu-shared.ts`, inside `swipeCard()`, after `<p class="q-date">…</p>` and before `${srcOf(law)}`: `${whatIsIt(law)}`. New helper in `createShared`:

```ts
/** The E3 plain summary as a closed fold. Never the question, never the score: only a help to answer. */
function whatIsIt(law: Law): string {
  const r = d.resumo(law.iniId);
  let body: string;
  if (r?.sentences?.length) body = `<p>${r.sentences.map(s => `${esc(s.text)} ${s.pages.map(p => `<a class="pg" href="${esc(r.link)}#page=${p}" target="_blank" rel="noopener">pág. ${p}</a>`).join(' ')}`).join(' ')}</p>
    <p class="ai">Resumo automático, feito por IA (${esc(r.modelLabel ?? d.resumoLabel)}). Pode conter erros. Só o texto oficial faz fé.</p>`;
  else if (r?.tooLong) body = `<p>Texto demasiado longo para resumir${r.pages ? ` (${r.pages} páginas)` : ''}.</p>`;
  else body = '<p>Ainda sem resumo.</p>';
  return `<details class="rule what" data-keep="what"><summary>O que é isto?</summary>${body}${srcOf(law)}</details>`;
}
```

4. CSS: `.vt .what .ai { font-size: 12px; color: var(--muted); } .vt .what .pg { margin-left: 2px; }`.
5. The `data-keep="what"` fold must be **closed** on each new card: in `render()` (engine) the kept map is keyed by `data-keep`; since every card uses the same key, add the law id: `data-keep="what-${esc(law.id)}"`.

### D.3 Docs

- `docs/funcionalidades.md` E3 row: replace "Not for votes, debates, hearings, contributions, budget amendments or Vota tu." with "Not for votes, debates, hearings, contributions or budget amendments. In Vota tu (1.30) it is the closed fold «O que é isto?» on every card, with the same label; it never changes the question (the official title) or the score."
- `docs/design.md` §13.1, one line under "The games": "Every swipe card has a closed «O que é isto?» fold with the E3 summary, its label and page links."

Commit: `feat(vota-tu): "O que é isto?" on every card, from the E3 summaries, labelled`

---

## Phase E — "O teu deputado"

### E.1 What exists

- `web/public/data/deputies.json` → `DeputiesFile.deputies[]`, each with `id`, `name.value`, `party.value`, `district.value`, `status.value` (`Fact<>`s). Loaded by `core/data/deputies.service.ts` (`file$`).
- Votes are recorded **per party** (`Law.pos`); there is no per-deputy vote. When deputies voted apart, the vote's official description (`Law.note`) says so in words.
- The home page does **not** store a district (checked 10-11-2026: `features/home/*` has no district choice). The choice here is new.
- Routes: `/deputado/:id` exists (`app.routes.ts`).

### E.2 Changes

1. `VotaTuData` gains `deputies: { id: string; name: string; party: string; district: string }[]` (only `status.value` starting with `Efetivo`), `districts: string[]` (distinct `district`, sorted with `localeCompare('pt')`). `buildVotaTuData` gains a `deputies: DeputiesFile` parameter; the component loads it like the others.
2. `vota-tu-funil.ts`: `FStep` gains `'deputy'`; `endFinal` → `'disagree'`; `disagree()`'s button becomes `data-act="go-deputy"` with text `Continuar`; `act`: `case 'go-deputy': F.step = 'deputy'; break; case 'district': saveDistrict(String(arg)); break; case 'go-result': F.step = 'result'; break;`. `stepName()`: `deputy: '6 de 6 · A tua prova'`.
3. District storage in `vota-tu-shared.ts`, next to the caderneta: `const DIST_KEY = 'relator.votaTu.circulo'; let DISTRICT = ''; try { DISTRICT = localStorage.getItem(DIST_KEY) ?? ''; } catch {} function saveDistrict(v: string) { DISTRICT = v; try { v ? localStorage.setItem(DIST_KEY, v) : localStorage.removeItem(DIST_KEY); } catch {} }` — export `district: () => DISTRICT` and `saveDistrict`.
4. Screen:

```ts
deputy(): string {
  const fs = finalState(), who = fs.winner ? [fs.winner] : fs.leaders, dist = district();
  const sel = `<label class="dsel">De que círculo és? <select data-act-change="district"><option value="">Não quero dizer</option>${d.districts.map(x => `<option ${x === dist ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>`;
  const ans = allAnswered();
  const blocks = dist ? who.map(p => {
    const deps = d.deputies.filter(x => x.party === p && x.district === dist);
    const names = deps.length ? deps.map(x => `<a href="/deputado/${esc(x.id)}">${esc(x.name)}</a>`).join(', ') : `${esc(p)} não tem deputados eleitos por ${esc(dist)}.`;
    const rows = ans.filter(x => x.a !== 'skip' && has(x.law.pos[p])).slice(0, 5).map(x => `<div class="rl"><span class="rl-t">«${esc(x.law.title.trim())}»</span><span class="rl-m">${esc(p)} ${POS_SHORT[posKey(x.law.pos[p])]} · disseste <b>${ANS_LABEL[x.a]}</b></span>${x.law.note ? `<span class="lnote">${esc(x.law.note)}</span>` : ''}${srcOf(x.law)}</div>`).join('');
    return `<section class="dep"><h2>Os teus deputados de ${esc(p)} (${esc(dist)})</h2><p class="rep-t">${names}</p>${deps.length ? `<p class="small muted">No registo oficial, a posição é do grupo parlamentar. Quando um deputado votou de forma diferente, a nota oficial diz.</p>${rows}` : ''}</section>`;
  }).join('') : '';
  return `<div class="dec"><p class="dec-k">O teu deputado</p>${sel}${blocks}
    <p class="small muted">O círculo fica só neste aparelho. Não é enviado.</p>
    <button class="btn primary wide" data-act="go-result">Ver a minha prova</button></div>`;
}
```

5. The `<select>` needs a `change` listener: in `vota-tu-engine.ts`, next to `onClick`, add `onChange` for `[data-act-change]` that calls `GAMES[G].act(el.dataset.actChange, el.value)` (and `render(false)` happens inside `act`). Register/unregister with `onClick`.
6. The proof card (C.6) gains, after the `fullname` line, when `district()` and the winner has deputies there: `<p class="prova-line">Os meus deputados (${esc(dist)}): ${names}.</p>` (names as plain text, no links, so it survives the poster in Phase F).
7. `.vt .dsel { display: grid; gap: 6px; font-size: 15px; } .vt .dsel select { font: inherit; padding: 8px 10px; border: 1px solid var(--line); border-radius: 10px; } .vt .dep { display: grid; gap: 8px; margin-top: 12px; }`.

### E.3 Docs

- `docs/funcionalidades.md`: row 1.31 "**O teu deputado**: in the journey, after «Onde discordaste»: an optional district (`relator.votaTu.circulo`, this browser only, never sent); for each party you ended with, its sitting deputies of that district (official id, link to `/deputado/:id`) and the party's recorded position on up to five of your cards, with the official vote note word for word when there is one. Fixed sentence about group positions. | ✅ | Informação Base".
- `features/privacy/privacy.component.ts`: the page has no list of keys; it has one paragraph on the follow list (the one starting "A lista de empresas que segue fica só no seu navegador"). Insert a new `<p>` right after it, word for word: `O Vota tu guarda só no seu navegador a última jogada de cada jogo (a «caderneta») e, se o indicar, o seu círculo eleitoral. Nunca são enviados para nós; apagam-se ao limpar os dados do site.` (The caderneta already exists and was never mentioned there; this fixes that too.)
- `docs/design.md` §13.1: one line.

Commit: `feat(vota-tu): the sitting deputies of your district, with the party's recorded position`

---

## Phase F — the proof poster and the share (superseded by R8: keep F.2's canvas mechanics and F.3's share flow, draw R8's picture)

### F.1 What exists

`share()` in `vota-tu-engine.ts` shares `{ title: 'Vota tu · Relator.pt', url: origin + '/vota-tu' }` or copies the URL. There is **no image code** anywhere under `features/vota-tu/` although `docs/funcionalidades.md` 1.22 says ✅; the row is corrected in F.4.

### F.2 `vota-tu-poster.ts`

```ts
export interface PosterData { who: { code: string; name: string; color: string }[]; lines: string[]; marks: { mark: 'F' | 'C'; title: string }[]; decided: string[]; disagreed: string[]; n: number; date: string; deputies?: string }
/** A 1080×1920 PNG of the proof: drawn with the canvas API only. Resolves null when the browser has no canvas. */
export async function renderPoster(p: PosterData): Promise<Blob | null>
```

Layout (all coordinates in px on 1080×1920; font = `'Schibsted Grotesk', system-ui, sans-serif` after `await document.fonts.load('700 48px "Schibsted Grotesk"')` in a try/catch):

| y | element |
|---|---|
| 0–1920 | background `#FFF7DD` |
| 96 | kicker, 28px 700, `#56625B`, upper case: `A TUA PROVA · VOTA TU, RELATOR.PT · {date}` |
| 200 | one dot per `who`, r 44, fill `color`, x from 96 step 112; the code at 56px 800 `#1C2621` to the right of the dots |
| 300 | `who[].name` joined ` · `, 30px 400, `#56625B`, wrapped to 900px |
| 400+ | each `lines[]` sentence, 44px 700 `#1C2621`, wrapped to 900px, 56px line height, 24px between sentences (strip `<b>` tags: the data arrives as plain text) |
| next | `LINHAS VERMELHAS` label (28px 700 `#56625B`), then each mark: a 20×20 square (`#DDE8DF` for F, `#F2D9D4` for C) and the title at 30px 400, wrapped to 860px, max 2 lines |
| next | `DECIDIRAM`, each `decided[]` at 30px 400, max 2 lines, `#1C2621` |
| next | `ONDE DISCORDÁMOS`, each `disagreed[]` at 30px 400, max 2 lines |
| next | optional `deputies` line, 30px |
| 1700 | `Não é uma recomendação de voto. São os votos registados no Parlamento.` 28px 400 `#56625B`, wrapped |
| 1800 | `Solidez: {n} leis.` left; `relator.pt/vota-tu` right-aligned at x 984, 32px 700 `#046A38` |

A plain `wrap(ctx, text, maxWidth)` helper splits on spaces. If content overflows y 1680, drop sections from the bottom in this order: deputies, disagreed, decided, until it fits. No party colour as a text colour; no logos.

### F.3 Share

- Funil's returned object gains `posterData(): PosterData | null` (null unless `F.journey && F.step === 'result'`): built from the same values `prova()` uses (strip markup; titles trimmed).
- `vota-tu-engine.ts` `share()`:

```ts
async function share(): Promise<void> {
  const url = `${location.origin}/vota-tu`, title = 'Vota tu · Relator.pt';
  const data = G === 'funil' ? funil.posterData() : null;
  const blob = data ? await renderPoster(data) : null;
  const file = blob ? new File([blob], 'a-minha-prova.png', { type: 'image/png' }) : null;
  try {
    if (file && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title, url }); return; }
    if (typeof navigator.share === 'function') { await navigator.share({ title, url }); if (file) download(file); return; }
    if (file) download(file);
    await navigator.clipboard.writeText(url);
    showToast(file ? 'Imagem guardada e ligação copiada.' : 'Ligação para o jogo copiada.');
  } catch { /* cancelled or blocked: nothing to say */ }
}
function download(f: File): void { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }
```

The URL carries no state: answers never travel.

### F.4 Docs

- `docs/funcionalidades.md` 1.22: rewrite to "Result as an image (Nov 2026): the proof card as a 1080×1920 PNG (who, the counts sentence, red lines, what decided, where we disagreed, the fixed sentence, `relator.pt/vota-tu`), shared with the system sheet or downloaded. Never per-card answers, never a ranking of all parties. Before Nov 2026 this row was marked done but only the link was shared."
- `docs/design.md` §13.1: one line on the poster's colours (cream, ink, muted, green URL; party colour only in the dot).

Commit: `feat(vota-tu): the proof as a 9:16 image to share`

---

## Phase G — explainer → journey bridge

### G.1 What exists (checked 10-11-2026)

`web/public/explicador/3-lei.html` already ends with an HTML end block (lines ~160–165): `<p class="mine" id="mine"></p>`, then `<p class="n">Agora decide tu como votam os partidos.</p>`, then `<div class="row"><a class="btn" href="1-partidos.html">Ver a Parte 1</a><a class="btn g" href="/vota-tu">Joga o Vota Tu →</a></div>`. So the hand-over exists; only its words and order change. The door (C.4) already reads `document.referrer` for `/explicador/`.

### G.2 Changes

1. In `3-lei.html`, replace the `<p class="n">` text with `Agora uma lei a sério: responde a leis reais e sai com a tua prova.` and the green button's text with `Começar o percurso →` (href unchanged, `/vota-tu`). Put the green button **first** in the row (the primary action on the left/top on a phone), "Ver a Parte 1" second.
2. Nothing in `3-lei.js`, no new set, no art, no URL parameter.
3. `docs/design-explicador.md`: find the paragraph on Part 3's closing board and append "The HTML end block under it hands over to the journey: «Agora uma lei a sério…» and the button to `/vota-tu`." `docs/funcionalidades.md` E0: append "Part 3 ends by handing over to the journey (1.30)."

Commit: `feat(explicador): the last board hands over to the journey`

---

## 2. Definition of done for the first PR (A + B + C)

- [ ] `npm test` green with 16 new scoring cases and 3 new worker cases.
- [ ] `npm --prefix web run build` green; `SMOKE_ONLY=/vota-tu npm run smoke` green on both sizes.
- [ ] `/vota-tu` lands on the door; the six steps run in order; `.prova` is the first block of the result; "Mais 10 cartas" works twice and then disappears.
- [ ] `?jogo=hub`, `?jogo=funil`, `?jogo=cartas`, `?jogo=cegas`, `?tema=social` behave as listed in C.10.
- [ ] Worker data shows `start:percurso`, `step:*`, `finish:percurso`, `share:percurso`, `again:percurso` for a journey (and `start:funil`/`finish:funil` for `?jogo=funil`), and nothing else from the games.
- [ ] Mika, Jimmy and Jessica played it at 390×844; the fixes two of three agreed on are in.
- [ ] Docs listed in A.6, B.6 and C.11 are edited in the same commits.

## 3. Additions that make the decision faster and surer (Phase C2, after C, before D)

These were added on 10-11-2026 after the first plan. They change nothing in the rules the player sees broken; each one is a published rule, counted from the same votes, and stays in the browser. Build them as one PR, **C2**, after C is merged.

### C2.1 Adaptive cards: every card must split the parties still close to you

**Today:** `dealCards(themes, 8)` deals the whole round before the first answer, alternating rejected/approved by theme. After five answers some cards no longer separate anybody in the player's top five (every one of them voted the same way): a wasted 20 seconds each.

**Rule (publish it in `POOL_RULE`, appended as one sentence, word for word):** "A partir da 4.ª carta, a próxima lei é a que mais divide os partidos que estão mais perto de ti nesse momento (os 5 primeiros e os empatados com o 5.º), mantendo a alternância aprovada/rejeitada e um autor diferente sempre que possível; em empate, a mais recente."

**Code:**
- `scoring.ts` gains `export function spread(law: Law, parties: string[]): number` = number of distinct positions among `parties` that have one (`has`), 0 when fewer than two have one. Test: `spread: distinct positions among the parties given` — F,F,A,C among four → 3; F,F among two → 1; F,null → 0.
- `vota-tu-shared.ts` `dealCards` is unchanged (used for the first 3 cards and by Cartas). New `nextCard(themes: string[], used: Set<string>, close: string[], want: 'Aprovado' | 'Rejeitado', authors: Set<string>): Law | null`: candidates = `ALL` minus `used`, sorted by `[inPicks(themes) desc, spread(close) desc, res === want desc, !authors.has(auth) desc, byDate]`; return the first, or null.
- Funil, journey only (`F.journey`): `go-swipe` deals 3 cards (`dealCards(F.themes, 3)`); in `act('next')` on the `swipe` step, when `F.i + 1 >= F.q.length && F.q.length < 10 && F.journey`, push `nextCard(F.themes, usedF(), close(), want, authorsSoFar())` where `close()` = `shortlist(F.ans)` top + tied (or all parties while fewer than 2 answers count), `want` alternates with `F.q.length`, and only then `F.i++`. The round ends at 10 cards (`F.q.length === 10`) or when `nextCard` returns null. The dot strip shows `10` from the start (`dots(10, F.i, F.rev)` when journey).
- The "Mais 10 cartas" action (C.7) uses the same `nextCard` loop instead of `dealCards`.

### C2.2 The certainty line: "faltam N cartas que podem mudar isto"

Under the dot strip during the journey's card round, one sentence, recomputed each render, from `rankOf(F.ans)`:
- fewer than 2 counted answers: `Responde a mais cartas para veres quem se aproxima.`
- otherwise, with `lead` = pct gap in points between 1st and 2nd among the current top (`s` difference, not pct) and `left` = cards still to come (`10 - F.q.length` + unanswered): `${esc(first)} está à frente por ${lead} ${lead === 1 ? 'ponto' : 'pontos'}; ${left ? `${left} ${left === 1 ? 'carta pode' : 'cartas podem'} ainda mudar isto.` : 'já nada muda nesta ronda.'}`
- when `lead > 2 * left` (no card can flip first place): the same sentence plus a button `data-act="go-d1"` with the text `Saltar para o funil` (sets `F.i = F.q.length` and calls `afterSwipe()`; the skipped cards are not dealt). This is the same early-stop rule the final already uses (`lead - second > left * 2`), applied to the card round.

The final already stops early; keep it.

### C2.3 "Isto afeta-te?" — order the first cards by the player's situation

Three toggles on the themes step, under the six tiles, in one row, each a `button` with `aria-pressed`: `Estudo` · `Trabalho` · `Pago renda`. Chosen ones are **not stored and not sent**; they only affect order. Mapping (fixed, in `vota-tu-shared.ts` as `const LIFE: Record<string, string[]>`, pick keys as `theme:sub` from `core/site/themes.ts` SUBS, checked 10-11-2026): `estudo → ['educacao:educacao']`, `trabalho → ['social:trabalho', 'economia:economia']`, `renda → ['economia:habitacao']`. (`social:trabalho` is "Trabalho e proteção social", committee CTSSI; `economia:habitacao` is "Infraestruturas e habitação", CIMH.) These are pick keys exactly as `inPick()` reads them. Effect: `dealCards`/`nextCard` candidates matching a chosen life key rank first inside the `inPicks` tier. The themes step's "ready" sentence gains `As primeiras cartas são do que marcaste.` when any toggle is on. Rule text under "O que é um tema?" gains one sentence: "«Estudo», «Trabalho» e «Pago renda» só mudam a ordem das cartas; nunca tiram nenhuma."

### C2.4 How long: the promise on screen

The door says "Em 15 minutos"; the bar must keep it. In `createShared`: `const T0 = Date.now()` set in `startJourney()` (store on `F.t0`). `stepName()` in journey mode appends ` · ${min} min` where `min = Math.max(1, Math.round((Date.now() - F.t0) / 60000))`, from step 2 on. Event `finish:percurso` (Phase B) gains a duration bucket in the **name**, not a field: `finish:percurso-5`, `-10`, `-15`, `-20`, `-mais` (bucket = minutes rounded up to 5, capped at "mais" above 20). Update the Worker regex to allow the suffix (`[a-z0-9-]{1,24}` already does) and the B.6 docs row.

### C2.5 Install it: the journey as an app

`manifest.webmanifest` exists. On the journey's result, under the end buttons, when `window.matchMedia('(display-mode: browser)').matches` and a `beforeinstallprompt` event was captured (store it on `window.__vtInstall` in `main.ts`), show one quiet link `Guardar o Vota tu no telemóvel` that calls `prompt()`. iOS has no prompt: show nothing. No storage, no event.

### C2.6 "Os meus dados": the proof as a file you own

Under the proof card, a link `Descarregar as minhas respostas (JSON)` that downloads `{ date, cards: [{ id, num, title, link, answer }], lines: [{ id, mark }], final: [...], result: { who, counts } }` built from `F`. It is the RGPD portability right for the only political data the site ever holds, and it is the receipt a journalist or teacher can check against parlamento.pt. Nothing is sent.

### C2.7 First vote facts (one screen, CNE text) — REPLACED (11-11-2026) by [`plano-primeira-vez.md`](plano-primeira-vez.md): an explainer part (A) and a Vota tu round (B), every fact read by a daily step; the text below is the old idea, kept for history

A `/vota-tu/primeira-vez` route (component `vota-tu-primeira-vez.component.ts`, plain Angular, not in the widget): "A tua primeira vez a votar", five rows, each with the CNE sentence **word for word** and its link: where to check you are registered (recenseamento), what to bring, voting from abroad, early voting (voto antecipado em mobilidade), election day hours. Source: `https://www.cne.pt` pages; the text is copied by the implementer from the page and the URL stored next to it, with the date copied. Linked from the door (`Primeira vez a votar? O que precisas saber →`) and from the proof card footer. **Automation note:** this is static text with a source and a date, like `HousePriceGrowth` elsewhere: it is refreshed by hand with a date, which `fontes.md` must say.

### C2.8 Decisions needed from the user before building (not in C2)

| Idea | Why it helps | What blocks it |
|---|---|---|
| **Shareable proof with answers in the URL fragment** (`/vota-tu#p=<base64 of card ids + answers>`), so a friend opens the same cards and the same result is recomputed on their device; also the basis for Duelo | Verifiable proof; a duel without a server | The fragment never reaches a server, but it is a political opinion in a link the person sends. Needs a deliberate opt-in ("Partilhar com as minhas respostas") and a line in the privacy page. User to decide. |
| **"Votou mais vezes com…"** on the result: for the party you ended with, the party it agreed with most across the pool (a count with a published rule) | Shows a 5-seat party cannot pass anything alone | `produto.md` rule 5 (no new Parliament statistics) and rule 4 (oparlamento.pt already has who-votes-with-whom). User to decide whether one line on the player's own result is "a statistic". |
| **Translated UI + summaries** (en, uk, pt-BR) | Naturalised voters who read Portuguese slowly; official titles stay pt-PT, the E3 summary is already AI-labelled | A second AI output per law (cost, and a new label); the explainer's captions are hand-written. User to decide the languages, if any. |
| **Classroom mode** (room code, 30 phones, class split beside Parliament's split, no names) | Schools and grants | A Worker KV room with a one-hour life; aggregates inside a closed room are not a published poll, but confirm against Lei 10/2000 first. |

## 4. Not in this plan

Duelo selado, "Mudaste?", vote-day mode, classroom mode, the embeddable law card, the auto-rendered vertical clips. Each gets its own note; the clips need a headless-render spike first.
