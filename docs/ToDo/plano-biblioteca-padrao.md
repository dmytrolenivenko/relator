# Plano: a biblioteca padrão (um elemento, um aspeto, em todos os ecrãs)

Written 07-12-2026. Owner: «I want this standardized, with as many shared elements as possible. I want a shared library so
every element is standard.» Six testers went through ~60 screens and found the same kind of thing looking or reading
differently. This plan builds the missing shared pieces and moves every screen onto them, in **12 phases**, each small
enough for one Sonnet agent in one go.

**Relation to [plano-biblioteca-ui.md](plano-biblioteca-ui.md) (03-12-2026):** this plan **replaces its steps 1 («Ver mais»),
3 (section head, stat tiles) and 6 (KPI strip)**. Its steps 2 (empty/loading/hint), 4 (screen head) and 5 (move `vp-fin-next`)
stay there, untouched. Phase F1 writes that note into the old plan.

**Before any phase starts:** the owner answers §5 (8 decisions). Phases that depend on an answer say so; nothing else waits.

**Rules for every executor (read them, they are not optional):**
- Sonnet, one phase per agent, main session. No sub-agents, no QA/tester agents, no new screens, no new routes.
- **Nothing is committed.** The owner reviews the working tree. Do not `git add`, do not `git commit`, do not switch branch.
- Build in the existing layers and copy the nearest sibling (standalone components, signals, `input()`/`output()`,
  inline `template`/`styles`, `ViewEncapsulation` default). No new npm package.
- UI text is pt-PT only, never English on screen; few words (design.md §2.2 «Words», §11). Code comments in English, like the repo.
- **Only the files your phase lists.** If a file outside the list must change, stop and say so in the hand-off.
- docs/design.md and tools/standards/ are shared with other phases: **Read the file again right before each Edit**, edit
  only your own section/row, never reflow other text.
- Line numbers below are as of 07-12-2026; re-find them with Grep before editing.

---

## 1. Inventário (o código real, 07-12-2026)

Paths are under `web/src/app/` unless they start with `web/` or `docs/`. Global classes are in `web/src/styles.css`.

### 1.1 Entrada dos jogos Vota tu (`features/vota-tu/`)

Shared today (`vota-tu-shared.ts`): `bar(name, step, left='Jogos', restart=true)` L634 (the `.sbar` strip),
`fieldPicker({min, note})` L146 («Com quem jogas? / Todos, ou pelo menos N.»), `fieldReady(min)` L145, `importa({optional, pool,
count, unit})` L211 (h2 «O que queres mudar?», `.choice.tema-mode` «A tua vida / Temas do Parlamento», tiles with
`<small class="n">N unit</small>`), `ruleBox(text)` L339 (`details.rule` «Regra», 3 sentences then «Ver o resto da regra»),
`lifePicker` L133 (Percurso only), `POOL_RULE` L120 (prints «Votos verificados a DD/MM/YYYY»). Catalogue of names and
questions: `catalogo.ts` L15–33 (`VtGame {id, name, ask, text, min}`). CSS: `vota-tu.component.css` (`.vt .sbar` L18,
`.vt .btn:disabled` L26 = 45 % opacity, `.vt .ready` L362 sticky, `.vt .intro` L273, `.vt .mini-h` L1997, `.vt .mini-count`
L1998, `.vt .mini .btn.wide` L1999, dark Maioria `.vt.g-cartas …` L392–418; the engine sets `scr.className = 'vt g-' + G`,
`vota-tu-engine.ts` L46, and Maioria's id is `cartas`).

| Game (id) | Entry code | Header strip | Title | Pickers | Disabled hint wording | Count unit on tiles | Start button | Regra fold |
|---|---|---|---|---|---|---|---|---|
| Rápido e simples (`mini`) | `vota-tu-mini.ts` L55–71 `startView` | `bar(…, '', 'Jogos', false)` | h1 statement «10 perguntas sobre a tua vida» (`.mini-h`) | field min 4 + importa | «Escolhe pelo menos um tema.» / «Escolhe pelo menos 4 partidos, ou todos.» in `p.mini-count` | `pergunta(s)` | `.btn.primary.wide` «Começar», **outside `.ready`** (not sticky), margin hack `.mini .btn.wide` | none |
| Linhas vermelhas (`funil`) | `vota-tu-funil.ts` L183–187 `themes()`; strip L460 | `bar('Linhas vermelhas', '1 de 6 · O que queres mudar')` **+ Recomeçar**, then the empty funnel diagram | **none** | field + importa | «Escolhe pelo menos um.» in `.ready p` | `lei(s)` | «Começar» in sticky `.ready` | none on entry |
| Às cegas (`cegas`) | `vota-tu-cegas.ts` L312–324 `capa()` inside `this.frame()` (empty bracket) | `bar('Às cegas', 'Começar')` + Recomeçar | h2 question «Qual preferias que fosse lei?» | `.fav` guess + field + importa optional | «Só X tem propostas… Junta partidos ou temas.» | `lei(s)` | «Começar» in `.ready` | `ruleBox(RULE_B)` (L31, ~20 lines) |
| Faz maioria (`cartas`) | `vota-tu-maioria.ts` L46–56 `startView` | `bar(…, '', 'Jogos', false)` | h1 «Faz maioria» + lede | importa optional, **no field** | «Só N leis em X. Junta outro tema.» in `.mini-count` | `lei(s)` but **counted by debate** | «**Ver a agenda**», yellow on dark (`.g-cartas .btn.primary` L402), not in `.ready` | `ruleBox(RULE)` (L135) |
| Dizem e fazem? (`claras`) | `vota-tu-claras.ts` L187–198 `startView` | `bar(…, '', 'Jogos', false)` | h1 question «Dizem e fazem?» + `.ac-lanes` (3 dark lanes) | field min 2 + note «O JPP…» + importa | «Escolhe pelo menos um tema.» / «…2 partidos, ou todos.» in `.mini-count` | `proposta(s)` | «Começar», not in `.ready` | none on entry (long `RULE` L448 at the end) |
| A dois (`duo`) | `vota-tu-dois.ts` L74–83 `inicio()`; strip L254 | `bar('A dois', 'Quem joga')` + Recomeçar | h2 «Onde nos separamos?» + lede | 2 name fields + stage + field + importa | «**Escolham** pelo menos um.» / «Só N leis em X. **Juntem** outro tema.» | `lei(s)` | «Começar» in `.ready` (`.dm-start .ready` override L1592) | `ruleBox(RULE_D)` (L36) |
| O teu percurso (`percurso`) | `vota-tu-percurso.ts` L800–836 act 1 (after the cover) | `bar('O teu percurso', 'Ato 1 de 8' …, 'Vota tu')` | covers (own) | **own copy** of «Com quem jogas?» L827 (3–5 or all) + `lifePicker` / area tiles | inline «Mais N, ou todos.» | none / `tnum` | «**Continuar**» in `.ready` | per act |
| Posso votar? (`primeira`) | `vota-tu-primeira.ts` L76–84 | `bar('Posso votar?', '')` + Recomeçar | none (straight into the queue) | none | — | — | — | «Fonte» fold, «Verificado a ${dt()}» = «3 dez. 2026» (L56) |

Other drift found: `.vt .btn:disabled` is a pale-green 45 % button with no reason beside it on mini/maioria/claras (the
`p.mini-count` sits above, not in the sticky bar); «Verificado» dates in two formats (`POOL_RULE`: `03/12/2026`; primeira:
`3 dez. 2026`); `claras-rules.ts` L153 and `vota-tu-shared.ts` L300–301 (`MES`, `dt`) are private formatters.

### 1.2 Fontes / Fonte / Fontes (n) — `vp-src` (`core/provenance/source-chip.component.ts`)

The chip writes «Fonte» (one value: `src`/`label`/`value`) or «Fontes (N)» (`items`), L13–17. 43 uses in 32 files. Placed
**four ways**:
1. right of a section heading (`.section-head > vp-src`, `styles.css` L218) — e.g. `financas/entidades.component.ts` L77,
   `financas/ministerios.component.ts` L73, `influencia/leis.component.ts` L104, `influencia/hearings.component.ts` L94,
   `influencia/eu-register.component.ts` L53, `painel/painel.component.ts` L198, `home/home-now.component.ts` L40,
   `initiatives/joint.component.ts` L28, `initiatives/percurso.component.ts` L48, `initiatives/months.component.ts` L42,
   `votes/week.component.ts` L59, `parties/party-week.component.ts` L60, `deputies/ends.component.ts` L40,
   `budget/budget-amendments.component.ts` L45, `financas/categorias.component.ts` L60 (outside the head div),
   `financas/category-detail.component.ts` L55, L83, `party/party-themes.component.ts` L58, `influencia/law-footprint.component.ts` L68,
   `influencia/lobby-law-page.component.ts` L91, `entity/entity.component.html` L29, L83, L107, L130, L152, L180, L281;
2. **after a `.hits` count line** — `deputies/deputies.component.ts` L75, `deputy/activity-list.component.ts` L64, L70,
   `influencia/eu-register.component.ts` L79, `influencia/hearings.component.ts` L167, `party/party-themes.component.ts` L95,
   `party/initiative-list.component.ts` L34, `party/vote-list.component.ts` L20;
3. **inside a strip cell or a sentence** — `governo/governo.component.ts` L49 (a 4th `.src-cell` in `.strip`, phone override
   L133), `deputies/deputies.component.ts` L141 (`p.note`), `votes/plenary.component.ts` L37, L52 (`p.section-note`),
   `initiatives/resumo.component.ts` L61 (`p.links`), L83, `municipios/municipio-inline.component.ts` L34 (inside `od-what`),
   `influencia/law-footprint.component.ts` L78, L129, `influencia/lobby-law-page.component.ts` L85 (fold body),
   `budget/budget-area.component.ts` L100 (after `vp-info`), `deputies/answers.component.ts` L32, `barometro/figure.component.ts` L53 (`.tools`);
4. in a head: `shared/l3/l3-head.component.ts` L33 (right), `party/party.component.html` L10 (inside the party code),
   `deputy/deputy.component.html` L23 (`p.links`) and **one chip per field** L92–149 (breaks §7.8 «at most one per card»),
   `deputies/deputy-card.component.ts` L102 (card foot: allowed by §7.8).

Hand-typed «Fonte(s):» lines that read like a second kind of source label: `.updated` / footer lines in
`financas/categorias.component.ts` L127, `financas/entidades.component.ts` L175, `financas/ministerios.component.ts` L161,
`governo/governo.component.ts` L123, `influencia/eu-register.component.ts` L101, `influencia/hearings.component.ts` L188,
`influencia/leis.component.ts` L165, `influencia/lobby-law-page.component.ts` L110, `municipios/municipios.component.ts` L89,
`painel/painel.component.ts` L254. Shared footer today: `financas/fin-next.component.ts` L31 (`p.updated` + «Ver todas as fontes»).

### 1.3 O número de uma linha (row count slot)

Shared: `shared/list-row/list-row.ts` L8–15 `ListRowNum` (7 kinds), drawn in `shared/list-row/list-row.component.ts`
L40–57. Five patterns for one slot:

| Kind | Drawn as | Producer (file:line) |
|---|---|---|
| `count` with free words | `N ouvido/ouvidos` | `influencia/law-row.ts` L42 |
| `count` with free words | `N pessoa/pessoas` (Government) or `N entidade/entidades` | `influencia/hearing-row.ts` L36 (also the ministro page's rows, `governo/ministro.component.ts` L54) |
| `count` | `N votação/votações`, `N nome/nomes` | `votes/plenary-row.ts` L23, L48 |
| `days` | `N dias para opinar` (words typed in the component, L52) | `influencia/law-row.ts` L42 |
| `money` (text + free label) | `1,2 M €` + «custos de representação» / «orçamento total» / «receitas anuais» / «sem valores declarados»; `—` + «sem nomes no ficheiro» (money kind abused for an empty count) | `influencia/eu-row.ts` L43–47, `influencia/hearing-row.ts` L36 |
| `people` | `N pessoas · 0,35 ETI` | `influencia/eu-row.ts` L46 |
| `step`, `vote`, `result` | `3/6` + etapa; vote bar + word; result word | `initiatives/initiative-row.ts` L16, `votes/vote-row.ts` L15, `votes/plenary-row.ts` L22 |

Outside the seven lists the same slot is hand-built: Governo/Deputados phone `.v.main::after { content: attr(data-label) }`
(`governo/governo.component.ts` L178–180, `deputies/deputies.component.ts` same rule), orow lists' value columns.

### 1.4 «Ver mais» / «Mostrar todas» / «Ver todas as N»

Shared: only the CSS `main .more` (`styles.css` L180–194, phone L911) and the page size `LIST_PAGE` / `listLimit()`
(`core/site/list-page.ts` L8, L127). Every button is hand-written (29 sites, 6 grammars):

- «Ver mais N` `faltam M» (span): `budget/budget-amendments.component.ts` L159, `deputies/deputies.component.ts` L124,
  `financas/entidades.component.ts` L160 («grupos»), L170, `financas/ministerios.component.ts` L157 (falta/faltam),
  `influencia/eu-register.component.ts` L97, `influencia/hearings.component.ts` L184, `influencia/leis.component.ts` L161,
  `municipios/municipios.component.ts` L85, `painel/painel.component.ts` L188, L249;
- «Mostrar mais (M)»: `deputies/answers.component.ts` L61, `deputy/activity-list.component.ts` L100,
  `party/initiative-list.component.ts` L47, `party/vote-list.component.ts` L31, `votes/plenary.component.ts` L61;
- «Mostrar mais N»: `home/home-now.component.ts` L53, `initiatives/joint.component.ts` L43,
  `influencia/law-footprint.component.ts` L106;
- «Mostrar todas (N)» / «Mostrar menos»: `barometro/bar-list.component.ts` L74; «Ver todas as N» / «Ver só as N»:
  `financas/categorias.component.ts` L117; «Ver os N» / «Mostrar só 5» (class `fl-more`): `financas/contracts-flow.component.ts` L91;
  «Mostrar mais» + span / «Mostrar menos»: `financas/contracts-flow.component.ts` L71, L73; «Ver as N» (group):
  `financas/entidades.component.ts` L155; «Ver menos»: `influencia/hearings.component.ts` L155; «Mostrar menos»:
  `deputy/activity-list.component.ts` L89, `initiatives/percurso.component.ts` L111;
- links: «Ver todas (N) ›» `party/initiative-list.component.ts` L45, `party/vote-list.component.ts` L29; «Ver todas as
  votações ›» / «Todas as leis em discussão ›» `home/home-now.component.ts` L55, L57; «Ver as N audições ›»
  `governo/ministro.component.ts` L59; «Ver as N leis ›», «Ver as N votações em Votações ›» `search/search.component.ts` L130, L146;
- others with their own class: `entity/entity.component.html` L34 (`more`), L67 (`more-phone`), L218 (`foot-more`);
  `barometro/barometro-questions.component.ts` L61 («Mais gráficos»); `budget/budget-amendments.component.ts` L91;
  `deputy/deputy.component.html` L99, L124; `defendem/defendem.component.html` L42, L150, L153; `shared/viz/rank-card.component.ts` L31 («Mostrar só»).

### 1.5 Controlos de escolha (selectors)

Shared: `shared/switch.component.ts` (`vp-switch`: PC `wide='tabs'` underline `.view-tabs` or `wide='chips'` `.choice`;
phone `.segctl` when ≤3 options ≤14 chars without counts, else `.seg-pick` + sheet), `shared/pick.component.ts` (`vp-pick`,
used only by `shared/theme-pick.component.ts` L20), `shared/filters/` (`vp-filters`, the filter bar; not in scope).
Same job, different PC looks:
- `wide="chips"`: `financas/categorias.component.ts` L62 («Medir por», 4+ lenses → phone sheet = a dropdown),
  `financas/ministerios.component.ts` L75 (Governo | Açores | Madeira → phone segmented), `financas/entidades.component.ts`
  L81–82, `home/home-now.component.ts` L42, `influencia/eu-register.component.ts` L55, `influencia/hearings.component.ts` L133,
  `influencia/leis.component.ts` L106, `painel/painel.component.ts` L108;
- default tabs: `municipios/municipios.component.ts` L51 (Valor | Contratos), `painel/painel.component.ts` L90,
  `votes/week.component.ts` L63, `initiatives/months.component.ts` L46, `party/party-themes.component.ts` L67,
  `deputies/answers.component.ts` L33, `deputies/ends.component.ts` L61–62, `parties/party-week.component.ts` L64–65,
  `barometro/figure-b1…b16` (13 uses, «Ano» etc.);
- hand-built `.choice` rows over a list (drift per §7.2): `barometro/bar-list.component.ts` L39 («Ordenar por»),
  `painel/painel.component.ts` L200 («Ordenar»), `deputies/ends.component.ts` L66, `financas/entidades.component.ts` L80
  (`.choice-row` wrapper); a bare `<select>`: `parties/party-week.component.ts` L71.

### 1.6 Faixas de números (fact strips) e mosaicos (tiles)

Shared: `.strip` / `.strip.facts` / `.strip-n` / `.strip-l` (`styles.css` L264–288), `vp-l3-facts` (`shared/l3/l3-facts.component.ts`,
`dl.strip.facts`, used by 10 L3 pages), `vp-fin-counts` (`financas/fin-counts.component.ts`, `ul.strip.counts`, 18 px numbers,
own phone grid, used by 11 screens), `.wk-sum/.wk-tiles/.wk-tile` (`styles.css` L315–330).
Drift:
- **CSS contradicts design.md:** §7.4/§10.9 say «≤3 cells stay in one row; 4 or more go 2 × 2», but `styles.css` L282–287
  puts every strip in 2 columns on a phone, so 3 cells read 2 + 1 (uneven). `vp-fin-counts` re-does it its own way (L31–42).
- Three number sizes: 24 px (`.strip-n`), 18 px (`fin-counts` L37), 24/22 (`deputies/deputies.component.ts` L160, L165).
- Hand-built strips: `deputies/deputies.component.ts` L44, `governo/governo.component.ts` L33 (src as a 4th cell),
  `party/party.component.html` L26, `budget/budget-amendments.component.ts` L52 (flex override L226–229, labels lowercased),
  `barometro/figure-b6/b7/b8/b9/b11/b12/b14/b16.component.ts` (one `.strip` each, ~L22–33).
- `.wk-tiles` are `flex-wrap` and «fit their words» (L318–319), so tiles have uneven widths; on a phone they are one per row
  (L330) while §7.4 says «two to a row (three if exactly three)». Users (all `button.wk-tile`): `deputies/ends.component.ts` L79,
  `financas/categorias.component.ts` L66, `financas/entidades.component.ts` L91, `influencia/eu-register.component.ts` L58,
  `influencia/hearings.component.ts` L98, `initiatives/months.component.ts` L51, `municipios/municipios.component.ts` L54,
  `painel/painel.component.ts` L93, `votes/week.component.ts` L68.

### 1.7 Títulos de secção (section headings)

Shared: the CSS `.section-head` (`styles.css` L215–219: flex, h2 clamp 22–28, `> vp-src` right, `h2 small` qualifier) and
`.section-note` L221. No component: 57 hand-written heads in 38 files (list in F5/F6). Slot order varies: the `vp-info` (i) sits
**inside** the h2 after the qualifier (`financas/categorias.component.ts` L59, `financas/contracts-flow.component.ts` L64,
`financas/ministerios.component.ts` L72, `municipios/municipios.component.ts` L50), the year is sometimes the qualifier
(`<small>2025</small>`) and sometimes prose («Cada município <small>2025 e 2026, só a câmara</small>»), tools (`vp-switch`) sit
under the head on some screens and beside it on others, `vp-src` is outside the head div on `financas/categorias.component.ts` L60.
Local re-styling: `financas/category-detail.component.ts` L112–113 (`.section-head.sm h3`), `painel/painel.component.ts` L283
(small at 14 px with its own margin), `search/search.component.ts` L169.

### 1.8 Cabeçalhos das páginas de detalhe (L3 heads)

Shared: `vp-l3-head` (`shared/l3/l3-head.component.ts`: trail, h1, `[chips]`, actions = `out` ↗ · `vp-copy-link` · `[acts]` · `vp-src`).
Used by vote, initiative, hearing/audience, eu-org, entity, contrato, budget-area, barometro figure page, ministro, tema.
Different link sets:
- hearing/audience (`influencia/hearing.component.ts` L40–42) and eu-org (`influencia/eu-org.component.ts` L37) pass **no `src`**: no Fontes;
- barómetro figure (`barometro/barometro-figure-page.component.ts` L52–54): no official link, «Incorporar noutro site ↗» in `[acts]`;
- entidade (`entity/entity.component.html` L4–12): the **Seguir** button and a `vp-switch` sit in `[chips]`, not in actions;
- ministro (`governo/ministro.component.ts` L32–33): `[path]="'ministro/' + m.slug"` — **bug: no leading slash**, «Copiar
  ligação» copies `https://…ministro/…` glued to the origin;
- **deputado and partido do not use it at all:** `deputy/deputy.component.html` L1–24 (own `header.head`, `vp-checked`, «Biografia
  oficial ↗» + `vp-src` in `p.links`, no Copiar ligação), `party/party.component.html` L1–18 (code + `vp-src` above the h1,
  `vp-checked`, no Copiar ligação, the Tribunal Constitucional link inside a sentence L81).

### 1.9 Anatomia da linha (chevron and bars)

Shared: `li[vp-orow]` + `vp-orow-name` (`shared/orow/orow.component.ts`: chevron `.caret.lrow-chev` right after the name),
`vp-list-row` (chevron after the title), `.go-row` (› after the title). Design rule §7.3 «Chevron rule».
Bypasses:
- **Governo** `governo/governo.component.ts` L57–117 and **Deputados** `deputies/deputies.component.ts` L103–125: a `.stats`
  table with its own `.toggle` button (L150–153 / L199–205: 30 × 26, green-soft box, `margin-left: 14px`; on a phone absolutely
  right), row click via `(click)` on `.stats-row`, no `vp-orow`. **The Prime Minister row** L66–78: `li.pm-row` with no toggle,
  no opened part, name an outside link ↗.
- **Partido** `party/party.component.html` L136, L157, L165, L198, L206 (`button.row-btn`: label · count · `.caret` **after the
  value**), L252–255 (`button.all`: bar then `.caret` at the end).
- Bars — the same «name · bar · value» job, several tracks: `.hbar-track` (`styles.css` L301, 8 px r4; ministerios, budget,
  municipio-inline, eu-register, hearings, leis, category-detail, entity), `.rank-bar` (L107, 8 px r3; `rank-row` in
  `parties/parties.component.html`, `budget/budget-amendments.component.ts`), local `.trk` (`barometro/bar-list.component.ts`),
  `.emp-bar` (`financas/entidades.component.ts`), `.mixbar` (`painel/painel.component.ts`), `.key-bar` (`budget/budget.component.html`),
  `.split` (`financas/ministerios.component.ts`); `.vs-bar` (L707, 10 px, a value beside its reference: a different element, keep).
  Three row layouts: `.hbar` (name · bar · value, phone: bar under), `.rank-row` (position · lead · who · bar · value), and each
  `orow` list's own grid.

### 1.10 Datas e dinheiro (formatters)

No shared module. Date helpers: `votes/vote-receipts.ts` L13 `ptDate` (DD-MM-YYYY), its twin `barometro/barometro.util.ts` L24,
`influencia/influencia.util.ts` L50–57 (`longDate`, `shortDate` «3 dez 2026», `dayMonth` «3 dez»), `initiatives/months.component.ts`
L14–15 (`day`, `dayShort`), `votes/week.component.ts` L13–15, `parties/party-week.component.ts` L17–18, `painel/concursos.rules.ts`
L11–12 (`dayShort`, `dayLong`), `painel/painel.component.ts` L42 (`dayLabel`), `deputy/deputy-activity.ts` L41 and
`initiatives/percurso.component.ts` L367 (`range`), `vota-tu/vota-tu-shared.ts` L300–301 (`MES`, `dt` «3 dez. 2026», with a dot),
`POOL_RULE` L121 (`03/12/2026`), `influencia/lobby-law-page.component.ts` L195, the `date:` pipe in `app.component.ts` L283 and
`sources/sources.component.ts` L50. Three month arrays (`barometro.util.ts` L34, `budget-area.util.ts` L10, `budget.component.ts` L35).
Money helpers: `financas/fin-format.ts` L13 `eurS` («8,7 mil M€», «3,1 M€», «586 mil €»), `entity/entity.format.ts` L8–16
(`eurFull`, `eurShort` with NBSPs, `eurCent`, `plural`), `budget/budget.component.ts` L38 and `budget/budget-area.util.ts` L12–15
and `home/home-layers.component.ts` L15–18 (three copies of «millions → mil M€»), `influencia/influencia.util.ts` L16–38
(`moneyText`, `moneyShort` → «0,9–1 M €», **space before €**), `shared/viz/month-stack.component.ts` L88 (`toFixed(1)` + ' M€').
Number helpers: `nf` defined 6 times (`barometro.util.ts` L7, `budget-amendments.component.ts` L21, `deputies/answers.component.ts` L14,
`governo/governo.component.ts` L14, `parliament/parliament-hub.component.ts` L17, `vota-tu/claras-rules.ts` L153), `pct`/`pc` 6 times,
`signed` twice (`categoria.util.ts` L9, `vota-tu/percurso-pontos.ts` L78).

### 1.11 Governo: a linha do Primeiro-Ministro

`governo/governo.component.ts` L66–78: the PM is `li.pm-row` inside the ministries' `<ul>`, same columns, but no toggle, no
`(click)`, no opened part, his name a link out to the Portal do Governo (↗), «—» under Audições. Data available:
`GovernoFile.primeMinister { name, page, answers: GovAnswers | null, src }` (`core/models/governo.models.ts`); no hearings, no
`before`, no own page. design.md §7.4 already says «A person's own row, like the Prime Minister's, is a row of the same list».

### 1.12 The guard today

`tools/check-standards.mjs` (55 lines): one `BANNED` array of `[rule, regex, allowedFiles]` + one custom `.vs-word` check;
`node tools/check-standards.mjs` passes today. None of the drift above is covered.

---

## 2. A biblioteca (target design)

### 2.1 Where it lives

- **`web/src/app/shared/ui/`** is the library's home for every NEW piece, one file per component, plus `index.ts` — a barrel
  that also **re-exports the pieces that already exist where they are** (`shared/orow`, `shared/list-row`, `shared/l3`,
  `shared/filters`, `shared/switch.component.ts`, `shared/pick.component.ts`, `shared/copy-link.component.ts`,
  `core/provenance/source-chip.component.ts`, `core/provenance/checked-tag.component.ts`, `core/ui/info.component.ts`,
  `core/ui/theme-chip.component.ts`, `core/ui/org-chip.component.ts`). Existing files are **not moved** (moving 60 imports buys
  nothing); screens may import from `shared/ui` or the old path, both are the same class.
- **`web/src/app/core/format/`**: pure functions, no Angular: `date.ts`, `money.ts`, `number.ts`, `index.ts`.
- **CSS:** the look of every library piece stays in `web/src/styles.css` (principle 8: «a shared look is one class in
  styles.css»); a component's `styles` hold only layout glue (`:host`). New global classes are listed in §2.3.
- **Vota tu** keeps its string renderer: the entry template is `features/vota-tu/vota-tu-entry.ts` (a builder over `S`), its CSS
  in `vota-tu.component.css` under `.vt .entry`.

### 2.2 The pieces

| # | Element | Library piece (new or extended) | API (inputs → outputs) | Replaces |
|---|---|---|---|---|
| L1 | Dates | `core/format/date.ts` | `dateNum(iso)` → «03-12-2026» · `dateShort(iso, {year?:'auto'\|'always'})` → «3 dez» (this year) / «3 dez 2025» · `dateLong(iso)` → «3 de dezembro de 2026» · `dateRange(a, b)` · `dateTime(isoDateTime)` → «03-12-2026, 10:45» · `MONTHS`, `MONTHS_SHORT` | every helper in §1.10 (wording per decision **D7**) |
| L2 | Money | `core/format/money.ts` | `eurShort(n)` («8,7 mil M€», «3,1 M€», «586 mil €», «345 €») · `eurMillions(m)` (input in M€) · `eurFull(n)` · `eurCent(n)` · `eurRange(min, max)` («700–800 mil €», «0,9–1 M€») · `eurDeclared(Money)` (the register's text form) | `eurS`, `eurShort`, `eur` ×3, `moneyShort`, `moneyText`, month-stack format |
| L3 | Numbers | `core/format/number.ts` | `nf(n)` (NBSP grouping) · `dec(n, d=1)` · `pct(a, b)` / `pctOf(f)` · `signed(n)` (real minus «−») · `plural(n, one, many)` → «1 contrato» | 6× `nf`, 6× `pct`/`pc`, 2× `signed`, `plural` |
| L4 | Source chip | `vp-src` (existing, wording per **D4**) + **placement rule**: only in `vp-section-head` (`[src]`), `vp-l3-head` (`src`), `vp-stat-strip` (`[src]`, never a cell) and a card's foot | unchanged inputs | the 4 placements of §1.2 |
| L5 | Row number | `shared/list-row/row-num.ts`: `RowNum` + `ROW_WORDS` (the fixed vocabulary, **D8**) | `{ kind: 'count'; n; word: RowWord }` · `{ kind: 'money'; amount: Money \| null; word: 'custos' \| 'orçamento' \| 'receitas' }` · `vote` / `step` / `result` unchanged · `days` → `count` with `word: 'dias'` + the existing green deadline flag in the kicker | the free `one/many/label` strings of §1.3 |
| L6 | More | `shared/ui/more.component.ts`, `vp-more` | `shown: number`, `total: number`, `step = LIST_PAGE`, `noun?: [string, string]` (`['votação','votações']`), `(more)` output; `mode: 'more' \| 'all'` (toggle «Mostrar menos»); link variant `link: unknown[]`, `query?` renders an `a.more` «Ver todas as N votações ›» | 29 hand-written buttons (§1.4); wording per **D5** |
| L7 | Section head | `shared/ui/section-head.component.ts`, `vp-section-head` | `title` (string), `id` (h2 id, required: the L3 index reads it), `level: 2 \| 3 = 2`, `note?` (the muted `small` qualifier: year, scope, count), `src?: ReceiptItem[]`, `srcTitle?`; projections: `[info]` (one `vp-info`, after the note), `[tools]` (switches, right on PC / under the title on a phone) | 57 `.section-head` blocks (§1.7) |
| L8 | Stat strip | `shared/ui/stat-strip.component.ts`, `vp-stat-strip` (**the renamed and extended `vp-l3-facts`**) | `cells: StatCell[]` (`{ n: string; label: string; info?: string; sub?: string; text?: boolean; tone?: 'warn' }`), max 4, `src?`, `srcTitle?`; renders `dl.strip.facts` | `vp-l3-facts`, `vp-fin-counts` (deleted), every hand-built `.strip` (§1.6); one number size (§2.2) |
| L9 | Count tiles | CSS only: `.wk-tiles` becomes an equal-column grid | — | uneven tiles (§1.6) |
| L10 | Selector | `vp-switch` (existing) with **one rule, no `wide`/`caption` inputs** (**D3**) | `options`, `value`, `label`, `phone?` (kept, for the two-switch `.sw-row`) | `wide="chips"`, default tabs, hand-built `.choice` rows |
| L11 | L3 head | `vp-l3-head` (existing) with fixed action order | actions in this order: `out` (official ↗, at most 2) · «Copiar ligação» · `[acts]` (at most one: Seguir **or** Incorporar) · `vp-src` right; `src` required (a head always has its Fontes) | deputy and party headers; Seguir in chips; missing src |
| L12 | Row that opens | `li[vp-orow]` + `vp-orow-name` (existing) for **every** row that opens, tables included | unchanged | `.stats` `.toggle` rows, party `.row-btn`/`.all` |
| L13 | Bar in a row | one track class **`.bar-track`** (8 px, radius 4, `--band`; `> i` fill; `.stack > i` segments) in `styles.css`; one row grid: name(+chevron) · bar · value; phone: bar under the name | — | `.hbar-track`, `.rank-bar`, `.trk`, `.emp-bar`, `.split` (and `.mixbar`/`.key-bar` if they are value bars) |
| L14 | Game entry | `features/vota-tu/vota-tu-entry.ts`: `entry(S, o: EntryOpts)` + `entryStatus(…)` | see §2.4 | 8 entry screens (§1.1) |

### 2.3 CSS owned by `styles.css` after the plan

`.section-head` (+ `.sh-note`, `.sh-tools`), `.section-note`, `.strip`, `.strip.facts`, `.strip-n`, `.strip-l`, `.strip-src`
(new: the chip under a strip, right-aligned), `.wk-sum`, `.wk-tiles` (grid), `.wk-tile`, `main .more` (+ `.more > span`),
`.segctl` (now also on PC), `.view-tabs` (only `vp-fin-head`'s `?lista=` tabs), `.choice` (filter bar + Vota tu only),
`.orows`/`.orow*`, `.caret.lrow-chev`, `.bar-track` (new), `.vs-bar`, `.hbar` (layout only), `.updated`, `.hits`.
**Removed** when their last user goes: `.rank-bar`, `.hbar-track` (renamed), `.toggle`-style chevrons in components.

### 2.4 The Vota tu entry template (`vota-tu-entry.ts`)

> **Superseded 09-12-2026 by [plano-abertura-jogos.md](plano-abertura-jogos.md):** `entry()` is now a step shell with `EntrySpec`, and the `EntryOpts` below no longer exist. Kept as history.

```ts
export interface EntryOpts {
  game: string;                      // catalogo id: name (strip), ask (h1), min
  lead?: string;                     // one optional line under the title, ≤ 90 characters
  extra?: string;                    // the game's own block, between the title and the pickers
  field?: false | { min?: number; max?: number; note?: string };   // «Com quem jogas?»; false = none
  topics?: false | { optional?: boolean; pool?: readonly Law[]; count?: (key: string) => number };
  status: { ready: boolean; say: string };   // built by entryStatus()
  start: { act: string; label?: string };    // label defaults to «Começar»
  rule?: string;                     // the SHORT rule (catalogo `rule`), ≤ 3 sentences
  wrap?: (inner: string) => string;  // Às cegas' bracket frame
}
export function entry(S: Shared, o: EntryOpts): string;
export function entryStatus(o: { loading?: boolean; missing?: boolean; needTopic: boolean; fieldShort: number;
  n: number; need: number; names: string }): { ready: boolean; say: string };
```

Renders, always in this order: `bar(name, '', 'Jogos', false)` (no step, no «Recomeçar» on an entry: nothing to restart) →
`<div class="scr entry">` → `<header class="entry-h"><p class="entry-k">{min} min</p><h1>{title per D1}</h1>{lead}</header>` →
`extra` → field picker (one implementation, `S.fieldPicker` extended with `max`) → topic picker (`S.importa`, tiles count per **D2**)
→ `<div class="ready"><p role="status">{say}</p><button class="btn primary wide" data-act="{act}" disabled?>Começar</button></div>`
(sticky above the tab bar, the same on every game) → `ruleBox(rule)` (one «Regra» fold, short).
**One wording** for the hint (`entryStatus`), singular «tu» in every game (A dois too):
«A carregar…» · «Os dados deste jogo não estão disponíveis agora.» · «Escolhe pelo menos 1 tema.» · «Escolhe mais N
partidos, ou Todos.» · «Só N leis em {temas}. Junta outro tema.» · ready: «{need} leis de {temas}.» (or «de todos os temas»).
`.vt .entry { min-height: … }` one value for all (PC `min(720px, 80svh)`, phone `calc(100svh - var(--header-h,0px) - var(--tabbar-h,0px))`);
disabled Começar: the site's `--line` grey fill with muted text (not a 45 % green), the reason is the status line right above it.

**What stays game-specific:** the `extra` block (A dois: the two Pontos and the name fields; Às cegas: «De que partido gostas
mais?» and its bracket frame via `wrap`; Dizem e fazem?: the three lanes, made light; Faz maioria: none), the field floor
(mini 4, claras 2 + the JPP note, others 2; Percurso 3–5 via `max`), whether topics are optional, how a tile is counted
(`count`), the start action name, the short rule text, and everything after Começar. O teu percurso keeps its covers and act
structure; only its act-1 picker moves onto the shared field/topic pickers. Posso votar? has no pickers: it only takes the
header and the verified-date line. Faz maioria stays dark **after** its entry (per **D6**).

### 2.5 docs/design.md becomes the catalogue

F1 adds **§7.0 «The library»** right under the §7 intro: one table, one row per element, filled as phases land:

| Element | Component / class | Lives in | Where used | Where never | Guard |
|---|---|---|---|---|---|
| e.g. Source chip | `vp-src` «Fontes» | `core/provenance/source-chip.component.ts` | section head, L3 head, under a strip, card foot | a `.hits` line, a sentence, a strip cell, a list row | `tools/standards/sources.mjs` |

Rows (state «planned» until their phase): Dates, Money, Numbers, Source chip, Row number, More, Section head, Stat strip,
Count tiles, Selector, L3 head, Row that opens, Bar in a row, Game entry, plus the existing pieces (filter bar, list row,
go-row, info, term, theme chip, org chip, copy link, checked tag). Each phase turns its row to «built DD-MM-YYYY» and rewrites the
matching detailed subsection (§7.1–§7.9, §13.1). §14 «Known drift» loses the items the plan fixes.

### 2.6 The guard: one rule file per piece

F1 changes `tools/check-standards.mjs` to also load every `tools/standards/*.mjs` (each `export default { banned: [[rule,
regex, allowedRe|null], …], check?(files, add) }`). Each phase adds **its own file**, so parallel phases never edit the same
guard file. Rules are listed per phase in §3.

---

## 3. Fases

Common verification for every phase (write the results in the hand-off):
1. `cd web && npx tsc -p tsconfig.app.json --noEmit` → no errors.
2. `node tools/check-standards.mjs` → `check-standards: ok` (your new rule file included). Also run it once **before** your
   change with the rule file in place: it must list the old pattern (proof the rule bites), then pass after.
3. Screens: the dev server runs on http://localhost:4200. `MSYS_NO_PATHCONV=1 node c:/repos/relator/.wordcount/measure.mjs 1280 900 <routes…>`
   and again with `390 844`; PNGs land in `%TEMP%\rel`. Look at every PNG (Read tool). `node c:/repos/relator/.wordcount/prose.mjs …`
   when the phase changes words (prose with font sizes: no new size outside §2.2's list). No sideways scroll at 390.
4. `git status` shows only your phase's files. Nothing staged, nothing committed.

### F1 — Fundação (first, alone) · small

Goal: the library's home, the catalogue and the guard loader exist; nothing on screen changes.
Files: create `web/src/app/shared/ui/index.ts`; create `tools/standards/.gitkeep` (or the first rule file); modify
`tools/check-standards.mjs`, `tools/README.md` (§ check-standards: the folder, the file format, «one file per piece»),
`docs/design.md` (§7.0 table of §2.5, every row «planned»; the §7 intro sentence points to it), `docs/arquitetura.md` (Design
rules: one line «new shared UI goes to `shared/ui/`, formatters to `core/format/`, catalogue design.md §7.0»),
`docs/ToDo/plano-biblioteca-ui.md` (top: «Steps 1, 3 and 6 moved to plano-biblioteca-padrao.md»).
Steps: (1) In `check-standards.mjs`, after `BANNED`, `const extra = await Promise.all(fs.readdirSync(dir).filter(f => f.endsWith('.mjs')).map(f => import(pathToFileURL(path.join(dir, f)))))`
with `dir = tools/standards`; append each `default.banned` to the loop and call each `default.check?.(files, add, rel)`.
(2) `shared/ui/index.ts`: `export { … } from '…'` for the 12 existing pieces of §2.1 (exact class names: `SourceChipComponent`,
`CheckedTagComponent`, `InfoComponent`, `ThemeChipComponent`, `OrgChipComponent`, `CopyLinkComponent`, `SwitchComponent`,
`PickComponent` (check its class name), `FiltersComponent` (check), `OrowComponent`, `OrowNameComponent`, `ListRowComponent`,
`L3PageComponent`, `L3HeadComponent`, `L3FactsComponent`, `L3RelatedComponent`). (3) Docs.
Guard: none new (the loader must run with an empty folder).
Verify: tsc; check-standards ok; no screenshots needed.

### F2 — Formatadores: datas, dinheiro, números · medium · needs **D7**

Goal: one module per kind; every screen formats through it. Vota tu files are **not** in this phase (F12).
Create `web/src/app/core/format/date.ts`, `money.ts`, `number.ts`, `index.ts` (API in §2.2 L1–L3; JSDoc examples on each).
Modify (replace local definitions by imports; keep an exported name only as `export { x } from '../../core/format'` where many
files import it, so the diff stays small): `features/barometro/barometro.util.ts` (`nf`, `dec`, `pct`, `ptDate`, `MONTHS`, `eurN`
→ re-exports), `features/votes/vote-receipts.ts` (`ptDate`), `features/influencia/influencia.util.ts` (`moneyText` →
`eurDeclared`, `moneyShort` → `eurRange`/`eurShort`, `longDate`, `shortDate`, `dayMonth`), `features/financas/fin-format.ts`
(`eurS` → re-export of `eurShort`), `features/financas/categoria.util.ts` (`pc`, `signed`), `features/entity/entity.format.ts`
(`eurFull`, `eurShort`, `eurCent`, `plural`), `features/budget/budget.component.ts` (`eur`, `MONTHS`), `features/budget/budget-area.util.ts`,
`features/home/home-layers.component.ts`, `shared/viz/month-stack.component.ts` (default `format` → `eurShort`),
`features/budget/budget-amendments.component.ts` (`nf`), `features/deputies/answers.component.ts` (`nf`),
`features/parliament/parliament-hub.component.ts` (`nf`), `features/initiatives/months.component.ts` (`day`, `dayShort`, `MONTHS`),
`features/votes/week.component.ts` (`short`, `MONTHS`), `features/parties/party-week.component.ts` (`short`, `MONTHS`),
`features/painel/concursos.rules.ts` (`dayShort`, `dayLong`), `features/painel/painel.component.ts` (`dayLabel`),
`features/deputy/deputy-activity.ts` and `features/initiatives/percurso.component.ts` (`range` → `dateRange`),
`features/financas/contracts-flow.component.ts`, `features/financas/ministerios.component.ts`, `features/party/party-themes.component.ts`,
`features/barometro/figure-b13.component.ts` (`pct`/`pc`), `features/influencia/lobby-law-page.component.ts` L195 (`dateTime`).
**Not here:** `governo/governo.component.ts` (F10), `vota-tu/*` (F12), `app.component.ts` and `sources/sources.component.ts`
Angular `date` pipes (leave; note them in design.md as the one allowed exception: the page-top «Verificado» clock).
Steps: write the modules with the exact outputs of the old functions where D7 keeps them (money: «M€» glued, en dash
without spaces in ranges, NBSP before «€» and inside «mil M€», like `entity.format.ts`); then replace imports file by file;
run tsc after every ~5 files.
Guard `tools/standards/format.mjs`: banned outside `core/format/` and (until F12) `features/vota-tu/`:
`/\.split\('-'\)\.reverse\(\)\.join/`, `/toLocaleString\('pt-PT'/`, `/^(export )?(const|function)\s+(nf|ptDate|pct|pc|signed|eur[A-Za-z]*|money[A-Z]\w*|day(Short|Long|Label|Month)?|shortDate|longDate|dt|MONTHS|MES|MON)\s*[=(]/`,
`/\bM €|mil M €/`. Allowed also: `app.component.ts`, `sources/sources.component.ts` for `| date:` (not matched anyway).
Verify: tsc; check; screenshots 1280 + 390 of `/registo-ue /audicoes /em-discussao /contratos /orcamento /entidade/<any nif from the list> /concorrencia /votacoes`
— amounts and dates read as before except where D7 changes them.
Docs: design.md §11 (dates and money: the formats + «only through `core/format/`»), §7.0 rows Dates/Money/Numbers, §14 item 3
(literal formats) updated.

### F3 — O número da linha + uma barra · medium · needs F2 and **D8**

Goal: the row's number slot is one typed model with a fixed vocabulary; one bar track.
Create `web/src/app/shared/list-row/row-num.ts` (`RowWord` union + `ROW_WORDS: Record<RowWord, [one, many]>` per D8; `rowNumText(num)`).
Modify: `shared/list-row/list-row.ts` (`ListRowNum` → re-export of `RowNum`; drop `days` and `people`, `count` takes `word`),
`shared/list-row/list-row.component.ts` L40–57 (one `count` case: `<b>{{ nf(n) }}</b><small>{{ word }}</small>`; `money`:
`<b class="sm">{{ eurShort/eurRange }}</b><small>{{ word }}</small>`; no unit words typed in the template),
producers `features/influencia/law-row.ts`, `features/influencia/hearing-row.ts`, `features/influencia/eu-row.ts`,
`features/votes/plenary-row.ts`, `features/votes/vote-row.ts`, `features/initiatives/initiative-row.ts`;
bars: `web/src/styles.css` (`.bar-track` replaces `.hbar-track` and `.rank-bar`; keep `.vs-bar`), and the users:
`features/financas/ministerios.component.ts`, `features/budget/budget.component.html`, `features/municipios/municipio-inline.component.ts`,
`features/influencia/eu-register.component.ts`, `features/influencia/hearings.component.ts`, `features/influencia/leis.component.ts`,
`features/financas/category-detail.component.ts`, `features/entity/entity.component.html`, `features/parties/parties.component.html`,
`features/budget/budget-amendments.component.ts`, `features/barometro/bar-list.component.ts` (`.trk`), `features/financas/entidades.component.ts`
(`.emp-bar`). Read `painel` `.mixbar` and `budget` `.key-bar` first: convert only if they are a value bar in a row; else list
them in design.md §7.3 as a stacked/legend bar, unchanged.
Steps: (1) row-num.ts + list-row types; (2) list-row.component; (3) producers (an empty hearing → `count` 0 with its word, drawn
muted by `.zero`, not a money «—»; EU «sem valores declarados» → `money` with `amount: null` drawn «—» + word); (4) bar
classes: rename in styles.css, keep the same pixel look, then each user file (class swap; delete the local track CSS).
Guard `tools/standards/row.mjs`: banned in `features/**`: `/\bone:\s*'[^']*',\s*many:/` (free unit words), `/'dias? para opinar'/`,
`/kind:\s*'(days|people)'/`; banned everywhere except `styles.css`: `/class="(rank-bar|hbar-track|trk|emp-bar|split)"/`,
`/\.(rank-bar|hbar-track|trk|emp-bar)\s*[{,>]/`.
Verify: tsc; check; screenshots `/em-discussao /audicoes /audiencias /registo-ue /votacoes /iniciativas /leis /ministro/<slug>
/contratos?lista=ministerios /orcamento /partidos` at 1280 and 390.
Docs: design.md §7.3 (`.ltab` number cell: the vocabulary table of D8; bars: `.bar-track`), §7.0 rows Row number, Bar in a row.

### F4 — `vp-more` · medium · needs F3 and **D5**

Goal: one component and one grammar for every «more / all / less».
Create `web/src/app/shared/ui/more.component.ts` (`vp-more`, API §2.2 L6; renders `button.more` or `a.more` with the global
`main .more` look; singular/plural of «falta/faltam»; `aria-controls` input passthrough) and export it from `shared/ui/index.ts`.
Modify every site of §1.4 (all files listed there, `defendem/defendem.component.html` included; `vota-tu/` excluded). Keep each
list's state (`limit`, `listLimit()`) where it is; only the button markup changes. A toggle that also collapses uses `mode="all"`.
`shared/viz/rank-card.component.ts` and `financas/contracts-flow.component.ts` «Mostrar só 5» → `mode="all"`.
Guard `tools/standards/more.mjs`: banned outside `shared/ui/more.component.ts` and `features/vota-tu/`:
`/<(button|a)\b[^>]*class="(more|fl-more|more-phone|foot-more)\b/`, `/>\s*(Ver|Mostrar)\s+(mais|menos|tod[ao]s|só)\b/`, `/<span>\s*faltam?\b/`.
Verify: tsc; check; screenshots of every route that had a button: `/votacoes /iniciativas /leis /em-discussao /audicoes /registo-ue
/deputados /deputado/<id> /partido/<slug> /contratos /entidades /municipios /mercado /orcamento /concorrencia /procurar?q=lei /`
(home) at 1280 and 390; click one «more» per screen in the PNG flow is not possible — instead `grep` that each `(more)` output is bound.
Docs: design.md §7.3 row `main .more` (the D5 grammar, `vp-more`), §10.11, §11 verbs; §7.0 row More.

### F5 — Títulos de secção + Fontes, parte A (dinheiro e influência) · large · needs F4 and **D4**

Goal: `vp-section-head` exists; the chip says one word; every heading of the money and influence screens uses it; no chip in a
hits line, a sentence or a cell on these screens.
Create `web/src/app/shared/ui/section-head.component.ts` (API §2.2 L7; host `section-head` → renders
`<div class="section-head"><h2 [id]>{{title}}@if(note){<small class="sh-note">}<ng-content select="[info]"/></h2><div class="sh-tools"><ng-content select="[tools]"/>@if(src){<vp-src>}</div></div>`;
`level` 3 renders an h3 with the `.sm` look of `category-detail`). Export it.
Modify `core/provenance/source-chip.component.ts` (D4 wording; aria-label keeps the count: «Fontes (3): …»), `web/src/styles.css`
(`.section-head` gets `.sh-note`, `.sh-tools`; on a phone `.sh-tools` drops under the title, full width; `.strip-src`),
and these files: `features/financas/categorias.component.ts`, `contracts-flow.component.ts`, `ministerios.component.ts`,
`entidades.component.ts`, `category-detail.component.ts` (drop local `.section-head.sm` CSS), `features/municipios/municipios.component.ts`,
`municipios/municipio-inline.component.ts`, `features/painel/painel.component.ts` (drop L283), `features/influencia/eu-register.component.ts`,
`hearings.component.ts`, `leis.component.ts`, `law-footprint.component.ts`, `lobby-law-page.component.ts`, `eu-org.component.ts`,
`hearing.component.ts`, `features/budget/budget.component.html`, `budget-area.component.ts`, `budget-amendments.component.ts`,
`features/barometro/barometro.component.html`, `figure.component.ts`, `features/contrato/contrato.component.ts`,
`features/entity/entity.component.html`.
Rules while migrating: the year/scope goes in `note` («2025», «2025 e 2026, só a câmara», «legislatura XVII»), never in the
title; the (i) goes in `[info]`; a `vp-switch` that changes the section goes in `[tools]`; a chip that sat after `.hits` or in a
note moves to the heading's `src` (merge its items with the heading's if both exist: one chip per section, §7.8).
The hand-typed «Fontes: …» footer lines of these screens become `<p class="updated">Dados: …</p>` if D4 picks «Dados», else stay.
Guard `tools/standards/sources.mjs` (this phase creates it, F6 extends its allowed list): banned
`/class="section-head/` outside `shared/ui/section-head.component.ts` **and outside the F6 file list** (write the F6 files into
the allowed regex with a `// F6 removes` comment); `/<p[^>]*class="[^"]*(hits|section-note|note|links)[^"]*"[^>]*>.*<vp-src/`
and `/class="src-cell"/` everywhere; `/Fontes \(/` in templates (if D4 = «Fontes»).
Verify: tsc; check; screenshots `/contratos /contratos?lista=categorias /contratos?lista=municipios /contratos?lista=ministerios
/entidades /mercado /orcamento /orcamento/area/07 /concorrencia /concorrencia/<id> /influencia /leis /em-discussao /audicoes /registo-ue
/lei-do-lobby /entidade/<nif>` at 1280 and 390; prose.mjs on three of them.
Docs: design.md §7.1 (the component, slot order: title · note · (i) | tools · Fontes), §7.8 (wording + the placement rule), §7.0 rows.

### F6 — Títulos de secção + Fontes, parte B (Parlamento e o resto) · medium · needs F5

Goal: the same on every remaining screen; the guard's temporary allowance is removed.
Modify: `features/deputies/ends.component.ts`, `deputies.component.ts` (L75, L141 chips), `answers.component.ts`,
`features/deputy/deputy.component.html` (section heads only; the header is F9), `deputy/activity-list.component.ts`,
`features/governo/ministro.component.ts`, `features/home/home-now.component.ts`, `features/initiatives/initiative.component.ts`,
`initiatives.component.html`, `joint.component.ts`, `months.component.ts`, `percurso.component.ts`, `resumo.component.ts`,
`features/parties/parties.component.html`, `party-week.component.ts`, `features/party/party.component.html` (section heads only),
`party-themes.component.ts`, `initiative-list.component.ts`, `vote-list.component.ts`, `features/search/search.component.ts`
(drop L169), `features/temas/tema.component.ts`, `features/vote/vote.component.ts`, `features/votes/votes.component.html`,
`week.component.ts`, `plenary.component.ts`, `shared/l3/l3-related.component.ts`; `shared/l3/l3-page.component.ts` only if its
index query must change (it reads `section .section-head h2[id]`: keep the rendered markup so it does not).
The deputy page's per-field chips (L92–149) become **one** chip in that section's heading (items merged).
Guard: in `tools/standards/sources.mjs` delete the F6 allowance; add `/<vp-src/` banned outside
`shared/(ui|l3)/|deputies/deputy-card|barometro/figure\.component` (card foot and the Barómetro card's own head).
Verify: tsc; check; screenshots `/ /votacoes /iniciativas /iniciativa/<id> /votacao/<id> /partidos /partido/<slug> /deputados
/deputado/<id> /ministro/<slug> /tema/social /procurar?q=saude` at 1280 and 390.
Docs: design.md §7.0 row «built», §6.5 (detail page sections say `vp-section-head`), §14.

### F7 — Faixa de números + mosaicos · large · needs F6

Goal: one strip (`vp-stat-strip`) with one layout rule; tiles in equal columns.
Rename `shared/l3/l3-facts.component.ts` → `shared/ui/stat-strip.component.ts` (`vp-stat-strip`, `StatCell`; `L3Fact` becomes a
type alias so imports keep working; add `src`/`srcTitle` (the chip in `.strip-src` under the strip), max 4 cells enforced with
a dev `console.warn`). Delete `features/financas/fin-counts.component.ts` (`FinCount` → `StatCell` with `info`).
CSS in `web/src/styles.css`: phone rule = 2–3 cells one row, 4 cells 2 × 2 (`.strip:has(> :nth-child(4))`); one number size
(24 px PC / 22 px phone, design.md §2.2 «24 (strip)»; the 18 px of `fin-counts` was drift); `.wk-tiles` → `display: grid; grid-template-columns: repeat(var(--tiles, auto-fit), minmax(140px, 1fr))` with
`--tiles` set to the tile count when ≤ 4, phone two per row, three if exactly three.
Modify: the 10 `vp-l3-facts` users and 11 `vp-fin-counts` users (lists in §1.6 + the L3 list: `barometro/barometro-figure-page`,
`budget/budget-area`, `contrato/contrato`, `entity/entity.component.html`, `governo/ministro`, `influencia/eu-org`, `influencia/hearing`,
`initiatives/initiative`, `temas/tema`, `vote/vote`; `barometro/barometro.component.html`, `budget/budget.component.html`,
`financas/categorias`, `financas/entidades`, `financas/ministerios`, `influencia/eu-register`, `influencia/hearings`,
`influencia/leis`, `influencia/lobby-law-page`, `municipios/municipios`, `painel/painel`), and the hand-built strips:
`deputies/deputies.component.ts` (drop L160/L165 sizes), `party/party.component.html` L26–70, `budget/budget-amendments.component.ts`
(drop L226–229), `barometro/figure-b6, b7, b8, b9, b11, b12, b14, b16.component.ts`, `financas/category-inline.component.ts`
(`.strip-go` stays a link under the strip). **Not** `governo/governo.component.ts` (F10 does it with the same component).
Guard `tools/standards/strip.mjs`: banned outside `shared/ui/stat-strip.component.ts` and `features/governo/` (F10 removes this
allowance): `/class="strip\b/`, `/<vp-(l3-facts|fin-counts)\b/`; banned in component styles: `/^\s*\.(strip|counts|strip-n|strip-l)\b[^{]*\{/`;
`/<(div|span|li|p)[^>]*class="wk-tile\b/` (a tile is always a button or a link).
Verify: tsc; check; screenshots of every route above at 1280 and 390 + `/barometro/<id>` for four figures; check 3-cell strips are one row on 390.
Docs: design.md §7.4 rows `.strip`, `.strip.facts`, `.wk-sum/.wk-tile`, §7.9 «Key facts» (`vp-stat-strip`), §10.9–10.10, §2.2
big number row (one strip size), §7.0.

### F8 — Seletores: uma regra · medium · needs F7 and **D3**

Goal: a section's chooser looks the same for the same number of options, on PC and phone.
Modify `shared/switch.component.ts`: remove `wide` and `caption`; rule per D3 (recommended: ≤ 4 options, each ≤ 14 characters,
no count/colour → `.segctl` on both, PC inline width with the muted `label` before it; else PC = a `vp-pick` with the label
before it, phone = the existing sheet). `shared/pick.component.ts` only if it needs a `label` slot. `web/src/styles.css`
(`.segctl` PC look; `.view-tabs` kept only for `vp-fin-head`'s list tabs).
Call sites: every `<vp-switch` of §1.5 (drop `wide=`/`caption=`), and the hand-built rows: `barometro/bar-list.component.ts` L39,
`painel/painel.component.ts` L200, `deputies/ends.component.ts` L46/L66 (check: tabs `button.tab` L46 are the group switch),
`financas/entidades.component.ts` L80 (`.choice-row`), `parties/party-week.component.ts` L71 (`<select>` → `vp-switch`/`vp-pick`).
Guard `tools/standards/selectors.mjs`: `/<vp-switch[^>]*\b(wide|caption)=/` banned; `/class="choice(-row)?"/` banned outside
`shared/(filters|ui)/`, `shared/switch.component.ts`, `features/(vota-tu|defendem)/`; `/<select\b/` banned outside `shared/`.
Verify: tsc; check; screenshots `/contratos?lista=categorias /contratos?lista=municipios /contratos?lista=ministerios /entidades /mercado
/audicoes /registo-ue /leis /votacoes /iniciativas /partidos /deputados /concorrencia/<two figures> /` at 1280 and 390.
Docs: design.md §7.2 (`vp-switch` row rewritten: the one rule; the closing paragraph), §10.7, §7.0.

### F9 — Cabeçalho L3 em todas as páginas de detalhe · medium · needs F8

Goal: every detail page has the same head with the same action slots.
Modify `shared/l3/l3-head.component.ts` (`src` required; `out` max 2; `[acts]` max one; order fixed as §2.2 L11; a phone puts
the actions on one wrapping row, Fontes last), and the pages: `influencia/hearing.component.ts` (add `src`: the hearing's
receipt), `influencia/eu-org.component.ts` (add `src`), `entity/entity.component.html` (Seguir from `[chips]` to `[acts]`; the
`vp-switch` «Ver a empresa como» leaves the head for the first section's `[tools]`), `governo/ministro.component.ts` (`[path]="'/ministro/' + m.slug"`),
`barometro/barometro-figure-page.component.ts` (unchanged order check), and **convert** `deputy/deputy.component.html` +
`deputy/deputy.component.ts` + `deputy/deputy.component.css` (trail «Deputados › {party}», h1 the name, chips: party chip, círculo,
situação; `out`: «Biografia oficial»; `src`: `factItems()`; the facts row → `vp-stat-strip` with `text` cells) and
`party/party.component.html` + `.ts` + `.css` (trail «Partidos › {code}», h1 the name, `out`: «Tribunal Constitucional» (registo),
`src`: `headItems()`; Copiar ligação comes for free). Keep `vp-checked` where it is today (under the head). The not-found branches keep their plain h1.
Guard `tools/standards/l3.mjs`: a `check()` that, for the files `vote/vote.component.ts`, `initiatives/initiative.component.ts`,
`influencia/hearing.component.ts`, `influencia/eu-org.component.ts`, `entity/entity.component.html`, `contrato/contrato.component.ts`,
`budget/budget-area.component.ts`, `barometro/barometro-figure-page.component.ts`, `governo/ministro.component.ts`,
`deputy/deputy.component.html`, `party/party.component.html`, `temas/tema.component.ts`, requires `<vp-l3-head` and a `[src]=`
on it, and bans `<h1(?![^>]*>[^<]*n[ãa]o encontrad)`; banned everywhere: `/\[path\]="'[a-z]/` (a path without «/»).
Verify: tsc; check; screenshots of all twelve pages at 1280 and 390; click-free check that «Copiar ligação» is in each PNG.
Docs: design.md §7.9 (the head row: fixed action order, deputy and party now L3 heads), §6.5 «A detail page», §7.0.

### F10 — Linha que abre: Governo (com o Primeiro-Ministro), Deputados, Partido · medium · needs F9 (and F12 for the final sweep)

Goal: every row that opens is the orow shell; the Prime Minister is a full row.
Modify `features/governo/governo.component.ts`: the `.stats` rows become `<ol class="orows">` of `li[vp-orow]` (key = slug,
label = name) with the table's own grid inside `.orow-h` (keep `.stats-head` sort buttons and the column template), the name as
`<vp-orow-name [link]="['/ministro', m.slug]">`; delete `.toggle` CSS (L150–153, L183) and the `.stats-row:hover` tint (the shell
owns it). **The PM row:** the first `li[vp-orow]` with key `pm`, `vp-orow-name` without link (no L3 page) + a muted
`small` «Primeiro-Ministro», the same five value cells (Audições «—»), and `[orow-open]` = `.od`: `.od-what` «Primeiro-Ministro,
{government.name}.», the answers line (the same sentence pattern as a ministry's opened row, L99), and `.od-acts` with
«Portal do Governo ↗» (`f.primeMinister.page`); no «Ver página completa» (no L3). It is not sorted with the ministries: always
first. The opened state goes in the address like the rest (`?abrir=pm`) if the page already keeps `abrir`; it does not today, so
keep the signal. Replace local `nf` by `core/format`. Strip → `vp-stat-strip` with `src` (no `.src-cell`, delete L131–133).
Then the same conversion for `features/deputies/deputies.component.ts` (copy the Governo result: it is its sibling), and in
`features/party/party.component.html` the `button.row-btn` / `button.all` rows → `li[vp-orow]` with the chevron after the label and
the count as the value cell (they open `vp-initiative-list` / `vp-vote-list` in `[orow-open]`).
Guard `tools/standards/rows.mjs`: banned `/class="(stats-row|toggle|row-btn|pm-row)"/`, `/class="all"[^>]*aria-expanded/`, and
`/<span class="caret"/` (a caret is only the shell's button); remove the `features/governo/` allowance from `strip.mjs`.
**Final sweep (only once F12 is done):** run every rule file; screenshots of the 40 main routes from `docs/design.md` §10 «The
test» list at 1280 and 390; fill the last §7.0 rows; §14 «Known drift»: delete the fixed items (4 chevron glyphs, 7 rows);
move this plan's row in `docs/ToDo/README.md` to «built, waiting for the owner's review».
Verify: tsc; check; screenshots `/governo /deputados /partido/<slug>` at 1280 and 390, before and after; open-row screenshots are
not possible headless without clicks — use `?abrir=` where the page supports it, else say so.
Docs: design.md §6.5 «Governo» (the PM is a full row that opens: his answers + Portal do Governo), §7.3 (Deputados/Governo
tables are orow lists), §7.4 «Ranked list on a phone» bullet, §7.0.

### F11 — Vota tu: o modelo de entrada + 4 jogos · large · needs F1 and **D1, D2, D6**

Goal: `vota-tu-entry.ts` exists and Rápido e simples, Faz maioria, Dizem e fazem? and Às cegas use it.
Create `web/src/app/features/vota-tu/vota-tu-entry.ts` (§2.4). Modify `catalogo.ts` (add `rule: string` per game: ≤ 3 sentences,
written from each game's long RULE, no new claims; the owner reviews them), `vota-tu-shared.ts` (`fieldPicker` gets `max`;
`importa` tiles count per D2; `bar` unchanged), `vota-tu-mini.ts` (`startView`), `vota-tu-maioria.ts` (`startView`; the button
«Começar», act unchanged), `vota-tu-claras.ts` (`startView`; `.ac-lanes` as `extra`, light), `vota-tu-cegas.ts` (`capa`, `view`
step name '' on the entry, `wrap: this.frame`), `vota-tu.component.css` (`.vt .entry`, `.entry-h`, `.entry-k`, the disabled
Começar, remove `.mini-count`, `.mini-h`, `.mini .btn.wide`; per D6 wrap every `.vt.g-cartas` selector as
`.vt.g-cartas:not(:has(.scr.entry))` so the Maioria entry is light).
Guard `tools/standards/vota-tu.mjs`: banned in `features/vota-tu/` outside `vota-tu-entry.ts`: `/Escolh(e|am) pelo menos/`,
`/Junt(a|em) outro tema/`, `/class="mini-count"/`, `/class="intro"><h1/`; outside `vota-tu-entry.ts` and the F12 files
(`vota-tu-funil.ts`, `vota-tu-dois.ts`, `vota-tu-percurso.ts`, comment «F12 removes»): `/S\.(fieldPicker|importa)\(/`.
Verify: tsc; check; screenshots `/vota-tu?jogo=mini /vota-tu?jogo=cartas /vota-tu?jogo=claras /vota-tu?jogo=cegas` at 1280 and 390
(the entry is the first screen, no clicks needed); the four entries must have the same header, title size, picker order, button
position and height. prose.mjs on the four.
Docs: design.md §13.1 (a new paragraph «Every game's first screen (07-12-2026)» that supersedes the «Com quem jogas?…» bullet;
the old bullet gets «superseded»), `docs/funcionalidades.md` only if it has an entry for these screens (grep «Com quem jogas»;
add one line with the date), §7.0 row Game entry.

### F12 — Vota tu: os outros jogos + a data verificada · medium · needs F11 and F2

Goal: Linhas vermelhas, A dois, O teu percurso (act-1 picker) and Posso votar? on the template; one «Verificado» date; Vota tu
formatters through `core/format`.
Modify `vota-tu-funil.ts` (`themes()` → `entry`; `stepName` '' and no Recomeçar on `themes`; the funnel diagram not drawn on the
entry; the journey `door` untouched), `vota-tu-dois.ts` (`inicio()` → `entry` with `extra` = stage + name fields; «Escolham» →
the shared singular wording; step name '' on the entry), `vota-tu-percurso.ts` L800–836 (its «Com quem jogas?» copy → `S.fieldPicker({min:3,max:5})`;
keep `lifePicker` and the area tiles: Percurso ranks its picks, a game-specific behaviour; its button stays «Continuar»
inside the shared `.ready`), `vota-tu-primeira.ts` (strip only; «Verificado a» via `dateNum`), `vota-tu-shared.ts` (`dt`, `MES`
→ `core/format`; `POOL_RULE` date via `dateNum`; one `verifiedLine()` used by every game's rule), `claras-rules.ts` (`nf`),
`vota-tu.component.css` (remove `.dm-start .ready` overrides L1592–1594 if the shared `.ready` covers them).
Guard: in `tools/standards/vota-tu.mjs` remove the F12 allowance; in `tools/standards/format.mjs` remove the `features/vota-tu/` allowance.
Verify: tsc; check; screenshots `/vota-tu?jogo=funil /vota-tu?jogo=duo /vota-tu?jogo=primeira /vota-tu/percurso` (cover; act 1 needs a
click — say so) + the four of F11 again at 1280 and 390: all eight first screens side by side.
Docs: design.md §13.1 (Funil, A dois, Percurso entries; «Verificado» date), `docs/fluxos/vota-tu-percurso.html` and
`docs/fluxos/site.html`: grep for `fieldPicker`, `importa`, `Com quem jogas`, «Começar» and update the boxes that name these
functions; §7.0.

### 3.1 Ordem e paralelismo

```
F1 ─┬─ Track B: F2 → F3 → F4 → F5 → F6 → F7 → F8 → F9 → F10 (final sweep)
    └─ Track A: F11 ──────────→ F12 (starts when F11 AND F2 are done)
```
- **Parallel:** Track A (F11, F12) runs beside Track B; they share no source file. Shared docs: design.md (A edits §13.1 and its
  §7.0 row only; B never edits §13.1) and `tools/standards/` (one file per phase). Re-read before each Edit.
- **Sequential inside Track B:** each phase touches files of the next (styles.css, the Finanças/Influência screens, party and
  deputy pages), so they never run at the same time.
- F10's final sweep waits for F12.

---

## 4. Riscos

1. **Visual regressions on 40+ screens** in F5–F8. Mitigation: before/after PNGs at 1280 and 390 per phase; the owner reviews the
   working tree before any commit.
2. **`:has()` on the Maioria entry** (F11): supported by every browser the site targets (it already uses `:has` in styles.css);
   no-JS/old browsers show the dark entry, acceptable.
3. **Address-driven opened rows** (`?abrir=`): Governo and Deputados do not keep the open row in the address today; F10 keeps that
   (no new behaviour).
4. **Wording changes** reach the scraper-free site only; no data files change. `ROW_WORDS` and `entryStatus` texts are pt-PT
   and short (§2.2 «Words»).
5. **The guard's allowances** (F5→F6, F7→F10, F11→F12, F2→F12) must be removed by the named phase; F10's sweep checks none remain
   (`grep -n "removes" tools/standards/*.mjs` → nothing).
6. **Two plans overlap** (`plano-biblioteca-ui.md`): F1 writes the hand-over note so nobody builds `vp-more` twice.

---

## 5. Decisões do dono (responder numa mensagem: «D1 A, D2 C, …»)

| # | Question | A | B | C | Recommend |
|---|---|---|---|---|---|
| D1 | A game's first-screen **title** | the game's **question** from `catalogo.ts` (`ask`: «Quem sobrevive às tuas linhas vermelhas?»), the name in the strip above | the **name** («Linhas vermelhas») as the title, the question under it | — | **A**: the hub tiles already lead with the question; one question per screen |
| D2 | **Count on a topic tile** («46 perguntas / 45 leis / 76 propostas») | the bare number only («46»), the game's unit said once in the status line | «N leis» on every game (mini and Dizem e fazem? count the laws behind their questions/proposals) | each game keeps its unit word | **A** |
| D3 | **Selector look** for a section's chooser | ≤ 4 short options → segmented control on PC **and** phone; more → dropdown (`vp-pick`) on PC, sheet on phone | PC underline tabs for ≤ 4, dropdown above; phone as today | PC chips for all; phone as today | **A** |
| D4 | **Source chip wording** | «Fontes» always (the receipt lists how many); page footers say «Dados: …» | «Fonte» for one, «Fontes (N)» for several (today) | «Fontes (N)» always | **A** |
| D5 | **«Ver mais» grammar** | in place: «Mostrar mais 10» + muted «faltam 303» (singular «falta 1»); collapse «Mostrar menos»; to another page: «Ver todas as 45 votações ›» | in place «Ver mais 10 · faltam 303»; «Ver menos»; «Ver todas (45) ›» | «Mostrar mais (303)» / «Ver todas (45) ›» | **A** (§11's verbs: «Mostrar mais», «Ver») |
| D6 | **Faz maioria** entry (all-dark today) | light like every other entry; dark from the agenda on | stays dark from the first screen | — | **A** |
| D7 | **Dates on screen** | `03-12-2026` everywhere a date stands alone (rows, facts, flags, «Verificado»); «3 dez» only on chart axes and a phone row's muted line; «3 de dezembro de 2026» only inside sentences | «3 dez 2026» everywhere a date stands alone (year dropped in the current year) | today's mix | **A** (§11 already says DD-MM-YYYY) |
| D8 | **The words in a row's number slot** | number + one word, no glyph: votações · nomes · **ouvidos** (laws **and** hearings: «12 ouvidos», no pessoas/entidades) · **dias** (+ the green «Consulta até 12-12-2026» flag in the kicker) · money + «custos» / «orçamento» / «receitas» · «pessoas» (EU staff, ETI in the opened row) · step «3/6 etapas» | the same words with a small glyph before the number (● dias, € money, ◔ etapas) | keep today's words (ouvidos / pessoas / entidades / dias para opinar / orçamento total) | **A**: the state glyphs ✓ ✕ ● already live in the date column; a second glyph system would be noise |

Decided by this plan (no owner input needed, they follow rules already written in design.md): one strip number size,
24 px (§2.2; the 18 px Finanças counts were drift); strips keep ≤ 3 cells in one row
on a phone (§7.4, §10.9 — the CSS is fixed to match); tiles are equal width and two per row on a phone (§7.4); a source chip is
never a strip cell or inside a sentence (§7.8); money is written «M€» glued with NBSP (as `entity.format.ts`); every row that
opens is the orow shell with the chevron after the name (§7.3).
