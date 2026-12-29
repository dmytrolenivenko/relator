import { dateNum } from '../../core/format';
import { Law } from './vota-tu-data';
import { Ans, Answered, Arg, FinalAns, FinalItem, Tb, has, isPair, lawsOf } from './vota-tu-types';
import { Game, Shared } from './vota-tu-shared';
import * as scoring from './scoring';
import type { Line, Mark } from './scoring';
import { signed } from './percurso-pontos';
import { entry, fieldShort } from './vota-tu-entry';

/* Game 1 · Funil: from what worries you to one party (cards, red lines, a final of locked cards). */
export function createFunil(S: Shared): Game & { gameName(): string; startJourney(count?: boolean): void; restartPlain(): void; isJourney(): boolean; atDoor(): boolean; inJourney(): boolean; fresh(): boolean; begin(from: 'cartas' | 'cegas', init: { ans?: Answered[]; q: Law[]; top: string[] }, note: string): void; startLines(note?: string): void; preset(pick: string): void } {
  const { pointsWhy, endScreen, endButtons, shownLine, UNITS, nameOf, colorOf, ALL, byDate, TODAY, neutralMap, POOL_RULE, balanced, dealCards, pts, scoreOf, rankOf, shortlist, isTie, RULE_SCORE, countsLine, esc, chip, chips, list, themeLabel, shortTheme, posGrid, lawNotes, separating, posLine, recap, srcOf, notRec, dots, ANS_LABEL, POS_SHORT, posKey, record, district, saveDistrict, deputiesLoaded, ADAPT_RULE, LIFE, nextCard, resultLine, ruleBox, rankBox, resetAnim, TITLE_CLAMP, lawHead, swipeCard, cardFoot, bindSwipe, flipIn, backFace, saveCad, sameAnswer, closeNote, splits, bar, toast, render } = S;

  type FStep = 'door' | 'themes' | 'swipe' | 'd1' | 'lines' | 'd2' | 'final' | 'disagree' | 'result';
  interface FState {
    step: FStep; themes: string[]; q: Law[]; i: number; ans: Answered[]; rev: boolean; justRev: boolean; tb: Tb | null;
    top: string[]; tiedNote: string; base: Record<string, number>; parts: Record<string, { c: number; l: number }>; lines: Law[]; marks: Record<string, 'F' | 'C'>; fin: string[]; out: string[];
    fq: FinalItem[]; fans: FinalAns[]; sudden: { at: number; among: string[] } | null; from: 'cartas' | 'cegas' | null; fromNote: string;
    noPairs?: boolean; ranOut?: boolean; tbN?: number;
    /** Neutral colour per party for the blind first round; order in which red lines were marked; flash the point after a changed pick. */
    nc: Record<string, string>; mo: string[]; flash?: boolean;
    /** The journey (door → … → proof card) is this same Funil with a six-step bar; `extra` = how many "Mais 10 cartas" rounds were played (0..2). */
    journey: boolean; extra: number;
    /** `life`: the reader's life cards (vida.ts), which set `themes` and put their laws first; `byTheme`: «Escolher por tema» is open instead. Never stored. `cap`: the card round ends when this many cards are dealt; `r0`: where the current round started; `t0`: when the journey began. */
    life: string[]; byTheme: boolean; cap: number; r0: number; t0: number; finished?: boolean;
    /** The reader's themes when the game started (S.temaKey): the ONLY laws it deals, at every step. '' = every theme. */
    tk: string;
  }
  /** Cards before the cut in the plain game (owner 10-12-2026, Q5: 8 let one law decide who fell out). */
  const CARDS = 12;
  /** A law by its plain title (the card text, the simple title), the official one only when there is none. */
  // The same text as the red-line card the reader tapped (lawHead 'line', closed); the official title only if there is none (playtest 14-12-2026 r4).
  const plain = (l: Law): string => S.cardLead(l) ?? l.title;
  // After a reload the texts are not in memory yet: load the marked lines' texts and redraw the screen that names them.
  const loadLines = (): void => { const at = F.step; S.loadPlain(marked(), () => { if (F.step === at) render(false); }); };
  /** «votou como tu em X de N»: the cards a party voted the reader's way (2 points), of the cards answered. */
  const alike = (p: string): { x: number; n: number } => { const said = F.ans.filter(a => a.a !== 'skip'); return { x: said.filter(a => pts(a.a, a.law.pos[p]) === 2).length, n: said.length }; };
  const RULE_LINES = 'Aparecem até 8 leis dos teus temas (nunca de outro tema) que dividiram os partidos do teu funil. ' + scoring.RULE_SHARP + ' Marcas 3 linhas (até 5 quando entram mais de 4 partidos), cada uma como «tem de passar» ou «não pode passar»; nunca menos de 3, para uma só linha não decidir o funil. Também podes «Passar sem linhas»: então contam só as cartas. ' + S.LINES_RULE + ' Abstenção, ausência ou falta de posição no registo da votação não cruzam. À final vão os 3 com mais pontos (os empatados com o 3.º também).';
  const RULE_FINAL = 'Só leis em que os finalistas votaram de forma diferente: primeiro dos teus temas e de autores ainda não usados, e dentro de cada grupo as que mais os dividem; nunca duas do mesmo tema e dia. Respondes a cada carta sem veres os votos e a resposta fica fechada. Depois cada finalista ganha 1 ponto se votou como tu, perde 1 se votou ao contrário, fica a 0 se se absteve. Os pontos somam-se aos que trazia das cartas e das linhas: ganha quem tiver mais no total. «Abstenho-me» e «Não sei» não contam. São até 5 cartas: acaba antes se já ninguém pode apanhar o primeiro. Se houver empate, até 2 cartas de desempate entre os empatados; se continuar, fica empate. Se acabarem as leis que os separam, a final acaba aí e o ecrã diz.';
  const freshF = (): FState => ({ step: 'themes', themes: [], q: [], i: 0, ans: [], rev: false, justRev: false, tb: null, top: [], tiedNote: '', base: {}, parts: {}, lines: [], marks: {}, fin: [], out: [], fq: [], fans: [], sudden: null, from: null, fromNote: '', nc: neutralMap(), mo: [], journey: false, extra: 0, life: [], byTheme: false, cap: 10, r0: 0, t0: Date.now(), tk: '' });
  let F = freshF();
  /* ---------- Save (this tab only): a reload or a trip to the hub keeps the game, as Diz e faz does (panel round 2: «Back» wiped it) ---------- */
  let tried = false;
  function save(): void {
    try {
      if (F.step === 'door' || F.step === 'themes' || F.step === 'disagree') { S.saveGame('funil', null); return; }
      S.saveGame('funil', F);
    } catch { /* no storage: the game still runs */ }
  }
  function resume(): void {
    if (tried) return; tried = true;
    if (F.step !== 'themes' || F.themes.length || F.ans.length || F.from || F.journey) return;
    try {
      const f = S.loadGame<FState>('funil'); if (!f) return;
      if (!['swipe', 'd1', 'lines', 'd2', 'final', 'result'].includes(f.step) || !Array.isArray(f.top) || !f.top.every(p => UNITS.includes(p))) { S.saveGame('funil', null); return; }
      F = { ...freshF(), ...f, rev: false, justRev: false };
    } catch { /* unreadable: start from the beginning */ }
  }
  /** `F.themes`: the committee picks of the reader's themes (S.temaPicks), the order the deal takes them in; `F.tk` is the filter. */
  // Strict since 2026-12-02 (owner: a pick of one or two themes ended in a mix of laws): every step deals only from these.
  const inMine = (l: Law): boolean => S.temaHas(F.tk)(l);
  /** Takes the reader's themes (S.TEMA) into the game: the filter, the life cards for the «Escolheste» chip, the committee order of the deal. */
  const takeTema = (): void => { F.tk = S.temaKey(); F.life = S.temaOf(F.tk).life; F.themes = S.temaPicks(F.tk); F.byTheme = !!F.tk && !F.life.length; };
  const usedF = () => new Set([...F.q, ...F.lines, ...F.fq.flatMap(lawsOf)].map(l => l.id));
  const marked = () => F.lines.filter(l => F.marks[l.id]);
  /** Fewer than 3 lines would let one tap decide the funnel. */
  const MIN_LINES = 3;
  const maxLines = () => F.top.length > 4 ? 5 : 3;
  /** The marked red lines as the scoring module reads them (not `lines`: the Funil object already has a `lines()` screen). */
  const markedLines = (): Line[] => marked().map(l => ({ law: l, mark: F.marks[l.id] as Mark }));
  const crosses = (p: string) => scoring.crosses(markedLines(), p);
  const finalState = () => scoring.finalTotals(F.fin, F.fq, F.fans, S.authorOf, F.base);

  /*
   * After round 1 the funnel IS the screen (owner 11-12-2026, docs/prototipos/funil-rondas-2026-12-11.html B «O funil»): the parties as flat balls
   * in their colours, the reader's red lines drawn across the glass, the finalists out of the spout. Edges only (no fill, no closed outline), as the
   * entry's glass. Decoration with one spoken label: the same facts are in the words around it.
   */
  const RW = 360, MOUTH = 24, NECK = 196, SPOUT = 250, SLOPE = 126 / (NECK - MOUTH);
  const halfAt = (y: number): number => 160 - (y - MOUTH) * SLOPE;
  const ball = (p: string, x: number, y: number, r: number, cls: string, k: number): string =>
    `<g class="fb-b ${cls}" style="--k:${k}"><circle cx="${x}" cy="${y}" r="${r}" fill="${colorOf(p)}"/><text x="${x}" y="${y + r * .24}" text-anchor="middle" style="font-size:${r > 22 ? 15 : 12}px">${esc(p)}</text></g>`;
  function funPic(o: { inside: readonly string[]; lines: number; out?: readonly string[]; win?: string | null; label: string; cls?: string }): string {
    const rows: string[][] = [], cap = [4, 3, 2];
    let rest = [...o.inside];
    for (const c of cap) { if (!rest.length) break; rows.push(rest.slice(0, c)); rest = rest.slice(c); }
    const balls = rows.map((r, i) => r.map((p, j) => ball(p, 180 + (j - (r.length - 1) / 2) * 46, 60 + i * 46, 19, 'in', i * 4 + j)).join('')).join('');
    const lines = Array.from({ length: o.lines }, (_, k) => { const y = 140 + k * 12, h = halfAt(y) - 8; return `<line class="fb-l" style="--k:${k}" x1="${(180 - h).toFixed(1)}" x2="${(180 + h).toFixed(1)}" y1="${y}" y2="${y}"/>`; }).join('');
    const out = o.out ?? [], win = o.win ?? null, h = out.length || win ? 330 : SPOUT + 8;
    const below = win ? ball(win, 180, 296, 27, 'win', 0) : out.map((p, j) => ball(p, 180 + (j - (out.length - 1) / 2) * 50, 292, 21, 'pass', j)).join('');
    return `<div class="fpic ${o.cls ?? ''}"><svg viewBox="0 0 ${RW} ${h}" role="img" aria-label="${esc(o.label)}"><path class="fb-g" d="M20 ${MOUTH} L146 ${NECK} V${SPOUT} M340 ${MOUTH} L214 ${NECK} V${SPOUT}"/>${lines}${balls}${below}</svg></div>`;
  }
  /** Cartas · Linhas · Final · Resultado: where the reader is, on every screen between the rounds (owner 11-12-2026: the button must say we move on). */
  const rounds = (now: 1 | 2 | 3 | 4): string => `<ol class="fr-rounds" aria-label="Rondas">${['Cartas', 'Linhas', 'Final', 'Resultado'].map((r, i) => `<li class="${i + 1 < now ? 'done' : i + 1 === now ? 'now' : ''}" ${i + 1 === now ? 'aria-current="step"' : ''}><i>${i + 1 < now ? '✓' : i + 1}</i><span>${r}</span></li>`).join('')}</ol>`;
  /** One red dot per line a party crossed (never black, owner 11-12-2026). */
  const redDots = (n: number): string => n ? `<span class="fr-dots" aria-label="${n} ${n === 1 ? 'linha cruzada' : 'linhas cruzadas'}">${'<i></i>'.repeat(n)}</span>` : '';
  /** Who would go to the final if one red line were not marked (`skip`): the top 3 by points, cards plus lines. */
  const finalistsWithout = (skip?: string): string[] => { const sc = scoreOf(F.ans); return scoring.topByTotal(F.top, Object.fromEntries(F.top.map(p => [p, scoring.netOf(sc[p]) + scoring.linePenalty(markedLines(), p, skip)]))); };
  /**
   * The next law of the final: one that splits the finalists, your themes and new authors first (no near-duplicates), and inside the first
   * tier that has any, the one that keeps each FINALIST for in about half of the final and against in the other half. Was «the one that
   * splits them most»: a finalist that almost never votes against (JPP) then won every final on «concordo» (round 1 of the panel, 3 of 3).
   */
  function nextFinalItem(parties: string[]): FinalItem | null {
    const u = usedF(), played = F.fq.flatMap(lawsOf), usedAuth = new Set(played.map(l => l.auth)), twin = (l: Law) => played.some(x => x.theme === l.theme && x.date === l.date);
    const c = scoring.unseenFirst(ALL.filter(l => inMine(l) && !u.has(l.id) && !twin(l) && splits(l, parties)), S.SEEN, 1).sort(byDate);
    const tiers: ((l: Law) => boolean)[] = [l => inMine(l) && !usedAuth.has(l.auth), l => !usedAuth.has(l.auth), l => inMine(l), () => true];
    for (const t of tiers) { const pick = scoring.mostBalancing(c.filter(t), played, S.CANDS, parties); if (pick) return pick; }
    return null;
  }
  /** Every card the player answered: the card round plus the single laws of the final (a pair card holds no answer). */
  const allAnswered = (): Answered[] => [...F.ans, ...F.fq.flatMap((it, i) => { const a = F.fans[i]; return !isPair(it) && (a === 'F' || a === 'A' || a === 'C' || a === 'skip') ? [{ law: it, a } as Answered] : []; })];
  /** The parties closest to you right now (the funnel's five plus ties); everyone while fewer than two parties have a score. */
  const closeNow = (): string[] => { const s = shortlist(F.ans), c = [...s.top, ...s.tied]; return c.length < 2 ? [...UNITS] : c; };
  const nextCardNow = (): Law | null => nextCard({ themes: F.themes, used: usedF(), played: F.q, close: closeNow(), want: F.q.length % 2 === 0 ? 'Rejeitado' : 'Aprovado', life: F.life, has: inMine });
  const minutes = (): number => Math.max(1, Math.round((Date.now() - F.t0) / 60000));
  /** The duration bucket sent with `finish:percurso-…`: in the name, never as a field. */
  const bucket = (): string => { const m = Math.ceil((Date.now() - F.t0) / 60000); return '-' + (m <= 5 ? '5' : m <= 10 ? '10' : m <= 15 ? '15' : m <= 20 ? '20' : 'mais'); };
  const installEvt = () => (window as unknown as { __vtInstall?: { prompt(): void } }).__vtInstall;
  const canInstall = (): boolean => !!installEvt() && window.matchMedia('(display-mode: browser)').matches;
  /** "Os meus dados": the proof as a file the player owns, built here and never sent. */
  function downloadJson(): void {
    const fs = finalState(), who = fs.winner ? [fs.winner] : fs.leaders, all = allAnswered();
    const card = (x: Answered) => ({ id: x.law.id, num: x.law.num, title: x.law.title, link: x.law.link, answer: ANS_LABEL[x.a] });
    const out = {
      date: TODAY,
      cards: all.slice(0, F.ans.length).map(card),
      lines: marked().map(l => ({ id: l.id, title: l.title, mark: F.marks[l.id] === 'F' ? 'tem de passar' : 'não pode passar' })),
      final: all.slice(F.ans.length).map(card),
      result: { who, counts: who.map(p => ({ party: p, ...scoring.provaCounts(p, all) })) }
    };
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' }));
    a.download = `a-minha-prova-${TODAY}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  const realAnswers = () => F.fans.filter(a => a !== 'skip' && a !== 'none').length;
  function finalOver(): boolean {
    const played = realAnswers(), st = finalState();
    if (F.fans.length >= 12) return true;
    if (F.sudden) { F.sudden.among = st.leaders; return !!st.winner || played - F.sudden.at >= 2 || !nextFinalItem(st.leaders); }
    const regular = 5, left = regular - played;
    const lead = st.sorted[0][1], second = st.sorted[1] ? st.sorted[1][1] : 0;
    if (lead - second > left * 2) return true; // a card moves one finalist by at most 1, so two finalists by at most 2
    if (played >= regular || !nextFinalItem(F.fin)) {
      if (st.winner) return true;
      if (nextFinalItem(st.leaders)) { F.sudden = { at: played, among: st.leaders }; return false; }
      return true;
    }
    return false;
  }
  function endFinal(ranOut: boolean): void {
    F.step = F.journey ? 'disagree' : 'result'; F.ranOut = ranOut;
    record(allAnswered().slice(F.ans.length), gameName());
    const fs = finalState();
    saveCad('funil', fs.winner ? `resultado: ${fs.winner}` : `final empatada: ${fs.leaders.join(' · ')}`);
    saveCad('funilP', fs.winner ? [fs.winner] : fs.leaders);
  }

  /** What the counting calls this game: the plain Funil today; the journey (Phase C) will be 'percurso'. */
  const gameName = (): string => F.journey ? 'percurso' : 'funil';

  const Funil = {
    gameName,
    stageOf(): number { return ({ door: 0, disagree: 3, themes: 0, swipe: 0, d1: 1, lines: 1, d2: 2, final: 2, result: 3 } as Record<FStep, number>)[F.step]; },
    stepName(): string {
      if (F.journey) {
        const name = ({ door: '', themes: '1 de 6 · O que queres mudar', swipe: '2 de 6 · Cartas', d1: '3 de 6 · O teu funil', lines: '4 de 6 · Linhas vermelhas', d2: '4 de 6 · Linhas vermelhas', final: '5 de 6 · Final', disagree: '6 de 6 · A tua prova', result: '6 de 6 · A tua prova' } as Record<FStep, string>)[F.step];
        // The promise on the door is "15 minutos": from the cards on, the bar keeps the count.
        return F.step === 'door' || F.step === 'themes' ? name : `${name} · ${minutes()} min`;
      }
      const first = F.from === 'cartas' ? 'Da tua maioria' : F.from === 'cegas' ? 'Das tuas propostas' : 'Cartas';
      return ({ themes: '1 de 4 · O que queres mudar', swipe: `2 de 4 · ${first}`, d1: `2 de 4 · ${first}`, lines: '3 de 4 · Linhas vermelhas', d2: '3 de 4 · Linhas vermelhas', final: '4 de 4 · Final', result: 'Resultado' } as Record<FStep, string>)[F.step];
    },
    /** Three boxes: À espera → No funil → Final. Chips move between them (FLIP in render). Round 1 is blind: neutral colours, no names. */
    funnel(): string {
      const st = this.stageOf(), fs = st >= 2 && F.fin.length ? finalState() : null;
      const winner = F.step === 'result' && fs ? fs.winner : null;
      const last = F.step === 'swipe' && F.rev ? F.ans[F.ans.length - 1] : null;
      const blind = st === 0;
      // During the cards the funnel moves too (testers 10-12-2026: «No funil 0» stayed 0 for 7 cards): the 5 closest so far sit in it, still without names (round 1 is blind).
      const sofar = st === 0 && F.step === 'swipe' && F.ans.filter(x => x.a !== 'skip').length >= 2 ? shortlist(F.ans) : null, live = sofar ? new Set([...sofar.top, ...sofar.tied]) : null;
      const box = (p: string): 0 | 1 | 2 => st >= 2 && F.fin.includes(p) ? 2 : st >= 1 && F.top.includes(p) ? 1 : live?.has(p) ? 1 : 0;
      // During the card round the counters move: a party that can no longer reach the funnel with the cards left greys out (it is only said when it is certain).
      const gone = st === 0 && F.step === 'swipe' && F.ans.length >= 3 ? new Set(scoring.outOfReach(UNITS, F.ans, Math.max(0, Math.max(F.cap, F.q.length) - F.ans.length))) : new Set<string>();
      const isOut = (p: string) => (st >= 1 && box(p) === 0) || (st >= 2 && box(p) === 1) || gone.has(p);
      const tok = (p: string) => {
        let cls = isOut(p) ? 'out' : '';
        if (winner === p) cls = 'win'; else if (st === 3 && winner && box(p) === 2) cls = 'lose';
        if (last && last.a !== 'skip' && last.law.pos[p] === last.a) cls += ' pulse';
        if (F.step === 'swipe' && F.tb && F.tb.parties.includes(p)) cls += ' tied';
        const cr = (F.step === 'd2' || (st >= 2 && box(p) === 1)) && F.top.includes(p) ? crosses(p) : 0;
        const cost = cr ? -scoring.linePenalty(markedLines(), p) : 0;
        return `<span class="tok ${p.length > 4 ? 'long' : ''} ${cls}" data-fk="t${esc(p)}" style="--c:${colorOf(p)};--nc:${F.nc[p]}" ${blind ? '' : `title="${esc(nameOf(p))}"`}>
          <b>${blind ? '' : esc(p)}</b>${cr && S.SHOW_POINTS ? `<em class="${F.step === 'd2' ? 'hit' : ''}">${signed(-cost)}</em>` : ''}</span>`;
      };
      const col = (k: 0 | 1 | 2, title: string) => {
        const ps = UNITS.filter(p => box(p) === k), n = ps.filter(p => !isOut(p)).length;
        return `<div class="col ${k === 2 ? 'fin' : ''} ${ps.length ? '' : 'empty'}"><h4><span>${title}</span><b>${k === 0 && st >= 1 || k === 1 && st >= 2 ? ps.length : n}</b></h4><div class="cc">${ps.map(tok).join('')}</div></div>`;
      };
      const legend = marked().length && S.SHOW_POINTS ? ' <span class="muted">· −2 por linha cruzada</span>' : '';
      const cap = ({
        themes: '',
        swipe: F.tb ? `<b>Desempate</b> · ${F.tb.parties.length} empatados` : '',
        d1: '',
        lines: S.SHOW_POINTS ? '<b>−2</b> por linha cruzada' : 'quem cruza uma linha fica para trás',
        d2: F.fin.length === 1 ? `<b>Sem final:</b> só ficou ${esc(F.fin[0])}${legend}` : (F.fin.length > 3 ? `<b>Os últimos ${F.fin.length}:</b> ${list(F.fin)}` : `<b>A tua final:</b> ${list(F.fin)}`) + legend,
        final: fs ? `Final · ${F.fin.map(p => `<b>${esc(p)}${S.SHOW_POINTS ? ' ' + signed(fs.w[p]) : ''}</b>`).join(' · ')}${F.sudden ? ' · desempate' : ''}` : '',
        result: winner ? `<b>Resultado: ${esc(winner)}</b>` : '<b>Final empatada</b>'
      } as Record<FStep, string>)[F.step];
      // One plain sentence on what this stage is doing, above the boxes.
      const what = '';
      return `<div class="funnel"><p class="fhead"><b>O teu funil</b>${what ? `<span>${what}</span>` : ''}</p><div class="stg ${blind ? 'blind' : ''}">${col(0, st === 0 ? (live ? 'Fora do funil' : 'À espera') : 'Ficaram de fora')}<span class="arr" aria-hidden="true">→</span>${col(1, st >= 2 ? 'Menos pontos' : live ? 'Por agora no funil' : 'No funil')}<span class="arr" aria-hidden="true">→</span>${col(2, st === 3 ? 'Resultado' : 'Final')}</div>${cap ? `<p class="fcap">${cap}</p>` : ''}</div>`;
    },
    themes(): string {
      const N = F.journey ? 10 : 8;
      return entry(S, { game: 'funil', field: { min: 2 }, topics: { unit: ['carta', 'cartas'] }, start: () => this.act('go-swipe', undefined), status: () => { const tk = S.temaKey(); return { needTopic: !S.temaOn(), fieldShort: fieldShort(S, 2), n: S.temaOn() ? ALL.filter(S.temaHas(tk)).length : 0, play: F.journey ? N : CARDS, need: N, names: S.temaNames(tk), noun: ['carta', 'cartas'] }; } });
    },
    swipe(): string {
      const law = F.q[F.i], a = F.ans[F.i];
      const isTb = F.tb && F.i === F.q.length - 1 && F.tb.law === law;
      const back = F.rev ? backFace(law, a) : '';
      // The journey deals adaptively: the round is `cap` cards long (plus tie-break cards) and the next card is chosen as you go.
      const total = F.journey ? Math.max(F.cap, F.q.length) - F.r0 : F.q.length;
      const more = F.journey && F.q.length < F.cap && !F.tb, last = F.i + 1 >= F.q.length && !more;
      return `<div class="swp">${isTb && F.tb ? `<p class="tb-k">Desempate · ${F.tb.parties.length} empatados</p>` : ''}
        ${S.OLD_BOARDS ? '' : this.live()}<div class="q-top"><b>${F.i + 1 - F.r0} de ${total}</b>${dots(total, F.i - F.r0, F.rev)}</div>${S.OLD_BOARDS ? this.liveDots() : ''}${F.journey ? this.certainty() : ''}
        ${swipeCard(law, { rev: F.rev, justRev: F.justRev, back, last, other: !inMine(law), why: F.life })}
        ${cardFoot({ rev: F.rev, next: last ? 'Ver quem entrou no funil' : 'Próxima carta' })}</div>`;
    },
    /**
     * Journey: one plain sentence under the dot strip, from the answers so far. It never names a party (round 1 is blind). When the
     * remaining cards can no longer change who enters the funnel (scoring.fieldLocked), it offers to go on.
     */
    /**
     * «Mais perto» (S.strip). Card round: the funnel's own score (scoreOf pct, as shortlist ranks it), blind (round 1 has no names). Final: the
     * finalists only, by the final's totals, with names.
     */
    live(): string {
      if (F.step === 'final') { const fs = finalState(); return S.strip(F.fin.map(p => ({ u: p, v: fs.w[p] ?? 0 })), { on: true }); }
      const sc = scoreOf(F.ans);
      return S.strip(UNITS.map(u => ({ u, v: sc[u].pct === null ? null : scoring.fitKey(sc[u]) })), { on: F.ans.filter(x => x.a !== 'skip').length >= 3, blind: true, wait: 'A ordem aparece à 3.ª carta', note: 'Nomes no fim da ronda' });
    },
    /** The dots move during the card round (plan §13): one neutral dot per candidacy, higher and to the right the closer it is so far; never a name. */
    liveDots(): string {
      if (F.ans.filter(x => x.a !== 'skip').length < 1) return '';
      const sc = scoreOf(F.ans), order = [...UNITS].sort((a, b) => scoring.fitKey(sc[a]) - scoring.fitKey(sc[b]));
      const hOf = (s: ReturnType<typeof scoreOf>, p: string): number => { const m = Math.max(1, ...UNITS.map(u => Math.abs(s[u].fit ?? 0))); return s[p].pct === null ? 50 : 50 + 50 * (s[p].fit ?? 0) / m; };
      // Ghost trail: a faint mark where each dot stood two answers ago, so you see who is rising (still no names).
      const oldAns = F.ans.slice(0, -2), pos = (s: ReturnType<typeof scoreOf>, o: string[], p: string) => ({ x: 6 + 88 * o.indexOf(p) / Math.max(1, o.length - 1), y: 4 + hOf(s, p) * 0.7 });
      let ghosts = '';
      if (oldAns.filter(x => x.a !== 'skip').length >= 1) {
        const so = scoreOf(oldAns), oo = [...UNITS].sort((a, b) => scoring.fitKey(so[a]) - scoring.fitKey(so[b]));
        ghosts = UNITS.map(p => { const g = pos(so, oo, p), n = pos(sc, order, p); return Math.hypot(g.x - n.x, g.y - n.y) < 6 ? '' : `<b style="left:${g.x.toFixed(1)}%;bottom:${g.y.toFixed(0)}%"></b>`; }).join('');
      }
      return `<div class="fn-live" aria-hidden="true">${ghosts}${ghosts ? '<span class="fl-g">antes</span>' : ''}${order.map((p, i) => `<i ${S.anim('fl' + p, { left: (6 + 88 * i / Math.max(1, order.length - 1)).toFixed(1) + '%', bottom: (4 + hOf(sc, p) * 0.7).toFixed(0) + '%' })}></i>`).join('')}<span class="fl-a">mais longe</span><span class="fl-b">mais perto</span></div>`;
    },
    certainty(): string {
      if (F.ans.filter(x => x.a !== 'skip').length < 2) return '<p class="cert">Responde a mais cartas para veres quem se aproxima.</p>';
      const left = Math.max(0, Math.max(F.cap, F.q.length) - F.ans.length), locked = left > 0 && scoring.fieldLocked(UNITS, F.ans, left);
      const txt = !left ? 'Já nada muda nesta ronda.' : locked ? 'Os 5 do funil já não mudam.' : `${left} ${left === 1 ? 'carta pode' : 'cartas podem'} ainda mudar quem entra no funil.`;
      return `<p class="cert">${txt}${locked ? ' <button type="button" class="link" data-act="go-d1">Saltar para o funil</button>' : ''}</p>`;
    },
    d1(): string {
      if (!F.top.length) return `<div class="dec"><h2>Nada para contar</h2><p class="muted">Respondeste «não sei» a todas.</p><button class="btn primary" data-act="restart">Recomeçar</button></div>`;
      // B «O funil» (owner 11-12-2026: «Isto decidiu…» was overwhelming): who went in, as balls in the funnel; who stayed out, in one line; the
      // button names the next round. Why these (the bars, the cards, the rule) is one closed fold.
      // After «Mais 10 cartas» the red lines already marked are kept: straight to who crossed them.
      const again = F.journey && F.extra > 0 && marked().length >= MIN_LINES;
      const next = again ? 'go-d2' : 'go-lines', out = UNITS.filter(p => !F.top.includes(p));
      const cta = `<button class="btn primary wide fr-cta" data-act="${next}">${again ? 'Ver quem passa as tuas linhas' : 'Ronda 2: as tuas linhas vermelhas'}<small>${again ? 'As mesmas linhas, o novo funil' : 'Elas vão filtrar o funil'}</small></button>`;
      return `<div class="dec fr">${rounds(1)}<h2>${F.top.length === 1 ? 'Só 1 entra' : `Estes ${F.top.length} entram`} no funil</h2>
        ${funPic({ inside: F.top, lines: 0, label: `No funil: ${F.top.join(', ')}`, cls: 'fr-in' })}
        ${out.length ? `<p class="fr-out"><span>Ficam de fora:</span> ${out.map(p => `<span class="o">${esc(p)}</span>`).join('')}</p>` : ''}
        ${F.tiedNote ? `<p class="note">${F.tiedNote}</p>` : ''}${sameAnswer(F.ans)}
        ${sameAnswer(F.ans) ? `<button class="btn primary wide" data-act="restart">Responder outra vez</button><button class="btn wide" data-act="${next}">Continuar assim</button>` : cta}
        <details class="rule fr-fold" data-keep="why5"><summary>Porquê estes ${F.top.length}</summary>${closeNote(F.ans, F.top)}${this.cut()}
          <details class="rule rcw"><summary>As tuas ${F.ans.length} cartas</summary><div class="rcpt">${F.ans.map(x => `<details class="rc-d"><summary class="rc-l"><span>${esc(x.law.title)}</span><span class="rc-a a-${x.a}">${ANS_LABEL[x.a]}</span></summary>
            <div class="rc-x"><p class="fb-meta">${resultLine(x.law)}</p>${posGrid(x.law, F.top)}${srcOf(x.law)}</div></details>`).join('')}</div></details>
          ${ruleBox(RULE_SCORE + ' ' + POOL_RULE + (F.journey ? ' ' + ADAPT_RULE : ''))}</details></div>`;
    },
    /** The cut, said before the red lines: how many of the cards each party voted your way, and who is in (testers 10-12-2026: «PS fell out and the cut felt random»). */
    cut(): string {
      const ordered = rankOf(F.ans).filter(x => x.pct !== null), n = alike(UNITS[0]).n;
      if (!ordered.length) return '';
      return `<div class="cut"><p class="dec-next">Votaram como tu, em ${n} cartas</p><ol class="rank cut-l">${ordered.map(x => { const a = alike(x.p), inn = F.top.includes(x.p); return `<li class="${inn ? '' : 'out'}">${chip(x.p)}<span class="tr"><span style="width:${a.n ? Math.round(100 * a.x / a.n) : 0}%"></span></span><span class="v">${a.x} de ${a.n}</span></li>`; }).join('')}</ol></div>`;
    },
    lines(): string {
      const n = marked().length, max = maxLines(), order = F.mo.filter(id => F.marks[id]);
      const lineCard = (l: Law) => {
          const m = F.marks[l.id], full = n >= max && !m, side = m === 'F' ? 'must' : m === 'C' ? 'never' : '';
          return `<div class="lc ${m ? 'on ' + side : ''}">${m ? `<span class="rib">Linha ${order.indexOf(l.id) + 1}</span>` : ''}<span class="lth">${esc(shortTheme(l.theme))}${!inMine(l) ? ' · outro tema' : ''}</span>${lawHead(l, 'line')}${lawNotes(l)}
            <div class="lc-b"><button class="ob must ${m === 'F' ? 'on' : ''}" data-act="mark" data-arg="${esc(l.id)}|F" aria-pressed="${m === 'F'}" ${full ? 'disabled' : ''}>Tem de passar</button><button class="ob never ${m === 'C' ? 'on' : ''}" data-act="mark" data-arg="${esc(l.id)}|C" aria-pressed="${m === 'C'}" ${full ? 'disabled' : ''}>Não pode passar</button></div></div>`;
        };
      // B «O funil» (owner 11-12-2026: the screen must be simpler and move us on): the funnel with one red line per mark, one sentence, the cards.
      return `<div class="dec fr">${rounds(2)}<h2>Traça as tuas linhas vermelhas</h2>
        ${funPic({ inside: F.top, lines: n, label: `${n} ${n === 1 ? 'linha' : 'linhas'} no funil`, cls: 'small' })}
        <p class="fr-lead">Escolhe ${max === 3 ? '3' : `3 a ${max}`} leis. Cada uma é uma linha no funil: quem votou ao contrário fica para trás.${F.fromNote ? ' ' + F.fromNote : ''} <button class="link" data-act="skip-lines">Ou passa sem linhas</button></p>
        <div class="slots" aria-live="polite" aria-label="${n} de ${max} marcadas">${Array.from({ length: max }, (_, k) => `<span class="slot ${k < n ? 'f' : ''}">${k + 1}</span>`).join('')}</div>
        <div class="lgrid">${F.lines.slice(0, 5).map(lineCard).join('')}</div>${F.lines.length > 5 ? `<details class="rule more" data-keep="morelines"><summary>Mais ${F.lines.length - 5} leis</summary><div class="lgrid">${F.lines.slice(5).map(lineCard).join('')}</div></details>` : ''}
        <div class="ready fr-ready"><button class="btn primary wide" data-act="go-d2" ${n >= MIN_LINES ? '' : 'disabled'} aria-label="${n} de ${max} linhas">${n >= MIN_LINES ? `Ver quem passa · ${n} de ${max}` : `Marca mais ${MIN_LINES - n} (${n} de ${max})`}</button></div>${ruleBox(RULE_LINES)}</div>`;
    },
    d2(): string {
      loadLines();
      // Which line a party crossed, by its plain title (playtest 14-12-2026: «PS cruzou a tua linha» never said which).
      const crossedOn = (p: string): string => { const xs = marked().filter(l => scoring.crossedOn(F.marks[l.id], l, p)); return xs.length ? `cruzou «${esc(plain(xs[0]))}»${xs.length > 1 ? ` e mais ${xs.length - 1}` : ''}` : 'cruzou a tua linha'; };
      // B «O funil» (owner 11-12-2026: «Vão à final» had too much on it): the lines across the funnel, the parties they stopped stuck above them with
      // one red dot per line crossed, the finalists out of the spout. Nobody leaves by a line, only by points: the points table is one fold.
      const marks = marked().length, rows = F.top.map(p => ({ p, ...F.parts[p] })).sort((x, y) => (y.c + y.l) - (x.c + x.l)), stuck = F.top.filter(p => !F.fin.includes(p));
      const head = F.fin.length === 1 ? `Só ${esc(F.fin[0])} passa` : `${list(F.fin)} ${marks && !F.fin.some(q => crosses(q)) ? 'passam as tuas linhas' : 'vão à final'}`;
      const pts = `<div class="pts-t" role="table"><span role="row" class="h"><span></span><span>cartas</span>${marks ? '<span>linhas</span>' : ''}<span>total</span></span>${rows.map(r => `<span role="row" class="${F.fin.includes(r.p) ? '' : 'out'}">${chip(r.p)}<span>${signed(r.c)}</span>${marks ? `<span>${signed(r.l)}</span>` : ''}<b>${signed(r.c + r.l)}</b></span>`).join('')}</div>`;
      const perLine = marked().map(l => { const x = F.top.filter(p => scoring.crossedOn(F.marks[l.id], l, p));
        return `<div class="xrow"><span class="lt">${esc(plain(l))}</span><span><span class="mk ${F.marks[l.id] === 'F' ? 'must' : 'never'}">${F.marks[l.id] === 'F' ? 'Tem de passar' : 'Não pode passar'}</span> ${x.length ? `<b>−2</b> ${chips(x)}` : '· ninguém cruzou'}</span></div>`; }).join('');
      const nFinal = Math.max(5, F.fq.length);
      // Lines marked but none crossed (playtest 14-12-2026: the funnel then filtered nobody and said nothing).
      const none = marks && !F.top.some(q => crosses(q)) ? `<p class="pt-take">Ninguém cruzou as tuas linhas${stuck.length ? ': quem ficou no funil ficou atrás nas cartas' : ', passam todos'}.</p>` : '';
      return `<div class="dec fr">${rounds(3)}<h2>${head}</h2>${none}
        ${funPic({ inside: stuck, lines: marks, out: F.fin, label: `Vão à final: ${F.fin.join(', ')}${stuck.length ? `. Ficam no funil: ${stuck.join(', ')}` : ''}`, cls: 'pass' })}
        ${marks ? '<p class="fr-leg"><span><i class="rl"></i>uma linha tua</span><span>quem passa o funil vai à final</span></p>' : '<p class="fr-leg">Sem linhas: contam só as cartas.</p>'}
        ${stuck.length ? `<ul class="fr-stuck">${stuck.map(p => `<li>${chip(p)}${redDots(crosses(p))}<span>${S.SHOW_POINTS ? (crosses(p) ? `−${-scoring.linePenalty(markedLines(), p)}` : 'menos pontos nas cartas') : (crosses(p) ? crossedOn(p) : 'ficou atrás nas cartas')}</span></li>`).join('')}</ul>` : ''}
        <button class="btn primary wide fr-cta" data-act="go-final">${F.fin.length === 1 ? 'Ver o resultado' : `Ronda 3: a final<small>${list(F.fin)} · ${nFinal} cartas</small>`}</button>
        <details class="rule fr-fold" data-keep="pts2"><summary>${S.SHOW_POINTS ? 'Os pontos' : 'Regras'}</summary>${S.SHOW_POINTS ? perLine + pts : ''}${ruleBox(S.LINES_RULE + ' ' + RULE_LINES)}</details></div>`;
    },
    /** Journey: the front gate. Two cards of equal weight (alone, or two people on one phone); the primer link only when the visitor did not just come from the explainer. */
    door(): string {
      const fromExplainer = /\/explicador\//.test(document.referrer);
      return `<div class="scr gate">
    <div class="gate-h"><h1>${fromExplainer ? 'Já viste como funciona. Agora decide.' : 'Não sabes em quem votar?'}</h1>
    </div>
    <div class="gate-two">
      <button type="button" class="gate-card" data-act="go-start">${S.imanPic()}<span class="t"><span class="kick">Sozinho</span><b>O teu percurso</b><span>Do que queres mudar até um partido.</span><small>10 cartas · 15 min</small>
        <span class="gate-route"><em>Temas</em><em>Cartas</em><em>Funil</em><em>Linhas</em><em>Final</em><em>A tua prova</em></span><span class="btn primary">Começar sozinho</span></span></button>
      <button type="button" class="gate-card two" data-act="go-duo">${S.twoPic()}<span class="t"><span class="kick">A dois</span><b>Com alguém</b><span>As mesmas leis, à vez, num telemóvel. Vejam onde concordam.</span><small>8 cartas · 6 min</small>
        <span class="gate-route"><em>Nomes</em><em>8 cartas à vez</em><em>Onde concordam</em></span><span class="btn primary">Jogar a dois</span></span></button>
    </div>
    <div class="gate-foot">${fromExplainer ? '' : '<a class="primer" href="/explicador/"><span class="pk" aria-hidden="true">?</span><span class="t"><b>Antes: como funciona o Parlamento?</b><span>4 histórias curtas · 4 min</span></span><span class="go" aria-hidden="true">→</span></a>'}
    ${notRec}</div>
  </div>`;
    },
    /** Journey: before the result, the cards on which the party you ended with voted the opposite of you. Part of the proof. */
    disagree(): string {
      const fs = finalState(), who = fs.winner ? [fs.winner] : fs.leaders, ans = allAnswered();
      const blocks = who.map(p => {
        const rows = scoring.disagreements(p, ans).slice(0, 3);
        const body = rows.length
          ? rows.map(x => `<div class="rl"><span class="rl-t">«${esc(x.law.title.trim())}» · disseste <b>${ANS_LABEL[x.a]}</b></span>${posLine(x.law, [p])}${srcOf(x.law)}</div>`).join('')
          : `<p class="rep-t">Em todas as cartas a que respondeste, ${esc(p)} votou como tu ou absteve-se.</p>`;
        return `<section class="dis"><h2>Onde ${esc(p)} votou contra ti</h2>${body}</section>`;
      }).join('');
      return `<div class="dec"><p class="dec-k">Antes de teres a certeza</p>${blocks}
    <button class="btn primary wide" data-act="go-result">Ver a minha prova</button></div>`;
    },
    /** Journey: the proof block at the top of the result: who, in how many real laws they voted like you, what decided, where you differ. */
    prova(fs: ReturnType<typeof finalState>): string {
      const who = fs.winner ? [fs.winner] : fs.leaders, ans = allAnswered();
      const line = (p: string) => { const { n, m } = scoring.provaCounts(p, ans); return `Em <b>${n} leis reais</b> desta legislatura, ${esc(p)} votou como eu em <b>${m}</b>.`; };
      const marks = marked().map(l => `<li><span class="mk ${F.marks[l.id] === 'F' ? 'must' : 'never'}">${F.marks[l.id] === 'F' ? 'Tem de passar' : 'Não pode passar'}</span> <span class="lt clamp">${esc(l.title)}</span></li>`).join('');
      const goOn = (skip?: string) => finalistsWithout(skip);
      const decisive = marked().filter(l => { const w = goOn(l.id); return w.length !== F.fin.length || w.some(p => !F.fin.includes(p)); });
      // The one card that separated the winner from the runner-up most (biggest gap in points, newest first).
      const runnerUp = who.length === 1 && F.fin.length > 1 ? fs.sorted.map(([p]) => p).find(p => p !== who[0]) ?? null : null;
      const gap = (x: Answered, a: string, b: string) => Math.abs((pts(x.a, x.law.pos[a]) ?? 0) - (pts(x.a, x.law.pos[b]) ?? 0));
      const separator = runnerUp ? ans.filter(x => x.a !== 'skip' && has(x.law.pos[who[0]]) && has(x.law.pos[runnerUp]) && gap(x, who[0], runnerUp) > 0).sort((p, q) => gap(q, who[0], runnerUp) - gap(p, who[0], runnerUp) || byDate(p.law, q.law))[0] ?? null : null;
      const decided = [
        ...decisive.map(l => `<li><span class="lt clamp">${esc(l.title)}</span> <small>linha vermelha decisiva</small> ${srcOf(l)}</li>`),
        separator ? `<li><span class="lt clamp">${esc(separator.law.title)}</span> <small>separou ${esc(who[0])} de ${esc(runnerUp as string)}</small> ${srcOf(separator.law)}</li>` : ''
      ].filter(Boolean).join('');
      const dis = who.map(p => scoring.disagreements(p, ans).slice(0, 2).map(x => `<li><span class="lt clamp">${esc(x.law.title)}</span> <small>${esc(p)} votou ${POS_SHORT[posKey(x.law.pos[p])]}, eu disse ${ANS_LABEL[x.a]}</small></li>`).join('')).join('');
      const n = Math.max(...who.map(p => scoring.provaCounts(p, ans).n));
      return `<div class="prova"><p class="prova-k">A tua prova · Vota tu, Relator.pt · ${dateNum(TODAY)}</p>
    <div class="big-who">${who.map(p => `<span><i style="background:${colorOf(p)}"></i>${esc(p)}</span>`).join('')}</div>
    <p class="fullname">${who.map(p => esc(nameOf(p))).join(' · ')}</p>
    ${who.map(p => `<p class="prova-line">${line(p)}</p>`).join('')}
    ${(() => { const deps = deputiesLoaded(), dist = district(); if (!deps || !dist) return ''; const names = who.flatMap(p => deps.filter(x => x.party === p && x.district === dist).map(x => esc(x.name))); return names.length ? `<p class="prova-line">Os meus deputados (${esc(dist)}): ${names.join(', ')}.</p>` : ''; })()}
    ${marks ? `<h3>Linhas vermelhas</h3><ul class="prova-l">${marks}</ul>` : ''}
    ${decided ? `<h3>Decidiram</h3><ul class="prova-l">${decided}</ul>` : ''}
    ${dis ? `<h3>Onde discordámos</h3><ul class="prova-l">${dis}</ul>` : ''}
    <p class="prova-s">Solidez: ${n} leis. Com 20 tens mais certeza.${F.extra < 2 ? ' <button class="link" data-act="more-cards">Mais 10 cartas</button>' : ''}</p>
  </div>
  <p class="prova-dl"><button type="button" class="link" data-act="download">Descarregar as minhas respostas (JSON)</button> <small>Fica no teu aparelho: é o recibo das tuas respostas.</small> <a href="/vota-tu/registo" target="_blank" rel="noopener">Ver o meu registo →</a></p>`;
    },
    /**
     * Journey: «Os teus deputados», an optional closed fold under the proof (it never delays the result). The district stays in this
     * browser. The votes are recorded per parliamentary group, so what is shown is the party's recorded position on your cards.
     */
    deputies(fs: ReturnType<typeof finalState>): string {
      const who = fs.winner ? [fs.winner] : fs.leaders, dist = district(), deps = deputiesLoaded(), ans = allAnswered();
      let body: string;
      if (!deps) body = '<p class="muted">A carregar os deputados…</p>';
      else {
        const districts = [...new Set(deps.map(x => x.district))].sort((a, b) => a.localeCompare(b, 'pt'));
        const sel = `<label class="dsel">De que círculo és? <select data-act-change="district"><option value="">Não quero dizer</option>${districts.map(x => `<option ${x === dist ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>`;
        const blocks = dist ? who.map(p => {
          const here = deps.filter(x => x.party === p && x.district === dist);
          const names = here.length ? here.map(x => `<a href="/deputado/${esc(x.id)}" target="_blank" rel="noopener">${esc(x.name)}</a>`).join(', ') : `${esc(p)} não tem deputados eleitos por ${esc(dist)}.`;
          const rows = ans.filter(x => x.a !== 'skip' && has(x.law.pos[p])).slice(0, 5).map(x => `<div class="rl"><span class="rl-t">«${esc(x.law.title.trim())}»</span><span class="rl-m">${esc(p)} ${POS_SHORT[posKey(x.law.pos[p])]} · disseste <b>${ANS_LABEL[x.a]}</b></span>${x.law.note ? `<span class="lnote">${esc(x.law.note)}</span>` : ''}${srcOf(x.law)}</div>`).join('');
          return `<section class="dep-b"><h3>Os teus deputados de ${esc(p)} (${esc(dist)})</h3><p class="rep-t">${names}</p>${here.length ? `<p class="small muted">No registo oficial, a posição é do grupo parlamentar. Quando um deputado votou de forma diferente, a nota oficial diz.</p>${rows}` : ''}</section>`;
        }).join('') : '';
        body = `${sel}${blocks}<p class="small muted">O círculo fica só neste aparelho. Não é enviado.</p>`;
      }
      return `<details class="rule dep" data-keep="dep"><summary>Os teus deputados (opcional)</summary>${body}</details>`;
    },
    final(): string {
      const item = F.fq[F.i] as Law, ans = F.fans[F.i];
      const head = `<div class="q-top"><b>${F.sudden ? `Desempate · ${list(F.sudden.among)}` : `Carta ${F.fans.slice(0, F.i).filter(a => a !== 'skip').length + 1} de 5`}</b>${dots(Math.max(5, F.fq.length), F.i, F.rev)}</div>`;
      const say = ans === 'skip' ? 'Não sei: não conta.' : !S.SHOW_POINTS ? '' : (() => { const cs = F.fin.map(p => { const v = pointsWhy(item, p, ans as Ans); return v === null ? '' : `${chip(p)}<b>${esc(v.text)}</b>`; }).join(''); return cs ? `<span>Pontos:</span><span class="chips">${cs}</span>` : 'Sem pontos.'; })();
      const back = F.rev ? backFace(item, { a: ans as Ans }, say, F.fin, true) : '';
      return `<div class="swp">${S.OLD_BOARDS ? '' : this.live()}${head}${swipeCard(item, { rev: F.rev, justRev: F.justRev, back, other: !inMine(item), secret: true })}
        ${cardFoot({ rev: F.rev, next: 'Seguinte' })}</div>`;
    },
    /**
     * The Funil's own question, «Em quem nunca votarias?», answered under the result: every party in play that crossed a red line,
     * with the lines and how far it got, then the ones that crossed none. It looks at all the parties, not only the funnel's.
     */
    never(fs: ReturnType<typeof finalState>): string {
      const ls = marked();
      if (!ls.length) return '';
      const hit = (p: string) => ls.filter(l => scoring.crossedOn(F.marks[l.id], l, p));
      const where = (p: string) => p === fs.winner ? 'resultado' : F.fin.includes(p) ? 'na final' : F.top.includes(p) ? 'saiu nas linhas' : 'saiu nas cartas';
      const rows = UNITS.map(p => ({ p, x: hit(p) })), crossed = rows.filter(r => r.x.length).sort((a, b) => b.x.length - a.x.length);
      const clean = rows.filter(r => !r.x.length).map(r => r.p);
      const cleanIn = clean.filter(p => F.fin.includes(p)), cleanOut = clean.filter(p => !F.fin.includes(p));
      // One row per party: its chip, how many lines it crossed as red marks, where it ended; the lines themselves behind «Ver».
      const row = ({ p, x }: { p: string; x: Law[] }) => `<div class="rl"><span class="rl-t">${chip(p)} <span class="nc-x" aria-label="${x.length} ${x.length === 1 ? 'linha cruzada' : 'linhas cruzadas'}">${x.map(() => '<i></i>').join('')}</span> <small class="muted">${where(p)}</small></span>
        <details class="rule more" data-keep="nc-${esc(p)}"><summary>Ver</summary><ul class="prova-l">${x.map(l => `<li><span class="mk ${F.marks[l.id] === 'F' ? 'must' : 'never'}">${F.marks[l.id] === 'F' ? 'Tem de passar' : 'Não pode passar'}</span> votou ${F.marks[l.id] === 'F' ? 'contra' : 'a favor'} · <span class="lt clamp">${esc(l.title)}</span></li>`).join('')}</ul></details></div>`;
      return `<section class="nunca"><h3>Cruzaram as tuas linhas</h3>${crossed.length ? crossed.map(row).join('') : '<p class="rep-t">Ninguém.</p>'}
        ${cleanIn.length ? `<p class="rep-t">Nenhuma, na final: ${chips(cleanIn)}</p>` : ''}
        ${cleanOut.length ? `<p class="rep-t">Nenhuma, fora por pontos: ${chips(cleanOut)}</p>` : ''}</section>`;
    },
    /**
     * The result tells one story, top to bottom: who you ended with, then the three steps that got you there, each
     * with what decided it. Only the numbers that decided something are shown (no second percentage table), and every
     * confronto says why it gave a point or not, next to the finalists' official positions and the source.
     */
    /** Signature moment: the funnel's parties fall in, all but one are thrown out, the one left drops through the spout. */
    sigFunnel(w: string | null): string {
      const ps = [...new Set([...F.top, ...F.fin])].filter(p => p !== w).slice(0, 6);
      if (!w || !ps.length) return '';
      const all = [...ps.slice(0, Math.ceil(ps.length / 2)), w, ...ps.slice(Math.ceil(ps.length / 2))], n = all.length;
      const toks = all.map((p, k) => {
        const x = n === 1 ? .5 : .12 + .76 * k / (n - 1), side = x < .5 || (x === .5 && k % 2) ? -1 : 1;
        return `<span class="sig-fn-t ${p === w ? 'w' : ''}" style="--c:${colorOf(p)};left:${(100 * x).toFixed(1)}%;--mx:${Math.round((.5 - x) * 200)}px;--dx:${side * (150 + 30 * (k % 2))}px;--r:${side * 40}deg;--k:${k}"><b>${esc(p)}</b></span>`;
      }).join('');
      return S.sig('funil', 'sig-fn', `<span class="sig-k">As tuas linhas vermelhas</span><div class="sig-fnb"><span class="sig-cone"></span>${toks}</div>${S.sigWho([w])}<span class="sig-nm">Ficaram de fora: ${list(ps)}</span>`);
    },
    /** «Para onde foi cada partido»: per party of the funnel, the red line that cost it most, by its plain title (nothing when no line was marked). */
    gone(): string {
      const ms = marked();
      if (!ms.length || !F.top.length) return '';
      const rows = F.top.map(p => {
        const xs = ms.map(l => ({ l, s: scoring.crossShare(F.marks[l.id], l, p) })).filter(x => x.s > 0).sort((a, b) => b.s - a.s);
        const out = F.fin.includes(p) ? '' : ' · ficou de fora';
        return `<li>${chip(p)} ${xs.length ? `perdeu pontos em «${esc(plain(xs[0].l))}»${xs.length > 1 ? ` e mais ${xs.length - 1}` : ''}` : 'não cruzou nenhuma linha'}${out}</li>`;
      }).join('');
      return `<div class="gone"><p class="ex-h">Para onde foi cada partido</p><ul>${rows}</ul></div>`;
    },
    result(): string {
      loadLines();
      const fs = finalState(), sc = scoreOf(F.ans);
      const prova = F.journey ? this.prova(fs) : '';
      const finAns = F.fq.map((item, i) => ({ item, a: F.fans[i] })).filter(x => x.a !== undefined);
      const byScore = [...F.fin].sort((a, b) => fs.w[b] - fs.w[a]);
      const score = byScore.map(p => S.SHOW_POINTS ? `${esc(p)} ${signed(fs.w[p])}` : esc(p)).join(' · ');
      const pl = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
      const solo = F.fin.length === 1;
      const why = solo ? `Só ${esc(F.fin[0])} ficou no funil.`
        : fs.winner ? `${S.SHOW_POINTS ? `Ganhou com ${signed(fs.w[fs.winner])} pontos no total, mais ${fs.w[fs.winner] - (byScore[1] ? fs.w[byScore[1]] : 0)} do que ${esc(byScore[1] ?? '')}.` : `Ganhou a final, à frente de ${esc(byScore[1] ?? '')}.`}${fs.w[fs.winner] - (byScore[1] ? fs.w[byScore[1]] : 0) <= 3 ? ' Foi por pouco.' : ''}`
        : !F.fans.length ? `Votaram da mesma forma em todas as ${ALL.length} votações do jogo: não há nenhuma que os separe.`
        : 'Nem o desempate os separou: estás mesmo entre eles.';
      const cardsLine = (() => {
        const w = fs.winner; if (!w || !F.ans.some(x => x.a !== 'skip') || sc[w].pct === null) return '';
        const kw = scoring.fitKey(sc[w]), rank = UNITS.filter(p => scoring.fitKey(sc[p]) > kw).length + 1, tied = UNITS.filter(p => p !== w && scoring.fitKey(sc[p]) === kw).length;
        return ` Nas cartas teve ${sc[w].pct}% de acordo contigo (${rank}.º de ${UNITS.length} partidos${tied ? `, empatado com mais ${tied}` : ''}).`;
      })();
      // A red line is decisive when, without it, a different set of parties would have gone on.
      const goOn = (skip?: string) => finalistsWithout(skip);
      const decisive = marked().map(l => ({ l, w: goOn(l.id) })).filter(x => x.w.length !== F.fin.length || x.w.some(p => !F.fin.includes(p)));
      const topCards = F.ans.some(x => x.a !== 'skip') ? `<div class="res-cards"><span class="res-ck">Só pelas cartas</span>${[...rankOf(F.ans)].filter(x => x.pct !== null).filter((x, i, a) => i < 3 || scoring.fitKey(x) === scoring.fitKey(a[2])).map(x => `<span class="res-cr" style="--pc:${colorOf(x.p)}"><b>${esc(x.p)}</b><span class="res-bar"><i style="width:${x.pct}%"></i></span>${S.SHOW_POINTS ? `<b>${shownLine(x)}</b>` : ''}</span>`).join('')}</div>` : '';
      // The hero is the party and one tag; the score is the bars below, the long «why» sits in «Como chegaste aqui» (owner 10-12-2026: too much to read).
      const close = !!fs.winner && !!byScore[1] && fs.w[fs.winner] - fs.w[byScore[1]] <= 3;
      const decLine = decisive.length === 1 ? `Sem a linha ${F.mo.indexOf(decisive[0].l.id) + 1}, a final seria ${list(decisive[0].w)}.` : decisive.length ? `Sem a linha ${decisive.map(d => F.mo.indexOf(d.l.id) + 1).sort((a, b) => a - b).join(' ou a ')}, a final seria outra.` : '';
      const hero = `<div class="res-h" style="--pc:${fs.winner ? colorOf(fs.winner) : 'var(--yellow)'}">
        <span class="rep-k">${fs.winner ? `O teu resultado${close ? ' · por pouco' : ''}` : 'Final empatada'}</span>
        <div class="big-who">${(fs.winner ? [fs.winner] : fs.leaders).map(p => `<span><i style="background:${colorOf(p)}"></i>${esc(p)}</span>`).join('')}</div>
        <p class="fullname">${(fs.winner ? [fs.winner] : fs.leaders).map(p => esc(nameOf(p))).join(' · ')}</p>
        ${solo || !fs.winner || !F.fans.length ? `<p class="res-why">${why}</p>` : ''}${decLine ? `<p class="res-why">${decLine}</p>` : ''}</div>`;

      const step = (n: number, k: string, title: string, body: string) => `<section class="rp-s"><h3><span class="rp-n">${n}</span><span class="rp-k">${k}</span></h3><p class="rp-t">${title}</p>${body}</section>`;

      // 1 · Who fell into the funnel, and with what.
      const where = F.from ? esc(F.fromNote.replace(/<[^>]+>/g, '')) : `Em ${pl(F.ans.length, 'lei', 'leis')}${F.tk ? ' de ' + S.temaNames(F.tk) : ''}.`;
      const s1 = step(1, F.from === 'cartas' ? 'Da tua maioria' : F.from === 'cegas' ? 'Das tuas propostas' : 'Cartas', `Entraram no funil ${chips(F.top)}`,
        `<p class="rep-t">${where}${F.from ? '' : ' Entraram os ' + F.top.length + ' que mais votaram como tu.'}</p>${F.tiedNote ? `<p class="rep-t">${F.tiedNote}</p>` : ''}
        ${F.ans.length ? `<div class="rep-bars">${F.top.map(p => `<div class="ft-r" style="--pc:${colorOf(p)}"><span class="ft-p"><b>${esc(p)}</b></span><span class="ft-m"><span class="ft-bar"><i style="width:${sc[p].pct ?? 0}%"></i></span><b>${sc[p].pct === null ? '—' : sc[p].pct + '%'}</b></span></div>`).join('')}</div>${rankBox(F.ans, F.top)}` : ''}`);

      // 2 · Red lines: who crossed, who left.
      const t2 = !marked().length ? `Não marcaste nenhuma: contaram só as cartas. À final: ${chips(F.fin)}` : F.out.length ? `${F.out.length === 1 ? 'Ficou' : 'Ficaram'} de fora ${chips(F.out)}: menos pontos, cartas e linhas juntas` : 'Entraram todos na final.';
      const s2 = step(2, 'Linhas vermelhas', t2, marked().map(l => {
        const x = F.top.filter(p => scoring.crossedOn(F.marks[l.id], l, p));
        return `<div class="rl"><span class="rl-t">${esc(plain(l))}</span>${lawNotes(l)}<span class="rl-m"><span class="mk ${F.marks[l.id] === 'F' ? 'must' : 'never'}">${F.marks[l.id] === 'F' ? 'Tem de passar' : 'Não pode passar'}</span> · ${x.length ? `cruzaram: ${chips(x)}` : 'ninguém cruzou'}</span>${decisive.find(d => d.l.id === l.id) ? `<span class="rl-m"><b>Linha decisiva:</b> sem ela a final seria ${chips(decisive.find(d => d.l.id === l.id)!.w)}</span>` : ''}</div>`;
      }).join('') + (S.SHOW_POINTS ? `<p class="rep-t">Pontos de cada um: ${F.top.map(p => `${chip(p)} cartas <b>${signed(F.parts[p]?.c ?? 0)}</b> · linhas <b>${signed(F.parts[p]?.l ?? 0)}</b>`).join(' · ')}.</p>` : ''));

      // 3 · The final, confronto by confronto, with the running score and why each one counted or not.
      const run: Record<string, number> = Object.fromEntries(F.fin.map(p => [p, F.base[p] ?? 0]));
      const s3 = solo ? '' : step(3, 'Final', fs.winner ? `${chips([fs.winner])} ganhou: ${score}` : `Empate: ${score}`, finAns.map((x, i) => {
        const law = x.item as Law, a = x.a as Ans;
        const got = a === 'skip' ? [] : F.fin.map(p => [p, pointsWhy(law, p, a)] as const).filter(([, v]) => v !== null) as [string, { n: number; text: string }][];
        got.forEach(([p, v]) => { run[p] += v.n; });
        const res = a === 'skip' ? 'Não sei: não contou.' : `Pontos: ${got.map(([p, v]) => `<b>${esc(p)}</b> ${esc(v.text)}`).join(' · ')}`;
        return `<div class="rl won"><span class="rl-n">Carta ${i + 1} de ${finAns.length} · concordas?</span><span class="rl-t">«${esc(law.title.trim())}» · disseste <b>${ANS_LABEL[a]}</b></span>${a === 'skip' ? '' : `${posLine(law, F.fin)}${srcOf(law)}`}<span class="rl-m">${res}</span>${a === 'skip' || !S.SHOW_POINTS ? '' : `<span class="rl-sc">${F.fin.map(p => `${esc(p)} ${signed(run[p])}`).join(' · ')}</span>`}</div>`;
      }).join('') || '<p class="rep-t">Sem confrontos.</p>');

      // The short answer: the finalists as bars (final points, as a share of what was possible), or the funnel's card percentages when there was no final.
      // The short answer: each finalist's one total and where it came from (cartas, linhas, final), the bar scaled to the best total.
      const top = Math.max(1, ...byScore.map(p => Math.abs(fs.w[p])));
      const bars = solo ? '' : `<div class="rep-bars res-bars">${byScore.map(p => `<div class="ft-r" style="--pc:${colorOf(p)}"><span class="ft-p"><b>${esc(p)}</b></span><span class="ft-m"><span class="ft-bar"><i style="width:${Math.round(100 * Math.max(0, fs.w[p]) / top)}%"></i></span>${S.SHOW_POINTS ? `<b>${signed(fs.w[p])}</b>` : ''}</span>${S.SHOW_POINTS ? `<span class="rep-sub">cartas ${signed(F.parts[p]?.c ?? 0)} · linhas ${signed(F.parts[p]?.l ?? 0)} · final ${signed(fs.net[p])}</span>` : ''}</div>`).join('')}</div>`;
      const rival = solo && F.ans.length ? rankOf(F.ans).filter(x => x.pct !== null && x.p !== F.fin[0])[0]?.p : null;
      const sepTop = F.ans.length ? (!solo && byScore.length > 1 ? separating(F.ans, byScore[0], byScore[1]) : rival ? separating(F.ans, F.fin[0], rival) : '') : '';
      const ranOut = F.ranOut ? `<p class="note">Sem mais leis que separem ${list(F.fin)}: a final acabou aqui.</p>` : ''
      // The final stops early once no one can catch the leader (finalOver): say so, or «5 cartas» ending at 3 reads as broken (tester 11-12-2026).
      const early = !F.ranOut && !F.sudden && fs.winner && !solo && F.fans.length && realAnswers() < 5 ? `<p class="note">Decidido à ${realAnswers()}.ª carta: já ninguém apanhava ${esc(fs.winner)}.</p>` : '';
      const fold = `<details class="rule rep-fold" data-keep="how"><summary>Passo a passo</summary><div class="rep">${F.fans.length && fs.winner && !solo ? `<p class="rep-t">${why}${cardsLine}</p>${topCards}` : ''}${s1}${s2}${s3}</div></details>`;
      const wp = fs.winner ? F.parts[fs.winner] : null;
      const comp = wp && !solo ? ([['nas cartas', wp.c], ['nas linhas vermelhas', wp.l], ['na final', fs.net[fs.winner as string]]] as [string, number][]).sort((a, b) => b[1] - a[1])[0] : null;
      const pts2 = (p: string): number => (F.parts[p]?.c ?? 0) + (F.parts[p]?.l ?? 0);
      const nearOut = F.out.filter(p => F.parts[p]).sort((a, b) => pts2(b) - pts2(a))[0], floor = Math.min(...F.fin.map(pts2)), gapOut = nearOut ? floor - pts2(nearOut) : 0;
      // The bars already say each total and where it came from: the headline only adds a near miss.
      const outLine = nearOut && gapOut > 0 && gapOut <= 3 ? `<b>${esc(nearOut)}</b> ficou de fora por pouco.` : '';
      const aha = outLine;
      // Every party of the funnel in order, one short line each (playtest 14-12-2026: «only the winner, no 2nd or 3rd»): the finalists by their final total
      // (a tie shares the place), then those left in the funnel by their points; how many of your lines each crossed.
      // Whole lines here (an AD split is half a line in the points, one line in this list).
      // Which lines, by a short title (playtest 14-12-2026 r3: «cruzou 2 linhas», but which?).
      const lineTxt = (q: string): string => { const xs = marked().filter(l => scoring.crossedOn(F.marks[l.id], l, q)), n = xs.length, cut = (t: string) => t.length > 34 ? t.slice(0, 32).replace(/\s+\S*$/, '') + '…' : t;
        return n ? `cruzou ${n} ${n === 1 ? 'linha' : 'linhas'}: ${xs.map(l => `«${esc(cut(plain(l).trim()))}»`).join(', ')}` : marked().length ? 'não cruzou nenhuma linha' : ''; };
      const outs = F.out.filter(q => F.parts[q]).sort((a, b) => pts2(b) - pts2(a));
      const places: number[] = []; byScore.forEach((q, i) => places.push(i && fs.w[q] === fs.w[byScore[i - 1]] ? places[i - 1] : i + 1));
      // Playtest 14-12-2026 r2: «IL ganhou a final · cruzou 2 linhas» above «AD não cruzou nenhuma» read as if crossing wins: say what the order adds up.
      const rank = solo && !outs.length ? '' : `<ol class="fr-rank" aria-label="Todos, por ordem">${byScore.map((q, i) => `<li><small>${places[i]}.º</small>${chip(q)}<span>${[i === 0 && fs.winner ? 'ganhou a final' : solo ? '' : 'na final', lineTxt(q)].filter(Boolean).join(' · ')}</span></li>`).join('')}${outs.map(q => `<li class="out"><small>–</small>${chip(q)}<span>${['ficou no funil', lineTxt(q)].filter(Boolean).join(' · ')}</span></li>`).join('')}</ol>${marked().length ? '<p class="small muted fr-rank-n">Cada linha cruzada tira pontos; a ordem soma as cartas, as linhas e a final.</p>' : ''}`;
      // B «O funil» (owner 11-12-2026: the result was way too much text): the round strip, the winner, the funnel it fell out of, the links and
      // the buttons. The finalists' totals, who crossed which line and how you got here wait under «Mais».
      const pic = funPic({ inside: fs.winner ? [] : fs.leaders, lines: marked().length, win: fs.winner, label: fs.winner ? `Saiu do funil: ${fs.winner}` : `Empatados: ${fs.leaders.join(', ')}`, cls: 'small win' });
      return this.sigFunnel(fs.winner) + rounds(4) + endScreen({
        cls: 'res',
        sentence: hero,
        last: S.lastTime(F.journey ? 'percurso-funil' : 'funil', fs.winner ? [fs.winner] : fs.leaders, allAnswered().map(x => x.law)),
        aha: aha || undefined,
        picture: pic + rank,
        // «As tuas respostas» (owner 16-12-2026): every card and final answer, and on a tap who voted like you. Replaces «Porquê»; only the
        // two lines that explain a short final stay, above it.
        // An «Abstenho-me» scores nothing here (scoring.ts): it goes with «Não sei» to the line that does not count.
        report: S.report(allAnswered().filter(x => x.a !== 'skip' && x.a !== 'A').map(x => S.repRow(x)), allAnswered().filter(x => x.a === 'skip' || x.a === 'A').map(x => plain(x.law)), `${ranOut}${early}`, allAnswered().some(x => x.a === 'A') ? '«Não sei» e «Abstenho-me» não contam' : '«Não sei» não conta'),
        go: fs.winner ? [fs.winner, ...F.fin.filter(p => p !== fs.winner)] : F.fin,
        buttons: endButtons(null, 'restart'),
        more: `${bars}${F.journey ? '' : this.never(fs)}${prova}${F.journey ? this.deputies(fs) : ''}${F.journey && canInstall() ? '<p class="prova-dl"><button type="button" class="link" data-act="install">Guardar o Vota tu no telemóvel</button></p>' : ''}${this.gone()}${sepTop}${recap()}${fold}${notRec}`,
        rules: RULE_FINAL
      });
    },
    view(): string {
      resume();
      if (F.step !== 'result') S.sigArm('funil');
      const screens: Record<FStep, () => string> = { door: () => this.door(), disagree: () => this.disagree(), themes: () => this.themes(), swipe: () => this.swipe(), d1: () => this.d1(), lines: () => this.lines(), d2: () => this.d2(), final: () => this.final(), result: () => this.result() };
      // The entry is the shared template (strip, title, pickers, one Começar, one Regra): no funnel diagram and no «Recomeçar» on it.
      if (F.step === 'themes') return screens.themes() + toast();
      return bar(F.journey ? 'O teu percurso' : 'Linhas vermelhas', this.stepName(), F.journey ? 'Vota tu' : 'Jogos', F.step !== 'door') + (F.step === 'door' || F.step === 'd1' || F.step === 'lines' || F.step === 'd2' || F.step === 'result' || !S.OLD_BOARDS ? '' : this.funnel()) + `<div class="scr">${screens[F.step]()}</div>` + toast();
    },
    /** Maioria and Às cegas hand their parties over: a fresh Funil that starts at the red lines. */
    /** A link with a theme (?tema=…): a fresh Funil at its first step, that theme already chosen. */
    preset(pick: string): void { F = freshF(); S.presetTema(pick); S.track('start:funil'); },
    /** The front door: a fresh journey at its door screen. */
    startJourney(count = true): void { F = freshF(); F.journey = true; F.step = 'door'; if (count) S.track('start:percurso'); },
    atDoor(): boolean { return F.journey && F.step === 'door'; },
    /** A journey (or A dois) is under way: the hub offers to resume it. */
    inJourney(): boolean { return F.journey && F.step !== 'door'; },
    /** A plain Funil nobody has touched yet. */
    fresh(): boolean { return !F.journey && F.step === 'themes' && !F.themes.length && !F.ans.length; },
    isJourney(): boolean { return F.journey; },
    /** A plain Funil from its first step ("Jogar outra vez"). */
    restartPlain(): void { F = freshF(); S.track('start:' + gameName()); },
    begin(from: 'cartas' | 'cegas', init: { ans?: Answered[]; q: Law[]; top: string[] }, note: string): void {
      F = freshF(); takeTema(); F.from = from; if (init.ans) F.ans = init.ans; F.q = init.q; F.top = init.top;
      this.startLines(note);
    },
    startLines(note?: string): void {
      const u = usedF(), split = (l: Law) => !u.has(l.id) && F.top.some(p => l.pos[p] === 'F') && F.top.some(p => l.pos[p] === 'C');
      const full = (l: Law) => F.top.every(p => has(l.pos[p]));
      // Balanced on the funnel's parties only: each of them voted against about half of the 8, so «tem de passar» can cut a party that almost never votes against.
      // Only sharp laws (scoring.isSharp: at least 2 parties on each side, over the whole field), the sharpest of each pool first; a lopsided
      // law of the same themes only to reach MIN_LINES. Never a law from another theme (the owner, 18-12-2026).
      const mine = ALL.filter(inMine), out: Law[] = [];
      const sharpers = [(l: Law) => scoring.isSharper(l, UNITS), (l: Law) => scoring.isSharp(l, UNITS)];
      const fill = (from: Law[], pool: (l: Law) => boolean, n: number) => { if (out.length < n) out.push(...balanced(from.filter(l => !out.includes(l) && pool(l)), n - out.length, inMine, null, true, F.top)); };
      for (const pool of [(l: Law) => split(l) && full(l), split]) for (const sh of sharpers) fill(mine, l => sh(l) && pool(l), 8);
      fill(mine, l => !u.has(l.id), MIN_LINES);
      F.lines = out;
      S.markSeen(F.lines.map(l => l.id)); // shown, so the other games deal them last
      F.marks = {}; F.mo = []; F.fromNote = note || F.fromNote; F.step = 'lines';
    },
    afterSwipe(): void {
      const s = shortlist(F.ans);
      if (isTie(s) && (F.tbN ?? 0) < 2) {
        const u = usedF(), law = balanced(ALL.filter(l => inMine(l) && !u.has(l.id) && splits(l, s.tied)), 1, inMine)[0];
        if (law) { F.tb = { law, parties: s.tied, pct: s.pct }; F.tbN = (F.tbN ?? 0) + 1; F.q.push(law); F.i = F.q.length - 1; return; }
      }
      const s2 = shortlist(F.ans);
      F.top = [...s2.top, ...s2.tied];
      F.tiedNote = isTie(s2) ? `Empatados: ${list(s2.tied)}. Entram todos.` : F.tb && s2.tied.length > 1 ? `Empatados: ${list(s2.tied)}. Cabem todos.` : '';
      F.step = 'd1';
      record(F.ans, gameName());
    },
    act(a: string, arg: Arg): void {
      const before = F.step + F.i, stepBefore = F.step;
      switch (a) {
        case 'district': saveDistrict(String(arg ?? '')); break;
        case 'install': installEvt()?.prompt(); break;
        case 'download': downloadJson(); break;
        case 'go-d1': { // journey: no remaining card can change the funnel; the cards not dealt stay undealt
          if (!F.journey) break;
          const n = F.ans.length; F.q = F.q.slice(0, n); F.i = n; F.rev = false; F.justRev = false; F.tb = null; this.afterSwipe();
          break;
        }
        case 'go-duo': S.go('dois'); return;
        case 'go-swipe':
          if (!S.temaOn() || !S.fieldReady()) break;
          takeTema();
          F.q = F.journey ? dealCards(F.themes, 3, F.life, inMine) : S.temaDeal(F.tk, CARDS, (ok, m) => dealCards(F.themes, m, F.life, l => inMine(l) && ok(l))); /* «O mais importante» takes the biggest share */ F.cap = 10; F.r0 = 0; F.ans = []; F.i = 0; F.rev = false; F.tb = null; F.step = 'swipe'; break;
        case 'ans':
          if (F.rev) return; // once the votes are shown the answer is closed
          if (F.step === 'swipe') F.ans[F.i] = { law: F.q[F.i], a: arg as Ans };
          else if (F.step === 'final') F.fans[F.i] = arg as FinalAns;
          F.rev = true; F.justRev = true; break;
        case 'next':
          F.rev = false; F.justRev = false;
          if (F.step === 'swipe') {
            if (F.journey && F.i + 1 >= F.q.length && F.q.length < F.cap && !F.tb) { const c = nextCardNow(); if (c) F.q.push(c); }
            F.i++; if (F.i >= F.q.length) this.afterSwipe();
          }
          else if (F.step === 'final') {
            if (finalOver()) {
              const s = finalState().sorted, left = 5 - realAnswers();
              endFinal(!nextFinalItem(F.sudden ? F.sudden.among : F.fin) && s.length > 1 && !F.sudden && left > 0 && s[0][1] - s[1][1] <= left);
            } else {
              const item = nextFinalItem(F.sudden ? F.sudden.among : F.fin);
              if (item) { F.fq.push(item); F.i++; } else endFinal(true);
            }
          }
          break;
        case 'go-lines': this.startLines(); break;
        case 'mark': {
          const [id, k] = String(arg).split('|') as [string, 'F' | 'C'];
          if (F.marks[id] === k) { delete F.marks[id]; F.mo = F.mo.filter(x => x !== id); }
          else if (F.marks[id] || marked().length < maxLines()) { if (!F.marks[id]) F.mo = [...F.mo.filter(x => x !== id), id]; F.marks[id] = k; }
          break;
        }
        // «Passar sem linhas» (owner 11-12-2026): no red lines, the cards alone decide who goes to the final.
        case 'skip-lines': F.marks = {}; F.mo = []; this.act('go-d2', undefined); return;
        case 'go-d2': {
          const sc = scoreOf(F.ans);
          F.parts = Object.fromEntries(F.top.map(p => [p, { c: scoring.netOf(sc[p]), l: scoring.linePenalty(markedLines(), p) }]));
          F.base = Object.fromEntries(F.top.map(p => [p, F.parts[p].c + F.parts[p].l]));
          F.fin = scoring.topByTotal(F.top, F.base); F.out = F.top.filter(p => !F.fin.includes(p)); F.step = 'd2';
          break;
        }
        case 'go-final': {
          F.fq = []; F.fans = []; F.sudden = null;
          if (F.fin.length < 2) { endFinal(false); break; }
          const item = nextFinalItem(F.fin);
          if (!item) { endFinal(true); break; }
          F.fq.push(item); F.i = 0; F.rev = false; F.step = 'final'; break;
        }
        case 'restart': if (F.journey) { if (F.step !== 'door') { this.startJourney(); F.step = 'themes'; } } else this.restartPlain(); resetAnim(); break;
        case 'go-start': F.step = 'themes'; break;
        case 'go-result': F.step = 'result'; break;
        case 'more-cards': {
          if (!F.journey || F.extra >= 2) break;
          // Same adaptive loop as the first round: one card now, the next 9 chosen as you answer.
          const c = nextCardNow();
          if (!c) break;
          F.extra++; F.r0 = F.q.length; F.q.push(c); F.cap = F.r0 + 10; F.i = F.r0; F.rev = false; F.justRev = false; F.tb = null; F.step = 'swipe';
          break;
        }
      }
      if (F.step !== stepBefore) {
        S.track('step:' + F.step);
        if (F.step === 'result' && !F.finished) { F.finished = true; S.track('finish:' + gameName() + (F.journey ? bucket() : '')); }
      }
      save();
      render(before !== F.step + F.i);
    },
    /** Answers given so far in a running game (0 = nothing to lose). */
    ended: (): boolean => F.step === 'result',
    played(): number { return F.step === 'swipe' || F.step === 'd1' || F.step === 'lines' || F.step === 'd2' || F.step === 'final' ? F.ans.length + Object.keys(F.marks).length + F.fans.length : 0; },
    after(): void { if (F.step === 'swipe' || F.step === 'final') { if (!flipIn(F)) bindSwipe(v => this.act('ans', v)); } }
  };

  return Funil;
}
