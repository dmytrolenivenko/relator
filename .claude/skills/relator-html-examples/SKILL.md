---
name: relator-html-examples
description: Builds 3 to 5 structurally different design options for a Relator.pt screen, component or piece of UI as ONE interactive HTML page with an option switcher and a PC / Telemóvel toggle, in Relator's own look (tokens from web/src/styles.css, Schibsted Grotesk, pt-PT text). It reads the real component first, names its parts, builds the options from real data, opens the page in the browser and hands back a comparison table with one recommendation. Nothing goes into the app until the user picks. Use when the user asks for "exemplos", "opções", "examples to choose from", "show me a few designs", "mockups", "protótipos", wants to change how a list, row, card, header, filter, page or game screen looks, or names this skill. Output goes to docs/prototipos/.
---

# Relator HTML examples (opções para escolher)

One self-contained HTML page in `docs/prototipos/`: a dark control bar at the top (options A…E, then PC / Telemóvel), a one-paragraph note
for the chosen option, and the option itself drawn in a white "device" frame. The frame is fixed in `assets/template.html`; this skill fills
in the shared CSS, the options and the data. **Never change the FRAME blocks per prototype**, so every prototype page works the same.

The first page built this way, before the skill existed, is `docs/prototipos/lista-linha-2014-12-04.html` (four looks for `vp-list-row`: Faixa
de cor, Carimbo, Três blocos, Barra por baixo). Read it before the first prototype in a session: that is the bar.

## 1. Understand what is being changed

1. **Find the real thing.** From the user's screenshot or words, find the component in `web/src/app/` (Grep a visible string: a heading,
   a label). Read the component, its template, its styles and the shared pieces it uses (`shared/list-row/`, `vp-switch`, `vp-src`, …).
   Say in one line whether it is a shared library piece or a one-off, because that decides how wide a change will be (step 6).
2. **Name the parts.** The user often does not remember what a part is called («the square on the left»). Give each part the name it has
   in the code and in `docs/design.md` (date column, kicker, result block, vote bar, `.lod` opened part, `vp-stage-line`, …), and use those
   names in the note and in the reply.
3. **Read the rules that apply.** `docs/design.md` owns colours, symbols, navigation and page grammar. Check the section for the part
   being changed (§4 colours, §7.3 list rows, the checklist near the end). A rule there wins over a nicer idea; if an option breaks one,
   say so in its note.
4. **List what the user complained about** (too little information in a big space, too much text, repeated titles, state not visible…).
   Every option must answer every point. Then add what you decide is worth adding or removing, and say what.

Ask only if the target is truly unclear (two screens match). Otherwise pick and say which one you picked.

## 2. Decide the options (3 to 5)

- **Default 4.** 3 if the change is small (one part of one component), 5 only if the user asks or the space is genuinely wide (a whole page).
  The user may say the number: follow it.
- **Structurally different, not recoloured.** Each option moves, removes or merges parts in its own way (a column removed vs. kept and
  filled; the state as an edge strip vs. a stamp vs. a pill vs. a full-width bar). Two options that differ only in colour or spacing are one option.
- **One safe option** that changes as little as possible, and at least one bolder one.
- **Name each in 1 to 3 plain Portuguese words** that say what it does («Faixa de cor», «Três blocos»), no clever metaphors.
- Each note: one short paragraph in pt-PT, what moved where, what was cut, how it opens.

## 3. Style rules (the Relator look)

- **Tokens only** from the template (copied from `web/src/styles.css`). No new colours. Neutral and calm: no neon, no gradients for
  decoration, no shadows beyond the frame's. Green `--green` means "click this"; vote positions use `--pos-f` / `--pos-c` / `--pos-a` and
  always carry the position's name or a symbol too, so colour is never the only cue.
- **Copy the real component's CSS** into the SHARED block (sizes, the kicker, the chevron, tags, the vote bar) so the closed state looks like
  the app today, and only the parts under discussion change. Follow the project's patterns: build from the nearest existing piece.
- **All visible text in Portuguese (pt-PT)**, simple, short. No English labels, no translations. Code comments may be English.
- **Phone is real, not squeezed:** at 390px each option must make sense on its own (columns stack, a strip becomes full width, tables
  turn into lines). Write `.phone .X …` rules for every option. No horizontal scroll.
- Interactive where the real thing is: rows open and close, tabs switch, chips filter. The first row starts open, so the opened part is
  visible without a click. Use `<button>` for anything clickable, with `aria-expanded` when it opens something.
- No new screens: the options improve the existing screen, they do not invent a page.

## 4. Data

Use **real rows** from `web/public/data/*.json` (the same file the component reads). Pick rows that show every state the design must
handle: e.g. one open for comment, one approved, one rejected; a long title and a short one; a row with no theme. Copy them into `DATA`
in the page (keep only the fields used). If a state has no real example, make one up, set `DEMO = true` and say so in the reply. Never put
private people's data in a prototype; public officials and parties as they appear on the site are fine.

## 5. Build, check, open

1. Copy `assets/template.html` to `docs/prototipos/<tema>-<AAAA-MM-DD>.html` (a short pt-PT slug: `lista-linha`, `cabecalho-votacao`).
   If that name exists for today, add `-2`.
2. Replace the placeholders: `__TITULO__`, `__N__`, `__CSS_PARTILHADO__`, `__CSS_OPCOES__` (each option's rules under `.A`, `.B`, …),
   `__DEMO__`, `__DADOS__`, `__OPCOES__` (`{ key:'A', name:'…', note:'…', render: d => \`…\` }`), `__WIRE__` (click handlers, may be empty).
   Shared render helpers (bar, kicker, chips) go as plain functions above `OPTIONS`.
3. Check every placeholder is gone (Grep `__[A-Z_]+__` in the file) and the page has no syntax errors: run
   `node -e "const s=require('fs').readFileSync(process.argv[1],'utf8');new Function(s.split('<script>')[1].split('</script>')[0])" <file>`
   (it only parses; it does not render).
4. Open it: `Start-Process "<absolute path>"` (PowerShell). The hash `#B-phone` reopens a given option and device.
   Do not run tester agents or screenshot passes unless the user asks: the user looks at it themselves.

## 6. Reply

Keep it short, in the user's language (the page stays pt-PT):

- The path as a clickable link, and that it is open.
- One line naming the parts the user asked about (step 1.2), if they did not know the names.
- A table: option · what happens to each part under discussion · how it opens. One row per option.
- **One recommendation** with the reason in a sentence, and the safe option named.
- Whether the data is demo.
- The next step: "pick one, or tell me what to mix", and how wide the change will be (shared component → every list that uses it).

## 7. After the pick

- Mixing is normal («A with B's stamp»): update the same file with the mix as a new option (next free key) and reopen it, rather than
  a new file, unless the user asks for a new round.
- Build the chosen design into the **existing** component (the shared one if it is shared), following `docs/design.md`; if the design
  adds or changes a rule (a colour job, a row grammar), update `docs/design.md` in the same work, and any docs the change touches.
- Keep the prototype file: it records what was chosen. Add one line at the top of its note area only if the user wants the decision
  recorded there; otherwise the commit message and design.md carry it.
