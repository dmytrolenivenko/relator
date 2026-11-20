# Plan: Caso aberto, Diz e faz and A dois look like Relator games

Written and **built 2026-11-20** on branch `jogos-novos-design` (funcionalidades 1.51, design.md §13.1). The owner left the choices to the builder ("you decide; Diz e faz is important"), so step 2 (prototypes) was skipped and §5 was decided as below. Rule set: `docs/design.md` §1 and §13.1. **design.md is updated first, code second.**

## 1. Why the older three work

Funil, Cartas and Às cegas share one frame and differ in one thing each.

**Shared (the "Relator game" frame):**

| Part | What it is |
|---|---|
| Frame | `.scr` on the white page, the `sbar` (Jogos · game · step · Recomeçar), nothing boxed inside another box |
| Law card | the shared swipe card (`cardShell`): `.q-plain`, «Resumido com IA», the two folds, stamps «Queria / Não queria» |
| Choosing | site tiles and `.btn`; a dashed pill for the one joker («Importa-me muito») |
| Hints | a `--band` block with a small green kicker (Às cegas «PISTA») |
| Colour | green = action, ink, greys, `--band`. Party colours **only after the reveal**. Yellow **only** for "now" (the current slot or round) |
| End | a verdict sentence, then one picture, then the fixed end buttons in one column |

**Unique (one signature object per game).** The object *is* the game's state. It is not decoration. It is drawn from geometry in the site's greens and greys, and it moves once when the state changes:

| Game | Signature | Motion |
|---|---|---|
| Funil | the narrowing pool: «Ficaram de fora / No funil / Final» chips | chips drop from one lane to the next |
| Cartas | the deep-green table (the **one** allowed dark surface) and the scoreboard | bars rise |
| Às cegas | the bracket | the winner's path lights green slot by slot |

## 2. What is wrong with the newer three

All three invented a whole world of their own instead of one signature object, so each one leaves the frame.

**Caso aberto**
- Cork board `#8B6B4F`, manila notes and rust pins are off-palette fake materials.
- The post-it notes are truncated («proibiçã o de…») and unreadable at 390 px.
- The board sits under the tab bar on a phone, so the game's main picture is below the fold.
- The opening is a form: a big «Todos os temas» bar, theme buttons with coloured side strips, and a second row of three mode buttons.
- «Tenho a certeza?» is a one-off dashed box.

**Diz e faz**
- A navy slab (`#2E3B4E`) boxed inside the white frame: a box in a box, and a second dark surface (only Cartas may be dark).
- White full-width bars for the themes on navy (the "Angular" look).
- A yellow border for the selected bubble: yellow is used as a choice colour, not as "now".
- The sticky audience strip of grey masks with number tags is noise.

**A dois**
- The game is two copies of a form: a question and 4 outlined buttons, twice.
- On a phone one half is upside down. On a PC the two halves become two identical side panels with coloured top strips.
- No signature object, so nothing shows what the game asks («Onde nos separamos, e quem está entre nós?»).
- The opening is a plain form: two inputs, a theme grid with colour squares, and a pale disabled button.

## 3. The fix: same frame, one signature each

### 3.0 Shared work for all three (do first)

1. **Opening:** use the shared life picker (`lifePicker`, `.tiles.vida`) with «Escolher por tema →», exactly as Funil and Percurso act 1. Modes (Rápido, A dois, Um de cada vez) become one quiet `.choice` row or a link. No mode button grid.
2. **Law card:** the shared `cardShell` in every round. No custom card, no truncated law text.
3. **Hints and joker:** the hint is the Às cegas `--band` «PISTA» block. The joker is the dashed pill of Cartas.
4. **Palette:** delete cork, manila, rust, navy and the warm dark. No coloured side or top strips on tiles. Yellow only for "now". Party colours only after the reveal.
5. **Phone:** card + answer + signature fit above the tab bar at 390×844, as Funil does.
6. **End:** sentence → signature in its final state → end buttons (share, another game, again).

### 3.1 Caso aberto: the identity parade

*Signature:* the four suspects as Pontos standing in a **line-up** on a `--band` strip, with thin hairline height marks behind them (the police line-up, drawn in greys).
- Under each suspect, one small dot per piece of evidence. Filled green = the author matched what you wanted; hollow = they did not.
- *Motion:* when you pick, the suspect you chose steps forward. The real author hops with both hands up (already drawn, `.qz-line`). A wrong pick sinks. Nothing else moves.
- The «Caso fechado» end stamp stays, recoloured from rust to ink.
- *Removed:* the cork board, the pinned notes and the strings.

### 3.2 Diz e faz: two bars, said and done

*Signature:* one small pair of bars per masked candidacy, **Diz** solid and **Faz** hatched (the end picture already does this). It is pinned at the top and grows round by round, the way Cartas' scoreboard rises. Masked Pontos sit in grey under the bars, and get colour and name only at the reveal.
- *Act 1:* two light quote cards side by side on `--band` (white, hairline, quote in «», «pág. N»), a masked Ponto above each. The picked card gets a **green** edge, and its speaker bows.
- *Act 2:* the bills are the shared card. The outcome is the Percurso stamp (lei green / rejeitada red / em curso grey).
- *Removed:* the navy stage, the curtain, the sticky audience strip and the yellow selection.

### 3.3 A dois: the line between you

*Signature:* one horizontal line with the two players' grey Pontos at the two ends.
- Each law moves them: equal answers pull them closer, opposite answers push them apart.
- The candidacies sit as small neutral dots along the line, wherever they fall between the two players. That answers the game's own question, «quem está entre nós?». They are named at the end.
- *Motion:* the two players glide after each reveal, and the line is the progress.
- *Play:* one shared card and the 4 answers, the `.duo-who` turn bar, and the hand-over scene that already exists (eyes closed, phone flies) between turns.
- The upside-down table becomes an optional mode, «Na mesa», or is removed: **owner's choice** (§5).
- *Setup:* two name fields with the Pontos above them (already built), then the life picker. No disabled button wall.

## 4. Steps

1. **Design first.** Rewrite design.md §13.1 for the three games: delete the cork, stage and table paragraphs, and write §3 above in their place.
2. **Prototypes.** One throwaway HTML page per game, with 2 structurally different options for the signature object, in neutral site colours. The owner picks before any code changes. Put them in `docs/prototipos/jogos-novos/` and delete them after the pick.
3. **Build:** shared parts (§3.0), then A dois (smallest), Caso aberto, Diz e faz. Each on its own commit.
   - Delete the dead CSS (`.cq-*`, the `.dz-*` stage, the `.dm-*` table if it goes) in the same commit.
   - Reuse `cardShell`, `lifePicker`, `pontos.ts`, `.choice` and the PISTA block. Write no new card.
4. **Check:** screenshots at 390×844 and 1280×800 of each game next to Funil and Às cegas at the same step: opening, a round, a reveal, the end. All motion off with `prefers-reduced-motion`.
5. **Docs:** design.md, `funcionalidades.md` (1.44 and the Caso aberto and A dois entries), and the hub door pictures if they change.

## 5. Decisions (2026-11-20)

1. A dois: the face-to-face table is **dropped**; one way to play, the Funil's card passed between the two, the first player alternating per card.
2. Caso aberto: **all three modes kept**, as a quiet three-column choice row; «O quadro» renamed «O caso» (there is no board any more).
3. Diz e faz: the curtain is **cut**; act 2 opens on the board instead (the four finalists hop, the rest step back, one green line).
4. Diz e faz keeps its own 13 programme themes (not the life cards): its quotes are filed by programme theme, not by the site's six.
5. Caso aberto keeps the theme tiles (not the life cards): a case is one theme or all.
