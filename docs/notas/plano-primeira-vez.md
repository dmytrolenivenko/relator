# Plan: «A tua primeira vez a votar» (C2.7, rebuilt)

Status 11-11-2026: **plan, nothing built.** It replaces C2.7 of [`plano-percurso-voto.md`](plano-percurso-voto.md) (the five-row
text page), which was never built because hand-copied text with a date breaks the automation-only rule.

Decisions already taken (11-11-2026):

- **Not a page of links and not a page of text.** The reader gets two things in Relator's own form: an animation (**A**, a
  fourth part of the explainer) and a game (**B**, a swipe round inside Vota tu).
- **No row on voting from abroad.** It is the one fact that changes with the type of election (postal vote only in the
  Legislativas, none at all in the Autárquicas). Everything left reads the same for every election.
- **Every fact comes from the pipeline.** A daily step reads the official pages and writes `primeira-vez.json`. No number, no
  answer and no date is typed into the art, the captions or the game. If a page changes shape, the step stops and the site keeps
  the last good file.
- **Licence:** the CNE and Portal do Eleitor show only «©», as the AR glossary does. `glossary.mjs` already copies an unlicensed
  official page word for word, and `fontes.md` §6 clears licences "before selling, not before the free site". The same applies
  here, with a row in that table.

Order: **1** the step, **2** B, **3** A. B is cheaper and tests the data end to end; A then starts with the facts already flowing.

---

## 1. What the reader gets

### A. «O teu dia de voto» (explainer, part 4)

Your grey dot (the explainer's "you", warm grey) gets through a first vote in step mode, one tap per step, rewound on the way
back. There are five phases:

| # | Phase (background) | What happens on stage | Fact under it (from the data) |
|---|---|---|---|
| 1 | Já estás inscrito (cream) | The dot turns 17; a card with its name slides into a box of cards: it is in the register. At 18 the card turns from outline to full. | Registration is automatic from 17; you can vote if you turn 18 on election day. |
| 2 | Leva um documento (sky) | The dot packs a citizen card. Variant: no card, so a passport or driving licence instead; then nothing at all, so two neighbour dots step up and vouch for it. | What to bring, word for word. |
| 3 | Abre às 8 (sage) | A school (Portuguese polling stations are usually schools). The clock on the wall reaches the opening hour, the door opens, the dot goes in, the booth, the ballot folded in four, the urn. | Opening hour. |
| 4 | Fecha às 19… (sand) | The clock reaches the closing hour while a short queue is still outside. The door shuts behind the queue, and the queue still votes. | Closing hour and "only those inside may still vote". |
| 5 | Não podes no domingo? (lilac) | A calendar of the two weeks before. The request window lights up, then the early-voting day; the dot votes in another town on the map. | The early-voting request window and day, in any município. |

There is a closing board with no text in the art. Below it is an HTML end block, the same shape as part 3's hand-over: «Achas que
já sabes? Testa em 1 minuto.» → **B**, and «Começar o percurso →» → `/vota-tu`.

### B. «Posso votar?» (Vota tu, a short round)

Six swipe cards. Each card is **an official CNE question, word for word** («Não tenho documento de identificação. Posso votar?»).
Swipe right means **Sim** and swipe left means **Não**; there is no up or down. After each swipe the card flips to the **official
answer, word for word**, with a closed fold for the page link. The end screen reads «Sabias N de 6». Below it are the six
questions with their answers, each opening in place, then the fixed end buttons in one column: share, another game, again.

What it is not: no ranking, nothing stored, not in the caderneta, not in «Em 3 de 3», not a fourth "featured" game. It is not a
party game, so it sits next to the hub's «Como funciona o Parlamento?» link as a second quiet link, in the same shape.

### Entry points

| Where | What | Opens |
|---|---|---|
| Journey door (`.door`) | `Primeira vez a votar? O que precisas saber →` (the text C2.7 already fixed) | A |
| Hub | Quiet link under the primer, same shape: «Primeira vez a votar? Testa: posso votar?» | B |
| Proof card footer (`.prova`) | One quiet line | A |
| `?jogo=primeira` | Straight into B (as `?jogo=funil` does) | B |
| Explainer index | Fourth part card | A |
| End of A | «Testa em 1 minuto» | B |

---

## 2. Sources, and the rule for each fact

Checked 11-11-2026: robots.txt allows both sites. The CNE asks for `Crawl-delay: 10`. The pages are plain server-rendered HTML,
with no script needed to read them.

| id | Page | Where the text is | Used for |
|---|---|---|---|
| `cne-faq-95` | `https://www.cne.pt/faq2/95/3` «Recenseamento / Direito de Voto em Portugal» | Drupal Views list: question in `views-field-title`, answer in `views-field-body`, section subtitles in `views-field-field-sub-titulo` | A1, B cards |
| `cne-faq-106` | `https://www.cne.pt/faq2/106/3` «Voto antecipado em Portugal» | same | A5, B cards |
| `cne-faq-108` | `https://www.cne.pt/faq2/108/3` «Votação em Portugal» | same | A2, A3, A4, B cards |
| `pe-voto-antecipado` | `https://www.portaldoeleitor.pt/pt/Eleitor/VotarAntecipadamente` (SGMAI) | SharePoint rich-text field `ms-rtestate-field` (the same field `glossary.mjs` reads on parlamento.pt) | A5 dates |
| `pe-onde-se-vota` | `https://www.portaldoeleitor.pt/pt/Eleitor/OndeSeVota` (SGMAI) | same | A1, "how to check" (recenseamento.pt, SMS 3838) |

`3` is the Legislativas FAQ. These four facts read the same for every election, so the step reads only that one, as a fixed
constant in `constants.mjs` with a comment saying why.

Not used: the Portal do Eleitor election FAQs (`/pt/Faqs/AR`…) and the CNE «voto no estrangeiro» page both quote one past
election's dates. «Votar pela primeira vez» on the Portal do Eleitor is an empty page (checked 11-11-2026).

### 2.1 The facts for A (fixed rule each, all must pass or the step stops)

| key | Source · question / passage | Rule | Value today |
|---|---|---|---|
| `registo` | 95 · «Sou cidadão português e resido em território nacional. O que devo fazer para me inscrever no recenseamento eleitoral?» | The answer, whole; `idade` = the number in `maiores de (\d+) anos` | 17 |
| `dezoito` | 95 · «Posso votar se fizer 18 anos no dia da eleição?» | The answer, whole; must start `Sim` | Sim |
| `verificar` | `pe-onde-se-vota` · the field's first paragraph | Whole; must contain `recenseamento.pt` and `3838` | |
| `documentos` | 108 · «Quais os documentos de que preciso para votar?» | Whole; must contain `passaporte` and `carta de condução`, which A draws | |
| `semDocumento` | 108 · «Não tenho documento de identificação. Posso votar?» | Whole; must contain `dois eleitores`, which A draws | |
| `horario` | 108 · «No dia da eleição, em que horário posso votar?» | The first two sentences; `abre`, `fecha` = `Após as (\d+) horas e até às (\d+) horas`; must also contain `só podem votar os eleitores que se encontrem na assembleia de voto` | 8, 19 |
| `antecipado` | 106 · «O que é o voto antecipado em mobilidade e onde se exerce?» | Whole | |
| `antecipadoDatas` | `pe-voto-antecipado` · the paragraph starting `EM MOBILIDADE` | Whole; `dia` = the ordinal word in `no (\S+) dia anterior ao dia das eleições`, read through a fixed word→number map (`sétimo` → 7); `pedidoDe`, `pedidoAte` = `entre o (\d+)\.º e o (\d+)\.º dia anterior` | 7, 14, 10 |

The art reads the **numbers**: the clock hands, the calendar squares and the birthday candles. If CNE changes the hours, the
clock moves the next morning. A number that does not parse stops the step; it is never guessed.

### 2.2 The cards for B (a rule, not a list)

A card is any question in topics 95, 106 and 108 that:

1. speaks to the voter: it contains `posso | sou | estou | tenho | mudei | inscrevi-me | meu | minha | me` (whole words), and
2. has an answer whose first word is `Sim` or `Não`. That word is the card's verdict.

On 11-11-2026 this gives **13 cards, 7 Sim and 6 Não**, all first-timer questions: 18 on election day, no ID, a vote by post, a
proxy, internet or SMS, early voting and the hospital, a care home, prison, braille, revealing your vote, a complaint refused,
changing your address online. The rule goes into `fontes.md`, word for word, as each step's rule does.

The draw: six cards per round, **three Sim and three Não**, so nobody scores by swiping one way. Random order, drawn on open.
The draw is never editorial, the same principle as the hub's featured game.

### 2.3 When the step stops (exit 1, the site keeps the last good file)

- Any of the three CNE pages has no `views-field-title` rows, or a row has a question and no answer.
- Any §2.1 question is not on its page **with that exact text**, its answer is empty, or a required number or word is missing.
- Fewer than **8 cards**, or fewer than 3 of either verdict (a round could not be drawn).
- A rich-text field missing on a Portal do Eleitor page.
- Text that does not decode cleanly (`assertDecoded`, as in the glossary).

A site that cannot be reached is not a stop: exit `UNREACHABLE`, the last copy is used (`fetchOrKept`), as every step does.

There is also a softer check, like the glossary's term drop. When the card pool shrinks by more than a third compared with the
published file, it is published with a flag. The site does not need to show it, but the run log does.

---

## 3. The data file: `web/public/data/primeira-vez.json`

```jsonc
{
  "generatedAt": "2026-11-12T06:10:00Z",
  "sources": [ /* receipts: cne-faq-95, cne-faq-106, cne-faq-108, pe-voto-antecipado, pe-onde-se-vota */ ],
  "facts": {
    "horario": { "value": { "abre": 8, "fecha": 19 },
                 "text": "Após as 8 horas e até às 19 horas. Depois desta hora, só podem votar os eleitores que se encontrem na assembleia de voto.",
                 "q": "No dia da eleição, em que horário posso votar?",
                 "url": "https://www.cne.pt/faq2/108/3",
                 "src": { "source": "cne-faq-108", "field": "pergunta e resposta", "rule": "…" } },
    "registo": { … "value": { "idade": 17 } },
    "dezoito": { … }, "verificar": { … }, "documentos": { … }, "semDocumento": { … }, "antecipado": { … },
    "antecipadoDatas": { … "value": { "dia": 7, "pedidoDe": 14, "pedidoAte": 10 } }
  },
  "cards": [
    { "id": "108-6", "q": "Não tenho documento de identificação. Posso votar?", "verdict": "sim",
      "a": "Sim. Pode usar qualquer outro documento oficial …", "url": "https://www.cne.pt/faq2/108/3",
      "src": { "source": "cne-faq-108", "field": "pergunta e resposta", "rule": "…" } }
  ],
  "src": { "rule": "Pergunta e resposta copiadas palavra por palavra …" }
}
```

- `facts.*.value` is what the art reads; `text` and `q` are what is shown; `url` is the link.
- Card `id` = topic + the question's position on the page, used only for the analytics name and keys, never shown.
- Written with `writeOut`, so receipts are keyed and `assertReceipts` refuses a value citing a receipt it does not carry.
- `checkedAt` is not a separate field: the "Verificado a <data>" line reads each receipt's `fetchedAt`, as the source chips already do.

---

## 4. Phase 1: the step (≈ ½ day)

**Files**

| File | What |
|---|---|
| `tools/lib/primeira-vez.mjs` | Pure functions: `parseCneFaq(html)` → `[{ q, a, sub }]`, `parsePortalField(html)` → paragraphs, `facts(pages)`, `cards(pages)`, `checkPool(cards, published)`. No downloads, so the tests can run them on invented pages (as `elections.mjs` does). |
| `tools/primeira-vez.mjs` | The step: five `fetchOrKept` + `download` + `keepRaw`, then the lib, then `writeOut('primeira-vez.json', …)`, and a one-line log (`primeira vez: 8 factos, 13 cartas (7 sim, 6 não)`). Header comment in the house style (sources, usage). |
| `tools/lib/steps.mjs` | New entry after `glossary.mjs`: `{ script: 'primeira-vez.mjs', args: [], outputs: ['primeira-vez.json'], what: 'first-vote facts and cards (CNE FAQ + Portal do Eleitor)' }`. Not `required`: nothing else reads it. |
| `tools/lib/constants.mjs` | The URLs, `CNE_FAQ_ELECTION = 3` with its reason, the §2.1 question texts, the card words, `ORDINALS`, `MIN_CARDS = 8`. |
| `tools/lib/official.mjs` | **Per-site gap.** `pace()` spaces requests to one host by 1 s. CNE asks for 10 s, so add `GAP_MS_BY_HOST = { 'www.cne.pt': 10_000 }`. `elections.mjs` also reads cne.pt, so it benefits too. |

**Details to get right**

- **Subtitles leak into answers.** The FAQ inserts a section subtitle («Voto postal», «Voto presencial») between rows. Read the
  answer from its `views-field-body` only, and the subtitle from its own field; never by slicing text between two titles.
- **Zero-width spaces.** Both sites pad text with `U+200B`. Strip them, as `glossary.mjs` does, before matching question texts.
- **Bytes change on every request.** The CNE sidebar («A decorrer») and SharePoint tokens change the page while the FAQ stays
  the same. Use the glossary's receipt note and the run's "keep the previous copy while the text is the same" behaviour, so the
  fingerprint does not churn daily.
- **Receipt licence string:** `'Licença não indicada pela CNE: perguntas e respostas copiadas palavra por palavra, com a ligação à
  página'`. This is a new wording next to the existing `só as datas`, so the licence table can tell the two uses apart.

**Tests: `tools/test/primeira-vez.test.mjs`** (`node:test`, invented pages in the CNE and SharePoint shapes, as the other tests use)

- Q/A pairs parsed; a subtitle never ends up inside an answer; `U+200B` stripped.
- Each §2.1 number parsed (`8/19`, `17`, `sétimo` → 7, `14/10`); an unknown ordinal word stops.
- The card rule: a first-person question with «Sim.» is in; «Nada. …» is out; a third-person question is out.
- Stops: question text changed, answer empty, field renamed, pool of 7, only 2 «Não».
- The round draw: always 3 + 3, never a repeat within a round (this goes in the web test, see §5).

---

## 5. Phase 2: B «Posso votar?» (≈ 1 day)

**Files**

| File | What |
|---|---|
| `features/vota-tu/vota-tu-primeira.ts` | `createPrimeira(S): Game`, the same `view / act / after` shape as the other games. States: `card i of 6` → `answer i` → `end`. |
| `vota-tu-types.ts` | `GameId` gains `'primeira'`. |
| `vota-tu-engine.ts` | Registers it in `GAMES`, and `open('primeira')` for `?jogo=primeira`. It gets **no** `start:` tracking in `go()`; it sends its own (below). |
| `vota-tu-hub.ts` | One quiet link under `.primer`, same markup and class. **The hub's lede and featured draw stay at three games.** |
| `vota-tu-funil.ts` | The door's link (A) and the proof card footer line (A). |
| `vota-tu-data.ts` | `primeira()`: fetches `/data/primeira-vez.json` on first open only, not with the rest. Validates the shape, and keeps only `https://www.cne.pt/` links (every link here is official https, as the file's header says). |
| `vota-tu.component.css` | Only what the card face lacks: the verdict stamps «Sim» / «Não». Everything else reuses `.card`, `.stamp`, `.what`, `.cert` and the end buttons. |

**The card.** The shared `swipeCard(law, …)` is typed to a `Law`, with four stamps. B needs a sibling face, not a fork:

- Extract the card frame and stamp markup into a small `cardShell(inner, stamps)` in `vota-tu-shared.ts`.
- `swipeCard` keeps its output byte for byte, which the existing games' tests check.
- `bindSwipe` is reused as it is, with left and right only (up and down disabled for this game).

Doing this extraction first, before any B code, is the riskiest part of B. If `bindSwipe` turns out to be wired to four
directions inside, stop and take the smaller route: a two-button card («Não» · «Sim») that still flips. Ask before choosing.

**The round**

- Draw: 3 Sim + 3 Não from `cards`, shuffled (`S.shuffled`). Six distinct cards.
- Card face: kicker `Pergunta da CNE`; the question. Hint row: `‹ Não` · `Sim ›`.
- After the swipe, the back face: «Certo» / «Afinal, não» in plain words (no red or green verdict boxes, per the no-warning rule;
  colour only on the small stamp). Then the answer, word for word, and a closed `.what`-shaped fold «Fonte» with the page link and
  «Verificado a <fetchedAt>». `SEGUINTE →` in the thumb zone.
- End: «Sabias N de 6.» One grey `.cert` line: «As perguntas e as respostas são da Comissão Nacional de Eleições, palavra por
  palavra.» Then the six rows, each opening in place (question → answer → link). Fixed end buttons: share · Jogar outro jogo ·
  De novo.
- **Missing file or failed fetch:** one plain grey note «As perguntas oficiais não estão disponíveis agora.» and one link to
  `https://www.cne.pt/content/perguntas-frequentes-tema-eleicao-0`. Never a hard-coded question.

**Analytics.** `start:primeira` on open and `finish:primeira` at the end, both names matching the Worker regex
`[a-z0-9-]{1,24}`. **No answer and no score is sent.** Add both to the analytics docs row and `tools/test/worker.test.mjs`.

**Privacy.** Nothing is stored (not even in the caderneta) and nothing is sent beyond the two events.
`tools/test/e2e/privacy.mjs` must still pass, since the only new request is to our own `/data/` file.

**Web test.** `features/vota-tu/*.spec` or the existing `vota-tu-scoring.test.mjs` pattern: the draw is always 3 + 3 with no
repeats, the verdict is read from the card (never computed), and the fallback renders with no file.

---

## 6. Phase 3: A «O teu dia de voto» (≈ 2–3 days)

**Files**

| File | What |
|---|---|
| `web/public/explicador/4-voto.html`, `4-voto.js` | The part, built like `3-lei.*`: `setup(PART)`, `phase(…)`, `cap(…)`, step mode, the phase bar, `SEGUINTE →`. |
| `sets.js` | **New set `SETS.escola`:** a school hall seen from the side (windows as dots, a wall clock, a door that opens), placed by phases 3–4. **New props:** urn, voting booth (câmara de voto), the table with three members, ID card, birthday cake (A1), two-week calendar (A5). The existing sets reused: calçada outside (A4 queue), Lisbon horizon (A5, "another town"). |
| `art.js` | Only if a prop is a person-like thing; everything else is a set or a part-local symbol (`p4-*`), as part 3 does with `p3-*`. |
| `index.html` | Fourth part card. |
| `engine.js` | **New: data before the timeline.** `loadFacts(url)` → awaits `/data/primeira-vez.json` before `setup()` builds the timeline. The other three parts do not call it and stay unchanged. |

**How the data enters the animation (the part that keeps it automatic)**

- The **numbers** drive the art. The clock's hands are set from `horario.value.abre` and `.fecha`, the calendar squares from
  `antecipadoDatas.value`, and the candles from `registo.value.idade`. There is no number in the art's code.
- The **captions** are story lines in our words, and **carry no fact**: «Abre a porta.» «A fila ainda conta.» «Escolhe outra
  cidade.» They are like the other parts' captions, which `plano-percurso-voto.md` already lists as hand-written.
- The **facts** sit in the existing fact chip (the `FACTS` pattern of `engine.js`: text + source). Here it is filled from
  `facts.*.text` and `facts.*.url`, word for word, with «Verificado a …» added.
- **No file** (fetch fails, or a fact missing): the part does not play with guessed numbers. It shows its closing board and the
  end block with the official links only, plus one grey line «Os dados oficiais não estão disponíveis agora.»

**Art and motion.** Everything follows `design-explicador.md`: dots with faces, no outlines, two tones, an ink ground shadow,
no text in the art, the motion vocabulary (pop, move, land, hop, exit), crowds that stagger, and the carried object as the
transition. Here that object is **the ID card**: packed in 2, shown at the table in 3, and it becomes the calendar's pin in 5.
Ambient life is real things moving: a school-yard tree, the clock's second hand, birds. **No dust, no parallax, no floor light
patches.** It is phone-first; on PC the captions sit in the left column, as in the other parts. With reduced motion, every
step lands in its end state.

**Who draws it.** Lumi, with the existing art bible, assigned only `4-voto.*` plus the new entries in `sets.js`.

**Copy that changes elsewhere**

- Hub primer: «Três histórias curtas…» becomes four. The explainer's title «Como funciona o Parlamento» stays, and part 4 is
  named «Como se vota».
- `design-explicador.md` §10: the hand-over block gains A's end block.

---

## 7. Docs, in the same work as each phase

| Doc | What changes |
|---|---|
| `docs/fontes.md` | §3 Tier 2: one entry for the CNE FAQ and one for Portal do Eleitor (HTML, the parse rule, the loud stop). §6 licences: a row «CNE, Portal do Eleitor · not stated · questions and answers word for word with the link (as the AR glossary)». The card rule from §2.2, word for word. |
| `docs/funcionalidades.md` | New rows: B «Posso votar?» and A «Como se vota» (explainer part 4), both with their source. |
| `docs/design.md` | §13.1: B's place (a quiet hub link, not a fourth game), its two stamps, its end screen. §13.2: four parts. |
| `docs/design-explicador.md` | §9 sets: `SETS.escola` and the new props; §10 the hand-over. |
| `docs/arquitetura.md` | The new step and the explainer's first data load. |
| `docs/fluxos/job-diario.html`, `docs/fluxos/vota-tu-percurso.html` | The new step; the two entry points. |
| `tools/README.md` | The step: what it reads, what it writes, when it stops. |
| `docs/notas/plano-percurso-voto.md` | C2.7 points here (done with this plan). |
| `tools/sitemap.mjs` | Nothing: it lists no explainer part today (checked 11-11-2026), and B lives inside `/vota-tu`. Adding the four parts is a separate choice, not part of this plan. |

---

## 8. Effort and order

| Phase | What | Effort |
|---|---|---|
| 1 | Step + lib + tests + per-host gap + `fontes.md`/`tools/README` | ½ day |
| 2 | B + card shell extraction + hub/door/proof links + docs | 1 day |
| 3 | A: set, props, five phases, data load, index + docs | 2–3 days |
| | **Total** | **≈ 4–4½ days** |

Each phase is its own commit on `percurso-voto` and works on its own: after phase 1 the data is published and unused; after phase
2 the game is live; after phase 3 the animation is.

## 9. Risks and what is not known yet

- **The CNE redesigns its FAQ.** The step stops and the site keeps yesterday's file, so the game still works on the last good
  copy. A person has to update the parser, or `autofix.mjs` tries first, as with the other parsers.
- **The CNE rewords one of the §2.1 questions.** Same stop. This is the price of matching exact question text, and it is also
  the point: a reworded question may carry a changed fact.
- **A card's answer is conditional** («Sim, se o internamento incluir…»). The verdict is still the first word and the
  condition is shown in full on the back face. If a playtest finds this unfair, the fix is a rule (exclude answers starting
  `Sim, se`), not a hand-picked list.
- **`bindSwipe` with two directions** (see §5). It is checked first, with a fallback decided with you.
- **Election-day exceptions.** The Açores vote an hour later by local time, and the CNE answer gives the national hours. A shows
  the clock only, with the official sentence under it. It does not add "except the Açores" in our words.
