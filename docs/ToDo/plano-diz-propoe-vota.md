# «Diz · Propõe · Vota»: O que defendem + Diz e faz as one game-tool

Written 2026-11-23. Replaces the direction of [plano-defendem-quentes.md](plano-defendem-quentes.md) §redesign (its a/b/c
«Relator grammar» prototypes are dropped: the owner said the page looks like Acompanhar and must feel like Vota tu).

## What the owner decided
- **Retire «Diz e faz»** (the 16 + 12 duel game). Its idea, putting what a party writes next to what it does, moves into this one.
- **For us it is a tool; for the reader it is a game.** Every Vota tu game must answer its own question. This one answers:
  *on this theme, what does each party SAY, what laws did it PROPOSE, and what did it vote FOR and AGAINST?*
- No new screen: it takes `/o-que-defendem` (and `/vota-tu/diz-e-faz` opens it).

## Facts only, never a verdict
- DIZ = the 2025 programme, word for word, with the page (defendem.json). Never rewritten, never AI.
- PROPÕE = projetos/propostas de lei of this legislature (votes.json, kind `lei`); the Government's count for AD; PSD + CDS-PP = AD.
- VOTA = recorded votes on the *other* parties' laws of the theme (on its own laws a party nearly always votes for).
- The only "gap" line is a count: «Escreve N frases sobre X. Não propôs nenhuma lei.» / «O programa não fala de X. Propôs N leis.»
  No AI "coherence" score: matching a quote to a vote would put words in a party's mouth.
- The end of every version is the same answer board: one card per party (Diz · Propõe · Vota bar), «Ver tudo» opens the
  quotes, the laws proposed (stamped), the laws voted for and against. Party order random.

## The three prototypes (`docs/prototipos/diz-propoe-vota/`, real data from `build.mjs`)
| | Game | Question for the reader | Taps |
|---|---|---|---|
| A | **Máscaras**: a masked party, 3 clues (Escreveu → Propôs → Votou contra), guess early for more points, 5 masks | Reconheço um partido pelo que faz? | ~15 |
| B | **Palpite**: one card per party, read its sentence, bet how many laws it proposed and whether it voted more for or against; stamp shows the truth | Sei mesmo o que cada um faz? | ~24 |
| C | **Frente a frente**: pick 2 parties, 3 rounds (Dizem / Propõem / Votam: the laws where one voted for and the other against), keep one or neither | Entre estes dois, qual me representa aqui? | ~8 |

Themes in the prototypes: Habitação (committee laws ∩ housing word stems; the committee also does TVDE, boats, radio), Imigração (hot-theme
stems), Saúde and Trabalho (committee). The real build uses all themes with the same rules as `/o-que-defendem`.

## Open
1. Owner picks A, B or C (or a mix: e.g. C's «onde se separaram» inside A's board).
2. Then: build in `features/defendem/` with the Vota tu stage, retire `vota-tu-diz.ts` + `ideias/` + its data job, redirect the route,
   update the hub (Diz e faz door → this one), docs (funcionalidades, design.md, fluxos), tests.
3. Playtest with the panel (Sonnet, medium).

## Owner's pick (2026-11-23, later): B + C, no masks
A (Máscaras) dropped and deleted. **B+C «Às claras»** built in `bc.html`: choose the theme and who plays (all, or 2 = frente a frente);
3 rounds with NO party names on the cards (Dizem: one sentence each, Concordo/Não · Propõem: one law each, the one that passed else the newest,
Sim/Não; a party with none shows «Nenhuma lei» anonymously · Votam: up to 5 laws where the parties in play split, one per vote pattern);
«Virar as cartas» shows the party and the stamp after each round. End: agreement per party (Diz ✓/✕, Propõe ✓/✕, Vota k/n), a counted
line where words and votes part from the reader («Concordaste com o que escreve; votou diferente de ti em 3 de 5»), «Comparar» on any
two = Frente a frente (both cards + the laws where one voted for and the other against), then every party's card.
Open: linking ALL quotes, laws and votes by topic (measurement running), and whether resolutions («Recomendações», 631) join PROPÕE.

## Decisions 2026-11-23 (night): recomendações IN, subjects = the 8 Vota tu life cards
- **Recomendações (projetos de resolução) are in.** Without them the card says «não propôs nada» about parties that did propose,
  only as resolutions (Saúde: 89 resolutions next to 45 laws; PAN on Casa: 4 laws, 10 resolutions). They are shown as
  «Recomendação ao Governo», never mixed with laws: a resolution that passes is stamped «Aprovada», a law «Virou lei».
  In the Votam round laws come first; resolutions only fill in.
- **No new tags.** The subjects are the 8 life cards (`vida.ts`): each card's programme topics give DIZ, and its title rule (`isAbout`),
  already reviewed for laws, tags laws AND resolutions alike, so the 317 resolutions with no committee are tagged by the same rule.
  656 of 1,233 laws + resolutions land on a card. Read-through of the resolutions found 6 wrong tags (Impostos: «bloqueio imposto a
  Cuba», «plano imposto pelos EUA», the State's supplier «faturas», «jurisdição administrativa e fiscal»; Filhos: blood donors,
  «Dia da Defesa Nacional»): fixed in `vida.ts` `not`, pinned in `tools/test/vota-tu-vida.test.mjs`. 639 tests pass.
- **Face-down must not give the party away:** a sentence is dealt only if it is blind-safe (`b`, or names none of its own party's
  names) AND passes the card's rule (topic stems alone let «residência da vítima» into Imigração); a proposal titled «Autorizar o
  Governo a…» is never AD's face-down card. Audited: all 64 dealt sentences and proposals, by hand.
- Next: the owner plays `bc.html` on the 8 cards; then the app build (a Vota tu game replacing `vota-tu-diz.ts`, `/vota-tu/diz-e-faz`
  pointing at it, a daily data step = build.mjs moved to tools/, docs, tests).

## BUILT 2026-11-24: «Às claras» is in the app (funcionalidades 1.59)
`web/src/app/features/vota-tu/vota-tu-claras.ts` (game) + `claras-rules.ts` (pure rules, `tools/test/vota-tu-claras.test.mjs`), door «Às claras»
in the Vota tu menu, `/vota-tu/as-claras` (old `/vota-tu/diz-e-faz`, `/vota-tu/ideias`, `?jogo=diz` land on it). `vota-tu-diz.ts` and its `.dz-*`
CSS removed; `ideias-atos.json` (O que defendem) and `ideias-frases.json` (Percurso dossier) stay, other features read them.
Points, owner's call «max 2»: sentence ±1, proposal ±2, vote ±1, proposer of a voted one ±2. Proposals show the plain title, not the card text.
Face-down: a sentence names NO party (names derived from the data, never typed in code: a project test forbids party names in vota-tu code).
Checked in Chrome (390 and 1280 px) on all 8 cards: 8/8/5 cards, end screen, Frente a frente, answer cards, no JS errors, no sideways scroll.
Left: the owner's play-test; then move this plan to arquivo/. `/o-que-defendem` itself is unchanged (still the reference page).
