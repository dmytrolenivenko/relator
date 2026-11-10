# Trust audit

A regular check that everything on the site matches the official sources 100% ([`../verificabilidade.md`](../verificabilidade.md)).
This file keeps **how an audit is run** and **what is still open**. The four full reports (2026-09-30, 10-06, 10-08,
10-10: every finding, its evidence and its fix) are in git history: `git show a065fbd:docs/auditoria.md`.

## How an audit is run

Several independent checks run in parallel, and **none uses the site's own code as the oracle**:

1. **Data:** the published data and the raw official files it cites (downloaded again from the official URLs in the receipts; a file the site has since replaced shows as a fingerprint mismatch, not as an error of ours), read by
   an independent parser; receipts resolve, fingerprints match the bytes, counts agree across files.
2. **Pipeline:** every changed script in `tools/` and the workflows, read and run in a sandbox on real official files:
   first run, day 2, a source that changed shape, a same-day rerun, failures.
3. **Pages:** a real browser on a production build at phone and desktop sizes, every route (`npm run smoke`, see `tools/README.md`: console, overflow, a11y names, list counts, deep link, Back, keyboard, payload budgets; then by hand what it cannot see); filter and "Ver todas (N)"
   counts against independent counts; receipts opened; back links, Vota tu, keyboard focus.
4. **Words:** every user-visible sentence against [`../verificabilidade.md`](../verificabilidade.md).

Each finding says **where it shows on the site**, **the official evidence** (file + field + record) and a **status**:
`open` · `decision` (for the owner) · `fixed` · `kept` (with the reason).

## Still open

| # | From | Finding | Status |
|---|---|---|---|
| B2 | 10-10 | The `deputy` flag rule raises about 60–80 flags a day, mostly real back-and-forth swings in the official file | decision: is that acceptable? |
| B3 | 10-10 | A real drop is flagged on its first day only; the next day the low count is the baseline, so the note goes away while the count is still wrong | decision |
| B16 / M16 | 10-10, 10-06 | Phone payloads: `/sobre` loads ~10.5 MB (1.1 MB gzipped) only to read `sources[]`; `/deputado/:id` ~9.2 MB with the 3.5 MB `deputados/shared.json` | later: a small `sources.json`, a per-deputy split (see the launch checklist) |
| B25 | 10-10 | A rollback that fails twice hides its error (Windows only); the bot's push fails if `release` moves during the run; `check-flags.mjs` does not run in PROD; `ar-orgaos` is never cited in theme receipts | open (low) |
| L8 | 10-06 | Vota tu shows the initiative type before the answer, which hints at the proposer (Proposta de Lei = Government) | decision |

Kept on purpose (as the source gives it): `http://` document links, trailing spaces in committee names, trips with future
dates, the "A)T" acronym (B26); an initiative unreadable for one day drops out of that day's files (B23).
