# Factos interessantes (interno)

Coincidences in public contracts, laws and people, 2022–2026: leads to check, not conclusions. Private repo only, never the public relator.

- Page: `docs/factos/factos.html` (self-contained, opens from disk).
- Text: `docs/factos/achados.json`, written by hand. Each item is a `prova`, `pista` or `ruido`, with a caveat and sources.
- Numbers: `.work/factos/dados.json`, built by `tools/factos/analisa.mjs` from `../relator/web/public/data` (base.gov contracts and modifications, AR deputies, government and initiatives).

Rebuild:

```
bash tools/factos/extrai.sh          # unzip the base.gov contracts to .work/factos/c<year>.ndjson (~5 min)
node --max-old-space-size=8000 tools/factos/analisa.mjs
node tools/factos/painel.mjs
```

The VAT 2.23 section also uses the AR documents of Projeto de Lei 642/XVII (nota técnica, pareceres AICCOPN, ANMP, OA, OCC), read on 2026-12-29. The dates that are not in the AR data are in `ivaLinha` in painel.mjs.
