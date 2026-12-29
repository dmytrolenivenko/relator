# Atualização dos dossiês de partido: secção «Tudo o resto» e duas votações excluídas

Para cada partido da tua lista, editas `c:/repos/relator/docs/ia/<PARTIDO>.md` (pt-PT). Só mexes no que se pede abaixo; o resto fica igual.

1. **Reescreve a secção do tema «Tudo o resto»** (o cabeçalho `### … Tudo o resto`, até ao cabeçalho seguinte), com os mesmos campos das
   outras secções de tema (Numa frase, Defende, Faz, Diz vs faz, Linha vermelha, Com quem, Pergunta que o separa). Agora há dados:
   `node -e "const p=require('c:/repos/relator/.work/pack/<PARTIDO>.json');const o=p.cards.outros;console.log(Object.keys(o.votes_byCommittee))"`
   - `votes_byCommittee`: as votações divididas deste tema, por comissão parlamentar (`me` = posição do partido; `F`/`C` = quem votou a favor/contra).
   - `programme`: frases do programa que não cabem nos outros temas, com `theme` (tema do programa).
   - `ownProposals`, `alone`, `againstTheRoom`, `forAlone`, `budget`, `agreement`, `votes`.
   Organiza "Defende" e "Faz" pelos 3–5 assuntos com mais votações (ex.: agricultura, ambiente, cultura, defesa, Estado e poder local).
2. **Duas votações foram excluídas** dos dados: `172594` (violência obstétrica: o autor retirou o texto a favor de um texto de substituição,
   a votação registada é sobre outro texto) e `139053` (ecocídio: o autor aparece contra, é quase de certeza uma votação de procedimento).
   Procura `v:172594` e `v:139053` no dossiê: apaga ou reescreve sem elas qualquer afirmação que dependa delas.
3. Atualiza a secção "Confiança" se ela dizia que «Tudo o resto» não tinha dados.

Regras: só factos do ficheiro; cada afirmação com prova (`[v:id]`, `[i:id]`, `[p:id, pág. N]` ou número do ficheiro); linguagem neutra;
"vota como X" não é "defende o mesmo que X" (efeito oposição); abstenção não é apoio. Scripts teus: só na pasta
`C:/Users/dmytro.lenivenko/AppData/Local/Temp/claude/s/044568236597/scratchpad/outros-<PARTIDO>/` (cria-a; há outros agentes a correr).
Responde no fim com uma linha por partido: o que mudou.
