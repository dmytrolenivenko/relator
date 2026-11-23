# O que defendem: hot themes, and from a dictionary to a page you read in 30 seconds

> **Written 17-11-2026, nothing built.** The owner on `/o-que-defendem`: "GREAT, I love this, make it BETTER. Right
> now it looks like a dictionary, tons of text." Two asks, in this order: **(1) add hot themes**: immigration, the EU
> laws on it, and a few more; **(2) a lot of improvements**: less text, better graphs, better presentation and text
> placement, in Relator's design.
>
> Code: `web/src/app/features/defendem/` (html 360 lines, ts 277, `defendem.ts` 231, css 271);
> data: `tools/programas/defendem-data.mjs` + `defendem-topics.mjs` → `web/public/programas/defendem.json`
> (9 programmes, 9,035 quotes, 13 themes, 148 topics). Parliament: `web/public/data/votes.json` (daily).
> Related: [plano-percurso-8.md](plano-percurso-8.md) puts this page inside «O teu percurso»: everything built
> here must be a component the Percurso can reuse (§7).

**Fixed rules that hold for the whole plan**

1. **Quotes stay word for word.** No AI and no rewriting on quote text. Visual emphasis (bold opening words,
   clamping to two lines with «…ler tudo») is allowed; changed words are not. Test: quote bytes identical to the frozen files.
2. **Automation only.** Hot themes are fixed word-stem lists, like the 148 topics. The Parliament side is a fixed
   rule over `votes.json` titles, so new bills join without anyone touching it.
3. **Silence is never a stance.** A party that writes nothing on a hot theme shows an empty ring and «não escreve sobre
   isto», never "against". On hot themes the silence is itself news, so it is drawn and not hidden.
4. **No left/right, no "pro/anti".** No axis, no labels like "a favor da imigração". Party order stays `order()`.

---

## DECISION 17-11-2026 (owner): no new screen

> "We can ONLY add a new screen if there is a NEW feature coming. What we have is more than enough. We have to IMPROVE and
> incorporate hot topics." So: **no new route, no new page.** Everything here lands inside `/o-que-defendem`:
>
> 1. **The theme picker becomes a heat board** (prototype D): one board of 18 subjects (the 13 themes + the 5 new ones, marked
>    «Novo»), **tile size = heat, from hottest to coldest** (4 sizes). It replaces today's 13 equal tiles. Same place, same
>    `?tema=` link.
>    **Only the 6 hottest show as big squares; a «+ 12 assuntos mais calmos» button opens the rest** (owner's idea, like an analytics overview; 6 is the default, 5–10 is the range to try).
> 2. **The subject view is the picked layout** (A, B or C) replacing today's topic table and walls of quotes, for every subject.
> 3. **«Escreveu / Votou» and the EU law card** go inside that view, not on a page of their own.
> 4. The party view, the compare chips and Às cegas stay; they get the text cut in step 5.
>
> **Heat rule (fixed, automatic, printed on the board):** laws and recommendations that **came into Parliament in the last 180
> days** on the subject (themes: by the competent committee; new subjects: by the bill-title words). Measured today: Finanças 44 ·
> Justiça 24 · Infraestruturas 22 · Saúde 22 · Trabalho 16 · **Imigração 11** · **Segurança e crime 10** · Cultura 9 · Educação 6 ·
> **Corrupção 3** · Economia 2 · … · **Guerra/NATO 0**. Volume of programme text was tried first and rejected: it makes the broad
> themes "hottest" and the real hot topics coldest (it measures size, not heat). The rule must run **daily in the browser** from
> `votes.json` (the page already loads it); the programme file stays static. Open for the owner: the 180 days (or 90), and whether the 5 new
> subjects keep their «Novo» tag for ever. Heat is small-number data (a few bills): the board always prints the number.

## 0. Progress

| Step | State |
|---|---|
| 0 Owner picks the hot themes | **Done 17-11-2026** (§6) |
| 1 `HOT` stems + `acts` + tests + regenerate | **Done 17-11-2026.** `tools/programas/defendem-hot.mjs`, `tools/test/defendem-hot.test.mjs` (12 tests), `defendem.json` now carries `hot` + `h` per quote (2.14 MB). Counts: Imigração 209 · Segurança 499 · Corrupção ~198 · Guerra/NATO/Europa ~218 · Costumes ~262. Stems were reviewed by printing the words each one matched; every false positive found is pinned in a test (visto que / visto prévio, serviço nacional de saúde, neutralidade carbónica, áreas marinhas, prescrição, no estrangeiro…). Bill rule: Imigração picks 18 laws incl. the two EU Pact bills (75, 76/XVII) with their Regulation/Directive numbers → EUR-Lex CELEX. |
| 2 Three interactive prototypes on real data | **Built, waiting for the owner's pick.** Open `docs/prototipos/defendem-quentes/a.html` (Cartaz), `b.html` (Debate), `c.html` (Quem diz o quê) in a browser; `node docs/prototipos/defendem-quentes/build.mjs` regenerates `data.js`. All five themes, 390 and 1280 px checked. |
| 2b Heat board (D) | **Built 17-11-2026:** `docs/prototipos/defendem-quentes/d.html` |
| 3a The board in the real page | **Built 17-11-2026** inside `/o-que-defendem` (no new route): `heatBoard`/`mergeHot` in `defendem.ts` (tests), board on the site's own `.tile`, hot data folded in as themes. See `docs/funcionalidades.md` E6. |
| 3b Debate in the real page | **Built 17-11-2026:** a 4th tab (first and default, `?vista=debate`) on the same screen, made of the site's `.pc` cards; the owner picked the Debate idea ("I kinda like Debate, design weak, stick to Relator"). Comparar (the table) stays as the 2nd tab. Waiting for the owner's assessment. |
| 4 «Escreveu / Votou» + «A lei europeia» | **Built 17-11-2026** inside Debate, on request (votes.json is loaded only when asked). |
| 5 Text cut | **Built 17-11-2026:** one-line hero, «Manter e recusar» (1 quote per party, +N), party page opens each theme on 1 proposal, shorter hints. |
| 6 Game + search | **Partly:** «Às cegas» lists the hot subjects first and opens on Imigração; search results unchanged. |
| 7 Docs | **Done** (funcionalidades E6, design.md, tools/programas/README). |
| 8 Relator look (23-11-2026) | Owner: "great idea, bad design, confusing, themes weirdly shaped". 3 new prototypes built from the site's own styles.css (section-head, view-tabs, .choice, rank-list, filter-bar), real data for all 18 subjects: `docs/prototipos/defendem-relator/` a.html **Lista** (Partidos grammar: subjects as ranked bar rows, one column chart per topic, quote rows), b.html **Grelha** (topic × party dot grid + votes in the same columns), c.html **Frente a frente** (2 parties side by side + «E votaram igual?»). `node docs/prototipos/defendem-relator/build.mjs` regenerates data.js. **Owner liked all three (23-11-2026) → BUILT the same day** on branch `defendem-relator`: Debate = A, Comparar = B, Um partido = profile + C (a 2nd party); one theme picker; Às cegas removed from this page. funcionalidades E6. |
| rest | Open, start after the pick (picker = D, subject view = A/B/C), all inside `/o-que-defendem` |

Not yet in the shipped page: the Angular `/o-que-defendem` is untouched. `Entry` in `defendem.ts` still lacks `h`.

---

## 1. Why it reads like a dictionary (the diagnosis)

| # | Problem | Where |
|---|---|---|
| 1 | **Explanation before content.** Every `h2` has a grey sentence of 20–40 words under it; there are 7 «Como se lê / Como se conta» folds; the hero lede is 35 words. | `.sec-h p.muted`, `rule*` |
| 2 | **The main chart is a table of numbers.** «Quem escreve sobre o quê» is topic × party with counts: you must read 12 rows × 9 numbers to see anything. | `.mx` |
| 3 | **Opening a row dumps a wall.** Up to 9 columns × 5 full quotes = 45 paragraphs at once, all the same weight. | `.qgrid` |
| 4 | **Keep / refuse = two more walls** of quotes under a long title. | `section.keep` |
| 5 | **Party view = 13 lists** of 5 quotes each, one below the other: literally a dictionary. | `.pt-th` × 13 |
| 6 | **Every quote looks the same:** no first-words hook, no hierarchy, page link at the same weight. | `q` everywhere |
| 7 | **Themes are administrative.** The 13 tiles are ministry names («Finanças e administração pública»). What people argue about (immigration, crime, corruption) is buried 2 levels deep, split over 3 themes. | `.tiles` |
| 8 | **Parliament is a footnote.** A bar of «aprovadas/rejeitadas» counts at the end, never the actual votes next to the words. | `section.parl-w` |

What already works and stays: the faces, the party chips, the ★ «Os teus assuntos», the 100-square waffle, Às cegas, the pág. N links.

---

## 2. Part 1: Hot themes («Temas quentes»)

### 2.1 What they are

A hot theme is a **cross-cutting set of topics** over all 13 themes (immigration lives today in `justica.imigracao`,
`trabalho.imigracao` and `externos.migracoes`). New export `HOT` in `defendem-topics.mjs`, same format as `TOPICS`
(topic id, label, word-stems), plus one stem list **`acts`** that picks the theme's bills from `votes.json` by title.
`defendem-data.mjs` writes `hot: [...]` and a `h` field per quote. The page shows them **first**, as big cover tiles,
above the 13 normal themes (those become a compact row of chips).

### 2.2 The candidates, measured today (probe stems, first version)

Quotes found in the 9 programmes, before stem review:

| Hot theme | Quotes | AD | PS | CH | IL | L | PCP | BE | PAN | ADN | Parliament (XVII) | Verdict |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| **Imigração e nacionalidade** | 242 | 35 | 37 | 39 | 9 | 49 | 6 | 22 | 32 | 13 | **29 bills**: Nationality Law (1/XVII, 20/XVII), Foreigners Law (3/XVII), **EU Pact (75/XVII, 76/XVII)**, SNS for non-residents (637, 638, 786), social support (177/XVII), detention of minors (650/XVII) | **Yes, the flagship** |
| **Segurança e crime** | 212 | 38 | 26 | 43 | 10 | 23 | 9 | 12 | 36 | 15 | rule over Código Penal / polícia titles | Yes |
| **Corrupção e transparência** | 166 | 24 | 30 | 23 | 8 | 23 | 7 | 10 | 39 | 2 | enriquecimento, lobby, transparência titles | Yes |
| **Guerra, NATO e Defesa** (Ucrânia, Gaza, 2 %) | 56 | 11 | 10 | 1 | 6 | 14 | 3 | 5 | 6 | – | defesa / Ucrânia / Palestina votes | Yes |
| **Costumes e liberdades** (eutanásia, aborto, drogas, trabalho sexual, género e LGBT) | ~95 | 2 | 8 | 6 | 1 | 29 | 2 | 22 | 22 | 6 | eutanásia, IVG, identidade de género votes | Yes, **silence is the story** (AD 2, IL 1) |
| **Europa: soberania ou mais União** | 33 | 2 | 3 | 11 | 1 | 5 | 6 | 2 | 1 | 2 | few | Maybe: fold into Guerra/NATO as «Europa e o mundo»? |
| **Quem paga impostos** (fortunas, herança, IRS Jovem, taxa única) | 29 | 2 | 1 | 3 | 2 | 9 | 3 | 5 | 4 | – | OE amendments | Maybe: thin |
| Touradas e caça | 9 | – | – | – | – | 1 | – | 2 | 6 | – | few | **No**: too thin, goes into Costumes |

### 2.3 The flagship: Imigração e nacionalidade, its topics

| Topic | Quotes (probe) | Note |
|---|---|---|
| Entrada, vistos e AIMA | 40 | all 9 parties write here: the best head-to-head topic |
| Asilo e refugiados | 45 | L 16, PAN 8 |
| Integração, língua e direitos | 33 | all 9 |
| Fronteiras, Pacto europeu e retorno | 22 | AD 9: the EU Pact is a Government topic |
| Racismo e discriminação | 18 | BE 9 |
| Nacionalidade | 16 | **needs stem care**: PS «não-referência à … nacionalidade» and CH «residentes de nacionalidade portuguesa» are not about the Nationality Law |
| Trabalho imigrante e tráfico | 11 | |
| Apoios e SNS a estrangeiros | **3** | but **4 bills** in Parliament: «not in the programme, but in Parliament» is a finding the page must show |

### 2.4 «A lei europeia» (the EU ask)

The EU Migration and Asylum Pact is already in our data: bills **75/XVII and 76/XVII** "assegura a execução dos
Regulamentos (UE) 2024/1347, 1348, 1349, 1350, 1351, 1356, 1359". Rule, no hand-kept text: read the regulation
numbers out of the bill title by regex → link each to EUR-Lex by CELEX (`32024R1351`). The card shows: the
EU rule (number + EUR-Lex link), the Portuguese bill that carries it out, its date and result, and how each party
voted (faces in three groups: a favor · abstenção · contra). Later the same rule serves any hot theme whose bills
name an EU regulation or directive.

### 2.5 Steps for Part 1

1. Write `HOT` stems for the 5 "Yes" themes; review **every** quote of Imigração (242 is readable in one pass) and a
   40-quote sample of each other; fix stems, never quotes. Watch for vocabulary that only one side uses
   («imigração ilegal», «regularização», «remigração», «pessoas migrantes»): both must be in.
2. `acts` stems over `votes.json` titles; list what they pick; review.
3. Tests in `tools/test/defendem-data.test.mjs`: stems pinned, hot data current, quote bytes unchanged.
4. Run `node tools/programas/defendem-data.mjs`; size budget: `defendem.json` must stay under ~2.3 MB (store only ids
   on `h`, not text).

---

## 3. Part 2: Improvements

### 3.1 Text budget (applies to every screen)

- **One line under the h1**, max 15 words. h2s become **questions** («Quem fala de vistos?»), with no grey sentence under them.
- **Max ~40 words of non-quote text visible per screen.** All rules go into **one** «Como se lê» fold at the bottom of the page.
- Numbers get 2–4 word labels; anything longer moves behind ⓘ.
- Quotes: **opening words bold** up to the first comma/colon or 8 words (same text, only weight), clamp at **2 lines**,
  «ler tudo» opens it in place. pág. N becomes a small chip.

### 3.2 New pictures

| Picture | Replaces | What it shows at a glance |
|---|---|---|
| **Cover of a hot theme**: big number + the 9 faces sized by how much each writes, empty rings for silence | hero + `heads` | who talks about it and who does not |
| **Bubble matrix**: topic × party, circle area = quotes, empty ring = silence; rows sorted by how many parties write | `.mx` numbers | where parties clash (full rows) and who avoids what (empty columns) |
| **One quote per party**, as a swipeable deck of cards per topic (face, bold opening, 2 lines, ‹ › to the next quote of that party) | `.qgrid` wall | a 9-voice debate you read one card at a time |
| **«Escreveu / Votou» strip** per party on the hot theme's key bills: one quote on the left, vote chips on the right | `parl-w` count bars | words and votes side by side, no verdict |
| **Vote board of a key bill** (Nationality Law, EU Pact): 3 groups of faces | — | the actual vote, the most political fact we have |
| **Party view: waffle + top 5 topics as bars + one quote per theme**, the other quotes behind «ver as N» | 13 lists | what this programme is about, in one screen |
| **Keep / refuse as two short stacks** of 1 quote per party, «+N» to open | `section.keep` | who wants to keep what, without 2 walls |

All charts follow the site's rules: grow in when seen, neutral greys, colour only for parties (`colorOf`), same
`vp-*` pieces as Deputados/Partidos where they fit (see `docs/design.md`).

### 3.3 Layout of the page after the change

```
h1 O que defendem os partidos            (one line)   [Começa às cegas]
[ Temas quentes:  Imigração | Segurança | Corrupção | Guerra e NATO | Costumes ]   ← big cover tiles
[ Todos os temas: Saúde · Trabalho · Educação … ]                                     ← compact chips
[ Comparar | Um partido | Às cegas ]   [party chips]   [Procura…]

Theme open:
  Cover (number + faces)
  Bubble matrix  → tap a row → card deck for that topic (in place)
  Escreveu / Votou  (hot themes)  +  «A lei europeia» (Imigração)
  Querem manter / Dizem que não   (two short stacks)
  Como se lê ▸
```

With **2 parties chosen**, the bubble matrix turns into **Frente a frente**: two columns, one quote each per topic,
aligned, ‹ › to step (the duel already exists in «Diz e faz»: reuse it).

### 3.4 Phone

Cover tiles scroll sideways; the matrix keeps the topic column sticky and scrolls the parties; the card deck is a
swipe; «Escreveu / Votou» stacks per party. Checked at 390 and 1280 px, from a fresh `ng serve`, before reporting.

---

## 4. Order of work

| Step | What | Done when |
|---|---|---|
| 0 | Owner picks the hot themes (§6) | answers in this file |
| 1 | Part 1 data: `HOT` stems + `acts` + tests + regenerate (§2.5) | Imigração 100 % reviewed, tests green |
| 2 | **3 interactive HTML prototypes** on real Imigração data, structurally different (§5); owner picks | one picked |
| 3 | Build the picked one in Angular: hot covers, bubble matrix, card deck, text budget | 390/1280 screenshots |
| 4 | Parliament layer: «Escreveu / Votou», vote board, «A lei europeia» (EUR-Lex by rule) | Imigração shows the EU Pact vote |
| 5 | Party view and keep/refuse redone (§3.2) | no screen longer than ~2 phone heights before a fold |
| 6 | Search results restyled as cards; Às cegas offers hot topics first | — |
| 7 | Docs: `funcionalidades.md` (1.41, E6), `docs/design.md` for new pieces, `tools/programas/README.md`, `fluxos/*.html` for the votes join | same commit as the code |

---

## 5. The three prototypes (step 2)

Same data (Imigração, 9 parties), each fully clickable, each linking to the others, neutral colours.

- **A · Cartaz** (poster): cover + bubble matrix; tap a bubble → that party's card deck for that topic pops in place.
  Reading mode: **scan the grid, dig into one cell**.
- **B · Debate**: topic by topic down the page, each topic a row of 9 cards (one quote per party, silence = empty
  card), the vote board at the end of each topic that has a bill. Reading mode: **scroll a conversation**.
- **C · Quem diz o quê** (sorting board): one quote at a time, big, no party; you place it, the face shows after;
  at the end the matrix fills with your marks. Reading mode: **play first, read later** (Às cegas grown into the
  comparison).

---

## 6. Questions for the owner

> **Answered 17-11-2026 ("I like it, go"):** all as recommended. Five hot themes: Imigração, Segurança, Corrupção,
> Guerra e NATO (Europa folded in: «Guerra, NATO e Europa»), Costumes (touradas folded in). Impostos dropped as a hot
> theme (it stays in Finanças). Silence drawn: yes. Escreveu / Votou without a verdict: yes. Hot themes become the
> default topics of Às cegas and the Percurso: yes.

1. **Which hot themes?** Proposed: Imigração, Segurança, Corrupção, Guerra e NATO, Costumes. Europa and Impostos
   thin: merge or drop? Touradas inside Costumes?
2. **Costumes**: AD writes 2 quotes and IL 1. Show it anyway, with the silence drawn? (Recommended: yes, it is the point.)
3. **Votes next to quotes**: «Escreveu / Votou» puts a party's words beside its votes, without saying whether it kept
   its word. OK as is?
4. Should the hot themes also become the default topics of «O teu percurso» and of «Às cegas»?
