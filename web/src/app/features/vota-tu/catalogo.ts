/**
 * What Vota tu offers, in one list: the Vota tu page (`vota-tu-hub.ts`) and the home page both read it, so a game's name, its
 * question and its minutes are written once (28-11-2026: the home still said «Cartas · 1 min» four days after Maioria took its place).
 *
 * Three kinds, three places (docs/design.md §13.1):
 *  - Decidir: O teu percurso, the one long road (15 min) that ends on a ballot.
 *  - Consultar: «O que defendem», a tool to read when you want; no points and no result, so it is not shelved with the games.
 *  - Jogar: the seven games, grouped by what they ask: about you, about the parties, or with someone. Each game answers its own
 *    question (owner, 2026-11-24); the question leads, the name is the tag.
 * `id` is what `?jogo=` takes (`cartas` stays Maioria's id so old links and the caderneta land on it).
 */
export interface VtGame { id: string; name: string; ask: string; text: string; min: number }
export interface VtGroup { key: 'ti' | 'eles' | 'dois'; title: string; kick: string; games: VtGame[] }

export const PERCURSO = {
  id: 'percurso', name: 'O teu percurso', min: 15,
  ask: 'Quem vota como tu?',
  text: '8 atos com leis reais, do que queres mudar até ao boletim. As candidaturas só ganham nome a meio.'
} as const;

export const DEFENDEM = {
  href: '/o-que-defendem', name: 'O que defendem',
  ask: 'O que diz, propõe e vota cada partido?',
  text: 'Os programas, as propostas e os votos, tema a tema. Sem pontos e sem resultado: lês e comparas quando quiseres.'
} as const;

export const GROUPS: readonly VtGroup[] = [
  { key: 'ti', title: 'Sobre ti', kick: 'Descobre o que pensas', games: [
    { id: 'mini', name: 'Questionário', ask: 'O que decidiram sobre a tua vida?', text: '10 leis reais. Sim, Não ou Não sei.', min: 3 },
    { id: 'funil', name: 'Linhas vermelhas', ask: 'Quem sobrevive às tuas linhas vermelhas?', text: 'Marca o que é inegociável e vê quem o cruzou.', min: 4 },
    { id: 'cegas', name: 'Às cegas', ask: 'Gostas das ideias ou do partido?', text: 'Propostas sem autor, duas a duas, até ao campeão.', min: 5 }
  ] },
  { key: 'eles', title: 'Sobre os partidos', kick: 'Põe à prova o que sabes', games: [
    { id: 'cartas', name: 'Maioria', ask: 'Com quem precisavas de governar?', text: 'Escolhe o que aprovar e junta 116 deputados.', min: 3 },
    { id: 'quem', name: 'Quem escreveu isto?', ask: 'Conheces mesmo os partidos?', text: 'Lê propostas sem autor e adivinha quem as escreveu.', min: 5 },
    { id: 'claras', name: 'Palavras e votos', ask: 'Passaram das palavras à lei?', text: 'O que dizem, propõem e votam. Tu apostas.', min: 6 }
  ] },
  { key: 'dois', title: 'A dois', kick: 'Joga com alguém', games: [
    { id: 'duo', name: 'A dois', ask: 'Onde é que vocês discordam?', text: 'As mesmas leis para os dois, num só telemóvel.', min: 6 }
  ] }
];

export const ALL_GAMES: readonly VtGame[] = GROUPS.flatMap(g => g.games);
