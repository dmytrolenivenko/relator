---
name: relator-data-flow
description: Builds an interactive data-flow page for Relator.pt in Portuguese (pt-PT) and the Relator look. A story of numbered steps beside a zoomable, draggable map where every box is a real file, script, JSON, workflow, Worker, Angular page or external official source, with an "i" explanation on each box. Default subject is Relator's own pipeline (official source → tools/*.mjs → web/public/data → R2 → Angular → Cloudflare), at any scope: the whole site, one data step, one feature or page, one script/function, a Vota tu game, or a change (branch/PR). Use when the user asks for a data flow, "fluxo de dados", "how does X work in Relator", "where does this number come from", "trace this script / file / page", or names this skill. Output goes to docs/fluxos/.
---

# Relator data flow (pt-PT)

Produces one self-contained HTML page: the steps of the flow told as a story on the left, and on the right a map (zoom, drag, full screen) whose boxes are real
files and systems. Every box carries an **i** that opens what it does. The design is fixed in `assets/template.html` (already in Relator's look and in pt-PT);
this skill fills in data only. **Never edit the template's CSS or JS per diagram**: every page must look and behave the same. A change to the template itself
is a decision for the user, made once, in this skill's copy.

The finished pages to read first are the real ones in `docs/fluxos/` (`site.html` is the whole picture, `job-diario.html` the daily job). They were built before this skill
spoke Portuguese: they are in English with a neutral grey look. New pages are Portuguese in the Relator look, so the two sets differ until the old ones are rebuilt
(do that only when asked).

## 1. Pin the scope

Read the request and decide the scope. Ask only when the target is truly ambiguous; otherwise pick and say what you picked.

| Scope | Asked like | Starts at | Ends at | Steps? |
|---|---|---|---|---|
| **Site** | "o fluxo do Relator todo" | every official source and the daily job | what a visitor sees | optional, for the main path |
| **Data step** | "como chega o `votes.json`", "the influence step" | the official source(s) of one `tools/*.mjs` | its output file(s) and the page that reads them | yes |
| **Feature / page** | "a página de Finanças", "Percurso da lei" | the route in `web/src/app/app.routes.ts` | the data file(s) behind the numbers | yes |
| **Number** | "de onde vem este número" | the official source and field (the receipt `src`) | the cell on screen | yes |
| **Script / function** | "trace `lib/stages.mjs`" | its callers (one level up) | the last file it writes or fetch it makes | yes |
| **Game** (Vota tu, Dinheiro...) | "o fluxo do Vota tu" | the data files it reads | the result the player sees | yes |
| **Change** (branch, PR, plan) | "what does this branch change" | the trigger the change describes | the state it ends in | yes, plus `change` marks |

The scope decides the file name (section 6) and the `meta` line.

## 2. Find the facts

Work from code, never from memory or from this file. Every box must be verified to exist (Grep/Glob it), and every arrow must correspond to a real read, write,
fetch, import, route or workflow step you have seen. Where Relator keeps things:

- **Pipeline:** `tools/run.mjs` lists the steps in order and swaps `.data-next/` into `web/public/data/`; each `tools/<step>.mjs` (with `tools/lib/*`) fetches one official
  source and writes its JSON; receipts (`src`, `sha`) travel with every value; `tools/README.md` lists every script and output.
- **Not committed:** `web/public/derived/` (Actions cache), `data/raw/`, `.data-next/`. Say so in the tip, it is what a reader gets wrong.
- **CI / deploy:** `.github/workflows/deploy-prod.yml` (cron 05:00 and 13:00 UTC on `release`, numbered steps: data job, build, deploy, optional steps with
  `continue-on-error`) and `deploy-master.yml`. R2 holds only `history/<date>.json` (config in `tools/r2.config.json`).
- **Site:** `web/src/app/app.routes.ts` (routes), `web/src/app/features/*` (pages), `web/src/app/core/*` (shared services, data loading), `web/public/data/*.json` (what pages read).
- **Edge:** `worker/` (Cloudflare Worker) and `wrangler.jsonc`.
- **Docs that already say it:** `docs/arquitetura.md`, `docs/fontes.md`, `docs/verificabilidade.md`, `tools/README.md`, `docs/fluxos/*.html`. Use them to find files; verify in code.
- **Change scope:** `git diff <base>...<branch> --stat`, then read the touched files; mark boxes `change: 'new' | 'changed' | 'removed'`. If it is a plan, draw the current flow
  plus the planned boxes marked `new` and say so in the caption.
- **Large scopes:** send `Explore` agents in parallel, one per area. Ask each for: file path and line, the symbol, a one-line role, what goes in and out (file or field names),
  and the next hop. Ask for conclusions, not file dumps. Then verify the hops you will draw.
- Note real gotchas while reading (a step that keeps the published copy when it fails, thresholds that stop a run, a required versus optional step, a cache key, a flag file).
  They go into the tips and the cards; they are what makes the page worth studying.

Post a short progress line while exploring a big scope; silence reads as a hang.

## 3. Model it

Everything lives in the `FLOW` object (see the comments in the template).

**Lanes** (3 to 7): left to right is the direction data travels. Name them with real folders or systems: `Fontes oficiais`, `tools/`, `web/public/data`, `R2`, `.github/workflows`,
`web/src/app`, `Cloudflare`.

**Nodes:** one per real thing.
- `t`: the file or symbol exactly as in code (`votes.mjs`, `votes.json`, `deploy-prod.yml`). `s`: one short line (what it is, size or count).
- `type`: always set it. It drives the colour, the shape and the label in the box (the labels are Portuguese already):

  | type | for in Relator | shape |
  |---|---|---|
  | `ui` | Angular page or component | small window |
  | `api` | Worker endpoint | hexagon |
  | `cs` | a script, module or function (`.mjs`, `.ts`) | plain box with a double edge |
  | `db` | a table (the proposed Postgres, not built) | cylinder |
  | `proc` | a SQL query | cut corners |
  | `queue` | a queue or event | pipe |
  | `ext` | an official source (parlamento.pt, dados.gov.pt, CNE...) or Anthropic/Cloudflare | dashed |
  | `file` | a data file: `votes.json`, an XML, a zip | folded corner |
  | `config` | a workflow, a cron, `r2.config.json`, `wrangler.jsonc` | folded corner |
  | `script` | a shell or helper script | folded corner |
  | `other` | anything else | rounded |

  `chip` overrides the small label (e.g. `'.json'`, `'R2'`).
- `tip` (HTML, **never empty**; the **i** icons are the most important part of the page), in **Portuguese**: 2 to 6 short sentences or bullets. What it does, what goes in and out by real
  name, the one rule that matters, the gotcha. Use `<code>` for identifiers. "Recebe de" and "Passa para" are added automatically, so don't repeat them.
- `src: 'relative/path.mjs:LINE'` with `repoRoot` set: adds an "Abrir no VS Code" link. Use it on every box that is code.
- `start: true` on the entry box and `end: true` on the box where the flow settles. `legacy: true` for an old path that still exists. `rel: [ids]` lights boxes together.
- `row`: the vertical slot in its lane. Choose rows so the flow reads top to bottom in step order. Don't put a box on the row an arrow passes through; the checker warns.

**Edges:** `[from, to, label, { step, async, note, rest }]`.
- `label` says **what moves**: the file, the JSON, the field ("votes.json", "ficheiro ZIP do BASE"). Never "chama" or "usa".
- `step`: the order from the start. Parallel hops share a number. Every edge on the main path gets a step.
- `async: true` for scheduled or background work (cron, optional steps), drawn dashed.
- `note`: one plain sentence for the story when a step needs context.

**Zones** (`zones: [{ atLane, left, right }]`): dashed lines for real boundaries only: build time | run time, CI | browser, committed | not committed, Relator | official source.

Keep a page under about 45 boxes. A bigger scope becomes an overview page plus detail pages, linked through `links` on the overview's boxes.

## 4. Write the cards

Cards go below the map (`@@CARDS`, using the template's classes `card`, `card wide`, `kicker`, `steps`, `two`, `tbl`, `note`, `plain`). All text in pt-PT, plain words, short sentences.
- **O fluxo todo de uma vez** (always): 4 to 8 numbered steps in plain words, from start to end.
- **Exemplo** (when data is transformed): one value traced from the official field to the screen, using a **public number that is really in the data** or an obviously fictional one.
- **Onde pára** (when there are guards): the thresholds that stop a run, what a failed optional step keeps, what turns the job red.
- **O que muda** (change scope): the new/changed boxes and why.
- **Ainda não ligado / dúvidas**: anything you could not trace, plus known gaps. Say it plainly; never invent the missing hop.

## 5. Build the page

1. Copy `assets/template.html` to the output path (section 6). Do not write the page from scratch.
2. Replace the content between these markers, and nothing else:
   - `@@TITLE`: `<title>` of 2 to 4 words ("Fluxo do Vota tu").
   - `@@HEADER`: the `meta` line (`Relator.pt · âmbito: <tipo> — <nome> · commit <sha curto> · gerado <AAAA-MM-DD>`), an `<h1>` saying what the flow does in plain words, and a one-paragraph
     lede saying where it starts, where it ends and how to use the page.
   - `@@CAPTION`: what the dashed lines mean and anything the reader must know.
   - `@@CARDS`: the cards.
   - `@@FLOW`: the `FLOW` object (`repoRoot` with forward slashes, `zones`, `lanes`, `nodes`, `edges`, `ui: {}`).
3. Run the checker and fix every error. Read the warnings and fix the ones that are real:
   `node .claude/skills/relator-data-flow/scripts/check-flow.mjs <page.html>`
4. Look at it once: open it in the browser, or take a headless screenshot and read it:
   `msedge --headless=new --hide-scrollbars --window-size=1500,1000 --virtual-time-budget=4000 --screenshot=<scratchpad>/flow.png file:///<page.html>`
5. **Docs always updated** (the user's rule): a new page gets a link in the `docs/fluxos/` row of `README.md`. A change to how the pipeline or the site works is not finished until the
   page that describes it is updated or listed as stale.

## 6. Output

- **Name and place:** `docs/fluxos/<slug>.html`, Portuguese slug in kebab-case like the existing ones (`job-diario.html`, `vota-tu-percurso.html`, `percurso-lei.html`). Never overwrite an
  existing page unless the user asked to rebuild it. Don't stage or commit.
- **Language:** pt-PT, always (the template and the `ui` strings are already Portuguese). Keep identifiers, file names, routes and code in their original form.
- **Hand over:** the path, one line "começa em X, acaba em Y, N passos", the box count, and anything you could not trace. Don't publish it anywhere (Artifact, upload) unless the user asks.

## Rules that always apply

- **Real things only.** No invented files, scripts, fields or hops. If a hop can't be found, leave it out and list it under "Ainda não ligado".
- **No secrets and no personal data.** No keys, tokens or passwords: name the setting (`ANTHROPIC_API_KEY`, the repo secret) instead of its value. No individual's data beyond what the
  public pages already show; the examples use a number, not a person.
- **Neutral and honest.** Relator is non-partisan: no judgment words about parties or laws in tips or cards. Say what the code does and where a value comes from; never say a source
  is "correct", say it is "official" and cite it.
- **Plain writing.** Short concrete sentences, real names in `<code>`, no marketing words. The reader studies this page for a long time; every sentence should teach something.
- **Nothing is committed** unless the user asks.
