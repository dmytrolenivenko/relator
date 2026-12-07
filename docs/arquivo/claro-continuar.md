# «Claro»: continuar a reescrita das explicações do Vota tu (handover, 2026-12-04)

> **DONE 2026-12-04: 556 of 556.** `check` 0 refused; words 259,475 → 144,027 (−44 %), per law 467 → 259; jargon hits 3,151 → 12;
> sentences over 25 words 4,072 → 270. Before/after: `docs/claro-antes-depois.html`. Gemini briefs carry the same rules («v9 additions»).
> Kept for the record; nothing left to do here unless a law's text changes (its sha256 then no longer matches and Gemini's package shows).

Read this whole file before doing anything. It is everything the previous session knew.

## The job, in the owner's words
Every Vota tu law has a package: simple title (`tituloSimples`), card text (`cardText`) and six sections (Hoje · O que mudaria · Quem
seria afetado · Porquê · Quando · Na prática). Most were written by Gemini or by Sonnet and read like a lawyer wrote them. The owner wants
them **in plain Portuguese a person reads without effort**, so anyone can play the games and do the Percurso. Rules from the owner:
- **Improve the existing package. Do not redo the law.** Open the law's own text only when the package is unclear on something that
  decides the vote (who gets it, how much, from when). Otherwise never.
- **Done by Claude Opus, in the main session, yourself. No sub-agents.** Batches of 15 laws (owner: cheaper).
- **Only the 556 Vota tu laws** (the game pool with a package). Not the other ~350 packages on the site.
- **Plain + shorter.** Keep every rule, condition and number that changes something for a person; cut legal references, background and
  notes-to-a-lawyer.
- **Report status in % from time to time** (one line after each batch: «X of 556, Y %»).

## State at handover
- **160 of 556 done** (28.8 %), all passing `check`. Last commit `7ad2256b` on **master** (local, **not pushed**: the owner pushes).
- Measured on the 160: words −43 % (475 → 273 per law), jargon hits 918 → 3, sentences over 25 words 1 132 → 168.
- 396 left. `next` serves newest votes first. The 9 very long laws (State Budgets, Grandes Opções, EU directives) have no package
  yet; Gemini will make them. When they have one, `next` will list them like any other law.

## Tools (all in `tools/explicacoes-claro/`)
- `BRIEF.md`: the standard. **Read it once at the start.** Also read the card rules in
  `tools/explicacoes-votatu/BRIEF-votatu.md` («The card», «Neutral words», «Secret author»).
- `claro.mjs` (run from the repo root):
  - `node tools/explicacoes-claro/claro.mjs next 15 > <scratch>/next.txt` then read that file (it is 40–70 KB; read it in two parts
    if needed). Never print it straight to the terminal: it gets cut.
  - Write ONE batch file, a JSON array `[{ "id", "tituloSimples", "cardText", "hoje", "oQueMudaria": [...], "quemSeriaAfetado",
    "porque", "quando", "naPratica", "notas"? }]`, with the Write tool (no BOM). `sha256` and `doneOn` are filled by the tool.
  - `node tools/explicacoes-claro/claro.mjs save <batch.json>`: checks each law and writes `done/<id>.json` only if it passes.
    Fix the refused ones (usually a number, see below) in a small `.fix` array and `save` again.
  - `check [id...]` (all when none), `status` (totals and before → after), `report [id...]` (builds
    `docs/claro-antes-depois.html`, a before/after page; run it at the end for the owner).
- Commit `tools/explicacoes-claro/` every 2–3 batches, on master: `git add tools/explicacoes-claro && git commit -m "claro: N of 556 laws"`
  with the attribution line. Never add other files.

## How a rewrite reaches the site
`node tools/explicacoes.mjs publish` (daily job, deploy steps 6c/8b) calls `buildPackages(... claro: loadClaro())`; `withClaro` in
`tools/lib/explicacoes.mjs` lays `done/<id>.json` over the package **only if `sha256` matches the package's** (same law text) and the
format check passes. The site then shows «Explicação feita por IA (Gemini…, revista por Claude Opus)». Nothing reaches the site until
master reaches `release` (owner merges and pushes). Test: `tools/test/explicacoes-claro.test.mjs`.

## The approved style (owner approved the 10-law pilot)
- Conditional always: «seria proibido», «teria direito», «passaria a». Never «Fica proibido» (most of these laws were rejected).
- «coima» / «contraordenação» → «multa». «progenitores» → «pais». «entraria em vigor» → «começaria a valer». «produziria efeitos com o
  Orçamento do Estado seguinte» → «só teria efeito com o Orçamento do Estado do ano seguinte». Full table in `BRIEF.md`.
- No law numbers, article numbers, «alínea», «n.º» in the text. Name a law by its subject («uma lei de 2018») or not at all.
- No «o texto não diz…» notes, unless the gap changes what a voter understands (then once, plainly: «A proposta não diz…»).
- Abbreviations: IVA, IRS, IRC, IMI, IMT, SNS, GNR, PSP, UE, IAS (explain IAS once: «o valor de referência dos apoios sociais») are
  fine. Spell out the rest («a agência pública das migrações», «o regulador da energia», «o instituto público da habitação»).
- Titles: 6–14 words, infinitive first, **neutral verb** (not «Garantir», «Proteger», «Combater» about the measure).
- Card: 15–35 words, at most 2 sentences, opens with the people or thing that changes (never «O Governo…», «Um projeto…»).
- Sections: «O que mudaria» ≤ 5 points (6 is the hard maximum); sentences ≤ 25 words.
- «Na prática»: lines separated by `\n`: case · «Hoje: …» · «Com esta lei: …» · «Diferença: …». Recompute every sum. A supposed value
  says «(suposição)».

## Traps the previous session hit (read these)
1. **Numbers.** `save` refuses when a number from a rule section of the old package disappears. Keep it in the same written form
   («2.910 €» stays «2.910 €»; «10 por cento» → «10 %» counts as lost). If you drop it on purpose (a report date, an article, a form name
   like «Modelo 22», a law's date «de 6 de outubro»), **list it in `notas`** (never published). Every cut must be a decision.
2. **Secret author.** Never «O Governo diz/defende/propõe…» in «Porquê»: always «Quem propõe diz…». `save` refuses it now. Do not reveal a
   party or the Government as author anywhere.
3. **Never fill gaps from memory.** The previous session wrote «cinco comissões regionais» (from memory) and had to remove it; it also
   did not write today's fuel VAT rate on a law whose package did not give it. Only what the package says.
4. **Neutral words.** Describe the measure, not the motive. A party's slogan («turismo de saúde», «nenhum jovem para trás») goes only
   in «Porquê», in quotes or attributed.
5. **The «.fix» trick.** After a refusal, patch only the refused laws with a small node script over the batch file and `save` the
   `.fix` array; do not rewrite the batch.
6. **Pool count.** `status` must say «of 556». If it says 525, the local `web/public/data/votes.json` is older than the theme-fallback
   change: run `node --max-old-space-size=4096 tools/votes.mjs` (writes `votes.json`, `activity.json`, `percurso.json`; **do not commit
   these data files**: the daily job publishes data).
7. **Other sessions' work.** At handover, files outside this job were uncommitted on master (`docs/ToDo/README.md`,
   `docs/ToDo/plano-vota-tu-8.md`, several `web/src/app/features/vota-tu/*.ts`, `tools/test/vota-tu-*.test.mjs`). Not yours: never add,
   revert or edit them.

## When all 556 are done (the last session does this)
1. `check` (0 refused), `status`, `report` → open `docs/claro-antes-depois.html`; give the owner the before/after numbers.
2. **New laws must come plain too**: add the same rules to Gemini's prompts so the daily job stops producing jargon:
   `tools/explicacoes-gemini/briefs/BRIEF-writer-v5.md`, `BRIEF-fix-v5.md`, `tools/explicacoes-votatu/BRIEF-votatu.md`, and
   `TITLE_SYSTEM` / `EXAMPLE_SYSTEM` in `tools/lib/explicacoes.mjs` if they need it. Run `npm test` after.
3. Docs (owner rule: docs always updated in the same work): `docs/funcionalidades.md` (explanations), `docs/arquitetura.md` (the
   explanation pipeline: the «claro» layer wins last, by sha256), `tools/README.md` (claro.mjs), and any `docs/fluxos/*.html` that draws
   the explanations flow. Add this plan to the `docs/ToDo/README.md` index if that file is no longer being edited by another session.
4. Commit. Tell the owner master is ahead of origin and must be pushed and merged to `release` for the site to show the rewrites.

## The prompt that starts the next session
> Continue the «Claro» rewrite of the Vota tu explanations in c:\repos\relator. Read docs/ToDo/claro-continuar.md first and follow it.
> Work on master, yourself (Opus, no sub-agents), batches of 15, report % after each batch, commit every 2–3 batches.
