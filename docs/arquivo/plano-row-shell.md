# Plano: uma casca para todas as linhas que abrem (10-11-2026)

Continuação de `plano-list-standard.md` e `handoff-l3.md`. Os sete listados Parlamento já seguem a linha «Linha» (`shared/list-row`).
Este plano põe **as restantes listas que abrem no lugar** sob o mesmo contrato, sem as passar para `vp-list-row` (as colunas
de cada uma — barras, valores, marcas — ficam). Fora de âmbito: Home, Partidos/Partido, Deputados/Deputado.

## O contrato (opção B)

Toda a linha que abre:

- **Marcação:** `ol.orows > li[vp-orow] > div.orow-h` (componente `vp-orow` em `shared/orow`, que também trata o scroll de chegada) (o clique) com a grelha própria da lista e o nome
  (`a.orow-n` se há L3, `span.orow-n` se não). O `button.caret.lrow-chev` (`aria-expanded`, `aria-controls`, `aria-label`
  «Abrir/Fechar: nome») vem **logo a seguir ao nome**.
- **Clique:** em qualquer ponto da cabeça abre/fecha, salvo em `a`, `button`, `select`, `input` (`rowToggles`).
- **Nome:** com L3 é ligação (tinta, 600, verde e sublinhado ao pairar). Sem L3, texto simples. Nunca `›` a seguir ao nome:
  `›` = vai a uma página, `↗` = vai para fora, o chevron = abre.
- **L2:** `.od` plano sobre a `--band` da linha (substitui `.panel.open`). No máximo 2 ações; com L3 a primeira é o `.lrow-go`
  «Ver página completa ›». Nada abre dentro do L2; um nome no L2 que leva a página nossa acaba em ` ›`.
- **Telefone** (≤ 560, a camada de telefone; as sete listas usam o contentor ≤ 600): chevron à direita, 44 × 44, sem caixa, a cinzento.
- **Endereço:** uma linha aberta por página (`?abrir=`), a navegação de entrada faz scroll com `vp-orow`.
  Exceções que mantêm o nome: `?area=` / `?parte=` (Orçamento), `?figura=` (Concorrência). Locais (fora do endereço):
  emendas do Orçamento e `vp-bar-list`.

## Fases (cada uma compila e faz-se commit à parte)

0. Contrato partilhado: CSS global (`.orows/.orow/.orow-h/.orow-n`, `.go-rows`, `.er-list` global), `rowToggles`, regras em design.md.
1. Entidades e Mercado.
2. Ministérios, Categorias, Municípios (+ inline), detalhe de categoria. Fora: «peek» de Categorias e Municípios, quadrados de tema
   dos Ministérios (a legenda deixa de misturar tipo de adjudicação com tema; o tema passa a palavras no L2).
3. Orçamento: áreas, partes, emendas (as linhas de partido das emendas passam a escolhas `aria-pressed`, não abrem).
   **Só depois de assentar as alterações por commitar nesses ficheiros.**
4. Concorrência (`.fig-row`, `bar-list`).
5. `ListRow` com `link`/`label` nulos + kinds `result` e `plenary`; Plenário (moções e eleições) com L2 sem L3.
6. Procurar: votações e leis em `vp-list-row` (chaves `v:<id>` / `l:<id>`); partidos, deputados, empresas, temas em `.go-rows`.
7. Itens 18–21: `.er` global (Entidade, Contrato) fica ligação; Seguidos deixa de ser caixas (linhas separadas por traço);
   Temas/Tema ficam menu, só as linhas «Agora» passam a `.go-rows`.
8. Limpeza de CSS morto, design.md §14/§15, funcionalidades.md, arquitetura.md, fluxos.

## Chaves de endereço

Entidades NIF · Mercado `id+h` e `t:<id>` · Ministérios nome · Categorias CPV de 2 dígitos · Municípios NIF ·
Orçamento `?area=` · partes `?parte=` · Concorrência `?figura=` · Procurar `v:<id>`/`l:<id>` · /votacoes id da votação, `m:<id>`, `e:<id>`.

## Verificação

`cd web && npx ng build` após cada fase; antes de commit `npm run build` em `web/`, `npm test` e `node tools/check-colours.mjs`
na raiz. `git grep` de cada classe apagada não pode encontrar nada. Não há testes Angular: o utilizador faz o QA.

## Estado (10-11-2026, fim do dia)

Fases 0–8 feitas na branch `list-standard`, sem commit. Migrado: Entidades, Mercado, Ministérios, Categorias, Municípios (+ detalhe de categoria),
Orçamento (áreas, partes, emendas), Concorrência, Plenário (moções, eleições), Procurar (votações e leis em `vp-list-row`; o resto em `.go-rows`),
Entidade/Contrato (`.er` global), Seguidos (resumo sem caixas), Tema («Agora» em `.go-rows`).
A casca é `shared/orow` (`li[vp-orow]` + `vp-orow-name`). Verificado a 390px em Chrome (sem overflow horizontal); falta o QA do utilizador.
Corrigido pelo caminho: `vp-orow-name` com nome vazio (dois `<ng-content>`), chevron em cima do valor (um `position: relative` a mais),
títulos de contrato sem corte (agora 2 linhas, seta em `::after`).
Fora de âmbito: Home, Partidos/Partido, Deputados/Deputado.
