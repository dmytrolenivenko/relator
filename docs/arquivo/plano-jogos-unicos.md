# Plano · Cada jogo com a sua ação (24-11-2026) — FEITO

**Porquê.** Avaliação de 24-11-2026: a singularidade dos jogos do Vota tu estava em 6/10. Cinco de sete corriam o mesmo ciclo
(uma lei sem autor → concordo / discordo → a carta vira → quem votou como tu): Cartas, Questionário, a 1.ª ronda do Funil, A dois,
cada ronda de Às claras. O objetivo de todos é o mesmo (que partido é para ti); o que muda tem de ser **o que fazes** para lá chegar,
como no desporto: correr, nadar, escalar.

| Jogo | Ação |
|---|---|
| Funil | eliminar (linhas vermelhas) |
| Às cegas | duelar (pares às cegas, eliminatória) |
| Caso aberto | adivinhar o autor |
| A dois | comparar duas pessoas |
| **Maioria** (era Cartas) | **construir** uma maioria |
| **Às claras + Palavra dada** | responder **e apostar** |
| Questionário | responder (o dono quer-o como está) |

## O que foi feito

1. **Maioria substitui Cartas** (mesma porta, mesmo id `cartas`, mesma caderneta e passagem para o Funil).
   Agenda de 6 leis cujo destino depende da maioria → marcar ≥3 Aprovar/Travar → formar uma maioria no hemiciclo real (116 de 230)
   → fim: a tua maioria, a mais pequena que faz o mesmo, quem é indispensável. Regras puras em `maioria.ts`, testes em
   `tools/test/vota-tu-maioria.test.mjs`.
2. **Palavra dada em Às claras.** Depois de responder a uma frase ou proposta, aposta antes de virar: 1.ª volta «Passou das palavras à
   lei?», 2.ª volta «Alguma lei sua já virou lei?», propostas «Passou na votação?». Contagem por ronda, a meio e no fim. Não mexe nos
   pontos. Regras em `claras-rules.ts` (`betOf`, `betTruth`, `betFact`, `betTally`), testes em `vota-tu-claras.test.mjs`.
3. **Docs:** `funcionalidades.md` 1.61, `design.md` (lista de ações, Maioria, Palavra dada), `produto.md`, `fluxos/site.html`,
   `fluxos/parlamento.html`, `fluxos/vota-tu-registo.html`.

4. **Um momento só seu, por jogo** (24-11-2026, `funcionalidades.md` 1.62): no resultado, cerca de 2,6 s por cima do ecrã. Funil: os partidos caem no funil, só um passa. Às cegas: a tarja do campeão arrancada. Caso aberto: a pasta fecha, carimbo «Caso fechado». A dois: os dois caminham um para o outro e param à distância das respostas. Maioria: o hemiciclo enche, a linha dos 116 acende, «Maioria». Às claras: escuro, «Dizem · Propõem · Votam», acende-se a luz. Questionário: as respostas caem no partido.

## Em aberto (decisão do dono)

- `vota-tu-menu.component.ts` passou a listar os 8 jogos, mas não está montado em lado nenhum (o menu foi retirado a 11-11-2026; o
  botão «Vota tu!» é um link para `/vota-tu`, onde a porta «Jogar» já mostra todos). Apagar o componente, ou voltar a montá-lo: decisão do dono.
- «Palavra dada», 1.ª volta: a pergunta era «propôs alguma lei?», verdadeira para 8 de 9 partidos em todos os cartões (ponto grátis);
  passou a «propôs alguma lei que foi aprovada?».
- No Parlamento atual nenhuma maioria se faz sem dois de AD / CH / PS (os pequenos somam 21): em Maioria os pequenos nunca mudam
  o resultado. É a aritmética real; o jogo mostra-a em vez de a esconder.
