# Verifiability

**Golden rule: everything the site shows must match the official data 100%, and the reader must be able to check it, at the official source, in two clicks.**

Nothing invented, nothing interpreted, nothing embellished. This applies to the data **and to our own text**:
a sentence like "they can run in elections" is a claim; if it is not in the source, it is not written.
We only say what the source says. Where the source says nothing, we write "the source does not say".

This is not a feature. It is the condition for any feature to ship.

---

## What counts as a "fact"

All of these, without exception:

- numbers (seats, votes, percentages, counts, dates)
- names (parties, deputies, leaders, districts, committees)
- quoted text (law titles, programme promises, statements)
- symbols and images (logos)
- links to outside the site

Does not count: pure interface text ("Pick a theme", section titles, buttons).
But if our text **claims** something about the world ("have deputies in Parliament", "is a
recommendation without force of law"), that claim must be in the official source, and link to it.
Explanations of terms come from the official glossary, word for word.

## The rules

1. **Nothing is typed by hand.** Every fact comes from an official file, downloaded by a script in `tools/`.
   If there is no official source for a piece of data, it does not go in.
2. **Every fact carries its receipt.** In the JSON produced by `tools/`, a fact is `{ value, src }`, and `src` says:
   - `source`: which official file
   - `field`: which field was read
   - `rule`: which rule was applied, in plain words, whenever the value is computed and not copied
3. **Every fact shows its receipt.** On the site, next to the value there is a `fonte` button (`<vp-src>`) that opens the receipt.
4. **Every receipt points to the official site.** The **mandatory minimum** is a link to the root of the source
   (the official page of the dataset or register). It does not need to point to the exact row.
   Whenever there is an official page where the reader sees the same value (deputy biography, list of
   deputies, Tribunal Constitucional register), the receipt also has the "Ver no site oficial" link.
   Links for people and parties go to their official page.
5. **Repeated or computed values also have receipts.** A caption that repeats numbers, or an "the
   other 14" that is a subtraction, shows the arithmetic ("24 registered − 10 with deputies = 14") and the sources
   of each part. A card with several values has a single `fonte` button that lists them all.
6. **Every file has a fingerprint.** `tools/` stores the SHA-256, size and download time of
   each file. The receipt links to the official file; anyone who downloads it can check its SHA-256. We do not keep copies of the originals: the official site keeps them. If it replaces a file, the fingerprint shows the version changed.
7. **The rules are public.** The `/dados` page lists all sources. Each value's rule is in the
   receipt itself and in the code.
8. **Official data with errors stays as it is.** We do not "fix" names, capitalisation or values by hand.
   If normalisation is needed (e.g. `PPD/PSD` ↔ `PSD`), it is done by a rule in the script, and the rule is written down.
9. **When in doubt, don't show it.** A code without an official legend (e.g. attendance codes `ME`, `QVJ`)
   is not shown to the public until we have the legend from the source. One exception: when the official
   page shows readers the same code (e.g. "Autor: PAR" on the initiative page), we show it exactly as
   written, never expanded, and the receipt says the file has no legend. A code the official pages
   only show in expanded form (e.g. `CGP`, shown as "Coordenador GP") stays hidden: the expansion would be ours.
10. **Fail loudly.** If an official file changes format and the script cannot read all of it, the script
   stops with an error. It never publishes partial data silently.

## The reader's record (Vota tu)

The voting record belongs to the reader and lives only in their browser (`relator.votaTu.registo`); nothing is sent. Every row links to the official vote. The seat and the «o teu Parlamento vs. o real» comparison are plain counts over that record, with the rule quoted on the page (`scoring.ts`, tested in `tools/test/vota-tu-scoring.test.mjs`). They are not a recommendation.

## AI: its own rules

This is a political project. A single credible accusation of bias or of wrong data is enough to
destroy it. AI is the easiest place for that to happen, so:

1. **AI never replaces missing official data.** If the source does not say, the site says "the source does not say";
   it does not ask AI to guess. (E.g. votes without a committee stay "no committee", they do not get an AI theme.)
2. **AI never scores or ranks parties.** Scoring comes only from recorded votes.
3. **AI may only make readable what is already official** (e.g. a plain-language summary of an official title).
   The official text always appears alongside, and the AI output is visibly marked as automatic.
4. **Everything AI produces is published and reproducible:** model, version, exact prompt, input
   and output, in the receipt. It runs at build time, not in real time, and the output is stored, so the same input always
   gives the same visible output.
5. **Any new use of AI is discussed before it is done.** When in doubt, it is not used.

### Where AI is used today (one place)

**E3, plain-language summaries of law texts** (approved 28 Oct 2026; the test that chose the model and prompt is
[`arquivo/ai-bakeoff.md`](arquivo/ai-bakeoff.md)). How each rule above holds:

| Rule | How |
|---|---|
| 1. Never replaces missing data | Only Projetos and Propostas de Lei with an official text (IniLinkTexto). No text, no summary; over 100 pages, "texto demasiado longo para resumir". Never for votes, resolutions, debates, hearings, contributions, budget amendments or Vota tu |
| 2. Never scores or ranks parties | The prompt forbids opinion, evaluation, prediction and party names not in the text; long texts list their changes in article order, so the model does not pick what matters most |
| 3. Only makes the official readable | The model (`claude-haiku-5-5` from prompt r11; the first summaries were made by Sonnet and stay) reads the official PDF with citations on, and each sentence carries the PDF page the model cited. Since 14 Nov 2026 the answer is published as the AI wrote it, **without review and without content checks**: the page says so in its rule text (`SUMMARY_RULE`), and the label tells the reader it may contain errors. Only the official text counts. Shown folded under the official title, labelled "Resumo automático, feito por IA. Pode conter erros. Só o texto oficial faz fé." |
| 4. Published and reproducible | Runs in the daily build, never while a reader waits; stored in `resumos.json`. The receipt shows the model, the prompt version, the exact prompt (every version still in use is kept word for word), the date and the PDF's SHA-256; the PDF itself stays on parlamento.pt. A replaced text (new link) or a vanished link removes the old summary at once. Model or prompt changes only by editing `tools/lib/resumos.mjs` |

## How it is implemented

| Piece | Where |
|---|---|
| Receipt for each file (URL, SHA-256, bytes, date) | `tools/*.mjs` → `sources[]` in the JSON |
| Fact with receipt | `Fact<T>` / `SourceRef` in `web/src/app/core/models/party.models.ts` |
| `fonte` button | `web/src/app/core/provenance/source-chip.component.ts` |
| Receipt panel | `web/src/app/core/provenance/receipt-panel.component.ts` |
| Sources page | `web/src/app/features/sources/` → `/sobre#fontes`. Reads `data/sources.json`, which `tools/slices.mjs` builds with the site from the same `sources[]` of the published files (every id once, the earliest download), so the tab no longer loads the data files themselves; the dev server has no such file and falls back to reading them one by one |
| Spreadsheet exports (CSV) | `web/src/app/core/util/csv.ts`. A file never leaves without its receipts: its first lines give the screen, the address, the filters in force and, per source file, its name, date, **SHA-256** and official URL, so a number in a spreadsheet can be traced back. Tested in `tools/test/csv.test.mjs` |
| Exact copies of the files | `web/public/data/raw/` locally only (not versioned, not in the site build, not published anywhere); the receipt links to the official file |

## Checklist for any new feature

- [ ] All data comes from a script in `tools/`, from an official file.
- [ ] The script records the receipt (URL, SHA-256, bytes, date) and keeps the copy in `data/raw/` (local only, never published).
- [ ] Every value in the JSON is `{ value, src }`; computed values have a `rule`.
- [ ] Every number, name, quote and logo on screen has a `<vp-src>` next to it (or is on a card whose `<vp-src>` lists it).
- [ ] Every receipt has, at minimum, the link to the root of the official source.
- [ ] Where an official page shows the same value, the receipt has a `verifyUrl`.
- [ ] Names of people and parties link to their official page.
- [ ] The new source appears on `/dados`.
- [ ] The script fails if it cannot read the whole file.
