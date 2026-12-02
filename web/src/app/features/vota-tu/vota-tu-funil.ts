import * as vida from './vida';
import { Law } from './vota-tu-data';
import { Ans, Answered, Arg, FinalAns, FinalItem, Tb, has, isPair, lawsOf } from './vota-tu-types';
import { Game, Shared } from './vota-tu-shared';
import * as scoring from './scoring';
import type { Line, Mark } from './scoring';
import { signed } from './percurso-pontos';

/* Game 1 · Funil: from what worries you to one party (cards, red lines, a final of locked cards). */
export function createFunil(S: Shared): Game & { gameName(): string; startJourney(count?: boolean): void; restartPlain(): void; isJourney(): boolean; atDoor(): boolean; inJourney(): boolean; fresh(): boolean; begin(from: 'cartas' | 'cegas', init: { ans?: Answered[]; q: Law[]; top: string[] }, note: string): void; startLines(note?: string): void; preset(pick: string): void } {
  const { pointsWhy, endScreen, endButtons, shownLine, UNITS, nameOf, colorOf, PICKS, inPicks, pickLabel, ALL, byDate, TODAY, neutralMap, POOL_RULE, balanced, dealCards, pts, scoreOf, rankOf, shortlist, isTie, RULE_SCORE, countsLine, esc, dt, chip, chips, list, themeLabel, shortTheme, posGrid, lawNotes, separating, posLine, recap, srcOf, notRec, dots, ANS_LABEL, POS_SHORT, posKey, record, district, saveDistrict, deputiesLoaded, ADAPT_RULE, LIFE, nextCard, resultLine, ruleBox, rankBox, resetAnim, TITLE_CLAMP, lawHead, swipeCard, swipeButtons, bindSwipe, flipIn, backFace, saveCad, sameAnswer, closeNote, splits, bar, toast, render } = S;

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
  }
  const RULE_LINES = 'Aparecem 8 leis que dividiram os partidos do teu funil. Marcas 3 linhas (até 5 quando entram mais de 4 partidos), cada uma como «tem de passar» ou «não pode passar»; nunca menos de 3, para uma só linha não decidir o funil. ' + S.LINES_RULE + ' Abstenção, ausência ou falta de posição no registo da votação não cruzam. À final vão os 3 com mais pontos (os empatados com o 3.º também).';
  const RULE_FINAL = 'Só leis em que os finalistas votaram de forma diferente: primeiro dos teus temas e de autores ainda não usados, e dentro de cada grupo as que mais os dividem; nunca duas do mesmo tema e dia. Respondes a cada carta sem veres os votos e a resposta fica fechada. Depois cada finalista ganha 1 ponto se votou como tu, perde 1 se votou ao contrário, fica a 0 se se absteve, 3 vezes isso se foi quem propôs a lei (a regra de todos os jogos e do Percurso). Os pontos somam-se aos que trazia das cartas e das linhas: ganha quem tiver mais no total. «Abstenho-me» e «Não sei» não contam. São até 5 cartas: acaba antes se já ninguém pode apanhar o primeiro. Se houver empate, até 2 cartas de desempate entre os empatados; se continuar, fica empate. Se acabarem as leis que os separam, a final acaba aí e o ecrã diz.';
  const freshF = (): FState => ({ step: 'themes', themes: [], q: [], i: 0, ans: [], rev: false, justRev: false, tb: null, top: [], tiedNote: '', base: {}, parts: {}, lines: [], marks: {}, fin: [], out: [], fq: [], fans: [], sudden: null, from: null, fromNote: '', nc: neutralMap(), mo: [], journey: false, extra: 0, life: [], byTheme: false, cap: 10, r0: 0, t0: Date.now() });
  let F = freshF();
  /* ---------- Save (this tab only): a reload or a trip to the hub keeps the game, as Diz e faz does (panel round 2: «Back» wiped it) ---------- */
  const SAVE_KEY = 'relator.votaTu.funil', SAVE_V = 1;
  let tried = false;
  const lawById = new Map(ALL.map(l => [l.id, l]));
  function save(): void {
    try {
      if (F.step === 'door' || F.step === 'themes' || F.step === 'result' || F.step === 'disagree') { sessionStorage.removeItem(SAVE_KEY); return; }
      sessionStorage.setItem(SAVE_KEY, JSON.stringify({ v: SAVE_V, F }, (_k, v) => v && typeof v === 'object' && 'iniId' in v && 'pos' in v && typeof v.id === 'string' ? { __law: v.id } : v));
    } catch { /* no storage: the game still runs */ }
  }
  function resume(): void {
    if (tried) return; tried = true;
    if (F.step !== 'themes' || F.themes.length || F.ans.length || F.from || F.journey) return;
    try {
      const raw = sessionStorage.getItem(SAVE_KEY); if (!raw) return;
      let missing = false;
      const s = JSON.parse(raw, (_k, v) => { if (v && typeof v === 'object' && '__law' in v) { const l = lawById.get(v.__law); if (!l) missing = true; return l; } return v; }) as { v: number; F: FState } | null;
      if (!s || s.v !== SAVE_V || missing || !s.F || !['swipe', 'd1', 'lines', 'd2', 'final'].includes(s.F.step) || !Array.isArray(s.F.top) || !s.F.top.every(p => UNITS.includes(p))) { sessionStorage.removeItem(SAVE_KEY); return; }
      F = { ...freshF(), ...s.F, rev: false, justRev: false };
    } catch { /* unreadable: start from the beginning */ }
  }
  /** `F.themes` holds pick keys (vota-tu-shared.ts): a theme ('social') or one of its sub-themes ('social:saude'), one per theme, up to 3. */
  // A law TAGGED with a picked life card (its title, vida.ts) is yours even from another committee: the housing-credit bill under «Casa» said «De outro tema» (panel, 2026-11-23).
  const inMine = (l: Law) => !F.themes.length || inPicks(F.themes, l) || (F.life.length > 0 && vida.cardsOfTitle(F.life, l.title).length > 0);
  const themeOfPick = (pick: string): string => pick.split(':')[0];
  const usedF = () => new Set([...F.q, ...F.lines, ...F.fq.flatMap(lawsOf)].map(l => l.id));
  const marked = () => F.lines.filter(l => F.marks[l.id]);
  /** Fewer than 3 lines would let one tap decide the funnel. */
  const MIN_LINES = 3;
  const maxLines = () => F.top.length > 4 ? 5 : 3;
  /** The marked red lines as the scoring module reads them (not `lines`: the Funil object already has a `lines()` screen). */
  const markedLines = (): Line[] => marked().map(l => ({ law: l, mark: F.marks[l.id] as Mark }));
  const crosses = (p: string) => scoring.crosses(markedLines(), p);
  const finalState = () => scoring.finalTotals(F.fin, F.fq, F.fans, S.authorOf, F.base);
  /** Who would go to the final if one red line were not marked (`skip`): the top 3 by points, cards plus lines. */
  const finalistsWithout = (skip?: string): string[] => { const sc = scoreOf(F.ans); return scoring.topByTotal(F.top, Object.fromEntries(F.top.map(p => [p, scoring.netOf(sc[p]) + scoring.linePenalty(markedLines(), p, skip)]))); };
  /**
   * The next law of the final: one that splits the finalists, your themes and new authors first (no near-duplicates), and inside the first
   * tier that has any, the one that keeps each FINALIST for in about half of the final and against in the other half. Was «the one that
   * splits them most»: a finalist that almost never votes against (JPP) then won every final on «concordo» (round 1 of the panel, 3 of 3).
   */
  function nextFinalItem(parties: string[]): FinalItem | null {
    const u = usedF(), played = F.fq.flatMap(lawsOf), usedAuth = new Set(played.map(l => l.auth)), twin = (l: Law) => played.some(x => x.theme === l.theme && x.date === l.date);
    const c = scoring.unseenFirst(ALL.filter(l => !u.has(l.id) && !twin(l) && splits(l, parties)), S.SEEN, 1).sort(byDate);
    const tiers: ((l: Law) => boolean)[] = [l => inMine(l) && !usedAuth.has(l.auth), l => !usedAuth.has(l.auth), l => inMine(l), () => true];
    for (const t of tiers) { const pick = scoring.mostBalancing(c.filter(t), played, S.CANDS, parties); if (pick) return pick; }
    return null;
  }
  /** Every card the player answered: the card round plus the single laws of the final (a pair card holds no answer). */
  const allAnswered = (): Answered[] => [...F.ans, ...F.fq.flatMap((it, i) => { const a = F.fans[i]; return !isPair(it) && (a === 'F' || a === 'A' || a === 'C' || a === 'skip') ? [{ law: it, a } as Answered] : []; })];
  /** The parties closest to you right now (the funnel's five plus ties); everyone while fewer than two parties have a score. */
  const closeNow = (): string[] => { const s = shortlist(F.ans), c = [...s.top, ...s.tied]; return c.length < 2 ? [...UNITS] : c; };
  const nextCardNow = (): Law | null => nextCard({ themes: F.themes, used: usedF(), played: F.q, close: closeNow(), want: F.q.length % 2 === 0 ? 'Rejeitado' : 'Aprovado', life: F.life });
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
    if (lead - second > left * 2 * scoring.AUTHOR_WEIGHT) return true; // a card moves two finalists apart by at most 2 points, 2 × AUTHOR_WEIGHT when one wrote it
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
      const box = (p: string): 0 | 1 | 2 => st >= 2 && F.fin.includes(p) ? 2 : st >= 1 && F.top.includes(p) ? 1 : 0;
      // During the card round the counters move: a party that can no longer reach the funnel with the cards left greys out (it is only said when it is certain).
      const gone = st === 0 && F.step === 'swipe' && F.ans.length >= 3 ? new Set(scoring.outOfReach(UNITS, F.ans, Math.max(0, Math.max(F.cap, F.q.length) - F.ans.length))) : new Set<string>();
      const isOut = (p: string) => (st >= 1 && box(p) === 0) || (st >= 2 && box(p) === 1) || gone.has(p);
      const tok = (p: string) => {
        let cls = isOut(p) ? 'out' : '';
        if (winner === p) cls = 'win'; else if (st === 3 && winner && box(p) === 2) cls = 'lose';
        if (last && last.a !== 'skip' && last.law.pos[p] === last.a) cls += ' pulse';
        if (F.step === 'swipe' && F.tb && F.tb.parties.includes(p)) cls += ' tied';
        const cr = (F.step === 'd2' || (st >= 2 && box(p) === 1)) && F.top.includes(p) ? crosses(p) : 0;
        const cost = cr ? scoring.W_LINE * cr : 0;
        return `<span class="tok ${p.length > 4 ? 'long' : ''} ${cls}" data-fk="t${esc(p)}" style="--c:${colorOf(p)};--nc:${F.nc[p]}" ${blind ? '' : `title="${esc(nameOf(p))}"`}>
          <b>${blind ? '' : esc(p)}</b>${cr ? `<em class="${F.step === 'd2' ? 'hit' : ''}">${signed(-cost)}</em>` : ''}</span>`;
      };
      const col = (k: 0 | 1 | 2, title: string) => {
        const ps = UNITS.filter(p => box(p) === k), n = ps.filter(p => !isOut(p)).length;
        return `<div class="col ${k === 2 ? 'fin' : ''} ${ps.length ? '' : 'empty'}"><h4><span>${title}</span><b>${k === 0 && st >= 1 || k === 1 && st >= 2 ? ps.length : n}</b></h4><div class="cc">${ps.map(tok).join('')}</div></div>`;
      };
      const answered = F.ans.filter(x => x.a !== 'skip').length;
      const legend = marked().length ? ' <span class="muted">· −3 por cada linha vermelha cruzada</span>' : '';
      const cap = ({
        themes: '',
        swipe: F.tb ? `<b>Carta de desempate</b> · ${F.tb.parties.length} partidos empatados` : answered >= 1 ? 'Cartas · acendem as cores que votaram como tu.' : 'Cartas · <b>decidem quem entra no funil</b>',
        d1: '',
        lines: 'Linhas vermelhas · <b>cada uma custa 3 pontos a quem votou ao contrário</b>',
        d2: F.fin.length === 1 ? `<b>Sem final:</b> só ficou ${esc(F.fin[0])}${legend}` : (F.fin.length > 3 ? `<b>Os últimos ${F.fin.length}:</b> ${list(F.fin)}` : `<b>A tua final:</b> ${list(F.fin)}`) + legend,
        final: fs ? `Final · ${F.fin.map(p => `<b>${esc(p)} ${signed(fs.w[p])}</b>`).join(' · ')}${F.sudden ? ' · desempate' : ''}` : '',
        result: winner ? `<b>Resultado: ${esc(winner)}</b>` : '<b>Final empatada</b>'
      } as Record<FStep, string>)[F.step];
      // One plain sentence on what this stage is doing, above the boxes.
      const what = ['', 'Os pontos das cartas e das linhas decidem quem chega à final.', F.fin.length === 1 ? 'Só um partido ficou no funil.' : 'Na final, à melhor de 5, as tuas respostas decidem com quem ficas.', 'O teu resultado.'][st];
      return `<div class="funnel"><p class="fhead"><b>O teu funil</b>${what ? `<span>${what}</span>` : ''}</p><div class="stg ${blind ? 'blind' : ''}">${col(0, st === 0 ? 'À espera' : 'Ficaram de fora')}<span class="arr" aria-hidden="true">→</span>${col(1, st >= 2 ? 'Menos pontos' : 'No funil')}<span class="arr" aria-hidden="true">→</span>${col(2, st === 3 ? 'Resultado' : 'Final')}</div>${cap ? `<p class="fcap">${cap}</p>` : ''}</div>`;
    },
    themes(): string {
      const N = F.journey ? 10 : 8;
      const q = F.themes.length ? dealCards(F.themes, N, F.life) : [];
      const outside = q.filter(l => !inPicks(F.themes, l)).length;
      const at = (key: string) => F.themes.findIndex(p => themeOfPick(p) === key);
      // Under each chosen theme with more than one sub-theme: "Tudo" or one sub-theme, to narrow it.
      const narrow = PICKS.filter(t => at(t.key) >= 0 && t.subs.length).map(t => {
        const cur = F.themes[at(t.key)], b = (key: string, label: string, color: string | null, n: number) =>
          `<button type="button" class="${cur === key ? 'on' : ''}" data-act="sub" data-arg="${esc(key)}" aria-pressed="${cur === key}" ${n ? '' : 'disabled'}>${color ? `<i style="background:${esc(color)}"></i>` : ''}${esc(label)} <b>${n}</b></button>`;
        return `<div class="choice tsubs" role="group" aria-label="${esc(t.label)}"><span class="choice-label">${esc(t.label)}:</span>${b(t.key, 'Tudo', null, t.count)}${t.subs.map(s => b(s.key, s.label, s.color, s.count)).join('')}</div>`;
      }).join('');
      const ready = `<div class="ready"><p>${!F.themes.length ? 'Escolhe pelo menos um.' : `<b>${F.journey ? 'Até 10 cartas' : '8 cartas'}</b>, ${F.journey ? 'aprovadas e rejeitadas à vez' : 'metade aprovadas, metade rejeitadas'}.${outside ? ` <b>${outside === 1 ? '1 vem de outro tema' : outside + ' vêm de outros temas'}</b>, marcada${outside === 1 ? '' : 's'}.` : ''}`}</p>
          <button class="btn primary wide" data-act="go-swipe" ${F.themes.length && S.fieldReady() ? '' : 'disabled'}>Começar</button></div>`;
      const field = S.fieldPicker();
      if (!F.byTheme) return `${field}<div class="intro"><h2>O que queres mudar?</h2><p>Escolhe <b>até ${vida.MAX_VIDA}</b> <span class="tcount">${F.life.length} de ${vida.MAX_VIDA}</span></p></div>
        ${S.lifePicker(F.life, { themeAct: 'by-theme' })}${ready}`;
      return `${field}<div class="intro"><h2>O que queres mudar?</h2>
        <p>Escolhe <b>até 3 temas</b> <span class="tcount">${F.themes.length} de 3</span></p>
        <details class="rule"><summary>O que é um tema?</summary><p>Cada tema junta as comissões do Parlamento que tratam desse assunto (os mesmos seis temas de todo o site). As tuas ${N} cartas são leis reais desses temas.</p></details></div>
        <div class="tiles" role="group" aria-label="Temas">${PICKS.map(t => {
          const k = at(t.key), on = k >= 0;
          return `<button type="button" class="tile" data-act="theme" data-arg="${esc(t.key)}" aria-pressed="${on}" ${!on && (F.themes.length >= 3 || !t.count) ? 'disabled' : ''}><span class="tname">${on ? `<em class="tnum">${k + 1}</em>` : `<i class="tsq" style="background:${esc(t.color)}"></i>`}${esc(t.label)}</span><small class="n">${t.count} leis</small></button>`;
        }).join('')}</div>${narrow}<button type="button" class="link vida-alt" data-act="by-life">← A tua vida</button>
        ${ready}`;
    },
    swipe(): string {
      const law = F.q[F.i], a = F.ans[F.i];
      const isTb = F.tb && F.i === F.q.length - 1 && F.tb.law === law;
      const back = F.rev ? backFace(law, a) : '';
      // The journey deals adaptively: the round is `cap` cards long (plus tie-break cards) and the next card is chosen as you go.
      const total = F.journey ? Math.max(F.cap, F.q.length) - F.r0 : F.q.length;
      const more = F.journey && F.q.length < F.cap && !F.tb, last = F.i + 1 >= F.q.length && !more;
      return `<div class="swp">${isTb && F.tb ? `<p class="tb-k">Carta de desempate</p><p class="small muted">${F.tb.parties.length} candidaturas empatadas no último lugar do funil (${F.tb.pct}%): esta lei separa-as. Conta como as outras.</p>` : ''}
        <div class="q-top"><b>${F.i + 1 - F.r0} de ${total}</b>${dots(total, F.i - F.r0, F.rev)}</div>${this.liveDots()}${F.journey ? this.certainty() : ''}
        ${swipeCard(law, { rev: F.rev, justRev: F.justRev, back, last, other: !inMine(law), why: F.life })}
        ${F.rev ? `<button class="btn primary wide" data-act="next">${last ? 'Ver quem entrou no funil' : 'Próxima carta'}</button>` : `${swipeButtons()}<div class="ans-row"><button class="link" data-act="ans" data-arg="skip">Não sei</button></div>`}</div>`;
    },
    /**
     * Journey: one plain sentence under the dot strip, from the answers so far. It never names a party (round 1 is blind). When the
     * remaining cards can no longer change who enters the funnel (scoring.fieldLocked), it offers to go on.
     */
    /** The dots move during the card round (plan §13): one neutral dot per candidacy, higher and to the right the closer it is so far; never a name. */
    liveDots(): string {
      if (F.ans.filter(x => x.a !== 'skip').length < 1) return '';
      const sc = scoreOf(F.ans), order = [...UNITS].sort((a, b) => (sc[a].pct ?? -1) - (sc[b].pct ?? -1));
      return `<div class="fn-live" aria-hidden="true">${order.map((p, i) => `<i ${S.anim('fl' + p, { left: (6 + 88 * i / Math.max(1, order.length - 1)).toFixed(1) + '%', bottom: (4 + (sc[p].pct ?? 50) * 0.7).toFixed(0) + '%' })}></i>`).join('')}<span class="fl-a">mais longe</span><span class="fl-b">mais perto</span></div>`;
    },
    certainty(): string {
      if (F.ans.filter(x => x.a !== 'skip').length < 2) return '<p class="cert">Responde a mais cartas para veres quem se aproxima.</p>';
      const left = Math.max(0, Math.max(F.cap, F.q.length) - F.ans.length), locked = left > 0 && scoring.fieldLocked(UNITS, F.ans, left);
      const txt = !left ? 'Já nada muda nesta ronda.' : locked ? 'Os 5 do funil já não mudam.' : `${left} ${left === 1 ? 'carta pode' : 'cartas podem'} ainda mudar quem entra no funil.`;
      return `<p class="cert">${txt}${locked ? ' <button type="button" class="link" data-act="go-d1">Saltar para o funil</button>' : ''}</p>`;
    },
    d1(): string {
      if (!F.top.length) return `<div class="dec"><h2>Nada para contar</h2><p class="muted">Respondeste «não sei» a todas.</p><button class="btn primary" data-act="restart">Recomeçar</button></div>`;
      // Wide screens: result left, receipt right (always open). Phones: the receipt is a tap. Its totals repeated the table, so they are gone.
      const wide = window.matchMedia('(min-width: 760px)').matches;
      // After "Mais 10 cartas" the red lines already marked are kept: straight to who crossed them.
      const again = F.journey && F.extra > 0 && marked().length >= MIN_LINES;
      const next = again ? 'go-d2' : 'go-lines';
      return `<div class="dgrid"><div class="dec"><p class="dec-k">Isto decidiu</p><h2>Os teus ${F.top.length} entraram no funil</h2>
        ${F.tiedNote ? `<p class="note">${F.tiedNote}</p>` : ''}${sameAnswer(F.ans)}${closeNote(F.ans, F.top)}
        ${countsLine(F.ans, F.top)}
        ${sameAnswer(F.ans) ? `<button class="btn primary wide" data-act="restart">Responder outra vez</button><button class="btn wide" data-act="${next}">Continuar assim mesmo: ${again ? 'ver quem cruzou as minhas linhas' : 'escolher as linhas vermelhas'}</button>` : `<button class="btn primary wide" data-act="${next}">${again ? 'Ver quem cruzou as minhas linhas' : 'Escolher as linhas vermelhas'}</button>`}${rankBox(F.ans, F.top)}${ruleBox(RULE_SCORE + ' ' + POOL_RULE + (F.journey ? ' ' + ADAPT_RULE : ''))}</div>
        <details class="rule rcw" ${wide ? 'open' : ''}><summary>As tuas ${F.ans.length} cartas</summary>
        <div class="rcpt"><div class="rc-h"><b>As tuas cartas</b><span>Relator.pt · ${dt(TODAY)}</span></div><p class="rc-tip">Toca numa carta para a rever.</p>
          ${F.ans.map(x => `<details class="rc-d"><summary class="rc-l"><span>${esc(x.law.title)}</span><span class="rc-a a-${x.a}">${ANS_LABEL[x.a]}</span></summary>
            <div class="rc-x"><p class="rc-full">${esc(x.law.title)}</p><p class="fb-meta">${resultLine(x.law)}</p>${posGrid(x.law, F.top)}${srcOf(x.law)}</div></details>`).join('')}
          <div class="rc-f"><span>2 pontos se igual, 1 se abstenção</span></div></div></details></div>`;
    },
    lines(): string {
      const n = marked().length, max = maxLines(), order = F.mo.filter(id => F.marks[id]);
      const lineCard = (l: Law) => {
          const m = F.marks[l.id], full = n >= max && !m, side = m === 'F' ? 'must' : m === 'C' ? 'never' : '';
          return `<div class="lc ${m ? 'on ' + side : ''}">${m ? `<span class="rib">Linha vermelha ${order.indexOf(l.id) + 1} · ${m === 'F' ? 'tem de passar' : 'não pode passar'}</span>` : ''}<span class="lth">${themeLabel(l.theme)}${!inMine(l) ? ' · de outro tema' : ''}</span>${lawHead(l, 'line')}${lawNotes(l)}
            <div class="lc-b"><button class="ob must ${m === 'F' ? 'on' : ''}" data-act="mark" data-arg="${esc(l.id)}|F" aria-pressed="${m === 'F'}" ${full ? 'disabled' : ''}>Tem de passar</button><button class="ob never ${m === 'C' ? 'on' : ''}" data-act="mark" data-arg="${esc(l.id)}|C" aria-pressed="${m === 'C'}" ${full ? 'disabled' : ''}>Não pode passar</button></div></div>`;
        };
            return `<div class="dec"><h2 style="font-size:23px">O que é inegociável para ti?</h2>
        <p class="muted small">Marca ${max === 3 ? '3' : `3 a ${max}`}. ${F.fromNote || ''} Só cruza quem votou ao contrário.</p>
        <div class="slots" aria-live="polite">${Array.from({ length: max }, (_, k) => `<span class="slot ${k < n ? 'f' : ''}">${k + 1}</span>`).join('')}<span>${n} de ${max} marcadas</span></div>
        <div class="lgrid">${F.lines.slice(0, 5).map(lineCard).join('')}</div>${F.lines.length > 5 ? `<details class="rule more" data-keep="morelines"><summary>Mais ${F.lines.length - 5} leis (opcional)</summary><div class="lgrid">${F.lines.slice(5).map(lineCard).join('')}</div></details>` : ''}
        <div class="ready"><p><b>${n} de ${max}</b> marcadas${n < MIN_LINES ? `: marca pelo menos ${MIN_LINES} para as linhas pesarem` : ''}.</p><button class="btn primary wide" data-act="go-d2" ${n >= MIN_LINES ? '' : 'disabled'}>Ver quem cruzou</button></div>${ruleBox(RULE_LINES)}</div>`;
    },
    d2(): string {
      // Say exactly what happened: nobody leaves by a line, only by points. The three with the most go on; the rows show where each one's points came from.
      const marks = marked().length, rows = F.top.map(p => ({ p, ...F.parts[p] })).sort((x, y) => (y.c + y.l) - (x.c + x.l));
      const head = F.fin.length === 1 ? `Só ${esc(F.fin[0])} ficou no funil` : `Vão à final ${list(F.fin)}`;
      const why = !marks ? 'Não marcaste nenhuma linha: contam só as cartas.' : F.out.length ? `${list(F.out)} ${F.out.length === 1 ? 'fica' : 'ficam'} de fora: ${F.out.length === 1 ? 'tem' : 'têm'} menos pontos.` : 'Entraram todos na final.';
      const next = F.fin.length === 1 ? 'Vês o resultado e como lá chegaste.' : `<b>A seguir:</b> a final entre ${list(F.fin)}: cartas só com leis em que votaram de forma diferente. Respondes primeiro; os votos só aparecem depois. Os pontos da final somam-se a estes.`;
      return `<div class="dec"><p class="dec-k">Isto decidiu</p><h2>${head}</h2>
        <div>${marked().map(l => {
          const x = F.top.filter(p => scoring.crossedOn(F.marks[l.id], l, p));
          return `<div class="xrow"><span class="lt">${esc(l.title)}</span>${lawNotes(l)}<span><span class="mk ${F.marks[l.id] === 'F' ? 'must' : 'never'}">${F.marks[l.id] === 'F' ? 'Tem de passar' : 'Não pode passar'}</span> · ${x.length ? `custou 3 pontos a: ${chips(x)}` : 'ninguém cruzou'}</span></div>`;
        }).join('')}</div>
        <div class="xrow"><span class="lt">Pontos de cada um</span>${rows.map(r => `<span>${chip(r.p)} cartas <b>${signed(r.c)}</b>${marks ? ` · linhas <b>${signed(r.l)}</b>` : ''} = <b>${signed(r.c + r.l)}</b>${F.fin.includes(r.p) ? '' : ' · fora'}</span>`).join('')}</div>
        <p class="dec-next">${why} ${next}</p>
        <button class="btn primary wide" data-act="go-final">${F.fin.length === 1 ? 'Ver o resultado' : 'Começar a final'}</button>${ruleBox(S.LINES_RULE + ' ' + RULE_LINES)}</div>`;
    },
    /** Journey: the front gate. Two cards of equal weight (alone, or two people on one phone); the primer link only when the visitor did not just come from the explainer. */
    door(): string {
      const fromExplainer = /\/explicador\//.test(document.referrer);
      return `<div class="scr gate">
    <div class="gate-h"><h1>${fromExplainer ? 'Já viste como funciona. Agora decide.' : 'Não sabes em quem votar?'}</h1>
    <p class="lede">Leis reais, sem saberes quem as propôs. No fim, vês quem votou como tu.</p></div>
    <div class="gate-two">
      <button type="button" class="gate-card" data-act="go-start">${S.imanPic()}<span class="t"><span class="kick">Sozinho</span><b>O teu percurso</b><span>Do que queres mudar até um partido.</span><small>10 cartas · 15 min</small>
        <span class="gate-route"><em>Temas</em><em>Cartas</em><em>Funil</em><em>Linhas</em><em>Final</em><em>A tua prova</em></span><span class="btn primary">Começar sozinho</span></span></button>
      <button type="button" class="gate-card two" data-act="go-duo">${S.twoPic()}<span class="t"><span class="kick">A dois</span><b>Com alguém</b><span>As mesmas leis, à vez, num telemóvel. Vejam onde concordam.</span><small>8 cartas · 6 min</small>
        <span class="gate-route"><em>Nomes</em><em>8 cartas à vez</em><em>Onde concordam</em></span><span class="btn primary">Jogar a dois</span></span></button>
    </div>
    <div class="gate-foot">${fromExplainer ? '' : '<a class="primer" href="/explicador/"><span class="pk" aria-hidden="true">?</span><span class="t"><b>Antes: como funciona o Parlamento?</b><span>4 histórias curtas · 4 min</span></span><span class="go" aria-hidden="true">→</span></a>'}
    <p class="not">Não é uma recomendação de voto. No fim, ficas com os votos e as regras, não com a nossa opinião.</p></div>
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
    <p class="dec-next">Isto também faz parte da tua prova. Agora vê o resultado.</p>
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
      return `<div class="prova"><p class="prova-k">A tua prova · Vota tu, Relator.pt · ${dt(TODAY)}</p>
    <div class="big-who">${who.map(p => `<span><i style="background:${colorOf(p)}"></i>${esc(p)}</span>`).join('')}</div>
    <p class="fullname">${who.map(p => esc(nameOf(p))).join(' · ')}</p>
    ${who.map(p => `<p class="prova-line">${line(p)}</p>`).join('')}
    ${(() => { const deps = deputiesLoaded(), dist = district(); if (!deps || !dist) return ''; const names = who.flatMap(p => deps.filter(x => x.party === p && x.district === dist).map(x => esc(x.name))); return names.length ? `<p class="prova-line">Os meus deputados (${esc(dist)}): ${names.join(', ')}.</p>` : ''; })()}
    ${marks ? `<h3>Linhas vermelhas</h3><ul class="prova-l">${marks}</ul>` : ''}
    ${decided ? `<h3>Decidiram</h3><ul class="prova-l">${decided}</ul>` : ''}
    ${dis ? `<h3>Onde discordámos</h3><ul class="prova-l">${dis}</ul>` : ''}
    <p class="not">Não é uma recomendação de voto. São os votos registados no Parlamento, com as regras publicadas no jogo.</p>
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
      const head = `${F.sudden ? `<p class="small muted">Desempate da final entre ${list(F.sudden.among)}.</p>` : ''}<div class="q-top"><b>${F.sudden ? `Desempate · carta ${F.fans.slice(0, F.i).filter(a => a !== 'skip').length - F.sudden.at + 1}` : `Carta ${F.fans.slice(0, F.i).filter(a => a !== 'skip').length + 1} de 5`}</b>${dots(Math.max(5, F.fq.length), F.i, F.rev)}</div>
        <p class="small muted">Os votos só aparecem depois de responderes.</p>`;
      const say = ans === 'skip' ? 'Não sei: não gasta confronto.' : `<span>Pontos desta carta:</span><span class="chips">${F.fin.map(p => { const v = pointsWhy(item, p, ans as Ans); return v === null ? '' : `${chip(p)}<b>${esc(v.text)}</b>`; }).join('')}</span>`;
      const back = F.rev ? backFace(item, { a: ans as Ans }, say, F.fin, true) : '';
      return `<div class="swp">${head}${swipeCard(item, { rev: F.rev, justRev: F.justRev, back, other: !inMine(item), secret: true })}
        ${F.rev ? `<button class="btn primary wide" data-act="next">Seguinte</button>` : `${swipeButtons()}<div class="ans-row"><button class="link" data-act="ans" data-arg="skip">Não sei</button></div>`}</div>`;
    },
    /**
     * The Funil's own question, «Em quem nunca votarias?», answered under the result: every party in play that crossed a red line,
     * with the lines and how far it got, then the ones that crossed none. It looks at all the parties, not only the funnel's.
     */
    never(fs: ReturnType<typeof finalState>): string {
      const ls = marked();
      if (!ls.length) return '';
      const hit = (p: string) => ls.filter(l => scoring.crossedOn(F.marks[l.id], l, p));
      const where = (p: string) => p === fs.winner ? 'o teu resultado' : F.fin.includes(p) ? 'chegou à final' : F.top.includes(p) ? 'saiu antes da final' : 'saiu nas cartas';
      const rows = UNITS.map(p => ({ p, x: hit(p) })), crossed = rows.filter(r => r.x.length).sort((a, b) => b.x.length - a.x.length);
      const clean = rows.filter(r => !r.x.length).map(r => r.p);
      const cleanIn = clean.filter(p => F.fin.includes(p)), cleanOut = clean.filter(p => !F.fin.includes(p));
      const lead = crossed.length ? `${crossed.length === 1 ? 'Um partido cruzou' : `${crossed.length} partidos cruzaram`} as tuas linhas vermelhas.` : 'Nenhum partido cruzou as tuas linhas vermelhas.';
      const row = ({ p, x }: { p: string; x: Law[] }) => `<div class="rl"><span class="rl-t">${chip(p)} <b>cruzou ${x.length} ${x.length === 1 ? 'linha' : 'linhas'}</b> · ${where(p)}</span>
        <ul class="prova-l">${x.map(l => `<li><span class="mk ${F.marks[l.id] === 'F' ? 'must' : 'never'}">${F.marks[l.id] === 'F' ? 'Tem de passar' : 'Não pode passar'}</span> votou ${F.marks[l.id] === 'F' ? 'contra' : 'a favor'} · <span class="lt clamp">${esc(l.title)}</span></li>`).join('')}</ul></div>`;
      return `<section class="nunca"><h3>Em quem nunca votarias?</h3><p class="rep-t">${lead}</p>${crossed.map(row).join('')}
        ${cleanIn.length ? `<p class="rep-t">Não cruzaram nenhuma e chegaram à final: ${chips(cleanIn)}</p>` : ''}
        ${cleanOut.length ? `<p class="rep-t">Não cruzaram nenhuma, mas saíram por terem menos pontos: ${chips(cleanOut)}</p>` : ''}</section>`;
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
      return S.sig('funil', 'sig-fn', `<span class="sig-k">As tuas linhas vermelhas</span><div class="sig-fnb"><span class="sig-cone"></span>${toks}</div>${S.sigWho([w])}`);
    },
    result(): string {
      const fs = finalState(), sc = scoreOf(F.ans);
      const prova = F.journey ? this.prova(fs) : '';
      const finAns = F.fq.map((item, i) => ({ item, a: F.fans[i] })).filter(x => x.a !== undefined);
      const byScore = [...F.fin].sort((a, b) => fs.w[b] - fs.w[a]);
      const score = byScore.map(p => `${esc(p)} ${signed(fs.w[p])}`).join(' · ');
      const pl = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
      const solo = F.fin.length === 1;
      const why = solo ? `Só ${esc(F.fin[0])} ficou no funil.`
        : fs.winner ? `Ganhou com ${signed(fs.w[fs.winner])} pontos no total, mais ${fs.w[fs.winner] - (byScore[1] ? fs.w[byScore[1]] : 0)} do que ${esc(byScore[1] ?? '')}.${fs.w[fs.winner] - (byScore[1] ? fs.w[byScore[1]] : 0) <= 3 ? ' Foi por pouco.' : ''}`
        : !F.fans.length ? `Votaram da mesma forma em todas as ${ALL.length} votações do jogo: não há nenhuma que os separe.`
        : 'Nem o desempate os separou: estás mesmo entre eles.';
      const cardsLine = (() => {
        const w = fs.winner; if (!w || !F.ans.some(x => x.a !== 'skip') || sc[w].pct === null) return '';
        const rank = UNITS.filter(p => (sc[p].pct ?? -1) > (sc[w].pct as number)).length + 1, tied = UNITS.filter(p => p !== w && sc[p].pct === sc[w].pct).length;
        return ` Nas cartas teve ${sc[w].pct}% de acordo contigo (${rank}.º de ${UNITS.length} partidos${tied ? `, empatado com mais ${tied}` : ''}).`;
      })();
      // A red line is decisive when, without it, a different set of parties would have gone on.
      const goOn = (skip?: string) => finalistsWithout(skip);
      const decisive = marked().map(l => ({ l, w: goOn(l.id) })).filter(x => x.w.length !== F.fin.length || x.w.some(p => !F.fin.includes(p)));
      const topCards = F.ans.some(x => x.a !== 'skip') ? `<div class="res-cards"><span class="res-ck">Só pelas cartas</span>${[...rankOf(F.ans)].filter(x => x.pct !== null).slice(0, 3).map(x => `<span class="res-cr" style="--pc:${colorOf(x.p)}"><b>${esc(x.p)}</b><span class="res-bar"><i style="width:${x.pct}%"></i></span><b>${shownLine(x)}</b></span>`).join('')}</div>` : '';
      const hero = `<div class="res-h" style="--pc:${fs.winner ? colorOf(fs.winner) : 'var(--yellow)'}">
        <span class="rep-k">${fs.winner ? (byScore[1] && fs.w[fs.winner] - fs.w[byScore[1]] <= 3 ? `O teu resultado, por pouco: ${signed(fs.w[fs.winner])} a ${signed(fs.w[byScore[1]])} sobre ${esc(byScore[1])}` : 'O teu resultado') : 'A tua final ficou empatada'}</span>
        <div class="big-who">${(fs.winner ? [fs.winner] : fs.leaders).map(p => `<span><i style="background:${colorOf(p)}"></i>${esc(p)}</span>`).join('')}</div>
        <p class="fullname">${(fs.winner ? [fs.winner] : fs.leaders).map(p => esc(nameOf(p))).join(' · ')}</p>
        ${topCards}<p class="res-why">${why}${solo ? '' : ` <b>${score}</b>.`}${cardsLine}${decisive.length === 1 ? ` Sem a linha ${F.mo.indexOf(decisive[0].l.id) + 1}, a final seria ${list(decisive[0].w)}.` : decisive.length ? ` Se tirasses a linha ${decisive.map(d => F.mo.indexOf(d.l.id) + 1).sort((a, b) => a - b).join(' ou a ')}, a final seria outra.` : ''}</p></div>`;

      const step = (n: number, k: string, title: string, body: string) => `<section class="rp-s"><h3><span class="rp-n">${n}</span><span class="rp-k">${k}</span></h3><p class="rp-t">${title}</p>${body}</section>`;

      // 1 · Who fell into the funnel, and with what.
      const where = F.from ? esc(F.fromNote.replace(/<[^>]+>/g, '')) : `Em ${pl(F.ans.length, 'lei', 'leis')} de ${F.themes.map(p => esc(pickLabel(p))).join(', ')}.`;
      const s1 = step(1, F.from === 'cartas' ? 'Da tua maioria' : F.from === 'cegas' ? 'Das tuas propostas' : 'Cartas', `Entraram no funil ${chips(F.top)}`,
        `<p class="rep-t">${where}${F.from ? '' : ' Entraram os ' + F.top.length + ' que mais votaram como tu.'}</p>${F.tiedNote ? `<p class="rep-t">${F.tiedNote}</p>` : ''}
        ${F.ans.length ? `<div class="rep-bars">${F.top.map(p => `<div class="ft-r" style="--pc:${colorOf(p)}"><span class="ft-p"><b>${esc(p)}</b></span><span class="ft-m"><span class="ft-bar"><i style="width:${sc[p].pct ?? 0}%"></i></span><b>${sc[p].pct === null ? '—' : sc[p].pct + '%'}</b></span></div>`).join('')}</div>${rankBox(F.ans, F.top)}` : ''}`);

      // 2 · Red lines: who crossed, who left.
      const t2 = !marked().length ? `Não marcaste nenhuma: contaram só as cartas. À final: ${chips(F.fin)}` : F.out.length ? `${F.out.length === 1 ? 'Ficou' : 'Ficaram'} de fora ${chips(F.out)}: menos pontos, cartas e linhas juntas` : 'Entraram todos na final.';
      const s2 = step(2, 'Linhas vermelhas', t2, marked().map(l => {
        const x = F.top.filter(p => scoring.crossedOn(F.marks[l.id], l, p));
        return `<div class="rl"><span class="rl-t">${esc(l.title)}</span>${lawNotes(l)}<span class="rl-m"><span class="mk ${F.marks[l.id] === 'F' ? 'must' : 'never'}">${F.marks[l.id] === 'F' ? 'Tem de passar' : 'Não pode passar'}</span> · ${x.length ? `−3 pontos a: ${chips(x)}` : 'ninguém cruzou'}</span>${decisive.find(d => d.l.id === l.id) ? `<span class="rl-m"><b>Linha decisiva:</b> sem ela a final seria ${chips(decisive.find(d => d.l.id === l.id)!.w)}</span>` : ''}</div>`;
      }).join('') + `<p class="rep-t">Pontos de cada um: ${F.top.map(p => `${chip(p)} cartas <b>${signed(F.parts[p]?.c ?? 0)}</b> · linhas <b>${signed(F.parts[p]?.l ?? 0)}</b>`).join(' · ')}.</p>`);

      // 3 · The final, confronto by confronto, with the running score and why each one counted or not.
      const run: Record<string, number> = Object.fromEntries(F.fin.map(p => [p, F.base[p] ?? 0]));
      const s3 = solo ? '' : step(3, 'Final', fs.winner ? `${chips([fs.winner])} ganhou: ${score}` : `Empate: ${score}`, finAns.map((x, i) => {
        const law = x.item as Law, a = x.a as Ans;
        const got = a === 'skip' ? [] : F.fin.map(p => [p, pointsWhy(law, p, a)] as const).filter(([, v]) => v !== null) as [string, { n: number; text: string }][];
        got.forEach(([p, v]) => { run[p] += v.n; });
        const res = a === 'skip' ? 'Não sei: não contou.' : `Pontos: ${got.map(([p, v]) => `<b>${esc(p)}</b> ${esc(v.text)}`).join(' · ')}`;
        return `<div class="rl won"><span class="rl-n">Carta ${i + 1} de ${finAns.length} · concordas?</span><span class="rl-t">«${esc(law.title.trim())}» · disseste <b>${ANS_LABEL[a]}</b></span>${a === 'skip' ? '' : `${posLine(law, F.fin)}${srcOf(law)}`}<span class="rl-m">${res}</span>${a === 'skip' ? '' : `<span class="rl-sc">${F.fin.map(p => `${esc(p)} ${signed(run[p])}`).join(' · ')}</span>`}</div>`;
      }).join('') || '<p class="rep-t">Sem confrontos.</p>');

      // The short answer: the finalists as bars (final points, as a share of what was possible), or the funnel's card percentages when there was no final.
      // The short answer: each finalist's one total and where it came from (cartas, linhas, final), the bar scaled to the best total.
      const top = Math.max(1, ...byScore.map(p => Math.abs(fs.w[p])));
      const bars = solo ? '' : `<div class="rep-bars res-bars">${byScore.map(p => `<div class="ft-r" style="--pc:${colorOf(p)}"><span class="ft-p"><b>${esc(p)}</b></span><span class="ft-m"><span class="ft-bar"><i style="width:${Math.round(100 * Math.max(0, fs.w[p]) / top)}%"></i></span><b>${signed(fs.w[p])}</b></span><span class="rep-sub">cartas ${signed(F.parts[p]?.c ?? 0)} · linhas ${signed(F.parts[p]?.l ?? 0)} · final ${signed(fs.net[p])}</span></div>`).join('')}<p class="rep-sub">Pontos: o mesmo total para todos. ${S.LINES_RULE}${finAns.some(x => x.a === 'skip') ? ' «Não sei» não conta.' : ''}</p></div>`;
      const rival = solo && F.ans.length ? rankOf(F.ans).filter(x => x.pct !== null && x.p !== F.fin[0])[0]?.p : null;
      const sepTop = F.ans.length ? (!solo && byScore.length > 1 ? separating(F.ans, byScore[0], byScore[1]) : rival ? separating(F.ans, F.fin[0], rival) : '') : '';
      const below = fs.winner && F.ans.some(x => x.a !== 'skip') && sc[fs.winner].pct !== null && UNITS.filter(p => (sc[p].pct ?? -1) > (sc[fs.winner as string].pct as number)).length >= 3 ? `<p class="note">Nas cartas, ${esc(fs.winner)} ficou abaixo do 3.º lugar: foram as linhas vermelhas e a final que o trouxeram até aqui.</p>` : '';
      const ranOut = F.ranOut ? `<p class="note">Não há mais leis que separem ${list(F.fin)}: a final acabou aqui.</p>` : '';
      const fold = `<details class="rule rep-fold" data-keep="how"><summary>Como chegaste aqui</summary><div class="rep">${s1}${s2}${s3}<p class="rep-f">Cada passo segue as regras publicadas no jogo; cada lei tem ligação à fonte oficial.</p></div></details>`;
      return this.sigFunnel(fs.winner) + endScreen({
        cls: 'res',
        sentence: hero + (F.journey ? '' : this.never(fs)),
        picture: bars,
        why: `${below}${ranOut}` || undefined,
        buttons: endButtons({ act: 'home', label: 'Jogar outro jogo' }, 'restart'),
        more: `${prova}${F.journey ? this.deputies(fs) : ''}${F.journey && canInstall() ? '<p class="prova-dl"><button type="button" class="link" data-act="install">Guardar o Vota tu no telemóvel</button></p>' : ''}${sepTop}${recap()}${fold}${notRec}${ruleBox(RULE_FINAL)}`
      });
    },
    view(): string {
      resume();
      if (F.step !== 'result') S.sigArm('funil');
      const screens: Record<FStep, () => string> = { door: () => this.door(), disagree: () => this.disagree(), themes: () => this.themes(), swipe: () => this.swipe(), d1: () => this.d1(), lines: () => this.lines(), d2: () => this.d2(), final: () => this.final(), result: () => this.result() };
      return bar(F.journey ? 'O teu percurso' : 'Linhas vermelhas', this.stepName(), F.journey ? 'Vota tu' : 'Jogos', F.step !== 'door') + (F.step === 'door' ? '' : this.funnel()) + `<div class="scr">${screens[F.step]()}</div>` + toast();
    },
    /** Maioria and Às cegas hand their parties over: a fresh Funil that starts at the red lines. */
    /** A link with a theme (?tema=…): a fresh Funil at its first step, that theme already chosen. */
    preset(pick: string): void { F = freshF(); F.themes = [pick]; F.byTheme = true; S.track('start:funil'); },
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
      F = freshF(); F.from = from; if (init.ans) F.ans = init.ans; F.q = init.q; F.top = init.top;
      this.startLines(note);
    },
    startLines(note?: string): void {
      const u = usedF(), split = (l: Law) => !u.has(l.id) && F.top.some(p => l.pos[p] === 'F') && F.top.some(p => l.pos[p] === 'C');
      const full = (l: Law) => F.top.every(p => has(l.pos[p]));
      // Balanced on the funnel's parties only: each of them voted against about half of the 8, so «tem de passar» can cut a party that almost never votes against.
      const strict = balanced(ALL.filter(l => split(l) && full(l)), 8, inMine, null, true, F.top);
      const first = strict.length >= 8 ? strict : [...strict, ...balanced(ALL.filter(l => split(l) && !strict.includes(l)), 8 - strict.length, inMine, null, true, F.top)];
      F.lines = first.length >= 8 ? first : [...first, ...balanced(ALL.filter(l => !u.has(l.id) && !first.includes(l)), 8 - first.length, inMine, null, true, F.top)];
      S.markSeen(F.lines.map(l => l.id)); // shown, so the other games deal them last
      F.marks = {}; F.mo = []; F.fromNote = note || F.fromNote; F.step = 'lines';
    },
    afterSwipe(): void {
      const s = shortlist(F.ans);
      if (isTie(s) && (F.tbN ?? 0) < 2) {
        const u = usedF(), law = balanced(ALL.filter(l => !u.has(l.id) && splits(l, s.tied)), 1, inMine)[0];
        if (law) { F.tb = { law, parties: s.tied, pct: s.pct }; F.tbN = (F.tbN ?? 0) + 1; F.q.push(law); F.i = F.q.length - 1; return; }
      }
      const s2 = shortlist(F.ans);
      F.top = [...s2.top, ...s2.tied];
      F.tiedNote = isTie(s2) ? `Empatados a ${s2.pct}%: ${list(s2.tied)}. Entram todos.` : F.tb && s2.tied.length > 1 ? `Empatados a ${s2.pct}%: ${list(s2.tied)}. Cabem todos.` : '';
      F.step = 'd1';
      record(F.ans, gameName());
    },
    act(a: string, arg: Arg): void {
      const before = F.step + F.i, stepBefore = F.step;
      switch (a) {
        case 'theme': { const id = String(arg), k = F.themes.findIndex(p => themeOfPick(p) === id); if (k >= 0) F.themes.splice(k, 1); else if (F.themes.length < 3) F.themes.push(id); break; }
        case 'sub': { const id = String(arg), k = F.themes.findIndex(p => themeOfPick(p) === themeOfPick(id)); if (k >= 0) F.themes[k] = id; break; }
        case 'district': saveDistrict(String(arg ?? '')); break;
        case 'life': F.life = vida.toggleLife(F.life, String(arg)); F.themes = vida.picksOfLife(F.life); break;
        case 'by-theme': F.byTheme = true; F.life = []; F.themes = []; break;
        case 'by-life': F.byTheme = false; F.themes = []; break;
        case 'field': case 'field-all': if (F.step === 'themes') S.fieldAct(a, arg); break;
        case 'install': installEvt()?.prompt(); break;
        case 'download': downloadJson(); break;
        case 'go-d1': { // journey: no remaining card can change the funnel; the cards not dealt stay undealt
          if (!F.journey) break;
          const n = F.ans.length; F.q = F.q.slice(0, n); F.i = n; F.rev = false; F.justRev = false; F.tb = null; this.afterSwipe();
          break;
        }
        case 'go-duo': S.go('dois'); return;
        case 'go-swipe':
          if (!F.themes.length || !S.fieldReady()) break;
          F.q = dealCards(F.themes, F.journey ? 3 : 8, F.life); F.cap = 10; F.r0 = 0; F.ans = []; F.i = 0; F.rev = false; F.tb = null; F.step = 'swipe'; break;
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
    after(): void { if (F.step === 'swipe' || F.step === 'final') { if (!flipIn(F)) bindSwipe(v => this.act('ans', v)); } }
  };

  return Funil;
}
