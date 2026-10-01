# tools

Build-time scripts. They download the official files, keep an untouched copy in
`web/public/data/raw/`, and write the JSON the site reads, with a receipt for every value.
None of this runs in production.

| Script | Output |
|---|---|
| `run.mjs` | Runs `parties`, `votes`, `glossary`, `deputies-activity` into `.data-next/` and swaps it in for `web/public/data` only when all four passed. A failure leaves the site's data untouched (the partial run stays in `.data-next/` to inspect). Raw copies are fingerprint-named, so they go straight to `web/public/data/raw/` and carry over |
| `lib/official.mjs` | Shared helpers: find the current legislature, download with retry, keep the raw copy, build receipts (`fact()`), write output (to `VP_OUT_DIR` when `run.mjs` sets it) |
| `deputies-activity.mjs` | `web/public/data/deputados/<id>.json` + `shared.json`: each current deputy's initiatives, speeches, questions, rapporteur roles, hearings, trips and votes against their group |
| `parties.mjs` | `web/public/data/parties.json` + `logos/`: every registered party, seats, parliamentary leader, deputies |
| `votes.mjs` | `web/public/data/votes.json` + `activity.json`: every first-reading plenary vote with its official description and notes, each party's position, named deputies, source contradictions and repeated records flagged |
| `archive.mjs` | Run last. Uploads every official file and logo to the Cloudflare R2 archive as `<sha256>/<file>` (create-only; the bucket lock forbids overwrite and delete), reads each one back and checks its SHA-256, then writes `web/public/data/archive.json` for the site. Bucket in `tools/archive.config.json`; keys only in `VP_R2_ACCESS_KEY_ID` / `VP_R2_SECRET_ACCESS_KEY` |
| `lib/s3.mjs` | S3 request signing for R2, no dependency (checked against the AWS test vector) |
| `glossary.mjs` | `web/public/data/glossary.json`: the AR glossary, every paragraph and cross-reference, word for word |

```bash
npm run data     # run.mjs (all or nothing), then archive.mjs; stops at the first error
```

Both scripts find the files on parlamento.pt themselves; no manual download needed.
Every script stops with an error, and writes nothing, when it cannot read the whole source: any vote-line token it does not know, any register row it cannot read in full, any glossary text before the first term, any HTML entity it cannot decode, an acronym matching two parties, or a seat holder with no group.
