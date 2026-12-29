# O cofre

Private, internal. What the parties do and don't say, from the official data of three legislatures.

**Open [cofre.html](cofre.html)** in a browser: the findings (each a question, an answer, and its proof), then the charts behind them.
Pick a party at the top to see only what concerns it. One page per party: [partidos/](partidos/).

## Strength labels

- **prova** — a direct fact, checkable vote by vote (ids `v:` = vote, `i:` = initiative, in the AR's open-data files).
- **pista** — a pattern the numbers show that could have another explanation; the caveat says which.

## What was analysed (tools/cofre/)

| # | Question | Script | Data |
|---|---|---|---|
| 1 | Same idea, different author: do parties vote on who proposes, not what? | `autor.mjs` + AI check | XVII votes, Relator's summaries |
| 2 | Does a party vote differently when its vote decides the result? Who did the government need? | `pivo.mjs` | XVII votes, seats (arithmetic = official result in 1957/1958) |
| 3 | Programme promise vs vote | `packs.mjs` + AI check | programmes 2025 (defendem.json), XVII votes |
| 4 | What they ask the government, and who comments on their bills | `sala.mjs` | Requerimentos XVII, influencia.json |
| 5 | Who switches between first and final vote; who amends whose bills | `comissao.mjs` | XV, XVI, XVII |
| 6 | Who breaks with their group, by name and district | `dissidencia.mjs` | named votes XV, XVI, XVII; deputies' districts |
| 7 | What they do with their own bills (recommendations, no-vote, re-filing) | `gaveta.mjs` | XVII + XV/XVI for re-filing |
| 8 | Change over time: monthly alliances, role effect, U-turns across legislatures | `tempo.mjs` + AI check | XV, XVI, XVII |
| – | Who supports whose bills; bills passed against the government; budget amendments | `extras.mjs` | XVII, Orçamento 2026 + 2027 |

AI is used only to **judge** pairs a script found (same measure? same proposal? does the vote act on the promise?), never to
find or rank. `verifica.mjs` checks every AI answer against its input and every id cited in `achados.json`.
The findings text (`achados.json`) is hand-written from the outputs in `.work/cofre/`.

## Rebuild

```
node tools/cofre/build.mjs
```

XV and XVI initiatives are downloaded once into `.work/raw/` (git-ignored, 160 MB) from the AR's open-data page
(Cidadania › Dados Abertos › Iniciativas › XV / XVI Legislatura). XVII comes from the site's own data in this repo (`web/public/data`).

## Limits

- Seats are full group sizes; absences are not in the data (the arithmetic still matches the official result in 1957 of 1958 votes).
- Title/summary matching finds candidates; only pairs the AI check confirmed as «igual» count. Older legislatures have titles only.
- The promise check covers the 160 closest promise–vote pairs per party, not every promise.
- Numbers as of the data's last update (XVII to 2026-12-22, questions to 2026-11-04).
