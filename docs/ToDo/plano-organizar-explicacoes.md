# Plano: arrumar as explicações IA em 3 pastas (2026-12-07)

Pedido do dono: os textos IA estão espalhados por 3 pastas antigas (`tools/explicacoes-gemini/`, `tools/explicacoes-votatu/`,
`tools/explicacoes-claro/`), com camadas por cima umas das outras (Sonnet → Gemini → «Claro»; titulos.json e examples.json a remendar
pacotes antigos). Ficam **3 pastas de textos, e só 3**, mais uma pasta de máquina sem textos publicados. Limpo e simples.

Plano escrito por Opus, executado por Sonnet, verificado por Opus.

## Decisões do dono (2026-12-07)

1. **`votatu-opus/`** — as leis do Vota tu reescritas pelo Opus («Claro», 556). Cada ficheiro é o pacote final, completo, tal como sai no site.
2. **`gemini/`** — leis feitas pelo Gemini no formato novo (seis secções com «Na prática»; formato v8 ou mais novo). Cada ficheiro completo.
3. **`por-fazer/`** — tudo o que falta: as ~805 que nunca foram feitas, as 14 encravadas (`review`) e as **~273 no formato antigo**
   (sem `naPratica`, com `oQueOTextoNaoDiz`), que o Gemini refaz no formato novo. Quando uma lei fica pronta, o script muda-a
   sozinho para `gemini/`.
4. Enquanto uma lei antiga espera em `por-fazer/`, **sai do site** (a página da lei mostra o resumo antigo). Estas vão **primeiro na fila**.
5. Limpar o que já não serve (ver «Apagar»).

Facto que motivou o ponto 3 (corrigido 2026-12-07): o brief v9 (português simples) só está em `master`; o job do Gemini corre em `release`,
por isso nenhum pacote Gemini foi escrito com v9. A partir do merge para `release`, o Gemini passa a escrever com v9.

## Estrutura final

```
tools/explicacoes/
  votatu-opus/<id>.json   pacote final (Opus)            → no site
  gemini/<id>.json        pacote final (Gemini)          → no site
  por-fazer/<id>.json     lei por fazer: stub, ou o rascunho em curso   → não está no site
  motor/                  máquina, sem textos publicados
    state.json            livro de registo de cada lei (como hoje)
    briefs/               BRIEF-writer-v5.md, BRIEF-checker-v2.md, BRIEF-fix-v5.md, BRIEF-votatu.md, BRIEF-claro.md
    trabalho/             relatórios do verificador, respostas recusadas e rascunhos antigos — SÓ de leis em por-fazer/
    .cache/               PDFs e texto extraído (gitignored, como hoje)
tools/explicacoes.mjs          o motor (Gemini): run | status | publish | numbers | validate
tools/explicacoes-claro.mjs    a ferramenta do Opus (era tools/explicacoes-claro/claro.mjs)
```

Regra de ouro (invariante, verificada no fim): **cada lei do state.json está em exatamente uma das 3 pastas**, e cada ficheiro
das 3 pastas tem uma entrada no state.json. `status` no state.json: `opus` (votatu-opus/), `publish` (gemini/), `null` ou `review` (por-fazer/).

### Ficheiros

- **votatu-opus/&lt;id&gt;.json** = exatamente o pacote que o `publish` de hoje (no master, com «Claro») publica para essa lei:
  `{ id, tituloSimples, cardText, hoje, oQueMudaria, quemSeriaAfetado, porque, quando, naPratica, sha256, made: { by, reviewedBy: "Claude (Opus)", on } }`.
  `notas` do ficheiro claro também fica (nunca publicado).
- **gemini/&lt;id&gt;.json** = o ficheiro de `ready/` como está (já tem `tituloSimples` e `naPratica`: verificado, 0 sem título).
- **por-fazer/&lt;id&gt;.json** = o rascunho atual (o de `draft/`) se existir; senão um stub
  `{ "id": "…", "porFazer": true, "link": "…", "pages": N, "sha256": "…" }`. O passo `write` escreve por cima do stub.
  Um stub reconhece-se por não ter `cardText`.

## Migração (script único, determinista)

`tools/explicacoes-migrate.mjs` — só lê as pastas antigas (+ `web/public/data/resumos.json` e `votes.json`) e escreve a estrutura nova.
É uma função pura das pastas antigas: se algo correr mal, repor as pastas antigas e voltar a correr dá o mesmo resultado.
Apaga-se no fim (passo 9), depois de verificado.

1. **Antes de tudo: dados mais recentes.** `git fetch` e `git merge origin/release` para o master (o job do Gemini só escreve em `release`;
   o master está 8 commits de dados atrás). Conflito em `tools/explicacoes-gemini/**` → ficar com a versão do release inteira
   (`git checkout --theirs`). Não mexer nas outras alterações por commitar do working tree (componentes web, etc.): não são deste trabalho.
2. Correr o `promoteFinished` antigo (draft/ com status publish → ready/).
3. Gravar o «antes»: `node tools/explicacoes.mjs publish` com o código ANTIGO → copiar `web/public/ia/explicacoes.json` para o scratchpad
   (`antes.json`). É a referência da verificação.
4. **votatu-opus:** para cada id em `explicacoes-claro/done/` cujo pacote publicado no «antes» tem `made.reviewedBy === "Claude (Opus)"`
   → escrever o pacote do «antes» (+ `notas`, + `id`). Um claro que não foi aplicado (sha256 diferente, forma inválida) → a lei vai para
   por-fazer (contar e listar). state: `{ ...L, stage: 'done', status: 'opus', votaTu: true }`, sem `note`.
5. **gemini:** cada ficheiro de `ready/` cujo id não está em votatu-opus:
   - tem `naPratica` (chave presente) e não tem `oQueOTextoNaoDiz` → `gemini/<id>.json` tal como está.
   - senão (formato antigo) → por-fazer, refazer (passo 6).
   - ids que estão em votatu-opus: o ficheiro Gemini não vai para lado nenhum (o Opus ganha).
6. **por-fazer:** cada lei com `status` null ou `review`, mais as de formato antigo:
   - ficheiro = `draft/<id>.json` se existir e a lei não for de refazer; senão stub.
   - lei de formato antigo: state → `{ stage: 'write', round: 0, tries: 0, status: null, redo: true }` + manter `pages, link, sha256, lei, votaTu, tier, usePdf`;
     tirar `badLog, blind, doneOn, lastWords, lastVerdict, note, stuck, revives, revivedOn, solo`.
   - `motor/trabalho/`: os ficheiros de `report/`, `bad/` e `history/` só destas leis em curso (não as de refazer, que recomeçam do zero).
7. **motor:** `state.json` (com as mudanças acima; as entradas `sonnet` passam a `opus`), briefs (os 3 do Gemini + `explicacoes-votatu/BRIEF-votatu.md`
   + `explicacoes-claro/BRIEF.md` → `BRIEF-claro.md`), `.cache` antigo movido (poupa downloads).
8. Apagar as pastas antigas: `tools/explicacoes-gemini/`, `tools/explicacoes-votatu/` (incluindo `run/`, 92 MB não versionados,
   reconstruível e sem uso desde que o queue.cjs se reformou), `tools/explicacoes-claro/`.
9. Verificar (secção «Verificação»). O script fica no repositório até o merge para `release` estar feito (pode ser preciso voltar a
   corrê-lo, ver «Passagem para o release»); a pasta antiga não existe depois da migração, por isso ele não faz nada se for corrido de novo
   por engano (sai com uma mensagem). Apaga-se num commit a seguir ao merge.

## Código

### tools/explicacoes.mjs
- Caminhos: `ROOT/tools/explicacoes/{votatu-opus,gemini,por-fazer,motor}`; state, briefs, trabalho e .cache em `motor/`.
- `draft/` → `por-fazer/`, `ready/` → `gemini/`, `history/`, `report/`, `bad/` → `motor/trabalho/` (nomes de ficheiro como hoje: `<id>.draft0.json`, `<id>.r0.json`, …).
- `promoteFinished`: status `publish` + ficheiro em por-fazer → mover para `gemini/` **e apagar os ficheiros dessa lei em `motor/trabalho/`**
  (a pasta de trabalho só guarda leis em curso; o git guarda o resto).
- `syncPool`:
  - lei com ficheiro em votatu-opus cujo sha256 bate com resumos.json → `status: 'opus'`; se o sha256 já não bate (o texto da lei mudou)
    → apagar o ficheiro opus (o git guarda) e voltar a pôr a lei em `write` (Gemini refaz).
  - lei nova em resumos.json → entrada no state + stub em por-fazer.
  - garantir um ficheiro em por-fazer para cada lei sem status ou em `review` (stub se faltar).
  - substitui toda a lógica de `explicacoes-votatu/done/` e o status `sonnet`.
- Fila: o que está a meio primeiro (fix, check, write), depois `redo`, depois Vota tu, depois `lei`, depois as mais curtas.
- **Retirar** os passos `titles()` e `examples()`, os ficheiros `titulos.json`/`examples.json` e os imports que só eles usavam
  (`TITLE_*`, `EXAMPLE_*`, `titleParts`, `acceptTitles`, `exampleParts`, `acceptExamples`). Já não há pacotes sem título nem sem «Na prática»:
  os antigos vão para por-fazer e são refeitos. O comando `examples` sai do usage.
- `publish`: lê só votatu-opus/ e gemini/ (mais resumos.json para o sha256 e o `plainTitle` de recurso). Saída igual à de hoje.
- `numbers`/`pending`: rascunhos de por-fazer (ignorar stubs). `validate`: ficheiros de gemini/ e votatu-opus/, aviso de números perdidos
  só se o draft0 ainda existir em trabalho/.
- `status`/`runSummary`: `opus` no lugar de `sonnet`; mostrar também quantos ficheiros há em cada uma das 3 pastas e quantos `redo` faltam.
- Comentário do topo reescrito em 10–15 linhas: as 3 pastas e o motor. Nada de história («até 23 nov…») no código.

### tools/lib/explicacoes.mjs
- `buildPackages({ laws, opus, gemini, resumos, model })`: primeiro os pacotes opus (já completos, com `made` próprio; descartar se o sha256 não
  bate com resumos), depois gemini (`made: { by: model, reviewedBy: null, on: L.doneOn }`; os 222 revistos à mão que eventualmente ainda
  estejam em gemini mantêm `revisao.por/em` como hoje). `tituloSimples` de recurso = `resumos[id].plainTitle`.
- Retirar `withClaro`, `CLARO_MODEL` só se não for usado noutro lado, `VOTATU_MODEL` se deixar de ser usado, e as funções/prompts de títulos e exemplos.
- `claroIssues` fica (usado pela ferramenta do Opus).

### tools/explicacoes-claro.mjs (era explicacoes-claro/claro.mjs)
- Base = leis do conjunto Vota tu que estão em `gemini/` e ainda não em `votatu-opus/` (leis novas do jogo, escritas pelo Gemini).
- `next` lista essas; `save` escreve o pacote final em `votatu-opus/<id>.json` (com `made.by` do pacote Gemini, `reviewedBy: "Claude (Opus)"`),
  apaga `gemini/<id>.json` e põe o state em `status: 'opus'`. `check` corre `claroIssues` sobre votatu-opus.
- `status` e `report` (antes/depois): o «antes» só existe para leis ainda com ficheiro gemini; se não houver base, mostram só o «depois».
  Não manter cópias «antes» só para o relatório.

### Testes (tools/test/)
- `explicacoes.test.mjs`, `explicacoes-batch.test.mjs`, `explicacoes-claro.test.mjs`: ajustar à nova assinatura de `buildPackages`,
  tirar os testes de `withClaro`, títulos e exemplos; acrescentar um teste: opus ganha a gemini, opus com sha256 diferente não é publicado,
  stub em por-fazer nunca é publicado. Correr toda a suite de tools (`npm test` ou o que o tools/README diz).

### Workflows
- `explicacoes-gemini.yml`: `git add -A tools/explicacoes` (era `tools/explicacoes-gemini`), comentário do topo atualizado.
- `deploy-prod.yml` (linhas ~339–343) e `deploy-master.yml` (~110–113): só os comentários com caminhos antigos.
- `.gitignore`: `tools/explicacoes/motor/.cache/`; tirar as linhas de `explicacoes-gemini/.cache/` e `explicacoes-votatu/run/`.
- Atenção: `explicacoes-gemini.yml`, `deploy-prod.yml` e `docs/fluxos/job-diario.html` já têm alterações por commitar (corrida das 03:43
  retirada, 2026-12-07). Ficam no mesmo commit; dizer isso no relatório.

### Site (web/)
Nada muda: o site só lê `web/public/ia/explicacoes.json` e `titulos.json`, gerados pelo `publish`, com a mesma forma.

## Apagar (limpeza pedida pelo dono)
- `tools/explicacoes-votatu/queue.cjs` (runner Sonnet, reformado 23 nov), `explicacoes-votatu/done/` (127 pacotes Sonnet, todos cobertos pelo Opus), `run/`.
- `titulos.json`, `examples.json` e os passos/código que os usavam.
- `withClaro` e a camada «Claro» por cima (o Opus passa a ser o próprio ficheiro).
- `history/`, `report/`, `bad/` de leis já terminadas (~8 MB; o git guarda tudo).
- `docs/ToDo/RUN-PLAN-explicacoes.md` (reformado 23 nov) → `docs/arquivo/`. `docs/ToDo/claro-continuar.md` → `docs/arquivo/` (trabalho feito).
- No `tools/README.md`, as secções «queue.cjs — RETIRED» e a história das versões dos briefs: substituir por uma secção curta
  «explicações: 3 pastas» (o que é cada pasta, os comandos, quem escreve o quê).

## Documentação (no mesmo trabalho)
`tools/README.md`, `docs/arquitetura.md` (§ explicações, linhas ~139–143), `docs/funcionalidades.md` (E3b e onde citar pastas),
`docs/fluxos/job-diario.html` (caminhos), `docs/ToDo/plano-textos-ia.md` (uma linha no topo a apontar para este plano), e o índice
`docs/ToDo/README.md` (linha deste plano). Procurar no fim: `grep -rn "explicacoes-gemini\|explicacoes-votatu\|explicacoes-claro\|titulos.json\|examples.json"`
fora de `docs/arquivo/` → zero resultados (exceto `web/public/ia/titulos.json`, que é outro ficheiro e fica).

## Verificação (Sonnet no fim; depois o Opus repete)
1. Invariante: cada lei do state numa e uma só pasta; cada ficheiro tem entrada; contagens por status = contagens por pasta.
   Esperado (com os dados do release de 6 dez; um merge mais recente muda os números): votatu-opus ≈ 556, gemini ≈ 1.486 − 427 − 273 ≈ 799 (+ novos),
   por-fazer ≈ 805 + 14 + 273.
2. `publish` com o código novo → `depois.json`. Comparar com `antes.json`: **iguais em todas as leis**, exceto as de formato antigo
   (e as listadas no passo 4/5), que desaparecem. Nenhuma lei nova aparece, nenhum texto muda.
3. Toda a suite de testes de tools verde. `node tools/explicacoes.mjs status`, `validate` e `run` sem chave (só promove e avisa) sem erro.
4. `npm run build` (ou o build de web/) passa com o `explicacoes.json` novo.
5. Grep da secção anterior a zero.
6. `git status`: só os ficheiros deste trabalho (+ as 3 alterações de workflow já existentes). Commit único no master, mensagem clara, com a linha
   Co-Authored-By. **Não fazer push**: o dono faz push e o merge para `release`.

## Passagem para o release (dono)
Fazer push do master e o merge para `release` **no mesmo dia, antes da corrida das 09:43 UTC**. Se uma corrida do Gemini entrar no meio
(novos ficheiros em `tools/explicacoes-gemini/` no release): repor as pastas antigas a partir do release, apagar `tools/explicacoes/`,
voltar a correr a migração (guardar o script até lá) e fazer commit. O resultado é o mesmo, porque a migração é determinista.

## Feito (2026-12-07)
Migração e código: commits 85f7207b (Sonnet) e 6be48f6e. Verificação do Opus: invariante ok, site antes/depois igual em 1.428 leis
(273 de formato antigo saem até serem refeitas), 556 Opus publicados, testes verdes.

Depois da verificação, para que **todas as leis acabem explicadas**, sem trabalho manual:
- Texto oficial mudado (sha256 novo): a lei volta para `por-fazer/` como `redo`. Antes ficava escondida para sempre (3 casos).
- Leis presas: depois de 3 tentativas diárias, voltam a ser tentadas uma vez por semana, para sempre. Antes ficavam presas (6 casos).
- O prompt de uma nova tentativa diz ao Gemini porque é que a resposta anterior foi recusada (ex.: «oQueMudaria has 8 items (max 6)»).
- Uma lei que saiu do `resumos.json` não gasta chamadas.
- Um ficheiro Opus nunca é apagado por um dia com dados em falta; só por uma mudança real de sha256.
Testado ponta a ponta numa cópia com o Gemini simulado: lei nova → por-fazer → gemini → site; texto mudado → por-fazer; revive semanal; motivo no prompt.
Falta: o dono faz push e merge para `release`; depois apagar `tools/explicacoes-migrate.mjs`.
