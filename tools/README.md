# tools

Build-time scripts. They download the official files, keep an untouched copy in
`web/public/data/raw/`, and write the JSON the site reads, with a receipt for every value.
None of this runs in production.

| Script | Output |
|---|---|
| `run.mjs` | Runs `parties`, `votes`, `glossary`, `deputies-activity` into `.data-next/` and swaps it in for `web/public/data` only when all four passed. A failure leaves the site's data untouched (the partial run stays in `.data-next/` to inspect). Each URL is downloaded once per run (`.data-cache/`), so scripts sharing a file cite the same version. **A new copy is kept only when the data we publish changes**: a file whose fingerprint changed but whose JSON output is the same keeps the previous copy as its receipt (`copiedAt`), so the locked archive gets nothing new. Raw copies no receipt points to are deleted after the swap |
| `lib/official.mjs` | Shared helpers: find the current legislature, download (5 min timeout, retries, shared within a run via `VP_CACHE_DIR`), keep the raw copy, build receipts (`fact()`), write output (to `VP_OUT_DIR` when `run.mjs` sets it) |
| `deputies-activity.mjs` | `web/public/data/deputados/<id>.json` + `shared.json`: each current deputy's initiatives, speeches, questions, rapporteur roles, hearings, trips and votes against their group |
| `parties.mjs` | `web/public/data/parties.json` + `logos/`: every registered party, seats, parliamentary leader, deputies |
| `votes.mjs` | `web/public/data/votes.json` + `activity.json`: every first-reading plenary vote with its official description and notes, each party's position, named deputies, source contradictions and repeated records flagged |
| `archive.mjs` | Run last. For every official file and logo referenced by the data: already in the Cloudflare R2 archive → skipped (no local copy needed, so CI works from an empty machine); otherwise uploaded as `original/<day it enters the archive, UTC>/<first 12 of sha256>-<file>` (found by name on later days, so never stored twice) (create-only; the bucket lock forbids overwrite and delete), read back and checked against its SHA-256. Then writes `web/public/data/archive.json`; the site's "A nossa cópia" links there (production builds leave `raw/` out). Bucket in `tools/archive.config.json`; keys only in `VP_R2_ACCESS_KEY_ID` / `VP_R2_SECRET_ACCESS_KEY` |
| `history.mjs` | Run after `archive.mjs` (the PROD job does). A day the data changed: the ready JSON goes to R2 under `history/<date>/` plus a manifest `history/<date>.json` (first complete version of the day; a day left half-written is skipped with a warning). Writes `web/public/data/history.json` |
| `lib/s3.mjs` | S3 request signing for R2, no dependency (checked against the AWS test vector) |
| `glossary.mjs` | `web/public/data/glossary.json`: the AR glossary, every paragraph and cross-reference, word for word |

```bash
npm run data     # run.mjs (all or nothing), then archive.mjs; stops at the first error
```

Both scripts find the files on parlamento.pt themselves; no manual download needed.
Every script stops with an error, and writes nothing, when it cannot read the whole source: any vote-line token it does not know, any register row it cannot read in full, any glossary text before the first term, any HTML entity it cannot decode, an acronym matching two parties, a seat holder with no group, a logo that is not a PNG, GIF or JPEG, or a fact a rule text states that the file no longer bears out (a first-reading vote not in a plenary meeting, `tipoReuniao` other than `RP`; a question whose `ReqPerTp` does not match its `Tipo`).

## When the daily PROD job stops

The job stops (red in Actions, email from GitHub; the site keeps its last good data) when a file can't be
read in full, and also when a file reads fine but looks wrong compared with what is already published:

| Stop | Meaning | What to do |
|---|---|---|
| `published vote(s) no longer in the official file` (votes.mjs) | A vote we publish vanished from the Iniciativas file | Open the initiative on parlamento.pt. Still there → the export is wrong: wait, the job retries every day. Really removed → *Run workflow* with **accept_data_drop** |
| `sudden drop(s) against the published data` (deputies-activity.mjs) | A deputy with 20+ speeches or hearings now has less than half | Same: check the deputy's activity page on parlamento.pt |
| `sudden change(s) against the published data` (parties.mjs) | Same legislature, and: seats counted + deputies without a current status moved by more than 5; a party in Parliament gained or lost more than max(3, 25%) of its seats; more than 2 fewer parties in the Tribunal Constitucional register; or no parliamentary leader at all where we published some | Check the party's page and the deputies list on parlamento.pt, and the register on tribunalconstitucional.pt. Real (e.g. after a court decision) → **accept_data_drop** |
| `Logo … not kept` (parties.mjs) | The register served something that is not an image (e.g. an error page) | Wait for the next day; still failing → check the logo link on tribunalconstitucional.pt |
| `not "RP" (plenary)` (votes.mjs) or `ReqPerTp does not match` (deputies-activity.mjs) | A rule text shown to readers is no longer true for the file | Code change: rewrite the rule first |
| `tokens we cannot read` (votes.mjs) | A vote line has something new (e.g. a deputy who left their party, shown with a new label) | Code change: the rule for the new token has to be written down first |
| `… is not serving the bucket` (archive.mjs) | `arquivo.relator.pt` doesn't answer | Check the R2 custom domain in Cloudflare |

A run with **accept_data_drop** never stops at the first three: it prints each accepted drop or change as a `::warning::` line
(a yellow annotation on the run in Actions), so the override leaves a trace.

To ship a code change while an official file is wrong: *Run workflow* with **skip_data** (builds and deploys
the data already committed; no download, no archive, no history).
