# Programas eleitorais → propostas verificadas

Turns a party's election programme (the official PDF) into a list of its proposals, each with the party's own words
word for word and the PDF page. Output: one file per party in `tools/frozen/programas/<PARTY>.json`. Programmes do not
change after an election, so this runs **by hand, once per election**, not in the daily pipeline (`tools/run.mjs`
replaces `web/public/data/` on every run and would delete anything it did not write).

Done: **IL** (629 proposals), **PCP** (605), **PAN** (1,304), **PS** (1,392), **L** (1,712), **BE** (884), **CH** (991), **AD** (1,217; PSD + CDS-PP), 2026-11-13/14. All eight files done. JPP has no national programme. **ADN** (302, 2026-11-17) is a ninth file: it won no seat in 2025 (1.29%), so it is frozen for other features and `game-cards.mjs` leaves it out (`NOT_IN_GAMES`). The 11 parties that ran in 2025 without a seat are the rest of the picture; only ADN has been done. Where each PDF comes from: `sources.json`.

## What readers see (rule)
The quote is the text a page shows: the party's words, word for word, with «pág. N» linking to `#page=N` of the PDF.
The summary is made by AI and is only a short label above the quote and a search aid, marked «Resumido com IA». It never
stands alone as "what the party proposes". Reason: a 16-word summary of a 40-word quote has to drop words; under strict
review about 85% are fully faithful (IL: 12 of 80 sampled were not), while the quotes are checked by code at 100%.

## Steps (per party; workdir = .tmp-programas/work/<PARTY>)
1. **Source.** Download the PDF from the party's own site (or an archived copy of it, e.g. web.archive.org) and record it
   in `sources.json`. A copy on another site can be a different revision (Livre's differed by one word).
2. **Segments.** A bullet item gets a `lead` (the paragraph before its list) only when that paragraph ends with a colon; a
   programme of bullets under section headings (ADN) otherwise gave each item a slogan or a page footer as its lead.
   `node tools/programas/segment.mjs <PARTY> <pdf> <workdir>` (run `npm install` in this folder once;
   needs `pdftotext`, which ships with Git for Windows). pdf.js gives each piece of text with position and font size:
   headings are lines clearly bigger than the body; running headers repeat on ≥30% of pages; **columns** are found per
   page from where text starts (1, 2 or 3); the **reading order** of a multi-column page is the PDF's own or by position,
   whichever xpdf's independent reading of that page agrees with more; **split words** («profi ssionais», «traba-lho»)
   are joined only when that reading has the joined word and not the pieces, and never a real compound («manter-se»).
   Check: `node tools/programas/textcheck.mjs <PARTY> <workdir> <pdf>`. Words / word pairs absent from xpdf's
   reading must stay under 0.3% / 1.5% (all eight programmes pass, 2026-11-14).
3. **Batches.** `node tools/programas/batches.mjs <PARTY> <workdir>`: ~9,000 words a batch, plus the 10-page sample
   for the blind agreement run.
4. **Decide.** One Claude Sonnet agent per batch with `PROMPT.md` → `out-<k>.json` (one decision per segment), and one
   more on `agree-input.json` that sees nothing else → `agree-out.json`.
5. **Code checks.** `node tools/programas/verify.mjs <PARTY> <workdir>`: every segment decided; every quote part of its own
   segment (stored with the PDF text's own characters; a quote that differs only in spacing/punctuation is re-anchored
   by its letters); figures, sub-themes, duplicates, `repetido` sources, hedges; blind agreement and kappa.
6. **Fix pass.** `node tools/programas/followup.mjs prepare <PARTY> <workdir>` → one agent with `FIX.md` →
   `fix-out.json` → `followup.mjs apply` → `verify.mjs` again → `followup.mjs prepare` (redraws the review sample).
7. **Sample review.** One agent with `REVIEW.md` on `review-sample.json` → `review-out.json`.
8. **Freeze.** `node tools/programas/freeze.mjs <PARTY> <workdir> <pdf>` → `tools/frozen/programas/<PARTY>.json`.
9. **Game cards** (once, after the last freeze, again only if a frozen file changes). `node tools/programas/game-cards.mjs` reads every
   frozen file → `web/public/programas/ideias-frases.json`, the quote cards first made for «Diz e faz» (retired 24 Nov 2026) and now read by the dossier of «O teu percurso» (`CARD_RULES` in the script, pinned by
   `tools/test/game-cards.test.mjs`): the party's quote word for word, 8 to 35 words, naming no party, its own or another's (capitalised name or code;
   «livre» and «chega» as everyday words do not count), a quote that starts mid-list flagged `cont` so the card shows «…» before it, one theme
   per phrase (a two-theme one goes to the theme the party has fewer in). It prints cards per party and theme. **«Diz e faz» quote rules (16 Nov 2026, plan «Máscaras Fora» §10.1; `playBlock`, each pinned in `game-cards.test.mjs`):** a card that may be dealt in a duel carries `play: 1`: a whole sentence (not `cont`), 8 to 22 words, none that needs its paragraph (`NEEDS_PARAGRAPH`: «Estes», «Esta medida», «Os mesmos», «Para isso», «Neste sentido», a bare connective or preposition, a relative pronoun, a loose gerund, a year at the start, a modal that points back («Poderá ponderar-se…»), «acima referido»), no PDF hyphen (`pdfHyphen`: «propi-», «maus- -tratos»), two measures not run together (`runsOn`), not cut short (`danglingEnd`). **Rule B:** a list item (`cont: 1`, starts in lowercase) is dealable too when `listItemOpens` says it stands alone (article, indefinite, infinitive or deverbal noun first; no connective, preposition, gerund or demonstrative first; no «respetivo/deste/mesmo/seu/sua/-lhe» inside, `listPointsBack`) and it passes every other rule above, ending on an adverb in -mente included; it carries `play: 1, list: 1` and the card shows its first letter capitalised (display only, `vota-tu-diz.ts` `qt`; no «…»); its stored text is never edited. **Rule D:** `themes[]` in the file carries `min` (dealable quotes of the thinnest candidacy), `playing` (candidacies with at least `PLAY_MIN_PER_THEME` = 6), `sitsOut` (the ones with fewer) and `offered` (`playing` ≥ `PLAY_MIN_CANDIDACIES` = 5): a thin candidacy sits out that theme's duels without losing for it (the game's `pickDuels` rings only those that play). Only offered themes are on the game's cover. The same hyphen (`pdfHyphen`, a letter, a hyphen and a space: «nº- 73-A» too) and run-on rules also drop the card from the file (`broken`). 16 Nov 2026: 4,079 of 7,506 cards are dealable (769 list items), 13 of 14 themes offered (not Defesa, 4 playing); the PCP, whose programme is lists, now keeps 270 (88 before) and sits out only Reforma do Estado. 7,751 cards on 14 Nov 2026,
   at least 6 per party and theme (14 game themes: «Infraestruturas e habitação» splits into Habitação, by housing words, and Transportes e infraestruturas). Words split by the PDF extraction («pú-blicos»: its halves joined are a word written elsewhere, the hyphenated form is not) and phrases with an unclosed bracket or quote are dropped. Not in `run.mjs` (a programme does not change after an election).

10. **«O que defendem os partidos»** (again after any frozen file, `defendem-topics.mjs` or `defendem-hot.mjs` changes; `defendem-hot.mjs` holds the five hot subjects: word-stems per topic, a `core` catch-all and the bill-title words `acts`/`actsNot` that the page uses for the heat of the board; after editing a stem, print the words it matched and read them, as the false positives listed in `tools/test/defendem-hot.test.mjs` were found). `node tools/programas/defendem-data.mjs` reads every frozen file (ADN too) → `web/public/programas/defendem.json`: each proposal with its quote, page, themes, the **topics** it falls in (fixed word-stem lists per theme in `defendem-topics.mjs`, no AI; a topic may carry a 4th `not` regex that fences it out, like the hot topics) and, when its first word says so, `s: mantem` («manter», «continuar», «preservar», «conservar») or `s: recusa` («não» + verb, «rejeitar», «recusar», «opor-se»), and `b: 1` when a quote can be shown without its party (it fed the game «Às cegas» of /o-que-defendem, removed 23 Nov 2026; no page reads it now) (`blindOk`: `playBlock` of `game-cards.mjs`, no party named, no word split by the PDF). Test: `tools/test/defendem-data.test.mjs` (the file equals what the builder makes now; every quote is the frozen one). Not in `run.mjs`.

## Results so far
| Party | Proposals | Blind agreement | Summaries not fully faithful (sample) |
|---|---|---|---|
| IL | 629 | 91%, kappa 0.82 | 12 of 80 (half sampled before the fix pass) |
| PCP | 605 | 93.5%, kappa 0.87 | 4 of 40 |
| PAN | 1,304 | 89%, kappa 0.70 | 3 of 40 |
| PS | 1,392 | 98.8%, kappa 0.97 | 0 of 40 |
| L | 1,712 | 96.7%, kappa 0.91 | 4 of 40 |
| BE | 884 | 94.1%, kappa 0.88 | 3 of 40 |
| CH | 991 | 86.7%, kappa 0.73 | 3 of 40 |
| AD | 1,217 | 91.7%, kappa 0.75 | 2 of 40 |
| ADN | 302 | 97.2%, kappa 0.94 | 1 of 40 (after the fix pass; 1 of 40 in the first sample too) |

The counts are not comparable between parties as a measure of anything: PAN writes in lists of short measures, IL in
paragraphs. Never show them as «who proposes more».

## Sub-themes
The 13 sub-themes of `web/src/app/core/site/themes.ts` (`THEME_SUBS`, one per parliamentary committee), plus `sem-tema`. So a
proposal lands on the same `/tema/:key` as that committee's bills, votes and budget.

## Cost (IL, 139 pages, ~63,000 words)
About 14 Sonnet agents and ~1.5 M tokens including the fix pass and two reviews; ~10 minutes of wall time. The fixes
found on IL are now rules in `PROMPT.md` and checks in `verify.mjs`, so later parties should need fewer.
