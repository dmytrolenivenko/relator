# docs: the map

Everything written about Relator.pt sits in one of five places. If you only read three files, read the first three below.

## 1. Reference: how things are today

Kept up to date with the code. When a feature, a source or the pipeline changes, the matching file changes in the same commit.

| Question | File |
|---|---|
| What is Relator, and where is it going? | [produto.md](produto.md) |
| What does each screen do? | [funcionalidades.md](funcionalidades.md) |
| How is it built (pipeline, site, Worker, deploys)? | [arquitetura.md](arquitetura.md) |
| Where does each number come from? | [fontes.md](fontes.md) |
| How can a reader check every value? | [verificabilidade.md](verificabilidade.md) |
| How is a trust audit run, and what is still open from the last one? | [auditoria.md](auditoria.md) |
| How does it look and behave (colours, symbols, lists, phone)? | [design.md](design.md) |
| What do the email alerts store, who can read it, what would a leak expose? | [avisos-riscos.md](avisos-riscos.md) |
| How are the email alerts run: where each piece lives, every secret, what is done and what is left? | [avisos-operacao.md](avisos-operacao.md) |
| How is the animated explainer drawn and moved? | [design-explicador.md](design-explicador.md) |
| Who are the five playtesters and what result do we expect from each? | [testers.md](testers.md) |

The scripts have their own manual: [`../tools/README.md`](../tools/README.md) (every step of the daily job, and what to do when it stops).

## 2. [`fluxos/`](fluxos): how data moves, as pictures

Open in a browser. Start with [site.html](fluxos/site.html) for the whole thing, then [job-diario.html](fluxos/job-diario.html) for the daily
job. One page per area: [parlamento](fluxos/parlamento.html), [dinheiro](fluxos/dinheiro.html), [influencia](fluxos/influencia.html),
[percurso-lei](fluxos/percurso-lei.html), [vota-tu-percurso](fluxos/vota-tu-percurso.html), [vota-tu-registo](fluxos/vota-tu-registo.html), and
[data-flow](fluxos/data-flow.html) (every source down to the screen).

## 3. [`dinheiro/`](dinheiro): the money rules

The Finanças side is built from numbered rules (R1–R20, B1–B16) that code comments cite. [build-spec.md](dinheiro/build-spec.md) and
[build-spec-b11-b16.md](dinheiro/build-spec-b11-b16.md) hold the rules, [plano.md](dinheiro/plano.md) the reasoning behind them,
[negocio.md](dinheiro/negocio.md) whose problem it solves and what might be sold later.

## 4. [`ToDo/`](ToDo): open work

Plans not yet built, and questions waiting for the owner. The [index](ToDo/README.md) says the state of each one.

## 5. [`arquivo/`](arquivo): finished plans (history)

Read only to learn *why* something was built the way it was. Nothing here describes today; the reference files above do.

| File | What it was |
|---|---|
| [ai-bakeoff.md](arquivo/ai-bakeoff.md) | Haiku vs Sonnet test that chose the model for the plain-language summaries (Oct 2026) |
| [plano-list-standard.md](arquivo/plano-list-standard.md), [handoff-l3.md](arquivo/handoff-l3.md), [plano-row-shell.md](arquivo/plano-row-shell.md) | One list row for every list, and the L3 pages behind it (Nov 2026) |
| [plano-informacional-10.md](arquivo/plano-informacional-10.md) | Lifting Parlamento, Finanças and Influência to 10/10 after three QA reviews |
| [plano-percurso-voto.md](arquivo/plano-percurso-voto.md) | «O teu percurso», the journey to a vote |
| [plano-primeira-vez.md](arquivo/plano-primeira-vez.md), [plano-como-se-vota.md](arquivo/plano-como-se-vota.md) | «A tua primeira vez a votar» and explainer Part 4 |
| [prompt-diz-e-faz-citacoes.md](arquivo/prompt-diz-e-faz-citacoes.md) | Quote rules B and D for the game Diz e faz |
