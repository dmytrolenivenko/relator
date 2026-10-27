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
  competition) and Oportunidades (contracts ending in your sector). All free; see [`docs/plano-dinheiro.md`](docs/plano-dinheiro.md).
- **Vota tu** (a button, not a tab) — three games on real votes and the animated "Como funciona o Parlamento".
- Everything is free while it is tested; paid versions come only after, and only for what people ask for.

## Run it

```bash
npm run data        # downloads the official files (~250 MB) and builds the data; stops if a source changed format
cd web
npm install
npm start           # http://localhost:4200
```

## Documents

| Question | Document |
|---|---|
| What is it, and where is it going? | [`docs/produto.md`](docs/produto.md) |
| What does it do? | [`docs/funcionalidades.md`](docs/funcionalidades.md) |
| Where does the data come from? | [`docs/fontes.md`](docs/fontes.md) |
| How is it built? | [`docs/arquitetura.md`](docs/arquitetura.md) |
| What are we building for Dinheiro, in what order? | [`docs/plano-dinheiro.md`](docs/plano-dinheiro.md) |
| Whose problem do we solve, and what might we sell later? | [`docs/problemas-a-resolver.md`](docs/problemas-a-resolver.md), [`docs/produto-radar.md`](docs/produto-radar.md) |
| How is every value proved? | [`docs/verificabilidade.md`](docs/verificabilidade.md) |

Working notes: [`auditoria.md`](docs/auditoria.md) (trust audits), [`seo.md`](docs/seo.md),
[`Pre-Prod-Checkup.md`](docs/Pre-Prod-Checkup.md) (launch checklist).
