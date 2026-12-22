# Plan: «O teu quadro» in every Vota tu game

> **Replaced 11-12-2026, do not build.** The owner found these six boards overcomplicated and picked ONE simple strip for every game, «Mais perto» (option A of docs/prototipos/progresso-simples-2026-12-11.html). Built: S.strip() in vota-tu-shared.ts; see docs/design.md («Mais perto»). The old boards are kept behind OLD_BOARDS.

Written 11-12-2026. Builds the approved prototype into the app. The plan is written for a **Sonnet** session in the main thread:
no sub-agents, no testers, no Opus. Work on `master`, **do not commit** (the owner commits). The owner tests the result themself.

Ready prompt for the new session: see §9 at the end.

---

## 1. What is being built

Every game gets a side board, «O teu quadro». It shows, after each answer, who is getting closer or farther. It never says
**which** answer caused the change. The approved design is the prototype:

- **`docs/prototipos/progresso-jogos-2026-12-11-4.html`**. Open it in a browser, use the A–F buttons and PC / Telemóvel, and play a few
  answers. **Read its whole `<script>` and `<style>` before writing code.** Sizes, colours, labels and text come from there.
- The tester's report on it (Mika, 7/10) and the fixes are already in that file. Earlier rounds (`progresso-jogos-2026-12-11.html`, `-2`, `-3`)
  were **rejected**. Do not use them.

| Game (file) | Board | Shape |
|---|---|---|
| Rápido e simples (`vota-tu-mini.ts`) | **Pódio** | 3 steps (2 · 1 · 3); places 1, 2 and 3 as party discs on the steps; the rest underneath, one place number per group |
| Linhas vermelhas (`vota-tu-funil.ts`) | **Tabela com corte** | 10 rows: place number, colour square, code, closeness bar; a dashed line «Ficam de fora» under the funnel's 5. Phone: 5 tags with a thin bar, then the rest on one line |
| Às cegas (`vota-tu-cegas.ts`) | today's bracket | **unchanged** (it is the reference) |
| Faz maioria (`vota-tu-maioria.ts`) | **Hemiciclo** | the 230 seats; the closest parties fill from the left until they pass the 116 tick, labelled «116 · maioria»; big seat total; legend «PSD 89 + CH 60» |
| Dizem e fazem? (`vota-tu-claras.ts`) | **Três rondas** | one column per round (Dizem · Propõem · Votam) with progress dots and that round's top 3; the round in play has a dark frame, later rounds are dashed; «No conjunto» row under them |
| A dois (`vota-tu-dois.ts`) | **Lado a lado** | a row of squares (green = answered the same), «Iguais em N de M»; then each person's ranking in a column, with a line joining the same party; the party closest to both is drawn strong |

### Rules the board must keep (owner rules; breaking one = redo)

1. **No ▲ / ▼ marks, no "X aproxima-se / afasta-se" sentence, no explanatory text.** The owner removed them ("additional info, no need").
   Movement is shown **only** by things sliding to their new place, and bars and seats changing.
2. **Never which answer caused it.** The board redraws after the answer is recorded, like the rest of the screen. Nothing is tied to one card.
3. **Ties are never broken by seats.** Equal scores share a place number (competition ranking: 1, 1, 3). Seat order only decides who is
   *drawn* first in a tie. The podium uses places 1, 2 and 3 by group, so a step can hold up to 4 parties; if a group has more than 4, the step shows «+N».
4. **Names appear from the 3rd answer** (`MIN = 3`). Before that, the board shows its empty shape (grey placeholders) and one short hint
   line («Os nomes aparecem à 3.ª resposta.», as in the prototype). A **blind** game stays blind (§3, D1).
5. **The board uses the game's own score**, the same function the game's result uses, so the board's order is what the result would say
   right now. **Never write a new scoring rule, and never tune points** (owner rule: strict scoring). If a step has no score in the game, stop and ask.
6. Party colours are the official ones (`colorOf`). They are flat: no gradients, no shadows, no 3D, no emoji. pt-PT only, short words.
7. `prefers-reduced-motion`: nothing moves (the engine already skips FLIP; CSS animations get `animation: none`).

---

## 2. What already exists (read these first)

| Thing | Where | Use it for |
|---|---|---|
| Side-board layout of Às cegas | `vota-tu-cegas.ts` `frame()` (~line 261): `<div class="scr cg"><div class="cg-side"><p class="cg-k">O teu quadro</p>…</div><div class="cg-main">…</div></div>`; CSS `vota-tu.component.css` around lines 500–530 (`.cg-side`, `.brk`) and the `.scr.cg` grid rules (grep `\.cg` in that file) | Copy this layout into a shared one (F1). Do **not** change Às cegas's look |
| FLIP (slide to the new place) | `vota-tu-engine.ts` `render()` lines 40–58: every element with `data-fk="<key>"` slides from its old position to its new one (650 ms) | Give every row, chip and disc `data-fk="qd-<code>"`. **Do not write a new FLIP** |
| Between-render values | `vota-tu-shared.ts` `anim(key, obj)` (~line 345): `style` starts at the previous value, `data-av` holds the new one | Bar widths: `anim('qdw-' + code, { width: pct + '%' })`. First check how the engine applies `data-av` (grep `data-ak` / `data-av` in `vota-tu-engine.ts`) |
| Hemicycle | `hemicycle.ts` `majorityHemicycle(units, label)`: seats as wedges in the order given, `on` = in the party colour, `fresh` = lights up seat by seat (`.pop`), a tick at 116 (`line.maj`) | The Faz maioria board. Pass the units **sorted by closeness** so the majority fills from the left |
| Live progress built today | design.md §13.1 line 1002: `.mini-run` (`vota-tu-mini.ts` ~line 100–105), `.fn-live` (`vota-tu-funil.ts` ~line 243), `.dm-ag` (`vota-tu-dois.ts` ~line 103), `.cg-prog` (`vota-tu-cegas.ts` ~line 236) | Replaced or absorbed by the boards (D3) |
| Units (candidacies) | `S.UNITS` (the parties in play; AD = PSD + CDS-PP is one unit), `S.colorOf`, `S.nameOf`, `S.SEATS` | Every board lists `UNITS`, never a hard-coded list of 10 |
| Scores per game | Rápido e simples: `pp.ledger(…)` exactly as `vota-tu-mini.ts` line 100 (points, `sc[u].pts`). Linhas vermelhas: `S.scoreOf(UNITS, F.ans)` / `S.shortlist(UNITS, F.ans)` (pct; `top` + `tied`). Dizem e fazem?: the ledger `sc[u]` with lanes `diz` / `faz` / `vota` and `pts` (see `endView`, lines ~447–451). A dois: `ds.closestOf(UNITS, items(p))` and `commonItems()` (`vota-tu-dois.ts` ~line 187; read `dois.ts`). Faz maioria: whatever its end screen uses to answer «Com quem precisavas de governar?» (read `maioria.ts`) | See rule 5 |

**Other uncommitted work is in the tree** (many files under `web/src` and `docs/` are modified, including `vota-tu-funil.ts`). Do not revert
or "clean up" anything you did not write. Edit around it.

---

## 3. Owner decisions (answer before the phase that needs it)

If the owner has written an answer under a decision, use it. If not, **use the default** and say so in the final report.

- **D1. Linhas vermelhas is blind in the card round** (design.md: «In the blind round they are neutral dots with no letters. At the cut they flip»).
  The prototype shows names. **Default: keep the game blind.** In the card round (`F.step === 'swipe'`) the table rows have neutral grey
  squares, no code, no place number, but bars and order still move. When the round ends (the cut, step `d1`), the names flip in, using the
  same reveal as the existing chips (`.stg .tok` + `rev` in `engine.render`).
  Owner answer (11-12-2026): **default accepted.**
- **D2. Faz maioria: where the hemicycle goes.** The game already has two steps: 1 «A tua agenda» (Aprovar/Travar per law) and 2 «A tua
  maioria», where **the player builds** the majority on the existing chamber. A filled hemicycle in step 1 must not pre-pick step 2.
  **Default:** the board shows in step 1 only, titled «O teu quadro», with the hemicycle filled by closeness to the agenda answers. Step 2
  is unchanged and starts empty, as today. The board's colours follow the dark felt (the `.mj` dark tokens, `--deep-2` for empty seats).
  Owner answer (11-12-2026): **default accepted.**
- **D3. The live-progress pieces made today.** **Default:** `.mini-run` and `.fn-live` are **removed** and replaced by the boards. `.dm-ag`
  **becomes** the A dois board's top row (keep its class, aria label and numbers; restyle it as the squares in the prototype). `.cg-prog`
  in Às cegas stays.
  Owner answer (11-12-2026): **default accepted.**
- **D4. Dizem e fazem? hides parties until the cards turn** (face-down cards have no head). **Default:** a round's column shows its top 3
  only once that round is turned (`M.open[r] === true`); before that, only its progress dots and grey placeholders. «No conjunto» shows
  once round 2 is turned. Progress dots = the round's real steps (`needOf(r)` / `nSteps()`), not a fixed 4.
  Owner answer (11-12-2026): **default accepted.**

---

## 4. Phase F1: shared pieces (one module, one CSS block)

1. **New file `web/src/app/features/vota-tu/quadro.ts`.** Pure functions that return HTML strings, with **no imports** (so a test under
   `tools/test/` can load it, like `hemicycle.ts`). Each takes plain data (`{ code, color, v, seats? }[]`, labels) and returns HTML:
   - `places(rows)`: competition rank `n` (equal `v` = same `n`) and `groups(rows)` (tied runs). The prototype's `rank` and `groups`.
   - `qdFrame(board, main, cls = '')`: the layout, `<div class="scr qd ${cls}"><aside class="qd-side" aria-live="polite"><div class="bh"><p class="cg-k">O teu quadro</p><small>…</small></div>${board}</aside><div class="qd-main">${main}</div></div>`.
   - `podium(groups, opts)`, `cutTable(rows, inCount, blind, phone)`, `roundCols(cols, total)`, `slope(r1, r2, hot)`. Port them from the
     prototype functions `boardMini`, `boardFunil`, `boardClaras` and `boardDuo` almost line by line. Change only:
     - add `data-fk="qd-…"` instead of the prototype's own FLIP;
     - bar widths through `anim`, passed in as a callback argument (because the module has no imports);
     - `esc()` every code and label, passed in the same way.
   - Faz maioria does not need a function here: it calls `majorityHemicycle` (see F5).
   - **Phone vs PC:** the app has no `isPhone()`. Render **both** variants and switch with CSS, as Às cegas does (`.brk-m` / `.brk-d` +
     the media query). Find the breakpoint Às cegas uses and use the same one.
2. **CSS:** one block `/* O teu quadro (all games) */` in `vota-tu.component.css`, right after the `.cg-side` / `.brk` rules. Copy the
   prototype's SHARED and per-board rules, scoped under `.vt .qd`. Use the app's tokens (`--line`, `--band`, `--band-2`, `--muted`, `--rest`,
   `--green`, `--ink`). **No new colours.** PC: side column 340 px on the right as in the prototype; check whether the app puts Às cegas's board left
   or right and **do the same as Às cegas**. Phone: the board above the card, `--band` background, no border, padding 12 px 14 px.
3. **Test** `tools/test/vota-tu-quadro.test.mjs` (copy how `tools/test/vota-tu-dois.test.mjs` loads a `.ts` module):
   - ties share a place: values 3, 3, 1 → places 1, 1, 3;
   - podium groups: 4 tied for the lead → one step with 4, the next group on step 2;
   - cut table: 5 in, the 6th tied with the 5th → both above the line with the same number (follow `shortlist`'s `top` + `tied`);
   - no output contains `▲`, `▼`, `aproxima` or `afasta`.
4. Run `npm test` (from the repo root `tools/`, see `tools/README.md`) and `npx ng build` in `web/`. Both must pass before F2.

## 5. Phase F2: Rápido e simples (Pódio)

- `vota-tu-mini.ts`: the play view (`render` → `<div class="scr mini">…`, ~line 70). Wrap the card column with `qdFrame(podium(…), main, 'mini')`.
- Score: the same `pp.ledger(...)` call and order as the current `.mini-run` (line ~100–101; reuse that code, do not copy it twice).
- Remove `.mini-run` (D3), its call and its CSS. Grep `mini-run` in `web/src` and `docs/` and fix every hit.
- Names from the 3rd answer; before that, 3 grey steps + the hint.

## 6. Phase F3: Linhas vermelhas (Tabela com corte)

- `vota-tu-funil.ts`: only in the card round (`F.step === 'swipe'`) and in the extra cards (`final` is a different round, so no board there).
  The funnel strip `this.funnel()` (line ~530) stays above, as today.
- In the funnel = `shortlist(UNITS, F.ans)`: `top` + `tied`. The line goes under the last of them. Bars = `scoreOf(...)[u].pct`.
- D1 (blind by default): neutral squares, no codes, no numbers, until the cut. The names come in at `d1` with the existing flip.
- Remove `.fn-live` (D3), its CSS and its `anim('fl'+p…)` keys.
- Phone: the 5 (+ tied) as tags with a 3 px bar, the rest as small grey tags with bars (prototype `.fz`).

## 7. Phase F4–F6: Dizem e fazem?, Faz maioria, A dois

**F4 Dizem e fazem?** (`vota-tu-claras.ts`, `playView`, ~line 295). Columns = the three lanes `diz`, `faz`, `vota` of the ledger. Each column's
top 3 is ranked by that lane (`sc[u].diz` …); «No conjunto» by `sc[u].pts`. D4: a column fills only once its round is turned. The round in play
gets the dark frame (`.now`), later rounds are dashed (`.wait`). Use the column labels Dizem · Propõem · Votam (the game's own `.ac-seg`
labels, if they differ: use the game's).

**F5 Faz maioria** (`vota-tu-maioria.ts`, `agendaView`, ~line 65). D2: board in the agenda step only. The order comes from the score its end
screen uses (read `maioria.ts`). Majority = the closest units, in order, until the seats reach 116 (the prototype's `cut` loop). Draw with
`majorityHemicycle(sortedUnits.map(u => ({ code, seats, color, on: inMajority, fresh: joinedThisAnswer })), label)`. Under it: the big seat total
and the legend «PSD 89 + CH 60» (prototype `.lg`). The tick label «116 · maioria» is a `<text>` next to `line.maj`: add it in `hemicycle.ts`
behind an option, so the existing callers do not change (the test `tools/test/vota-tu-prometem.test.mjs` must still pass).

**F6 A dois** (`vota-tu-dois.ts`, the table step `mesa`). Top row = `.dm-ag` restyled as squares (D3). Rankings per person:
`ds.closestOf` gives only the closest. If `dois.ts` has a per-party score, use it for each person's own items; if not, use `scoring.scoreOf(UNITS, answersOfPerson)`.
**Check first that this is the same basis as the end screen's `ac` / `bc`** (rule 5). Strong lines = `jc.codes` (closest to both) when there
are 3 or fewer. A person's hidden answer stays hidden: the board updates only after **both** answered a law (`D.A[0][i]` and `D.A[1][i]` set).

## 8. Phase F7: check and document

1. `npm test` and `npx ng build`: both pass. If `ng serve` is running, **restart it** (new file `quadro.ts`; a running server can miss new files).
2. Look at each of the 5 games with the dev server, phone width 390 and PC 1280, at 0, 3 and 6 answers. Take one screenshot per game per
   width, look at it and check: no sideways scroll, nothing cut, the board moves after an answer, no names before the 3rd answer or in a blind round.
   (No test agents and no full smoke run: the owner tests themself.)
3. **Docs, in the same work** (owner rule):
   - `docs/design.md` §13.1, line 1002 («Live progress (11-12-2026) …»): rewrite it as «O teu quadro» with one line per game (board, class
     names, when names show, the blind rule, the no-arrows rule, ties). Remove the classes that no longer exist.
   - `docs/funcionalidades.md`: a new numbered entry after the highest `1.xx` (grep `^#.* 1\.` to find it): what the board shows in each game and why.
   - Grep `mini-run|fn-live|dm-ag|cg-prog` in `docs/` (including `docs/fluxos/*.html`) and fix every hit.
   - This plan: fill in the D1–D4 answers used, mark each phase done, and add a short log. When the owner accepts, move it to `docs/arquivo/`
     and delete its row in `docs/ToDo/README.md`.
4. Final report to the owner: what changed per game, the defaults used for D1–D4, test and build output, and the screenshots looked at.
   Nothing else is left open: fix cheap gaps before reporting.

---

## 9. Ready prompt (paste into the new session)

> Read `c:/repos/relator/docs/ToDo/plano-quadro-jogos.md` and build it, phase by phase (F1 → F7). Open and read
> `docs/prototipos/progresso-jogos-2026-12-11-4.html` first: it is the approved design. Use the D1–D4 answers written in the plan, or the
> defaults where none is written. Main session only, Sonnet, no sub-agents, no testers. Work on master, do not commit, do not touch
> uncommitted work you did not write. After each phase run `npm test` and `npx ng build` in `web/`, and post one status line.
