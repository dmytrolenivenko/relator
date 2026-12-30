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
  /** The SHORT rule the game's first screen shows in its one «Regra» fold: ONE sentence (owner 10-12-2026: too much to read), written from the game's full rule, no new claims. */
  rule: string;
}

export const PERCURSO = {
  id: 'percurso', name: 'O teu percurso', min: 20,
  ask: 'Quem vota como tu?',
  text: '6 atos, cerca de 15 minutos: do que queres mudar até ao resultado.'
} as const;

export const DEFENDEM = {
  href: '/o-que-defendem', name: 'O que defendem',
  ask: 'O que diz, propõe e vota cada partido?',
  text: 'Programas, propostas e votos, tema a tema.'
} as const;

/** «Esquerda ou direita?»: a values test on its own page (plano-cofre-tres-partes.md step 5), a line under «Antes de decidir». */
export const LADO = {
  href: '/vota-tu/esquerda-ou-direita', name: 'Esquerda ou direita?', text: '18 perguntas do dia a dia · 4 min'
} as const;

/** The games in the order the hub shows them; the first one is tagged «Começa aqui». */
export const ALL_GAMES: readonly VtGame[] = [
  { id: 'mini', name: 'Rápido e simples', ask: 'O que decidiram sobre a tua vida?', text: '10 leis reais. Sim ou Não.', min: 3, rule: 'Votou como tu +1, absteve-se 0, votou ao contrário −1.' },
  { id: 'funil', name: 'Linhas vermelhas', ask: 'Quem sobrevive às tuas linhas vermelhas?', text: 'Marca o inegociável. Vê quem o cruzou.', min: 4, rule: 'Cada linha vermelha custa 2 pontos a quem votou ao contrário e 1 a quem se absteve, no máximo 3; ganha quem somar mais.' },
  { id: 'cegas', name: 'Às cegas', ask: 'Gostas das ideias ou do partido?', text: 'Propostas sem autor. No fim, destapas.', min: 5, rule: 'Escolhes entre duas propostas sem autor até sobrar um campeão; depois adivinhas quem é.' },
  { id: 'cartas', name: 'Faz maioria', ask: 'Com quem precisavas de governar?', text: 'Junta 116 deputados.', min: 3, rule: 'Uma lei passa quando os partidos da tua maioria que votaram a favor somam 116 deputados.' },
  { id: 'claras', name: 'Dizem e fazem?', ask: 'Passaram das palavras à lei?', text: 'Diz, propõe, vota. Tu apostas.', min: 6, rule: 'Os pontos contam o que concordas e votas, partido a partido.' },
  { id: 'duo', name: 'A dois', ask: 'Onde é que vocês discordam?', text: 'As mesmas leis, um telemóvel.', min: 6, rule: 'Respondem à vez sem ver a resposta do outro; a linha junta-vos quando respondem igual.' }
];
