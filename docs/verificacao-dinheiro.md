# Dinheiro: o que o verificador (001) deve recalcular

Pedido do construtor ao 001, 22 Out 2026. Tudo abaixo vem dos zips de 18 Out 2026 (`publishedAt` de cada ficheiro em `web/public/derived/index.json`, `sourceDates`).
Um marco só está feito quando o 001 o assina por escrito (`build-spec-dinheiro.md` §10). Nada disto foi assinado.

## Como reconstruir

```bash
node --max-old-space-size=4096 tools/derived.mjs      # com VP_DERIVED_REFRESH=1 para forçar; ~1 min, ~1,3 GB de heap
npm test                                              # 34 testes, dados sintéticos
```

Saídas: `web/public/derived/barometro.json`, `entidades/<NNN>.json` (1 000), `entidades-index.json`, `agenda/*.json` (23), `index.json`. O Raio-X (`municipios.json`) existe por defeito; `VP_SIOE=0` desliga-o (decisão do utilizador, 22 Out 2026: não se espera pela resposta da DGAEP, D-1).

## Números a recalcular (com o mesmo zip, nunca contra a spec)

| Figura | Onde | O que bate com a spec | Diferença a decidir |
|---|---|---|---|
| B1 | `items.B1.values` | 20 mil, ajuste direto, 2025: 6 580 / 670; 10 mil 3 231 / 2 075; 30 mil 1 047 / 468; 75 mil 544 / 234; consulta prévia 75 mil 2 302 / 124; razão 6,97–10,57 em 2022–2026 | – |
| B2 | `items.B2.values` | 2025: bens 58,2% / 24,4% (n=100 955), serviços 53,0% / 19,7% (92 813), obras 24,2% / 3,2% (15 067); 2024 e 2026 iguais aos da spec | – |
| B3 | `items.B3.values` | 2025: 29,9% / 0,5%; 2 844 contratos (1,15%) com 55,4% | – |
| B9 | `items.B9.values` (`*`) | 16,1% acordo-quadro, 6,6% centralizado, 1,7% ecológico (2025+26) | – |
| B10 | `items.B10` | 2025: 10 366 contratos, 5 745 acima do original, +584 M€, 34 fundamentos (4 351 / 1 101 / 986) | **«+50%»: 239 / 494 / 255 (cêntimos exatos) contra 250 / 479 / 229 (spec, vírgula flutuante).** Com `m > 1.5*o` em float saem exatamente 250 / 479 / 229. Mantive cêntimos exatos (a regra diz «estritamente maior»); o 001 decide qual vale |
| Páginas | `index.json` `pages` | 20 003 páginas; 252 nomes «com forma de pessoa» (spec: 253) | – |
| Contabilidade | `index.json` `accounting` | por ano e lado: páginas + abaixo do mínimo + fora das gamas + sem NIF + removidos = total do ano (±1 €) | – |

Recálculo independente feito pelo construtor (código próprio, sem `lib/base.mjs`): contratos e euros por página, ano e lado das 20 003 páginas, 80 012 comparações, 0 diferenças (±1 cêntimo). Falta ao 001: lista dos 10 maiores contratos e dos 20 contrapartes (R16), `recent`, `directAward`, `small`, B4, B6, B7, B8, Agenda e `renewedBy` (amostra de 200 à mão contra o BASE).

## Escolhas do construtor que o 001 deve confirmar

1. **Data «de construção» (B6, Agenda):** o dia do zip mais recente (`asOf`, 2026-10-18), não o dia em que se corre, para a mesma entrada dar os mesmos bytes.
2. **Percentis (B8, Raio-X):** posto mais próximo, valor na posição ⌈p·N⌉. B8 exclui contratos sem alguma das datas ou com diferença negativa.
3. **B6, sucessor:** o mais antigo, de outro `idprocedimento`, assinado depois do fim previsto e até 365 dias depois dele; «mesmo fornecedor» = esse sucessor partilha um NIF. Candidatos de qualquer tipo de contrato, mesmo comprador e mesmo CPV de 8 dígitos.
4. **B7:** procedimento = `idprocedimento` só (sem comprador); só contratos sem ajuste direto; ano e divisão do contrato de maior preço (empate: código mais baixo); por ano 2024–2026.
5. **B4:** um ano conta se a divisão tem ≥ 1 000 contratos nele; mês «forte» = ≥ 12,5% do ano em ≥ 3 dos 4 anos 2022–2025.
6. **Verificação 6 (vencedor na lista de concorrentes):** medida por procedimento, 99,51% (241 946 de 243 131); a spec mede 98,57% por outra contagem. O portão (≥ 97%) passa.
7. **Texto dos nomes:** descodificado até estabilizar (o IMPIC duplica `&amp;amp;`); `&apos;` acrescentado a `decode()`. Um `&PALAVRA;` solto num nome (p. ex. «…&FILHOS;») fica como o ficheiro o escreve.
8. **Campos acrescentados aos tipos da spec (§6.1):** `ClosingLines.more` (contrapartes com página fora do top 20, para a lista somar), `Counterpart.removed`, `ContractRow.coSuppliers` (consórcio: a contraparte é o primeiro fornecedor), `SideView.small` (parte < 5 000 €, lado comprador).
9. **Agenda:** linhas com `procedure` e `places` como posições nas listas de `agenda/index.json`, para o shard de Lisboa caber no orçamento (0,71 → abaixo de 0,7 MB gzip).
10. **Cache do CI:** a chave é regras + mês (`tools/derived-key.mjs`), não o `last_modified` de cada recurso: o IMPIC republica cada zip todas as semanas e uma chave por data forçaria um refresh completo (e uma cópia arquivada de cada zip) por semana.

## O que ficou por fazer e porquê

- **M0b** (dividir `/orcamento`): espera a decisão D-6 do dono; a página está como estava.
- **SIOE / Raio-X:** código e testes sintéticos feitos; nunca corrido contra o SIOE (D-1).
- **Retenção de 90 dias:** o Worker grava em Analytics Engine (retenção própria da plataforma, a verificar na documentação da Cloudflare). Não há tarefa de apagamento nossa.
- **Regras do Cloudflare** de limite de pedidos a `/api/*`: configuração na conta, não no repositório.
- **Contacto de privacidade:** `privacidade@relator.pt` é um marcador (constante única); o dono confirma o endereço real.
