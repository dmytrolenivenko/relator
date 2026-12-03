import { Vote } from '../../core/models/vote.models';
import { GOVERNMENT_PARTIES } from '../../core/site/government';
import { ListRowHook } from '../../shared/list-row/list-row';

/** Under this many seats between «a favor» and «contra», a vote gets «Só N lugares de diferença». */
export const CLOSE_SEATS = 20;

/**
 * What makes a vote worth a second look, by a fixed rule over the official vote line (votes.json `vote.positions`) and the seats of
 * each party (parties.json): never an AI judgement, never a claim of ours. First rule that fits:
 *   1. approved with every party of the Government against          → «Aprovada com PSD e CDS-PP contra»
 *   2. fewer than CLOSE_SEATS seats between for and against          → «Só N lugares de diferença»
 *   3. every party that voted, in favour                             → «Unanimidade»
 * The words say what happened, by party name (testers 03-12-2026: «Passou contra o Governo» read as a scoreboard, «Por pouco» as a riddle).
 * Positions only: a party split («em mais de uma coluna») or missing from the line counts for nothing.
 */
export function voteHook(v: Vote, seats: Record<string, number>): ListRowHook | null {
  const pos = v.vote?.positions;
  if (!pos) return v.unanimous && v.result.value === 'Aprovado' ? { text: 'Unanimidade', why: 'O ficheiro oficial marca esta votação como unânime.' } : null;
  const gov = GOVERNMENT_PARTIES.filter(p => p in pos);
  if (v.result.value === 'Aprovado' && gov.length === GOVERNMENT_PARTIES.length && gov.every(p => pos[p] === 'C')) {
    return { text: `Aprovada com ${GOVERNMENT_PARTIES.join(' e ')} contra`, why: `${GOVERNMENT_PARTIES.join(' e ')}, os partidos do Governo, votaram contra; foi aprovada com os votos dos outros partidos.` };
  }
  let f = 0, c = 0;
  for (const [p, x] of Object.entries(pos)) { if (x === 'F') f += seats[p] ?? 0; else if (x === 'C') c += seats[p] ?? 0; }
  if (f && c && Math.abs(f - c) < CLOSE_SEATS) {
    const d = Math.abs(f - c);
    return { text: `Só ${d} ${d === 1 ? 'lugar' : 'lugares'} de diferença`, why: `${f} lugares a favor e ${c} contra (os lugares de cada partido hoje, pela posição do partido na votação).` };
  }
  if (v.unanimous || (f && !c && !Object.values(pos).some(x => x === 'A'))) return { text: 'Unanimidade', why: 'Todos os partidos na linha oficial votaram a favor.' };
  return null;
}
