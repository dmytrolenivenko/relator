# Plano: jogos mais simples (revisão do dono, 11-12-2026)

Source: the owner's own run of Rápido e simples and Linhas vermelhas, 13 screenshots, 11-12-2026.
Follows [plano-jogos-7-8.md](plano-jogos-7-8.md). The bar: **fewer words, more visuals, card space used well, bigger text.**

## Rules for every game (from this review)

- **R1.** The party step always opens with **0 parties chosen** («Todos» off). Every game, every time.
- **R2.** No small text on a card. The situation line («A Teresa espera…») and the glossary line («SNS: …») are body size.
- **R3.** The per-card result after an answer (who proposed, who voted like you, who voted against): fewer words, more visual,
  the card's space used well. Options first (scr 3).
- **R4.** «Ler mais» is easy to see, and its six sections read as a tidy block in body size, not small caps + small text (scr 4).
- **R5.** «CH · não aprovado (?)» sits with the vote result, up top, not under «Título oficial» at the bottom (scr 5).
- **R6.** No black (ink) fills for UI marks: numbered dots, step marks (scr 11). Use the site's green / party colours.

## Rápido e simples

1. The party chips under the hemicycle look like buttons (border, padding, pressed state).
2. Only «A tua vida»: no «Temas do Parlamento» switch in this game.
3. R2, R3, R4, R5.

## Linhas vermelhas

1. Theme cards cut the long names («Cultura, comunicação e desporto», «Reforma do Estado e poder local»): fit them.
2. The card after an answer (scr 7) is the good example; only text size and placement as R2.
3. «Isto decidiu: Os teus 5 entraram no funil» (scr 8): too much (bars + «Ver os 9» + the full table + the card list). Cut to what matters.
4. The CTA «Escolher as linhas vermelhas» (scr 9) does not say what happens: this screen moves us to the next round. Rework, simpler.
5. «O que é inegociável para ti?» (scr 10): «Como tu: CH 7 de 12…» is not understood. Simpler.
6. The 1–5 counter (scr 11) is black: no black.
7. «Vão à final» (scr 12): too much info. Simpler.
8. The result (scr 13): far too much text. Keep only what matters; a picture where it helps.

## Order

1. Build now (clear asks): R1, R2, R4 (format), R5, R6, mini 1–2, funil 1, 2, 5 (wording), 6.
2. Options first (`docs/prototipos/`, relator-html-examples), owner picks: R3 card result, funil 3+4 (round-1 end), 7 (the final), 8 (the result).
3. Then build the picks in all games, docs in the same work.

## Log

- 11-12-2026: plan written from the owner's review.
- 11-12-2026, built (uncommitted, tests 269/269, checked at 390 px): R1 (0 parties on every party step, `vota-tu-entry.ts`),
  R2 (mini situation 19 px, glossary 17 px), R4 («Ler mais» bordered row + body 16 px + «Na prática» rows, shared), R5 (mini author/fate
  line under the answer), R6 (red-line counter red, not black), mini 1 (party pills) + 2 (`topics.lifeOnly`), funil 1 (cards grow),
  funil 5 («Votaram como tu, em 12 cartas: CH 7…»).
- 11-12-2026, options waiting for the owner: `docs/prototipos/resultado-carta-2026-12-11.html` (R3: A Duas filas · B Barra do plenário ·
  C Grelha de partidos · D Uma frase e discos) and `docs/prototipos/funil-rondas-2026-12-11.html` (funil 3/4/7/8: A Menos texto · B O funil ·
  C Placar, each with the four screens and the strip Cartas · Linhas · Final · Resultado).
- 11-12-2026, owner picks: R3 = A «Duas filas» (`S.sides`), Funil = «any» → B «O funil» built. Second review built the same day: «Todos» on/off (all ↔ none),
  «O mais importante» slots in all six games and working (`scoring.quotaDeal` / `openRanks`, the Percurso's `cardQuotas`), «Conhece melhor» links on every
  end screen (`S.goOn`), Funil d1 / lines / d2 / result as the funnel picture with the round strip. Tests 271/271 (2 new for the quota). Checked at 390 px by
  playing each game to the end (`.jogos-proto/play/_rev1112.mjs`): opening scene, slots, card rows, end moment and links in every game. Uncommitted.
