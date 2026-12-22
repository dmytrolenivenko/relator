import { Position } from '../../core/models/vote.models';
import { Law, POOL_SCOPE } from './vota-tu-data';
import { Arg } from './vota-tu-types';
import { Game, Shared } from './vota-tu-shared';
import { createFunil } from './vota-tu-funil';
import { entry, favPane, fieldShort } from './vota-tu-entry';
import { champVsPicks, favSentence, pickedByParty } from './cegas-rules';

type Funil = ReturnType<typeof createFunil>;

/* Game 3 · Às cegas: a knock-out bracket of authors, picked blind, uncovered at the end. */
export function createCegas(S: Shared, funil: Funil): Game {
  const { endScreen, endButtons, GOV_UNIT, UNITS, UNITS_ALL, GROUPS_OF, unitOf, inPicks, PARTIES, nameOf, colorOf, SEATS, ALL, byDate, TODAY, later, esc, chip, list, themeLabel, shortTheme, posGrid, recap, srcOf, notRec, resWord, ruleBox, animState, resetAnim, anim, secretRes, saveCad, bar, toast, render, go, scr, cardLead, aiBy, cardFolds, loadPlain } = S;

  type BStep = 'capa' | 'match' | 'out' | 'guess' | 'reveal' | 'empty';
  /** One leg of a match: the law each side shows, and which side you picked (null while it is open). */
  /** k is the pair slot picked (0 = a, 1 = b); flip shows b first, so the side never says which author it is. */
  interface Leg { a: Law; b: Law; k: number | null; flip: boolean }
  /**
   * The bracket is of authors. Rounds: 0 Pré-eliminatória (one law each), 1 Quartos de final, 2 Meias-finais, 3 Final
   * (best of 3: a third leg only at 1-1); win[3][0] is the champion.
   * pre: 2p authors drawn by the day (never by seats), in pairs; direct: the others, straight to the quarter-finals; preSlots: where the p winners land.
   * deck: each author's laws, unseen first (newest first), then the ones seen in earlier games; cur: how many it has dealt.
   * played: every law each author has shown in this game; picked: the ones you chose; legs: the current match so far; champLaw: the law picked in the final's last leg.
   * outRound: the round that just ended, while its losers are being uncovered ('out' step). open: authors uncovered.
   */
  interface BState { step: BStep; authors: string[]; pre: string[]; direct: string[]; preSlots: number[]; round: number; m: number; win: string[][]; legs: Leg[]; deck: Record<string, Law[]>; cur: Record<string, number>; played: Record<string, Law[]>; picked: Record<string, Law[]>; champLaw: Law | null; busy: boolean; flash: number | null; guess: string | null; open: Set<string>; off: number; seen: Set<string>; tk: string; fresh: [number, number] | null; enter: boolean; outRound: number }
  /** The authors are candidacies (the AD is one, its two parties together), and the Government: a candidacy has one place in the bracket. */
  const AUTHORS = [...UNITS_ALL, 'Governo'];
  const ROUND = ['Primeira ronda', 'Quartos de final', 'Meias-finais', 'Final'];
  const DAY = Math.floor(Date.parse(TODAY) / 86400000);
  const RULE_B = `Jogam os autores (${UNITS_ALL.length} candidaturas, a AD é uma só, e o Governo) com pelo menos uma lei nos teus temas, só com iniciativas propostas apenas por esse autor (uma do PSD e do CDS-PP juntos é da AD), as que não viste e mais recentes primeiro; ficam de fora títulos que dizem o autor (ex.: «Autoriza o Governo…»). O quadro tem 8 lugares: se houver mais autores, jogam antes uma pré-eliminatória os autores que o sorteio do dia escolher, e o sorteio também faz os pares (o mesmo sorteio para todos, nunca pelo número de deputados). Pré-eliminatória e quartos de final: uma escolha por jogo. Meias-finais e final: melhor de 3, ganha quem chegar a 2 (a terceira só aparece se estiver 1-1). Quando um autor já não tem iniciativas novas, voltam as mais antigas. Cada ronda dá mais uma pista, nunca o autor: só o título; depois o resultado na 1.ª votação e quantos partidos votaram a favor; na final, como se dividiram os votos, sem nomes. No fim de cada ronda tira-se a tarja a quem saiu; o campeão fica tapado e adivinhas quem é. «Leva a Linhas vermelhas»: os partidos dos 4 autores das meias-finais. Se o Governo for um deles, conta pelo partido com mais deputados entre os que votaram a favor da última iniciativa do Governo que viste; se esse partido já estiver entre os outros, entram menos de 4 partidos. Jogam só os autores das candidaturas com quem escolheste jogar (o Governo, se a candidatura que o forma estiver entre elas): com menos de 8, os lugares vazios deixam passar sem jogo quem calha ao lado (os jogos a sério ficam para o fim: com 2 autores, é logo a final), e bastam 2. Se escolheres o que queres mudar, só saem propostas desses temas. Antes de começar podes dizer de que partido gostas mais (opcional): no fim vês quantas das tuas escolhas eram dele e, se o teu campeão não for esse partido, até onde ele chegou. Não mexe no quadro nem no resultado. A frase do fim conta as propostas que escolheste por candidatura (a AD é uma só, e o Governo conta como a candidatura que o forma), da que tem mais para a que tem menos; só contagens, nunca percentagens. ${POOL_SCOPE}`;
  const hashStr = (s: string) => { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h; };
  /** «Com quem jogas?»: a party author plays when its candidacy is in the field; the Government when the candidacy that forms it is. */
  const inField = (a: string): boolean => a === 'Governo' ? !GOV_UNIT || UNITS.includes(GOV_UNIT) : UNITS.includes(unitOf(a));
  /** Whether an author wrote a law alone: the Government, or a candidacy (a joint PSD + CDS-PP bill is the AD's, 2026-12-02: the AD had almost none). */
  const wrote = (a: string, x: Law): boolean => a === 'Governo' ? x.solo === 'Governo' : x.auth.split(', ').every(n => GROUPS_OF(a).includes(n));
  /** An author's laws for the game, ONLY in the reader's themes (temaHas, `tk`): unseen ones first (newest first), then the ones seen before, so a small deck never runs dry. */
  function deckOf(a: string, seen: Set<string>, tk: string): Law[] {
    // «O mais importante» first (owner 11-12-2026): an author's laws of the first theme come before the optional ones, newest first inside each.
    const has = S.temaHas(tk), rank = S.temaRank(tk);
    const mine = ALL.filter(x => wrote(a, x) && has(x) && !/Governo/.test(x.title)).sort((x, y) => rank(x) - rank(y) || byDate(x, y));
    return [...mine.filter(x => !seen.has(x.id)), ...mine.filter(x => seen.has(x.id))];
  }
  /**
   * With fewer than 8 authors the empty quarter-final places are byes, seeded as a tennis draw: the entrants go first to different halves, then
   * different quarters, then pairs, so the byes come early and the real matches late (2 authors meet in the final, 3 or 4 from the semi-finals).
   */
  const SPREAD = [0, 4, 2, 6, 1, 5, 3, 7];
  /** Quarter-final places the pre-round winners land in, each against a direct entrant. */
  const PRE_SLOTS = [1, 3, 5];
  /** Fewer authors than this and there is no game (a final needs two). */
  const MIN_AUTHORS = 2;
  const freshB = (off = 0, seen0 = new Set<string>()): BState => {
    const seen = new Set([...seen0, ...S.SEEN]); // the laws every other game showed in this tab come last too
    const deck: Record<string, Law[]> = {}, cur: Record<string, number> = {}, played: Record<string, Law[]> = {};
    // An author plays when it has a law in the themes; laws seen before come last in its deck (it used to sit out when its newest law was
    // seen, so two picked parties often left «Só 1 autor»).
    const tk = S.temaKey();
    const authors = AUTHORS.filter(a => { if (!inField(a)) return false; deck[a] = deckOf(a, seen, tk); cur[a] = 0; played[a] = []; return deck[a].length > 0; });
    // p pairs in the pre-round (0 to 3). Who plays it is the day's draw among ALL authors, never the seats: by seats it was always the small
    // parties (BE, PAN, JPP, L) that needed one win more to reach the quarter-finals (panel 2026-12-04).
    const mix = (xs: string[], s: number) => xs.slice().sort((x, y) => hashStr(x + s) - hashStr(y + s));
    const p = Math.max(0, Math.min(PRE_SLOTS.length, authors.length - 8));
    const pre = mix(mix(authors, DAY + off).slice(0, 2 * p), DAY + off + 1), direct = mix(authors.filter(a => !pre.includes(a)), DAY + off + 2);
    return { step: authors.length >= MIN_AUTHORS ? 'match' : 'empty', authors, pre, direct, preSlots: PRE_SLOTS.slice(0, p), round: p ? 0 : 1, m: 0,
      win: [[], [], [], []], legs: [], deck, cur, played, picked: Object.fromEntries(authors.map(a => [a, [] as Law[]])), champLaw: null, busy: false, flash: null, guess: null, open: new Set(), off, seen, tk, fresh: null, enter: false, outRound: 0 };
  };
  /** The 8 quarter-final places: direct entrants, plus the pre-round winners (null until their pair is played); with fewer than 8, null is a bye. */
  function quarters(): (string | null)[] {
    if (B.direct.length + B.preSlots.length < 8) { const q: (string | null)[] = Array(8).fill(null); B.direct.forEach((a, k) => { q[SPREAD[k]] = a; }); return q; }
    let d = 0;
    return Array.from({ length: 8 }, (_, s) => { const k = B.preSlots.indexOf(s); return k >= 0 ? B.win[0][k] ?? null : B.direct[d++] ?? null; });
  }
  /** The byes of the current round, from the match on: the one in a pair with an empty place goes through without a match. */
  function skipByes(): void { const ent = entrants(B.round); while (B.m * 2 < ent.length && (!ent[B.m * 2] || !ent[B.m * 2 + 1])) { B.win[B.round][B.m] = (ent[B.m * 2] || ent[B.m * 2 + 1] || null) as string; B.m++; } }
  /** Into a round: its byes are played, and a round of byes alone is skipped (nobody went out of it). */
  function enterRound(): void { for (;;) { skipByes(); if (B.round >= 3 || B.m * 2 < entrants(B.round).length) return; B.round++; B.m = 0; } }
  /** The real matches of a round (both places taken) and the number of the current one. */
  const matchesNow = (): { n: number; no: number } => { const ent = entrants(B.round), real = Array.from({ length: ent.length / 2 }, (_, j) => !!ent[2 * j] && !!ent[2 * j + 1]); return { n: real.filter(Boolean).length, no: real.slice(0, B.m).filter(Boolean).length + 1 }; };
  const entrants = (r: number): string[] => r === 0 ? B.pre : r === 1 ? quarters() as string[] : B.win[r - 1];
  const pairNow = (): string[] => entrants(B.round).slice(B.m * 2, B.m * 2 + 2);
  const needNow = (): number => B.round <= 1 ? 1 : 2;
  const winsNow = (): number[] => [0, 1].map(s => B.legs.filter(l => l.k === s).length);
  /** Next law from an author's deck (round and round when it runs out); it counts as seen from now on. */
  function draw(a: string, like?: Law): Law {
    const d = B.deck[a];
    // Pair bills of the same theme when both authors have one (plan §13): bring this author's next unplayed law of that theme to the front.
    // Never a near-twin of the other side (panel round 2: two helmet bills side by side, the rent freeze twice): same subject is the last choice.
    if (like) {
      const tiers: ((x: Law) => boolean)[] = [x => x.theme === like.theme && !S.sameSubject(x, like), x => !S.sameSubject(x, like), x => x.theme === like.theme];
      swap: for (const t of tiers) for (let k = 0; k < d.length; k++) { const j = (B.cur[a] + k) % d.length, at = B.cur[a] % d.length; if (t(d[j]) && !B.played[a].includes(d[j])) { [d[at], d[j]] = [d[j], d[at]]; break swap; } }
    }
    const l = d[B.cur[a]++ % d.length];
    B.played[a].push(l); B.seen.add(l.id); S.markSeen([l.id]);
    return l;
  }
  /** Deals the next leg of the current match. */
  function deal(): void { const [x, y] = pairNow(), a = draw(x); B.legs.push({ a, b: draw(y, a), k: null, flip: Math.random() < 0.5 }); }
  function startB(off: number, seen: Set<string>): BState { B = freshB(off, seen); if (B.step === 'match') { enterRound(); deal(); } return B; }
  /** The first screen: the bracket as it would be drawn, «Com quem jogas?» and «O que queres mudar?». Redrawn as the reader changes them. */
  const toCapa = (off: number, seen: Set<string>): void => { B = { ...freshB(off, seen), step: 'capa' }; };
  /** A Governo proposal stands for one party: the one with most deputies among those that voted for it. */
  function govParty(l: Law): string | null { const f = PARTIES.filter(p => l.pos[p] === 'F'); return f.length ? f.reduce((a, b) => (SEATS[b] || 0) > (SEATS[a] || 0) ? b : a) : null; }
  /** The Governo law that stands for it: the champion if it won, else the last one of its you saw. */
  const govLaw = (): Law | null => B.win[3][0] === 'Governo' ? B.champLaw : B.played['Governo']?.[B.played['Governo'].length - 1] ?? null;
  /** Who an author stands for at the end: its candidacy (PSD and CDS-PP read AD); a Governo proposal stands for the candidacy that forms the Government, and for the old «most deputies» rule only when there is no candidaturas file. */
  const authorParty = (a: string): string | null => { if (a !== 'Governo') return unitOf(a); if (GOV_UNIT) return GOV_UNIT; const g = govLaw(); return g ? govParty(g) : null; };
  /** The 4 semi-finalists, champion first. */
  function lastFour(): string[] { const champ = B.win[3][0], fin = B.win[2].find(a => a && a !== champ) as string; return [champ, fin, ...B.win[1].filter(a => a && !B.win[2].includes(a))].filter(Boolean); }
  /** Parties that go to the Funil: the 4 semi-finalists; the Governo counts as one party (govParty). */
  function semiParties(): string[] { const four = lastFour(); return UNITS.filter(p => four.some(a => authorParty(a) === p)); }
  let B: BState = { ...freshB(), step: 'capa' };
  /** «De que partido gostas mais?», asked (optionally) before the game; kept across «Jogar outra vez». The game's own question: the ideas or the party? */
  let FAV: string | null = null;
  /**
   * The result's answer to that question, in counts: which candidacies the reader's picks came from (the AD once, the Government as the candidacy that
   * forms it, same rule as authorParty), then the favourite named before playing against them, and how far that party got. One short paragraph.
   */
  function closing(champ: string): string {
    const counts = pickedByParty(B.authors.map(a => ({ author: a, n: new Set(B.picked[a]).size })), authorParty, UNITS_ALL);
    const fem = (p: string): boolean => !!S.d.cands?.find(c => c.code === p)?.fem;
    // The pick counts are drawn as bars (picksBars); only the favourite gets words.
    const parts: string[] = [];
    if (FAV) {
      if (!B.authors.includes(FAV)) parts.push(`Antes disseste ${FAV}: não jogou, não tinha propostas novas${UNITS.includes(FAV) ? '' : ' ou ficou fora de «Com quem jogas?»'}.`);
      else {
        parts.push(favSentence(FAV, counts, fem));
        if (authorParty(champ) !== FAV) {
          const [, fin, ...semis] = lastFour(), quartersOut = entrants(1).filter(a => a && !B.win[1].includes(a));
          parts.push(`${FAV} saiu ${FAV === fin ? 'na final' : semis.includes(FAV) ? 'nas meias-finais' : quartersOut.includes(FAV) ? 'nos quartos de final' : 'na pré-eliminatória'}.`);
        }
      }
    }
    const text = parts.filter(Boolean).join(' ');
    return text ? `<p class="fav-res">${esc(text)}</p>` : '';
  }

  /** Your picks by candidacy as bars (was a sentence: «Escolheste 14 propostas. Eram: 5 do JPP, 3 do PCP…»). */
  function picksBars(): string {
    const c = pickedByParty(B.authors.map(a => ({ author: a, n: new Set(B.picked[a]).size })), authorParty, UNITS_ALL), total = c.reduce((t, x) => t + x.n, 0), max = Math.max(1, ...c.map(x => x.n));
    if (!total) return '';
    return `<p class="dec-k">As tuas ${total} escolhas</p><ol class="rank">${c.map(x => `<li>${chip(x.party)}<span class="tr"><span style="width:${Math.round(100 * x.n / max)}%"></span></span><span class="v">${x.n}</span></li>`).join('')}</ol>`;
  }
  const Cegas = {
    /** Two drawings of the same bracket: top-down and flat on phones, left-to-right and tall in the PC side panel (CSS shows one). */
    bracket(): string {
      const cls = (r: number, j: number, who: string | null | undefined): string => {
        if (!who) return '';
        const w = B.win[r][Math.floor(j / 2)];
        return w ? (w === who ? 'won' : 'lost') : (B.step === 'match' && B.round === r && B.m === Math.floor(j / 2) ? 'now' : '');
      };
      const wireFrom = (r: number, j: number, who: string | null | undefined, d: string) => {
        const won = !!who && B.win[r][Math.floor(j / 2)] === who, fresh = won && !!B.fresh && B.fresh[0] === r && B.fresh[1] === Math.floor(j / 2);
        return `<path class="${won ? 'won' : ''} ${fresh ? 'fresh' : ''}" pathLength="100" d="${d}"/>`;
      };
      // lv 0..3 = quarter-final places, semi places, final places, champion; pre-round nodes hang off their quarter-final place.
      const draw = (pos: (lv: number, j: number) => [number, number], pre: (i: number) => [number, number], wire: (a: [number, number], b: [number, number]) => string, rad: number) => {
        let lines = '', nodes = '';
        B.pre.forEach((who, i) => {
          const [x, y] = pre(i);
          lines += wireFrom(0, i, who, wire([x, y], pos(0, B.preSlots[Math.floor(i / 2)])));
          const c0 = cls(0, i, who); nodes += `${c0 === 'now' ? `<circle class="ring" cx="${x}" cy="${y}" r="${rad - 1}"/>` : ''}<circle class="${c0} pre" cx="${x}" cy="${y}" r="${rad - 1}"/>`;
        });
        const q = quarters();
        for (let lv = 0; lv < 4; lv++) {
          for (let j = 0; j < 8 >> lv; j++) {
            const who = lv === 0 ? q[j] : lv === 3 ? B.win[3][0] : B.win[lv][j], [x, y] = pos(lv, j);
            if (lv < 3) lines += wireFrom(lv + 1, j, who, wire([x, y], pos(lv + 1, Math.floor(j / 2))));
            const cn = lv === 3 ? (who ? 'ch-node on' : 'ch-node') : cls(lv + 1, j, who);
            nodes += `${cn === 'now' ? `<circle class="ring" cx="${x}" cy="${y}" r="${rad}"/>` : ''}<circle class="${cn}" cx="${x}" cy="${y}" r="${lv === 3 ? rad + 3 : rad}"/>${lv === 3 && who ? `<path class="tick" d="M${x - rad * .55} ${y}l${rad * .4} ${rad * .45} ${rad * .75}-${rad * .85}"/>` : ''}`;
          }
        }
        return lines + nodes;
      };
      // Phone: rounds are rows, the champion at the top; the pre-round pairs sit under their quarter-final place.
      const XM = [[20, 60, 100, 140, 180, 220, 260, 300], [40, 120, 200, 280], [80, 240], [160]], YM = [62, 44, 27, 10];
      const preM = (i: number): [number, number] => [XM[0][B.preSlots[Math.floor(i / 2)]] + (i % 2 ? 13 : -13), 84];
      const elbowV = ([x, y]: [number, number], [px, py]: [number, number]): string => {
        if (Math.abs(px - x) < 1) return `M${x} ${y}V${py}`;
        const ym = (y + py) / 2, s = Math.sign(px - x), r = 4, d = Math.sign(py - y) || -1;
        return `M${x} ${y}V${ym - d * r}Q${x} ${ym} ${x + s * r} ${ym}H${px - s * r}Q${px} ${ym} ${px} ${ym + d * r}V${py}`;
      };
      const elbowH = ([x, y]: [number, number], [px, py]: [number, number]): string => {
        if (Math.abs(py - y) < 1) return `M${x} ${y}H${px}`;
        const xm = (x + px) / 2, s = Math.sign(py - y), r = 5, d = Math.sign(px - x) || -1;
        return `M${x} ${y}H${xm - d * r}Q${xm} ${y} ${xm} ${y + s * r}V${py - s * r}Q${xm} ${py} ${xm + d * r} ${py}H${px}`;
      };
      const phone = draw((lv, j) => [XM[lv][j], YM[lv]], preM, elbowV, 5.5);
      // PC: rounds are columns, left to right; the pre-round pairs sit left of their quarter-final place.
      const XD = [88, 154, 220, 286], yd = (lv: number, j: number): number => lv === 0 ? 44 + j * 38 : (yd(lv - 1, 2 * j) + yd(lv - 1, 2 * j + 1)) / 2;
      const preD = (i: number): [number, number] => [26, yd(0, B.preSlots[Math.floor(i / 2)]) + (i % 2 ? 11 : -11)];
      const pc = draw((lv, j) => [XD[lv], yd(lv, j)], preD, elbowH, 7);
      const heads = [...(B.pre.length ? [['Pré', 26]] : []), ['Quartos', XD[0]], ['Meias', XD[1]], ['Final', XD[2]], ['Campeão', XD[3]]]
        .map(([t, x]) => `<text x="${x}" y="16">${t}</text>`).join('');
      return `<svg class="brk brk-m" viewBox="0 0 320 ${B.pre.length ? 94 : 72}" aria-hidden="true">${phone}</svg><svg class="brk brk-d" viewBox="0 0 320 330" aria-hidden="true">${heads}${pc}</svg>`;
    },
    /** The striped tarja over an author; key names its slide-off animation (never the author: keys land in the DOM). */
    cover(key: string, who: string, shown: boolean): string {
      return `<span class="by">Autor: ${this.tarja(key, who, shown)}</span>`;
    },
    /** Until uncovered the author is not in the page at all, not under the bar nor in an attribute: screen readers,
     *  find-in-page, copy and forced-colours mode would all show it. The name arrives with the render that slides the bar off. */
    tarja(key: string, who: string, shown: boolean): string {
      const inner = shown ? `<span class="who">${chip(who)}</span>` : '';
      return `<span class="redact" ${shown ? '' : 'role="img" aria-label="autor tapado"'}>${inner}<span class="bar" ${anim('rd' + key, { transform: shown ? 'scaleX(0)' : 'scaleX(1)' })}></span></span>`;
    },
    /** One more clue per round, never the author (nor the number, nor "Proposta" vs "Projeto"). */
    // The final's clue says what decides too (playtest 14-12-2026 r2: «Rejeitada · 6 a favor» with no reason after the semi-finals).
    clue(l: Law): string {
      if (B.round <= 1) return '';
      const n = (v: Position) => PARTIES.filter(p => l.pos[p] === v).length, f = n('F'), a = n('A'), c = n('C');
      if (B.round === 2) return `<span class="clue"><span>Os deputados <b>${l.res === 'Aprovado' ? 'aprovaram' : 'rejeitaram'}</b>. ${f} de ${PARTIES.length} partidos votaram a favor.</span></span>`;
      return `<span class="clue"><span><b>${l.res === 'Aprovado' ? 'Aprovada' : 'Rejeitada'}</b></span>
        <span class="split" role="img" aria-label="${f} a favor, ${a} abstenção, ${c} contra"><i class="p-F" style="flex:${f}"></i><i class="p-A" style="flex:${a}"></i><i class="p-C" style="flex:${c}"></i></span>
        <small>${f} partidos a favor · ${a} abst. · ${c} contra (decidem os deputados, não os partidos)</small></span>`;
    },
    match(): string {
      const { n, no } = matchesNow(), pair = pairNow(), leg = B.legs[B.legs.length - 1], need = needNow();
      // Best of 3: the same three dots on both cards, grey once a leg is played. They show how far the match is, never who leads.
      const legs = need > 1 ? `<span class="sc" aria-hidden="true">${[0, 1, 2].map(i => `<i class="${B.legs[i]?.k != null ? 'done' : i === B.legs.length - 1 ? 'now' : ''}"></i>`).join('')}</span>` : '';
      // The short text leads (it is on its way the first time: the official title stands in), «Explicado com IA» or «Resumido com IA» under it (aiBy), and the two folds
      // beside the button, not in it (a fold cannot sit inside a button). The author stays hidden: a text that names it is not used.
      const card = (l: Law, k: number) => {
        loadPlain([l], () => render(false));
        const lead = cardLead(l);
        return `<div class="prop-w"><button class="prop ${B.flash === null ? '' : B.flash === k ? 'pick' : 'dim'}" data-act="pick" data-arg="${k}" ${B.busy ? 'disabled' : ''}>
        <span class="pth">${esc(shortTheme(l.theme))}</span><span class="pt ${!lead && l.title.length > 230 ? 'cl' : ''}">${esc(lead ?? l.title)}</span>${this.clue(l)}<span class="pfoot">${this.cover(l.id, pair[k], false)}${legs}</span></button>${lead ? `<div class="prop-f">${cardFolds(l, 'cegas', aiBy(l, lead))}</div>` : ''}</div>`;
      };
      // One line, same shape every round: three pips for how much you can see, then what that is.
      const lvl = Math.max(1, B.round), fresh = B.round >= 2;
      // Each clue says what it shows (playtest 14-12-2026 r2: «Mais uma pista: o resultado» / «como votou cada partido» said nothing).
      const what = ['Só o título', 'Só o título', 'se foi aprovada ou rejeitada', 'quantos partidos votaram a favor e contra'][B.round];
      const pips = [1, 2, 3].map(i => `<i class="${i <= lvl ? 'on' : ''}${fresh && i === lvl ? ' new' : ''}"></i>`).join('');
      const hint = `<span class="pips" aria-hidden="true">${pips}</span><span>${fresh ? '<b>Mais uma pista:</b> ' : ''}${what}</span>`;
      const bo3 = need > 1 ? ` · ${B.legs.length} de 3` : '';
      const alive = entrants(B.round).filter(Boolean).length, rdots = Array.from({ length: n }, (_, i) => `<i class="${i < no - 1 ? 'on' : ''}"></i>`).join('');
      return this.frame(`${S.OLD_BOARDS ? `<p class="cg-prog"><span class="cg-pd" aria-hidden="true">${rdots}</span>` : '<p class="sr-only">'}<span class="sr-only">${no - 1} de ${n} jogos feitos · ${alive} autores nesta ronda</span></p><div style="display:grid;gap:4px"><p class="cg-k" aria-label="${ROUND[B.round]}, jogo ${no} de ${n}${bo3 ? ', escolha' + bo3.slice(2) : ''}">${ROUND[B.round]} · ${no} de ${n}${need > 1 ? ` · melhor de 3 escolhas · ${B.legs.length}.ª` : ''}</p><h2 class="cg-h">Qual preferias que fosse lei?</h2><p class="cg-hint" aria-label="Pistas: ${lvl} de 3. ${what}.">${hint}</p></div>
        <div class="duo ${B.enter ? 'rise' : ''}">${(leg.flip ? [card(leg.b, 1), card(leg.a, 0)] : [card(leg.a, 0), card(leg.b, 1)]).join('<div class="ou">ou</div>')}</div>`);
    },
    /** An author with a single law to play says so, so a one-law exit is read as such (panel round 2: every right-wing author out with one law). */
    thin(a: string): string {
      return B.deck[a].length === 1 ? `só tinha 1 lei${B.tk ? ' nos teus temas' : ''}` : '';
    },
    /** One author in a list of the uncovered: the author first (under the tarja until uncovered), their laws folded underneath. */
    authorRow(a: string, open: boolean, btn: boolean): string {
      const ls = [...new Set(B.played[a])], thin = this.thin(a), n = `${ls.length} ${ls.length > 1 ? 'leis' : 'lei'}${thin ? ` · ${thin}` : ''}`;
      const k = B.authors.indexOf(a), tarja = this.tarja('a' + k, a, open), full = open && nameOf(a) !== a ? `<small class="muted">${esc(nameOf(a))}</small>` : '';
      const items = ls.map(l => `<span class="rv-l"><span class="pt">${esc(l.title)}</span>${open ? `<span class="fb-meta">${esc(l.num)} · ${resWord(l)} na 1.ª votação</span>` : ''}</span>`).join('');
      const peel = open ? '' : `<button class="link" data-act="peel" data-arg="${k}">Destapar</button>`;
      return `<details class="rv ag ${btn ? '' : 'out'}" data-keep="ag-${k}"><summary class="ag-h">${tarja}${full}<span class="rs-n">${n}</span></summary><span class="rv-ls">${items}${peel}</span></details>`;
    },
    /** End of a round: the authors that went out lose their tarja now; the next round's new clue is announced. */
    out(): string {
      const r = B.outRound, lost = entrants(r).filter(a => a && !B.win[r].includes(a));
      const next = ['', 'Pista nova: vês se cada proposta foi aprovada ou rejeitada.', 'Pista nova: vês quantos partidos votaram a favor e contra.', ''][r];
      const go = ['Quartos de final →', 'Meias-finais →', 'Final →', 'Quem é o campeão? →'][r];
      return this.frame(`<div style="display:grid;gap:4px"><p class="cg-k">${ROUND[r]} · fim</p><h2 class="cg-h">${lost.length === 1 ? 'Fica de fora:' : `Ficam de fora ${lost.length}:`}</h2></div>
        <div class="reach">${lost.map(a => this.authorRow(a, true, false)).join('')}</div>
        <p class="muted">Passam ${B.win[r].filter(Boolean).length} à ronda seguinte, ainda tapados.</p>
        ${next ? `<p class="dec-next">${next}</p>` : ''}<button class="btn primary wide" data-act="nextRound">${go}</button>`);
    },
    /**
     * «Mais perto» (S.strip) for a knock-out: the game's own standing is how far each author got (the pre-round starts at 0, a direct entrant at
     * the quarter-finals, each won match one round further). Authors stay masked until they are uncovered (B.open), as everywhere in this game.
     */
    live(): string {
      const reached = (a: string): number => B.win.reduce((r, w, lv) => w.includes(a) ? Math.max(r, lv + 1) : r, B.pre.includes(a) ? 0 : 1);
      const played = B.win.some(w => w.length);
      return S.strip(B.authors.map(a => ({ u: a, v: reached(a), hide: !B.open.has(a) })), { on: played, wait: 'A ordem aparece ao 1.º duelo' });
    },
    /**
     * The bracket, compact (owner 11-12-2026: Às cegas keeps its own board instead of «Mais perto», made smaller): the phone tree, champion on
     * top, in one band above the cards on PC and phone alike. OLD_BOARDS = true brings back the PC side panel. live() (the strip) stays unused.
     */
    frame(main: string, cls = ''): string {
      if (!S.OLD_BOARDS) return `<div class="scr cg one${cls ? ' ' + cls : ''}"><div class="cg-main"><div class="cg-band">${this.bracket()}</div>${main}</div></div>`;
      return `<div class="scr cg${cls ? ' ' + cls : ''}"><div class="cg-side"><p class="cg-k">O teu quadro</p>${this.bracket()}</div><div class="cg-main">${main}</div></div>`;
    },
    /** The champion is an author: shown by every law of theirs you chose (last first), under the tarja. */
    champCard(champ: string, open: boolean, peel: boolean, limit = 99): string {
      // The plain text the duels showed, not the official title (playtest 14-12-2026 r2).
      const ls = [...new Set(B.picked[champ])].reverse(), shown = limit < ls.length ? [...ls].sort((a, b) => a.title.length - b.title.length).slice(0, limit) : ls;
      const body = `<span class="ck">O teu campeão</span><span class="ch-ls">${shown.map(l => { const lead = cardLead(l); return `<span class="pt ${!lead && l.title.length > 230 ? 'cl' : ''}">${esc(lead ?? l.title)}</span>`; }).join('')}${ls.length > shown.length ? `<span class="small muted">e mais ${ls.length - shown.length} ${ls.length - shown.length === 1 ? 'lei tua' : 'leis tuas'}</span>` : ''}</span>${this.cover('champ', champ, open)}`;
      return peel ? `<button class="champ" data-act="peel" data-arg="${B.authors.indexOf(champ)}">${body}<span class="tap">Toca para destapar</span></button>` : `<div class="champ">${body}</div>`;
    },
    guess(): string {
      const champ = B.win[3][0];
      // The guesses in an order of this game, not the site's (playtest 14-12-2026: AD always first): fixed by the champion law, so a redraw keeps it.
      const salt = (B.champLaw as Law | undefined)?.id ?? '', h = (x: string): number => { let v = 7; for (const c of x + salt) v = (v * 31 + c.charCodeAt(0)) >>> 0; return v; };
      const order = [...B.authors].sort((x, y) => h(x) - h(y));
      const gov = B.authors.includes('Governo') ? '<p class="muted small">«Governo»: a proposta veio do Governo, não de um partido.</p>' : '';
      return this.frame(`${this.champCard(champ, false, false, 2)}
        <h2 class="cg-h">Quem é?</h2>
        <div class="guess">${order.map(a => `<button data-act="guess" data-arg="${esc(a)}"><i style="background:${colorOf(a)}"></i><span>${esc(a)}${nameOf(a) !== a ? `<small class="muted"> ${esc(nameOf(a))}</small>` : ''}</span></button>`).join('')}</div>
        ${gov}<button class="link" data-act="guess" data-arg="none">Não faço ideia</button>`);
    },
    reveal(): string {
      const [champ, fin, ...semis] = lastFour(), law = B.champLaw as Law;
      const quarters = entrants(1).filter(a => a && !B.win[1].includes(a)), preOut = B.pre.filter(a => !B.win[0].includes(a));
      const others = [...preOut, ...quarters, ...semis, fin], allOpen = others.every(a => B.open.has(a)), champOpen = B.open.has(champ);
      const row = (a: string) => this.authorRow(a, B.open.has(a), true);
      const sections: [string, string[]][] = [['Primeira ronda', preOut], ['Quartos de final', quarters], ['Meias-finais', semis], ['Final', [fin]]].filter(([, as]) => as.length) as [string, string[]][];
      let summary = '';
      if (champOpen) {
        const g = B.guess, right = g === champ;
        S.ui.shareText = `Escolhi sem saber de quem eram: o meu campeão em «Às cegas» foi ${nameOf(champ)}. Os meus 4 da frente: ${[champ, fin, ...semis].map(a => nameOf(a)).join(', ')}.`;
        const sp = semiParties(), gov = lastFour().includes('Governo') ? govLaw() : null;
        const govP = gov ? govParty(gov) : null;
        summary = `<div class="appear">${endScreen({
          last: S.lastTime('cegas', [authorParty(champ) ?? champ].filter(c => UNITS_ALL.includes(S.unitOf(c))), Object.values(B.played).flat()),
          sentence: `<p class="verdict">${g === 'none' || !g ? `Era ${esc(champ)}.` : right ? `Acertaste: era ${esc(champ)}.` : `Achavas ${esc(g)}. Era ${esc(champ)}.`}</p>
          <p class="fullname">${esc(nameOf(champ))}</p>${(() => { const c = pickedByParty(B.authors.map(a => ({ author: a, n: new Set(B.picked[a]).size })), authorParty, UNITS_ALL), t = champVsPicks(authorParty(champ) ?? champ, c, p => !!S.d.cands?.find(x => x.code === p)?.fem); return t ? `<p class="verdict-2"><b>${esc(t)}</b></p>` : ''; })()}${closing(champ)}`,
          picture: picksBars(),
          // «As tuas respostas» (owner 16-12-2026): the laws you picked from the four in front, the author as the answer, and on a tap who voted for
          // it (✓, picking it reads as wanting it) or against (✕). Replaces «Porquê» (who reached which round: the picture says it).
          report: S.report(lastFour().flatMap(a => [...new Set(B.picked[a] ?? [])].map(l => S.repRow({ law: l, a: 'F' }, [a, 'q'])))),
          go: [authorParty(champ) ?? champ],
          buttons: endButtons({ act: 'toFunil', label: 'Linhas vermelhas com estes 4', disabled: sp.length < 2 }, 'again'),
          more: `
          ${(() => {
            const others = [...new Set(B.picked[champ])].filter(l => l.id !== law.id).sort(byDate).slice(0, 3);
            const one = (l: Law, tag = '') => `<div class="rl">${tag ? `<span class="rl-n">${tag}</span>` : ''}<span class="rl-t">«${esc(l.title.trim())}»</span><span class="rl-m">${resWord(l)} na 1.ª votação</span>${posGrid(l)}${srcOf(l)}</div>`;
            return `<details class="rule more" data-keep="mine" open><summary>Como votaram os partidos nas leis de ${esc(champ)} que escolheste</summary>${one(law, 'A que decidiu a final')}${others.length ? `<details class="rule more" data-keep="mine2"><summary>Mais ${others.length}</summary>${others.map(l => one(l)).join('')}</details>` : ''}</details>`;
          })()}${recap()}
          ${gov ? `<p class="small muted">${GOV_UNIT ? `O Governo conta como ${esc(GOV_UNIT)}.` : `O Governo conta por um partido, como os outros: o que tem mais deputados entre os que votaram a favor da última iniciativa do Governo que viste${govP ? ` (${esc(govP)})` : ' (nenhum votou a favor)'}.`}</p>` : ''}
          ${notRec}`,
          rules: RULE_B
        })}</div>`;
      }
      // Signature moment: the champion's tarja, big, torn off.
      const sigC = champOpen ? S.sig('cegas', 'sig-cg', `<span class="sig-k">O teu campeão</span><span class="sig-tj">${S.sigWho([champ])}<span class="sig-bar"></span></span><span class="sig-nm">${esc(nameOf(champ))}</span>`) : '';
      return this.frame(`${sigC}<div class="dec"><h2 class="cg-h">${allOpen && !champOpen ? 'Só falta o campeão' : 'Tira as tarjas'}</h2>${allOpen ? '' : `<button class="link" data-act="peelAll">Destapar todos (${others.length})</button>`}</div>
        ${allOpen ? '' : `<div class="reach">${sections.map(([k, as]) => this.section(k, as, row)).join('')}</div>`}
        ${this.champCard(champ, champOpen, allOpen && !champOpen, 1)}
        ${summary}`);
    },
    /** One round of the reveal list: closed until opened (each author can hold up to 10 laws), with how many are still covered. */
    section(k: string, as: string[], row: (a: string) => string): string {
      if (!as.length) return '';
      const left = as.filter(a => !B.open.has(a)).length;
      return `<details class="rsec" data-keep="rs-${esc(k)}"><summary><h3>${k}</h3><span class="rs-n">${left ? `${left} de ${as.length} tapado${left > 1 ? 's' : ''}` : 'todos destapados'}</span></summary>${as.map(row).join('')}</details>`;
    },
    empty(): string { return `<div class="scr"><h2>Já viste todas</h2><p class="muted">Já não há propostas novas de ${MIN_AUTHORS} autores diferentes ${S.fieldIsAll() ? '' : 'com quem escolheste jogar '}nesta legislatura.</p><button class="btn primary" data-act="restartAll">Recomeçar do início</button></div>`; },
    capa(): string {
      // The tiles count the laws these authors wrote alone: the only ones the bracket can deal.
      const pool = ALL.filter(x => AUTHORS.some(a => inField(a) && wrote(a, x)));
      // The shell asks again after every in-place tap: the authors are rebuilt from the picks as they stand (the old redraw did the same).
      const now = (): number => { toCapa(B.off, B.seen); return B.authors.length; };
      return entry(S, { game: 'cegas', field: { min: 2 }, topics: { optional: true, pool }, own: { label: 'Favorito', view: () => favPane(UNITS.map(u => ({ code: u, name: nameOf(u), color: colorOf(u), on: true })), FAV) },
        status: () => { const k = now(); return { needTopic: false, fieldShort: fieldShort(S, 2), n: k, need: MIN_AUTHORS, names: B.tk ? S.temaNames(B.tk) : '', noun: ['autor', 'autores'], tail: B.authors.includes('Governo') ? 'O Governo está incluído.' : '' }; },
        start: () => { toCapa(B.off, B.seen); if (B.authors.length >= MIN_AUTHORS && S.fieldReady()) { startB(B.off, B.seen); resetAnim(); render(true); } else render(false); } });
    },
    /** Picks made so far (0 = nothing to lose). */
    ended: (): boolean => B.step === 'reveal',
    played: (): number => B.step === 'match' || B.step === 'out' || B.step === 'guess' ? Math.max(Object.values(B.picked).reduce((n, l) => n + l.length, 0), B.round > 0 || B.m > 0 ? 1 : 0) : 0,
    save(): void { S.saveGame('cegas', B.step === 'match' || B.step === 'out' || B.step === 'guess' || B.step === 'reveal' ? { B: { ...B, busy: false, flash: null, fresh: null, enter: false }, FAV } : null); },
    resume(): boolean {
      if (B.step !== 'capa') return false;
      const s = S.loadGame<{ B: BState; FAV: string | null }>('cegas'); if (!s || !s.B || !Array.isArray(s.B.authors) || !s.B.deck) return false;
      B = { ...s.B, busy: false, flash: null, fresh: null, enter: false }; FAV = s.FAV ?? null;
      return true;
    },
    view(): string {
      const step = B.step === 'capa' ? 'Começar' : B.step === 'match' ? ROUND[B.round] : B.step === 'out' ? `${ROUND[B.outRound]} · quem saiu` : B.step === 'guess' ? 'Palpite' : B.step === 'reveal' ? 'Tarjas' : '';
      const body = B.step === 'capa' ? this.capa() : B.step === 'match' ? this.match() : B.step === 'out' ? this.out() : B.step === 'guess' ? this.guess() : B.step === 'reveal' ? this.reveal() : this.empty();
      return (B.step === 'capa' ? body : bar('Às cegas', step) + body) + toast();
    },
    act(a: string, arg: Arg): void {
      switch (a) {
        case 'cg-go': if (B.step === 'capa' && B.authors.length >= MIN_AUTHORS && S.fieldReady()) { startB(B.off, B.seen); resetAnim(); render(true); } return;
        case 'pick': {
          if (B.busy) return;
          // The pick stays lit (and its mark fills), then either the next leg rises in, or the match is won:
          // the bracket line draws to the next round and the next pair rises in. No jump to the top.
          const k = Number(arg), leg = B.legs[B.legs.length - 1], pair = pairNow();
          leg.k = k; B.picked[pair[k]].push(k ? leg.b : leg.a);
          const done = winsNow()[k] >= needNow();
          B.busy = true; B.flash = k;
          if (done) { B.win[B.round][B.m] = pair[k]; B.fresh = [B.round, B.m]; if (B.round === 3) B.champLaw = k ? leg.b : leg.a; }
          render(false);
          // The game the tap belongs to: «Recomeçar» or «Jogos» during the 0.9 s used to let this step run on the NEW game (a round skipped, a deal too many).
          const b0 = B;
          later(() => { if (B === b0) scr.querySelector('.duo')?.classList.add('fade'); }, 650);
          later(() => {
            if (B !== b0) return;
            B.flash = null; B.busy = false; B.fresh = null;
            if (done) {
              B.m++; B.legs = []; skipByes();
              const ent = entrants(B.round);
              if (B.m * 2 >= ent.length) {
                // Round over: uncover the ones that went out (they stay open in the final "Tarjas" list too).
                const r = B.round;
                ent.filter(x => x && !B.win[r].includes(x)).forEach(x => { B.open.add(x); animState.prev['rda' + B.authors.indexOf(x)] = { transform: 'scaleX(1)' }; });
                B.outRound = r; B.round++; B.m = 0;
                // A stop between rounds only when the next round brings a new clue (playtest 14-12-2026: five stops for thirteen taps).
                if (r === 1 || r === 2) { B.step = 'out'; render(true); return; }
                if (B.round === 4) B.step = 'guess'; else { B.step = 'match'; enterRound(); deal(); }
                B.enter = true; render(true); B.enter = false; return;
              }
            }
            deal(); B.enter = true; render(false); B.enter = false;
          }, 880);
          return;
        }
        case 'nextRound':
          if (B.round === 4) B.step = 'guess'; else { B.step = 'match'; enterRound(); deal(); }
          B.enter = true; render(true); B.enter = false; return;
        case 'fav': if (B.step === 'capa') FAV = FAV === String(arg) ? null : String(arg); break;
        case 'guess': B.guess = String(arg); B.step = 'reveal'; render(true); return;
        case 'peel': {
          // The arg is the author's index, not the name: the button sits in the DOM while the author is still covered.
          const who = B.authors[Number(arg)];
          if (who === undefined) break;
          B.open.add(who);
          if (who === B.win[3][0]) { S.sigArm('cegas'); const p = authorParty(who); saveCad('cegas', `campeão: ${who}`); saveCad('cegasP', p ? [p] : []); }
          break;
        }
        case 'peelAll': { const champ = B.win[3][0]; B.authors.forEach(x => { if (x !== champ) B.open.add(x); }); break; }
        // «Jogar outra vez»: a new bracket with the same choices. «Recomeçar»: back to the first screen, choices kept (it used to start a bracket
        // straight away, or land on «Já viste todas» from the first screen).
        case 'again': startB(B.off + 1, B.seen); resetAnim(); render(true); return;
        case 'restart': toCapa(B.off + 1, B.seen); resetAnim(); render(true); return;
        case 'restartAll': toCapa(0, new Set()); resetAnim(); render(true); return;
        case 'toFunil': {
          const parties = semiParties();
          funil.begin('cegas', { q: [...new Set(B.authors.flatMap(x => B.played[x]))], top: parties }, `Vêm das tuas meias-finais: ${list(parties)}.`);
          go('funil'); return;
        }
      }
      render(false);
    },
    after(): void { /* nothing to bind */ }
  };

  return Cegas;
}
