/**
 * What Vota tu offers, in one list: the Vota tu page (`vota-tu-hub.ts`) and the home page both read it, so a game's name, its
 * question and its minutes are written once (28-11-2026: the home still said «Cartas · 1 min» four days after Maioria took its place).
 *
 * Three kinds, three places (docs/design.md §13.1):
 *  - Decidir: O teu percurso, the one long road (15 min) that ends on a ballot.
 *  - Consultar: «O que defendem», a tool to read when you want; no points and no result, so it is not shelved with the games.
 *  - Jogar: the six games, one grid, no group headings (owner, 2026-12-03: the names and questions explain each game; six tiles are
 *    two full rows on a PC). Each game answers its own question (owner, 2026-11-24); the question leads, the name is the tag.
 * `id` is what `?jogo=` takes (`cartas` stays Maioria's id so old links and the caderneta land on it).
 */
export interface VtGame {
  id: string; name: string; ask: string; text: string; min: number;
  /** The SHORT rule the game's first screen shows in its one «Regra» fold: 3 sentences at most, written from the game's full rule, no new claims. */
  rule: string;
}

export const PERCURSO = {
  id: 'percurso', name: 'O teu percurso', min: 15,
  ask: 'Quem vota como tu?',
  text: '8 atos: do que queres mudar até ao boletim.'
} as const;

export const DEFENDEM = {
  href: '/o-que-defendem', name: 'O que defendem',
  ask: 'O que diz, propõe e vota cada partido?',
  text: 'Programas, propostas e votos, tema a tema.'
} as const;

/** The games in the order the hub shows them; the first one is tagged «Começa aqui». */
export const ALL_GAMES: readonly VtGame[] = [
  { id: 'mini', name: 'Rápido e simples', ask: 'O que decidiram sobre a tua vida?', text: '10 leis reais. Sim, Não ou Não sei.', min: 3, rule: 'Dez perguntas sobre a tua vida, cada uma uma lei ou recomendação que o Parlamento votou. Respondes Sim, Não ou Não sei e vês como votou cada partido. Quem propôs conta 2, quem votou como tu 1, quem se absteve 0 e quem votou ao contrário −1; «Não sei» não conta.' },
  { id: 'funil', name: 'Linhas vermelhas', ask: 'Quem sobrevive às tuas linhas vermelhas?', text: 'Marca o que é inegociável e vê quem o cruzou.', min: 4, rule: 'Marcas como linha vermelha o que tem de passar ou não pode passar, e cada linha custa 3 pontos a quem votou ao contrário de ti. Saem os partidos com menos pontos, até à final. Na final respondes a mais cartas e ganha quem somar mais pontos.' },
  { id: 'cegas', name: 'Às cegas', ask: 'Gostas das ideias ou do partido?', text: 'Propostas sem autor, duas a duas. No fim vês de quem eram.', min: 5, rule: 'Duas propostas de cada vez, sem autor: escolhes a que preferias que fosse lei. Os autores avançam num quadro até ao campeão, que fica tapado e adivinhas quem é. Só contamos as tuas escolhas; não é uma recomendação de voto.' },
  { id: 'cartas', name: 'Faz maioria', ask: 'Com quem precisavas de governar?', text: 'Escolhe o que aprovar e junta 116 deputados.', min: 3, rule: 'Seis leis cujo destino depende da maioria: marcas pelo menos 3 para aprovar ou travar. Juntas partidos até somarem 116 deputados. Uma lei passa quando os partidos da tua maioria que votaram a favor somam 116 deputados ou mais.' },
  { id: 'claras', name: 'Dizem e fazem?', ask: 'Passaram das palavras à lei?', text: 'O que dizem, propõem e votam. Tu apostas.', min: 6, rule: 'Três rondas por tema: o que o programa de 2025 diz, o que cada partido propõe no Parlamento e como vota. Concordas com as frases e votas as propostas, e podes apostar. Os pontos contam o que concordas e votas, partido a partido.' },
  { id: 'duo', name: 'A dois', ask: 'Onde é que vocês discordam?', text: 'As mesmas leis para os dois, num só telemóvel.', min: 6, rule: 'Duas pessoas, as mesmas leis, num só telemóvel. Respondem à vez, sem ver a resposta do outro. A linha junta-vos quando respondem igual e afasta-vos quando respondem ao contrário.' }
];
