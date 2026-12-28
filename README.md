# Relator.pt

**Who decides, who pays and who influences in Portugal — with the proof.**

Relator shows how each party voted in Parliament, where public money goes, and (from 2027) who meets whom under the new
lobbying law. Everything comes from official sources, and every number has a `fonte` button: the official file it came
from, the field read, the rule applied and the file's SHA-256 fingerprint. Nothing is typed by hand.

> Not a voting recommendation. A count.

## What is on the site

- **Parlamento** — parties, deputies, every vote and initiative, each party's position.
- **Finanças** (was Dinheiro) — four screens, one question each: Orçamento (how much, and where it goes), Contratos (who
  spends, on what, and to whom, with a page per company and public body), Concorrência (does the State buy with
  competition) and Oportunidades (contracts ending in your sector). All free; see [`docs/dinheiro/plano.md`](docs/dinheiro/plano.md).
- **Vota tu** (a button, not a tab) — games on real votes and bills, and the animated "Como funciona o Parlamento".
- Everything is free while it is tested; paid versions come only after, and only for what people ask for.

## Run it

```bash
npm run data        # downloads the official files (~250 MB) and builds the data; stops if a source changed format
cd web
npm install
npm start           # http://localhost:4200
```

## What is where

| Folder | What it is | Read first |
|---|---|---|
| `tools/` | The data pipeline: Node scripts that download the official files and write the JSON the site reads. Runs daily in CI, never in production | [`tools/README.md`](tools/README.md) |
| `web/` | The site, an Angular app. `web/src/app/features/` has one folder per screen; `web/public/data/` is the data the pipeline wrote; `web/public/ia/` holds the AI law explanations (one package per law, see «AI texts about a law» in [`docs/arquitetura.md`](docs/arquitetura.md)); `web/public/explicador/` is the animated explainer | [`docs/arquitetura.md`](docs/arquitetura.md) |
| `worker/` | The Cloudflare Worker that serves the built site, plus the `/api/*` endpoints: the counts and the «Seguir» email alerts (database, secrets, Resend). Config: `wrangler.jsonc` | the comment at the top of `worker/index.mjs`; for the alerts [`docs/avisos-operacao.md`](docs/avisos-operacao.md) |
| `.github/workflows/` | Two jobs: `deploy-master.yml` (push to master → test site) and `deploy-prod.yml` (daily at 08:17 UTC: fresh data → release → live site) | [`tools/README.md`](tools/README.md), «When the daily PROD job stops» |
| `docs/` | Everything written about Relator: reference, data-flow pictures, money rules, open plans, history | [`docs/README.md`](docs/README.md) |
| `.claude/skills/` | Claude Code routines for this repo (`relator-*`) | each skill's `SKILL.md` |
