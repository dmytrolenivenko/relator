# Vota tu games: red lines as points, and the round-2 fixes

Written 2026-11-23, after two panel rounds of the five hub games (Funil, Cartas, Às cegas, Caso aberto, Diz e faz) in the real app.
History and panel results: `plano-percurso-pontos.md` §6e; what is built: `funcionalidades.md` 1.55–1.56.
Read this file top to bottom, then work the phases in order. One phase at a time; tests and `tsc` green after each.

---

## Status (2026-11-23, later the same day)

**Built:** §1a, §1b, §1d, §2, §3, §4, §5 and most of §6 (see `funcionalidades.md` 1.57). **Open:** §1c (Diz e faz act-2 cut: needs the owner's choice), §6 theme misfiling (needs the programme cards rebuilt with a tighter `HOUSING`), §6 «Ficaram de fora» (not reproduced), §6 Diz «Faz» on the shared ledger, §8 panel round 3. Nothing committed.

## 0. Where things stand (start here)

**Nothing of the 2026-11-23 work is committed.** `git status` shows it. Do not commit unless the owner asks.

Already built and tested (605 tests pass, `npx tsc --noEmit -p tsconfig.app.json` in `web/` is clean):

| What | Where |
|---|---|
| One point system: author counts its law ×3 (`AUTHOR_WEIGHT`), every other party ×1; voted like you 2, abstained 1, other way 0; the reader's «Abstenho-me» and «Não sei» count nothing | `scoring.ts` (`ptsOne`, `scoreOf(…, authorOf)`, `finalWins(…, authorOf)`), `vota-tu-shared.ts` (`authorOf`, `POINTS_RULE`) |
| One seen list for every game (`relator.votaTu.seen`, `S.SEEN`, `S.markSeen`) | shared; Às cegas `draw()`/`freshB`; Caso aberto `saveSeen`/`start`; Diz e faz `seenIds`/`markSeen` (maps iniId ↔ law id); Funil marks its red-line laws |
| Funil red lines and final balanced on the parties in play | `scoring.ts` `DeckEnv.only`, `mostBalancing(…, only)`; `vota-tu-funil.ts` `startLines`, `nextFinalItem` |
| The «short text» pool cut applied (it was ignored); too-long texts out | `vota-tu-data.ts` `buildVotaTuData`; `plain-title.ts` `isPlayable` |
| REGIONAL also catches «Madeira-continente», «continuidade territorial» | `vota-tu-data.ts` |
| Life cards only, no «Escolher por tema», no emoji | `vota-tu-shared.ts` `lifePicker`, `whyChip`; `vota-tu-percurso.ts` result rows |
| «Por pouco» / «a 5 pontos ou menos» / «ficou quase igual» | Funil result, Cartas «Porquê», Diz e faz `headline` |
| Caso aberto: «De quem querias mais propostas?», judged by share; a clue never leaves < 2 suspects | `quem.ts` `closingOf`, `eliminated`; `vota-tu-quem.ts` |
| Test harness prints closed folds as `▸ title` only | `.jogos-proto/play/pt-server.mjs` |

**Other session:** a second Claude session has been editing `scoring.ts`, `vota-tu-shared.ts`, `vota-tu-diz.ts`, `vota-tu-quem.ts`, `vota-tu-cartas.ts`, `vota-tu-cegas.ts`, `vota-tu-data.ts`, `vota-tu-hub.ts`, `defendem.json`. The owner said to go ahead in them. Before editing, `git diff` the file and keep their changes.

**Hard rules (unchanged):** programme quotes word for word; law/card texts are not rewritten (the AI packages own them); neutral, no party ranked good/bad; no emoji; docs updated in the same work (`docs/funcionalidades.md`, this plan, `docs/fluxos/*.html` if a flow changes); every plan in `docs/ToDo` + README index.

---

## 1. The decision: a red line costs points, it never cuts (owner, 2026-11-23)

**Why.** Both rounds showed the red lines «fucking the system»: one crossed line removes a party outright, so a different card draw swaps the whole field (Pedro: same answers, funnel CH/IL/AD one sitting, L/BE the next); big parties disappear before the final (Mika: AD, CH, PS, IL all gone, PAN wins; Magdalena: PS cut at stage 1 in round 1); and a party that almost never votes against (JPP, 5% of laws) survives every «tem de passar» line and wins by default (Pedro: «Só JPP não cruzou nenhuma»).

**The rule.**
- Each red line the reader marks («tem de passar» / «não pode passar») costs **−3 points** (`W_LINE = 3`, the same weight as an author) to every candidacy that voted the opposite way. A two-group candidacy pays its share (AD: −1.5 when only one of PSD/CDS-PP crossed, `scoring.crossShare`). Abstention, absence or no position: no cost (unchanged).
- A red line **gives nothing** to those who voted the reader's way: it is a veto, not a bonus. (If the owner wants symmetry, +1 to those who voted the reader's way; default: no.)
- Nobody is cut by a line. The field is cut only by **points**, the same total every other step uses.
- Rule sentence (one, shared, next to `POINTS_RULE`): «Cada linha vermelha custa 3 pontos a quem votou ao contrário de ti. Ninguém sai por uma linha: saem os que têm menos pontos.»

### 1a. Funil (`vota-tu-funil.ts`)

Today: cards (% of possible points) → top 5 «funil» → red lines: only those who crossed the fewest go on (`scoring.survivors`, `F.fin = F.top.filter(p => crosses(p) === least)`, ~line 519) → final best-of-5 among them → winner.

New:
1. **One running total in points**, not %. Card points on the ±1 scale: `net = s − m/2` from `scoreOf` (author ×3 already in), i.e. +1 like you, 0 abstained, −1 against, ×3 for the author. Show signed points (`percurso-pontos.signed`).
2. Red lines: mark 3 (up to 5), as now. Each crossed line: −3 on the total, shown on the line card («CH −3, PS −3») and in the funnel bar.
3. **Finalists = the top 3 by total after the lines** (ties with the 3rd all go; at least 2). Nobody leaves «por uma linha».
4. Final: same cards (laws that split the finalists, balanced on them, author ×3), points added to the same total. Winner = highest total. «Por pouco» when within 3.
5. The result says where each finalist's points came from: «cartas +7 · linhas −3 · final +4».
6. Remove/replace: `scoring.survivors`, `crosses(p) === least` cuts, texts «Vão à final os que cruzaram menos», «Só X não cruzou nenhuma», «Sem uma das tuas linhas vermelhas, seguiam…» (becomes «Sem a linha N, CH teria mais 3 pontos»), `RULE_LINES`, `RULE_FINAL`.
7. The funnel's «Ficaram de fora N» bug (lists N−1 names, Mika and Pedro): fix while rewriting the bar (~line 133–150).

### 1b. «O teu percurso» (`vota-tu-percurso.ts`, `percurso-rules.ts`, `percurso-pontos.ts`)

Today: act 5 «Linhas vermelhas» cuts to `finalistsFor(n)` by **lines crossed first, points second** (`rules.finalistsByLines`, called in `finalistsNow`, cut in `next()` ~line 578).

New:
- A crossed line is an entry in the ledger: `percurso-pontos.ledger` gets a fourth proof `'linha'` (or the lines go into `vota`), `−W_LINE × crossShare`. `Pts` gains `linha: number`.
- Finalists after act 5 = top `finalistsFor(n)` **by total points** (lines included). `finalistsByLines` → `finalistsByPoints` (or drop it and use `keyOf`).
- Every text that says a party left «porque votou contra N linhas tuas» says the points instead: `cutTo(…, 'linhas', …)` reason → «as linhas custaram-lhe −6; ficou com menos pontos».
- «Os números», «Porque ganhou», the podium rows (~lines 392, 1013, 1071, 1151, 1173, 1188): show `linhas −3` as a ledger line, not a gate. `RULE_LINHAS` text.
- SAVE_VERSION 8 → 9 (the saved state's meaning changes).

### 1c. Diz e faz: the same kind of cut (`vota-tu-diz.ts`, `ideias/ideias-scoring.ts`)

Act 1 keeps only the 4 best-applauded parties for act 2 (`dz.finalistsOf`, ~line 112). Magdalena: PS judged on 3 phrases while others got act 2 too. Recommend: every party in play gets act-2 bills (fewer per party if many play), or the table says «não chegou às propostas» **and** ranks only on what was measured for all. Owner to choose; default: all play act 2, 2 bills each with 5+ parties.

### 1d. Tests

- `tools/test/vota-tu-scoring.test.mjs`: new `linePenalty(lines, party)` (−3 per crossed line, AD share), no survivors-cut test; `finalState` with totals.
- `tools/test/vota-tu-percurso-rules.test.mjs`: `finalistsByPoints`; a party with most points but 2 crossed lines can still be a finalist if its total stays top.
- `tools/test/vota-tu-pontos.test.mjs`: ledger with `linha`.
- `tools/test/vota-tu-fair.test.mjs`: add «a player who marks 3 random red lines: no candidacy wins the Funil more than 27%» and «JPP/PAN do not win more than their share when the reader says concordo to everything».

---

## 2. Show the author ×3 everywhere a point is explained (round 2: «PAN +2» but the total jumped 6; «PAN 100% with 1 contra»)

The maths is right since the one point system, but players cannot trace it, and trust dropped.

- Cartas «+n» over the piles (`vota-tu-cartas.ts` `piles()`, `plus`): already multiplies; add the reason on the card back: «PAN +6 (propôs a lei: conta 3 vezes)».
- Funil «Pontos desta carta» in the final (search `Pontos desta carta`): `+2 × 3 = +6 (propôs)`.
- Funil result «Pontos na final, nas N cartas… (máximo M)»: `maxPts` must include the ×3 (today `2 × cards`): max = Σ over answered cards of 2 × (3 if the finalist wrote it else 1), per finalist; or drop «máximo» and show the per-source breakdown (§1a.5).
- Cartas hand rows `facts(p)` («7 a favor · 0 abst. · 1 contra nestas 8») and the «Porquê» line («votou como tu em 6 de 8»): add «propôs 2 delas (contam 3 vezes)». Check the «6 de 8 vs 7 a favor» mismatch Pedro saw: `lead` counts `pts === 2` (now null for the reader's «Abstenho-me», and a two-group AD only counts 2 when both groups agree) vs `facts` counting group positions — make both count the same thing.
- Shared helper: `S.pointsWhy(law, party, answer)` → «+1», «−1 · propôs: ×3», used by all three.

## 3. Repeats by subject, across games (round 2: rent freeze ×3 in one sitting; dentists, butane €20, funeral allowance ×3)

Exact laws no longer repeat (except where §0's Diz id fix was not yet live). The same SUBJECT comes back as another party's bill.

- Extend `familias.ts` with `similar(a, b)`: titles (and `cardText` when loaded? no, titles only, pure) sharing ≥ 3 meaningful words (`titleWords`), any day, any committee. Keep `familiesOf` (same day) as is.
- Shared: `seenLike(l)` = `S.SEEN.has(l.id)` or a seen law is `similar`. Use it wherever `unseenFirst` / `S.SEEN` is used (shared `balanced`, `nextCard`, `dealCards`, Cartas «Um de cada tema», Às cegas `deckOf`, Caso aberto `dealCase(seen)`, Diz e faz act 2 `skip`). A preference, never a filter (fall back to all).
- Inside one game: Caso aberto must not deal 2 bills of one family in a case (Jessica: 3 funeral-allowance bills; Magdalena: 3 Lusa); Às cegas must not pair two of one family against each other (Mika: two helmet bills starting with the same words). Use `familiesOf` + `similar`.
- Test: `vota-tu-familias.test.mjs`: the funeral-allowance bills, the rent-freeze bills, the dentist-career bills are `similar`; two unrelated tax bills are not.

## 4. Às cegas (`vota-tu-cegas.ts`)

- End screen: **top 3 authors with their wins** («CH 4 · IL 3 · AD 2»), not one champion (Jimmy, Mika). Keep the champion reveal as the moment, add the table under it.
- «Saíram» → «Eliminados» (Jimmy read it as «came out on top»).
- «Governo» as an author: say on the start screen «O Governo joga como autor das suas propostas» and in the count «9 partidos e o Governo» (Jessica, Mika: «10 autores» with 9 parties).
- Thin pools: when an author has only 1 law in the reader's themes, it says so on the bracket («1 lei nos teus temas»), so a one-law exit is read as such (Jimmy: every right-wing author out with 1 law).
- No near-twin pairs (§3).

## 5. Caso aberto (`vota-tu-quem.ts`)

- Hide «X de Y querias» on the accusation buttons until after the accusation (Jimmy: the answer is on the button, a free +3). Show the counts on the verdict screen.
- When everything was wanted (or the top share ties), say it on the accusation screen: «Querias todas: qualquer acusação entre X, Y e Z está certa.» (Magdalena, Jessica).
- «Ainda está a caminho · votada a 16 out.» reads as a contradiction: for a bill past its first vote but not final, say «Aprovada na generalidade; ainda não é lei» (`outWord`).
- No two bills of one family in one case (§3).
- State survives a reload (sessionStorage, like Diz e faz `save()/resume()`).

## 6. Smaller fixes from the two rounds

- Funil «Ficaram de fora 4» with 3 names (§1a.7).
- PSD and CDS-PP listed separately in «Votaram como tu» where the field shows AD (Jessica, Pedro): use units (`S.unitOf`) in that line (`backFace`/`surpriseLine` in shared).
- Diz e faz theme misfiling: telecoms and merchant navy under Habitação, animal sales under Economia (Jimmy, both rounds). The theme of an act comes from its committee via `subOfCommittee` (diz line ~50) or from `ideias-frases.json` for sentences: find which, fix the mapping or the data rule (not the texts).
- Diz e faz: the next duel auto-advances after ~2 s (Magdalena: needs a «Seguinte» button).
- Funil «Back» wipes the game (Mika): save state like Diz e faz.
- Diz e faz uses its own (pontos+1)÷(em jogo+2) rule (Pedro). Decide with §1c whether its «Faz» side moves to the shared ledger (author ×3 is moot there: every act-2 bill is the party's own).

---

## 7. Order of work (cheap and steady, no agents for building)

1. §2 (show ×3) — small, restores trust, no rule change.
2. §1a Funil red lines as points (+ §6 «Ficaram de fora»), tests §1d.
3. §1b Percurso red lines as points, SAVE_VERSION 9, tests.
4. §3 subject repeats (`familias.similar`, `seenLike`), tests.
5. §4 Às cegas, §5 Caso aberto, §6 rest.
6. §1c Diz e faz act-2 cut, after asking the owner.
7. Docs: `funcionalidades.md` new row 1.57; this file (mark done); `plano-percurso-pontos.md` §6e pointer; `docs/fluxos/*.html` for the Funil and Percurso flows (red lines no longer cut).
8. Panel round 3 (§8).

## 8. Panel round 3: how to run it

- Start `ng serve --port 4300` in `web/` (port 4200 is another app on this machine), then `APP=http://localhost:4300 node .jogos-proto/play/pt-server.mjs` (port 4500).
- Testers: mika, jessica, jimmy, magdalena, pedro — `model: sonnet`, `effort: medium`. Same assignment as rounds 1–2 (each game played 3 times): mika funil·cartas·cegas; jessica cartas·cegas·quem; jimmy cegas·quem·diz; magdalena quem·diz·funil; pedro diz·funil·cartas. Add Percurso for two of them once §1b is built.
- Brief: copy round 2's (scratchpad is temporary; the essentials: one curl per decision, read every card, `▸` = closed fold, report per game: field, top 3, PASS/FAIL vs expected, better/same/worse than round 2, repeats by words, untraceable numbers, scores, top 3 fixes).
- **Do not edit any app file while the testers play.** `ng serve` rebuilds and reloads every open page: in round 2 three games were reset mid-play by a fix made during the run.
- Expected results: Jimmy right (IL/AD/CH, never PCP/BE/L top 3); Jessica left (BE/L/PCP/PS, never CH/IL top); Magdalena PS first, then PCP/L/BE, never CH/IL top 3, AD not above PS; Mika a spread (not only CH+IL nor only PCP+BE); Pedro unknown (recorded, not judged; check it is a mix and traceable).
