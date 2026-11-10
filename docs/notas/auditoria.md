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
| B16 / M16 | 10-10, 10-06 | Phone payloads. **Fixed (10-11, list-standard `fa858a34`..`0ab134fd`):** Fontes reads a 68 KB `sources.json` instead of 14 files (WP1, WP2); one summary comes from a ~90 KB shard, not the 6 MB `resumos.json` (WP9, WP15); the deputy page no longer loads `votes.json` or `activity.json`, and `shared.json` fell from 3.8 to 2.6 MB (WP3); Procurar, Seguir and Entidades load their big file late (WP10); `npm run smoke` measures every route against a budget (WP4). **Still open: P1, P3** | partly fixed, see P1 and P3 |
| P1 | 10-11 | `/deputado/:id` payload budget of 3 MB is not reachable: about 3.97 MB after the next pipeline run (`shared.json` 2.6 MB + `deputies.json` + the deputy file) | open: `deputies.json` must be trimmed (the deputy page reads only part of it) |
| P2 | 10-11 | The Fontes budget of `npm run smoke` counts the app-shell files too; `sources.json` itself is 68 KB | open: count only the route's own files |
| P3 | 10-11 | Votações plus one open row loads about 8 MB: `activity.json` 1.83 MB and `percurso.json` 1.15 MB arrive next to `votes.json` 4.69 MB | open: load them only when the row needs them |
| P4 | 10-11 | The Finanças totals disagree by about 20 M€ (Categorias against the entity accounting) and nobody has explained it: the rebuild failed on a TLS error at `cne.pt`. The WP7 stop check (`totalsDisagree`, `lib/categorias.mjs`) fails the weekly build if the gap is real | open: rebuild once and look |
| P5 | 10-11 | Whether Cloudflare compresses `/data/*.json` is not checked: `curl -sI -H "Accept-Encoding: br, gzip" https://relator.pt/data/votes.json`, write the `content-encoding` in `tools/README.md` | open, by hand |
| P6 | 10-11 | Human checks left (a script cannot do them): a screen-reader pass, colour contrast, a keyboard walk of Mercado, Concorrência and Acompanhar, a CSV opened in Excel | open, by hand |
| P7 | 10-11 | The EU register name with an asterisk (`7062397100150-68`) is kept as the register gives it and sorts without the asterisk | open: the owner checks it against the register |
| B25 | 10-10 | A rollback that fails twice hides its error (Windows only); the bot's push fails if `release` moves during the run; `check-flags.mjs` does not run in PROD; `ar-orgaos` is never cited in theme receipts | open (low) |
| L8 | 10-06 | Vota tu shows the initiative type before the answer, which hints at the proposer (Proposta de Lei = Government) | decision |

Kept on purpose (as the source gives it): `http://` document links, trailing spaces in committee names, trips with future
dates, the "A)T" acronym (B26); an initiative unreadable for one day drops out of that day's files (B23).
