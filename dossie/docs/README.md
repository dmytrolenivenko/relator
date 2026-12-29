# Party dossier (internal research, not shown on the site)

What each of the nine parliamentary parties (AD = PSD + CDS-PP, CH, PS, IL, L, PCP, BE, PAN, JPP) says it wants and what it does
in Parliament, theme by theme, built from the published data: votes, bills and recommendations, State Budget amendments, the 2025
election programmes. Started 29 Dec 2026 as the base for the «Qual é o meu partido?» game (two cards, tap one; the votes place the
player, AI never picks a party).

**Open [painel.html](painel.html) in a browser**: maps, who votes with whom, ranked metrics, seats against decisive votes, patterns,
programme against parliamentary work, and a portrait per party. Address state is bookmarkable: `painel.html#p=CH&t=imigracao`.

## What is here

| Path | What | Made by |
|---|---|---|
| `painel.html` | The dashboard, self-contained | `tools/dossie/painel.mjs` |
| `retratos/<PARTY>.md` | One-page portrait: numbers, ranks, theme by theme, patterns, the dossier's key lines | `tools/dossie/retratos.mjs` |
| `metricas.md`, `metricas.json` | 13 metrics overall and per theme, each with its counting rule, and ranks | `tools/dossie/metricas.mjs` |
| `partidos/<PARTY>.md` | Raw facts per party and theme | `tools/dossie/dossie.mjs` |
| `temas/<theme>.md` | Cross-party facts per theme: agreement matrix, camps, the most even splits | `tools/dossie/dossie.mjs` |
| `ia/<PARTY>.md` | The party dossier: says / does / says vs does / red line / with whom / the A/B question that separates it | AI agents, `tools/dossie/prompts/partido.md` (+ `outros.md`) |
| `temas/<theme>.ia.md` | The nine parties side by side on one theme, with the 6–7 A/B questions that truly divide them | AI agents, `tools/dossie/prompts/tema.md` |

Themes are the eight «A tua vida» cards (`vida.ts`, the same tag rules as the games) plus «Tudo o resto».

## How to read it

- **Numbers are counts with a written rule, no AI.** Rules: `metricas.md`. A rank says who has *more* of something, never who is
  better (voting «for» more, abstaining more or backing the Government more is neither good nor bad).
- **AI text cites a proof on every claim**: `[v:id]` a vote, `[i:id]` an initiative, `[p:id, pág. N]` a programme sentence. The
  agents were told to use only the data files; `tools/dossie/check.mjs` checks every id exists, belongs to that party and quotes
  that party's own programme.
- **«Votes like X» is often only «both are in opposition».** The biggest split in this Parliament is Government against the rest.
- **«Nada sólido»** under «Diz vs faz» means no proven contradiction was found: a result, not a gap.

## Known limits

- Current legislature (XVII) only. Votes cover only what reached the floor; JPP has no national programme.
- Two votes are left out (`facts.excluded`): the author voted against its own bill, so the recorded vote is on another text or a procedure.
- Theme tags come from rules on titles and miss now and then; 165 votes with no committee are not split by subject in «Tudo o resto».
- The AI reading was written on 29 Dec 2026 data. `build.mjs` refreshes facts, metrics, portraits and dashboard, **not** the AI
  reading: rerun the agents (prompts in `tools/dossie/prompts/`) when the facts have moved.

## Rebuild

```
node tools/dossie/build.mjs        # facts → metrics → portraits → dashboard → citation check
```

Intermediate files (`facts.json`, per-party reading packs, per-theme JSON) go to `.dossie/` (git-ignored, rebuilt by the script).
