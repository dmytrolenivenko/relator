import { Law } from './vota-tu-data';
import { Ans, Answered, Arg, FinalAns, has, Score } from './vota-tu-types';
import { Game, Shared } from './vota-tu-shared';
import * as scoring from './scoring';
import type { Duel, Line, Mark } from './scoring';
import { pontos } from './pontos';
import * as dos from './dossier';
import * as cand from './candidatos';
import type { Position } from '../../core/models/vote.models';

/*
 * «O teu percurso»: the journey from "não sei em quem votar" to a practice ballot, in eight chapters. The reader says first what
 * they want (real proposals the parties wrote, authors hidden), then how the parties voted (cards, duels); each answer only moves
 * the anonymous dots on the map, whose distance is half «quer o que tu queres», half «vota como tu» (dossier.ts `combine`).
 * Only the red lines take parties out (3 go on); chapter 6 takes the masks off and opens the dossier; the final decides. The end
 * shows every measurement side by side and a «Certeza» that says whether they agree. The game decides with the published rules
 * (scoring.ts, dossier.ts); the reader only ever answers about laws, and marks the ballot themselves.
 * Docs: docs/funcionalidades.md (E1), docs/design.md §10.
 */
type Ch = 'temas' | 'queres' | 'cartas' | 'duelos' | 'linhas' | 'dossie' | 'final' | 'boletim';
export const CHAPTERS: { id: Ch; t: string; m: string; what: string }[] = [
  { id: 'temas', t: 'O que te preocupa', m: '1 min', what: 'Escolhes até 3 temas, por ordem: o 1.º é o que mais te pesa e tem mais cartas.' },
  { id: 'queres', t: 'O que queres', m: '3 min', what: 'Dez propostas reais, cada uma escrita por um partido que ainda não conheces. Querias que passassem? Quem escreveu as que querias aproxima-se de ti no mapa. Ninguém sai.' },
  { id: 'cartas', t: 'Como votaram', m: '3 min', what: 'Doze leis reais, sem autor. Concordas ou não? Agora conta como cada partido votou. Podes marcar até 3 como «importa-me muito». Ninguém sai.' },
  { id: 'duelos', t: 'Duelos', m: '2 min', what: 'Seis duelos: duas leis, só uma passa. Conta como cada partido votou. Ninguém sai.' },
  { id: 'linhas', t: 'Linhas vermelhas', m: '2 min', what: 'O que é inegociável para ti. Só aqui saem partidos: vão à final os 3 que cruzam menos linhas (em empate, o que está mais perto de ti).' },
  { id: 'dossie', t: 'O dossiê', m: '3 min', what: 'Tiramos as tarjas. Conheces os finalistas um de cada vez: o que fizeram nos teus temas e mais propostas que escreveram. Dizes se as querias: conta no mapa e no resultado.' },
  { id: 'final', t: 'A final', m: '2 min', what: 'Propostas dos próprios finalistas em que eles votaram de forma diferente. Respondes; os votos decidem.' },
  { id: 'boletim', t: 'O teu boletim', m: '2 min', what: 'Quem ganhou e porquê, tema a tema, e um boletim de treino. Marcas tu.' }
];
/** How many proposals, cards and duels, how many parties the duels and the red lines are drawn to separate, and how many go to the final. */
const N_WANTS = 10, N_CARDS = 12, N_DUELS = 6, MIN_LINES = 3, N_CLOSE = 6, N_FINALISTS = 3;
const RULE_DUELS = 'Cada duelo junta duas leis reais de autores diferentes, escolhidas entre as que mais separam os partidos mais perto de ti. Escolhes a que preferias ver passar. Um partido ganha 2 pontos se votou melhor nessa do que na outra (a favor é melhor do que abstenção, abstenção melhor do que contra), 1 se votou igual nas duas, 0 se preferiu a outra. «Nenhuma» não conta.';
const RULE_POOL = 'No mapa, cada partido está tanto mais perto de ti quanto mais alta a sua nota, feita de duas metades que pesam o mesmo. «Quer o que tu queres»: das suas propostas a que respondeste (em «O que queres» e no dossiê), a parte que querias; uma proposta escrita por vários partidos conta para cada um; as propostas do Governo não contam para nenhum partido. «Vota como tu»: a percentagem de pontos nas tuas cartas e nos teus duelos, somados (cada carta e cada duelo valem até 2 pontos; só as cartas «importa-me muito», no máximo 3, valem a dobrar; sem posição clara numa lei, não conta). Um partido sem propostas tuas respondidas fica só com a metade dos votos: não perde por não ter escrito nada.';
const RULE_LINES = 'Aparecem 8 leis que dividiram os 6 partidos mais perto de ti. Marcas 3 a 5, cada uma como «tem de passar» ou «não pode passar». Cruza a linha quem votou ao contrário; abstenção ou falta de posição não cruzam. É o único capítulo em que saem partidos: vão à final os 3 que cruzaram menos linhas; em empate, o que está mais perto de ti no mapa.';
const RULE_FINAL = 'Só leis em que os finalistas votaram de forma diferente: primeiro propostas escritas por um dos finalistas, dos teus temas e de autores ainda não usados, e nunca uma que já leste no dossiê; só se faltarem, propostas de outros. Respondes sem veres os votos nem o autor. Cada finalista ganha 2 pontos se votou como tu, 1 se um dos lados se absteve, 0 se votou ao contrário. Até 5 cartas, menos se já ninguém pode apanhar o primeiro; em empate, até 2 cartas de desempate; se continuar, fica empate.';

const RULE_FUNIL = 'Ninguém sai por uma resposta: as propostas, as cartas e os duelos só aproximam ou afastam os partidos no mapa, sem nomes até ao capítulo 6. Só as linhas vermelhas tiram partidos do jogo: ficam os 3 que cruzaram menos (em empate, o mais perto de ti). O dossiê não tira ninguém; a final decide.';
const RULE_CARDS = 'As 12 cartas dividem-se pelos teus temas pela ordem que escolheste: com 3 temas, 6 / 3 / 3; com 2, 7 / 5; com 1, todas. As 3 primeiras ficam logo repartidas; a partir daí a lei seguinte é, no tema a que faltam cartas, a que mais divide os 8 partidos que mais votaram como tu nesse momento, alternando aprovada e rejeitada e com um autor diferente sempre que possível.';
const RULE_QUERES = 'Dez propostas de lei que os partidos escreveram (sozinhos ou com outros) e levaram a votos nesta legislatura: uma de cada partido por volta, primeiro do teu tema principal e depois dos outros teus temas, misturando as que viraram lei, as chumbadas e as que ainda estão a caminho. Respondes sem saber quem a escreveu. «Queria» conta a favor de quem a escreveu, «não queria» conta contra; «não sei» não conta. As propostas do Governo não aparecem aqui: são do Governo, não dos partidos que o apoiam. Um partido sem propostas nos teus temas não aparece e não perde por isso. Ninguém sai neste capítulo.';
const RULE_TEMAS = 'Cada tema que escolheste é pontuado só pelas cartas desse tema (e pelas da final), com a mesma regra de 2 / 1 / 0 pontos para todos os partidos. Os duelos não entram aqui, porque juntam leis de temas diferentes. Só se diz quem foi o primeiro num tema com pelo menos 3 respostas tuas; com menos, diz-se que são poucas.';
const RULE_DOSSIE = 'Para cada finalista, só dos teus temas: quantas propostas de lei apresentou e o que lhes aconteceu («virou lei» = publicada no Diário da República; «chumbada» = rejeitada na primeira votação ou na votação final; «em curso» = ainda a caminho), com quem vota mais e menos vezes (só com 5 leis em comum ou mais), a quantas propostas do Governo deu o voto a favor, e as tuas linhas vermelhas que cruzou. Depois lês até 3 propostas que escreveu e que ainda não viste, escolhidas para mostrar o que aconteceu a umas e a outras, e dizes se as querias: a resposta entra em «quer o que tu queres». O dossiê não tira ninguém do jogo. Os resumos das leis são feitos por IA a partir do texto oficial e podem ter erros.';
const RULE_EXTRA = 'No resultado, para o partido que escolheste: quantos pedidos fez ao Orçamento do Estado, sozinho e com outros, e quantos foram aprovados (também em parte); os partidos que governam costumam ter mais aprovados. E os deputados que tem no teu círculo, os 3 que mais iniciativas assinaram (primeiro os que mais escrevem nos teus temas), com quantas intervenções fizeram e quantas vezes votaram diferente do seu grupo; o círculo fica só neste aparelho.';
const STAGE: Record<string, string> = { queres: 'O que queres', cartas: 'Como votaram', duelos: 'Duelos', linhas: 'Linhas vermelhas', dossie: 'Dossiê', final: 'Final' };

export function createPercurso(S: Shared): Game & { enter(): void; inProgress(): boolean; progress(): { ch: number; started: boolean }; timeline(ch: number, done: boolean): string } {
  const { PARTIES, nameOf, colorOf, PICKS, THEMES, inPicks, inPick, pickLabel, ALL, byDate, TODAY, neutralMap, shuffled, balanced, dealCards, nextCard, LIFE, pts, scoreOf, esc, dt, chip, chips, list, themeLabel, posLine, srcOf, ANS_LABEL, POS_SHORT, posKey, record, saveDistrict, swipeCard, swipeButtons, bindSwipe, flipIn, backFace, secretLine, whatIsIt, lawNotes, splits, ruleBox, anim, later, toast, bar, render, TITLE_CLAMP, POOL_RULE, RULE_SCORE, lawHead, loadPlain, animState } = S;

  interface PState {
    ch: number; cover: boolean; started: boolean; finished: boolean; t0: number;
    themes: string[]; life: string[];
    /** Cards (chapter 2) and the final (chapter 6) share the card cursor: `i`, `rev`, `justRev`. */
    q: Law[]; ans: Answered[]; i: number; rev: boolean; justRev: boolean;
    duels: Duel[]; di: number; picked: 'a' | 'b' | 'none' | null;
    top: string[]; lines: Law[]; marks: Record<string, Mark>; mo: string[];
    revealed: boolean;
    fin: string[]; fq: Law[]; fans: FinalAns[]; sudden: { at: number; among: string[] } | null; ranOut: boolean;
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
    pq: Law[]; pans: Ans[];
  }
  type Mood = '' | 'clap' | 'sad';
  interface Cut { p: string; at: Ch; why: string }
  const fresh = (): PState => {
    const order = shuffled(PARTIES);
    return {
      ch: 0, cover: true, started: false, finished: false, t0: Date.now(), themes: [], life: [], q: [], ans: [], i: 0, rev: false, justRev: false,
      duels: [], di: 0, picked: null, top: [], lines: [], marks: {}, mo: [], revealed: false, fin: [], fq: [], fans: [], sudden: null, ranOut: false, x: null, cast: 0, noCab: true,
      nc: neutralMap(), ang: Object.fromEntries(order.map((p, k) => [p, (360 * k / order.length) - 90 + (k % 2 ? 9 : -9)])), rx: {}, rxNew: false, alive: [...PARTIES], cut: [], dos: {}, dtab: 0, dosIn: false, dj: -1, dsum: false, dbl: false, imp: 0, pq: [], pans: []
    };
  };
  let P = fresh();
  const CH = () => CHAPTERS[P.ch].id;
  const mine = (l: Law) => !P.themes.length || inPicks(P.themes, l);
  const themeOfPick = (pick: string) => pick.split(':')[0];
  const used = () => new Set([...P.pq, ...P.q, ...P.duels.flatMap(d => [d.a, d.b]), ...P.lines, ...P.fq].map(l => l.id));
  /** The biggest theme (the first pick) and what a party wrote in it: the proposals dealt first and the result read these. */
  const inBig = (l: Law) => P.themes.length > 0 && inPick(P.themes[0], l);
  const theme1 = () => (P.themes.length ? pickLabel(P.themes[0]) : '');
  const ini = (p: string) => dos.activityOf(ALL, p, inBig);
  const idxDos = CHAPTERS.findIndex(c => c.id === 'dossie');
  /** The finalists are marked on the map only once the masks are off and the reader is in the dossier. */
  const finShown = () => P.ch > idxDos || (P.ch === idxDos && P.dosIn);
  /** Cards dealt so far in each picked theme (a law counts for the first theme that holds it) and the quota of each. */
  const themeCounts = (): number[] => { const c = P.themes.map(() => 0); P.q.forEach(l => { const i = P.themes.findIndex(t => inPick(t, l)); if (i >= 0) c[i]++; }); return c; };
  const quotas = () => scoring.cardQuotas(P.themes.length, N_CARDS);
  /** The next card: in the theme furthest below its quota, the law that most divides the 8 parties closest to the reader now (all of them until 2 answers). */
  function dealNext(): Law | null {
    const t = scoring.themeBehind(quotas(), themeCounts()), said = P.ans.filter(x => x && x.a !== 'skip').length;
    const close = said < 2 ? PARTIES : scoring.keepTop(PARTIES, scoreOf(P.ans.filter(Boolean)), 8);
    return nextCard({ themes: t >= 0 ? [P.themes[t]] : P.themes, used: used(), played: P.q, close, want: P.q.length % 2 === 0 ? 'Rejeitado' : 'Aprovado', life: P.life });
  }
  const marked = () => P.lines.filter(l => P.marks[l.id]);
  const markedLines = (): Line[] => marked().map(l => ({ law: l, mark: P.marks[l.id] }));
  const crosses = (p: string) => scoring.crosses(markedLines(), p);
  /** The marked laws a party voted against (the red lines it crossed), as a list the reader can read. */
  const crossedList = (p: string): string => { const c = marked().filter(l => scoring.crossedOn(P.marks[l.id], l, p)); return c.length ? `<ul class="bw-cross">${c.map(l => `<li>${P.marks[l.id] === 'F' ? 'Tinhas dito «tem de passar»' : 'Tinhas dito «não pode passar»'}: «${esc(l.title.trim())}» — ${esc(p)} votou ${P.marks[l.id] === 'F' ? 'contra' : 'a favor'}.</li>`).join('')}</ul>` : ''; };
  const maxLines = () => P.top.length > 4 ? 5 : 3;
  const pooled = () => scoring.pooledOf(PARTIES, P.ans, P.duels);
  /** «Quer o que tu queres» (the parties' own proposals the reader wanted) and the whole score the map and the red lines' tie use (RULE_POOL). */
  const want = () => dos.wantOf(ALL, P.dos, PARTIES);
  const total = () => dos.combine(pooled(), want(), PARTIES);
  const finalAnswered = (): Answered[] => P.fq.flatMap((l, k) => { const a = P.fans[k]; return a === 'F' || a === 'A' || a === 'C' || a === 'skip' ? [{ law: l, a }] : []; });
  const finalState = () => scoring.finalState(P.fin, P.fq, P.fans);
  const realFinal = () => P.fans.filter(a => a !== 'skip' && a !== 'none').length;
  const resultWho = (): { who: string[]; tie: boolean } => {
    if (P.fin.length === 1) return { who: P.fin, tie: false };
    const fs = finalState();
    return fs.winner ? { who: [fs.winner], tie: false } : { who: fs.leaders, tie: true };
  };
  const pl = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  const bucket = (): string => { const m = Math.ceil((Date.now() - P.t0) / 60000); return '-' + (m <= 5 ? '5' : m <= 10 ? '10' : m <= 15 ? '15' : m <= 20 ? '20' : 'mais'); };

  /* ---------- The timeline (A) and the map ---------- */
  function timeline(ch: number, done: boolean): string {
    return `<ol class="pt-line" aria-label="Os ${CHAPTERS.length} capítulos">${CHAPTERS.map((c, k) => `<li class="${done || k < ch ? 'done' : k === ch ? 'now' : ''}"><span class="pt-n">${done || k < ch ? '✓' : k + 1}</span><span class="pt-t">${esc(c.t)}</span></li>`).join('')}</ol>`;
  }
  /**
   * The map: you in the middle, one dot per party, closer the more it voted like you (RULE_POOL). Anonymous neutral dots until
   * the masks come off; ✕ on the dots that crossed your red lines. Dots slide between screens (anim), and flip one by one at the reveal.
   */
  /**
   * Each dot is a party as one of the explainer's «Pontos» (a dot with a face): it blinks, and after an answer it claps if it
   * voted like you or looks sad if it voted against (`moods`, hopping once while `hop`). `mini` is the small map on the back of a card.
   */
  const mood = (a: Ans, v: Position | null | undefined): Mood => a === 'skip' || !has(v) ? '' : v === a ? 'clap' : (a === 'F' && v === 'C') || (a === 'C' && v === 'F') ? 'sad' : '';
  const face = (m: Mood, i: number): string => pontos({
    cx: 32, cy: 32, r: 22, fill: 'currentColor', hands: m === 'clap' ? 'up' : m === 'sad' ? 'low' : undefined,
    mouth: m === 'clap' ? 'grin' : m === 'sad' ? 'frown' : 'smile', blink: 3.6 + (i % 5) * .45, delay: (i * .37) % 3
  });
  function radar(o: { named: boolean; flip?: boolean; big?: boolean; mini?: boolean; moods?: Record<string, Mood>; hop?: boolean } = { named: false }): string {
    const sc = total(), any = PARTIES.some(p => sc[p].pct !== null);
    const order = [...PARTIES].sort((a, b) => (sc[a].pct ?? -1) - (sc[b].pct ?? -1));
    const dots = PARTIES.map((p, i) => {
      // 19..46 % from the centre: the closest never sits on top of «Tu».
      const gone = !P.alive.includes(p), v = sc[p].pct, r = gone ? 48 : v === null ? 46 : 19 + (100 - v) * .27, a = P.ang[p] * Math.PI / 180, m: Mood = gone ? '' : o.moods?.[p] ?? '';
      // One style attribute: the place (animated between screens by anim) and the colours travel together.
      const pos = { left: (50 + r * Math.cos(a)).toFixed(1) + '%', top: (50 + r * Math.sin(a)).toFixed(1) + '%', '--nc': P.nc[p], '--c': colorOf(p), '--i': String(order.indexOf(p)), '--d': ((i * .53) % .3).toFixed(2) + 's' };
      const x = P.lines.length && marked().length ? crosses(p) : 0;
      return `<span class="rd ${v === null ? 'none' : ''} ${gone ? 'gone' : ''} ${P.fin.includes(p) && finShown() ? 'fin' : ''} ${o.named ? 'named' : ''} ${o.flip ? 'flip' : ''} ${m ? 'm-' + m : ''} ${m && o.hop ? 'new' : ''}" ${anim('rd' + p, pos)} ${o.named ? `title="${esc(nameOf(p))}${v === null ? '' : ` · ${v}%`}"` : ''}>
        <svg class="rp" viewBox="0 0 64 62" aria-hidden="true">${face(m, i)}</svg>${o.named || o.flip ? `<b>${esc(p)}</b>` : ''}${x ? `<em aria-label="cruzou ${x}">✕${x > 1 ? x : ''}</em>` : ''}</span>`;
    }).join('');
    const say = !any ? 'Ainda não há respostas tuas para medir.' : o.named ? 'Cada ponto é um partido: quanto mais perto, mais quer o que tu queres e vota como tu.' : 'Cada ponto é um partido, sem nome por agora: quanto mais perto, mais quer o que tu queres e vota como tu.';
    return `<figure class="radar ${o.big ? 'big' : ''} ${o.mini ? 'mini' : ''}"><div class="rd-box" aria-hidden="true"><span class="ring r1"></span><span class="ring r2"></span><span class="ring r3"></span><span class="me">Tu</span>${dots}</div>${o.mini ? '' : `<figcaption>${say}</figcaption>`}</figure>`;
  }

  /* ---------- Picking: duels, lines, the final ---------- */
  /** The duels: two laws of different authors that the parties closest to you voted in opposite directions; your themes first, each law once, a new author while possible. */
  function buildDuels(): Duel[] {
    const close = scoring.keepTop(PARTIES, total(), N_CLOSE);
    const u = used(), R = { F: 2, A: 1, C: 0 } as const;
    const cand = ALL.filter(l => !u.has(l.id) && close.filter(p => has(l.pos[p])).length >= 2)
      .sort((a, b) => Number(mine(b)) - Number(mine(a)) || byDate(a, b)).slice(0, 70);
    const pairs: { a: Law; b: Law; k: number[] }[] = [];
    for (let i = 0; i < cand.length; i++) for (let j = i + 1; j < cand.length; j++) {
      const a = cand[i], b = cand[j];
      if (a.auth === b.auth || (a.theme === b.theme && a.date === b.date)) continue;
      let ua = 0, ub = 0;
      for (const p of close) { const x = a.pos[p], y = b.pos[p]; if (!has(x) || !has(y)) continue; if (R[x] > R[y]) ua++; else if (R[y] > R[x]) ub++; }
      if (!ua || !ub) continue;
      pairs.push({ a, b, k: [Number(mine(a)) + Number(mine(b)), Math.min(ua, ub), ua + ub] });
    }
    pairs.sort((x, y) => { for (let k = 0; k < 3; k++) if (x.k[k] !== y.k[k]) return y.k[k] - x.k[k]; return byDate(x.a, y.a); });
    const out: Duel[] = [], laws = new Set<string>(), authors = new Set<string>();
    for (const strict of [true, false]) for (const p of pairs) {
      if (out.length >= N_DUELS) break;
      if (laws.has(p.a.id) || laws.has(p.b.id) || (strict && (authors.has(p.a.auth) || authors.has(p.b.auth)))) continue;
      const flip = (p.a.id.length + p.b.id.length + out.length) % 2 === 1; // which side is "Lei 1" does not follow the ranking
      out.push(flip ? { a: p.b, b: p.a, pick: null } : { a: p.a, b: p.b, pick: null });
      [p.a, p.b].forEach(l => { laws.add(l.id); authors.add(l.auth); });
    }
    return out;
  }
  function buildLines(): void {
    const u = used(), split = (l: Law) => !u.has(l.id) && P.top.some(p => l.pos[p] === 'F') && P.top.some(p => l.pos[p] === 'C');
    const full = (l: Law) => P.top.every(p => has(l.pos[p])), told = (l: Law) => !u.has(l.id) && scoring.spread(l, P.top) >= 2;
    const out: Law[] = [];
    // Pools in order: the main theme's dividing laws, then the other picked themes', then laws of the picked themes that at least set two parties apart, then any dividing law, then anything.
    const pools: ((l: Law) => boolean)[] = [l => inBig(l) && split(l) && full(l), l => inBig(l) && split(l), l => mine(l) && split(l) && full(l), l => mine(l) && split(l), l => mine(l) && told(l), split, l => !u.has(l.id)];
    for (const pool of pools) { if (out.length >= 8) break; out.push(...balanced(ALL.filter(l => !out.includes(l) && pool(l)), 8 - out.length, mine, null, true)); }
    P.lines = out; P.marks = {}; P.mo = [];
  }
  function finalCands(ps: string[]): Law[] {
    const u = new Set([...used(), ...P.fin.flatMap(p => dossierItems(p).map(i => i.law.id))]), au = new Set(P.fq.map(l => l.auth)), byFin = (l: Law) => l.auth.split(', ').some(a => ps.includes(a)), twin = (l: Law) => P.fq.some(x => x.theme === l.theme && x.date === l.date);
    const c = ALL.filter(l => !u.has(l.id) && !twin(l) && splits(l, ps)), sp = (l: Law) => new Set(ps.map(p => l.pos[p])).size;
    const tiers: ((l: Law) => boolean)[] = [l => byFin(l) && mine(l) && !au.has(l.auth), l => byFin(l) && mine(l), l => byFin(l) && !au.has(l.auth), byFin, l => mine(l) && !au.has(l.auth), l => !au.has(l.auth), mine, () => true];
    return [...new Set(tiers.flatMap(f => c.filter(f).sort((a, b) => sp(b) - sp(a) || byDate(a, b))))];
  }
  function finalOver(): boolean {
    const played = realFinal(), st = finalState();
    if (P.fans.length >= 12) return true;
    if (P.sudden) { P.sudden.among = st.leaders; return !!st.winner || played - P.sudden.at >= 2 || !finalCands(st.leaders).length; }
    const left = 5 - played, lead = st.sorted[0][1], second = st.sorted[1] ? st.sorted[1][1] : 0;
    if (lead - second > left * 2) return true; // a card is worth at most 2 points
    if (played >= 5 || !finalCands(P.fin).length) {
      if (st.winner) return true;
      if (finalCands(st.leaders).length) { P.sudden = { at: played, among: st.leaders }; return false; }
      return true;
    }
    return false;
  }

  /* ---------- Chapter starts and ends ---------- */
  function startChapter(): void {
    P.cover = false; P.i = 0; P.rev = false; P.justRev = false;
    switch (CH()) {
      case 'cartas': P.q = []; P.ans = []; P.dbl = false; P.imp = 0; for (let k = 0; k < 3; k++) { const c = dealNext(); if (c) P.q.push(c); } break;
      case 'duelos': P.duels = buildDuels(); P.di = 0; P.picked = null; break;
      case 'queres': P.pq = dos.pickWants(ALL, shuffled(PARTIES), inBig, mine, N_WANTS); P.pans = []; P.rx = {}; break;
      case 'linhas': P.top = scoring.keepTop(PARTIES, total(), N_CLOSE); buildLines(); break;
      case 'dossie': P.dtab = 0; P.dosIn = false; P.dj = -1; P.dsum = false; break;
      case 'final': { P.fq = []; P.fans = []; P.sudden = null; const c = finalCands(P.fin)[0]; if (c) P.fq.push(c); else { P.ranOut = true; next(); return; } break; }
      case 'boletim': if (!P.finished) { P.finished = true; S.track('finish:percurso' + bucket()); } break;
    }
    S.track('step:p-' + CH());
  }
  /** The funnel: only `keep` stay; the rest leave at chapter `at`, each with a one-line reason (shown at the reveal and on the result). */
  function cutTo(keep: string[], at: Ch, why: (p: string) => string): void {
    P.cut.push(...P.alive.filter(p => !keep.includes(p)).map(p => ({ p, at, why: why(p) })));
    P.alive = P.alive.filter(p => keep.includes(p));
  }
  const dossierItems = (p: string): dos.Item[] => dos.proposalsFor(ALL.filter(l => !P.pq.includes(l)), p, mine).items;
  const reacted = (p: string): number => { const r = dos.reactionsFor(dossierItems(p), P.dos); return r.y + r.n; };
  const dossierReady = (): boolean => P.fin.every(p => reacted(p) >= dos.reactionsNeeded(dossierItems(p)));
  /** The dossier's cursor: the fact card (-1), then each proposal of the finalist, then the next finalist, then the summary. */
  const dosItems = (): number => dossierItems(P.fin[Math.min(P.dtab, P.fin.length - 1)]).length;
  function dosNext(): void {
    if (P.dj + 1 < dosItems()) { P.dj++; return; }
    if (P.dtab + 1 < P.fin.length) { P.dtab++; P.dj = -1; } else P.dsum = true;
  }
  function dosBack(): void {
    if (P.dsum) { P.dsum = false; P.dj = dosItems() - 1; return; }
    if (P.dj >= 0) { P.dj--; return; }
    if (P.dtab > 0) { P.dtab--; P.dj = dosItems() - 1; }
  }
  /** On to the next chapter's cover. Only the red lines take parties out of the game (RULE_FUNIL); the final is skipped when only one party is left. */
  function next(): void {
    if (CH() === 'cartas') record(P.ans, 'percurso');
    if (CH() === 'linhas') {
      const sc = total();
      P.fin = scoring.finalistsOf(P.alive, markedLines(), sc, N_FINALISTS);
      cutTo(P.fin, 'linhas', p => { const x = crosses(p); return x ? `votou contra ${pl(x, 'linha tua', 'linhas tuas')}` : `cruzou tantas linhas como outros, mas estava mais longe de ti (${sc[p].pct ?? '—'}%)`; });
    }
    if (CH() === 'final') record(finalAnswered(), 'percurso');
    P.ch = Math.min(P.ch + 1, CHAPTERS.length - 1); P.cover = true; P.i = 0; P.rev = false;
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
  /** The committees of the reader's themes: how a deputy's most frequent committee is matched to them. */
  const readerCommittees = (): Set<string> => new Set(THEMES.filter(t => P.themes.some(k => t.laws.some(l => inPick(k, l)))).map(t => t.name.trim()));
  const initials = (name: string): string => { const w = name.trim().split(/\s+/); return ((w[0]?.[0] ?? '') + (w.length > 1 ? w[w.length - 1][0] : '')).toUpperCase(); };

  /** «Falou ou fez?»: one dot per law the finalist wrote in the reader's themes. */
  function strip(laws: Law[]): string {
    const t = dos.tally(laws), r = cand.lawDots(laws.map(dos.outcomeOf));
    if (!r.total) return '';
    return `<div class="dos-strip"><p class="dos-q">Falou ou fez?</p><div class="dots" role="img" aria-label="${r.total} leis: ${t.lei} viraram lei, ${t.curso} em curso, ${t.caiu} rejeitadas">${r.dots.map((o, k) => `<i class="o-${o}" style="--i:${k}"></i>`).join('')}${r.more ? `<small>+${r.more}</small>` : ''}</div>
      <p class="dos-leg"><i class="o-lei"></i>virou lei <i class="o-curso"></i>em curso <i class="o-caiu"></i>rejeitada</p></div>`;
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
  function candidatesSec(p: string): string {
    const dist = S.district(), deps = S.deputiesLoaded();
    if (!deps) return `<section class="dos-s"><h3>Os teus candidatos</h3><p class="dos-sum muted">A carregar…</p></section>`;
    const districts = [...new Set(deps.map(x => x.district))].sort((a, b) => a.localeCompare(b, 'pt'));
    const pick = `<label class="dsel">${dist ? 'O teu círculo:' : 'Em que círculo votas?'} <select data-act-change="district"><option value="">${dist ? 'Mudar…' : 'Escolhe'}</option>${districts.map(x => `<option ${x === dist ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label><p class="small muted">O círculo fica só neste aparelho.</p>`;
    if (!dist) return `<section class="dos-s"><h3>Os teus candidatos</h3><p class="dos-sum">O teu voto elege deputados do teu círculo. Diz qual é e vês quem seria.</p>${pick}</section>`;
    const row = cand.seatRow(deps, dist, PARTIES), mine = row.find(x => x.party === p)?.n ?? 0, r = cand.candidatesOf(deps, counts, p, dist, readerCommittees());
    const seats = `<div class="seats" role="img" aria-label="${esc(dist)} elege ${deps.filter(x => x.district === dist).length} deputados">${row.map(x => Array.from({ length: x.n }, () => `<i class="${x.party === p ? 'me' : ''}" style="--c:${colorOf(x.party)}"></i>`).join('')).join('')}</div>`;
    const cards = r.list.map(c => `<article class="cd" style="--c:${colorOf(p)}"><span class="cd-av" aria-hidden="true">${esc(initials(c.name))}</span><div><a href="/deputado/${esc(c.id)}" target="_blank" rel="noopener"><b>${esc(c.name)}</b></a>
      <p class="cd-b">${c.onTheme ? '<span class="cd-t">★ escreve nos teus temas</span>' : ''}<span>${pl(c.initiatives, 'iniciativa', 'iniciativas')}${c.approved ? ` (${c.approved} aprovadas)` : ''}</span><span>${pl(c.speeches, 'intervenção', 'intervenções')}</span>${c.dissent ? `<span class="cd-d">votou diferente do grupo ${c.dissent}×</span>` : ''}</p>${c.top ? `<small class="muted">Mais escreve sobre: ${esc(c.top)}</small>` : ''}</div></article>`).join('');
    return `<section class="dos-s cds"><h3>Os teus candidatos</h3>${seats}
      <p class="dos-sum">${esc(dist)} elege ${deps.filter(x => x.district === dist).length} deputados. <b>${esc(p)}</b> tem ${mine}.</p>
      ${r.total ? `<p class="small muted">Os ${Math.min(3, r.total)} de ${esc(p)} que mais escreveram${readerCommittees().size ? ' nos teus temas' : ''}, dos ${r.total} que tem aqui:</p>${cards}` : ''}${pick}</section>`;
  }

  /* ---------- Screens ---------- */
  /** What the chapter that just ended found, in one line, on the next cover. */
  function takeaway(): string {
    const sc = pooled(), best = Math.max(...PARTIES.map(p => sc[p].pct ?? -1));
    switch (CH()) {
      case 'queres': return P.themes.length ? `Os teus temas: ${P.themes.map(k => esc(PICKS.find(t => t.key === themeOfPick(k))?.label ?? '')).join(', ')}.` : '';
      case 'cartas': { const n = P.pans.filter(a => a && a !== 'skip').length; return n ? `Disseste o que querias em ${pl(n, 'proposta', 'propostas')}: quem as escreveu já se aproximou ou afastou. Agora, como votaram.` : ''; }
      case 'duelos': return `Respondeste a ${pl(P.ans.filter(x => x.a !== 'skip').length, 'carta', 'cartas')}. Ninguém saiu: só se mexeram no mapa.`;
      case 'linhas': return `Escolheste em ${pl(P.duels.filter(d => d.pick).length, 'duelo', 'duelos')}. Agora, as linhas vermelhas decidem quem vai à final.`;
      case 'dossie': return `Depois das linhas vermelhas ficam ${P.fin.length} partidos: os que cruzaram menos.`;
      case 'final': return P.fin.length === 1 ? `Só ${esc(P.fin[0])} cruzou menos linhas do que os outros: não há final.` : `Na final: ${list(P.fin)}.`;
      case 'boletim': { const r = resultWho(); return r.tie ? `A final ficou empatada: ${list(r.who)}.` : `O teu percurso acabou em ${esc(r.who[0])}.`; }
      default: return '';
    }
  }
  function cover(): string {
    const c = CHAPTERS[P.ch], k = P.ch + 1, solo = c.id === 'final' && P.fin.length === 1;
    const showMap = P.ch >= 2;
    const btn = solo ? 'Ver o teu boletim' : P.ch === 0 ? 'Começar' : `Começar o capítulo ${k}`;
    const title = solo ? 'Sem final' : c.t, what = solo ? `Só ${esc(P.fin[0])} cruzou menos linhas vermelhas do que os outros. Não há duelo final: o teu resultado já está decidido.` : c.what;
    return `<div class="pt-cover ch-${c.id}">${timeline(P.ch, false)}
      <div class="pt-hero"><span class="pt-big" aria-hidden="true">${k}</span><div><p class="pt-k">Capítulo ${k} de ${CHAPTERS.length} · ${esc(c.m)}</p><h2>${esc(title)}</h2><p class="pt-what">${solo ? what : esc(what)}</p></div></div>
      ${takeaway() && !solo ? `<p class="pt-take">${takeaway()}</p>` : ''}
      ${showMap ? radar({ named: P.revealed }) : ''}
      <button class="btn primary wide" data-act="${solo ? 'p-skip' : 'p-go'}">${btn}</button>
      ${P.ch === 0 ? `<p class="pt-before">Primeira vez? <button type="button" class="link" data-act="open" data-arg="primeira">Posso votar?</button> · <a href="/explicador/" target="_blank" rel="noopener">Como funciona o Parlamento</a></p>` : ''}
    </div>`;
  }
  function temas(): string {
    const at = (key: string) => P.themes.findIndex(p => themeOfPick(p) === key);
    const narrow = PICKS.filter(t => at(t.key) >= 0 && t.subs.length).map(t => {
      const cur = P.themes[at(t.key)], b = (key: string, label: string, color: string | null, n: number) =>
        `<button type="button" class="${cur === key ? 'on' : ''}" data-act="sub" data-arg="${esc(key)}" aria-pressed="${cur === key}" ${n ? '' : 'disabled'}>${color ? `<i style="background:${esc(color)}"></i>` : ''}${esc(label)} <b>${n}</b></button>`;
      return `<div class="choice tsubs" role="group" aria-label="${esc(t.label)}"><span class="choice-label">${esc(t.label)}:</span>${b(t.key, 'Tudo', null, t.count)}${t.subs.map(s => b(s.key, s.label, s.color, s.count)).join('')}</div>`;
    }).join('');
    return `<div class="intro"><h2>O que te preocupa?</h2><p>Escolhe <b>até 3 temas</b> <span class="tcount">${P.themes.length} de 3</span>. O 1.º é o que mais te pesa: tem mais cartas e decide quem se mexe.</p></div>
      <div class="tiles" role="group" aria-label="Temas">${PICKS.map(t => {
        const k = at(t.key), on = k >= 0;
        return `<button type="button" class="tile" data-act="theme" data-arg="${esc(t.key)}" aria-pressed="${on}" ${!on && (P.themes.length >= 3 || !t.count) ? 'disabled' : ''}><span class="tname">${on ? `<em class="tnum">${k + 1}</em>` : `<i class="tsq" style="background:${esc(t.color)}"></i>`}${esc(t.label)}</span><small class="n">${t.count} leis</small></button>`;
      }).join('')}</div>${narrow}
      <div class="choice life" role="group" aria-label="Isto afeta-te?"><span class="choice-label">Isto afeta-te?</span>${Object.entries(LIFE).map(([k, v]) => `<button type="button" class="${P.life.includes(k) ? 'on' : ''}" data-act="life" data-arg="${k}" aria-pressed="${P.life.includes(k)}">${esc(v.label)}</button>`).join('')}</div>
      <div class="ready"><p>${P.themes.length ? 'As cartas e os duelos vêm destes temas primeiro. «Isto afeta-te?» só muda a ordem.' : 'Escolhe pelo menos um.'}</p><button class="btn primary wide" data-act="p-done" ${P.themes.length ? '' : 'disabled'}>Continuar</button></div>`;
  }
  /** The back of a card while the parties are still anonymous: how many voted like you, as the map's own neutral dots. */
  function blindBack(law: Law, a: Ans, dbl = false): string {
    const same = a === 'skip' ? [] : PARTIES.filter(p => law.pos[p] === a);
    const say = a === 'skip' ? 'Não sei: não conta.' : `<b>${same.length} de ${PARTIES.length}</b> partidos votaram como tu.${dbl ? ' Esta carta conta a dobrar.' : ''}`;
    return `<div class="fb"><div class="fb-say">${say}</div>${radar({ named: false, mini: true, moods: P.rx, hop: P.rxNew })}<span class="pt-dots" aria-hidden="true">${PARTIES.map(p => `<i class="${same.includes(p) ? 'on' : ''}" style="--nc:${P.nc[p]}"></i>`).join('')}</span><p class="fb-meta">${secretLine(law)}</p><p class="small muted">Os nomes aparecem no capítulo 6.</p></div>`;
  }
  function cartas(): string {
    const law = P.q[P.i], a = P.ans[P.i], more = P.q.length < N_CARDS, last = P.i + 1 >= P.q.length && !more;
    return `<div class="swp"><div class="q-top"><b>${P.i + 1} de ${N_CARDS}</b>${S.dots(N_CARDS, P.i, P.rev)}</div>
      ${swipeCard(law, { rev: P.rev, justRev: P.justRev, back: P.rev ? blindBack(law, a.a, !!a.double) : '', last, x2: P.dbl, other: !mine(law), secret: true, plain: true })}
      ${P.rev ? `<button class="btn primary wide" data-act="next">${last ? 'Fechar o capítulo' : 'Próxima carta'}</button>` : `${swipeButtons()}<div class="ans-row"><button class="link" data-act="ans" data-arg="skip">Não sei</button><button class="joker" data-act="imp" aria-pressed="${P.dbl}" ${!P.dbl && P.imp >= scoring.MAX_IMPORTANT ? 'disabled' : ''}>Importa-me muito (×2) · ${P.dbl ? 'nesta carta' : `${scoring.MAX_IMPORTANT - P.imp} por usar`}</button></div>`}</div>`;
  }
  function duelos(): string {
    const d = P.duels[P.di];
    if (!d) return `<div class="dec"><h2>Não há leis para duelos</h2><p class="muted">Os teus temas não deram pares que separem os partidos.</p><button class="btn primary wide" data-act="p-done">Continuar</button></div>`;
    const side = (k: 'a' | 'b', l: Law) => `<div class="duel ${P.picked === k ? 'won' : P.picked && P.picked !== 'none' ? 'lost' : ''}">
      <span class="duel-k">Lei ${k === 'a' ? 1 : 2}</span><span class="q-theme">${themeLabel(l.theme)}</span>
      ${lawHead(l, 'duel')}
      <p class="q-date">Votada a ${dt(l.date)} · autor em segredo</p>${whatIsIt(l)}
      <button class="btn primary wide" data-act="pick" data-arg="${k}" ${P.picked ? 'disabled' : ''}>Esta passa</button></div>`;
    return `<div class="duels-w"><div class="q-top"><b>Duelo ${P.di + 1} de ${P.duels.length}</b>${S.dots(P.duels.length, P.di, !!P.picked)}</div>
      <p class="duel-q">Só uma das duas pode passar. Qual escolhes?</p>
      <div class="duel-row">${side('a', d.a)}<span class="vs" aria-hidden="true">ou</span>${side('b', d.b)}</div>
      <div class="ans-row"><button class="link" data-act="pick" data-arg="none" ${P.picked ? 'disabled' : ''}>Nenhuma / não sei</button></div>${ruleBox(RULE_DUELS)}</div>`;
  }
  function linhas(): string {
    const n = marked().length, max = maxLines(), order = P.mo.filter(id => P.marks[id]);
    const card = (l: Law) => {
      const m = P.marks[l.id], full = n >= max && !m;
      return `<div class="lc ${m ? 'on ' + (m === 'F' ? 'must' : 'never') : ''}">${m ? `<span class="rib">Linha vermelha ${order.indexOf(l.id) + 1} · ${m === 'F' ? 'tem de passar' : 'não pode passar'}</span>` : ''}<span class="lth">${themeLabel(l.theme)}${!mine(l) ? ' · de outro tema' : ''}</span>${lawHead(l, 'line')}${lawNotes(l)}
        <div class="lc-b"><button class="ob must ${m === 'F' ? 'on' : ''}" data-act="mark" data-arg="${esc(l.id)}|F" aria-pressed="${m === 'F'}" ${full ? 'disabled' : ''}>Tem de passar</button><button class="ob never ${m === 'C' ? 'on' : ''}" data-act="mark" data-arg="${esc(l.id)}|C" aria-pressed="${m === 'C'}" ${full ? 'disabled' : ''}>Não pode passar</button></div></div>`;
    };
    return `<div class="dec"><h2 style="font-size:23px">O que é inegociável para ti?</h2>
      ${P.themes.length && P.lines.filter(inBig).length < 3 ? `<p class="small ini-v">Há poucas leis de ${esc(theme1())} em que os partidos que ficaram votem de forma diferente: ${P.lines.filter(inBig).length ? 'só ' + P.lines.filter(inBig).length : 'nenhuma'} aparece${P.lines.filter(inBig).length === 1 ? '' : 'm'} aqui. As outras são de outros temas.</p>` : ''}<p class="muted small">Marca ${max === 3 ? '3' : `3 a ${max}`}. Leis em que os partidos mais parecidos contigo votaram de forma diferente. Quem votou ao contrário cruza a tua linha.</p>
      <div class="slots" aria-live="polite">${Array.from({ length: max }, (_, k) => `<span class="slot ${k < n ? 'f' : ''}">${k + 1}</span>`).join('')}<span>${n} de ${max} marcadas</span></div>
      <div class="lgrid">${P.lines.slice(0, 5).map(card).join('')}</div>${P.lines.length > 5 ? `<details class="rule more" data-keep="morelines"><summary>Mais ${P.lines.length - 5} leis (opcional)</summary><div class="lgrid">${P.lines.slice(5).map(card).join('')}</div></details>` : ''}
      <div class="ready"><p><b>${n} de ${max}</b> marcadas${n < MIN_LINES ? `: marca pelo menos ${MIN_LINES}` : ''}.</p><button class="btn primary wide" data-act="p-done" ${n >= MIN_LINES ? '' : 'disabled'}>Fechar o capítulo</button></div>${ruleBox(RULE_LINES)}</div>`;
  }
  /** The anonymous name of a party until the masks come off: its number round the map (the order of its spot), with its neutral colour. */
  const anonName = (p: string): string => `Partido ${[...PARTIES].sort((x, y) => P.ang[x] - P.ang[y]).indexOf(p) + 1}`;
  const anonChip = (p: string): string => `<span class="chip"><i style="background:${P.nc[p]};border-radius:50%"></i>${anonName(p)}</span>`;
  /** The back of a proposal: who wrote it (still anonymous, its colour on the map), what became of it, and the map with the author reacting. */
  function wantBack(law: Law, a: Ans): string {
    const by = law.auth.split(', ').filter(p => PARTIES.includes(p)), o = dos.outcomeOf(law);
    const what = o === 'lei' ? 'Virou lei.' : o === 'caiu' ? 'Foi chumbada.' : 'Ainda está a caminho.';
    const say = a === 'skip' ? 'Não sei: não conta.' : `Escreveu-a ${by.map(anonChip).join(' e ')}. ${a === 'F' ? `Querias: ${by.length > 1 ? 'aproximam-se' : 'aproxima-se'} de ti.` : `Não querias: ${by.length > 1 ? 'afastam-se' : 'afasta-se'} de ti.`}`;
    return `<div class="fb"><div class="fb-say">${say}</div>${radar({ named: false, mini: true, moods: P.rx, hop: P.rxNew })}<p class="fb-meta"><span class="dl-out o-${o}">${what}</span></p><p class="small muted">Os nomes aparecem no capítulo 6.</p></div>`;
  }
  /** «O que queres»: real proposals written by the parties, the authors hidden. «Queria» brings the author closer on the map, «não queria» pushes it away (RULE_QUERES). Nobody leaves here. */
  function queres(): string {
    if (!P.pq.length) return `<div class="dec"><h2>Não há propostas dos partidos nos teus temas</h2><p class="muted">Nesta legislatura, os partidos não apresentaram propostas que tenham ido a votos nestes temas. O jogo segue só com os votos.</p><button class="btn primary wide" data-act="p-done">Continuar</button></div>`;
    const law = P.pq[P.i], a = P.pans[P.i], last = P.i + 1 >= P.pq.length;
    return `<div class="swp"><div class="q-top"><b>${P.i + 1} de ${P.pq.length}</b>${S.dots(P.pq.length, P.i, P.rev)}</div>
      <p class="pq-ask">Uma proposta que um partido escreveu e levou a votos. <b>Querias que passasse?</b></p>
      ${swipeCard(law, { rev: P.rev, justRev: P.justRev, back: P.rev ? wantBack(law, a) : '', last, other: !mine(law), secret: true, plain: true, labels: ['Não queria', 'Queria'] })}
      ${P.rev ? `<button class="btn primary wide" data-act="next">${last ? 'Fechar o capítulo' : 'Próxima proposta'}</button>` : `<div class="hint"><span>‹ Não queria</span><span></span><span>Queria ›</span></div><div class="ans"><button class="btn" data-act="ans" data-arg="C">Não queria</button><button class="btn" data-act="ans" data-arg="F">Queria</button></div><div class="ans-row"><button class="link" data-act="ans" data-arg="skip">Não sei</button></div>`}${ruleBox(RULE_QUERES)}</div>`;
  }
  /** «Quem saiu, e porquê»: the funnel stage by stage, with the parties that left and the reason. */
  function funnel(extra: Cut[] = []): string {
    let n = PARTIES.length;
    const cuts = [...P.cut, ...extra];
    const rows = (['queres', 'cartas', 'duelos', 'linhas', 'dossie', 'final'] as Ch[]).map(at => {
      const c = cuts.filter(x => x.at === at);
      if (!c.length) return '';
      const from = n; n -= c.length;
      return `<li><span class="fn-s"><b>${STAGE[at]}</b><i>${from} → ${n}</i></span><span class="fn-p">${c.map(x => `<span class="fn-x" style="--c:${colorOf(x.p)}"><i></i><b>${esc(x.p)}</b><small>${esc(x.why)}</small></span>`).join('')}</span></li>`;
    }).join('');
    return rows ? `<ol class="fn">${rows}</ol>` : '<p class="small muted">Ninguém saiu: faltavam respostas para medir.</p>';
  }
  function revelar(): string {
    if (!P.revealed) return `<div class="dec pt-rev"><p class="dec-k">Capítulo 6</p><h2>Até agora, escolheste sem saber quem é quem.</h2>${radar({ named: false, big: true })}
      <button class="btn primary wide" data-act="unmask">Tirar as tarjas</button><p class="small muted">Nada muda nas tuas respostas: só aparecem os nomes.</p></div>`;
    const vote = pooled(), wa = want(), lines = marked().length > 0, pc = (v: number | null) => v === null ? '<span class="muted">—</span>' : `<b>${v}%</b>`;
    const rows = P.fin.map(p => {
      const x = crosses(p), w = wa[p];
      return `<tr><th scope="row">${chip(p)}<small>${esc(nameOf(p))}</small></th><td>${w.m ? `${pc(w.pct)}<small>${w.s} de ${w.m} propostas</small>` : '<span class="muted">sem propostas</span>'}</td><td>${pc(vote[p].pct)}</td>${lines ? `<td>${x ? `<b class="fc-bad">${x}</b>` : '<span class="muted">0</span>'}</td>` : ''}</tr>`;
    }).join('');
    const n = P.fin.length;
    return `<div class="dec pt-rev"><p class="dec-k">Os nomes</p><h2>${n === 1 ? `Chegou ao fim ${list(P.fin)}` : `Chegaram ao fim ${list(P.fin)}`}</h2>
      <p class="pt-lede">${n > 1 ? `Estes são os partidos que menos cruzaram as tuas linhas vermelhas. Agora vais conhecer cada um, no dossiê: o que fez nos teus temas e mais propostas que escreveu, para dizeres se as querias. <b>Depois, a final decide.</b>` : 'Antes do resultado, vês o que fez nos teus temas.'}</p>
      <table class="fct"><thead><tr><th scope="col">Partido</th><th scope="col">Quer o que queres<small>propostas que querias</small></th><th scope="col">Vota como tu<small>cartas e duelos</small></th>${lines ? '<th scope="col">Linhas<small>que cruzou</small></th>' : ''}</tr></thead><tbody>${rows}</tbody></table>
      ${radar({ named: true, flip: true, mini: true, moods: Object.fromEntries(P.fin.map(p => [p, 'clap' as Mood])) })}
      <details class="rule more" data-keep="saiu"><summary>Quem saiu, e porquê</summary>${funnel()}</details>
      <button class="btn primary wide" data-act="dos-in">Abrir o dossiê: começa ${esc(P.fin[0])}</button>${ruleBox(RULE_FUNIL + ' ' + RULE_POOL)}</div>`;
  }
  /** The proposals and the votes against that the dossier shows for one party, in the reader's themes. */
  function dossierOf(p: string) {
    const { items, inThemes } = dos.proposalsFor(ALL, p, mine);
    return { items, inThemes, against: dos.spreadPick(dos.votedAgainst(ALL, p, mine), dos.SHOWN), t: dos.tally(inThemes), co: dos.companyOf(ALL, p, PARTIES, mine), gv: dos.governoSupport(ALL, p, mine) };
  }
  const dossierLaws = (): Law[] => { const p = P.fin[Math.min(P.dtab, P.fin.length - 1)]; if (!p) return []; const d = dossierOf(p); return d.items.map(i => i.law); };
  const outLabel = (l: Law): string => { const o = dos.outcomeOf(l); return o === 'lei' ? 'Virou lei' : o === 'caiu' ? (l.stage.includes('final') ? 'Chumbada na votação final' : 'Chumbada na primeira votação') : `Em curso: ${l.stage || 'passou à fase seguinte'}`; };
  const lawCard = (l: Law, o: { react?: boolean; other?: boolean; by?: boolean; secret?: boolean; note?: string }): string => {
    const oc = dos.outcomeOf(l), r = P.dos[l.id], blk = o.secret ? [] : dos.againstIt(l, PARTIES);
    return `<article class="dl"><div class="dl-top"><span class="dl-out o-${oc}">${esc(outLabel(l))}</span><span class="dl-d">${dt(l.date)}</span>${o.other ? '<span class="dl-ot">outro tema</span>' : ''}${o.note ?? ''}</div>
      ${o.by ? `<p class="dl-by">Proposta de ${l.auth.split(', ').map(a => PARTIES.includes(a) ? chip(a) : `<span class="chip">${esc(a)}</span>`).join(' ')}</p>` : ''}
      ${lawHead(l, 'line', true)}
      ${blk.length ? `<p class="dl-bl">Votaram contra: ${chips(blk)}</p>` : ''}
      ${o.react ? `<div class="dl-b"><button type="button" class="ob must ${r === 'y' ? 'on' : ''}" data-act="dos" data-arg="${esc(l.id)}|y" aria-pressed="${r === 'y'}">Sim, queria</button><button type="button" class="ob never ${r === 'n' ? 'on' : ''}" data-act="dos" data-arg="${esc(l.id)}|n" aria-pressed="${r === 'n'}">Não queria</button></div>` : ''}</article>`;
  };
  /** «O dossiê», one finalist at a time: what it did in the reader's themes, then its proposals one by one («quero» / «não quero»), then who stays. */
  function dossie(): string {
    if (!P.dosIn) return revelar();
    const fin = P.fin, i = Math.min(P.dtab, fin.length - 1), p = fin[i], items = dossierItems(p);
    const done = (q: string) => reacted(q) >= dos.reactionsNeeded(dossierItems(q));
    const step = `<ol class="dstep" aria-label="Finalistas">${fin.map((q, k) => `<li><button type="button" class="ds ${!P.dsum && k === i ? 'on' : ''} ${done(q) ? 'ok' : ''}" data-act="dj-go" data-arg="${k}" style="--c:${colorOf(q)}" ${!P.dsum && k === i ? 'aria-current="step"' : ''}><i></i>${esc(q)}${done(q) ? ' ✓' : ''}</button></li>`).join('')}<li><button type="button" class="ds ${P.dsum ? 'on' : ''}" data-act="dj-go" data-arg="sum" ${dossierReady() ? '' : 'disabled'}>Resultado</button></li></ol>`;
    const wanted = (q: string) => { const x = dos.reactionsFor(dossierItems(q), P.dos); return { y: x.y, tot: x.y + x.n, share: x.share }; };
    if (P.dsum) {
      const rows = fin.slice().sort((a, b) => (wanted(b).share ?? -1) - (wanted(a).share ?? -1)).map(q => {
        const x = wanted(q);
        return `<div class="dsum-r" style="--c:${colorOf(q)}"><span class="dsum-p"><i></i><b>${esc(q)}</b><small>${esc(nameOf(q))}</small></span><span class="bud-bar"><i style="width:${x.tot ? Math.round(100 * x.y / x.tot) : 0}%"></i></span><span class="dsum-n">querias <b>${x.y} de ${x.tot}</b></span></div>`;
      }).join('');
      return `<div class="dec pt-dos">${step}<p class="dec-k">O dossiê · resumo</p><h2>De quem querias mais propostas?</h2><div class="dsum">${rows}</div><p class="ini-v" aria-live="polite">Isto entra em «quer o que tu queres», no mapa e no resultado. ${fin.length > 1 ? `Vão à final ${list(fin)}.` : ''}</p>
        <button class="btn primary wide" data-act="p-done">${fin.length > 1 ? 'Ir para a final' : 'Ver o resultado'}</button><button class="link" data-act="dj-back">Voltar à última proposta</button>${ruleBox(RULE_DOSSIE)}</div>`;
    }
    if (P.dj >= 0 && items[P.dj]) {
      const it = items[P.dj];
      return `<div class="dec pt-dos">${step}<p class="dec-k" style="color:${colorOf(p)}">${esc(p)} · proposta ${P.dj + 1} de ${items.length}</p><h2>Querias que isto passasse?</h2>
        <p class="muted small">Uma proposta de lei que ${chip(p)} apresentou nos teus temas. Conta em «quer o que tu queres».</p>
        ${lawCard(it.law, { react: true, other: it.other })}
        <button class="link" data-act="dj-back">Voltar</button>${ruleBox(RULE_DOSSIE)}</div>`;
    }
    const d = dossierOf(p), vote = pooled()[p], wa = want()[p], x = crosses(p), t = d.t, nT = d.inThemes.length;
    const tile = (n: number, l: string, c: string) => `<div class="dstat ${c}"><b>${n}</b><span>${l}</span></div>`;
    const stats = nT ? `<div class="dstats">${tile(nT, nT === 1 ? 'proposta' : 'propostas', '')}${tile(t.lei, t.lei === 1 ? 'virou lei' : 'viraram lei', 'g')}${tile(t.caiu, t.caiu === 1 ? 'chumbada' : 'chumbadas', 'r')}${t.curso ? tile(t.curso, 'em curso', 'm') : ''}</div>` : '<p class="dos-sum">Não apresentou nenhuma proposta de lei nos teus temas nesta legislatura.</p>';
    const c0 = d.co.close[0], far = d.co.far;
    const how = [c0 ? `Quem vota mais como ${esc(p)}, nos teus temas: ${chip(c0.p)} <b>${c0.pct}%</b> das vezes.${far ? ` Quem menos: ${chip(far.p)} <b>${far.pct}%</b>.` : ''}` : '', d.gv.n ? `Das propostas do Governo nestes temas, votou a favor de <b>${d.gv.yes} em ${d.gv.n}</b>.` : ''].filter(Boolean).map(s => `<p>${s}</p>`).join('');
    const go = items.length ? `Ver ${items.length === 1 ? 'mais uma proposta' : `mais ${items.length} propostas`} de ${esc(p)}` : i + 1 < fin.length ? `Seguir para ${esc(fin[i + 1])}` : 'Ver o resultado';
    return `<div class="dec pt-dos">${step}
      <section class="dhero" style="--c:${colorOf(p)}"><p class="dh-k">Finalista ${i + 1} de ${fin.length}</p><h2>${esc(p)}</h2><p class="dh-n">${esc(nameOf(p))}</p>
        <p class="dh-l">${wa.m ? `Querias <b>${wa.s} de ${wa.m}</b> propostas suas · ` : ''}vota como tu em <b>${vote.pct ?? '—'}%</b> das cartas e duelos${marked().length ? (x ? ` · <b class="fc-bad">votou contra ${pl(x, 'linha tua', 'linhas tuas')}</b>` : ' · não votou contra nenhuma linha tua') : ''}</p></section>
      ${x ? crossedList(p) : ''}
      <h3 class="dos-t">O que fez nos teus temas</h3>${stats}
      ${how ? `<h3 class="dos-t">Como vota</h3><div class="dhow">${how}</div>` : ''}
      <p class="pt-next">${items.length ? `A seguir vês ${items.length === 1 ? 'uma proposta' : `${items.length} propostas`} de ${esc(p)}, uma de cada vez, e dizes se a querias.` : `Como não há propostas para ler, segue-se ${i + 1 < fin.length ? esc(fin[i + 1]) : 'o resultado'}.`}</p>
      <button class="btn primary wide" data-act="dj-next">${go}</button>${i > 0 ? '<button class="link" data-act="dj-back">Voltar</button>' : ''}
      ${ruleBox(RULE_DOSSIE)}</div>`;
  }
  function final(): string {
    const law = P.fq[P.i], a = P.fans[P.i], n = P.fans.slice(0, P.i).filter(x => x !== 'skip').length;
    const say = a === 'skip' ? 'Não sei: não gasta carta.' : `<span>Pontos desta carta:</span><span class="chips">${P.fin.map(p => { const v = pts(a as Ans, law.pos[p]); return v === null ? '' : `${chip(p)}<b>+${v}</b>`; }).join('')}</span>`;
    const fs = finalState();
    return `<div class="swp"><p class="pt-score">${P.fin.map(p => `<span style="--c:${colorOf(p)}"><i></i>${esc(p)} <b>${fs.w[p]}</b></span>`).join('')}</p>
      <div class="q-top"><b>${P.sudden ? `Desempate · carta ${n - P.sudden.at + 1}` : `Carta ${n + 1} de 5`}</b>${S.dots(Math.max(5, P.fq.length), P.i, P.rev)}</div>
      ${swipeCard(law, { rev: P.rev, justRev: P.justRev, back: P.rev ? backFace(law, { a: a as Ans }, say, P.fin, true) : '', other: !mine(law), secret: true, plain: true })}
      ${P.rev ? '<button class="btn primary wide" data-act="next">Seguinte</button>' : `${swipeButtons()}<div class="ans-row"><button class="link" data-act="ans" data-arg="skip">Não sei</button></div>`}${ruleBox(RULE_FINAL)}</div>`;
  }
  function boletim(): string {
    const { who, tie } = resultWho(), w = tie ? null : who[0];
    const all = [...P.ans, ...finalAnswered()];
    const cs = scoreOf(P.ans), ds = scoring.duelScoreOf(PARTIES, P.duels), fs = finalState(), solo = P.fin.length === 1, pool = total(), vote = pooled(), wa = want();
    const said = P.ans.filter(x => x.a !== 'skip').length, counted = (p: string) => P.duels.filter(d => scoring.duelPts(d, p) !== null).length;
    const checks: scoring.Checks = w ? {
      cartas: said >= scoring.MIN_CARDS ? scoring.nearTop(cs, w) : null,
      duelos: counted(w) >= scoring.MIN_DUELS ? scoring.nearTop(ds, w) : null,
      linhas: marked().length ? crosses(w) === 0 : null,
      final: !solo && realFinal() ? true : null
    } : { cartas: null, duelos: null, linhas: null, final: false };
    const cert = scoring.certaintyOf(checks, tie);
    // The last stage of the funnel: who lost the final (the winner is not «out»).
    const finLoss: Cut[] = !tie && !solo && w ? P.fin.filter(p => p !== w).map(p => ({ p, at: 'final' as Ch, why: `${fs.w[p]} pontos contra ${fs.w[w]}` })) : [];
    const CW: Record<scoring.Certainty, [string, string]> = {
      firme: ['Firme', 'Cartas, duelos, linhas e final apontaram para o mesmo partido.'],
      boa: ['Boa', 'Só uma parte do jogo apontou para outro partido.'],
      dividida: ['Dividida', tie ? 'A final não os separou: estás mesmo entre eles.' : 'Cada parte do jogo apontou para o seu partido.'],
      pouca: ['Pouca', 'Mediram poucos instrumentos: responde a mais cartas da próxima vez.']
    };
    // The path: what each instrument pointed to on its own. Never a new score, only who led it.
    const lead = (sc: Record<string, Score>): string[] => scoring.shortlistOf(PARTIES, sc, 1);
    const least = (): string[] => { const c = PARTIES.map(p => [p, crosses(p)] as const), m = Math.min(...c.map(x => x[1])); return c.filter(x => x[1] === m).map(x => x[0]); };
    const lt = lead(ds)[0];
    const ptsTo: [string, string[] | null][] = [
      ['Cartas', said >= scoring.MIN_CARDS ? lead(cs) : null],
      ['Duelos', lt && counted(lt) >= scoring.MIN_DUELS ? lead(ds) : null],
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
      return `<div class="bv-proof"><div class="bv-sq" role="img" aria-label="${m} de ${n}">${Array.from({ length: n }, (_, k) => `<i class="${k < m ? 'y' : ''}" style="--i:${k}"></i>`).join('')}</div><p>Em <b>${n} leis reais</b> desta legislatura, ${esc(p)} votou como tu em <b>${m}</b>.</p></div>`;
    }).join('');
    const against = who.map(p => scoring.disagreements(p, all).slice(0, 3).map(x => `<div class="rl"><span class="rl-t">«${esc(x.law.title.trim())}» · disseste <b>${ANS_LABEL[x.a]}</b></span>${posLine(x.law, [p])}${srcOf(x.law)}</div>`).join('')).join('');
    // «Tema a tema»: each picked theme scored on its own, so a winner that is weak in the first theme shows.
    const trows = scoring.themeBreakdown(PARTIES, all, P.themes.map(k => ({ key: k, has: (l: Law) => inPick(k, l) })));
    const themesSec = trows.length ? `<section class="bt"><h3>Tema a tema</h3>${trows.map((t, k) => {
      const lead = t.leaders[0], pc = (p: string) => (t.sc[p].pct === null ? '—' : t.sc[p].pct + '%');
      const verdict = !t.measured ? `Só ${pl(t.n, 'resposta tua', 'respostas tuas')} aqui: poucas para dizer quem foi o primeiro.`
        : !w ? `Primeiro neste tema: ${list(t.leaders)} (${pc(lead)}).`
        : t.leaders.includes(w) ? `${esc(w)} foi o primeiro neste tema: ${pc(w)}.`
        : `Neste tema o primeiro foi ${list(t.leaders)} (${pc(lead)}); ${esc(w)} fez ${pc(w)}.`;
      const a = w ? dos.activityOf(ALL, w, l => inPick(t.key, l)) : null;
      return `<div class="bt-r"><div class="bt-h"><b>${esc(pickLabel(t.key))}</b>${k === 0 && trows.length > 1 ? '<em>o teu tema principal</em>' : ''}<small>${pl(t.n, 'resposta', 'respostas')}</small></div><p>${verdict}</p>${a ? `<p class="bt-i">${esc(w!)} escreveu ${pl(a.n, 'lei', 'leis')} neste tema${a.lei ? ` (${a.lei} virou lei)` : ''}.</p>` : ''}</div>`;
    }).join('')}</section>` : '';
    const pulled = who.map(p => scoring.agreements(p, all).slice(0, 3).map(x => `<div class="rl rl-yes"><span class="rl-t">«${esc(x.law.title.trim())}» · disseste <b>${ANS_LABEL[x.a]}</b>${x.double ? ' · importa-me muito' : ''}</span>${posLine(x.law, [p])}${srcOf(x.law)}</div>`).join('')).join('');
    const best = Math.max(...PARTIES.map(p => pool[p].pct ?? -1));
    const cab = PARTIES.map(p => { const v = pool[p].pct, x = marked().length ? crosses(p) : 0; return `<span class="bb-c ${v !== null && v === best ? 'best' : ''}"><span>${v === null ? '—' : v + '%'}${x ? `<span class="bb-x" title="Linhas vermelhas cruzadas">✕${x}</span>` : ''}</span><span class="bb-bar" data-grow="x"><i style="width:${v ?? 0}%"></i></span></span>`; }).join('');
    const X = '<svg viewBox="0 0 30 30" aria-hidden="true"><path pathLength="1" d="M6 6 C11 11.5 18 18.5 24.5 24.5"/><path pathLength="1" d="M24 5.5 C18.5 11 12 18 5.5 24.5"/></svg>';
    const rows = PARTIES.map(p => `<div class="bb-r ${P.x === p ? 'x' : ''}" style="--c:${colorOf(p)}"><span class="bb-nm"><b>${esc(p)}</b><small>${esc(nameOf(p))}</small></span><span class="bb-sym" aria-hidden="true"></span><button type="button" class="bb-bx" data-act="x" data-arg="${esc(p)}" aria-pressed="${P.x === p}" aria-label="Marcar ${esc(nameOf(p))}" ${P.cast ? 'disabled' : ''}><span>${P.x === p ? X : ''}</span></button></div>`).join('');
    // «Os números»: every party with the figures behind the result, so the result is never a name with nothing under it.
    const pc = (v: number | null): string => v === null ? '—' : v + '%', topPool = scoring.shortlistOf(PARTIES, pool, 1);
    const nrows = [...PARTIES].sort((a, b) => (pool[b].pct ?? -1) - (pool[a].pct ?? -1)).map(p => {
      const x = marked().length ? crosses(p) : 0, inFin = P.fin.includes(p) && !solo;
      return `<div class="nm-r ${who.includes(p) ? 'res' : ''}" style="--c:${colorOf(p)}"><span class="nm-p"><i></i><b>${esc(p)}</b><small>${esc(nameOf(p))}${[...P.cut, ...finLoss].find(c => c.p === p) ? ` · saiu: ${STAGE[[...P.cut, ...finLoss].find(c => c.p === p)!.at]}` : ''}</small></span>
        <span class="nm-b"><span class="nm-bar" data-grow="x"><i style="width:${pool[p].pct ?? 0}%"></i></span><b>${pc(pool[p].pct)}</b></span>
        <span class="nm-c"><span><small>Propostas</small>${wa[p].m ? `${wa[p].s}/${wa[p].m}` : '·'}</span><span><small>Cartas</small>${pc(cs[p].pct)}</span><span><small>Duelos</small>${pc(ds[p].pct)}</span><span class="${x ? 'x' : ''}" title="Linhas vermelhas que votou ao contrário"><small>Linhas ✕</small>${x ? x : '·'}</span><span><small>Final</small>${inFin ? fs.w[p] + ' pts' : '·'}</span></span></div>`;
    }).join('');
    const offTop = w && !topPool.includes(w);
    const numbers = `<section class="nm"><h3>Os números</h3>
      <p class="nm-sub">Barra = a nota do mapa: metade «quer o que tu queres» (propostas suas que querias), metade «vota como tu» (cartas e duelos). «Linhas ✕» = leis que marcaste a que o partido votou ao contrário. «Final» = pontos na final, só dos finalistas.</p>
      <div class="nm-list">${nrows}</div>
      ${offTop ? `<p class="nm-note">${esc(w)} não é o primeiro da lista: o resultado conta também as linhas vermelhas e a final.</p>` : ''}</section>`;
    // «Porque ganhou»: the plain reasons, each a fact from this journey; and where the runner-up beat the winner.
    const rankIn = (sc: Record<string, Score>, p: string): number => 1 + PARTIES.filter(q => (sc[q].pct ?? -1) > (sc[p].pct ?? -1)).length;
    const reasons: string[] = [];
    if (w) {
      if (wa[w].m) reasons.push(`Das propostas que ${w} escreveu e leste, querias ${wa[w].s} de ${wa[w].m}.`);
      if (vote[w].pct !== null) reasons.push(`Votou como tu em ${vote[w].pct}% dos pontos das cartas e duelos.`);
      if (pool[w].pct !== null) reasons.push(`No mapa, ficou em ${rankIn(pool, w)}.º lugar, com ${pool[w].pct}%.`);
      // Those with more points that were taken out by the red lines: said out loud, so a winner that is not first on points is never a mystery.
      const ahead = P.cut.filter(c => c.at === 'linhas' && (pool[c.p].pct ?? -1) > (pool[w].pct ?? -1)).map(c => c.p);
      if (ahead.length) reasons.push(`${list(ahead)} ${ahead.length === 1 ? 'estava' : 'estavam'} mais perto de ti, mas ${ahead.length === 1 ? 'saiu' : 'saíram'} por votar contra as tuas linhas vermelhas.`);
      if (marked().length) reasons.push(crosses(w) === 0 ? `Nunca votou contra as tuas ${marked().length} linhas vermelhas.` : `Votou contra ${crosses(w)} das tuas ${marked().length} linhas vermelhas.`);
      if (P.themes.length) {
        const a0 = ini(w), t0 = trows[0];
        reasons.push(`Escreveu ${pl(a0.n, 'lei', 'leis')} em ${theme1()}, o teu tema principal${a0.lei ? ` (${a0.lei} virou lei)` : ''}.`);
        if (t0 && t0.measured && !t0.leaders.includes(w)) reasons.push(`Mas nesse tema, só nas cartas, ${list(t0.leaders)} ficou à frente.`);
      }
      const o = P.fin.find(p => p !== w);
      if (!solo && P.fq.length && o) reasons.push(`Na final fez ${fs.w[w]} pontos; ${o} fez ${fs.w[o]}.`);
    }
    const swapText = (): string => {
      const o = w ? P.fin.filter(p => p !== w).sort((a, b) => (fs.w[b] ?? -1) - (fs.w[a] ?? -1))[0] : null;
      if (!w || !o) return '';
      const better: string[] = [];
      if ((cs[o].pct ?? -1) > (cs[w].pct ?? -1)) better.push(`nas cartas (${cs[o].pct}% contra ${cs[w].pct ?? '—'}%)`);
      if ((ds[o].pct ?? -1) > (ds[w].pct ?? -1)) better.push(`nos duelos (${ds[o].pct}% contra ${ds[w].pct ?? '—'}%)`);
      if (marked().length && crosses(o) < crosses(w)) better.push(`nas linhas vermelhas (${crosses(o)} contra ${crosses(w)} cruzadas)`);
      if ((wa[o].pct ?? -1) > (wa[w].pct ?? -1)) better.push(`nas propostas que querias (${wa[o].s} de ${wa[o].m} contra ${wa[w].s} de ${wa[w].m})`);
      return better.length ? `${esc(o)} ficou à frente ${list(better)}.` : `${esc(o)} não ficou à frente em nenhuma parte.`;
    };
    const why = w ? `<section class="bw"><h3>Porque ganhou ${esc(w)}</h3><ul class="bw-why">${reasons.map(r => `<li>${esc(r)}</li>`).join('')}</ul>${w && crosses(w) ? crossedList(w) : ''}${swapText() ? `<p class="bw-swap"><b>O que te faria mudar:</b> ${swapText()}</p>` : ''}</section>` : '';
    const urn = '<svg class="bb-urn" viewBox="0 0 150 130" aria-hidden="true"><ellipse cx="75" cy="124" rx="56" ry="4" fill="#1C2621" opacity=".12"/><rect x="22" y="38" width="106" height="84" rx="10" fill="#E7ECE8"/><rect x="16" y="26" width="118" height="18" rx="6" fill="#C9D1CC"/><rect x="52" y="32" width="46" height="5" rx="2.5" fill="#1C2621"/></svg>';
    const ballot = `<section class="bb"><div class="bb-hd"><h3>Boletim de treino</h3>${P.cast ? '' : `<button type="button" class="link" data-act="cab">${P.noCab ? 'Mostrar a cábula' : 'Esconder a cábula'}</button>`}</div>
      <p class="bb-sub">Faz a tua cruz. ${P.noCab ? '' : 'A cábula é a nota do mapa (propostas, cartas e duelos): o resultado também pesa as linhas vermelhas e a final. '}No dia, o boletim é outro e o voto é secreto.</p>
      ${P.cast === 2 ? '' : `<div class="bb-desk ${P.noCab ? 'nocab' : ''}"><div class="bb-cab" aria-label="A tua cábula: quanto cada partido quer e vota como tu"><span class="bb-ch">a tua<br>cábula</span>${cab}</div>
        <div class="bb-paper ${P.cast === 1 ? 'fold' : ''}"><div class="bb-ph"><b>Assembleia da República</b><small>Boletim de treino · não conta</small></div>${rows}</div></div>`}
      ${P.cast ? urn : ''}
      <p class="bb-say" aria-live="polite">${P.cast === 2 ? '<b>Votaste. No treino.</b> No dia, a cruz é só tua: ninguém a vê.' : P.cast === 1 ? '' : P.x ? `Cruz em <b>${esc(P.x)}</b>. Fica só neste ecrã.` : 'Toca num quadrado para fazer a tua cruz.'}</p>
      ${P.x && !P.cast ? '<button class="btn primary wide" data-act="cast">Dobrar e meter na urna</button>' : ''}</section>`;
    return `<div class="dec res pt-end">
      <section class="bv" style="--pc:${w ? colorOf(w) : 'var(--line-strong)'}"><span class="bv-k">${tie ? 'A tua final ficou empatada' : 'O teu percurso acabou em'}</span>
        <div class="bv-who">${who.map(p => `<span><i style="background:${colorOf(p)}"></i>${esc(p)}</span>`).join('')}</div>
        <p class="bv-full">${who.map(p => esc(nameOf(p))).join(' · ')}</p>${proof}<p class="bv-base">Assenta em ${pl(Object.keys(P.dos).length, 'proposta', 'propostas')} a que disseste se querias, <b>${pl(said, 'resposta tua', 'respostas tuas')}</b> nas cartas (${pl(P.ans.filter(x => x.double).length, 'importa-me muito', 'importa-me muito')}), ${pl(P.duels.filter(d => d.pick).length, 'duelo', 'duelos')}, ${pl(marked().length, 'linha vermelha', 'linhas vermelhas')} e ${pl(realFinal(), 'carta', 'cartas')} na final.${said < 8 ? ' São poucas: trata isto como pista, não como certeza.' : ''}</p></section>
      ${why}
      ${themesSec}
      <section class="bw"><h3>Como chegaste aqui</h3>${funnel(finLoss)}</section>
      <section class="bp"><h3>Certeza: ${CW[cert.level][0]}<span> · ${cert.agree} de ${cert.measured}</span></h3><p>${CW[cert.level][1]}</p>
        <ol class="bp-line" aria-label="Para que partido apontou cada parte do jogo">${ptsTo.map((x, k) => hop(k, x)).join('')}</ol></section>
      ${numbers}
      ${ballot}
      ${pulled ? `<h3 class="pt-h">O que te puxou para ${list(who)}</h3>${pulled}` : ''}
      ${against ? `<h3 class="pt-h">Onde ${list(who)} votou contra ti</h3>${against}` : ''}
      <div class="pt-dos pt-extra"><h3 class="pt-h">Mais sobre ${list(who)}</h3>${who.map(p => budgetSec(p) + candidatesSec(p)).join('')}</div>
      <section class="pt-day"><h3>Antes do dia</h3><p><button type="button" class="link" data-act="open" data-arg="primeira">Posso votar? (CNE, 1 min)</button> · <a href="/explicador/4-voto.html" target="_blank" rel="noopener">Como se vota (animação)</a></p></section>
      <div class="endbtns"><button class="btn primary wide" data-act="share">Partilhar o jogo</button><button class="btn wide" data-act="home">Jogar outro jogo</button><button class="btn wide" data-act="restart">Jogar outra vez</button></div>
      <p class="prova-dl"><button type="button" class="link" data-act="download">Descarregar as minhas respostas (JSON)</button> <a href="/vota-tu/registo" target="_blank" rel="noopener">Ver o meu registo →</a></p>
      ${S.notRec}${ruleBox([scoring.RULE_CERTEZA, RULE_QUERES, RULE_CARDS, RULE_POOL, RULE_DUELS, RULE_LINES, RULE_DOSSIE, RULE_FINAL, RULE_EXTRA, RULE_TEMAS, RULE_SCORE, POOL_RULE].join(' '))}</div>`;
  }
  function downloadJson(): void {
    const card = (x: Answered) => ({ id: x.law.id, num: x.law.num, title: x.law.title, link: x.law.link, answer: ANS_LABEL[x.a] });
    const out = {
      date: TODAY, cards: P.ans.map(card),
      duels: P.duels.map(d => ({ a: d.a.title, b: d.b.title, picked: d.pick ? (d.pick === 'a' ? d.a : d.b).title : null })),
      lines: marked().map(l => ({ title: l.title, mark: P.marks[l.id] === 'F' ? 'tem de passar' : 'não pode passar' })),
      final: finalAnswered().map(card), result: resultWho().who, ballot: P.x
    };
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' }));
    a.download = `o-meu-percurso-${TODAY}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  const screens: Record<Ch, () => string> = { temas, queres, cartas, duelos, linhas, dossie, final, boletim };
  return {
    timeline,
    view(): string {
      const step = P.cover ? `Capítulo ${P.ch + 1} de ${CHAPTERS.length}` : `${P.ch + 1} · ${CHAPTERS[P.ch].t}`;
      return bar('O teu percurso', step, 'Vota tu', P.ch > 0 || !P.cover) + `<div class="scr pt">${P.cover ? cover() : screens[CH()]()}</div>` + toast();
    },
    /** From the doors (or ?jogo=percurso): a journey in progress goes on where it was; otherwise a new one at its first cover. */
    enter(): void { if (!P.started) { P = fresh(); P.started = true; S.track('start:percurso'); } },
    inProgress(): boolean { return P.started && !(CH() === 'boletim' && !P.cover); },
    progress(): { ch: number; started: boolean } { return { ch: P.ch, started: P.started }; },
    act(a: string, arg: Arg): void {
      const before = `${P.ch}${P.cover}${P.i}${P.di}${P.revealed}${P.dosIn}${P.dtab}${P.dj}${P.dsum}`;
      switch (a) {
        case 'p-go': startChapter(); break;
        case 'p-skip': next(); startChapter(); break;
        case 'p-done':
          if (CH() === 'temas' && !P.themes.length) break;
          if (CH() === 'linhas' && marked().length < MIN_LINES) break;
          if (CH() === 'dossie' && (!P.dosIn || !dossierReady())) break;
          next(); break;
        case 'theme': { const id = String(arg), k = P.themes.findIndex(p => themeOfPick(p) === id); if (k >= 0) P.themes.splice(k, 1); else if (P.themes.length < 3) P.themes.push(id); break; }
        case 'sub': { const id = String(arg), k = P.themes.findIndex(p => themeOfPick(p) === themeOfPick(id)); if (k >= 0) P.themes[k] = id; break; }
        case 'life': { const id = String(arg), k = P.life.indexOf(id); if (k >= 0) P.life.splice(k, 1); else if (LIFE[id]) P.life.push(id); break; }
        case 'ans':
          if (P.rev) return;
          if (CH() === 'cartas') {
            const law = P.q[P.i];
            P.ans[P.i] = { law, a: arg as Ans, double: P.dbl && arg !== 'skip' };
            if (P.dbl && arg === 'skip') P.imp--;
            P.dbl = false;
            // The parties react on the back of the card: they clap if they voted like you, look sad if they voted the other way.
            P.rx = Object.fromEntries(PARTIES.map(p => [p, mood(arg as Ans, law.pos[p])])); P.rxNew = true;
          }
          else if (CH() === 'queres') {
            const law = P.pq[P.i], v = arg as Ans;
            P.pans[P.i] = v;
            if (v === 'F') P.dos[law.id] = 'y'; else if (v === 'C') P.dos[law.id] = 'n'; else delete P.dos[law.id];
            // The author reacts on the back of the card: it claps when the reader wanted its proposal.
            P.rx = Object.fromEntries(PARTIES.map(p => [p, v !== 'skip' && dos.writtenBy(law, p) ? (v === 'F' ? 'clap' : 'sad') : ''])) as Record<string, Mood>; P.rxNew = true;
          }
          else if (CH() === 'final') P.fans[P.i] = arg as FinalAns;
          else return;
          P.rev = true; P.justRev = true; break;
        case 'next':
          P.rev = false; P.justRev = false;
          if (CH() === 'cartas') {
            if (P.i + 1 >= P.q.length && P.q.length < N_CARDS) { const c = dealNext(); if (c) P.q.push(c); }
            P.i++; if (P.i >= P.q.length) next();
          } else if (CH() === 'queres') {
            P.i++; if (P.i >= P.pq.length) next();
          } else if (CH() === 'final') {
            if (finalOver()) { P.ranOut = false; next(); }
            else { const c = finalCands(P.sudden ? P.sudden.among : P.fin)[0]; if (c) { P.fq.push(c); P.i++; } else { P.ranOut = true; next(); } }
          }
          break;
        case 'pick': {
          const d = P.duels[P.di]; if (!d || P.picked) return;
          P.picked = arg === 'a' || arg === 'b' ? arg : 'none'; d.pick = arg === 'a' || arg === 'b' ? arg : null;
          // Update the two cards where they stand: a re-render would build them already won/lost, and the transition never runs (the loser snapped).
          S.scr.querySelectorAll<HTMLElement>('.duel').forEach((el, i) => { const k = i === 0 ? 'a' : 'b'; el.classList.toggle('won', P.picked === k); el.classList.toggle('lost', !!P.picked && P.picked !== 'none' && P.picked !== k); });
          S.scr.querySelectorAll<HTMLButtonElement>('.duels-w button[data-act="pick"]').forEach(b => { b.disabled = true; });
          S.scr.querySelector('.duels-w .dots i.now')?.classList.replace('now', 'done');
          // The chosen law stays a moment (the other one falls away), then the next duel.
          later(() => { P.picked = null; P.di++; if (P.di >= P.duels.length) next(); render(true); }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 650);
          return;
        }
        case 'mark': {
          const [id, k] = String(arg).split('|') as [string, Mark];
          if (P.marks[id] === k) { delete P.marks[id]; P.mo = P.mo.filter(x => x !== id); }
          else if (P.marks[id] || marked().length < maxLines()) { if (!P.marks[id]) P.mo = [...P.mo.filter(x => x !== id), id]; P.marks[id] = k; }
          break;
        }
        case 'imp': if (P.rev || CH() !== 'cartas') return; if (P.dbl) { P.dbl = false; P.imp--; } else if (P.imp < scoring.MAX_IMPORTANT) { P.dbl = true; P.imp++; } break;
        case 'unmask': P.revealed = true; break;
        case 'dos-in': P.dosIn = true; P.dtab = 0; P.dj = -1; P.dsum = false; break;
        case 'dos': { const [id, v] = String(arg).split('|') as [string, 'y' | 'n']; P.dos[id] = v; dosNext(); break; }
        case 'dj-next': dosNext(); break;
        case 'dj-back': dosBack(); break;
        case 'dj-go': if (arg === 'sum') { if (dossierReady()) P.dsum = true; } else { const k = Number(arg); if (k >= 0 && k < P.fin.length) { P.dtab = k; P.dj = -1; P.dsum = false; } } break;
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
        case 'download': downloadJson(); return;
        case 'restart': if (P.started && !(CH() === 'boletim' && !P.cover) && !(P.ch === 0 && P.cover) && !confirm('Recomeçar o percurso? Perdes as respostas até agora.')) return; P = fresh(); P.started = true; break;
      }
      render(before !== `${P.ch}${P.cover}${P.i}${P.di}${P.revealed}${P.dosIn}${P.dtab}${P.dj}${P.dsum}`);
    },
    after(): void {
      P.rxNew = false; // they hopped once; a later redraw keeps their faces but does not hop again
      // The plain sentence of every law on screen (and the next ones): fetched once, swapped in where the head is.
      if (!P.cover && CH() === 'boletim') loadExtra();
      if (!P.cover) {
        const d = P.duels[P.di], e = P.duels[P.di + 1];
        loadPlain(CH() === 'queres' ? P.pq.slice(P.i, P.i + 3) : CH() === 'cartas' ? P.q : CH() === 'final' ? [P.fq[P.i]] : CH() === 'duelos' ? [d?.a, d?.b, e?.a, e?.b] : CH() === 'linhas' ? P.lines : CH() === 'dossie' && P.dosIn ? dossierLaws() : []);
      }
      if (!P.cover && (CH() === 'queres' || CH() === 'cartas' || CH() === 'final')) { if (!flipIn(P)) bindSwipe(v => this.act('ans', v)); }
    }
  };
}
