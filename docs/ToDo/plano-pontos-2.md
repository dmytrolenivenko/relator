# Pontos: quem propôs ±2 e teto por proponente (2026-11-24)

## Porquê
- Simulação sobre 1 189 votações reais (eleitores que respondem como o seu partido, 15% de erro): o próprio partido em 1.º com proponente ×1 / ×2 / ×3 = 87% / 85% / 79% (AD PS CH L) e 64% / 59% / 46% (PS L BE PCP). Com ×3 ganham os que propõem mais (BE→L, JPP→PAN, PS→L).
- Painel Percurso (Mika, Jimmy, Magdalena; AD PS CH L): CH 1.º ou 2.º para todos, contra o esperado. Causa: o dossiê e as cartas de Frente a frente deram ao CH 11–12 propostas suas, contra 4–7 aos outros.

## Feito
- `W_AUTHOR` e `AUTHOR_WEIGHT` = 2 em todos os jogos e no Percurso (★/✕ e linhas vermelhas ficam 3).
- Frente a frente: no máximo `MAX_OWN_FINAL` (2) propostas de cada finalista, nunca mais uma do que o outro (`capOwn`, regra suave).
- Dossiê: o mesmo número de propostas por finalista, o de quem tem menos e pelo menos 2 (`evenLists`).
- Dossiê: «Não sei» mostra «Não sei: não conta.» e «Próxima» no mesmo cartão; a resposta fica no cartão respondido.
- Frente a frente: contador diz «no lugar da que não contou» depois de um «Não sei».

## Falta
- Verificar no browser o «Não sei» do dossiê.
- Docs: `funcionalidades.md` (nova linha), `docs/fluxos/*.html` do Percurso e Funil (×3 → ×2).
- Painel de confirmação (Sonnet) com o mesmo campo AD PS CH L.
