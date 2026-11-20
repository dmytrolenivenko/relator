# «A tua vida primeiro»: start every Vota tu game from the reader's life, not from a committee name

> **Built 20-11-2026 on branch `vida-primeiro`** (funcionalidades 1.50; see «Built» at the end for what differs from the plan). Plan written the same day. Owner's brief: "Themes are dry. This app is for regular Joes. Joe comes and thinks:
> what do I want? To know who to vote for. What drives my decision? That my life changes the way I want. So what do I need?"
> Use it in every game; keep «Escolher por tema» as the other way in.

## 1. The idea in one screen

Today a game opens on 13 committee names («Infraestruturas e habitação», «Finanças e administração pública»). Joe does not
think in committees. He thinks: *I pay rent, I wait for a family doctor, my salary does not stretch.*

New first screen, the same in every game. **Only what weighs on most people**, not every theme: Defesa, Cultura,
Assuntos externos, Agricultura and the rest stay one tap away behind «Escolher por tema».

> **O que é que te pesa na vida?** Escolhe até 3.
>
> 🏠 Casa · 🩺 Médico e urgências · 💶 Salário e custo de vida · 🧾 Impostos · 👵 Pensões · 👶 Filhos e escola ·
> 🛡️ Segurança · 🌍 Imigração
>
> <small>Escolher por tema →</small> (opens today's picker, unchanged)

One tap per card and that's it: no second «o que querias que mudasse?» step. Each card already points at concrete programme
topics that exist in `programas/defendem.json`:

| Life card | Programme topics (fixed table) | Committee themes the cards and laws come from |
|---|---|---|
| 🏠 Casa | `habitacao.rendas` Rendas e arrendamento · `habitacao.compra` Comprar casa: crédito, impostos e jovens | habitação |
| 🩺 Médico e urgências | `saude.primarios` Médico de família e centros de saúde · `saude.urgencias` Urgências, listas de espera e cirurgias | saúde |
| 💶 Salário e custo de vida | `trabalho.salarios` Salários e salário mínimo · `economia.energia` Energia, combustíveis e preços · `economia.consumidores` Consumidores, preços e concorrência | trabalho, economia |
| 🧾 Impostos | `financas.irs` IRS e impostos sobre o trabalho | finanças |
| 👵 Pensões | `trabalho.pensoes` Pensões e reforma | trabalho |
| 👶 Filhos e escola | `educacao.pre` Creches e pré-escolar · `educacao.escola` Escola, currículos e exames | educação |
| 🛡️ Segurança | `justica.policia` Polícias e forças de segurança | justiça |
| 🌍 Imigração | `justica.imigracao` Imigração, fronteiras e nacionalidade | justiça |

Why these eight: they are what people name first when asked what worries them (housing, the health service, wages and prices,
taxes, pensions, children, safety, immigration), and each has programme quotes and voted laws behind it. Segurança and
Imigração are **two cards**, never one: putting them together would already say something.

The table is **one file** (`vida.ts`), reviewed by a person once and tested: every topic id must exist in `defendem.json`
and every theme in `THEME_SUBS`. No AI at runtime, no guessing (automation-only rule: fixed rules, published).

## 2. What the reader sees afterwards (the payoff)

1. **On the cards: why this card is here.** A small chip on the front: «Escolheste: Pago renda». It is shown only when the
   law's theme is one of that life card's themes. It says *why the reader got this card*, which is always true. It does
   **not** say «isto mexia na tua renda» (see §4).
2. **On the result: «Para a tua vida».** One row per life card: «Pago renda → nas tuas respostas sobre habitação, X votou
   como tu em 4 de 5». Same numbers as the result (`themeBreakdown`, regrouped by life card). This is the moment Joe was
   promised on the first screen: *my life, my answer*.
3. **In Percurso:** life cards replace «Até 4 temas» in act 1. The picked topics feed act 2 (quotes) directly, act 3/4 deal
   from the mapped themes, and the result's «As três provas» gains the «Para a tua vida» rows.

## 3. Games it reaches

One shared picker in `vota-tu-shared.ts` (`lifePicker()` + `picksOfLife()`), returning the same picks the games read today
(`P.themes` keys / `inPick`). The games keep their rules; only the way in changes.

| Game | Today | With «A tua vida» |
|---|---|---|
| O teu percurso | field + up to 4 topics | field + up to 3 life cards; «Escolher por tema» keeps today's picker |
| Cartas | theme chips | life cards first, theme chips behind the link |
| Funil | theme chips | same |
| Diz (O que defendem game) | topics | life cards pick the matching topics |
| Dois / Quem | theme chips | same |
| Às cegas, Primeira vez | no theme step | unchanged |

The old «Isto afeta-te?» row (Estudo / Trabalho / Pago renda, order only) is folded into the life cards and removed.

## 4. Counter-opinions (and why)

- **«Isto mexia na tua renda» is not 100% true today, so it is not shown.** Laws are tagged by committee, not by what they
  touch. A housing-committee law can be about building licences, not rent. Saying «mexia na tua renda» would be a guess.
  What *is* always true: «Escolheste: Pago renda» (why the card is here). Possible later step, **only if it passes a
  check**: tag laws by topic with a deterministic rule on the official title (e.g. «arrendamento|rendas?» → Rendas), measure
  it on 100 laws checked by a person, and switch it on only at 100% precision on that sample. Otherwise it stays off.
- **No sensitive questions.** No «tenho uma doença», no immigration status, no religion, no income figures. Situations
  anyone can admit to on a shared phone. «Espero por médico ou consulta», not «estou doente».
- **Life answers stay on the phone.** Kept like the district (this browser only), never in `track()` (only «vida: n
  escolhidas», never which), never in the share image. RGPD/LGPD: these are personal; minimise.
- **No direction in the question.** «O que te pesa» picks *topics*, never an answer
  («rendas mais baixas» would already be a policy). The direction comes from the reader's answers in the game, as today.
- **Eight cards, at most 3 picked, one tap each.** Not every theme: what weighs on most people. More is the 13-committee
  problem again; a second «what should change» step is one screen too many for Joe.
- **Keep «Escolher por tema».** Some readers do think in themes (journalists, students). One link, not a second screen.
- **Don't make it a quiz about Joe.** One screen, two taps, then the game. No profile, no «persona» at the end.

## 5. Steps

1. `vida.ts`: the table (§1), `picksOfLife(lifeIds) → { themes, topics }`, pure. Tests: every id exists, every life card
   reaches ≥ 1 law in `ALL` and ≥ 1 programme topic with ≥ 2 speakers; a pick of 3 cards never exceeds the games' theme limit
   (3 themes) without a stated rule for which themes go first (order of the reader's taps).
2. Shared picker: `lifePicker(sel, max = 3)` HTML + actions `life-pick`, `pick-by-theme`; styles copied from
   the act 1 tiles (design.md; no new look).
3. Percurso act 1 on the picker; `P.life` becomes the life ids; save v6.
4. Card chip «Escolheste: X» on the front (`swipeCard` option `why`).
5. Result rows «Para a tua vida» (Percurso, Cartas, Funil).
6. The other games (§3), one by one, each with its test.
7. Docs: funcionalidades row, fluxos pages of each game, design.md (the picker), this plan to arquivo/.

Rough size: steps 1–3 one session; 4–5 one session; 6–7 one session.

## 6. Open for the owner

- The eight life cards (§1): add, cut or reword before step 1.
- The emoji: keep (warmer, faster to scan) or use the site's own symbols (design.md §6)?
- Should «Escolher por tema» be the default for returning players who used it last time?

## 7. Built (20-11-2026)

- `vida.ts` (the table, `toggleLife`, `picksOfLife`, `topicsOfLife`, `lifeOfLaw`), `lifePicker` + the «Escolheste» chip in
  `vota-tu-shared.ts`, Percurso act 1 (save v6), Funil, A dois; test `tools/test/vota-tu-vida.test.mjs` (every one of the 512
  three-card picks keeps every card in play).
- **Differs from §3:** Cartas has decks, not theme chips; Diz e faz offers only its 4 themes (quotes word for word, no more themes);
  Quem needs one theme with enough bills per suspect. All three stay as they were.
- «Para a tua vida» is in the Percurso result, right after «As três provas» (not inside «Mais»); Funil's and A dois' results are unchanged.
- §6 answered by default: the eight cards as listed, emoji kept, life cards always first (no memory of «por tema»).
- Left: the owner's playtest; the per-law «isto mexia na tua renda» tag stays off (§4).
