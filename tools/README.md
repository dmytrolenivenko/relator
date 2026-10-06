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
| `archive.mjs` | Run last. For every official file and logo referenced by the data: already in the Cloudflare R2 archive → skipped (no local copy needed, so CI works from an empty machine); otherwise uploaded as `original/<day downloaded>/<first 12 of sha256>-<file>` (create-only; the bucket lock forbids overwrite and delete), read back and checked against its SHA-256. Then writes `web/public/data/archive.json`; the site's "A nossa cópia" links there (production builds leave `raw/` out). Bucket in `tools/archive.config.json`; keys only in `VP_R2_ACCESS_KEY_ID` / `VP_R2_SECRET_ACCESS_KEY` |
| `lib/s3.mjs` | S3 request signing for R2, no dependency (checked against the AWS test vector) |
| `glossary.mjs` | `web/public/data/glossary.json`: the AR glossary, every paragraph and cross-reference, word for word |

```bash
npm run data     # run.mjs (all or nothing), then archive.mjs; stops at the first error
```

Both scripts find the files on parlamento.pt themselves; no manual download needed.
Every script stops with an error, and writes nothing, when it cannot read the whole source: any vote-line token it does not know, any register row it cannot read in full, any glossary text before the first term, any HTML entity it cannot decode, an acronym matching two parties, or a seat holder with no group.
