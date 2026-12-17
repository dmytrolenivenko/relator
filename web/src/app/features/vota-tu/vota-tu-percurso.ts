import { dateNum } from '../../core/format';
import { entryStatus, fieldBlock } from './vota-tu-entry';
import { Law } from './vota-tu-data';
import { Ans, Answered, Arg, FinalAns } from './vota-tu-types';
import { Game, Shared } from './vota-tu-shared';
import * as scoring from './scoring';
import type { Line, Mark } from './scoring';
import * as rules from './percurso-rules';
import * as pp from './percurso-pontos';
import { sharePercursoCard } from './percurso-card';
import { candOfAuthors, groupsOf, governmentOf, pooledByCand } from './candidaturas';
import { pontos } from './pontos';
import { scene } from './scenes';
import { hemicycleOf } from './hemicycle';
import * as dos from './dossier';
import * as pm from './percurso-prometem';
import * as vida from './vida';
import { fiosWeb, knots } from './percurso-fios';
import * as cand from './candidatos';
import * as fam from './familias';
import { THEME_SUBS, subsOf, subColor } from '../../core/site/themes';

/*
 * «O teu percurso»: the journey from "não sei em quem votar" to one answer (or an honest tie of two), in eight acts (docs/ToDo/plano-percurso-9.md).
 * Act 1: who plays (3 to 5 candidacies the reader is weighing, or all) and up to 4 topics. Three proofs, one per act, each a forced
 * choice so it separates the parties: «Diz» (act 2: per topic, the programme quote the reader would sign first ★ and the one never ✕),
 * «Faz» (act 3: real bills one at a time, «queria?», then what happened to it and who voted against) and «Vota» (act 4: cards). It runs
 * on POINTS (percurso-pontos.ts, docs/ToDo/plano-percurso-pontos.md): every answer gives or takes points from every candidacy in play
 * (proposed it ±2, voted ±1, ★/✕ ±1), each answer shows what it moved, and the map is the running sum. Only the red lines take
 * candidacies out (5 stay); before the masks fall the reader bets on the closest; the result is among those who stayed, ranked by the
 * same points the map shows (percurso-rules.ts `verdictOf`: both truths, or an honest tie), with the three proofs side by side.
 * Docs: docs/funcionalidades.md (1.43), docs/design.md §10.
 */
type Ch = 'temas' | 'prometem' | 'queres' | 'cartas' | 'linhas' | 'dossie' | 'final' | 'boletim' | 'dia';
export const CHAPTERS: { id: Ch; t: string; m: string; what: string }[] = [
  { id: 'temas', t: 'Antes de começar', m: '1 min', what: 'Partidos e temas.' },
  { id: 'prometem', t: 'O que prometem', m: '3 min', what: 'Frases sem nome. Qual assinavas?' },
  { id: 'queres', t: 'O que queres', m: '3 min', what: 'Propostas sem autor. Querias?' },
  { id: 'cartas', t: 'Como votaram', m: '2 min', what: 'Leis votadas. Concordas?' },
  { id: 'linhas', t: 'Linhas vermelhas', m: '2 min', what: 'O inegociável. Aqui saem partidos.' },
  { id: 'dossie', t: 'Caem as máscaras', m: '3 min', what: 'Os pontos ganham nome.' },
  { id: 'final', t: 'O debate', m: '3 min', what: 'Os dois primeiros, lado a lado. Com quem estás?' },
  { id: 'boletim', t: 'O teu resultado', m: '2 min', what: 'Quem ficou contigo, e porquê.' },
  { id: 'dia', t: 'O teu dia', m: '2 min', what: 'O teu boletim, a tua cruz.' }
];
/**
 * Chapter index → act number (percurso 10, 02-12-2026): «Antes de começar» (who plays, what to change) is the set-up, act 0, never
 * numbered on the timeline; Frente a frente is an act of its own. Eight acts, each one moment.
 */
export const actOf = (ch: number): number => Math.max(0, Math.min(ch, CHAPTERS.length - 1));
/** How many proposals, cards and duels, how many parties the duels and the red lines are drawn to separate, and how many go to the final. */
/** Six cards (the owner, 02-12-2026: ten was too much to digest; act 1's quotes, plain and quick, got more rounds instead). */
const N_CARDS = 6, MIN_LINES = 3;
/** Act 1 «O que prometem» deals at least this many rounds, whatever the field and however few topics (the owner, 02-12-2026). */
const MIN_PM_ROUNDS = 4;
const RULE_PROMETEM = 'Em cada tema dos teus, cada candidatura em jogo mostra uma frase do seu programa eleitoral de 2025, palavra por palavra, com a página e sem nome. Marcas as que assinavas (★) e as que nunca assinavas (✕), quantas quiseres: todas, algumas ou nenhuma. Não é uma votação: várias podem ser boas. São pelo menos 4 rondas: com poucos temas, ou com 5 candidaturas em jogo ou menos, cada tema volta com outras frases. Cada ronda mostra no máximo 5 frases: com mais candidaturas em jogo, as frases rodam, para todas serem lidas mais ou menos as mesmas vezes. Cada ★ dá +1 ponto à candidatura que a escreveu, cada ✕ tira-lhe 1, as outras ficam como estavam: uma promessa vale um voto. Uma candidatura que não escreveu nada sobre o tema (ou que não publicou programa) mostra um balão vazio: não ganha nem perde nesse tema. É a prova «Diz»: mede o que o programa diz, não o que o partido fez.';
const RULE_QUERES = 'Propostas de lei reais das candidaturas em jogo, uma de cada vez, sem nome: com 3 em jogo, 3 de cada; com 4 ou 5, 2 de cada; com mais, 1 de cada. Dizes se querias que passasse. «Queria»: quem a propôs ganha 2 pontos, quem votou a favor ganha 1, quem votou contra perde 1. «Não queria»: ao contrário (quem a propôs perde 2). Quem se absteve fica igual; «não sei» não mexe em ninguém. O Governo conta como a candidatura que o forma. Depois vês o que lhe aconteceu no Parlamento e os pontos que cada um ganhou ou perdeu. É a prova «Faz», com as propostas do dossiê.';
const RULE_POOL = `No mapa, cada candidatura (a AD, a coligação do PSD e do CDS-PP, é um só lugar) está tanto mais perto de ti quanto mais pontos tem. Cada resposta tua dá ou tira pontos a todos os que estão em jogo, e soma-se ao que já tinham. Numa lei (propostas, dossiê, cartas, final): quem a propôs ganha 3 se a querias e perde 3 se não; quem votou como tu ganha 1, quem votou ao contrário perde 1, quem se absteve fica igual, e quem não tem posição clara (faltou, ou os seus grupos votaram diferente) não conta. Nas cartas, «a favor» é querer e «contra» é não querer; «abstenção» e «não sei» não mexem em ninguém; as «importa-me muito» (no máximo 2) valem a dobrar. Nas frases dos programas: ★ +1, ✕ −1. Os pontos somam-se sem ajustes, para cada número que vês bater certo com o anterior. O silêncio paga-se: um partido que não propôs nada nem escreveu nada num dos teus temas perde ${pp.W_SILENCE_FIRST} pontos se for o teu 1.º tema e ${pp.W_SILENCE_OTHER} se for outro, e não pode ser o resultado se se calou sobre o 1.º. O mapa, o pódio e o resultado usam os mesmos pontos; em empate, ganha o medido em mais respostas. Enquanto respondes, o mapa fica parado, sem ★ e sem «quem lidera», e a linha de pontos diz quanto dá e a quantos, não a quem: mexe-se de uma vez no fim de cada ato. Cada partido tem o mesmo número, «Partido 3», do princípio ao fim do percurso, para veres se duas cartas são do mesmo partido ou de partidos diferentes; os nomes só caem no ato 5.`;
const RULE_LINES = 'Aparecem 8 leis que dividem as candidaturas, olhando para todas. Marcas exatamente 3, cada uma como «tem de passar» ou «não pode passar», às cegas: enquanto marcas, o mapa não mexe e não vês quem sairia; só depois de fechar vês quem as cruzou, sem voltar atrás. Escolhes pela lei, não pelo partido. Cruza a linha quem votou ao contrário; abstenção ou falta de posição não cruzam. ' + scoring.RULE_LINE_COST + ' É o único capítulo em que saem candidaturas: vão ao dossiê as 5 com mais pontos, linhas incluídas (uma a menos do que as que jogam, quando jogam 5 ou menos).';
const RULE_FINAL = 'Depois do dossiê, os dois primeiros do mapa entre os que ficaram enfrentam-se nas três provas, perto ou longe um do outro, e o resultado sai de um deles. Só os dois ganham ou perdem pontos aqui: os outros finalistas ficam como estavam. «Diz»: 3 vezes, uma frase do programa de cada um sobre o mesmo tema (primeiro os teus temas), sem nome; a que escolhes dá +1 a quem a escreveu e o outro fica igual: preferir uma não é dizer que nunca assinavas a outra («nenhuma» não conta). «Faz»: 2 propostas de lei de cada um que ainda não viste, sem nome; contam como no ato 2. «Vota»: 3 leis em que votaram diferente, de preferência dos teus temas; contam como as cartas. Se no fim estiverem a 3 pontos ou menos, há até 2 cartas de desempate; se continuarem assim, o resultado é um empate honesto. Tudo soma aos mesmos pontos do mapa. Falta uma prova quando não há material (um partido sem programa não tem frases).';

const RULE_FUNIL = 'Ninguém sai por uma resposta: as frases, as propostas e as cartas só dão e tiram pontos, e os pontos aproximam ou afastam os partidos no mapa, sem nomes até ao ato 6. Só as linhas vermelhas tiram partidos do jogo, e só por pontos: cada uma custa 2 pontos a quem votou ao contrário, e ficam os 5 com mais pontos (uma a menos do que as que jogam, quando jogam 5 ou menos; uma candidatura é um só lugar: o PSD e o CDS-PP contam como AD). O dossiê não tira ninguém; a final decide.';
const RULE_CARDS = 'As 6 cartas dividem-se pelos teus temas pela ordem que escolheste: o primeiro tema tem mais; com 1, todas. As 3 primeiras ficam logo repartidas; a partir daí a lei seguinte é, no tema a que faltam cartas, a que mais divide os 8 partidos que mais votaram como tu nesse momento, alternando aprovada e rejeitada e com um autor diferente sempre que possível.';
const RULE_TEMAS = 'Cada tema que escolheste é pontuado só pelas cartas desse tema (e pelas da final), com os mesmos pontos do mapa: quem propôs a lei ±2, quem votou ±1. As frases e as propostas não entram aqui: só as cartas. Só se diz quem foi o primeiro num tema com pelo menos 3 respostas tuas; com menos, diz-se que são poucas.';
const RULE_CERTEZA = 'A certeza não é uma nota ao partido: diz se os teus instrumentos apontam para o mesmo resultado. São quatro: as Cartas (o resultado está a 3 pontos ou menos do primeiro, contando só os pontos das cartas), as Propostas (o mesmo, contando só os pontos das propostas), as Linhas vermelhas (o resultado não cruzou nenhuma) e a Final (houve um vencedor). Firme: todos os que mediram concordam. Boa: só um não concorda. Dividida: dois ou mais não concordam, ou a final ficou empatada. Pouca: menos de três instrumentos mediram (menos de 4 cartas respondidas ou menos de 3 respostas sobre propostas).';
const RULE_DOSSIE = 'Para cada finalista, só dos teus temas: quantas propostas de lei apresentou e o que lhes aconteceu («virou lei» = publicada no Diário da República; «chumbada» = rejeitada na primeira votação ou na votação final; «em curso» = ainda a caminho), com quem vota mais e menos vezes (só com 5 leis em comum ou mais), a quantas propostas do Governo deu o voto a favor, e as tuas linhas vermelhas que cruzou. Depois, até 5 propostas que escreveu nos teus temas e que ainda não viste, uma de cada vez, e o mesmo número para cada finalista (o de quem tem menos, pelo menos 2), para nenhum ganhar só por ter escrito mais: dizes se as querias (ou «não sei») e cada resposta dá e tira pontos como no ato 3: 2 a quem a propôs, 1 a quem votou. Uma proposta escrita por dois finalistas aparece só uma vez, e nenhuma lei volta a aparecer no percurso. O dossiê não tira ninguém do jogo. As explicações das leis são feitas por IA a partir do texto oficial e podem ter erros.';
const RULE_EXTRA = 'No resultado, para o partido que escolheste: quantos pedidos fez ao Orçamento do Estado, sozinho e com outros, e quantos foram aprovados (também em parte); os partidos que governam costumam ter mais aprovados. E os deputados que tem no teu círculo, os 3 que mais iniciativas assinaram (primeiro os que mais escrevem nos teus temas), com quantas intervenções fizeram e quantas vezes votaram diferente do seu grupo; o círculo fica só neste aparelho.';
const STAGE: Record<string, string> = { prometem: 'O que prometem', queres: 'O que queres', cartas: 'Como votaram', linhas: 'Linhas vermelhas', dossie: 'Dossiê', final: 'Final' };

export function createPercurso(S: Shared): Game & { enter(): void; inProgress(): boolean; progress(): { ch: number; started: boolean }; timeline(ch: number, done: boolean): string } {
  const { PARTIES: GROUPS, nameOf, colorOf, PICKS, THEMES, inPicks, inPick, pickLabel, ALL, byDate, TODAY, neutralMap, shuffled, balanced, dealCards, nextCard, LIFE, esc, chip, chips, list, themeLabel, posLine, srcOf, ANS_LABEL, POS_SHORT, posKey, record, saveDistrict, swipeCard, cardFoot, bindSwipe, flipIn, backFace, secretLine, whatIsIt, lawNotes, splits, ruleBox, anim, later, toast, bar, render, TITLE_CLAMP, POOL_RULE, lawHead, loadPlain, animState } = S;

  /**
   * The places on the map: the candidacies the reader plays with (act 1: 3 to 5 they are weighing, or all of them; AD once). The journey's
   * own field, not the hub's «Quem queres comparar?», so a journey never changes under the reader. Changed in place, so every helper sees it.
   * Evidence (votes, bills, deputies) stays by group: `GROUPS`.
   */
  const PARTIES: string[] = [...S.UNITS_ALL];
  const setPlayers = (codes: readonly string[]): void => { const ok = S.UNITS_ALL.filter(u => codes.includes(u)); PARTIES.length = 0; PARTIES.push(...(ok.length >= rules.MIN_FIELD ? ok : S.UNITS_ALL)); spMemo = null; };
  /** How many go to the dossier after the red lines (3, or 2 when only 3 play). */
  const nFin = (): number => rules.finalistsFor(PARTIES.length);
  /** Where each candidacy sits round the map, drawn once per journey (and again when the field is set). */
  const placesOf = (codes: readonly string[]): Record<string, number> => { const order = shuffled([...codes]); return Object.fromEntries(order.map((p, k) => [p, (360 * k / order.length) - 90 + (k % 2 ? 9 : -9)])); };
  dos.setUnits(Object.fromEntries(S.UNITS_ALL.map(u => [u, S.GROUPS_OF(u)])));
  interface PState {
    ch: number; cover: boolean; started: boolean; finished: boolean; t0: number;
    /** `life`: the reader's life cards (vida.ts ids, in tap order), on this device only; `byTheme`: act 1 opened «Escolher por tema» instead. */
    themes: string[]; life: string[]; byTheme: boolean;
    /** Cards (chapter 2) and the final (chapter 6) share the card cursor: `i`, `rev`, `justRev`. */
    q: Law[]; ans: Answered[]; i: number; rev: boolean; justRev: boolean;
    top: string[]; lines: Law[]; marks: Record<string, Mark>; mo: string[];
    revealed: boolean;
    /** The two Frente a frente is about, fixed when it starts. */
    duo: string[];
    /** How many masks are off (furthest candidacy first), one tap each; `revealed` = all of them. */
    rv: number;
    fin: string[]; fq: Law[]; fans: FinalAns[]; sudden: { at: number; among: string[] } | null; ranOut: boolean;
    /** Act 4 closed: its last screen (who crossed which line, who leaves and why) is on, before act 5 (percurso 10). */
    lx?: boolean;
    x: string | null;
    /** The practice ballot: 0 = open, 1 = the paper is folding into the box, 2 = it is in. `noCab`: the margin cheat-sheet is hidden. */
    cast: 0 | 1 | 2; noCab: boolean;
    /** Neutral colour and fixed place on the map for each party, drawn once per journey (no party is shown as closer by its colour or spot). */
    nc: Record<string, string>; ang: Record<string, number>;
    /** How each party reacts to the reader's last answer (claps if it voted the same, sad if the opposite); `rxNew`: it has just happened (they hop once). */
    rx: Record<string, Mood>; rxNew: boolean;
    /** The funnel: who is still in the game, and who left at which chapter and why (the names stay hidden until chapter 5). */
    alive: string[]; cut: Cut[];
    /** The reader's verdict on the parties' proposals ('y' = queria, 'n' = não queria) by law id, from «O que queres» and the dossier; and the finalist that is open in the dossier. */
    dos: Record<string, 'y' | 'n'>; dtab: number;
    /** The dossier opens with the masks coming off: `dosIn` = the reader has moved on from that screen to the dossier itself. */
    dosIn: boolean;
    /** Inside the dossier: `dj` = the card on screen for the finalist at `dtab` (-1 = its fact card, then 0.. its proposals); `dsum` = the summary of who stays. */
    dj: number; dsum: boolean;
    /** «Importa-me muito»: `dbl` = armed for the card on screen, `imp` = how many of the 3 are spent. */
    dbl: boolean; imp: number;
    /** «O que queres»: the proposals dealt and the reader's answer to each (the verdicts also go into `dos`, by law id). */
    pq: Law[];
    /** Act 3: the bills dealt (percurso-rules.ts `billsFor`), the one on screen, whether its stamp is showing, and the reader's answer to each (by law id; y/n also go into `dos`). */
    bills: rules.Bill[]; bi: number; brev: boolean; bv: Record<string, 'y' | 'n' | 's'>;
    /** Act 2 «O que prometem»: per topic id, the quote starred (★) and the one crossed (✕); the topic on screen. */
    pk: Record<string, pm.Pick2>; pmi: number;
    /** Act 1: the candidacies the reader chose to play with ([] = all of them). Act 6: the reader's bet on the closest (null = not made). */
    field: string[]; bet: string | null;
    /** The ★ dot (the closest still in the game) when the first mask came off: what the bet is judged against, once, never moved by the dossier. */
    betTop: string | null;
    /** Act 1: the topics the reader picked, in order (programme topic ids, `saude.sns`); `themes` is derived from them and is what the rest of the game reads. */
    topics: string[];
    /**
     * Frente a frente in three proofs: `ff` = the step on screen (0 Diz, 1 Faz, 2 Vota); `fd` = the quote duel (its topic id prefixed
     * `ff:`), `fdp` = the reader's pick on it; `fbs` = one bill of each, `fbi` = the one on screen; `frev` = the answer's stamp is showing.
     */
    /** Frente a frente: `fds` its Diz rounds (one quote of each finalist per round), `fdps` the pick per round, `fdi` the round on screen. */
    ff: 0 | 1 | 2; fds: pm.Round[]; fdps: pm.Pick2[]; fdi: number; fbs: rules.Bill[]; fbi: number; frev: boolean;
    /**
     * The map as it stood when the act began: while answering, the map stays still (no dot slides away as you click, so a favourite
     * cannot steer an answer); it moves once, on the next cover. Null outside the answering acts.
     */
    mapSnap: Record<string, pp.Pts> | null;
    /** Counts the reshuffles of the places: the dots glide only between screens of one layout, never from an old place to a new one (that would give the shuffle away). */
    angN: number;
    /**
     * The journey's pool (the owner, 2026-11-23: «a question is never repeated, not in the Percurso nor in the games»): the laws already
     * answered in the other games of this tab when act 3 began. Every act deals them last, and a law whose near-twin (familias.ts) was
     * already shown comes after the fresh ones too; inside the journey no law is ever dealt twice (`used`).
     */
    elsewhere: string[];
    /** The dossier, one proposal at a time: the ones the reader passed («não sei»), and whether the stamp of the one on screen is showing. */
    dskip: string[]; drev: boolean;
  }
  type Mood = '' | 'clap' | 'sad';
  interface Cut { p: string; at: Ch; why: string }
  const fresh = (): PState => {
    setPlayers(S.UNITS_ALL);
    return {
      ch: 0, cover: true, started: false, finished: false, t0: Date.now(), themes: [], life: [], byTheme: false, q: [], ans: [], i: 0, rev: false, justRev: false,
      top: [], lines: [], marks: {}, mo: [], revealed: false, duo: [], rv: 0, fin: [], fq: [], fans: [], sudden: null, ranOut: false, x: null, cast: 0, noCab: true,
      nc: neutralMap(), ang: placesOf(PARTIES), rx: {}, rxNew: false, alive: [...PARTIES], cut: [], dos: {}, dtab: 0, dosIn: false, dj: -1, dsum: false, dbl: false, imp: 0, pq: [], bills: [], bi: 0, brev: false, bv: {}, pk: {}, pmi: 0, topics: [], field: [], bet: null, betTop: null,
      ff: 0, fds: [], fdps: [], fdi: 0, fbs: [], fbi: 0, frev: false, mapSnap: null, angN: 0, elsewhere: [], dskip: [], drev: false
    };
  };
  let spMemo: Record<string, number> | null = null;
  let P = fresh();
  const lawById = new Map(ALL.map(l => [l.id, l]));
  /** The state with every law as its id (what is saved in this browser: key `relator.votaTu.percurso`). */
  type Packed = Omit<PState, 'q' | 'ans' | 'pq' | 'bills' | 'lines' | 'fq' | 'fbs'> & { q: string[]; ans: { id: string; a: Ans; double?: boolean }[]; pq: string[]; bills: { id: string; c: string }[]; lines: string[]; fq: string[]; fbs: { id: string; c: string }[] };
  const pack = (p: PState): Packed => ({ ...p, q: p.q.map(l => l.id), ans: p.ans.filter(Boolean).map(x => ({ id: x.law.id, a: x.a, double: x.double })), pq: p.pq.map(l => l.id), bills: p.bills.map(b => ({ id: b.law.id, c: b.c })), lines: p.lines.map(l => l.id), fq: p.fq.map(l => l.id), fbs: p.fbs.map(b => ({ id: b.law.id, c: b.c })) });
  const packedIds = (k: Packed): string[] => [...k.q, ...k.ans.map(x => x.id), ...k.pq, ...k.bills.map(b => b.id), ...k.lines, ...k.fq, ...k.fbs.map(b => b.id)];
  const unpack = (k: Packed): PState => { const L = (id: string): Law => lawById.get(id)!; return { ...k, q: k.q.map(L), ans: k.ans.map(x => ({ law: L(x.id), a: x.a, double: x.double })), pq: k.pq.map(L), bills: k.bills.map(b => ({ law: L(b.id), c: b.c })), lines: k.lines.map(L), fq: k.fq.map(L), fbs: k.fbs.map(b => ({ law: L(b.id), c: b.c })) }; };
  /** A saved journey, or null (other version, over 30 days, a law gone from the pool, or a field of candidacies that no longer exists). */
  function restore(): PState | null {
    try {
      const k = rules.readSave<Packed>(localStorage.getItem(rules.SAVE_KEY), Date.now(), packedIds, id => lawById.has(id));
      if (!k || !Array.isArray(k.alive) || !Array.isArray(k.field)) return null;
      setPlayers(k.field.length ? k.field : S.UNITS_ALL);
      if (k.alive.every(p => PARTIES.includes(p))) return unpack(k);
      setPlayers(S.UNITS_ALL); return null;
    } catch { setPlayers(S.UNITS_ALL); return null; }
  }
  function persist(): void { try { if (P.started) localStorage.setItem(rules.SAVE_KEY, rules.makeSave(pack(P), Date.now())); } catch { /* blocked: the journey lives only in this tab */ } }
  { const saved = restore(); if (saved) P = saved; }
  const CH = () => CHAPTERS[P.ch].id;
  /**
   * The reader came in by life cards (act 1 «O que queres mudar?»): then a law is «theirs» only if its title is about one of those cards
   * (vida.ts `match`), never by committee. A committee is too wide: «Imigração»'s holds animals and elections too. By theme, the committee.
   */
  const byLife = (): boolean => !P.byTheme && P.life.some(id => !!vida.lifeCard(id));
  const lifeTest = (id: string) => (l: Law): boolean => { const v = vida.lifeCard(id); return !!v && vida.isAbout(v, l.title); };
  const mine = (l: Law) => byLife() ? vida.cardsOfTitle(P.life, l.title).length > 0 : !P.themes.length || inPicks(P.themes, l);
  const themeOfPick = (pick: string) => pick.split(':')[0];
  const used = () => new Set([...P.pq, ...P.q, ...P.lines, ...P.fq].map(l => l.id));
  /**
   * The pool's order of preference (the owner, 2026-11-23): first a law the reader has met nowhere, neither in another game of this tab
   * (`elsewhere`) nor as a near-twin of one already shown here (familias.ts: seven bills on the hospital boards are one question); then a
   * law met only as a twin; then anything. A preference, never a filter: a small life card still fills its acts.
   */
  const FAM = fam.familiesOf(ALL.map(l => ({ id: l.id, title: l.title, theme: l.theme, date: l.date })));
  const famOf = (l: Law): string => FAM.get(l.id) ?? l.id;
  const shownLaws = (): Law[] => [...P.pq, ...P.q, ...P.lines, ...P.fq, ...P.fbs.map(b => b.law), ...Object.keys(P.dos).flatMap(id => lawById.get(id) ?? [])];
  const prefs = (): ((l: Law) => boolean)[] => {
    const away = new Set(P.elsewhere), twins = new Set(shownLaws().map(famOf));
    return [l => !away.has(l.id) && !twins.has(famOf(l)), l => !away.has(l.id), () => true];
  };
  /** The laws answered in the other games of this tab (scoring.ts `unseenFirst` reads the same list): read once, when act 3 begins. */
  const seenElsewhere = (): string[] => { try { const v = JSON.parse((localStorage.getItem('relator.votaTu.seen') ?? sessionStorage.getItem('relator.votaTu.seen')) ?? '[]') as unknown; return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []; } catch { return []; } };
  const ownerOf = (l: Law): string | null => candOfAuthors(S.CANDS, dos.authorsOf(l));
  /**
   * A bill pool with the pool's preference, per author: a candidacy that has at least `per` fresh bills (prefs()[0]) keeps only those;
   * one with fewer keeps all its bills, so nobody loses its turn in act 3 or in Frente a frente.
   */
  function freshFirst(laws: Law[], per: number): Law[] {
    const ok = prefs()[0], n = new Map<string, number>();
    for (const l of laws) { const o = ownerOf(l); if (o && ok(l)) n.set(o, (n.get(o) ?? 0) + 1); }
    return laws.filter(l => ok(l) || (n.get(ownerOf(l) ?? '') ?? 0) < per);
  }
  /** Marks laws the journey showed as seen, so the other games deal them last (no answer goes to the register: `skip`). */
  const markShown = (laws: readonly Law[]): void => { if (laws.length) record(laws.map(law => ({ law, a: 'skip' as const })), 'percurso'); };
  /** The biggest theme (the first pick, or the first life card) and what a party wrote in it: the proposals dealt first and the result read these. */
  const inBig = (l: Law) => byLife() ? lifeTest(P.life[0])(l) : P.themes.length > 0 && inPick(P.themes[0], l);
  const theme1 = () => byLife() ? vida.lifeCard(P.life[0])?.label ?? '' : (P.themes.length ? pickLabel(P.themes[0]) : '');
  /** The reader's groups in order (life cards, or theme picks): what the card quotas and «Tema a tema» count by. */
  const groups = (): ((l: Law) => boolean)[] => byLife() ? P.life.filter(id => vida.lifeCard(id)).map(lifeTest) : P.themes.map(t => (l: Law) => inPick(t, l));
  const ini = (p: string) => dos.activityOf(ALL, p, inBig);
  const idxDos = CHAPTERS.findIndex(c => c.id === 'dossie');
  /** The finalists are marked on the map only once the masks are off and the reader is in the dossier. */
  const finShown = () => P.ch > idxDos || (P.ch === idxDos && P.dosIn);
  /** Cards dealt so far in each picked theme (a law counts for the first theme that holds it) and the quota of each. */
  const themeCounts = (): number[] => { const g = groups(), c = g.map(() => 0); P.q.forEach(l => { const i = g.findIndex(f => f(l)); if (i >= 0) c[i]++; }); return c; };
  const quotas = () => scoring.cardQuotas(groups().length, N_CARDS);
  /** A card needs someone in play with a position on it. */
  const dealable = (l: Law): boolean => PARTIES.some(p => !!dos.one(l.pos[p]));
  /** By life cards, how many cards the act can deal: the cards' laws not seen yet, at most N_CARDS. Strict: never a law from elsewhere. */
  const cardsMax = (): number => byLife() ? Math.min(N_CARDS, P.q.length + ALL.filter(l => mine(l) && dealable(l) && !used().has(l.id)).length) : N_CARDS;
  /**
   * The next card: by author's turn first (rules.authorTurn: the party with the fewest of its own bills shown so far, so the government
   * gets its own proposals too), then in the theme furthest below its quota, the law that most divides the 8 parties closest to the reader
   * now (all of them until 2 answers). A party with no bill left in the reader's themes passes its turn.
   */
  function dealNext(): Law | null {
    const t = scoring.themeBehind(quotas(), themeCounts()), said = P.ans.filter(x => x && x.a !== 'skip').length;
    const close = said < 2 ? PARTIES : scoring.keepTop(PARTIES, scoring.scoreOf(PARTIES, P.ans.filter(Boolean)), 8);
    const want = P.q.length % 2 === 0 ? 'Rejeitado' : 'Aprovado';
    // Every law the filter `f` refuses counts as already used, so the deal never reaches past it (strict life cards, one author's turn).
    const only = (f: (l: Law) => boolean, themes: string[] = P.themes): Law | null => nextCard({ themes, used: new Set([...used(), ...ALL.filter(l => !f(l) || !dealable(l)).map(l => l.id)]), played: P.q, close, want, life: P.life });
    const g = groups(), inT = (l: Law): boolean => byLife() ? (t >= 0 && !!g[t] && g[t](l)) : true;
    const tThemes = !byLife() && t >= 0 ? [P.themes[t]] : P.themes;
    const turn = rules.authorTurn(PARTIES, [...P.pq, ...P.q].map(authorsOf), P.q.length);
    // The pool's preference first (fresh, then twins, then anything), and inside each the author's turn.
    for (const ok of prefs()) {
      for (const u of turn) {
        const by = (l: Law): boolean => ok(l) && authorsOf(l).includes(u) && (!byLife() || mine(l));
        const c = only(l => by(l) && inT(l), tThemes) ?? only(by);
        if (c) return c;
      }
      const c = byLife() ? (t >= 0 && g[t] ? only(l => ok(l) && g[t](l)) : null) ?? only(l => ok(l) && mine(l)) : only(ok, tThemes);
      if (c) return c;
    }
    return null;
  }
  const marked = () => P.lines.filter(l => P.marks[l.id]);
  const markedLines = (): Line[] => marked().map(l => ({ law: l, mark: P.marks[l.id] }));
  const crosses = (p: string) => scoring.crosses(markedLines(), p);
  /** The marked laws a party voted against (the red lines it crossed), as a list the reader can read. */
  const crossedList = (p: string): string => { const c = marked().filter(l => scoring.crossedOn(P.marks[l.id], l, p)); return c.length ? `<ul class="bw-cross">${c.map(l => `<li>${P.marks[l.id] === 'F' ? 'Tinhas dito «tem de passar»' : 'Tinhas dito «não pode passar»'}: «${esc(l.title.trim())}» — ${esc(p)} votou ${P.marks[l.id] === 'F' ? 'contra' : 'a favor'}.</li>`).join('')}</ul>` : ''; };
  const maxLines = () => 3;
  /** The red lines' cut (percurso-rules.ts `finalistsByPoints`): the most points, the lines already in them at −3 each. One place per candidacy: PARTIES are candidacies already. */
  const finalistsNow = (alive: readonly string[], lines: Line[]): string[] => { const sc = totalWith(lines), able = alive.filter(p => !silentFirst(p)), pool = able.length >= nFin() ? able : alive; return rules.finalistsByPoints(pool, p => rules.scoreKey(sc[p]), nFin()); };
  const pooled = () => scoring.pooledOf(PARTIES, [...P.ans, ...finalAnswered().filter(x => x.a !== 'skip')], []);
  /** «Quer o que tu queres» (the parties' own proposals the reader wanted) and the whole score the map and the red lines' tie use (RULE_POOL). */
  const want = () => pooledByCand(S.CANDS, dos.wantOf(ALL, P.dos, GROUPS, groupsOf(S.CANDS, governmentOf(S.CANDS) ?? '')));
  /* ---------- «O que prometem»: the programme quotes (fetched once, when the act opens) ---------- */
  let defFile: pm.DefFile | null = null, defState: 'idle' | 'loading' | 'done' = 'idle';
  function loadDefendem(): void {
    if (defState !== 'idle') return;
    defState = 'loading';
    fetch('programas/defendem.json').then(r => (r.ok ? r.json() : null), () => null).then(j => { defFile = j; defState = 'done'; render(false); });
  }
  /** The programme themes of the reader's picks, in order: a pick of a whole theme holds all its sub-themes. */
  const subsOfPicks = (): string[] => P.themes.flatMap(k => { const [t, sub] = k.split(':'); return sub ? [sub] : THEME_SUBS.filter(x => x.theme === t).map(x => x.key); });
  const programmeOf = (u: string): string | null => S.CANDS.find(c => c.code === u)?.programme ?? null;
  /** A topic's theme as the game's pick key (`social:saude`, or just `social` where the theme has one sub-theme): what `inPick` reads. */
  const themeOfTopic = (topic: string): string | null => {
    const s = THEME_SUBS.find(x => x.key === topic.split('.')[0]);
    return s ? (subsOf(s.theme).length > 1 ? `${s.theme}:${s.key}` : s.theme) : null;
  };
  /** Act 1 by life cards: their topics, round-robin in tap order, within the act's limits (4 topics, 3 themes, enough speakers). */
  const lifeTopics = (): void => {
    if (P.byTheme || !defFile) return;
    const sp = speakers();
    P.topics = vida.topicsOfLife(P.life, (taken, t) => pm.canPick(taken, t, themeOfTopic) && (sp[t] ?? 0) >= minSp());
    P.themes = pm.themePicksOf(P.topics, themeOfTopic);
  };
  const speakers = (): Record<string, number> => spMemo ??= defFile ? pm.topicSpeakers(defFile, PARTIES, programmeOf) : {};
  let roundsKey = '', roundsMemo: pm.Round[] = [];
  const rounds = (): pm.Round[] => {
    if (!defFile) return [];
    const key = P.t0 + '|' + P.topics.join(',') + '|' + P.themes.join(',') + '|' + PARTIES.join(',');
    if (key !== roundsKey) {
      roundsKey = key;
      // Fewer in play, more rounds per topic (pm.roundsPerTopic): a choice among 3 quotes once per topic is too little to go on.
      const nTopics = Math.max(1, P.topics.length || pm.N_ROUNDS), per = Math.min(4, Math.max(pm.roundsPerTopic(PARTIES.length), Math.ceil(MIN_PM_ROUNDS / nTopics)));
      const all = P.topics.length ? pm.roundsOfTopics(defFile, P.topics, PARTIES, programmeOf, P.t0 % 100000, minSp(), per) : pm.roundsOf(defFile, subsOfPicks(), PARTIES, programmeOf, P.t0 % 100000, pm.N_ROUNDS, minSp(), per);
      // Shorter act (the panel of 2026-11-23): at most MAX_QUOTES sentences a round, turning round the field so every party is read.
      roundsMemo = pm.capRounds(all, pm.MAX_QUOTES, P.t0 % 100000);
    }
    return roundsMemo;
  };
  /** How many candidacies in play must have a quote on a topic for it to be played (fewer when fewer play). */
  const minSp = (): number => pm.minSpeakersFor(PARTIES.length);
  /** «Diz»: ★ 2, ✕ 0, the rest 1 of 2, on every topic the reader has starred so far (percurso-prometem.ts `choiceOf`). */
  const said = (): ReturnType<typeof pm.choiceOf> => P.fds.length ? pm.choiceOf([...rounds(), ...P.fds], { ...P.pk, ...Object.fromEntries(P.fds.map((r, k) => [r.topic.id, P.fdps[k] ?? {}])) }, PARTIES) : pm.choiceOf(rounds(), P.pk, PARTIES);
  /** The same «Diz», for the result screen, where a local count is called `said`. */
  const dizOf = () => said();
  /* ---------- The points (percurso-pontos.ts): every answer gives or takes points from every candidacy in play ---------- */
  /** The candidacies that wrote a law (the Government's bills: the candidacy that forms it), and a candidacy's one position on it. */
  const authorsOf = (l: Law): string[] => pp.authorUnits(l, S.unitOf, S.GOV_UNIT);
  const posU = (l: Law, u: string): 'F' | 'A' | 'C' | null => dos.one(l.pos[u]);
  /** What one answered law does to everyone in play: «queria» (or a card «a favor») = `want`. `w` = 2 on an «importa-me muito» card. */
  const movesOfLaw = (l: Law, want: boolean, w = 1, units: readonly string[] = PARTIES): pp.Moves => { const au = authorsOf(l); return pp.lawMoves(want, units, u => au.includes(u), u => posU(l, u), w); };
  /** A card answer as «queria»: a favor = yes, contra = no; abstenção and não sei move nobody. */
  const cardWant = (a: Ans | FinalAns | undefined): boolean | null => a === 'F' ? true : a === 'C' ? false : null;
  type Entry = { proof: pp.Proof; moves: pp.Moves };
  /**
   * Frente a frente moves only its two (percurso 10, the panel of 02-12-2026: a duel PCP vs PAN whose cards also moved CH, and the result
   * came out CH from nowhere). Its quote, its bills and its cards score the duo; everything before it scores everyone in play.
   */
  const duoUnits = (): readonly string[] => P.duo.length ? P.duo : PARTIES;
  const dizEntries = (): Entry[] => [...rounds().map(r => ({ r, pick: P.pk[r.topic.id], us: PARTIES as readonly string[] })), ...P.fds.map((r, k) => ({ r, pick: P.fdps[k], us: duoUnits() }))]
    .map(x => ({ proof: 'diz' as const, moves: pp.quoteMoves(u => x.r.quotes[u]?.id ?? null, x.pick, x.us) }));
  const fazEntries = (): Entry[] => { const ff = new Set(P.fbs.map(b => b.law.id)); return Object.entries(P.dos).flatMap(([id, v]) => { const l = lawById.get(id); return l ? [{ proof: 'faz' as const, moves: movesOfLaw(l, v === 'y', 1, ff.has(id) ? duoUnits() : PARTIES) }] : []; }); };
  const votaEntries = (xs?: Answered[], units: readonly string[] = PARTIES): Entry[] => {
    const one = (ys: Answered[], us: readonly string[]): Entry[] => ys.flatMap(x => { const w = cardWant(x.a); return w === null ? [] : [{ proof: 'vota' as const, moves: movesOfLaw(x.law, w, x.double ? 2 : 1, us) }]; });
    return xs ? one(xs, units) : [...one(P.ans.filter(Boolean), PARTIES), ...one(finalAnswered(), duoUnits())];
  };
  /** The whole journey so far: the map, the podium, the red lines' ties, the final and the result all read this one sum. */
  /** The red lines as ledger entries: −3 to each candidacy for every line it crossed (share of its groups), nothing to the others. */
  const lineEntries = (lines: Line[]): { proof: pp.Proof; moves: pp.Moves }[] => lines.map(l => ({ proof: 'linha' as const, moves: pp.lineMoves(u => scoring.crossShare(l.mark, l.law, u), PARTIES) }));
  /**
   * Silence (owner 17-12-2026): for each of the reader's cards (life cards, or theme picks), is this party silent on it: it has written no bill
   * there and no programme sentence there. Unknown (programmes not loaded yet) counts as not silent. The 1st card is index 0.
   */
  let silKey = '', silMemo: Record<string, boolean[]> = {};
  const cardsNow = (): { test: (l: Law) => boolean; topics: string[]; label: string }[] => byLife()
    ? P.life.filter(id => vida.lifeCard(id)).map(id => ({ test: lifeTest(id), topics: [...vida.lifeCard(id)!.topics], label: vida.lifeCard(id)!.label }))
    : P.themes.map(t => ({ test: (l: Law) => inPick(t, l), topics: P.topics.filter(x => themeOfTopic(x) === t), label: pickLabel(t) }));
  const silentOn = (p: string): boolean[] => {
    if (!defFile) return [];
    const key = P.life.join(',') + '|' + P.themes.join(',') + '|' + P.topics.join(',') + '|' + P.byTheme + '|' + PARTIES.join(',');
    if (key !== silKey) {
      silKey = key; silMemo = {};
      const cards = cardsNow();
      for (const u of PARTIES) {
        const prog = programmeOf(u), spoke = (topics: string[]): boolean => !!prog && defFile!.entries.some(e => e.p === prog && e.t.some(t => topics.includes(t)));
        silMemo[u] = cards.map(c => !spoke(c.topics) && !ALL.some(l => c.test(l) && authorsOf(l).includes(u)));
      }
    }
    return silMemo[p] ?? [];
  };
  const silentFirst = (p: string): boolean => !!silentOn(p)[0];
  /** What a silent party is said to have missed, for the result and the cut: «nada sobre Imigração». */
  const silentWhy = (p: string): string => { const c = cardsNow(), xs = silentOn(p).flatMap((s, k) => s && c[k] ? [c[k].label] : []); return xs.length ? `nada sobre ${list(xs)}` : ''; };
  /** The one total: while the lines are being marked the map does not move (they are blind); after the act they are in it. */
  const totalWith = (lines: Line[]): Record<string, pp.Pts> => pp.ledgerFair([...dizEntries(), ...fazEntries(), ...votaEntries(), ...lineEntries(lines)], PARTIES, Object.fromEntries(PARTIES.map(p => [p, pp.silencePenalty(silentOn(p))])));
  const total = (): Record<string, pp.Pts> => totalWith(CH() === 'linhas' || CH() === 'temas' || CH() === 'prometem' || CH() === 'queres' || CH() === 'cartas' ? [] : markedLines());
  /** Points as printed: «+12», «−3», «0»; «—» when the candidacy was not measured. */
  const fp = (v: number | null | undefined): string => v === null || v === undefined ? '—' : pp.signed(v);
  const fpts = (v: number | null | undefined): string => v === null || v === undefined ? '—' : `${pp.signed(v)} ${Math.abs(v) === 1 ? 'ponto' : 'pontos'}`;
  /**
   * The line under an answer: what it gave and took, grouped («+3 Partido 4 propôs · +1 Partidos 1, 7 · −1 Partido 2»). Masked names until
   * the masks come off. The point of the line: the reader sees how much each answer weighs, and on whom.
   */
  function movesLine(moves: pp.Moves, l: Law | null = null, named = P.revealed): string {
    const g = pp.groupMoves(moves, [...PARTIES].sort((x, y) => P.ang[x] - P.ang[y]));
    if (!g.length) return '';
    const au = l ? authorsOf(l) : [];
    // Behind the masks the line says how much and to how many, never to whom: the weight of the answer shows, a favourite to follow does not.
    const who = (us: string[]): string => named ? us.map(p => esc(p) + (au.includes(p) ? ' <small>propôs</small>' : '')).join(', ')
      : us.every(p => au.includes(p)) ? 'a quem propôs' : `a ${us.length} ${us.length === 1 ? 'partido' : 'partidos'}${us.some(p => au.includes(p)) ? ' <small>com quem propôs</small>' : ''}`;
    return `<p class="pt-mv" aria-label="Pontos desta resposta">${g.map(x => `<span class="${x.d > 0 ? 'up' : x.d < 0 ? 'dn' : 'eq'}"><b>${pp.signed(x.d)}</b> ${who(x.us)}</span>`).join('')}</p>`;
  }
  /** The faces on the map after an answer: they clap when it gave them points, look sad when it took some. */
  const moodsOf = (m: pp.Moves): Record<string, Mood> => Object.fromEntries(Object.entries(m).flatMap(([u, d]) => d ? [[u, d > 0 ? 'clap' : 'sad'] as [string, Mood]] : []));
  /** The ranking the map, the podium and the result share: the points shown, then the one measured on more answers. */
  const ranked = (ps: readonly string[] = PARTIES, sc = total()): string[] => ps.filter(p => sc[p]?.pts !== null && sc[p]?.pts !== undefined).sort((a, b) => { const x = rules.scoreKey(sc[a]), y = rules.scoreKey(sc[b]); return (x === y ? 0 : y > x ? 1 : -1) || PARTIES.indexOf(a) - PARTIES.indexOf(b); });
  /** The ★ dot now: the closest of those still in the game. */
  const leadNow = (): string | null => ranked(CH() === 'final' && P.duo.length ? P.duo : PARTIES.filter(p => P.alive.includes(p)))[0] ?? null;
  /** The lead after the last answer (cards and Frente a frente), and who led before it: the screen only, never saved. */
  let lc: { from: string | null; to: string; pts: number } | null = null;
  /** Who led when Frente a frente started: if the result differs, the result says the final turned it. The screen only. */
  let preFin: string | null = null;
  /** Frente a frente is over: its last screen («X ganhou o debate») is on, before act 7. The screen only. */
  let ffEnd = false;
  const shiftFrom = (from: string | null): typeof lc => { const to = leadNow(); return to ? { from, to, pts: total()[to].pts ?? 0 } : null; };
  /** One line on the back of a card: «★ Partido 3 passa para a frente!» when the answer changed the lead, else who leads and with how many points. */
  function leadLine(): string {
    // Behind the masks (acts 2 to 5) no «who leads» while answering: a leader slipping back must not steer the next answer.
    if (!lc || !P.revealed) return '';
    const nm = (p: string) => P.revealed ? esc(p) : esc(anonName(p));
    return lc.from && lc.from !== lc.to ? `<p class="pt-lc up" aria-live="polite">★ <b>${nm(lc.to)}</b> passa para a frente! <small>Era ${nm(lc.from)}.</small></p>`
      : `<p class="pt-lc">★ Na frente: <b>${nm(lc.to)}</b> · ${fpts(lc.pts)}</p>`;
  }
  /**
   * The owner, 2026-11-23: an abstention stays worth 0 points (not half), and the result says so with the count: how often each party
   * abstained on the laws the reader answered (proposals, dossier, cards, final). A party that abstains a lot is neither rewarded nor punished.
   */
  /** Near the top of the result: who abstained a lot on the laws the reader answered (a third or more), among the first five, so a left reader sees why a party she expected is lower. */
  function absTop(): string {
    const laws = [...Object.keys(P.dos).flatMap(id => lawById.get(id) ?? []), ...[...P.ans.filter(Boolean), ...finalAnswered()].filter(x => cardWant(x.a) !== null).map(x => x.law)];
    if (laws.length < 4) return '';
    const rows = ranked().slice(0, 5).map(p => ({ p, n: laws.filter(l => posU(l, p) === 'A').length })).filter(x => x.n * 3 >= laws.length);
    return rows.length ? `<p class="pt-abs"><b>Abstenções contam 0.</b> ${rows.map(x => `${esc(x.p)} absteve-se em ${x.n} das ${laws.length} leis a que respondeste`).join('; ')}. Quem se abstém não ganha nem perde: fica atrás de quem votou como tu.</p>` : '';
  }
  function absNote(): string {
    const laws = [...Object.keys(P.dos).flatMap(id => lawById.get(id) ?? []), ...[...P.ans.filter(Boolean), ...finalAnswered()].filter(x => cardWant(x.a) !== null).map(x => x.law)];
    const n: Record<string, number> = Object.fromEntries(PARTIES.map(p => [p, laws.filter(l => posU(l, p) === 'A').length]));
    const rows = ranked().filter(p => n[p] > 0).map(p => `${esc(p)} ${n[p]}`);
    return rows.length ? `<p class="nm-note"><b>Abstenções</b> nas ${pl(laws.length, 'lei', 'leis')} a que respondeste (cada uma vale 0 pontos): ${rows.join(' · ')}.</p>` : '';
  }
  /**
   * The note under «Os números» when the governing candidacy lost points for voting against opposition bills the reader wanted (at least 3
   * of them, and it is not on the podium): a fact of how Parliament works, said once, so a low score is not read as a hidden rule.
   */
  function govNote(): string {
    const g = S.GOV_UNIT;
    if (!g || !PARTIES.includes(g) || ranked().slice(0, 2).includes(g)) return '';
    const xs = [
      ...Object.entries(P.dos).flatMap(([id, v]) => { const l = lawById.get(id); return l ? [{ l, want: v === 'y', w: 1 }] : []; }),
      ...[...P.ans.filter(Boolean), ...finalAnswered()].flatMap(x => { const want = cardWant(x.a); return want === null ? [] : [{ l: x.law, want, w: x.double ? 2 : 1 }]; })
    ].map(x => ({ want: x.want, w: x.w, author: authorsOf(x.l).includes(g), pos: posU(x.l, g) }));
    const c = pp.govAgainst(xs);
    if (c.n < 3) return '';
    return `<p class="nm-note"><b>${esc(g)} governa.</b> Votou contra ${c.n} propostas da oposição que querias, e cada uma tirou-lhe pontos (${fp(-c.pts)} no total). Quem governa chumba muitas propostas da oposição, por isso costuma perder pontos aqui.</p>`;
  }
  const finalAnswered = (): Answered[] => P.fq.flatMap((l, k) => { const a = P.fans[k]; return a === 'F' || a === 'A' || a === 'C' || a === 'skip' ? [{ law: l, a }] : []; });
  const finalState = () => scoring.finalState(P.fin, P.fq, P.fans);
  const realFinal = () => P.fans.filter(a => a !== 'skip' && a !== 'none').length;
  /**
   * The result (plan §9.4), among those who stayed: always one of them. Frente a frente counts as ordinary vote cards in `total()`
   * (it cannot decide by itself), and two within 5 points are a tie. Never a name the page ranks lower without saying so.
   */
  const verdict = (): rules.Verdict => rules.verdictOf(P.duo.length ? P.duo : P.fin, total(), PARTIES);
  /** The sentence(s) at the top of the result: both truths when the map's closest is out because of the reader's own lines. */
  /**
   * «Estás dividido» (panel 17-12, Pedro: +17 against +13 headlined one party and nothing said the answers pointed two ways): when each of the two
   * wins a proof by more than CLOSE_POINTS, one plain mechanical line says which proof points where. Nothing when one wins them all.
   */
  function splitSay(a: string, b: string): string {
    const sc = total(), dz = said(), measured = (k: pp.Proof, p: string): boolean => k === 'diz' ? dz[p].m > 0 : (k === 'faz' ? fazEntries() : votaEntries()).some(e => e.moves[p] !== null && e.moves[p] !== undefined);
    const label: Record<string, string> = { diz: 'no que dizem', faz: 'no que propõem', vota: 'no que votam' }, wins: Record<string, string[]> = { [a]: [], [b]: [] };
    for (const k of ['diz', 'faz', 'vota'] as const) {
      if (!measured(k, a) || !measured(k, b)) continue;
      const d = sc[a][k] - sc[b][k];
      if (d > rules.CLOSE_POINTS) wins[a].push(label[k]); else if (-d > rules.CLOSE_POINTS) wins[b].push(label[k]);
    }
    return wins[a].length && wins[b].length ? `<p class="bv-line bv-split"><b>Estás dividido:</b> ${esc(a)} ${list(wins[a])}; ${esc(b)} ${list(wins[b])}.</p>` : '';
  }
  function verdictHtml(v: rules.Verdict): string {
    const sc = total(), n = marked().length, nm = (p: string) => `<b>${esc(p)}</b>`;
    if (v.kind === 'none') return `<p class="bv-line">Ainda não há respostas para medir quem está mais perto de ti. Responde a mais cartas da próxima vez.</p>`;
    if (v.kind === 'tie') {
      const [t1, t2] = [v.code, v.other];
      return `<p class="bv-line">Estás entre ${nm(t1)} e ${nm(t2)}.</p>${splitSay(t1, t2)}<p class="bv-line small">Pontos: ${esc(t1)} ${fp(sc[t1].pts)} · ${esc(t2)} ${fp(sc[t2].pts)}. A diferença é pequena de mais (até ${rules.CLOSE_POINTS} pontos, ou menos de ${Math.round(rules.CLOSE_SHARE * 100)} % dos pontos do primeiro) para dizer que um está mais perto do que o outro: o jogo não força um vencedor que os números não dão.</p>`;
    }
    const x = crosses(v.code), lineTxt = n ? (x === 0 ? `Não cruzou nenhuma das tuas ${n} linhas.` : `Cruzou ${x} das tuas ${n} linhas.`) : '';
    const runner = ranked(P.fin, sc).find(p => p !== v.code), split = runner ? splitSay(v.code, runner) : '';
    if (v.kind === 'agree') return `<p class="bv-line">${nm(v.code)} é o mais perto de ti: ${fpts(sc[v.code].pts)}.${lineTxt ? ' ' + lineTxt : ''}</p>${split}`;
    const o = v.overall, ox = crosses(o);
    return `<p class="bv-line"><b>Com as tuas linhas vermelhas: ${esc(v.code)}</b>, ${fpts(sc[v.code].pts)}. ${lineTxt}</p>
      <p class="bv-line"><b>Sem elas, o mais perto era ${esc(o)}</b>, ${fpts(sc[o].pts)}${ox ? `, mas votou contra ${pl(ox, 'linha tua', 'linhas tuas')}:` : '.'}</p>${ox ? crossedList(o) : ''}${split}`;
  }
  const resultWho = (): { who: string[]; tie: boolean } => {
    const v = verdict();
    return v.kind === 'tie' ? { who: [v.code, v.other], tie: true } : v.kind === 'none' ? { who: P.fin.slice(0, 1), tie: false } : { who: [v.code], tie: false };
  };
  const pl = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  const bucket = (): string => { const m = Math.ceil((Date.now() - P.t0) / 60000); return '-' + (m <= 5 ? '5' : m <= 10 ? '10' : m <= 15 ? '15' : m <= 20 ? '20' : 'mais'); };

  /* ---------- The timeline (A) and the map ---------- */
  function timeline(ch: number, done: boolean): string {
    // Seven acts (owner 17-12-2026): the set-up and the epilogue «O teu dia» are not numbered. One thread, a knot per act.
    const acts = CHAPTERS.filter(c => c.id !== 'temas' && c.id !== 'dia'), at = CHAPTERS[ch]?.id === 'dia' ? acts.length + 1 : actOf(ch);
    return knots(Math.min(at, acts.length), acts.map(c => c.t), done || at > acts.length);
  }
  /**
   * The map: you in the middle, one dot per party, closer the more it voted like you (RULE_POOL). Anonymous neutral dots until
   * the masks come off; ✕ on the dots that crossed your red lines. Dots slide between screens (anim), and flip one by one at the reveal.
   */
  /**
   * Each dot is a party as a flat disc, never a face (owner 10-12-2026: no smiles). After an answer it hops if it voted like you
   * or sinks if it voted against (`moods`, as the classes m-clap / m-sad on the dot, moving once while `hop`). `mini` is the small map on the back of a card.
   */
  const DISC = pontos({ cx: 32, cy: 32, r: 22, fill: 'currentColor', icon: false });
  /** The mood and index stay in the calls (the classes around the dot carry the mood); the dot itself is always the same flat disc. */
  const face = (_m: Mood, _i: number): string => DISC;
  function radar(o: { named: boolean; flip?: boolean; big?: boolean; mini?: boolean; pin?: boolean; unmasked?: string[]; newest?: string; moods?: Record<string, Mood>; hop?: boolean; quiet?: boolean } = { named: false }): string {
    // While an act is being answered (the map pinned over the cards) it shows the act's opening snapshot and no ★: nothing slides as you click.
    const still = !!o.pin && !!P.mapSnap, sc = still ? P.mapSnap! : total(), any = PARTIES.some(p => sc[p].pts !== null);
    const rk = ranked(PARTIES, sc), order = [...PARTIES.filter(p => !rk.includes(p)), ...[...rk].reverse()], lead = still ? null : ranked(PARTIES.filter(p => P.alive.includes(p)), sc)[0];
    // Distance from «Tu»: the leader of those in the game on the inner ring, the others further by how many points behind it, on a scale
    // of at least 12 points across (so a 1-point gap early on looks small, not like the whole map).
    const vals = PARTIES.filter(p => P.alive.includes(p)).map(p => sc[p].pts).filter((v): v is number => v !== null);
    const hi = vals.length ? Math.max(...vals) : 0, span = Math.max(12, hi - (vals.length ? Math.min(...vals) : 0));
    // Act 5 is marked blind: no dot fades or steps back while the lines are being chosen; who crossed them shows once the act is closed.
    const blind = CH() === 'linhas' && !P.cover;
    const threads: string[] = [];
    const dots = PARTIES.map((p, i) => {
      // 19..46 % from the centre: the closest never sits on top of «Tu».
      const nm = o.named || !!o.unmasked?.includes(p), fl = o.flip || o.newest === p, gone = !P.alive.includes(p), v = sc[p].pts, r = gone ? 48 : Math.min(47, v === null ? 46 : 19 + Math.min(1, (hi - v) / span) * 27), a = P.ang[p] * Math.PI / 180, m: Mood = gone ? '' : o.moods?.[p] ?? '';
      // One style attribute: the place (animated between screens by anim) and the colours travel together.
      const pos = { left: (50 + r * Math.cos(a)).toFixed(1) + '%', top: (50 + r * Math.sin(a)).toFixed(1) + '%', '--nc': P.nc[p], '--c': colorOf(p), '--i': String(order.indexOf(p)), '--d': ((i * .53) % .3).toFixed(2) + 's' };
      const x = !blind && P.lines.length && marked().length ? crosses(p) : 0;
      // Os fios: one thread from «Tu» to the party; grey while masked, the party's colour once its mask is off; closer = thicker.
      const thick = gone ? 1 : v === null ? 1.5 : 1.5 + (1 - Math.min(1, (hi - v) / span)) * 3.5;
      threads.push(`<i class="th ${nm ? 'named' : ''} ${gone ? 'gone' : ''}" ${anim(`th${P.angN}-${p}`, { width: r.toFixed(1) + '%', transform: `rotate(${P.ang[p]}deg)`, height: thick.toFixed(1) + 'px', '--tc': nm ? colorOf(p) : P.nc[p] })}></i>`);
      return `<span class="rd ${p === lead && !o.mini ? 'lead' : ''}${v === null ? 'none' : ''} ${gone ? 'gone' : ''} ${P.fin.includes(p) && finShown() ? 'fin' : ''} ${nm ? 'named' : ''} ${fl ? 'flip' : ''} ${m ? 'm-' + m : ''} ${m && o.hop ? 'new' : ''}" ${anim(`rd${P.angN}-${p}`, pos)} ${nm ? `title="${esc(nameOf(p))}${v === null ? '' : ` · ${fpts(v)}`}"` : ''}>
        <svg class="rp" viewBox="0 0 64 62" aria-hidden="true">${face(m, i)}</svg>${nm || fl ? `<b>${esc(p)}</b>` : `<b class="rn" aria-hidden="true">${anonName(p).slice(8)}</b>`}${x ? `<em aria-label="cruzou ${x}">✕${x > 1 ? x : ''}</em>` : ''}</span>`;
    }).join('');
    const say = !any ? 'Ainda não há respostas tuas para medir.' : o.named ? 'Cada ponto é um partido: quanto mais perto, mais diz, faz e vota como tu. ★ = o mais perto.' : 'Cada ponto é um partido, sem nome por agora: quanto mais perto, mais diz, faz e vota como tu. ★ = o mais perto.';
    return `<figure class="radar ${o.big ? 'big' : ''} ${o.mini ? 'mini' : ''} ${o.pin ? 'pin' : ''}"><div class="rd-box" aria-hidden="true"><span class="ring r1"></span><span class="ring r2"></span><span class="ring r3"></span><span class="me">Tu</span>${threads.join('')}${dots}</div>${o.mini || o.pin || o.quiet ? '' : `<figcaption>${say}</figcaption>`}</figure>`;
  }

  function buildLines(): void {
    const u = used(), one = (l: Law, p: string) => dos.one(l.pos[p]), split = (l: Law) => !u.has(l.id) && P.top.some(p => one(l, p) === 'F') && P.top.some(p => one(l, p) === 'C');
    const full = (l: Law) => P.top.every(p => !!one(l, p)), told = (l: Law) => !u.has(l.id) && scoring.spread(l, P.top) >= 2;
    const out: Law[] = [];
    // Pools in order: the main theme's dividing laws, then the other picked themes', then laws of the picked themes that at least set two parties apart, then any dividing law, then anything.
    const pools: ((l: Law) => boolean)[] = [l => inBig(l) && split(l) && full(l), l => inBig(l) && split(l), l => mine(l) && split(l) && full(l), l => mine(l) && split(l), l => mine(l) && told(l), split, l => !u.has(l.id)];
    // By life cards, only the cards' laws; laws from elsewhere come in only when there are not even MIN_LINES of them.
    const strict = byLife() ? pools.slice(0, 5) : pools;
    // The pool's preference over the whole list: fresh laws first (and never two near-twins among the lines), then the rest.
    const [fresh1] = prefs(), twinOut = (l: Law) => !out.some(o => famOf(o) === famOf(l));
    for (const ok of [(l: Law) => fresh1(l) && twinOut(l), () => true])
      for (const pool of strict) { if (out.length >= 8) break; out.push(...balanced(ALL.filter(l => !out.includes(l) && ok(l) && pool(l)), 8 - out.length, mine, null, true)); }
    if (out.length < MIN_LINES) for (const pool of pools.slice(5)) { if (out.length >= MIN_LINES) break; out.push(...balanced(ALL.filter(l => !out.includes(l) && pool(l)), MIN_LINES - out.length, mine, null, true)); }
    P.lines = out; P.marks = {}; P.mo = [];
  }
  function finalCands(ps: string[]): Law[] {
    const u = new Set([...used(), ...P.fbs.map(b => b.law.id), ...P.fin.flatMap(p => dossierItems(p).map(i => i.law.id))]), au = new Set(P.fq.map(l => l.auth)), byFin = (l: Law) => l.auth.split(', ').some(a => ps.some(u => S.GROUPS_OF(u).includes(a))), twin = (l: Law) => P.fq.some(x => x.theme === l.theme && x.date === l.date);
    const c = ALL.filter(l => !u.has(l.id) && !twin(l) && splits(l, ps) && (!byLife() || mine(l))), sp = (l: Law) => new Set(ps.map(p => l.pos[p])).size;
    const tiers: ((l: Law) => boolean)[] = [l => byFin(l) && mine(l) && !au.has(l.auth), l => byFin(l) && mine(l), l => byFin(l) && !au.has(l.auth), byFin, l => mine(l) && !au.has(l.auth), l => !au.has(l.auth), mine, () => true];
    // The pool's preference before the tiers: fresh laws first, then the rest, each in tier order.
    const ok = prefs()[0];
    // The proposer cap: a finalist's own bills only while it has fewer than MAX_OWN_FINAL of them here and no more than the other one.
    return rules.capOwn([...new Set([true, false].flatMap(f => tiers.flatMap(t => c.filter(l => ok(l) === f && t(l)).sort((a, b) => sp(b) - sp(a) || byDate(a, b)))))], P.fq, ps, authorsOf);
  }
  /** The two of those who stayed that Frente a frente is about: always the first two (null: only one stayed, so there is no Frente a frente). */
  const duo = (): string[] | null => rules.duoOf(total(), P.fin);
  const finalSkipped = (): boolean => !duo();
  /** Frente a frente ends after N_FRENTE cards, or after up to N_TIEBREAK more while the two are still within CLOSE_POINTS, or when no law splits them. */
  function finalOver(): boolean {
    if (!finalCands(P.duo.length ? P.duo : P.fin).length) return true;
    if (P.fans.length < rules.N_FRENTE) return false;
    const [a, b] = P.duo.length ? P.duo : P.fin, sc = total(), close = Math.abs((sc[a]?.pts ?? 0) - (sc[b]?.pts ?? 0)) <= rules.CLOSE_POINTS;
    return !close || P.fans.length >= rules.N_FRENTE + rules.N_TIEBREAK;
  }

  /* ---------- Chapter starts and ends ---------- */
  /** The acts answered behind masks: the map is still while they run, and each starts with new places and new numbers. */
  const MASKED_ACTS: readonly Ch[] = ['prometem', 'queres', 'cartas', 'linhas'];
  function startChapter(): void {
    P.cover = false; P.i = 0; P.rev = false; P.justRev = false;
    if (MASKED_ACTS.includes(CH())) {
      // Freeze the map for this act. The places, and so the numbers («Partido 3»), are drawn once per run (owner 17-12-2026): two cards are visibly from the same party or not.
      if (PARTIES.some(p => P.ang[p] === undefined)) { P.ang = placesOf(PARTIES); P.angN++; }
      P.mapSnap = total();
    } else P.mapSnap = null;
    switch (CH()) {
      case 'cartas': P.q = []; P.ans = []; P.dbl = false; P.imp = 0; for (let k = 0; k < 3; k++) { const c = dealNext(); if (c) P.q.push(c); } break;
      case 'queres': {
        // The pool begins here: what the other games of this tab already asked is dealt last for the rest of the journey.
        P.elsewhere = seenElsewhere();
        P.bills = rules.billsFor(PARTIES, freshFirst(byLife() ? ALL.filter(mine) : ALL, rules.billsPerCand(PARTIES.length)), ownerOf, inBig, mine, P.t0 % 100000);
        P.pq = P.bills.map(b => b.law); P.bi = 0; P.brev = false; P.bv = {}; P.rx = {}; break;
      }
      case 'prometem': P.pmi = 0; P.pk = {}; loadDefendem(); break;
      case 'linhas': P.top = [...PARTIES]; P.lx = false; buildLines(); break;
      case 'dossie': P.dtab = 0; P.dosIn = false; P.dj = -1; P.dsum = false; break;
      case 'final': {
        ffEnd = false; P.duo = []; preFin = leadNow(); P.fq = []; P.fans = []; P.sudden = null; P.duo = duo() ?? []; P.fds = []; P.fdps = []; P.fdi = 0; P.fbi = 0; P.frev = false;
        if (!P.duo.length) { next(); return; }
        const [a, b] = P.duo, seed = P.t0 % 100000;
        // Diz: one topic both wrote about (a topic of act 2 is dealt again only when there is no other); the id is prefixed so it never meets act 2's pick.
        // The reader's own topics first (the owner, 02-12-2026: immigration picked, the duel asked about lawyers): a new pair of quotes on
        // one of them, then any pair on them, and only then another topic of the same themes.
        const two = (x: pm.Round) => !!x.quotes[a] && !!x.quotes[b] && x.quotes[a]!.id !== x.quotes[b]!.id;
        const seenQ = new Set(rounds().flatMap(x => Object.values(x.quotes).flatMap(q => q ? [q.id] : [])));
        const onMine = defFile && P.topics.length ? pm.roundsOfTopics(defFile, P.topics, [a, b], programmeOf, seed + 3, 2, 3).filter(two) : [];
        // Up to N_FRENTE_DIZ rounds (the owner: "I want to see a few times what they said"): unseen pairs on the reader's topics, then seen
        // ones, then the same themes' other topics; never the same quote twice. Each round's id is prefixed so it never meets act 1's picks.
        const elsewhere = defFile ? pm.roundsOf(defFile, subsOfPicks(), [a, b], programmeOf, seed, 999, 2).filter(two) : [];
        const pool = [...onMine.filter(x => !seenQ.has(x.quotes[a]!.id) && !seenQ.has(x.quotes[b]!.id)), ...onMine, ...elsewhere.filter(x => !seenQ.has(x.quotes[a]!.id) && !seenQ.has(x.quotes[b]!.id)), ...elsewhere];
        const usedQ = new Set<string>();
        for (const x of pool) {
          if (P.fds.length >= rules.N_FRENTE_DIZ) break;
          if (usedQ.has(x.quotes[a]!.id) || usedQ.has(x.quotes[b]!.id)) continue;
          usedQ.add(x.quotes[a]!.id); usedQ.add(x.quotes[b]!.id);
          P.fds.push({ ...x, topic: { ...x.topic, id: `ff${P.fds.length}:${x.topic.id}` } });
        }
        // Faz: one bill of each that the reader has not answered nor seen anywhere in the game.
        const seen = new Set([...used(), ...Object.keys(P.dos), ...P.fin.flatMap(p => dossierItems(p).map(i => i.law.id))]);
        P.fbs = []; void seen; // owner 17-12-2026: no yes/no bills here; the debate is sides (quotes, then votes)
        const c = finalCands(P.duo)[0]; if (c) P.fq.push(c);
        P.ff = P.fds.length ? 0 : P.fbs.length ? 1 : 2;
        if (P.ff === 2 && !c) { P.ranOut = true; next(); return; }
        break;
      }
      case 'dia': diaStep = 0; break;
      case 'boletim': eSeOff = ''; mjPick = []; mjWho = ''; if (!P.finished) { P.finished = true; S.track('finish:percurso' + bucket()); } break;
    }
    S.track('step:p-' + CH());
  }
  /** The funnel: only `keep` stay; the rest leave at chapter `at`, each with a one-line reason (shown at the reveal and on the result). */
  function cutTo(keep: string[], at: Ch, why: (p: string) => string): void {
    P.cut.push(...P.alive.filter(p => !keep.includes(p)).map(p => ({ p, at, why: why(p) })));
    P.alive = P.alive.filter(p => keep.includes(p));
  }
  /** The finalist's own proposals in the reader's themes that the game has not shown yet (bills, cards, lines), up to N_DOSSIER. */
  /**
   * Never twice: a bill two finalists wrote together goes on the first one's page only; and the pool's preference (fresh laws first, when
   * the finalist has enough of them). Memoized per render state, as every screen asks for it many times.
   */
  let dosMemo: { key: string; by: Record<string, dos.Item[]> } = { key: '', by: {} };
  /** Owner 17-12-2026: act 5 is the masks, not a second round of bills; its dossier keeps the facts of each finalist and asks nothing. */
  const DOSSIER_ASKS = false;
  function dossierItems(p: string): dos.Item[] {
    if (!DOSSIER_ASKS) return [];
    const u = used(), key = `${P.fin.join()}|${[...u].join()}|${P.elsewhere.length}`;
    if (dosMemo.key !== key) {
      // Fresh = met nowhere before the dossier (its own answers must not change its list, nor a reload).
      const away = new Set(P.elsewhere), twins = new Set([...P.pq, ...P.q, ...P.lines].map(famOf)), ok = (l: Law) => !away.has(l.id) && !twins.has(famOf(l));
      const by: Record<string, dos.Item[]> = {}, taken = new Set<string>();
      for (const q of P.fin) {
        const left = ALL.filter(l => !u.has(l.id) && !taken.has(l.id)), fresh1 = left.filter(ok);
        const pick = (laws: Law[]) => dos.proposalsFor(laws, q, mine, pp.N_DOSSIER).items.filter(i => !i.other);
        const a = pick(fresh1);
        by[q] = a.length >= pp.N_DOSSIER ? a : pick(left);
        for (const i of by[q]) taken.add(i.law.id);
      }
      // The proposer cap: every finalist gets the same number of proposals, so none wins the dossier only by having written more.
      dosMemo = { key, by: rules.evenLists(by) };
    }
    return dosMemo.by[p] ?? [];
  }
  /** A finalist is done when every one of its proposals was answered or passed («não sei»); the summary opens when all are. */
  const dosDone = (p: string): boolean => firstOpen(p) >= dossierItems(p).length;
  const dossierReady = (): boolean => P.fin.every(dosDone);
  /** The dossier's cursor: one page per finalist (its facts and its proposals as a list), then the summary. */
  function dosNext(): void {
    if (!dosDone(P.fin[Math.min(P.dtab, P.fin.length - 1)])) return;
    P.drev = false;
    if (P.dtab + 1 < P.fin.length) { P.dtab++; P.dj = firstOpen(P.fin[P.dtab]); } else P.dsum = true;
  }
  function dosBack(): void {
    P.drev = false;
    if (P.dsum) { P.dsum = false; P.dj = firstOpen(P.fin[P.dtab]); return; }
    if (P.dtab > 0) { P.dtab--; P.dj = firstOpen(P.fin[P.dtab]); }
  }
  /** Keeps the card being answered on screen (the cursor would otherwise follow the first one still open). */
  function dosPin(id: string): void { const k = dossierItems(P.fin[Math.min(P.dtab, P.fin.length - 1)]).findIndex(i => i.law.id === id); if (k >= 0) P.dj = k; }
  /** After a proposal's stamp (or a «não sei»): the next one of the same finalist, or on to the next finalist when it was the last. */
  function dosStep(): void {
    const p = P.fin[Math.min(P.dtab, P.fin.length - 1)];
    P.drev = false; P.dj = firstOpen(p);
    if (P.dj >= dossierItems(p).length) dosNext();
  }
  /** On to the next chapter's cover. Only the red lines take parties out of the game (RULE_FUNIL); the final is skipped when only one party is left. */
  function next(): void {
    if (CH() === 'cartas') record(P.ans, 'percurso');
    // The other acts' laws are marked seen too (not registered as answers), so no other game asks them again in this tab.
    if (CH() === 'queres') markShown(P.pq);
    if (CH() === 'linhas') markShown(P.lines);
    if (CH() === 'dossie') markShown(P.fin.flatMap(p => dossierItems(p).map(i => i.law)));
    if (CH() === 'final') markShown(P.fbs.map(b => b.law));
    if (CH() === 'linhas') {
      const sc = totalWith(markedLines()), why = cutWhy();
      P.fin = finalistsNow(P.alive, markedLines());
      cutTo(P.fin, 'linhas', p => { const x = crosses(p); return (x ? `ficou com menos pontos (${fp(sc[p].pts)}): votou contra ${pl(x, 'linha tua', 'linhas tuas')}, −${scoring.W_LINE * x} pontos` : `ficou com menos pontos (${fp(sc[p].pts)})`) + (why[p] ? `; ${why[p]}` : ''); });
    }
    if (CH() === 'final') record(finalAnswered(), 'percurso');
    P.ch = Math.min(P.ch + 1, CHAPTERS.length - 1); P.cover = true; P.i = 0; P.rev = false;
  }

  /**
   * Why each candidacy the red lines take out leaves, beyond its points (percurso 10, the panel: one line knocked out the party closest
   * to them and nothing said how close it came): «sem a tua linha 2, ficava» when one line alone made the difference; «os mesmos pontos
   * que X» when it tied for the last place (the one measured on more answers stays). Masked names before act 5.
   */
  function cutWhy(named = P.revealed): Record<string, string> {
    const lines = markedLines(), sc = totalWith(lines), fin = finalistsNow(P.alive, lines), last = fin[fin.length - 1];
    const nm = (p: string) => named ? p : anonName(p), out: Record<string, string> = {};
    for (const p of P.alive.filter(q => !fin.includes(q))) {
      const k = lines.findIndex(l => finalistsNow(P.alive, lines.filter(x => x !== l)).includes(p));
      out[p] = silentFirst(p) ? `nada sobre ${theme1()}, o teu 1.º tema: não pode chegar ao fim` : k >= 0 ? `sem a tua linha ${k + 1}, estaria na final` : last && sc[p]?.pts === sc[last]?.pts ? `os mesmos pontos que ${nm(last)}: fica quem foi medido em mais respostas` : '';
    }
    return out;
  }
  /** Act 4's last screen: each line and who crossed it (−3 each), who leaves and why, who stays. Masked names: they fall in act 5. */
  // The number beside a name is its total, not the cost of its lines (playtest 14-12-2026 r2: «−10 cruzou 1 linha» beside «−5 cruzou 1 linha»
  // read as two prices for one line): the headings say so and the reason gives the lines' own cost.
  function linhasEnd(): string {
    const lines = markedLines(), sc = totalWith(lines), fin = finalistsNow(P.alive, lines), out = P.alive.filter(p => !fin.includes(p) && PARTIES.includes(p)), why = cutWhy(false);
    const nm = (p: string) => esc(anonName(p));
    const dot = (p: string, m: Mood) => `<span class="lx-p" style="--nc:${P.nc[p]}" aria-hidden="true"><svg viewBox="0 0 64 62">${face(m, PARTIES.indexOf(p))}</svg></span>`;
    const title = (l: Law) => (S.plainOf(l) ?? l.title).trim();
    const rows = lines.map((x, k) => { const xs = PARTIES.filter(u => scoring.crossShare(x.mark, x.law, u) > 0);
      return `<li><span class="lx-n">${k + 1}</span><span class="lx-t"><b>${esc(title(x.law))}</b><small>${x.mark === 'F' ? 'Tem de passar' : 'Não pode passar'}</small><span class="lx-x">${xs.length ? `Cruzaram: ${xs.map(nm).join(', ')} <b class="dn">−${scoring.W_LINE} cada</b>` : 'Ninguém a cruzou'}</span></span></li>`; }).join('');
    const row = (p: string, m: Mood, small = '') => `<li>${dot(p, m)}<b>${nm(p)}</b><span class="lx-s">${fp(sc[p]?.pts)}</span>${small ? `<small>${esc(small)}</small>` : ''}</li>`;
    return `<div class="dec pt-lx"><p class="dec-k">Ato 4 · Linhas vermelhas</p><h2>${out.length ? `Saem ${out.length}. Ficam ${fin.length}.` : `Ninguém sai. Ficam ${fin.length}.`}</h2>
      <ol class="lx-lines">${rows}</ol>
      ${out.length ? `<h3 class="lx-h">Saem <small>· pontos no total</small></h3><ul class="lx-ps out">${out.map(p => row(p, 'sad', why[p] || (crosses(p) ? `cruzou ${pl(crosses(p), 'linha tua', 'linhas tuas')} (−${scoring.W_LINE * crosses(p)})` : 'menos pontos'))).join('')}</ul>` : ''}
      <h3 class="lx-h">Ficam <small>· pontos no total</small></h3><ul class="lx-ps">${ranked(fin, sc).concat(fin.filter(p => sc[p]?.pts === null)).map(p => row(p, 'clap')).join('')}</ul>
      <p class="pt-take">Quem são, sabes no ato 5.</p>
      <button class="btn primary wide" data-act="p-done">Seguir para o ato 5</button><button type="button" class="link" data-act="lx-back">Mudar as linhas</button></div>`;
  }
  /**
   * Frente a frente's last screen: the duel's own points (only what its quote, bills and cards gave the two), who won it, and where the two
   * stand in total. A real ending before the result (the panel: the act stopped on a card and jumped to act 7).
   */
  function finalEnd(): string {
    const us = P.duo, [a, b] = us, sc = total();
    const ents: Entry[] = [
      ...P.fds.map((r, k) => ({ proof: 'diz' as const, moves: pp.quoteMoves(u => r.quotes[u]?.id ?? null, P.fdps[k], us) })),
      ...P.fbs.flatMap(fb => { const v = P.dos[fb.law.id]; return v ? [{ proof: 'faz' as const, moves: movesOfLaw(fb.law, v === 'y', 1, us) }] : []; }),
      ...votaEntries(finalAnswered(), us)
    ];
    const d = pp.ledger(ents, us), da = d[a]?.pts ?? 0, db = d[b]?.pts ?? 0, win = da === db ? null : da > db ? a : b, lose = win ? (win === a ? b : a) : null;
    // Each side as plain arithmetic: before the duel, what the duel gave, the total (the panel: «+5 −2 = +3» was nowhere).
    const before = (p: string) => (sc[p]?.pts ?? 0) - (d[p]?.pts ?? 0);
    const tie = !!rules.isCloseTwo(sc, us), top = ranked(us, sc)[0];
    const side = (p: string, k: number) => `<div class="ff-side ${k ? 'r' : 'l'} ${(tie ? null : top) === p ? 'lead' : ''}" style="--c:${colorOf(p)}"><span class="ff-p" aria-hidden="true"><svg viewBox="0 0 64 62">${face(!tie && top === p ? 'clap' : !tie ? 'sad' : '', k)}</svg></span><b>${esc(p)}</b><span class="ff-s">${fp(sc[p]?.pts)}</span><small class="ff-t">${fp(before(p))} antes · ${fp(d[p]?.pts ?? 0)} aqui</small></div>`;
    // The headline is the total, never the duel alone (the panel: «CH ganhou o debate», then the result said a tie).
    const head = tie ? `Empate: ${esc(a)} e ${esc(b)} a 3 pontos ou menos` : `${esc(top ?? a)} chega ao fim à frente`;
    const duelLine = win ? `No debate, ${esc(win)} fez mais: ${fp(d[win]?.pts ?? 0)} contra ${fp(d[lose!]?.pts ?? 0)}.` : 'No debate, fizeram os mesmos pontos.';
    return `<div class="dec pt-ffend"><p class="dec-k">Ato 6 · Fim do debate</p><h2>${head}</h2>
      <div class="ff-board">${side(a, 0)}<span class="ff-vs" aria-hidden="true">vs</span>${side(b, 1)}</div>
      <p class="pt-take">${duelLine}${tie ? ' Um empate honesto: o jogo não força um vencedor.' : ''}</p>
      <button class="btn primary wide" data-act="ff-end">Ver o teu resultado</button></div>`;
  }

  /* ---------- The dossier's extra evidence: the Budget asks and the deputies of the reader's district (fetched once, when the dossier opens) ---------- */
  let counts: cand.CountsFile | null = null, budget: { year: number; groups: cand.BudgetGroup[]; items: cand.BudgetItem[] } | null = null, extra: 'idle' | 'loading' | 'done' = 'idle';
  function loadExtra(): void {
    if (extra !== 'idle') return;
    extra = 'loading'; S.loadDeps();
    const get = (u: string) => fetch(u).then(r => (r.ok ? r.json() : null), () => null);
    Promise.all([get('data/deputados/counts.json'), get('data/orcamento-alteracoes.json')]).then(([c, o]) => {
      counts = c;
      const b = o?.budgets?.slice().sort((x: { year: number }, y: { year: number }) => y.year - x.year)[0];
      budget = b ? { year: b.year, groups: b.groups.value, items: b.approved.value } : null;
      extra = 'done'; render(false);
    });
  }
  /** The 2025 programmes' sentences (programas/ideias-frases.json), fetched once when the dossier opens: «O que prometeu». */
  let prom: { pledges: rules.Promise2025[]; parties: { code: string; url: string; title: string }[] } | null = null, promState: 'idle' | 'loading' | 'done' = 'idle';
  function loadPromises(): void {
    if (promState !== 'idle') return;
    promState = 'loading';
    fetch('programas/ideias-frases.json').then(r => (r.ok ? r.json() : null), () => null).then(j => { prom = j; promState = 'done'; render(false); });
  }
  /** Is a sub-theme (programme key) inside the reader's picks, and how early (0 = the first pick). */
  const subPick = (sub: string): number => { const t = THEME_SUBS.find(x => x.key === sub)?.theme; return t ? P.themes.findIndex(k => k === t || k === t + ':' + sub) : -1; };
  /** «O que prometeu»: up to 3 sentences of the finalist's 2025 programme in the reader's themes, word for word, with the page and a link. */
  function promisesSec(p: string, max = 3): string {
    const c = S.CANDS.find(x => x.code === p), head = '<h3 class="dos-t">O que prometeu</h3>';
    if (!c?.programme) return `${head}<p class="dos-sum">${esc(p === 'JPP' || !c ? p : nameOf(p))} não publicou um programa nacional em 2025.</p>`;
    if (!prom) return `${head}<p class="dos-sum muted">${promState === 'done' ? 'Sem frases do programa.' : 'A carregar…'}</p>`;
    const src = prom.parties.find(x => x.code === c.programme);
    const list = rules.promisesOf(prom.pledges, c.programme, sub => subPick(sub) >= 0, sub => subPick(sub)).slice(0, max);
    if (!list.length) return `${head}<p class="dos-sum">O programa de ${esc(p)} não tem frases suas nos teus temas.</p>`;
    return `${head}<ul class="prom">${list.map(q => `<li><blockquote>«${esc(q.text)}»</blockquote><small>pág. ${q.page}${src ? ` · <a href="${esc(src.url)}#page=${q.page}" target="_blank" rel="noopener">programa</a>` : ''}</small></li>`).join('')}</ul>`;
  }
  /** The committees of the reader's themes: how a deputy's most frequent committee is matched to them. */
  const readerCommittees = (): Set<string> => new Set(THEMES.filter(t => P.themes.some(k => t.laws.some(l => inPick(k, l)))).map(t => t.name.trim()));
  const initials = (name: string): string => { const w = name.trim().split(/\s+/); return ((w[0]?.[0] ?? '') + (w.length > 1 ? w[w.length - 1][0] : '')).toUpperCase(); };

  /** «Falou ou fez?»: one dot per law the finalist wrote in the reader's themes. */
  function strip(laws: Law[]): string {
    const t = dos.tally(laws), r = cand.lawDots(laws.map(dos.outcomeOf));
    if (!r.total) return '';
    return `<div class="dos-strip"><p class="dos-q">Falou ou fez?</p><div class="dots" role="img" aria-label="${r.total} leis: ${t.lei} viraram lei, ${t.curso} em curso, ${t.caiu} chumbadas">${r.dots.map((o, k) => `<i class="o-${o}" style="--i:${k}"></i>`).join('')}${r.more ? `<small>+${r.more}</small>` : ''}</div>
      <p class="dos-leg"><i class="o-lei"></i>virou lei <i class="o-curso"></i>em curso <i class="o-caiu"></i>chumbada</p></div>`;
  }
  /** «Pediu · Conseguiu»: what the finalist asked of the Budget and what it got. */
  function budgetSec(p: string): string {
    if (!budget) return `<section class="dos-s"><h3>Pediu ao Orçamento</h3><p class="dos-sum muted">${extra === 'done' ? 'Sem dados dos pedidos ao Orçamento.' : 'A carregar…'}</p></section>`;
    const b = cand.budgetOf(budget.groups, p), wins = cand.budgetWins(budget.items, p);
    const bar = (asked: number, got: number) => `<div class="bud-bar" data-grow="x"><i style="width:${asked ? Math.round(100 * got / asked) : 0}%"></i></div><p class="bud-n"><b>${got}</b> de ${asked} aprovados</p>`;
    const body = !b.own && !b.joint.length ? '<p class="dos-sum">Não apresentou pedidos ao Orçamento.</p>'
      : `${b.own ? `<p class="dos-q">Sozinho</p>${bar(b.own.asked, b.own.got)}` : ''}${b.joint.map(j => `<p class="dos-q">Com outros: ${esc(j.key)}</p>${bar(j.asked, j.got)}`).join('')}
        ${wins.length ? `<p class="dos-q">O que conseguiu</p><ul class="bud-wins">${wins.map(w => `<li>${esc(w)}</li>`).join('')}</ul>` : ''}
        <p class="small muted">Pedidos de alteração ao Orçamento do Estado de ${budget.year}. Compara com cuidado: os partidos que governam costumam ter mais pedidos aprovados.</p>`;
    return `<section class="dos-s bud"><h3>Pediu ao Orçamento · conseguiu?</h3>${body}</section>`;
  }
  /** «Os teus candidatos»: the district's seats as a row of dots, and the finalist's deputies there that wrote most in the reader's themes. */
  function candidatesSec(p: string, o: { inDia?: boolean } = {}): string {
    const dist = S.district(), deps = S.deputiesLoaded();
    if (!deps) return `<section class="dos-s"><h3>Os teus candidatos</h3><p class="dos-sum muted">A carregar…</p></section>`;
    const districts = [...new Set(deps.map(x => x.district))].sort((a, b) => a.localeCompare(b, 'pt'));
    const pick = `<label class="dsel">${dist ? 'O teu círculo:' : 'Em que círculo votas?'} <select data-act-change="district"><option value="">${dist ? 'Mudar…' : 'Escolhe'}</option>${districts.map(x => `<option ${x === dist ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label><p class="small muted">O círculo fica só neste aparelho.</p>`;
    if (!dist) return `<section class="dos-s"><h3>Os teus candidatos</h3><p class="dos-sum">O teu voto elege deputados do teu círculo. Diz qual é e vês quem seria.</p>${pick}</section>`;
    const gs = S.GROUPS_OF(p), row = cand.seatRow(deps, dist, GROUPS), mine = row.filter(x => gs.includes(x.party)).reduce((t, x) => t + x.n, 0);
    const parts = gs.map(g => cand.candidatesOf(deps, counts, g, dist, readerCommittees(), 3)), r = { total: parts.reduce((t, x) => t + x.total, 0), list: parts.flatMap(x => x.list).sort((a, b) => Number(b.onTheme) - Number(a.onTheme) || b.initiatives - a.initiatives || a.name.localeCompare(b.name, 'pt')).slice(0, o.inDia ? 2 : 3) };
    const seats = `<div class="seats" role="img" aria-label="${esc(dist)} elege ${deps.filter(x => x.district === dist).length} deputados">${row.map(x => Array.from({ length: x.n }, () => `<i class="${gs.includes(x.party) ? 'me' : ''}" style="--c:${colorOf(x.party)}"></i>`).join('')).join('')}</div>`;
    const cards = r.list.map(c => `<article class="cd" style="--c:${colorOf(p)}"><span class="cd-av" aria-hidden="true">${esc(initials(c.name))}</span><div><a href="/deputado/${esc(c.id)}" target="_blank" rel="noopener"><b>${esc(c.name)}</b></a>
      <p class="cd-b">${c.onTheme ? '<span class="cd-t">★ escreve nos teus temas</span>' : ''}<span>assinou ${pl(c.initiatives, 'iniciativa', 'iniciativas')}${c.approved ? ` (${c.approved} aprovadas)` : ''}</span><span>${pl(c.speeches, 'intervenção', 'intervenções')}</span>${c.dissent ? `<span class="cd-d">votou diferente do grupo ${c.dissent}×</span>` : ''}</p>${c.top && !c.onTheme ? `<small class="muted">Mais escreve sobre: ${esc(c.top)}</small>` : ''}</div></article>`).join('');
    if (o.inDia && !mine && !r.total) return '';
    return `<section class="dos-s cds"><h3>${o.inDia ? `Os deputados de ${esc(p)} aqui` : 'Os teus candidatos'}</h3>${seats}
      <p class="dos-sum">${esc(dist)} elege ${deps.filter(x => x.district === dist).length} deputados. <b>${esc(p)}</b> tem ${mine}.</p>
      ${r.total ? `<p class="small muted">${r.total === 1 ? `O único deputado de ${esc(p)} aqui:` : `Os ${r.list.length} de ${esc(p)} que mais escreveram${readerCommittees().size ? ' nos teus temas' : ''}, dos ${r.total} que tem aqui:`}</p>${cards}` : ''}${o.inDia ? '' : pick}</section>`;
  }

  /* ---------- Screens ---------- */
  /** What the chapter that just ended found, in one line, on the next cover. */
  /**
   * «O pódio»: the three closest so far, the same ranking as the result, masked until act 6. On every cover from act 3, so the reader
   * watches the race narrow towards one answer: who leads, by how much, and whether the gap is still within reach.
   */
  function podium(): string {
    const sc = total(), r = ranked(PARTIES.filter(p => P.alive.includes(p)), sc).slice(0, 3);
    if (r.length < 2) return '';
    const gap = (sc[r[0]].pts ?? 0) - (sc[r[1]].pts ?? 0), nm = (p: string) => P.revealed ? esc(p) : anonName(p);
    // Shown whole, as the points beside the names are (playtest 14-12-2026 r2: «4.25» with a point, next to +12 and +5).
    const g = Math.round(gap), say = gap <= rules.CLOSE_POINTS ? 'Muito perto: ainda pode mudar.' : gap < 12 ? `À frente por ${pl(g, 'ponto', 'pontos')}.` : `Já se destaca: ${g} pontos à frente.`;
    return `<div class="pt-pod" aria-label="Os mais perto de ti até agora"><ol>${r.map((p, k) => `<li class="pod-${k + 1}" style="--nc:${P.revealed ? colorOf(p) : P.nc[p]}"><span class="pod-p"><svg viewBox="0 0 64 62" aria-hidden="true">${face(k === 0 ? 'clap' : '', k)}</svg></span><b>${nm(p)}</b><span>${fp(sc[p].pts)}</span></li>`).join('')}</ol><p class="pt-pod-s">${say}</p></div>`;
  }
  function takeaway(): string {
    switch (CH()) {
      case 'prometem': return byLife() ? `O que queres mudar: ${P.life.map(id => esc(vida.lifeCard(id)?.label ?? '')).filter(Boolean).join(', ')}. Jogas com ${PARTIES.length === S.UNITS_ALL.length ? 'todos' : PARTIES.length}.` : P.themes.length ? `Os teus temas: ${P.themes.map(k => esc(PICKS.find(t => t.key === themeOfPick(k))?.label ?? '')).join(', ')}. Jogas com ${PARTIES.length === S.UNITS_ALL.length ? 'todos' : PARTIES.length}.` : '';
      case 'queres': { const n = Object.values(P.pk).filter(x => pm.starsOf(x).length).length; return n ? `<b>${pl(n, 'tema', 'temas')}</b> com a tua ★.` : ''; }
      case 'cartas': { const n = Object.values(P.bv).filter(v => v !== 's').length; return n ? `<b>${pl(n, 'proposta', 'propostas')}</b> respondidas.` : ''; }
      case 'linhas': return `<b>${pl(P.ans.filter(x => x.a !== 'skip').length, 'carta', 'cartas')}</b> respondidas. Agora, quem sai.`;
      case 'dossie': return `Ficam <b>${P.fin.length}</b>. Agora, os nomes.`;
      case 'final': {
        const two = P.duo.length ? P.duo : duo();
        if (!two) return '';
        const sc = total(), gap = (sc[two[0]].pts ?? 0) - (sc[two[1]].pts ?? 0);
        return rules.isCloseTwo(sc, two) ? `<b>${esc(two[0])}</b> e <b>${esc(two[1])}</b>, muito perto. Isto pode decidir.`
          : `<b>${esc(two[0])}</b> à frente de <b>${esc(two[1])}</b> por ${pl(gap, 'ponto', 'pontos')}. Confirma ou vira.`;
      }
      // The result's cover never names it: the next screen is the reveal (percurso 10: the cover used to spoil it).
      case 'boletim': return 'Tudo o que respondeste, somado.';
      case 'dia': { const r = resultWho(); return r.who.length ? `Acabaste em <b>${list(r.who)}</b>. Agora, o dia a sério.` : ''; }
      default: return '';
    }
  }
  function cover(): string {
    const c = CHAPTERS[P.ch], k = actOf(P.ch), solo = c.id === 'final' && finalSkipped();
    // The result and the day keep their cover clean: no race on the result's (it would give the answer away), none after it.
    const race = P.ch >= 1 && !solo && c.id !== 'boletim' && c.id !== 'dia';
    const btn = solo ? 'Ver o resultado' : P.ch === 0 ? 'Começar' : c.id === 'boletim' ? 'Ver o meu resultado' : `Começar o ato ${k}`;
    const title = solo ? 'Sem debate' : P.ch === 0 ? 'O teu percurso' : c.t, what = solo ? 'Só ficou um partido: não há final.' : P.ch === 0 ? '7 atos · cerca de 20 min · nomes só no ato 5' : c.what;
    const kick = P.ch === 0 ? 'Antes de começar · 1 min' : c.id === 'dia' ? `O teu dia · ${esc(c.m)}` : `Ato ${k} de 7 · ${esc(c.m)}`;
    return `<div class="pt-cover ch-${c.id}">${timeline(P.ch, false)}
      <div class="pt-hero ${P.ch === 0 ? 'pt-hero0' : ''}">${P.ch === 0 ? '' : `<span class="pt-big" aria-hidden="true">${k}</span>`}<div><p class="pt-k">${kick}</p><h2>${esc(title)}</h2><p class="pt-what">${solo ? what : esc(what)}</p></div></div>
      ${solo || race ? '' : scene(c.id)}
      ${takeaway() && !solo ? `<p class="pt-take">${takeaway()}</p>` : ''}
      ${race ? podium() : ''}
      ${race ? radar({ named: P.revealed, quiet: P.ch > 2 }) : ''}
      <button class="btn primary wide" data-act="${solo ? 'p-skip' : 'p-go'}">${btn}</button>
      ${P.ch === 0 ? `<p class="pt-before">Primeira vez? <button type="button" class="link" data-act="open" data-arg="primeira">Posso votar?</button> · <a href="/explicador/" target="_blank" rel="noopener">Como funciona o Parlamento</a></p>` : ''}
    </div>`;
  }
  /** The sub-theme of the open fold in act 1 (the screen only, not saved). */
  let openSub = '';
  /**
   * Act 1 · «O que te preocupa»: the reader picks up to four concrete topics (programme topics, `Rendas e arrendamento`), in order, inside
   * at most three themes. The first is what weighs most. The picked topics stay for the whole journey: act 2 plays them, and their
   * themes are what the duels, cards and red lines are drawn from.
   */
  function temas(): string {
    if (defState !== 'done' || !defFile) return `<div class="intro"><h2>O que queres mudar?</h2><p class="muted">A carregar os temas…</p></div>`;
    const def = defFile, sp = speakers(), label = (id: string) => def.themes.flatMap(t => t.topics).find(t => t.id === id)?.label ?? id;
    const subs = THEME_SUBS.filter(s => def.themes.some(t => t.key === s.key));
    const themesIn = new Set(P.topics.map(themeOfTopic));
    const tray = P.topics.length ? `<div class="choice life" role="group" aria-label="Os teus temas"><span class="choice-label">Os teus temas:</span>${P.topics.map((id, k) => `<button type="button" class="on" data-act="topic" data-arg="${esc(id)}" aria-pressed="true"><em class="tnum">${k + 1}</em>${esc(label(id))}</button>`).join('')}</div>` : '';
    const fold = (): string => { const open = def.themes.find(t => t.key === openSub); return open ? `<div class="choice tsubs" style="grid-column:1/-1" role="group" aria-label="${esc(THEME_SUBS.find(s => s.key === openSub)?.label ?? '')}">${open.topics.map(t => {
      const on = P.topics.includes(t.id), ok = pm.canPick(P.topics, t.id, themeOfTopic) && (sp[t.id] ?? 0) >= minSp();
      return `<button type="button" class="${on ? 'on' : ''}" data-act="topic" data-arg="${esc(t.id)}" aria-pressed="${on}" ${on || ok ? '' : 'disabled'} title="${sp[t.id] ?? 0} programas com frase sobre isto">${esc(t.label)} <b>${sp[t.id] ?? 0}</b></button>`;
    }).join('')}</div>` : ''; };
    const tiles = subs.map(s => {
      const n = P.topics.filter(t => t.startsWith(s.key + '.')).length, th = themeOfTopic(s.key + '.x'), blocked = !n && themesIn.size >= 3 && !themesIn.has(th);
      return `<button type="button" class="tile ${openSub === s.key ? 'on' : ''}" data-act="open-sub" data-arg="${esc(s.key)}" aria-expanded="${openSub === s.key}" ${blocked ? 'disabled' : ''}><span class="tname">${n ? `<em class="tnum">${n}</em>` : `<i class="tsq" style="background:${esc(subColor(s))}"></i>`}${esc(s.label)}</span></button>${openSub === s.key ? fold() : ''}`;
    }).join('');
    const nF = P.field.length, fieldOk = !nF || nF >= rules.MIN_FIELD;
    const st = entryStatus({ needTopic: !P.topics.length, fieldShort: nF && nF < rules.MIN_FIELD ? rules.MIN_FIELD - nF : 0, n: 1, need: 1, names: '' });
    const field = fieldBlock(S, { min: rules.MIN_FIELD, max: rules.MAX_FIELD, sel: P.field });
    const picked = P.byTheme ? P.topics.length : P.life.length, weigh = picked ? `Escolheste ${picked}; estes pesam mais.` : '';
    const ready = `<div class="ready"><p role="status">${st.ready ? weigh : st.say}</p><button class="btn primary wide" data-act="p-done" ${P.topics.length && fieldOk ? '' : 'disabled'}>Continuar</button></div>`;
    if (!P.byTheme) return `${field}<div class="intro"><h2>O que queres mudar?</h2><p>Escolhe <b>até ${vida.MAX_VIDA}</b>, o 1.º pesa mais <span class="tcount">${P.life.length} de ${vida.MAX_VIDA}</span></p></div>
      ${fiosWeb(P.life, { act: 'life', max: vida.MAX_VIDA })}<button type="button" class="link vida-alt" data-act="by-theme">Escolher por tema</button>${ready}`;
    return `${field}<div class="intro"><h2>O que queres mudar?</h2><p><b>Até ${pm.N_ROUNDS}</b>, o 1.º pesa mais <span class="tcount">${P.topics.length} de ${pm.N_ROUNDS}</span></p></div>
      ${tray}<div class="tiles" role="group" aria-label="Áreas">${tiles}</div>
      <button type="button" class="link vida-alt" data-act="by-life">← A tua vida</button>
      ${ready}`;
  }
  /** The back of a card while the parties are still anonymous: how many voted like you, as the map's own neutral dots. */
  function blindBack(law: Law, a: Ans, dbl = false): string {
    const same = a === 'skip' ? [] : PARTIES.filter(p => { const r = scoring.ptsSum(a, law.pos[p]); return !!r && r.s === 2 * r.n; });
    const seatsOf = (u: string): number => S.GROUPS_OF(u).reduce((t, g) => t + (S.SEATS[g] ?? 0), 0);
    // The seats in a neutral order drawn once per journey (never left to right): a wedge of seats per candidacy, lit where it voted like you.
    const hemi = a === 'skip' ? null : hemicycleOf([...PARTIES].sort((x, y) => P.ang[x] - P.ang[y]).map(u => ({ code: u, seats: seatsOf(u) })), new Set(same));
    const say = a === 'skip' ? 'Não sei: não conta.' : `<span><b>${same.length} de ${PARTIES.length}</b> candidaturas votaram como tu: ${hemi!.lit} de ${hemi!.total} deputados.${dbl ? ' Esta carta conta a dobrar.' : ''}</span>`;
    // What this card gave and took (masked names): «a favor» = queria, «contra» = não queria; abstenção moves nobody.
    const w = cardWant(a), pts = w === null ? '' : movesLine(movesOfLaw(law, w, dbl ? 2 : 1), law), none = a === 'A' ? '<p class="pt-mv eq">Abstenção: ninguém ganha nem perde pontos.</p>' : '';
    return `<div class="fb">${S.surpriseLine(law, a, PARTIES)}<div class="fb-say">${say}</div>${pts}${none}${hemi ? `<span class="pt-hemi">${hemi.svg}</span>` : ''}${leadLine()}<p class="fb-meta">${secretLine(law)}</p></div>`;
  }
  function cartas(): string {
    const law = P.q[P.i], a = P.ans[P.i], n = cardsMax(), more = P.q.length < n, last = P.i + 1 >= P.q.length && !more;
    if (!law) return `<div class="dec"><h2>Não há leis votadas destes temas</h2><p class="muted">Nesta legislatura não houve votações sobre o que escolheste que ainda não tenhas visto. O jogo segue com o que já respondeste.</p><button class="btn primary wide" data-act="p-done">Continuar</button></div>`;
    // By life cards the act is strict: fewer laws on the reader's cards = fewer cards, said once, never filled from other themes.
    const short = n < N_CARDS && P.i === 0 && !P.rev ? `<p class="small muted">Só ${n} ${n === 1 ? 'lei' : 'leis'} nos teus temas.</p>` : '';
    const own = ownerOf(law), whoLine = own && PARTIES.includes(own) ? `<p class="pn-line">Proposta de ${whose(own)}</p>` : '';
    return `<div class="swp"><div class="q-top"><b>${P.i + 1} de ${n}</b>${S.dots(n, P.i, P.rev)}</div>${short}${whoLine}
      ${swipeCard(law, { rev: P.rev, justRev: P.justRev, back: P.rev ? blindBack(law, a.a, !!a.double) : '', last, x2: P.dbl, other: !mine(law), secret: true, plain: true, why: P.life })}
      ${cardFoot({ rev: P.rev, next: last ? 'Fechar o capítulo' : 'Próxima carta', extra: `<button class="joker" data-act="imp" aria-pressed="${P.dbl}" ${!P.dbl && P.imp >= scoring.MAX_IMPORTANT ? 'disabled' : ''}>Importa-me muito (×2) · ${P.dbl ? 'nesta carta' : `${scoring.MAX_IMPORTANT - P.imp} por usar`}</button>` })}</div>`;
  }
  /**
   * Act 2 · «O que prometem»: one topic at a time, every candidacy's programme sentence in a bubble held by its masked Ponto, word for
   * word with the page. The reader taps the ones they would sign; the signed one's Ponto claps on the map. Silence is an empty bubble.
   */
  function prometem(): string {
    if (defState !== 'done') return `<div class="dec"><h2>O que prometem</h2><p class="muted">A carregar os programas…</p></div>`;
    const rs = rounds(), r = rs[P.pmi];
    if (!r) return `<div class="dec"><h2>Sem frases nos teus temas</h2><p class="muted">Os programas não têm frases suficientes nestes temas. O jogo segue com as leis.</p><button class="btn primary wide" data-act="p-done">Continuar</button></div>`;
    const last = P.pmi + 1 >= rs.length, sub = THEME_SUBS.find(x => x.key === r.theme)?.label ?? '', pk = P.pk[r.topic.id], any = pm.hasMark(pk);
    // Only the candidacies of this round (pm.capRounds leaves out the rest when more than MAX_QUOTES could speak).
    const bubbles = PARTIES.filter(p => p in r.quotes).sort((a, b) => Number(!r.quotes[a]) - Number(!r.quotes[b]) || P.ang[a] - P.ang[b]).map((p, i) => {
      const q = r.quotes[p], mk = q ? pm.markOf(pk, q.id) : 0, star = mk === 1, veto = mk === -1;
      const ponto = `<span class="pm-p pm-n"><i aria-hidden="true">${numOf(p)}</i></span>`; void i;
      // Each quote on its own (2026-12-04), with two always-visible buttons (2026-12-07): ★ assinava, ✕ nunca assinava; the same button again clears it. Any number of each, all or none.
      return q
        ? `<div class="pm-b ${star ? 'on' : ''} ${veto ? 'x' : ''}">${ponto}<span class="pm-t"><q>${esc(q.q)}</q><small>${esc(anonName(p))}${P.revealed ? ` · ${esc(p)}` : ''} · pág. ${q.page}</small></span><span class="pm-btns"><button type="button" class="pm-btn s" data-act="pm-mark" data-arg="${esc(q.id)}|${esc(p)}|s" aria-pressed="${star}" aria-label="Assinava: ${esc(q.q)}">Assinava</button><button type="button" class="pm-btn n" data-act="pm-mark" data-arg="${esc(q.id)}|${esc(p)}|x" aria-pressed="${veto}" aria-label="Nunca assinava: ${esc(q.q)}">Nunca</button></span></div>`
        : `<div class="pm-b none">${ponto}<span class="pm-t"><q>…</q><small>${esc(anonName(p))}${P.revealed ? ` · ${esc(p)}` : ''} · não escreveu sobre isto</small></span></div>`;
    }).join('');
    const ask = '<b>Quais assinavas?</b>';
    const go = `<button class="btn primary wide" data-act="pm-next">${any ? (last ? 'Fechar o capítulo' : 'Seguinte') : (last ? 'Fechar o capítulo sem marcar' : 'Seguinte, sem marcar')}</button>`;
    return `<div class="dec pm"><div class="q-top"><b>Tema ${P.pmi + 1} de ${rs.length}</b>${S.dots(rs.length, P.pmi, any)}</div>
      <p class="dec-k">${esc(sub)}</p><h2>${esc(r.topic.label)}</h2><p class="pm-ask" aria-live="polite">${ask}</p>
      <div class="pm-list">${bubbles}</div>
      ${go}${P.pmi > 0 ? '<button class="link" data-act="pm-back">Voltar ao tema anterior</button>' : ''}${ruleBox(RULE_PROMETEM)}</div>`;
  }
  /**
   * Act 3 · «O que queres»: real bills of the candidacies in play, one at a time, the author hidden (RULE_QUERES). «Queria» / «Não queria»
   * goes to the author's «Faz»; then the stamp lands: whose it was (masked), what happened to it, who of those in play voted against.
   */
  function queres(): string {
    const b = P.bills[P.bi];
    if (!b) return `<div class="dec"><h2>Não há propostas das candidaturas nos teus temas</h2><p class="muted">Nesta legislatura, as candidaturas não apresentaram propostas que tenham ido a votos nestes temas. O jogo segue só com os votos.</p><button class="btn primary wide" data-act="p-done">Continuar</button></div>`;
    const l = b.law, v = P.bv[l.id], n = P.bills.length, last = P.bi + 1 >= n, oc = dos.outcomeOf(l);
    // Who of those in play voted against it at its vote (masked): the «quem a travou» of the stamp.
    const against = PARTIES.filter(p => p !== b.c && S.GROUPS_OF(p).some(g => dos.one(l.pos[g]) === 'C'));
    const fate = v === 's' ? '' : oc === 'curso' ? 'Ainda está a caminho.' : v === 'y' ? (oc === 'lei' ? 'Querias, e passou.' : 'Querias, e chumbaram-na.') : (oc === 'lei' ? 'Não querias, e passou.' : 'Não querias, e chumbou.');
    const stamp = P.brev ? `<div class="bl-rev" aria-live="polite"><span class="bl-stamp o-${oc}">${esc(outLabel(l))}</span>
      <p class="bl-who"><span class="pm-p" style="--nc:${P.nc[b.c]}"><svg viewBox="0 0 64 62" aria-hidden="true">${face(v === 'y' ? 'clap' : v === 'n' ? 'sad' : '', 1)}</svg></span><span>Era de ${whose(b.c)}. ${fate}</span></p>
      <p class="small">${against.length > 3 ? `Votaram contra: ${against.length} de ${PARTIES.length - 1}.` : against.length ? `Votaram contra: ${against.map(p => esc(anonName(p))).join(', ')}.` : 'Ninguém em jogo votou contra.'}</p>${v === 'y' || v === 'n' ? movesLine(movesOfLaw(l, v === 'y'), l) : ''}${leadLine()}</div>` : '';
    return `<div class="dec bl"><div class="q-top"><b>Proposta ${P.bi + 1} de ${n}</b>${S.dots(n, P.bi, P.brev)}</div>
      <p class="duel-q">Querias que isto passasse?</p>
      <div class="duel bl-card ${v === 'y' ? 'won' : ''}"><span class="q-theme">${themeLabel(l.theme)}${!mine(l) ? ' · Outro tema' : ''}</span>
        ${lawHead(l, 'duel')}
        <p class="q-date">Proposta de lei · ${dateNum(l.date)} · ${whose(b.c)}</p></div>
      ${stamp}
      ${P.brev ? `<button class="btn primary wide" data-act="b-next">${last ? 'Fechar o capítulo' : 'Próxima proposta'}</button>`
        : `<div class="ans bl-ans"><button class="btn" data-act="b-ans" data-arg="n">Não queria</button><button class="btn primary" data-act="b-ans" data-arg="y">Queria</button></div><div class="ans-row"><button class="link" data-act="b-ans" data-arg="s">Não sei</button></div>`}
      ${ruleBox(RULE_QUERES)}</div>`;
  }
  function linhas(): string {
    if (P.lx) return linhasEnd();
    const n = marked().length, max = maxLines(), order = P.mo.filter(id => P.marks[id]);
    const card = (l: Law) => {
      const m = P.marks[l.id], full = n >= max && !m;
      return `<div class="lc ${m ? 'on ' + (m === 'F' ? 'must' : 'never') : ''}">${m ? `<span class="rib">Linha vermelha ${order.indexOf(l.id) + 1} · ${m === 'F' ? 'tem de passar' : 'não pode passar'}</span>` : ''}<span class="lth">${themeLabel(l.theme)}${!mine(l) ? ' · de outro tema' : ''}</span>${ownerOf(l) && PARTIES.includes(ownerOf(l)!) ? `<span class="pn-line">Proposta de ${whose(ownerOf(l)!)}</span>` : ''}${lawHead(l, 'line')}${lawNotes(l)}
        <div class="lc-b"><button class="ob must ${m === 'F' ? 'on' : ''}" data-act="mark" data-arg="${esc(l.id)}|F" aria-pressed="${m === 'F'}" ${full ? 'disabled' : ''}>Tem de passar</button><button class="ob never ${m === 'C' ? 'on' : ''}" data-act="mark" data-arg="${esc(l.id)}|C" aria-pressed="${m === 'C'}" ${full ? 'disabled' : ''}>Não pode passar</button></div></div>`;
    };
    return `<div class="dec"><h2 style="font-size:23px">O que é inegociável para ti?</h2>
      ${P.themes.length && P.lines.filter(inBig).length < 3 ? `<p class="small ini-v">${esc(theme1())}: ${P.lines.filter(inBig).length ? 'só ' + P.lines.filter(inBig).length : 'nenhuma'} aqui; as outras são de outros temas.</p>` : ''}
      <div class="slots" aria-live="polite">${Array.from({ length: max }, (_, k) => `<span class="slot ${k < n ? 'f' : ''}">${k + 1}</span>`).join('')}<span>${n} de ${max} marcadas</span></div>
      <div class="lines-live"><p>Às cegas. Quem cruzou, só no fim.</p></div>
      <div class="lgrid">${P.lines.slice(0, 5).map(card).join('')}</div>${P.lines.length > 5 ? `<details class="rule more" data-keep="morelines"><summary>Mais ${P.lines.length - 5} leis (opcional)</summary><div class="lgrid">${P.lines.slice(5).map(card).join('')}</div></details>` : ''}
      <div class="ready"><p><b>${n} de ${max}</b>${n < MIN_LINES ? ` · mínimo ${MIN_LINES}` : ''}</p><button class="btn primary wide" data-act="p-done" ${n >= MIN_LINES ? '' : 'disabled'}>Fechar o capítulo</button></div>${ruleBox(RULE_LINES)}</div>`;
  }
  /** The anonymous name of a party until the masks come off: its number round the map (the order of its spot), with its neutral colour. */
  const numOf = (p: string): number => [...PARTIES].sort((x, y) => P.ang[x] - P.ang[y]).indexOf(p) + 1;
  const anonName = (p: string): string => `Partido ${numOf(p)}`;
  /** «Whose is this?» on every quote, bill and law (owner 17-12-2026): a grey numbered disc and «Partido N»; at the masks «Partido N · PS». The number holds all run. */
  const whose = (p: string): string => `<span class="pn"><i aria-hidden="true">${numOf(p)}</i>${esc(anonName(p))}${P.revealed ? ` · ${esc(p)}` : ''}</span>`;
  /** «Quem saiu, e porquê»: the funnel stage by stage, with the parties that left and the reason. */
  function funnel(extra: Cut[] = []): string {
    let n = PARTIES.length;
    const cuts = [...P.cut, ...extra];
    const rows = (['queres', 'cartas', 'linhas', 'dossie', 'final'] as Ch[]).map(at => {
      const c = cuts.filter(x => x.at === at);
      if (!c.length) return '';
      const from = n; n -= c.length;
      return `<li><span class="fn-s"><b>${STAGE[at]}</b><i>${from} → ${n}</i></span><span class="fn-p">${c.map(x => `<span class="fn-x" style="--c:${colorOf(x.p)}"><i></i><b>${esc(x.p)}</b><small>${esc(x.why)}</small></span>`).join('')}</span></li>`;
    }).join('');
    return rows ? `<ol class="fn">${rows}</ol>` : '<p class="small muted">Ninguém saiu: faltavam respostas para medir.</p>';
  }
  /**
   * The finalists as rows (percurso 10, replacing the «Os nomes» table and the dossier summary's bordered cards): each one's Ponto in its
   * colour, its name, the three proofs as small figures (and the red lines it crossed), and its points big on the right. On the band, no
   * borders: the site's look for information you read, not click (design.md §1.7).
   */
  function finRows(ps: string[], o: { lead?: string | null } = {}): string {
    const sc = total(), dz = said(), wa = want(), lines = marked().length > 0;
    const order = ranked(ps, sc).concat(ps.filter(p => sc[p].pts === null));
    return `<ol class="pt-fr">${order.map((p, k) => {
      const t = sc[p], x = crosses(p), w = wa[p];
      const bits = [
        `<span><small>Dizem</small> ${dz[p].m ? fp(t.diz) : `<small>${programmeOf(p) ? 'sem frases' : 'sem programa'}</small>`}</span>`,
        `<span><small>Propõem</small> ${fp(t.faz)}${w.m ? ` <small>(${w.s} de ${w.m})</small>` : ''}</span>`,
        `<span><small>Votam</small> ${fp(t.vota)}</span>`,
        lines ? `<span class="${x ? 'bad' : ''}"><small>Linhas</small> ${x ? '✕' + x : '0'}</span>` : ''
      ].join('');
      return `<li class="${(o.lead ?? order[0]) === p ? 'top' : ''}" style="--c:${colorOf(p)}"><span class="fr-p" aria-hidden="true"><svg viewBox="0 0 64 62">${face(k === 0 ? 'clap' : '', k)}</svg></span><span class="fr-n"><b>${esc(p)}</b><small>${esc(nameOf(p))}</small><span class="fr-b">${bits}</span></span><span class="fr-t"><b>${fp(t.pts)}</b><small>pontos</small></span></li>`;
    }).join('')}</ol>`;
  }
  /** The furthest candidacy on the map first, the closest last (ties by file order). */
  const revealOrder = (): string[] => { const rk = ranked(); return [...PARTIES.filter(p => !rk.includes(p)), ...[...rk].reverse()]; };
  function revelar(): string {
    if (!P.revealed) {
      const order = revealOrder(), off = order.slice(0, P.rv), last = off[off.length - 1], sc = total();
      const why = last ? `<p class="pt-why" aria-live="polite"><b>${esc(last)}</b> · ${sc[last].pts === null ? 'sem respostas a medir' : fpts(sc[last].pts)} · ${crosses(last) ? `cruzou ${crosses(last)} ${crosses(last) === 1 ? 'linha' : 'linhas'}` : 'não cruzou nenhuma linha'}</p>` : '';
      // Percurso 10: one bet, then the masks fall on their own (furthest first, ~0.65 s each; a tap skips), then one pause on the named map.
      const all = P.rv >= order.length;
      const bet = P.rv === 0 ? `<div class="pt-bet"><p><b>Aposta:</b> quem é a ★?</p><div class="choice" role="group" aria-label="A tua aposta">${PARTIES.map(p => `<button type="button" class="${P.bet === p ? 'on' : ''}" data-act="bet" data-arg="${esc(p)}" aria-pressed="${P.bet === p}"><i style="background:${colorOf(p)};border-radius:50%"></i>${esc(p)}</button>`).join('')}</div><p class="small muted">Só por gosto: não conta.</p></div>`
        : !all && P.bet ? `<p class="pt-take">A tua aposta: <b>${esc(P.bet)}</b></p>` : '';
      const head = P.rv === 0 ? 'Quem é quem?' : all ? 'Os teus pontos, com nome.' : 'Caem as máscaras…';
      const go = P.rv === 0 ? `<button class="btn primary wide" data-act="unmask-play">Tirar as máscaras</button>`
        : all ? `${betLine()}<button class="btn primary wide" data-act="unmask">Ver os finalistas</button>`
        : '<button class="link" data-act="unmask-all">Saltar</button>';
      return `<div class="dec pt-rev"><p class="dec-k">Ato ${actOf(P.ch)} · Caem as máscaras</p><h2>${head}</h2>${radar({ named: false, big: true, unmasked: off, newest: last, quiet: P.rv > 0 })}${all ? '' : why}${bet}${go}</div>`;
    }
    const n = P.fin.length;
    return `<div class="dec pt-rev"><p class="dec-k">Ato ${actOf(P.ch)} · Os finalistas</p><h2>${n === 1 ? `Chegou ao fim ${list(P.fin)}` : `Chegaram ao fim ${list(P.fin)}`}</h2>
      <p class="pt-lede">${n > 1 ? 'Ainda pode mudar.' : ''}</p>
      ${finRows(P.fin)}
      <details class="pt-fold" data-keep="saiu"><summary>Quem saiu, e porquê</summary>${funnel()}</details>
      <button class="btn primary wide" data-act="dos-in">Abrir o dossiê: começa ${esc(P.fin[0])}</button>${ruleBox(RULE_FUNIL + ' ' + RULE_POOL)}</div>`;
  }
  /** The reader's bet against the map's closest of everyone in play (the same ranking as the result). Empty when there was no bet. */
  /**
   * The bet on the ★ when the masks came off. On the result screen (`atEnd`) it says what it was and when, so it never reads as a second
   * result (playtest 14-12-2026: «✕ PS. ★ L» under «Empate honesto PAN e JPP» looked like a contradiction).
   */
  function betLine(atEnd = false): string {
    if (!P.bet || !P.betTop) return '';
    const top = P.betTop;
    if (atEnd) return top === P.bet ? `<p class="pt-betres ok"><b>A tua aposta, ao tirar as máscaras:</b> ${esc(P.bet)}. ✓ Acertaste: era o mais perto nesse momento.</p>`
      : `<p class="pt-betres"><b>A tua aposta, ao tirar as máscaras:</b> ${esc(P.bet)}. ✕ Nesse momento, o mais perto era ${esc(top)}.</p>`;
    return top === P.bet ? `<p class="pt-betres ok"><b>✓ Acertaste:</b> apostaste ${esc(P.bet)} e é o mais perto.</p>`
      : `<p class="pt-betres"><b>Apostaste ${esc(P.bet)}</b>, mas o mais perto é ${esc(top)}.</p>`;
  }
  /** The proposals and the votes against that the dossier shows for one party, in the reader's themes. */
  function dossierOf(p: string) {
    const { items, inThemes } = dos.proposalsFor(ALL, p, mine);
    return { items, inThemes, against: dos.spreadPick(dos.votedAgainst(ALL, p, mine), dos.SHOWN), t: dos.tally(inThemes), co: dos.companyOf(ALL, p, PARTIES, mine), gv: dos.governoSupport(ALL, p, mine) };
  }
  const dossierLaws = (): Law[] => { const p = P.fin[Math.min(P.dtab, P.fin.length - 1)]; return p ? dossierItems(p).map(i => i.law) : []; };
  const outLabel = (l: Law): string => { const o = dos.outcomeOf(l); return o === 'lei' ? 'Virou lei' : o === 'caiu' ? (l.stage.includes('final') ? 'Chumbada na votação final' : 'Chumbada na primeira votação') : `Em curso: ${l.stage || 'passou à fase seguinte'}`; };
  /** A law in the dossier. `fate: false` hides what happened to it and who voted against, until the reader has said if they wanted it. */
  const lawCard = (l: Law, o: { react?: boolean; other?: boolean; by?: boolean; secret?: boolean; note?: string; fate?: boolean }): string => {
    const oc = dos.outcomeOf(l), r = P.dos[l.id], show = o.fate !== false, blk = o.secret || !show ? [] : dos.againstIt(l, GROUPS);
    return `<article class="dl"><div class="dl-top">${show ? `<span class="dl-out o-${oc}">${esc(outLabel(l))}</span>` : ''}<span class="dl-d">${dateNum(l.date)}</span>${o.other ? '<span class="dl-ot">outro tema</span>' : ''}${o.note ?? ''}</div>
      ${o.by ? `<p class="dl-by">Proposta de ${l.auth.split(', ').map(a => GROUPS.includes(a) ? chip(a) : `<span class="chip">${esc(a)}</span>`).join(' ')}</p>` : ''}
      ${lawHead(l, 'line', true)}
      ${blk.length ? `<p class="dl-bl">Votaram contra: ${chips(blk)}</p>` : ''}
      ${o.react ? `<div class="dl-b"><button type="button" class="ob must ${r === 'y' ? 'on' : ''}" data-act="dos" data-arg="${esc(l.id)}|y" aria-pressed="${r === 'y'}">Sim, queria</button><button type="button" class="ob never ${r === 'n' ? 'on' : ''}" data-act="dos" data-arg="${esc(l.id)}|n" aria-pressed="${r === 'n'}">Não queria</button></div>` : ''}</article>`;
  };
  /** «O dossiê», one finalist at a time: what it did in the reader's themes, then its proposals one by one («quero» / «não quero»), then who stays. */
  function dossie(): string {
    if (!P.dosIn) return revelar();
    const fin = P.fin, i = Math.min(P.dtab, fin.length - 1), p = fin[i], items = dossierItems(p), sc = total();
    const step = `<ol class="dstep" aria-label="Finalistas">${fin.map((q, k) => `<li><button type="button" class="ds ${!P.dsum && k === i ? 'on' : ''} ${dosDone(q) ? 'ok' : ''}" data-act="dj-go" data-arg="${k}" style="--c:${colorOf(q)}" ${!P.dsum && k === i ? 'aria-current="step"' : ''}><i></i>${esc(q)}${dosDone(q) ? ' ✓' : ''}</button></li>`).join('')}<li><button type="button" class="ds ${P.dsum ? 'on' : ''}" data-act="dj-go" data-arg="sum" ${dossierReady() ? '' : 'disabled'}>Resultado</button></li></ol>`;
    if (P.dsum) {
      // The same points the map and the result use (every answer so far), never a second count.
      const rk = ranked(fin, sc), two = fin.length > 1 ? rk.slice(0, 2) : [];
      // A tie for the second place is said out loud (the panel: PAN on the same points as L, and nothing said why L went).
      // The reason is the real tie-break (rules.duoOf: points, then answers that counted, then the list order), never a guess (playtest 14-12-2026).
      const n1 = sc[rk[1]]?.n ?? 0, n2 = rk[2] ? sc[rk[2]]?.n ?? 0 : 0;
      const tie3 = rk[2] && sc[rk[2]].pts === sc[rk[1]].pts ? ` Empate com ${esc(rk[2])} em pontos: vai ${esc(rk[1])}, ${n1 !== n2 ? `com mais respostas que contaram (${n1} contra ${n2})` : 'pela ordem da lista (mesmos pontos e mesmas respostas)'}.` : '';
      return `<div class="dec pt-dos">${step}<p class="dec-k">O dossiê · resumo</p><h2>${two.length ? `${esc(two[0])} e ${esc(two[1])} vão ao debate` : 'Os pontos, depois do dossiê'}</h2>${finRows(fin)}<p class="pt-take">${fin.length > 1 ? `O resultado sai de um dos dois.${tie3}` : ''}</p>
        <button class="btn primary wide" data-act="p-done">${fin.length > 1 ? 'Ir para a final' : 'Ver o resultado'}</button><button class="link" data-act="dj-back">Voltar</button>${ruleBox(RULE_DOSSIE)}</div>`;
    }
    const d = dossierOf(p), t = sc[p], x = crosses(p), st = d.t, nT = d.inThemes.length;
    const tile = (n: number, l: string, c: string) => `<div class="dstat ${c}"><b>${n}</b><span>${l}</span></div>`;
    const stats = nT ? `<div class="dstats">${tile(nT, nT === 1 ? 'proposta' : 'propostas', '')}${tile(st.lei, st.lei === 1 ? 'virou lei' : 'viraram lei', 'g')}${tile(st.caiu, st.caiu === 1 ? 'chumbada' : 'chumbadas', 'r')}${st.curso ? tile(st.curso, 'em curso', 'm') : ''}</div>` : '<p class="dos-sum">Não apresentou nenhuma proposta de lei nos teus temas nesta legislatura.</p>';
    const gs = S.GROUPS_OF(p), seats = gs.reduce((n, g) => n + (S.SEATS[g] ?? 0), 0), isGov = S.GOV_UNIT === p;
    const seatLine = seats ? `<p class="dh-s">${pl(seats, 'deputado', 'deputados')}${gs.length > 1 ? ' · ' + gs.map(g => `${esc(g)} ${S.SEATS[g] ?? 0}`).join(', ') : ''}</p>` : '';
    const rej = Math.round(100 * ALL.filter(l => l.res === 'Rejeitado').length / Math.max(1, ALL.length));
    const firstRej = fin.findIndex(q => dossierOf(q).t.caiu > 0) === i && st.caiu > 0 && !isGov;
    const govN = ALL.filter(l => dos.authorsOf(l).includes('Governo') && mine(l)).length;
    const c0 = d.co.close[0], far = d.co.far;
    const how = [c0 ? `Quem vota mais como ${esc(p)}, nos teus temas: ${chip(c0.p)} <b>${c0.pct}%</b> das vezes.${far ? ` Quem menos: ${chip(far.p)} <b>${far.pct}%</b>.` : ''}` : '', isGov ? (govN ? `É a candidatura que forma o Governo: <b>${govN}</b> ${govN === 1 ? 'proposta' : 'propostas'} do Governo nestes temas.` : '') : d.gv.n ? `Das propostas do Governo nestes temas, votou a favor de <b>${d.gv.yes} em ${d.gv.n}</b>.` : ''].filter(Boolean).map(s => `<p>${s}</p>`).join('');
    // One proposal at a time, like act 3 (the panel of 2026-11-23: the list of 8 cards read as a mess): «querias?», then its stamp and
    // what it moved; «não sei» passes it. Everything else about the finalist waits behind «Mais sobre».
    const k = P.dj < 0 ? firstOpen(p) : Math.min(P.dj, items.length), go = i + 1 < fin.length ? `Seguir para ${esc(fin[i + 1])}` : 'Ver os pontos';
    const facts = nT ? `${pl(nT, 'proposta', 'propostas')} nos teus temas · ${st.lei} ${st.lei === 1 ? 'virou' : 'viraram'} lei · ${st.caiu} ${st.caiu === 1 ? 'chumbada' : 'chumbadas'}` : 'Nenhuma proposta de lei nos teus temas nesta legislatura';
    const head = `<section class="dhero dh-1" style="--c:${colorOf(p)}"><p class="dh-k">Finalista ${i + 1} de ${fin.length}</p><h2>${esc(p)} <small class="dh-n">${esc(nameOf(p))}</small></h2>
      <p class="dh-f">${facts}</p><p class="dh-f"><b>${fp(t.pts)}</b> pontos${marked().length ? ` · ${x ? `<span class="bad">cruzou ${pl(x, 'linha tua', 'linhas tuas')}</span>` : 'não cruzou as tuas linhas'}` : ''}</p></section>`;
    const more = `<details class="pt-fold" data-keep="dmais"><summary>Mais sobre ${esc(p)}</summary><div class="pt-fold-b">${seatLine}<h3 class="dos-t">O que fez nos teus temas</h3>${stats}${x ? crossedList(p) : ''}${firstRej ? `<p class="small muted">Neste Parlamento, ${rej}% das propostas foram chumbadas.</p>` : ''}${how ? `<h3 class="dos-t">Como vota</h3><div class="dhow">${how}</div>` : ''}${promisesSec(p)}</div></details>`;
    let body: string;
    if (!items.length) body = `<p class="pt-next">Sem propostas novas.</p>${caseFile(p)}<button class="btn primary wide" data-act="dj-next">${go}</button>`;
    else if (k >= items.length) {
      const yes = items.filter(it => P.dos[it.law.id] === 'y').length, said = items.filter(it => P.dos[it.law.id]).length;
      body = `<p class="pt-next">Querias <b>${yes} de ${said}</b>${said < items.length ? ` · ${items.length - said} sem resposta` : ''}</p>${caseFile(p)}<button class="btn primary wide" data-act="dj-next">${go}</button>`;
    } else {
      const l = items[k].law, v = P.dos[l.id], last = k + 1 >= items.length, blk = dos.againstIt(l, GROUPS);
      const stamp = P.drev && v ? `<div class="bl-rev" aria-live="polite"><span class="bl-stamp o-${dos.outcomeOf(l)}">${esc(outLabel(l))}</span>
        <p class="small">${blk.length ? `Votaram contra: ${chips(blk)}` : 'Ninguém votou contra.'}</p>${movesLine(movesOfLaw(l, v === 'y'), l, true)}</div>`
        : P.drev ? '<div class="bl-rev" aria-live="polite"><p class="small">Não sei: não conta.</p></div>' : '';
      body = `<div class="q-top"><b>Proposta ${k + 1} de ${items.length}</b>${S.dots(items.length, k, P.drev)}</div>
        <p class="duel-q">Querias que isto passasse?</p>
        <div class="duel bl-card ${v === 'y' ? 'won' : ''}"><span class="q-theme">${themeLabel(l.theme)}</span>${lawHead(l, 'duel')}<p class="q-date">Proposta de ${esc(p)} · ${dateNum(l.date)}</p></div>
        ${stamp}
        ${P.drev ? `<button class="btn primary wide" data-act="dk-next">${last ? go : 'Próxima proposta'}</button>`
          : `<div class="ans bl-ans"><button class="btn" data-act="dos" data-arg="${esc(l.id)}|n">Não queria</button><button class="btn primary" data-act="dos" data-arg="${esc(l.id)}|y">Queria</button></div><div class="ans-row"><button class="link" data-act="dos-s" data-arg="${esc(l.id)}">Não sei</button></div>`}`;
    }
    return `<div class="dec pt-dos bl">${step}${head}${body}${more}${i > 0 && !P.drev ? '<button class="link" data-act="dj-back">Voltar ao finalista anterior</button>' : ''}${ruleBox(RULE_DOSSIE)}</div>`;
  }
  /**
   * The proposals already answered, as a list to look back at (percurso 10: once every card was answered the dossier showed only a count).
   * One row each: what the reader said, the plain title, and what happened to it in Parliament.
   */
  function seenList(laws: Law[]): string {
    if (!laws.length) return '';
    const said = (id: string) => P.dos[id] === 'y' ? ['y', 'Querias'] : P.dos[id] === 'n' ? ['n', 'Não querias'] : ['s', 'Não sei'];
    return `<ol class="pt-seen">${laws.map(l => { const [c, t] = said(l.id), o = dos.outcomeOf(l);
      return `<li><span class="ps-a ${c}">${t}</span><span class="ps-t">${esc(S.plainOf(l) ?? l.title.trim())}</span><span class="dl-out o-${o}">${esc(o === 'lei' ? 'Virou lei' : o === 'caiu' ? 'Chumbada' : 'Em curso')}</span></li>`; }).join('')}</ol>`;
  }
  /**
   * «O processo de X» (percurso 10, the owner: "this is a dossier, an analysis: add investigation"): every piece of this party the reader
   * met on the way, stamped for or against them. Disse (its act 1 quotes: ★ for, ✕ against, read), Propôs (its bills of act 2 and the
   * dossier: wanted or not, and what happened), Votou (the act 3 cards: voted as you or not), the red lines it crossed. Facts of this
   * journey only; nothing new is scored here.
   */
  function caseFile(p: string): string {
    type Ev = { ok: 1 | 0 | -1; t: string; m: string };
    const outW = (l: Law) => { const o = dos.outcomeOf(l); return o === 'lei' ? 'virou lei' : o === 'caiu' ? 'chumbada' : 'em curso'; };
    const diz: Ev[] = rounds().flatMap(r => { const q = r.quotes[p]; if (!q) return []; const pk = P.pk[r.topic.id] ?? {};
      const mk = pm.markOf(pk, q.id);
      return [{ ok: mk, t: `«${q.q}»`, m: `${mk === 1 ? 'assinavas' : mk === -1 ? 'nunca assinavas' : 'leste'} · pág. ${q.page}` } as Ev]; });
    const bills = [...P.bills.map(b => b.law).filter(l => ownerOf(l) === p), ...dossierItems(p).map(i => i.law)].filter((l, i, a) => a.indexOf(l) === i);
    const faz: Ev[] = bills.flatMap(l => { const v = P.dos[l.id]; return v ? [{ ok: v === 'y' ? 1 : -1, t: S.plainOf(l) ?? l.title.trim(), m: `${v === 'y' ? 'querias' : 'não querias'} · ${outW(l)}` } as Ev] : []; });
    const vota: Ev[] = P.ans.filter(Boolean).flatMap(x => { const w = cardWant(x.a), pos = posU(x.law, p); if (w === null || !pos) return [];
      return [{ ok: pos === 'A' ? 0 : (pos === 'F') === w ? 1 : -1, t: S.plainOf(x.law) ?? x.law.title.trim(), m: `disseste ${ANS_LABEL[x.a].toLowerCase()} · ${esc(p)} votou ${pos === 'F' ? 'a favor' : pos === 'C' ? 'contra' : 'abstenção'}` } as Ev]; });
    const lines: Ev[] = markedLines().filter(x => scoring.crossShare(x.mark, x.law, p) > 0).map(x => ({ ok: -1 as const, t: S.plainOf(x.law) ?? x.law.title.trim(), m: `a tua linha vermelha: ${x.mark === 'F' ? 'tem de passar' : 'não pode passar'} · votou ao contrário` }));
    const all = [...diz, ...faz, ...vota, ...lines], pro = all.filter(e => e.ok > 0).length, con = all.filter(e => e.ok < 0).length;
    const grp = (key: string, t: string, none: string, xs: Ev[]) => !xs.length ? `<p class="case-none"><b>${t}</b> ${none}</p>`
      : `<details class="case-g" data-keep="case-${key}-${esc(p)}"><summary><b>${t}</b><span class="case-n"><em class="ok">${xs.filter(e => e.ok > 0).length} a favor</em><em class="no">${xs.filter(e => e.ok < 0).length} contra</em></span></summary><ul>${xs.map(e => `<li class="${e.ok > 0 ? 'ok' : e.ok < 0 ? 'no' : 'eq'}"><i aria-hidden="true">${e.ok > 0 ? '✓' : e.ok < 0 ? '✕' : '·'}</i><span>${esc(e.t)}<small>${e.m}</small></span></li>`).join('')}</ul></details>`;
    return `<section class="case" aria-label="O processo de ${esc(p)}"><div class="case-h"><h3>O processo de ${esc(p)}</h3><p class="case-t"><span class="ok"><b>${pro}</b> a teu favor</span><span class="no"><b>${con}</b> contra ti</span></p></div>
      ${grp('diz', 'Dizem', programmeOf(p) ? 'nada nos teus temas, nas frases que leste' : 'não publicou programa', diz)}${grp('faz', 'Propõem', 'nada que tenhas respondido', faz)}${grp('vota', 'Votou', 'sem posição nas tuas cartas', vota)}${lines.length ? grp('linhas', 'Linhas vermelhas', '', lines) : ''}</section>`;
  }
  /** The first of a finalist's proposals not answered nor passed yet (its count when all are done). */
  function firstOpen(p: string): number { const it = dossierItems(p), k = it.findIndex(x => !P.dos[x.law.id] && !P.dskip.includes(x.law.id)); return k < 0 ? it.length : k; }
  /** Frente a frente's three proofs over every one of its screens: the one on screen lit, those done ticked, one with nothing to play struck. */
  const ffSteps = (): string => `<ol class="pt-ff" aria-label="As duas partes do debate">${['O que dizem', 'Como votam'].map((t, i) => { const k = i ? 2 : 0, none = k === 0 ? !P.fds.length : !P.fq.length; return `<li class="${P.ff === k ? 'now' : P.ff > k ? 'done' : ''} ${none ? 'none' : ''}">${P.ff > k && !none ? '✓ ' : ''}${t}</li>`; }).join('')}</ol>`;
  /** «Diz» of Frente a frente: their two quotes on one topic, no names, in an order fixed by the journey (not by who leads). */
  function finalDiz(board: string): string {
    const r = P.fds[P.fdi], [a, b] = P.duo, order = (P.t0 + P.fdi) % 2 ? [b, a] : [a, b], pick = pm.starsOf(P.fdps[P.fdi])[0];
    const owner = pick ? order.find(p => r.quotes[p]?.id === pick) ?? null : null;
    const opts = order.map((p, k) => {
      const q = r.quotes[p]!, on = pick === q.id, off = !!pick && !on;
      const ponto = `<span class="pm-p pm-n"><i aria-hidden="true" ${P.frev ? `style="background:${colorOf(p)}"` : ''}>${numOf(p)}</i></span>`; void on; void off; void k;
      return `<button type="button" class="pm-b ${on ? 'on' : ''} ${off ? 'x' : ''}" data-act="ff-diz" data-arg="${esc(q.id)}" ${P.frev ? 'disabled' : ''} aria-pressed="${on}">${ponto}<span class="pm-t"><q>${esc(q.q)}</q><small>${P.frev ? `${esc(p)} · pág. ${q.page}` : `Frase ${'AB'[k]}`}</small></span><i class="pm-ck" aria-hidden="true">${on ? '★' : ''}</i></button>`;
    }).join('');
    const sub = THEME_SUBS.find(x => x.key === r.theme)?.label ?? '';
    const rev = P.frev ? `<div class="bl-rev" aria-live="polite"><p class="bl-who"><span>${owner ? `Era de <b>${esc(owner)}</b>.` : 'Nenhuma: não conta.'}</span></p>${owner ? movesLine(pp.quoteMoves(u => r.quotes[u]?.id ?? null, P.fdps[P.fdi], P.duo), null, true) : ''}${leadLine()}</div>` : '';
    return `<div class="dec pm ff-diz">${board}<div class="q-top"><b>O debate · o que dizem · ${P.fdi + 1} de ${P.fds.length}</b>${S.dots(P.fds.length, P.fdi, P.frev)}</div><p class="dec-k">${esc(sub)}</p><h2>${esc(r.topic.label)}</h2>
      <p class="pm-ask" aria-live="polite"><b>Com qual das duas estás?</b></p>
      <div class="pm-list">${opts}</div>${rev}
      ${P.frev ? '<button class="btn primary wide" data-act="ff-next">Seguinte</button>' : '<button class="link" data-act="ff-diz" data-arg="none">Não assinava nenhuma</button>'}${ruleBox(RULE_FINAL)}</div>`;
  }
  /** «Faz» of Frente a frente: one bill of each, the author hidden until the answer; then the stamp and how the other one voted. */
  function finalFaz(board: string): string {
    const fb = P.fbs[P.fbi], l = fb.law, v = P.bv[l.id], oc = dos.outcomeOf(l), other = P.duo.find(p => p !== fb.c) ?? '';
    const ov = S.GROUPS_OF(other).map(g => dos.one(l.pos[g])).find(Boolean);
    const fate = v === 's' ? '' : oc === 'curso' ? 'Ainda está a caminho.' : v === 'y' ? (oc === 'lei' ? 'Querias, e passou.' : 'Querias, e chumbaram-na.') : (oc === 'lei' ? 'Não querias, e passou.' : 'Não querias, e chumbou.');
    const rev = P.frev ? `<div class="bl-rev" aria-live="polite"><span class="bl-stamp o-${oc}">${esc(outLabel(l))}</span>
      <p class="bl-who"><span>Era de <b>${esc(fb.c)}</b>. ${fate}</span></p>
      <p class="small">${ov ? `${esc(other)} votou ${ov === 'F' ? 'a favor' : ov === 'C' ? 'contra' : 'abstenção'}.` : `${esc(other)} não tem voto registado nesta proposta.`}</p>${v === 'y' || v === 'n' ? movesLine(movesOfLaw(l, v === 'y', 1, P.duo), l, true) : ''}${leadLine()}</div>` : '';
    return `<div class="dec bl ff-faz">${board}<div class="q-top"><b>Faz · proposta ${P.fbi + 1} de ${P.fbs.length}</b>${S.dots(P.fbs.length, P.fbi, P.frev)}</div>
      <p class="duel-q">Querias que isto passasse?</p>
      <div class="duel bl-card ${v === 'y' ? 'won' : ''}"><span class="q-theme">${themeLabel(l.theme)}${!mine(l) ? ' · Outro tema' : ''}</span>
        ${lawHead(l, 'duel')}
        <p class="q-date">Proposta de lei · ${dateNum(l.date)} · de ${esc(P.duo[0])} ou de ${esc(P.duo[1])}</p></div>
      ${rev}
      ${P.frev ? '<button class="btn primary wide" data-act="ff-next">Seguinte</button>'
        : `<div class="ans bl-ans"><button class="btn" data-act="ff-bill" data-arg="n">Não queria</button><button class="btn primary" data-act="ff-bill" data-arg="y">Queria</button></div><div class="ans-row"><button class="link" data-act="ff-bill" data-arg="s">Não sei</button></div>`}
      ${ruleBox(RULE_FINAL)}</div>`;
  }
  function final(): string {
    // The showdown: the two on the scoreboard with the same points as the map, live, over each of the three proofs (RULE_FINAL).
    const two = P.duo.length ? P.duo : P.fin, sc = total();
    // Percurso 10: a face-off, the two Pontos in their colours facing each other, the live points under each; the leader claps.
    if (ffEnd) return finalEnd();
    const lead = leadNow();
    const board = `<div class="ff-board" role="group" aria-label="${two.map(p => `${esc(p)} ${fp(sc[p].pts)}`).join(' contra ')}">${two.map((p, k) => `${k ? '<span class="ff-vs" aria-hidden="true">vs</span>' : ''}<div class="ff-side ${k ? 'r' : 'l'} ${lead === p ? 'lead' : ''}" style="--c:${colorOf(p)}"><span class="ff-p" aria-hidden="true"><svg viewBox="0 0 64 62">${face(lead === p ? 'clap' : '', k)}</svg></span><b>${esc(p)}</b><span class="ff-s">${fp(sc[p].pts)}</span></div>`).join('')}</div>${ffSteps()}`;
    if (P.ff === 0 && P.fds[P.fdi]) return finalDiz(board);
    if (P.ff === 1 && P.fbs[P.fbi]) return finalFaz(board);
    const law = P.fq[P.i], a = P.fans[P.i], n = P.fans.slice(0, P.i).filter(x => x !== 'skip').length;
    if (!law) return `<div class="dec">${board}<p class="muted">Não há mais leis em que tenham votado diferente.</p><button class="btn primary wide" data-act="p-done">Ver o resultado</button></div>`;
    const w = cardWant(a as FinalAns), say = a === 'skip' ? 'Não sei: não conta.' : w === null ? 'Abstenção: não mexe em ninguém.' : `<span>Pontos desta carta:</span>${movesLine(movesOfLaw(law, w, 1, P.duo), law, true)}`;
    if (!P.rev) {
      // «O debate», the votes: the two parties by name, side by side, and the reader sides with one (their answer on the law is that party's vote).
      const side = (p: string): string => { const v = posU(law, p); return `<button type="button" class="deb-side" style="--c:${colorOf(p)}" data-act="ans" data-arg="${v ?? 'skip'}"><i class="deb-p" aria-hidden="true"></i><b>Com ${esc(p)}</b><small>${v === 'F' ? 'votou a favor' : v === 'C' ? 'votou contra' : 'absteve-se'}</small></button>`; };
      return `<div class="dec deb">${board}<div class="q-top"><b>${P.i >= rules.N_FRENTE ? `Desempate · lei ${P.i - rules.N_FRENTE + 1} de ${rules.N_TIEBREAK}` : `O debate · como votaram · ${n + 1} de ${rules.N_FRENTE}`}</b>${S.dots(Math.max(rules.N_FRENTE, P.fq.length), P.i, false)}</div>
        <p class="duel-q">Com quem estás nesta lei?</p>
        <div class="duel bl-card"><span class="q-theme">${themeLabel(law.theme)}${!mine(law) ? ' · Outro tema' : ''}</span>${lawHead(law, 'duel')}</div>
        <div class="deb-sides">${P.duo.map(side).join('')}</div>
        <div class="ans-row"><button class="link" data-act="ans" data-arg="skip">Nenhum dos dois / não sei</button></div>${ruleBox(RULE_FINAL)}</div>`;
    }
    return `<div class="swp">${board}
      <div class="q-top"><b>${P.i >= rules.N_FRENTE ? `Desempate · carta ${P.i - rules.N_FRENTE + 1} de ${rules.N_TIEBREAK}` : `Vota · carta ${n + 1} de ${rules.N_FRENTE}${P.i > 0 && P.fans[P.i - 1] === 'skip' ? ' · no lugar da que não contou' : ''}`}</b>${S.dots(Math.max(rules.N_FRENTE, P.fq.length), P.i, P.rev)}</div>
      ${swipeCard(law, { rev: P.rev, justRev: P.justRev, back: P.rev ? backFace(law, { a: a as Ans }, say + leadLine(), P.fin, true, PARTIES) : '', other: !mine(law), secret: true, plain: true })}
      ${cardFoot({ rev: P.rev, next: 'Seguinte' })}${ruleBox(RULE_FINAL)}</div>`;
  }
  /**
   * «As três provas»: the result and its closest rival side by side on Diz, Faz and Vota (and the red lines), with the counts under each
   * number. One sentence on top says how many proofs the result won: the reader sees the decision is made of their own answers.
   */
  function provas(who: string[]): string {
    const sc = total(), dz = said(), wa = want(), lines = marked().length > 0, all = [...P.ans, ...finalAnswered()];
    const cols = [...who, ...ranked(P.fin, sc).filter(p => !who.includes(p))].slice(0, 2);
    if (!cols.length) return '';
    // Each proof's points, and whether the candidacy was measured on it at all (a quote shown, a bill of its own answered, a card with its position).
    const measured = (k: pp.Proof, p: string): boolean => k === 'diz' ? dz[p].m > 0 : k === 'faz' ? fazEntries().some(e => e.moves[p] !== null && e.moves[p] !== undefined) : votaEntries().some(e => e.moves[p] !== null && e.moves[p] !== undefined);
    const parts: { k: pp.Proof; t: string; sub: (p: string) => string }[] = [
      { k: 'diz', t: 'O que dizem', sub: p => dz[p].m ? pl(dz[p].m / 2, 'frase', 'frases') : programmeOf(p) ? 'sem frases aqui' : 'sem programa' },
      { k: 'faz', t: 'O que propõem', sub: p => wa[p].m ? `querias ${wa[p].s} de ${wa[p].m} suas` : 'só os votos' },
      { k: 'vota', t: 'Como votam', sub: p => { const c = scoring.provaCounts(p, all); return `igual em ${c.m} de ${c.n}`; } }
    ];
    const val = (k: pp.Proof, p: string): number | null => measured(k, p) ? sc[p][k] : null;
    // A proof is «won» only when both columns were measured on it: beating someone who was not measured is not a win.
    const lead = (k: pp.Proof): string | null => { if (cols.some(p => val(k, p) === null)) return null; const r = [...cols].sort((a, b) => (val(k, b) ?? 0) - (val(k, a) ?? 0)); return r.length === 1 || (val(k, r[0]) ?? 0) - (val(k, r[1]) ?? 0) > rules.CLOSE_POINTS ? r[0] : null; };
    const w = who.length === 1 ? who[0] : null, won = w ? parts.filter(x => lead(x.k) === w) : [], lost = w ? parts.filter(x => lead(x.k) && lead(x.k) !== w) : [], even = parts.filter(x => !lead(x.k) && cols.every(p => val(x.k, p) !== null));
    // Said out loud when the result stands on fewer proofs: a candidacy that wrote nothing here neither gains nor loses on it, but the reader must know what its points are made of.
    const gap = w ? parts.filter(x => val(x.k, w) === null) : [], why = (x: typeof parts[number]) => x.k === 'diz' ? (programmeOf(w!) ? 'sem frases nos teus temas' : 'sem programa') : x.k === 'faz' ? 'sem propostas nos teus temas' : 'sem cartas';
    const thin = w && gap.length ? ` <span class="pv-thin">Sem ${list(gap.map(x => `${x.t} (${why(x)})`))}.</span>` : '';
    const say0 = !w || cols.length < 2 ? '' : won.length === 3 ? `<b>${esc(w)} ganhou as três provas.</b>`
      : `<b>${esc(w)} ganhou ${won.length ? `em ${list(won.map(x => x.t))}` : 'em nenhuma prova sozinho'}</b>${lost.length ? `; ${esc(cols[1])} ganhou em ${list(lost.map(x => x.t))}` : ''}${even.length ? `; empataram em ${list(even.map(x => x.t))}` : ''}.`;
    const say = say0 + thin;
    // The bar: the proof's points against the biggest absolute value on the table, so a negative score shows as an empty bar, never a full one.
    const top = Math.max(1, ...parts.flatMap(x => cols.map(p => Math.abs(val(x.k, p) ?? 0))));
    const cell = (x: typeof parts[number], p: string) => { const v = val(x.k, p); return `<span class="pv-c ${lead(x.k) === p ? 'win' : ''}"><b>${fp(v)}</b><span class="pv-bar"><i style="width:${v !== null && v > 0 ? Math.round(100 * v / top) : 0}%;background:${colorOf(p)}"></i></span><small>${esc(x.sub(p))}</small></span>`; };
    const rows = parts.map(x => `<span class="pv-l">${x.t}</span>${cols.map(p => cell(x, p)).join('')}`).join('')
      + (lines ? `<span class="pv-l">Linhas</span>${cols.map(p => { const c = crosses(p); return `<span class="pv-c ${c ? 'bad' : ''}"><b>${c ? '✕ ' + c : '0'}</b><small>${c ? 'cruzadas' : 'nenhuma cruzada'}</small></span>`; }).join('')}` : '')
      + `<span class="pv-l pv-t">Pontos</span>${cols.map(p => `<span class="pv-c pv-t"><b>${fp(sc[p].pts)}</b></span>`).join('')}`;
    return `<section class="bw pv"><h3>As três provas</h3>${say ? `<p class="pv-say">${say}</p>` : ''}
      <div class="pv-g" style="--n:${cols.length}"><span></span>${cols.map(p => `<span class="pv-h" style="--c:${colorOf(p)}"><i></i><b>${esc(p)}</b></span>`).join('')}${rows}</div></section>`;
  }
  /** «E fora da tua lista?»: with a chosen field, the parties left out measured on the same cards with the same points (the cards hold every party's vote). Honest about a better match outside. */
  function outsiders(who: string[]): string {
    if (PARTIES.length === S.UNITS_ALL.length || !who.length) return '';
    const out = S.UNITS_ALL.filter(u => !PARTIES.includes(u)), units = [...out, who[0]];
    const sc = pp.ledger(votaEntries([...P.ans.filter(Boolean), ...finalAnswered()], units), units), mine = sc[who[0]].pts ?? 0;
    const best = out.filter(u => sc[u].pts !== null).sort((a, b) => (sc[b].pts ?? 0) - (sc[a].pts ?? 0))[0];
    if (!best) return '';
    const ahead = (sc[best].pts ?? 0) > mine;
    return `<section class="bw pt-out ${ahead ? 'ahead' : ''}"><h3>E fora da tua lista?</h3><p><b>${esc(best)}</b> ${fpts(sc[best].pts)} · ${esc(who[0])} ${fpts(sc[who[0]].pts)}${ahead ? ' · <b>ficou à frente</b>: joga com todos.' : ''}</p></section>`;
  }
  /**
   * «Com quem vota»: in the reader's themes, the two candidacies that vote most like the result and the one that votes least like it
   * (dos.companyOf, at least 5 laws in common). Votes cast, said as such: never a coalition the page predicts.
   */
  function companySec(who: string[]): string {
    const one = (p: string): string => {
      const co = dos.companyOf(ALL, p, S.UNITS_ALL, mine);
      if (!co.close.length) return '';
      const it = (x: { p: string; pct: number; n: number }) => `${chip(x.p)} <b>${x.pct}%</b> <small>em ${x.n} votações</small>`;
      return `<p><b>${esc(p)}</b> · mais: ${co.close.map(it).join(' · ')}${co.far ? ` · menos: ${it(co.far)}` : ''}</p>`;
    };
    const body = who.map(one).join('');
    return body ? `<section class="bw pt-co"><h3>Com quem vota ${list(who)}</h3>${body}<p class="small muted">Como votaram, não um acordo.</p></section>` : '';
  }
  /** «O teu voto no teu círculo» (act 8): how many of the district's deputies each finalist has today. A fact, never advice on how to vote. */
  function circleSec(): string {
    const dist = S.district(), deps = S.deputiesLoaded();
    if (!deps || !dist || P.fin.length < 2) return '';
    const row = cand.seatRow(deps, dist, GROUPS), n = deps.filter(x => x.district === dist).length;
    const of = (p: string): number => row.filter(x => S.GROUPS_OF(p).includes(x.party)).reduce((t, x) => t + x.n, 0);
    const fin = [...ranked(P.fin), ...P.fin.filter(p => !ranked(P.fin).includes(p))];
    return `<section class="dos-s pt-circ"><h3>O teu voto no teu círculo</h3><p class="dos-sum">${esc(dist)}: ${pl(n, 'deputado', 'deputados')} · ${fin.map(p => `<b>${esc(p)}</b> ${of(p)}`).join(' · ')}</p></section>`;
  }
  /**
   * «Com quem chega a 116?» (percurso 10, Maioria inside the journey): the result's deputies today, and the reader adds partners with a tap
   * until the bar crosses 116 of 230. Each partner says how often it voted like the result in the reader's themes (dos.companyAll, the same
   * count as «Com quem vota»). Recorded votes and today's seats: never a coalition the page predicts. The screen only, never saved.
   */
  let mjPick: string[] = [], mjWho = '';
  function maioriaSec(w: string, from: string[] = []): string {
    const seatsOf = (u: string): number => S.GROUPS_OF(u).reduce((n, g) => n + (S.SEATS[g] ?? 0), 0);
    const own = seatsOf(w);
    if (!own) return '';
    const co = dos.companyAll(ALL, w, S.UNITS_ALL, mine), pct = (u: string): number | null => co.find(x => x.p === u)?.pct ?? null;
    const others = S.UNITS_ALL.filter(u => u !== w && seatsOf(u) > 0).sort((a, b) => (pct(b) ?? -1) - (pct(a) ?? -1));
    const pick = mjPick.filter(u => others.includes(u)), sum = own + pick.reduce((n, u) => n + seatsOf(u), 0), MAJ = 116, ALLS = 230;
    const seg = (u: string, n: number) => `<i style="width:${(100 * n / ALLS).toFixed(2)}%;background:${colorOf(u)}" title="${esc(u)} ${n}"></i>`;
    const ps = pick.map(u => pct(u)).filter((x): x is number => x !== null), avg = ps.length ? Math.round(ps.reduce((a, b) => a + b, 0) / ps.length) : null;
    const say = sum >= MAJ ? `<b>Maioria: ${sum}.</b> ${list([w, ...pick])}${avg !== null ? ` · ${avg}%` : ''}`
      : `${sum} de ${ALLS} · faltam <b>${MAJ - sum}</b>`;
    return `<section class="pt-mj"><h3>Com quem chega a 116?</h3><p class="pt-mj-k">% = votou como ${esc(w)}</p>
      ${from.length > 1 ? `<div class="choice mj-who" role="group" aria-label="Começa por"><span class="choice-label">Empate: começa por</span>${from.map(p => `<button type="button" class="${p === w ? 'on' : ''}" data-act="mj-who" data-arg="${esc(p)}" aria-pressed="${p === w}"><i style="background:${colorOf(p)};border-radius:50%"></i>${esc(p)}</button>`).join('')}</div>` : ''}
      <div class="mj-bar" role="img" aria-label="${sum} de ${ALLS} deputados"><span class="mj-fill">${seg(w, own)}${pick.map(u => seg(u, seatsOf(u))).join('')}</span><b class="mj-line" style="left:${(100 * MAJ / ALLS).toFixed(2)}%"><span>116</span></b></div>
      <p class="pt-mj-say ${sum >= MAJ ? 'ok' : ''}" aria-live="polite">${say}</p>
      <div class="choice mj-ch" role="group" aria-label="Parceiros">${others.map(u => { const on = pick.includes(u), p = pct(u); return `<button type="button" class="${on ? 'on' : ''}" data-act="mj" data-arg="${esc(u)}" aria-pressed="${on}"><i style="background:${colorOf(u)};border-radius:50%"></i>${esc(u)} <small>${seatsOf(u)} dep.${p !== null ? ` · ${p}%` : ''}</small></button>`; }).join('')}</div>
      <p class="small muted">Votos registados, não um acordo.</p></section>`;
  }
  /** «E se…»: the red line switched off on the result page (the screen only). It shows who the rules would give, and never replaces the result. */
  let eSeOff = '';
  function eSe(who: string[]): string {
    const lines = marked();
    if (!lines.length) return '';
    const names = (off: string): string[] => {
      const ls = markedLines().filter(x => x.law.id !== off), fin = finalistsNow(PARTIES, ls), v = rules.verdictOf(fin, totalWith(ls), PARTIES);
      return v.kind === 'tie' ? [v.code, v.other] : v.kind === 'none' ? [] : [v.code];
    };
    const off = lines.find(l => l.id === eSeOff), alt = off ? names(off.id) : [];
    const say = !off ? '' : `<p class="ese-say" aria-live="polite">Daria ${alt.length ? `<b>${list(alt)}</b>${alt.join() === who.join() ? ': o mesmo' : ''}` : 'nenhum nome'}. Só um «e se».</p>`;
    return `<section class="bw ese"><div class="choice" role="group" aria-label="E se…"><span class="choice-label">E se…</span>${lines.map((l, k) => `<button type="button" class="${eSeOff === l.id ? 'on' : ''}" data-act="ese" data-arg="${esc(l.id)}" aria-pressed="${eSeOff === l.id}">sem a linha ${k + 1}</button>`).join('')}</div>${say}</section>`;
  }
  /** The practice ballot (act 8): the cross, the folded paper, the urn. The «cábula» is the map's score, and the result also weighs the red lines and the final. */
  function ballotSec(): string {
    const pool = total(), res = resultWho().who, BALLOT = S.UNITS_ALL;
    // The real ballot lists every candidacy, so the practice one does too; those not played have no number on the cheat-sheet.
    // The bar: points against the best on the sheet (a candidacy at or below 0 shows an empty bar).
    const top = Math.max(1, ...PARTIES.map(p => pool[p]?.pts ?? 0));
    const cab = BALLOT.map(p => { const v = PARTIES.includes(p) ? pool[p]?.pts ?? null : null, x = marked().length && PARTIES.includes(p) ? crosses(p) : 0; return `<span class="bb-c ${res.includes(p) ? 'best' : ''}"><span><b class="bb-n">${esc(p)}</b> ${fp(v)}${res.includes(p) ? ' ★' : ''}${x ? `<span class="bb-x" title="Linhas vermelhas cruzadas">✕${x}</span>` : ''}</span><span class="bb-bar" data-grow="x"><i style="width:${v !== null && v > 0 ? Math.round(100 * v / top) : 0}%"></i></span></span>`; }).join('');
    const X = '<svg viewBox="0 0 30 30" aria-hidden="true"><path pathLength="1" d="M6 6 C11 11.5 18 18.5 24.5 24.5"/><path pathLength="1" d="M24 5.5 C18.5 11 12 18 5.5 24.5"/></svg>';
    const rows = BALLOT.map(p => `<div class="bb-r ${P.x === p ? 'x' : ''}" style="--c:${colorOf(p)}"><span class="bb-nm"><b>${esc(p)}</b><small>${esc(nameOf(p))}</small></span><span class="bb-sym" aria-hidden="true"></span><button type="button" class="bb-bx" data-act="x" data-arg="${esc(p)}" aria-pressed="${P.x === p}" aria-label="Marcar ${esc(nameOf(p))}" ${P.cast ? 'disabled' : ''}><span>${P.x === p ? X : ''}</span></button></div>`).join('');
    const urn = '<svg class="bb-urn" viewBox="0 0 150 130" aria-hidden="true"><ellipse cx="75" cy="124" rx="56" ry="4" fill="#1C2621" opacity=".12"/><rect x="22" y="38" width="106" height="84" rx="10" fill="#E7ECE8"/><rect x="16" y="26" width="118" height="18" rx="6" fill="#C9D1CC"/><rect x="52" y="32" width="46" height="5" rx="2.5" fill="#1C2621"/></svg>';
    const ballot = `<section class="bb"><div class="bb-hd"><h3>Boletim de treino</h3>${P.cast ? '' : `<button type="button" class="link" data-act="cab">${P.noCab ? 'Mostrar a cábula' : 'Esconder a cábula'}</button>`}</div>
      <p class="bb-sub">Treino: no dia, o voto é secreto.</p>
      ${P.cast === 2 ? '' : `<div class="bb-desk ${P.noCab ? 'nocab' : ''}"><div class="bb-cab" aria-label="A tua cábula: quanto cada partido quer e vota como tu"><span class="bb-ch">a tua<br>cábula</span>${cab}</div>
        <div class="bb-paper ${P.cast === 1 ? 'fold' : ''}"><div class="bb-ph"><b>Assembleia da República</b><small>Boletim de treino · não conta</small></div>${rows}</div></div>`}
      ${P.cast ? urn : ''}
      <p class="bb-say" aria-live="polite">${P.cast === 2 ? '<b>Votaste. No treino.</b>' : P.cast === 1 ? '' : P.x ? `Cruz em <b>${esc(P.x)}</b>. Só neste ecrã.` : 'Toca num quadrado.'}</p>
      ${P.x && !P.cast ? '<button class="btn primary wide" data-act="cast">Dobrar e meter na urna</button>' : ''}</section>`;
    return ballot;
  }
  function boletim(): string {
    const { who, tie } = resultWho(), w = tie ? null : who[0];
    const all = [...P.ans, ...finalAnswered()];
    // Each instrument on its own, in the same points: the cards (act 4) and the proposals (act 3 and the dossier).
    const cs = pp.ledger(votaEntries(P.ans.filter(Boolean)), PARTIES), ds = pp.ledger(fazEntries(), PARTIES), wa = want(), fs = finalState(), solo = P.fq.length === 0, pool = total(), vote = pooled(), dz = dizOf();
    const said = P.ans.filter(x => x.a !== 'skip').length, counted = (p: string) => ds[p].n;
    /** Within CLOSE_POINTS of the best of that instrument (null: not measured). */
    const near = (sc: Record<string, pp.Pts>, p: string): boolean | null => { const v = sc[p]?.pts, best = Math.max(...PARTIES.map(q => sc[q].pts ?? -Infinity)); return v === null || v === undefined || best === -Infinity ? null : best - v <= rules.CLOSE_POINTS; };
    const checks: scoring.Checks = w ? {
      cartas: said >= scoring.MIN_CARDS ? near(cs, w) : null,
      duelos: counted(w) >= scoring.MIN_DUELS ? near(ds, w) : null,
      linhas: marked().length ? crosses(w) === 0 : null,
      final: !solo && realFinal() ? true : null
    } : { cartas: null, duelos: null, linhas: null, final: false };
    // Certainty also drops when the two closest are each ahead on a proof (panel round 2: «Firme» next to +3 against +1).
    const runnerUp = ranked(P.fin).find(p => !who.includes(p)), cert0 = scoring.certaintyOf(checks, tie), splitNow = tie ? splitSay(who[0], who[1]) : w && runnerUp ? splitSay(w, runnerUp) : '';
    const cert = splitNow && (cert0.level === 'firme' || cert0.level === 'boa') ? { ...cert0, level: 'dividida' as const } : cert0;
    // The last stage of the funnel: who lost the final (the winner is not «out»).
    const finLoss: Cut[] = !tie && !solo && w ? P.fin.filter(p => p !== w).map(p => ({ p, at: 'final' as Ch, why: P.duo.includes(p) ? `perdeu o debate para ${w}` : 'ficou atrás dos dois do Frente a frente' })) : [];
    const CW: Record<scoring.Certainty, [string, string]> = {
      firme: ['Firme', 'Tudo apontou para o mesmo.'],
      boa: ['Boa', 'Só uma parte apontou para outro.'],
      dividida: ['Dividida', tie ? 'A final não os separou.' : 'As partes apontaram para partidos diferentes.'],
      pouca: ['Pouca', 'Poucas respostas.']
    };
    // The path: what each instrument pointed to on its own. Never a new score, only who led it.
    const lead = (sc: Record<string, pp.Pts>): string[] => { const r = ranked(PARTIES, sc); return r.filter(p => sc[p].pts === sc[r[0]]?.pts); };
    const least = (): string[] => { const c = PARTIES.map(p => [p, crosses(p)] as const), m = Math.min(...c.map(x => x[1])); return c.filter(x => x[1] === m).map(x => x[0]); };
    const lt = lead(ds)[0];
    const ptsTo: [string, string[] | null][] = [
      ['Cartas', said >= scoring.MIN_CARDS ? lead(cs) : null],
      ['Propostas', lt && counted(lt) >= scoring.MIN_DUELS ? lead(ds) : null],
      ['Linhas', marked().length ? least() : null],
      ['Final', !solo && realFinal() ? (fs.winner ? [fs.winner] : fs.leaders) : null],
      ['Resultado', who]
    ];
    const hop = (k: number, [t, ps]: [string, string[] | null]) => {
      const one = ps && ps.length === 1 ? ps[0] : null, na = !ps;
      const label = na ? (t === 'Final' ? (solo ? 'só um' : 'não houve') : 'não mediu') : one ?? 'empate';
      return `<li class="${t === 'Resultado' ? 'res' : ''}" style="--i:${k}"><span class="t">${t}</span><span class="n ${one ? '' : 'none'} ${one && one === w ? 'hit' : ''}" style="--c:${one ? colorOf(one) : '#fff'}"></span><span class="p ${na ? 'na' : ''}">${esc(label)}</span></li>`;
    };
    const proof = who.map(p => {
      const { n, m } = scoring.provaCounts(p, all);
      return `<div class="bv-proof"><div class="bv-sq" role="img" aria-label="${m} de ${n}">${Array.from({ length: n }, (_, k) => `<i class="${k < m ? 'y' : ''}" style="--i:${k}"></i>`).join('')}</div><p><b>${m} de ${n}</b> leis: ${esc(p)} votou como tu</p></div>`;
    }).join('');
    const against = who.map(p => scoring.disagreements(p, all).slice(0, 3).map(x => `<div class="rl"><span class="rl-t">«${esc(x.law.title.trim())}» · disseste <b>${ANS_LABEL[x.a]}</b></span>${posLine(x.law, [p])}${srcOf(x.law)}</div>`).join('')).join('');
    // «Tema a tema»: each picked theme scored on its own, so a winner that is weak in the first theme shows.
    // With life cards, «Para a tua vida»: the same breakdown, one row per life card (its themes' laws), labelled as the reader picked it.
    const lifeRows = P.life.map(vida.lifeCard).filter((v): v is vida.LifeCard => !!v);
    const groups = lifeRows.length ? lifeRows.map(v => ({ key: v.id, label: v.label, has: (l: Law) => vida.isAbout(v, l.title) }))
      : P.themes.map(k => ({ key: k, label: pickLabel(k), has: (l: Law) => inPick(k, l) }));
    // Each theme scored on its cards only, in the same points (a theme says who was first only from MIN_THEME answers).
    const trows = groups.map(g => {
      const xs = all.filter(x => g.has(x.law)), n = xs.filter(x => x.a !== 'skip').length, sc = pp.ledger(votaEntries(xs), PARTIES), measured = n >= scoring.MIN_THEME;
      return { key: g.key, n, sc, measured, leaders: measured ? lead(sc) : [] };
    }), here = lifeRows.length ? 'aqui' : 'neste tema';
    const themesSec = trows.length ? `<section class="bt"><h3>${lifeRows.length ? 'Para a tua vida' : 'Tema a tema'}</h3>${trows.map((t, k) => {
      const lead = t.leaders[0], pc = (p: string) => fpts(t.sc[p].pts);
      const verdict = !t.measured ? `Só ${pl(t.n, 'resposta tua', 'respostas tuas')} aqui: poucas para dizer quem foi o primeiro.`
        : !w ? `Primeiro ${here}: ${list(t.leaders)} (${pc(lead)}).`
        : t.leaders.includes(w) ? `${esc(w)} foi o primeiro ${here}: ${pc(w)}.`
        : `${lifeRows.length ? 'Aqui' : 'Neste tema'} o primeiro foi ${list(t.leaders)} (${pc(lead)}); ${esc(w)} fez ${pc(w)}.`;
      const a = w ? dos.activityOf(ALL, w, groups[k].has) : null;
      return `<div class="bt-r"><div class="bt-h"><b>${esc(groups[k].label)}</b>${k === 0 && trows.length > 1 ? `<em>${lifeRows.length ? 'o que mais queres mudar' : 'o teu tema principal'}</em>` : ''}<small>${pl(t.n, 'resposta', 'respostas')}</small></div><p>${verdict}</p>${a ? `<p class="bt-i">${esc(w!)} escreveu ${pl(a.n, 'lei', 'leis')} ${here}${a.lei ? ` (${a.lei} virou lei)` : ''}.</p>` : ''}</div>`;
    }).join('')}</section>` : '';
    const pulled = who.map(p => scoring.agreements(p, all).slice(0, 3).map(x => `<div class="rl rl-yes"><span class="rl-t">«${esc(x.law.title.trim())}» · disseste <b>${ANS_LABEL[x.a]}</b>${x.double ? ' · importa-me muito' : ''}</span>${posLine(x.law, [p])}${srcOf(x.law)}</div>`).join('')).join('');
    // «Os números»: every party with the figures behind the result, so the result is never a name with nothing under it.
    const topPool = lead(pool), topPts = Math.max(1, ...PARTIES.map(p => pool[p].pts ?? 0));
    const nrows = [...ranked(PARTIES, pool), ...PARTIES.filter(p => pool[p].pts === null)].map(p => {
      const x = marked().length ? crosses(p) : 0, inFin = P.fin.includes(p) && !solo, t = pool[p];
      return `<div class="nm-r ${who.includes(p) ? 'res' : ''}" style="--c:${colorOf(p)}"><span class="nm-p"><i></i><b>${esc(p)}</b><small>${esc(nameOf(p))}${[...P.cut, ...finLoss].find(c => c.p === p) ? ` · saiu: ${STAGE[[...P.cut, ...finLoss].find(c => c.p === p)!.at]}` : ''}</small></span>
        <span class="nm-b"><span class="nm-bar" data-grow="x"><i style="width:${t.pts !== null && t.pts > 0 ? Math.round(100 * t.pts / topPts) : 0}%"></i></span><b>${fp(t.pts)}</b></span>
        <span class="nm-c"><span><small>Dizem</small>${dz[p].m ? fp(t.diz) : '·'}</span><span><small>Propõem</small>${fp(t.faz)}${wa[p].m ? ` <small>(querias ${wa[p].s} de ${wa[p].m})</small>` : ''}</span><span><small>Votam</small>${fp(t.vota)}</span><span class="${x ? 'x' : ''}" title="Linhas vermelhas que votou ao contrário: −2 pontos cada"><small>Linhas</small>${x ? fp(t.linha) : '·'}</span><span><small>O debate</small>${P.duo.includes(p) && !solo ? 'jogou' : '·'}</span></span></div>`;
    }).join('');
    const offTop = w && !topPool.includes(w);
    const numbers = `<section class="nm"><h3>Os números</h3>
      <p class="nm-sub">Barra = Diz + Faz + Vota. Linhas: −2 cada. Regras em «Regras e dados».</p>
      <div class="nm-list">${nrows}</div>
      ${offTop ? `<p class="nm-note">O resultado também conta linhas e final.</p>` : ''}${govNote()}${absNote()}</section>`;
    // «Porque ganhou»: the plain reasons, each a fact from this journey; and where the runner-up beat the winner.
    const rankIn = (sc: Record<string, pp.Pts>, p: string): number => 1 + PARTIES.filter(q => rules.scoreKey(sc[q]) > rules.scoreKey(sc[p])).length;
    const reasons: string[] = [];
    if (w) {
      const t = pool[w];
      if (wa[w].m) reasons.push(`Das propostas que ${w} escreveu e leste, querias ${wa[w].s} de ${wa[w].m}: «Faz» ${fpts(t.faz)}.`);
      if (dz[w].m) reasons.push(`Nas frases do programa (as tuas ★ e ✕): «Diz» ${fpts(t.diz)}.`);
      if (vote[w].pct !== null) reasons.push(`Nas cartas: «Vota» ${fpts(t.vota)}.`);
      if (t.pts !== null) reasons.push(`No mapa, ficou em ${rankIn(pool, w)}.º lugar, com ${fpts(t.pts)}.`);
      // Those with more points that were taken out by the red lines: said out loud, so a winner that is not first on points is never a mystery.
      const ahead = P.cut.filter(c => c.at === 'linhas' && rules.scoreKey(pool[c.p]) > rules.scoreKey(pool[w])).map(c => c.p);
      if (ahead.length) reasons.push(`${list(ahead)} ${ahead.length === 1 ? 'estava' : 'estavam'} mais perto de ti nas respostas, mas ${ahead.length === 1 ? 'ficou' : 'ficaram'} com menos pontos depois de descontadas as tuas linhas vermelhas (−2 cada).`);
      if (marked().length) reasons.push(crosses(w) === 0 ? `Nunca votou contra as tuas ${marked().length} linhas vermelhas.` : `Votou contra ${crosses(w)} das tuas ${marked().length} linhas vermelhas.`);
      if (P.themes.length) {
        const a0 = ini(w), t0 = trows[0];
        reasons.push(`Escreveu ${pl(a0.n, 'lei', 'leis')} em ${theme1()}, o teu tema principal${a0.lei ? ` (${a0.lei} virou lei)` : ''}.`);
        if (t0 && t0.measured && !t0.leaders.includes(w)) reasons.push(`Mas nesse tema, só nas cartas, ${list(t0.leaders)} ficou à frente.`);
      }
      const o = P.duo.find(p => p !== w);
      if (!solo && P.fq.length && o) reasons.push(`Na final fez ${fs.w[w]} pontos; ${o} fez ${fs.w[o]}.`);
    }
    const swapText = (): string => {
      const o = w ? P.fin.filter(p => p !== w).sort((a, b) => (fs.w[b] ?? -1) - (fs.w[a] ?? -1))[0] : null;
      if (!w || !o) return '';
      const better: string[] = [];
      const a = pool[o], b = pool[w];
      if (a.vota > b.vota) better.push(`nas cartas («Vota» ${fp(a.vota)} contra ${fp(b.vota)})`);
      if (marked().length && crosses(o) < crosses(w)) better.push(`nas linhas vermelhas (${crosses(o)} contra ${crosses(w)} cruzadas)`);
      if (a.faz > b.faz) better.push(`nas propostas («Faz» ${fp(a.faz)} contra ${fp(b.faz)})`);
      if (a.diz > b.diz) better.push(`nas frases do programa («Diz» ${fp(a.diz)} contra ${fp(b.diz)})`);
      return better.length ? `${esc(o)} ficou à frente ${list(better)}.` : `${esc(o)} não ficou à frente em nenhuma parte.`;
    };
    // Percurso 10: three layers. (1) The reveal: the Ponto, the name, one sentence and how sure it is. (2) The proofs, side by side, and
    // the one question after «who»: with whom would it reach 116. (3) Everything else, one fold each, closed, under one heading.
    const fold = (key: string, t: string, body: string): string => body ? `<details class="pt-fold" data-keep="${key}"><summary>${t}</summary><div class="pt-fold-b">${body}</div></details>` : '';
    const turned = w && preFin && preFin !== w && P.fq.length ? `<p class="bv-turn">Antes do debate, ${esc(preFin)} estava à frente. O debate virou: ficou ${esc(w)}.</p>` : '';
    const whyBody = w ? `<ul class="bw-why">${reasons.map(r => `<li>${esc(r)}</li>`).join('')}</ul>${crosses(w) ? crossedList(w) : ''}${swapText() ? `<p class="bw-swap"><b>O que te faria mudar:</b> ${swapText()}</p>` : ''}` : '';
    const road = `${funnel(finLoss)}<div class="bp"><p><b>Certeza: ${CW[cert.level][0]}</b> · ${cert.agree} de ${cert.measured}. ${CW[cert.level][1]}</p><ol class="bp-line" aria-label="Para que partido apontou cada parte do jogo">${ptsTo.map((x, k) => hop(k, x)).join('')}</ol></div>`;
    const pull = `${pulled ? `<h4 class="pt-h4">O que te puxou para ${list(who)}</h4>${pulled}` : ''}${against ? `<h4 class="pt-h4">Onde ${list(who)} votou contra ti</h4>${against}` : ''}`;
    const silents = PARTIES.filter(p => silentOn(p).some(Boolean));
    const silSec = silents.length ? `<section class="pt-sil"><h3>Calaram-se sobre um tema teu</h3><p class="small">Sem nenhuma proposta nem frase no programa: perdem pontos (${pp.W_SILENCE_FIRST} no teu 1.º tema, ${pp.W_SILENCE_OTHER} nos outros).</p><ul>${silents.map(p => `<li><b>${esc(p)}</b>: ${esc(silentWhy(p))}</li>`).join('')}</ul></section>` : '';
    const defendem = `<a class="dr-line" href="/o-que-defendem?tema=${esc(P.topics[0]?.split('.')[0] ?? '')}&p=${esc(P.fin.join(','))}" target="_blank" rel="noopener"><span class="pk" aria-hidden="true">«»</span><span class="t"><b>O que defendem os partidos</b><span>Os programas dos teus finalistas, lado a lado</span></span><span class="go" aria-hidden="true">→</span></a>`;
    return `<div class="dec res pt-end">
      <section class="bv bv10" style="--pc:${w ? colorOf(w) : 'var(--line-strong)'}"><span class="bv-k">${tie ? 'Dois perto de ti' : 'O teu percurso acabou em'}</span>
                <div class="bv-who">${who.map(p => `<span>${esc(p)}</span>`).join('<i class="bv-and">e</i>')}</div>
        <p class="bv-full">${who.map(p => esc(nameOf(p))).join(' · ')}</p>${verdictHtml(verdict())}
        <p class="bv-cert"><span class="ct ct-${cert.level}">Certeza: ${CW[cert.level][0]}</span> ${CW[cert.level][1]}</p>${turned}${betLine(true)}</section>
      <section class="pt-ring" aria-label="O teu mapa, com nomes">${radar({ named: true, big: true })}</section>
      ${silSec}
      ${absTop()}
      ${proof}
      ${provas(who)}
      ${who.length ? maioriaSec(tie && who.includes(mjWho) ? mjWho : who[0], tie ? who : []) : ''}
      <section class="pt-more"><h3>Mais sobre o teu resultado</h3>
        ${fold('porque', w ? `Porque ${esc(w)}: as leis que pesaram` : 'As leis que pesaram', whyBody + pull)}
        ${fold('temas', lifeRows.length ? 'Para a tua vida' : 'Tema a tema', themesSec)}
        ${fold('com', `Com quem vota ${list(who)}`, companySec(who))}
        ${fold('ese', 'E se tirasses uma linha vermelha?', eSe(who))}
        ${fold('numeros', 'Os números e o caminho', numbers + outsiders(who) + road + who.map(p => budgetSec(p)).join(''))}
        ${defendem}
      </section>
      <section class="pt-share"><button type="button" class="link" data-act="share-map">Partilhar a imagem do mapa</button></section>
      <button class="btn primary wide" data-act="p-done">Ir para o dia</button>
      <details class="pt-fold pt-fold-q" data-keep="mais"><summary>Regras e dados</summary><div class="pt-fold-b">
        <p class="bv-base">Assenta em ${pl(Object.keys(P.dos).length, 'proposta', 'propostas')} a que disseste se querias, <b>${pl(said, 'resposta tua', 'respostas tuas')}</b> nas cartas (${pl(P.ans.filter(x => x.double).length, 'importa-me muito', 'importa-me muito')}), ${pl(Object.values(P.pk).filter(x => x.star).length, 'tema', 'temas')} de frases, ${pl(marked().length, 'linha vermelha', 'linhas vermelhas')} e ${pl(realFinal(), 'carta', 'cartas')} na final.${said < scoring.MIN_CARDS ? ' São poucas: trata isto como pista, não como certeza.' : ''}</p>
        <p class="prova-dl"><button type="button" class="link" data-act="download">Descarregar as minhas respostas (JSON)</button> <a href="/vota-tu/registo" target="_blank" rel="noopener">Ver o meu registo →</a></p>
        ${S.notRec}${ruleBox([RULE_CERTEZA, RULE_CARDS, RULE_POOL, RULE_PROMETEM, RULE_QUERES, RULE_LINES, RULE_DOSSIE, RULE_FINAL, RULE_EXTRA, RULE_TEMAS, POOL_RULE].join(' '))}</div></details></div>`;
  }
  /**
   * Act 8 · «O teu dia»: from a practice ballot to the real one. Two hooks into what already exists («Posso votar?», the CNE game, and
   * the animated «Como se vota»), the district's candidates of who the reader ended with, and the three end buttons the games all share.
   */
  const CARD_PIC = '<svg viewBox="0 0 96 64" aria-hidden="true"><rect x="6" y="8" width="84" height="48" rx="7" fill="#E7ECE8" stroke="#C9D1CC"/><circle cx="29" cy="28" r="10" fill="#8FB9A1"/><circle cx="29" cy="25" r="3.2" fill="#fff"/><path d="M23.4 34.4c.5-3 2.8-4.9 5.6-4.9s5.1 1.9 5.6 4.9Z" fill="#fff"/><rect x="48" y="20" width="32" height="4" rx="2" fill="#C9D1CC"/><rect x="48" y="29" width="24" height="4" rx="2" fill="#C9D1CC"/><rect x="16" y="44" width="38" height="4" rx="2" fill="#C9D1CC"/><circle cx="76" cy="46" r="11" fill="#046A38"/><path d="M70 46 l4 4 l8 -9" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const BOOTH_PIC = '<svg viewBox="0 0 96 64" aria-hidden="true"><ellipse cx="48" cy="60" rx="36" ry="3" fill="#1C2621" opacity=".12"/><rect x="16" y="6" width="64" height="8" rx="3" fill="#C9D1CC"/><path d="M20 14 h22 v42 h-22z M54 14 h22 v42 h-22z" fill="#E7ECE8" stroke="#C9D1CC"/><rect x="34" y="26" width="28" height="34" rx="3" fill="#fff" stroke="#C9D1CC"/><rect x="39" y="32" width="18" height="4" rx="2" fill="#C9D1CC"/><rect x="39" y="40" width="7" height="7" rx="2" fill="none" stroke="#1C2621" stroke-width="1.6"/><path d="M40.5 41.5 l4 4 M44.5 41.5 l-4 4" stroke="#046A38" stroke-width="2" stroke-linecap="round"/><rect x="39" y="50" width="18" height="3" rx="1.5" fill="#E7ECE8"/></svg>';
  /**
   * Act 8 · «O teu dia» (percurso 10): four short steps instead of one long page. ① Onde votas? (the district, and «Posso votar?»)
   * ② O teu círculo (its seats today, the finalists' share, the result's deputies there) ③ A cabine (the practice ballot, the cross, the
   * urn) ④ Até ao dia («Como se vota», a friend for A dois, the end buttons). The step is the screen's only (a reload starts at ①).
   */
  let diaStep = 0;
  const DIA_STEPS = ['Onde votas', 'O teu círculo', 'A cabine', 'Até ao dia'];
  function dia(): string {
    const { who, tie } = resultWho();
    const hook = (pic: string, t: string, d: string, m: string, open: string) => `<span class="dia-pic" aria-hidden="true">${pic}</span><span class="t"><b>${t}</b><span>${d}</span><small>${m}</small></span>${open}`;
    const dist = S.district(), deps = S.deputiesLoaded(), st = Math.min(diaStep, 3);
    const strip = `<ol class="dia-st" aria-label="O teu dia">${DIA_STEPS.map((t, k) => `<li class="${k < st ? 'done' : k === st ? 'now' : ''}"><button type="button" data-act="dia-go" data-arg="${k}" ${k > st && !(k === 1 && dist) ? 'disabled' : ''} ${k === st ? 'aria-current="step"' : ''}><span>${k < st ? '✓' : k + 1}</span>${t}</button></li>`).join('')}</ol>`;
    const head = (k: string, h: string, p: string) => `<header class="dia-h"><p class="dec-k">O teu dia · ${k}</p><h2>${h}</h2>${p ? `<p class="pt-lede">${p}</p>` : ''}</header>`;
    let body: string;
    if (st === 0) {
      const districts = deps ? [...new Set(deps.map(x => x.district))].sort((a, b) => a.localeCompare(b, 'pt')) : [];
      body = `${head('Onde votas', 'Onde votas?', 'Votas no teu círculo.')}
        ${deps ? `<label class="dia-pick"><span>O teu círculo</span><select data-act-change="district"><option value="">Escolhe</option>${districts.map(x => `<option ${x === dist ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label><p class="small muted">Fica só neste aparelho.</p>` : '<p class="muted">A carregar os círculos…</p>'}
        <button class="btn primary wide" data-act="dia-go" data-arg="1" ${dist ? '' : 'disabled'}>Ver o meu círculo</button>
        <button type="button" class="dia-hook" data-act="open" data-arg="primeira">${hook(CARD_PIC, 'Posso votar?', 'Perguntas oficiais da CNE.', '1 min', '<i aria-hidden="true">→</i>')}</button>
        <button type="button" class="link" data-act="dia-go" data-arg="2">Saltar: ir à cabine</button>`;
    } else if (st === 1) {
      body = `${head('O teu círculo', dist ? esc(dist) : 'O teu círculo', who.length ? (tie ? `Acabaste entre ${list(who)}.` : `Acabaste em ${esc(who[0])}.`) : '')}
        <div class="dia-c">${circleSec()}${who.map(p => candidatesSec(p, { inDia: true })).join('')}</div>
        <button class="btn primary wide" data-act="dia-go" data-arg="2">Entrar na cabine</button><button type="button" class="link" data-act="dia-go" data-arg="0">Mudar de círculo</button>`;
    } else if (st === 2) {
      body = `${head('A cabine', 'A tua cruz', '')}${ballotSec()}
        ${P.cast === 2 ? '<button class="btn primary wide" data-act="dia-go" data-arg="3">Seguir</button>' : '<button type="button" class="link" data-act="dia-go" data-arg="3">Saltar</button>'}`;
    } else {
      body = `${head('Até ao dia', 'Até ao dia', 'No dia, a cruz é só tua.')}
        <div class="dia-hooks">
          <a class="dia-hook" href="/explicador/4-voto.html" target="_blank" rel="noopener">${hook(BOOTH_PIC, 'Como se vota', 'Do boletim à urna.', '2 min', '<i aria-hidden="true">→</i>')}</a>
        </div>
        <div class="endbtns"><button class="btn primary wide" data-act="share">Partilhar o jogo</button><button class="btn wide" data-act="restart">Jogar outra vez</button><button class="btn wide" data-act="games">Todos os jogos</button></div>`;
    }
    return `<div class="dec dia pt-dia">${strip}${body}</div>`;
  }
  function downloadJson(): void {
    const card = (x: Answered) => ({ id: x.law.id, num: x.law.num, title: x.law.title, link: x.law.link, answer: ANS_LABEL[x.a] });
    const out = {
      date: TODAY, cards: P.ans.map(card),
      field: [...PARTIES], quotes: P.pk, bet: P.bet,
      proposals: P.bills.map(b => ({ id: b.law.id, title: b.law.title, answer: P.bv[b.law.id] === 'y' ? 'queria' : P.bv[b.law.id] === 'n' ? 'não queria' : null })),
      lines: marked().map(l => ({ title: l.title, mark: P.marks[l.id] === 'F' ? 'tem de passar' : 'não pode passar' })),
      final: finalAnswered().map(card), result: resultWho().who, ballot: P.x
    };
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' }));
    a.download = `o-meu-percurso-${TODAY}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  /** From act 2 to act 4 the map stays at the top and the card comes under it (plan §9.3, option A «O mapa é o palco»). */
  const pinned = (): boolean => !P.cover && (CH() === 'prometem' || CH() === 'queres' || CH() === 'cartas' || (CH() === 'linhas' && !P.lx));
  function stage(): string {
    const at = CH(), n = marked().length;
    const where = at === 'prometem' ? `Tema ${Math.min(P.pmi + 1, Math.max(1, rounds().length))} de ${Math.max(1, rounds().length)}` : at === 'queres' ? `Proposta ${Math.min(P.bi + 1, P.bills.length)} de ${P.bills.length}` : at === 'cartas' ? `${Math.min(P.i + 1, cardsMax())} de ${cardsMax()}` : `${n} de ${maxLines()} marcadas`;
    return `<div class="pt-stage st-${at}"><p class="pt-act"><b>Ato ${actOf(P.ch)} · ${esc(CHAPTERS[P.ch].t)}</b><span>${where}</span></p>${radar({ named: false, pin: true })}<p class="small muted pt-still">O mapa mexe no fim do ato.</p></div>`;
  }
  const screens: Record<Ch, () => string> = { temas, prometem, queres, cartas, linhas, dossie, final, boletim, dia };
  return {
    timeline,
    view(): string {
      const step = P.cover ? (P.ch === 0 ? "Antes de começar" : CH() === "dia" ? "O teu dia" : `Ato ${actOf(P.ch)} de 7`) : `${actOf(P.ch)} · ${CHAPTERS[P.ch].t}`;
      const body = `<div class="scr pt">${P.cover ? cover() : screens[CH()]()}</div>`;
      return bar('O teu percurso', step, 'Vota tu', P.ch > 0 || !P.cover) + (pinned() ? `<div class="pt-split">${stage()}${body}</div>` : body) + toast();
    },
    /** From the doors (or ?jogo=percurso): a journey in progress goes on where it was; otherwise a new one at its first cover. */
    enter(): void { if (!P.started) { P = fresh(); P.started = true; S.track('start:percurso'); } },
    inProgress(): boolean { return P.started && !((CH() === "boletim" || CH() === "dia") && !P.cover); },
    progress(): { ch: number; started: boolean } { return { ch: P.ch, started: P.started }; },
    act(a: string, arg: Arg): void {
      const before = `${P.ch}${P.cover}${P.i}${P.pmi}${P.bi}${P.brev}${P.revealed}${P.rv}${P.dosIn}${P.dtab}${P.dj}${P.drev}${P.dsum}${P.ff}${P.fbi}${P.frev}`;
      switch (a) {
        case 'p-go': startChapter(); break;
        case 'p-skip': next(); startChapter(); break;
        case 'p-done':
          if (CH() === 'temas' && (!P.topics.length || (P.field.length > 0 && P.field.length < rules.MIN_FIELD))) break;
          // The field is set for the whole journey: the places round the map are drawn again for those who play.
          if (CH() === 'temas') { setPlayers(P.field.length ? P.field : S.UNITS_ALL); P.ang = placesOf(PARTIES); P.alive = [...PARTIES]; }
          if (CH() === 'linhas' && marked().length < MIN_LINES) break;
          if (CH() === 'linhas' && !P.lx) { P.lx = true; break; }
          if (CH() === 'dossie' && (!P.dosIn || !dossierReady())) break;
          next(); break;
        case 'field': {
          if (CH() !== 'temas') return;
          const u = String(arg), k = P.field.indexOf(u);
          if (k >= 0) P.field.splice(k, 1); else if (P.field.length < rules.MAX_FIELD && S.UNITS_ALL.includes(u)) P.field.push(u);
          setPlayers(P.field.length >= rules.MIN_FIELD ? P.field : S.UNITS_ALL); lifeTopics(); break;
        }
        case 'field-all': if (CH() !== 'temas') return; P.field = []; setPlayers(S.UNITS_ALL); lifeTopics(); break;
        case 'open-sub': openSub = openSub === String(arg) ? '' : String(arg); break;
        case 'topic': {
          if (CH() !== 'temas') return;
          const id = String(arg), k = P.topics.indexOf(id);
          if (k >= 0) P.topics.splice(k, 1); else if (pm.canPick(P.topics, id, themeOfTopic)) P.topics.push(id);
          P.themes = pm.themePicksOf(P.topics, themeOfTopic); break;
        }
        case 'life': if (CH() !== 'temas') return; P.life = vida.toggleLife(P.life, String(arg)); lifeTopics(); break;
        case 'by-theme': if (CH() !== 'temas') return; P.byTheme = true; P.life = []; openSub = ''; break;
        case 'by-life': if (CH() !== 'temas') return; P.byTheme = false; P.topics = []; P.themes = []; lifeTopics(); break;
        case 'ans': {
          if (P.rev) return;
          const lead0 = leadNow();
          if (CH() === 'cartas') {
            const law = P.q[P.i];
            P.ans[P.i] = { law, a: arg as Ans, double: P.dbl && arg !== 'skip' };
            if (P.dbl && arg === 'skip') P.imp--;
            P.dbl = false;
            // The parties react on the map: they clap if the answer gave them points, look sad if it took some.
            const w = cardWant(arg as Ans);
            P.rx = w === null ? {} : moodsOf(movesOfLaw(law, w)); P.rxNew = true;
          }
          else if (CH() === 'final' && P.ff === 2 && P.fq[P.i]) P.fans[P.i] = arg as FinalAns;
          else return;
          lc = shiftFrom(lead0); P.rev = true; P.justRev = true; break;
        }
        case 'next':
          P.rev = false; P.justRev = false;
          if (CH() === 'cartas') {
            if (P.i + 1 >= P.q.length && P.q.length < cardsMax()) { const c = dealNext(); if (c) P.q.push(c); }
            P.i++; if (P.i >= P.q.length) next();
          } else if (CH() === 'final') {
            if (finalOver()) { P.ranOut = false; ffEnd = true; }
            else { const c = finalCands(P.duo)[0]; if (c) { P.fq.push(c); P.i++; } else { P.ranOut = true; ffEnd = true; } }
          }
          break;
        case 'b-ans': {
          const b = P.bills[P.bi]; if (!b || P.brev || CH() !== 'queres') return;
          const v = arg === 'y' || arg === 'n' ? arg : 's', lead0 = leadNow();
          P.bv[b.law.id] = v;
          if (v === 's') delete P.dos[b.law.id]; else P.dos[b.law.id] = v;
          // Everyone the answer moved reacts on the map: claps when it gained points, sad when it lost some.
          P.rx = v === 's' ? {} : moodsOf(movesOfLaw(b.law, v === 'y')); P.rxNew = true; lc = v === 's' ? null : shiftFrom(lead0); P.brev = true; break;
        }
        case 'b-next': if (!P.brev) return; P.brev = false; P.rx = {}; lc = null; P.bi++; if (P.bi >= P.bills.length) next(); break;
        case 'ff-diz': {
          const fd = P.fds[P.fdi];
          if (CH() !== 'final' || P.ff !== 0 || P.frev || !fd) return;
          const lead0 = leadNow(), [a, b] = P.duo, qa = fd.quotes[a], qb = fd.quotes[b];
          if (!qa || !qb) return;
          // The chosen quote +W_QUOTE (1), the other 0: preferring A is not «I would never sign B», so no ✕ here. «Nenhuma» does not count.
          if (arg === 'none') { P.fdps[P.fdi] = {}; P.rx = {}; }
          else { const isA = String(arg) === qa.id; P.fdps[P.fdi] = { star: (isA ? qa : qb).id }; P.rx = { [isA ? a : b]: 'clap' }; }
          P.rxNew = true; lc = shiftFrom(lead0); P.frev = true; break;
        }
        case 'ff-bill': {
          const fb = P.fbs[P.fbi]; if (CH() !== 'final' || P.ff !== 1 || P.frev || !fb) return;
          const lead0 = leadNow(), v = arg === 'y' || arg === 'n' ? arg : 's';
          P.bv[fb.law.id] = v;
          if (v === 's') delete P.dos[fb.law.id]; else P.dos[fb.law.id] = v;
          P.rx = v === 's' ? {} : moodsOf(movesOfLaw(fb.law, v === 'y', 1, P.duo)); P.rxNew = true; lc = shiftFrom(lead0); P.frev = true; break;
        }
        case 'ff-next': {
          if (CH() !== 'final' || !P.frev) return;
          P.frev = false; P.rx = {}; lc = null;
          if (P.ff === 0) { P.fdi++; if (P.fdi >= P.fds.length) P.ff = P.fbs.length ? 1 : 2; }
          else if (P.ff === 1) { P.fbi++; if (P.fbi >= P.fbs.length) P.ff = 2; }
          if (P.ff === 2 && !P.fq.length) { P.ranOut = true; ffEnd = true; }
          break;
        }
        case 'bet': P.bet = P.bet === String(arg) ? null : String(arg); render(false); return;
        case 'lx-back': if (CH() !== 'linhas') return; P.lx = false; break;
        case 'ff-end': if (CH() !== 'final' || !ffEnd) return; ffEnd = false; next(); break;
        case 'mj-who': mjWho = String(arg); mjPick = []; render(false); return;
        case 'mj': { const u = String(arg); mjPick = mjPick.includes(u) ? mjPick.filter(x => x !== u) : [...mjPick, u]; render(false); return; }
        case 'mark': {
          const [id, k] = String(arg).split('|') as [string, Mark];
          if (P.marks[id] === k) { delete P.marks[id]; P.mo = P.mo.filter(x => x !== id); }
          else if (P.marks[id] || marked().length < maxLines()) { if (!P.marks[id]) P.mo = [...P.mo.filter(x => x !== id), id]; P.marks[id] = k; }
          break;
        }
        case 'pm-mark': {
          // Each quote has its own ★ and ✕ buttons; a second tap on the same one clears it. The others keep their marks.
          const r = rounds()[P.pmi]; if (!r) return;
          const [id, u, to] = String(arg).split('|'), pk = pm.setMark(P.pk[r.topic.id], id, to === 'x' ? -1 : 1);
          if (pk) P.pk[r.topic.id] = pk; else delete P.pk[r.topic.id];
          const m = pm.markOf(pk, id); P.rx = m === 1 ? { [u]: 'clap' } : m === -1 ? { [u]: 'sad' } : {};
          P.rxNew = true; break;
        }
        case 'ese': eSeOff = eSeOff === String(arg) ? '' : String(arg); render(false); return;
        case 'pm-next': P.rx = {}; if (P.pmi + 1 < rounds().length) P.pmi++; else next(); break;
        case 'pm-back': if (P.pmi > 0) { P.pmi--; P.rx = {}; } break;
        case 'imp': if (P.rev || CH() !== 'cartas') return; if (P.dbl) { P.dbl = false; P.imp--; } else if (P.imp < scoring.MAX_IMPORTANT) { P.dbl = true; P.imp++; } break;
        case 'unmask-play': {
          if (P.rv > 0) return;
          P.betTop = ranked(PARTIES.filter(p => P.alive.includes(p)))[0] ?? null;
          const n = PARTIES.length, ms = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 650;
          P.rv = 1;
          for (let k = 2; k <= n; k++) later(() => { if (CH() !== 'dossie' || P.revealed || P.rv >= k) return; P.rv = k; render(false); }, ms * (k - 1));
          break;
        }
        case 'unmask-all': if (P.rv === 0) P.betTop = ranked(PARTIES.filter(p => P.alive.includes(p)))[0] ?? null; P.rv = PARTIES.length; break;
        case 'unmask': if (P.rv === 0) P.betTop = ranked(PARTIES.filter(p => P.alive.includes(p)))[0] ?? null; P.rv = PARTIES.length; P.revealed = true; break;
        // Owner 17-12-2026: act 5 is the masks; after them one screen with the finalists (the pages of the old dossier are gone).
        case 'dos-in': P.dosIn = true; P.dtab = 0; P.dj = -1; P.dsum = true; P.drev = false; break;
        // Every answer, «não sei» included, keeps its card on screen with what it did and one «Próxima» button (the 2026-11-24 panel:
        // «não sei» jumped straight to the next card, so the next tap answered a card not yet read). Pinning `dj` keeps the answered
        // card on screen: from the first card (dj −1) the cursor used to move on and the stamp never showed.
        case 'dos': { if (P.drev) return; const [id, v] = String(arg).split('|') as [string, 'y' | 'n']; dosPin(id); P.dos[id] = v; P.dskip = P.dskip.filter(x => x !== id); P.drev = true; break; }
        case 'dos-s': { if (P.drev) return; const id = String(arg); dosPin(id); if (!P.dskip.includes(id)) P.dskip.push(id); delete P.dos[id]; P.drev = true; break; }
        case 'dk-next': dosStep(); break;
        case 'dj-next': dosNext(); break;
        case 'dj-back': dosBack(); break;
        case 'dj-go': if (arg === 'sum') { if (dossierReady()) { P.dsum = true; P.drev = false; } } else { const k = Number(arg); if (k >= 0 && k < P.fin.length) { P.dtab = k; P.dj = -1; P.dsum = false; P.drev = false; } } break;
        case 'x': if (P.cast) return; P.x = P.x === String(arg) ? null : String(arg); render(false); return;
        case 'cab': P.noCab = !P.noCab; render(false); return;
        case 'cast': {
          if (!P.x || P.cast) return;
          P.cast = 1; render(false);
          // The paper folds and drops into the box, then the sheet is gone and only the line "Votaste" stays.
          later(() => { P.cast = 2; render(false); S.scr.querySelector('.bb-say')?.scrollIntoView({ block: 'center' }); }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1600);
          return;
        }
        case 'district': saveDistrict(String(arg ?? '')); break;
        case 'dia-go': diaStep = Math.max(0, Math.min(3, Number(arg) || 0)); render(true); return;
        case 'download': downloadJson(); return;
        case 'share-map': {
          // Nearness 0..1 for the picture: the best on points is 1, the others in proportion to the gap (the map's own scale, at least 12 points across).
          const sc = total(), r = resultWho(), stay = new Set(P.fin), vs = PARTIES.map(p => sc[p].pts).filter((v): v is number => v !== null);
          const hi = vs.length ? Math.max(...vs) : 0, span = Math.max(12, hi - (vs.length ? Math.min(...vs) : 0));
          void sharePercursoCard({
            headline: r.tie ? `Fico entre ${r.who[0]} e ${r.who[1]}` : r.who[0] ? `Fico com ${r.who[0]}` : 'O meu percurso',
            dots: PARTIES.map(p => ({ code: p, angle: P.ang[p], near: sc[p].pts === null ? 0 : 1 - Math.min(1, (hi - (sc[p].pts as number)) / span), stayed: stay.has(p), color: colorOf(p) }))
          }).then(res => { if (res === 'saved') S.ui.toast = 'Imagem guardada.'; render(false); });
          return;
        }
        case "restart": if (P.started && !((CH() === "boletim" || CH() === "dia") && !P.cover) && !(P.ch === 0 && P.cover) && !confirm('Recomeçar o percurso? Perdes as respostas até agora.')) return; P = fresh(); P.started = true; try { localStorage.removeItem(rules.SAVE_KEY); } catch { /* nothing saved */ } break;
      }
      render(before !== `${P.ch}${P.cover}${P.i}${P.pmi}${P.bi}${P.brev}${P.revealed}${P.rv}${P.dosIn}${P.dtab}${P.dj}${P.drev}${P.dsum}${P.ff}${P.fbi}${P.frev}`);
    },
    after(): void {
      persist();
      P.rxNew = false; // they hopped once; a later redraw keeps their faces but does not hop again
      // The plain sentence of every law on screen (and the next ones): fetched once, swapped in where the head is.
      if (!P.cover && (CH() === "boletim" || CH() === "dia")) loadExtra();
      // The programme quotes are «Diz», a third of every score from act 2 on: a resumed journey (a reload, a later visit) loads them again in any act.
      if (CH() === 'temas' || P.topics.length) loadDefendem();
      if (!P.cover && CH() === 'dossie' && P.dosIn) loadPromises();
      if (!P.cover) {
        const d = P.bills[P.bi], e = P.bills[P.bi + 1];
        loadPlain(CH() === 'queres' ? [d?.law, e?.law] : CH() === 'cartas' ? P.q : CH() === 'final' ? [P.ff === 1 ? P.fbs[P.fbi]?.law : P.fq[P.i], P.fbs[P.fbi + 1]?.law, P.fq[P.i]] : CH() === 'linhas' ? P.lines : CH() === 'dossie' && P.dosIn ? dossierLaws() : []);
      }
      if (!P.cover && (CH() === 'cartas' || (CH() === 'final' && P.ff === 2))) { if (!flipIn(P)) bindSwipe(v => this.act('ans', v)); }
    }
  };
}
