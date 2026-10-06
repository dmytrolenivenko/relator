import { Position, Vote } from './models/vote.models';

/** The player's answer. Agree = for, abstain = abstain, disagree = against. */
export type Answer = 'F' | 'A' | 'C' | 'skip';

export const ANSWER_LABEL: Record<Answer, string> = {
  F: 'Concordo', A: 'Abstenho-me', C: 'Discordo', skip: 'Saltei'
};

/** Published with every score, so anyone can redo the sum by hand. */
export const SCORE_RULE =
  'Concordo = a favor, Abstenho-me = abstenção, Discordo = contra. ' +
  'Por pergunta: mesma posição = 2 pontos; abstenção de um lado e a favor ou contra do outro = 1 ponto; a favor de um lado e contra do outro = 0. ' +
  'Perguntas saltadas não contam. Se o partido não tem uma posição única na linha oficial (ausente, em mais de uma coluna ou não consta), a pergunta não conta para esse partido. ' +
  'Percentagem = pontos ÷ (2 × perguntas que contam), arredondada à unidade. ' +
  'Só há um partido "mais próximo" se nenhum outro tiver a mesma percentagem. Com a mesma percentagem, a lista segue a ordem do ficheiro oficial (GruposParlamentares). ' +
  'Partidos sem nenhuma pergunta que conte aparecem no fim, com "—".';

/** Points for one question, or null when it does not count for that party. */
export function points(answer: Answer, party: Position | null | undefined): 0 | 1 | 2 | null {
  if (answer === 'skip') return null;
  if (party !== 'F' && party !== 'A' && party !== 'C') return null; // X, M or not in the line
  if (answer === party) return 2;
  if (answer === 'A' || party === 'A') return 1;
  return 0;
}

export interface Played {
  vote: Vote;
  answer: Answer;
}

export interface PartyScore {
  party: string;
  points: number;
  /** 2 × questions that count. */
  max: number;
  same: number;
  half: number;
  opposite: number;
  /** Answered questions where the party had no single position. */
  notCounted: number;
  /** null when no question counts for this party. */
  percentage: number | null;
}

export interface ScoreResult {
  /** Best first; equal percentages keep the order of the official file. */
  scores: PartyScore[];
  /** Parties sharing the top percentage. A single entry means one party is closest. */
  leaders: string[];
  answered: number;
  skipped: number;
}

/**
 * Compares the player's answers with how each group actually voted.
 *
 * Pure on purpose: the score depends only on the recorded votes, never on wording.
 */
export function score(parties: string[], played: Played[]): ScoreResult {
  const answered = played.filter(p => p.answer !== 'skip');

  const scores = parties.map((party): PartyScore => {
    const row: PartyScore = { party, points: 0, max: 0, same: 0, half: 0, opposite: 0, notCounted: 0, percentage: null };
    for (const { vote, answer } of answered) {
      const p = points(answer, vote.vote.positions?.[party]);
      if (p === null) { row.notCounted++; continue; }
      row.points += p;
      row.max += 2;
      if (p === 2) row.same++; else if (p === 1) row.half++; else row.opposite++;
    }
    row.percentage = row.max ? Math.round((100 * row.points) / row.max) : null;
    return row;
  });

  // Array.sort is stable, so ties keep the official order.
  const ranked = [...scores].sort((a, b) => (b.percentage ?? -1) - (a.percentage ?? -1));
  const top = ranked[0]?.percentage ?? null;
  const leaders = top === null ? [] : ranked.filter(s => s.percentage === top).map(s => s.party);

  return { scores: ranked, leaders, answered: answered.length, skipped: played.length - answered.length };
}
