# Plano: o cofre em três partes + o teu distrito na página inicial

Written 29-12-2026 with the owner, after a 5-tester review of all 17 cofre analyses (testers kept 15 in some form; the problem
was walls of text, not content) and research on what readers need (TheyWorkForYou: own MP + alerts first; FFMS 2025:
distrust and "my vote changes nothing"). Rule from the owner: **simplicity is king** — fast, simple, elegant, efficient.

## Decisions

- **Three parts, each for one audience.**
  1. **Público** — bonito e simples: the party dossier, 8 lines, one number each, on the party page (not a separate section).
  2. **Interno** — the lab: deep analyses, factos, findings, AI checks, in `dossie/`. Never shipped.
  3. **Vota tu** — «Esquerda ou direita?»: the 18 everyday value questions (today «E tu?» in the cofre).
- **Automation is strictest on the public part** (stale public numbers are worse than none; "not automated = not finished").
  The lab may stay partly by hand: its written findings are judgements.
- **Neutrality of the left/right test:** parties are placed by the outside expert survey only (Chapel Hill 2024, already in
  the code), never by our hand reading of how each party would answer (`PANS` goes).
- **«Para mim» was dropped** (owner: too much information). The district goes on the home page instead, simple, with «Seguir».
- The election block waits for a source of election dates (none is near: legislativas due 2029 unless called early).

## Steps

| # | What | Where | Size | State |
|---|---|---|---|---|
| 1a | **O teu distrito** on the home page: a district picker on the hemicycle (its seats light up), the deputies elected there with party tags, each linking to their page. Choice kept on this device only | `features/home/` | 1 session | Built 29-12-2026 (`home-distrito.component.ts`), committed 52286f87 |
| 1b | **Seguir deputados**: kind `deputado` in the app (`follow-rules.ts`), events per deputy from data already compared daily (new initiatives they sign, votes where they broke ranks), digest lines in the Worker (`digest.mjs`); «Seguir os deputados de X» on the home block and «Seguir» on `/deputado/:id`. Political consent as for parties (plano-seguir-email.md Q2 planned this) | app + `tools/lib/events.mjs` + `worker/` | 1 session | Built 29-12-2026: kind `deputado` (app, /seguir, deputy page button), events `deps` + day `deputies`, digest lines; tests 811/811, committed 52286f87. Dissent lines later |
| 2 | **A seguir no Parlamento**: the next plenary sittings and their bills, from the official «Agenda Parlamentar» (a new source: it was not in the data) | home, `tools/ordem-do-dia.mjs` | ½ session | Built 29-12-2026: `ordem-do-dia.json` (daily step, tests), `vp-home-agenda`; build green |
| 3 | **Público: o dossiê do partido.** 8 lines (below), one number + a dot strip (where the party sits among all); tap a line → all parties, one row each. One small `cofre.json` | `/partido/:slug` | 2 sessions | Built 30-12-2026: `dossie/tools/cofre/publico.mjs` → `cofre.json` (15 KB, published daily since step 4), `vp-party-dossie` «Em 8 perguntas» on the party page (no block without the file); build green |
| 4 | **Automation of 3**: the daily data job runs the counting scripts; the nightly Opus job labels only new bills (side, promise match); `verifica` gates publishing | data job | 1–2 sessions | Built 30-12-2026: daily step `tools/cofre.mjs` (needs votes + deputies-activity) reruns pivo, gaveta, temas, rumo, lobby on a temporary copy of `dossie/.work/cofre`, then `publico.mjs`; gate `publico-gate.mjs` (tested) refuses odd files; XV/XVI downloaded once and cached (`cofre-old-legislatures-v1`). AI lines say «lida por IA até …»; the AI job for new cases is not wired yet (step 6 flags them) |
| 5 | **Vota tu: «Esquerda ou direita?»** — 18 questions → your side and what it means; parties placed by the survey only | Vota tu doors | 1 session | Built 30-12-2026: `/vota-tu/esquerda-ou-direita` (`lado.component.ts`, rules `lado-rules.ts`, tested), a line under «Antes de decidir» in the hub; the 18 questions one at a time, result in words + a map with parties by Chapel Hill 2024 only (no «nearest party» verdict, no PANS) |
| 6 | **Interno**: `dossie/` keeps everything deep; a weekly run flags what changed (a new U-turn, a new deciding vote) as finding candidates | `dossie/`, weekly | 1 session | Built 30-12-2026: `dossie/tools/cofre/semana.mjs` → `docs/cofre/semana.md` (new deciding votes, U-turns waiting for the AI check, votes after the last AI reading; snapshot moves weekly); part of `build.mjs`; its one-line summary is printed by the daily step for the job log |

Order: 1a, 1b, 2 are independent. 3 → 4 → 6 in that order (no public number before it updates by itself). 5 any time.

## The 8 public lines (from the 17 analyses)

| Line | Built from |
|---|---|
| Para que lado puxa? | 1 (sides on dividing lines) + 14 (topics) |
| Cumpre o que promete? | 4 (promise vs vote) + 5 (promise became law) |
| Quanto manda? | 7 (deciding vote, whom the Government needed) |
| Muda com a cadeira? | 8 (government vs opposition) + 9 (U-turns) |
| As propostas passam? | 11 (own bills; share that only recommend) |
| Vota a ideia ou o autor? | 6 (same idea, other author) |
| Para onde quer o dinheiro? | 16 (budget amendments in euros, what passed) |
| Quem lhe escreve? | 15 (who sends opinions; votes as they asked) |

Moves out: 2 (E tu) → Vota tu (step 5); 3 is the screen itself; 17 (factos) stays in the lab. Dropped: 10, 12, 13.
Every line: same order and same template for every party (testers flagged a hand-picked lead line as bias).
