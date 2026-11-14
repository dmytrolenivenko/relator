# Continue: election programmes → verified proposals (PS, L, BE, CH, AD)

Handover written 2026-11-14 for a new Claude Code session in `C:\repos\relator`. Read this file whole before doing
anything. It holds every decision, prompt, command, check and pitfall needed to finish the work at the same quality.
Nothing here needs to be re-decided or re-researched.

---

## 1. What this is

Relator.pt shows what each Portuguese party stands for: its **2025 election programme**, quoted word for word with the
PDF page, side by side with what it proposed in Parliament. Two pages use it: «O que defendem os partidos»
(`/o-que-defendem`) and the game «Diz e faz» (`/vota-tu/ideias`). Both still run on invented demo data
(`web/public/demo/ideias-demo.json`).

This work turns each party's programme PDF into **one JSON file of verified proposals**:
`tools/frozen/programas/<PARTY>.json`. Each entry has the party's **quote** (word for word, checked by code), its
**PDF page**, an **AI summary** (label only), 1–2 **sub-themes**, the **kind** (`medida`/`objetivo`) and the
**figures** in it. Once all eight files exist, the pages and other features are built on top of them.

## 2. State at handover

| Party | File | Proposals | Status |
|---|---|---|---|
| IL — Iniciativa Liberal | `IL.json` | 629 | ✅ done |
| PCP — Partido Comunista Português | `PCP.json` | 605 | ✅ done |
| PAN — Pessoas-Animais-Natureza | `PAN.json` | 1,304 | ✅ done |
| PS — Partido Socialista | `PS.json` | 1,392 | ✅ done (blind 98.8%, kappa 0.97; review 0/40 unfaithful) |
| L — LIVRE | `L.json` | 1,712 | ✅ done (blind 96.7%, kappa 0.91; review 4/40 unfaithful) |
| BE — Bloco de Esquerda | `BE.json` | 884 | ✅ done (blind 94.1%, kappa 0.88; review 3/40 unfaithful) |
| CH — CHEGA | `CH.json` | 991 | ✅ done (blind 86.7%, kappa 0.73; review 3/40 unfaithful) |
| AD — PSD + CDS-PP | `AD.json` | 1,217 | ✅ done (blind 91.7%, kappa 0.75; review 2/40 unfaithful) |
| JPP — Juntos pelo Povo | none | — | ❌ no national programme exists: no file |

**Order to run: PS → L → BE → CH → AD, one party at a time** (the user's instruction). Finish a party completely
(freeze + docs) before starting the next.

For every remaining party, `.tmp-programas/work/<PARTY>/` already holds `segments.json`, `batch-*.json` and
`agree-input.json`, built with the final segmenter on 2026-11-14. All five passed the text check
(`textcheck.mjs`, see §6.1): PS 0% / 0%, L 0% / 0.01%, BE 0.08% / 0.91%, CH 0.07% / 0.58%, AD 0% / 0.09%
(words off / word pairs off).

Results so far, which set the quality bar:

| Party | Segments | Blind agreement | Summaries not fully faithful (sample of 40) | Sub-themes wrong |
|---|---|---|---|---|
| IL | 1,314 | 91%, kappa 0.82 | 12/80 (half sampled before the fix pass) | 0 |
| PCP | 845 | 93.5%, kappa 0.87 | 4/40 | 0 |
| PAN | 1,602 | 89%, kappa 0.70 | 3/40 | 0 |

## 3. Decisions already made (do not re-ask)

- **Models: Claude Sonnet for every agent: digest, blind run, fix pass, reviewer.** Never Opus. The user was emphatic.
- **One party at a time.** Within a party, launch all its batch agents plus its blind-agreement agent in one message (8–10 agents).
- **BE** is built from its **2024–28 programme** ("Fazer o que nunca foi feito", 275 pages), the one BE ran on in 2025.
  Its 16-page 2025 manifesto «Mudar de Vida» is not used.
- **AD**: one file `AD.json` for the coalition, with `"parties": ["PSD", "CDS-PP"]` (from `sources.json`).
- **JPP**: no file. Recorded in `sources.json`.
- **Quote first.** Pages show the party's quote as the main text; the AI summary is only a short label and a search
  aid, marked «Resumido com IA», never shown alone as "what the party proposes". This is in `RULE_DEFENDEM`
  (`web/src/app/features/defendem/defendem.ts`), `docs/funcionalidades.md` (E6) and `tools/programas/README.md`.
  So summaries do **not** need to reach 100%; ~90% faithful under strict review is the accepted level.
- **Broad aims are not proposals** (`vago`): "criar condições para um maior acesso à habitação" is not concrete
  enough to tell parties apart.
- **Sub-themes** are Relator's 13 official ones (one per parliamentary committee, `web/src/app/core/themes.ts`
  `THEME_SUBS`), plus `sem-tema`.
- **Do not commit.** The user commits. Do not touch other sessions' uncommitted changes.
- **Branch:** the work sits uncommitted on `vota-tu-card-resume`, mixed with another session's changes (Vota tu card
  text, resumos). Stay on it; do not switch, stash, reset or "clean up" files you did not write.
- **Keep `.tmp-programas/` until all eight parties are frozen.** It holds the downloaded PDFs and the prepared batches.
  It is git-ignored, so it can never be committed by accident; delete it only after the last freeze, and only if the
  user agrees.
- **This file** (`continue-party-program.md`, repo root) is a handover note: delete it when the five parties are done.

## 4. Relator rules that apply here

- No labels or scores from us (no left/right, no "best"); equal treatment of all parties; rules printed on the page.
- Quotes word for word, with the page. Never edit a quote by hand. Quotes come from the segment text, and `verify.mjs`
  stores the PDF text's own characters.
- **Never compare proposal counts between parties** ("PAN proposes more"): the count reflects writing style (lists vs paragraphs).
- Automation: everything is scripted and repeatable. The only hand-kept input is `sources.json` (no official
  register of programmes exists; that exception is known to the user).
- Docs always updated in the same work: `tools/programas/README.md`, `docs/funcionalidades.md` (E6), `tools/README.md`.

## 5. Where things are

```
tools/programas/                 ← the method (committed later by the user)
  README.md                      method, rules, results table — update after each party
  sources.json                   where each PDF comes from (URL, archive, notes) — hand-kept
  segment.mjs                    PDF → segments.json (pdf.js + xpdf cross-check)
  textcheck.mjs                  text quality vs xpdf's independent reading
  batches.mjs                    segments → batch-*.json + agree-input.json
  PROMPT.md                      digest prompt (one decision per segment)
  verify.mjs                     code checks → entries.json, rejects.json, report.json
  followup.mjs                   prepare (fix-input + review sample) / apply (merge fix pass)
  FIX.md                         fix-pass prompt
  REVIEW.md                      sample-review prompt
  freeze.mjs                     → tools/frozen/programas/<PARTY>.json
  package.json                   pdfjs-dist 4.10.38 (node_modules installed, git-ignored)
tools/frozen/programas/          ← the results: IL.json, PCP.json, PAN.json (+ the five to come)
.tmp-programas/                  ← scratch, git-ignored, never committed
  out/<file>.pdf                 the downloaded programmes (see table below)
  txt/                           xpdf text extractions (reference)
  work/<PARTY>/                  segments, batches, agent outputs, reports per party
  digest/                        the IL pilot's v1/v2 working files (history only)
```

PDF file per party (`.tmp-programas/out/`): PS → `PS.pdf`, L → `L-old.pdf` (the official 2025 programme despite the
name), BE → `BE2024.pdf`, CH → `CH-drive.pdf`, AD → `AD.pdf`.

## 6. Procedure for one party (copy exactly; replace `PS` and `Partido Socialista`)

Run commands from `C:\repos\relator` in the Bash tool (Git Bash). `W=.tmp-programas/work/PS`.

### 6.1 Check the text (code, free, 1 minute)

```bash
node tools/programas/textcheck.mjs PS .tmp-programas/work/PS .tmp-programas/out/PS.pdf
```
Bar: `wordsOffPct < 0.3` and `pairsOffPct < 1.5` → `"verdict": "ok"`. Already passed for all five; re-run only if
`segment.mjs` changed. If you ever re-segment (`node tools/programas/segment.mjs PS <pdf> <W>`), also re-run
`node tools/programas/batches.mjs PS <W>` before launching agents. Segment ids stay stable when only text repair changes.

### 6.2 Digest (8–10 Sonnet agents in ONE message)

One agent per `batch-<k>.json`, plus the blind run. Use the Agent tool with `subagent_type: general-purpose`,
`model: sonnet`. Do not set effort.

**Batch agent prompt** (exact; change k, party code, party name):
```
Read c:\repos\relator\tools\programas\PROMPT.md and follow it exactly. Input: c:\repos\relator\.tmp-programas\work\PS\batch-1.json (Partido Socialista, programme for the 2025 legislative election). Read all of it; decide on every segment. Write the JSON array to c:\repos\relator\.tmp-programas\work\PS\out-1.json with the Write tool (one element per input segment, in order). Do not edit any other file and do not run code to make quotes: copy them exactly from each segment's text. Reply with the one-line summary the prompt asks for.
```

**Blind agreement agent prompt** (exact):
```
Read c:\repos\relator\tools\programas\PROMPT.md and follow it exactly. Input: c:\repos\relator\.tmp-programas\work\PS\agree-input.json (Partido Socialista, 2025 programme; segments from 10 pages). Read all of it; decide on every segment. Write the JSON array to c:\repos\relator\.tmp-programas\work\PS\agree-out.json with the Write tool (one element per input segment, in order). Do not read any other file in that folder, do not edit any other file, and do not run code to make quotes: copy them exactly from each segment's text. Reply with the one-line summary the prompt asks for.
```

Party names to use: PS "Partido Socialista"; L "LIVRE"; BE "Bloco de Esquerda" (and say "programme 2024–2028,
which it ran on in the 2025 legislative election"); CH "CHEGA"; AD "Aliança Democrática (PSD/CDS-PP)".

Batches per party: PS 8, L 8, BE 7, CH 7, AD 9. Each agent takes 2–9 minutes. Post a short status line to the user
as each finishes (the user wants progress lines; silence reads as a hang).

When all are back, confirm every output exists and is complete:
```bash
cd /c/repos/relator/.tmp-programas/work && for f in PS/batch-*.json; do k=$(basename $f .json | sed 's/batch-//'); node -e "try{const a=require('./PS/out-$k.json'),b=require('./$f'); console.log('out-$k', a.length+'/'+b.length)}catch(e){console.log('out-$k MISSING or INVALID')}"; done
```
A missing or invalid output gets a fresh agent with the same prompt (only that batch).

### 6.3 Code checks

```bash
node tools/programas/verify.mjs PS .tmp-programas/work/PS > /dev/null
node -e "const r=require('./.tmp-programas/work/PS/report.json'); const {agreement:a,...x}=r; console.log(JSON.stringify({segments:x.segments,decided:x.decided,missing:x.missing,badDecision:x.badDecision,P:x.P,kept:x.kept,rejected:x.rejected,rejectReasons:x.rejectReasons,repetidoWithoutSource:x.repetidoWithoutSource,reAnchored:x.flags.reAnchored,loadErrors:x.loadErrors,quiet:x.pagesWithTextButNoProposal})); if(a){const{disagree,...b}=a; console.log('AGREEMENT',JSON.stringify(b)); disagree.forEach(d=>console.log('  ',d.id,d.main,'|',d.blind,'|',d.text.slice(0,90)));}"
```

| Check | Bar | If not met |
|---|---|---|
| `missing`, `badDecision`, `loadErrors` | 0 | re-run the batch that holds those ids |
| `rejected` | only `duplicate quote`, ≤ 1% | any `quote not in its segment`: look at `rejects.json`; > 2% → re-run that batch |
| `repetidoWithoutSource` | any number | the fix pass re-decides them (6.4) |
| blind agreement | ≥ 85%, kappa ≥ 0.65 | read the `disagree` list: if it is `repetido` vs P (blind run cannot see the rest of the programme) or the vago/P borderline, fine; anything else, report to the user before going on |
| `quiet` pages (text, no proposal) | inspect | expected: contents pages, introductions, diagnosis. A page whose bullets are concrete measures marked N is a problem: look at the decisions on that page |

Inspect quiet pages:
```bash
node -e "const r=require('./.tmp-programas/work/PS/report.json'); const S=require('./.tmp-programas/work/PS/segments.json'); for (const q of r.pagesWithTextButNoProposal){ const p=+q.split(' ')[0]; const ss=S.filter(x=>x.page===p); console.log(q.padEnd(10),'['+(ss[0].heading||'').slice(0,35)+']',ss.map(s=>s.text.slice(0,45)).join(' | ').slice(0,120)); }"
```

### 6.4 Fix pass (1 Sonnet agent)

```bash
node tools/programas/followup.mjs prepare PS .tmp-programas/work/PS
```
Then one agent:
```
Read c:\repos\relator\tools\programas\FIX.md (your task) and c:\repos\relator\tools\programas\PROMPT.md (the entry rules and sub-theme list). Input: c:\repos\relator\.tmp-programas\work\PS\fix-input.json (Partido Socialista, 2025 programme). Write the result to c:\repos\relator\.tmp-programas\work\PS\fix-out.json with the Write tool, in the format FIX.md gives. Do not edit any other file; do not run code to make quotes. Reply with the one-line summary FIX.md asks for.
```
Then:
```bash
node tools/programas/followup.mjs apply PS .tmp-programas/work/PS
node tools/programas/verify.mjs PS .tmp-programas/work/PS > /dev/null
node tools/programas/followup.mjs prepare PS .tmp-programas/work/PS     # redraws review-sample.json from the fixed entries
```
If the fix list is very long (> 150 rewrites), split `fix-input.json` in two and run two agents; `apply` reads
`fix-out.json`, so merge the two outputs into one file first (`decisions` and `rewrites` arrays concatenated).
The `measureNumber` flag can stay > 0 after apply: the warning is recorded before the rewrite. Check by recomputing
on the current summary if it matters.

### 6.5 Sample review (1 Sonnet agent)

```
You are a reviewer. Read c:\repos\relator\tools\programas\REVIEW.md (your instructions) and c:\repos\relator\tools\programas\PROMPT.md (the rules the entries were made with, including the sub-theme list). Review every entry in c:\repos\relator\.tmp-programas\work\PS\review-sample.json (40 entries from the Partido Socialista 2025 programme; each has its segment text, heading and lead; every quote is already verified to be word for word in its segment). Write the result JSON to c:\repos\relator\.tmp-programas\work\PS\review-out.json with the Write tool, in the format REVIEW.md gives. Do not edit any other file. Reply with one line: count of "no" per question.
```
Bar: `faithful: no` ≤ 6 of 40, `subsOk: no` ≤ 2. Worse than that: show the user the failing entries
(`review-out.json` + `review-sample.json`) and ask before freezing. Do not chase 40/40: the user explicitly does not
want validation spending beyond this (quote first makes summaries labels).

### 6.6 Freeze

```bash
node tools/programas/freeze.mjs PS .tmp-programas/work/PS .tmp-programas/out/PS.pdf
node -e "const j=require('./tools/frozen/programas/PS.json'); console.log(JSON.stringify(j.verification)); const s={}; j.entries.forEach(e=>e.subs.forEach(x=>s[x]=(s[x]??0)+1)); console.log(JSON.stringify(s));"
```
`freeze.mjs` takes the title, URL and notes from `sources.json` and computes the PDF's sha256 itself.

### 6.7 Docs and notes (same turn as the freeze)

- `tools/programas/README.md`: the "Done:" line and the "Results so far" table (proposals, blind agreement %, kappa,
  sample faithful).
- `docs/funcionalidades.md`, row **E6**, the "Done:" sentence of «Real data».
- Memory file `project_relator_defendem.md` (the "All parties run" paragraph): which parties are frozen.
- **Edit these with the Edit tool, not shell one-liners.** Backticks in a bash heredoc or `node -e` string are
  executed as commands and wrecked the README once.

Then report to the user: the party's numbers (as in the table in §2), anything unusual, and stop or continue as
they say.

## 7. Per-party notes

- **PS** (236 pages, 2,003 segments, 1,299 list items): the cleanest PDF (0% / 0%). Expect a large P share (lists).
- **L** (200 pages): the official file sits under a URL with "2019" in it. That's correct, see `sources.json`. Clean text.
- **BE** (275 pages): many tables of years ("2003 2004 …") cause the 0.91% pair noise. They are not proposals. Only 55
  list items, so mostly long paragraphs: expect more `justificacao`/`contexto`.
- **CH** (310 pages): **three columns** on many pages. The segmenter now detects them per page; text is clean
  (0.07% / 0.58%). The blind sample has only 45 segments (long paragraphs), so kappa is noisier there; judge the
  disagreements by reading them. The party site refuses downloads (403); the PDF is the Google Drive copy,
  byte-identical to the fne.pt copy.
- **AD** (277 pages, 3,663 segments, 2,195 list items): biggest; 9 batches of ~400–490 segments. Many short items,
  so outputs are long; if an agent stops early (output too long or usage limit), re-run only that batch. One programme
  for two parties.

## 8. Pitfalls met so far (and their fixes)

| Pitfall | What to do |
|---|---|
| **Usage limit** (5-hour cap) stops agents mid-run (HTTP 429). It happened once with 13 agents running. | Agents that already wrote their `out-<k>.json` are fine. Check completeness (6.2), re-run only missing batches. Running one party at a time keeps load lower. |
| Agents report "I did not verify the quotes" | Normal: they must not run code to make quotes. `verify.mjs` is the check. |
| Agents copy odd spellings from the text ("Tra balho") | Fixed in the segmenter; `verify.mjs` re-anchors by letters and stores the PDF's characters. |
| `curl` fails on the company network (exit 35) | `curl --ssl-no-revoke …`; Node: `NODE_OPTIONS=--use-system-ca`. |
| No Python on this machine | Use Node. |
| Shell one-liners with backticks or `$` | Use the Write/Edit tools for any text with backticks; `node -e` with nested quotes breaks easily. |
| `git mv -k` on an untracked file silently does nothing | Use plain `mv` for untracked files, then check the result. |
| `ng serve` does not see new files in `web/public` | Restart it. Port 4200 belongs to another app on this machine; Relator was run on 4310. |
| `tools/run.mjs` replaces `web/public/data/` whole | Never put hand-made files there (that's why the demo moved to `web/public/demo/`). |

## 9. Quality: what has to hold for every party

1. Every segment decided (`missing 0`). Nothing silently skipped.
2. Every quote is one continuous stretch of its own segment, stored with the PDF's characters. Code-checked at 100%.
3. Text quality: words off < 0.3%, pairs off < 1.5% (`textcheck.mjs`).
4. Blind agreement ≥ 85% (kappa ≥ 0.65), disagreements read and explained.
5. Fix pass run; sample review ≤ 6/40 unfaithful summaries, ≤ 2 wrong sub-themes.
6. `PROMPT.md`, `FIX.md`, `REVIEW.md`, the scripts and the thresholds **do not change between parties**: equal
   treatment. If a real defect forces a change, stop and tell the user. Every frozen party may then need a re-run, and
   that is their call.

## 10. Known limits (already accepted; do not try to fix silently)

- Summaries ~90% faithful under strict review. Accepted because of quote-first display.
- For PCP the PDF's big running title «Compromisso Eleitoral do PCP» is often the `heading`. Headings are context only.
- A hyphen inside a word whose two halves are both real words (e.g. a rare «nomeada-mente») can survive; it is
  rare and the quote still matches the PDF's text.
- The vago/P line is the main source of disagreement between runs (e.g. "rever a Constituição").

## 11. After all eight are frozen (next work, ask the user first)

- **Cross-party "ideas"**: the grid «Quem defende o quê» and «Frente a frente» group proposals of different parties
  that ask for the same thing. The frozen files do **not** have that grouping yet; it is a separate step over the
  eight files.
- Replace the demo data in both pages with the real files (quote-first display, «Resumido com IA» on summaries,
  «pág. N» linking to the PDF `#page=N`).
- Open decisions that belong to the user (from the original brief): keeping the programme URLs by hand
  (`sources.json`); the cut to 4 parties in «Diz e faz»; which sentence per party for «Nas palavras do partido»;
  renaming `/vota-tu/ideias` to `/vota-tu/diz-e-faz`.

## 12. Kick-off prompt for the new session

Paste this as the first message:

> Continue the election-programme work in C:\repos\relator. Read `continue-party-program.md` in the repo root first
> and follow it exactly: next party is PS, then L, BE, CH, AD, one at a time, Sonnet agents only, do not commit.
> Report each party's numbers when it is frozen.
