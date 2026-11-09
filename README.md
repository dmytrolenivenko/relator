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

`docs/` holds the reference at the top level, and three folders for the rest.

| Question | Document |
|---|---|
| What is it, and where is it going? | [`produto.md`](docs/produto.md) |
| What does it do? | [`funcionalidades.md`](docs/funcionalidades.md) |
| Where does the data come from? | [`fontes.md`](docs/fontes.md) |
| How is it built? | [`arquitetura.md`](docs/arquitetura.md) |
| How is every value proved? | [`verificabilidade.md`](docs/verificabilidade.md) |
| How does it look and behave? | [`design.md`](docs/design.md); the explainer's art: [`design-explicador.md`](docs/design-explicador.md) |

| Folder | What is in it |
|---|---|
| [`docs/dinheiro/`](docs/dinheiro) | The money side: [`build-spec.md`](docs/dinheiro/build-spec.md) and [`build-spec-b11-b16.md`](docs/dinheiro/build-spec-b11-b16.md) (rules R1–R20, B1–B16, cited by comments in `tools/` and `web/`), [`plano.md`](docs/dinheiro/plano.md) (the reasoning behind them), [`negocio.md`](docs/dinheiro/negocio.md) (whose problem we solve, what might be sold later) |
| [`docs/fluxos/`](docs/fluxos) | How data moves, step by step; open in a browser: [`site.html`](docs/fluxos/site.html) (start here), [`job-diario.html`](docs/fluxos/job-diario.html), [`parlamento.html`](docs/fluxos/parlamento.html), [`dinheiro.html`](docs/fluxos/dinheiro.html), [`influencia.html`](docs/fluxos/influencia.html), [`percurso-lei.html`](docs/fluxos/percurso-lei.html), [`dados-ar.html`](docs/fluxos/dados-ar.html) (Parliament's datasets), [`data-flow.html`](docs/fluxos/data-flow.html) (every source to the screen) |
| [`docs/notas/`](docs/notas) | Working notes: [`auditoria.md`](docs/notas/auditoria.md) (how a trust audit runs, what is still open), [`ai-bakeoff.md`](docs/notas/ai-bakeoff.md) (how the summary model was chosen), [`checklist-lancamento.md`](docs/notas/checklist-lancamento.md) (launch checklist, including the open search-engine steps) |
