import { Law } from './vota-tu-data';
import { pontos, phoneShape } from './pontos';
import { Ans, Answered, Arg, FinalAns, FinalItem, Tb, has, isPair, lawsOf } from './vota-tu-types';
import { Game, Shared } from './vota-tu-shared';
import * as scoring from './scoring';
import type { Line, Mark } from './scoring';

/* Game 1 · Funil: from what worries you to one party (cards, red lines, a final of locked cards). */
export function createFunil(S: Shared): Game & { gameName(): string; startJourney(count?: boolean): void; restartPlain(): void; isJourney(): boolean; atDoor(): boolean; inJourney(): boolean; fresh(): boolean; begin(from: 'cartas' | 'cegas', init: { ans?: Answered[]; q: Law[]; top: string[] }, note: string): void; startLines(note?: string): void; preset(pick: string): void; startDuo(): void } {
  const { PARTIES, nameOf, colorOf, PICKS, inPicks, pickLabel, ALL, byDate, TODAY, neutralMap, POOL_RULE, balanced, dealCards, pts, scoreOf, rankOf, shortlist, isTie, RULE_SCORE, countsLine, esc, dt, chip, chips, list, themeLabel, shortTheme, posGrid, lawNotes, separating, posLine, recap, srcOf, notRec, dots, ANS_LABEL, POS_SHORT, posKey, record, district, saveDistrict, deputiesLoaded, ADAPT_RULE, LIFE, nextCard, resultLine, ruleBox, rankBox, resetAnim, TITLE_CLAMP, swipeCard, swipeButtons, bindSwipe, flipIn, backFace, saveCad, sameAnswer, closeNote, splits, bar, toast, render } = S;

  type FStep = 'door' | 'names' | 'themes' | 'swipe' | 'd1' | 'lines' | 'd2' | 'final' | 'disagree' | 'result';
  interface FState {
    step: FStep; themes: string[]; q: Law[]; i: number; ans: Answered[]; rev: boolean; justRev: boolean; tb: Tb | null;
    top: string[]; tiedNote: string; lines: Law[]; marks: Record<string, 'F' | 'C'>; fin: string[]; out: string[];
    fq: FinalItem[]; fans: FinalAns[]; sudden: { at: number; among: string[] } | null; from: 'cartas' | 'cegas' | null; fromNote: string;
    noPairs?: boolean; ranOut?: boolean; tbN?: number;
    /** Neutral colour per party for the blind first round; order in which red lines were marked; flash the point after a changed pick. */
    nc: Record<string, string>; mo: string[]; flash?: boolean;
    /** The journey (door → … → proof card) is this same Funil with a six-step bar; `extra` = how many "Mais 10 cartas" rounds were played (0..2). */
    journey: boolean; extra: number;
    /** Journey only. `life`: the "Isto afeta-te?" toggles (order only, never stored). `cap`: the card round ends when this many cards are dealt; `r0`: where the current round started; `t0`: when the journey began. */
    life: string[]; cap: number; r0: number; t0: number; finished?: boolean;
    /** A dois (R7): two people, one phone. `ans` holds Pessoa 1, `ans2` Pessoa 2; `turn` who answers now; `hand`: the hand-over screen is up; `saved`: Pessoa 1's answers went to the record. */
    duo: boolean; ans2: Answered[]; turn: 1 | 2; hand: boolean; saved: boolean;
    /** A dois: what the two players asked to be called (never stored, never sent; empty = «Pessoa 1» / «Pessoa 2»). */
    n1: string; n2: string;
    /** A dois, «um de cada vez»: the first player answers all the cards, then the phone changes hands once (default: hand over after every card). */
    block: boolean;
  }
  const RULE_LINES = 'Aparecem 8 leis que dividiram os partidos do teu funil. Marcas 3 linhas (até 5 quando entram mais de 4 partidos), cada uma como «tem de passar» ou «não pode passar»; nunca menos de 3, para uma só linha não decidir o funil. Cruza a linha quem votou ao contrário; abstenção, ausência ou falta de posição no registo da votação não cruzam. Seguem os que cruzaram menos linhas (nenhuma, se algum partido não cruzou nenhuma). Se só um seguir, é o resultado e não há final.';
  const RULE_FINAL = 'Só leis em que os finalistas votaram de forma diferente: primeiro dos teus temas e de autores ainda não usados, e dentro de cada grupo as que mais os dividem; nunca duas do mesmo tema e dia. Respondes a cada carta sem veres os votos e a resposta fica fechada. Depois cada finalista ganha 2 pontos se votou como tu, 1 se um dos lados se absteve, 0 se votou ao contrário, e os pontos somam-se. «Não sei» não conta. São até 5 cartas: acaba antes se já ninguém pode apanhar o primeiro. Se houver empate, até 2 cartas de desempate entre os empatados; se continuar, fica empate. Se acabarem as leis que os separam, a final acaba aí e o ecrã diz.';
  const freshF = (): FState => ({ step: 'themes', themes: [], q: [], i: 0, ans: [], rev: false, justRev: false, tb: null, top: [], tiedNote: '', lines: [], marks: {}, fin: [], out: [], fq: [], fans: [], sudden: null, from: null, fromNote: '', nc: neutralMap(), mo: [], journey: false, extra: 0, life: [], cap: 10, r0: 0, t0: Date.now(), duo: false, ans2: [], turn: 1, hand: false, saved: false, n1: '', n2: '', block: false });
  let F = freshF();
  /** `F.themes` holds pick keys (vota-tu-shared.ts): a theme ('social') or one of its sub-themes ('social:saude'), one per theme, up to 3. */
  const inMine = (l: Law) => !F.themes.length || inPicks(F.themes, l);
  const themeOfPick = (pick: string): string => pick.split(':')[0];
  const usedF = () => new Set([...F.q, ...F.lines, ...F.fq.flatMap(lawsOf)].map(l => l.id));
  const marked = () => F.lines.filter(l => F.marks[l.id]);
  /** Fewer than 3 lines would let one tap decide the funnel. */
  const MIN_LINES = 3;
  const maxLines = () => F.top.length > 4 ? 5 : 3;
  /** The marked red lines as the scoring module reads them (not `lines`: the Funil object already has a `lines()` screen). */
  const markedLines = (): Line[] => marked().map(l => ({ law: l, mark: F.marks[l.id] as Mark }));
  const crosses = (p: string) => scoring.crosses(markedLines(), p);
  const finalState = () => scoring.finalState(F.fin, F.fq, F.fans);
  /** Laws that split these parties: your themes and new authors first (no near-duplicates), newest first. */
  function finalCands(parties: string[]): Law[] {
    const u = usedF(), played = F.fq.flatMap(lawsOf), usedAuth = new Set(played.map(l => l.auth)), twin = (l: Law) => played.some(x => x.theme === l.theme && x.date === l.date);
    const c = ALL.filter(l => !u.has(l.id) && !twin(l) && splits(l, parties));
    const tiers: ((l: Law) => boolean)[] = [l => inMine(l) && !usedAuth.has(l.auth), l => !usedAuth.has(l.auth), l => inMine(l), () => true];
    const spread = (l: Law) => new Set(parties.map(p => l.pos[p])).size;
    return [...new Set(tiers.flatMap(f => c.filter(f).sort((a, b) => spread(b) - spread(a) || byDate(a, b))))];
  }
  function nextFinalItem(parties: string[]): FinalItem | null {
    const c = finalCands(parties);
    if (!c.length) return null;
    return c[0];
  }
  /** Every card the player answered: the card round plus the single laws of the final (a pair card holds no answer). */
  const allAnswered = (): Answered[] => [...F.ans, ...F.fq.flatMap((it, i) => { const a = F.fans[i]; return !isPair(it) && (a === 'F' || a === 'A' || a === 'C' || a === 'skip') ? [{ law: it, a } as Answered] : []; })];
  /** The parties closest to you right now (the funnel's five plus ties); everyone while fewer than two parties have a score. */
  const closeNow = (): string[] => { const s = shortlist(F.ans), c = [...s.top, ...s.tied]; return c.length < 2 ? PARTIES : c; };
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
    if (lead - second > left * 2) return true; // a card is worth at most 2 points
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
  const gameName = (): string => F.duo ? 'duo' : F.journey ? 'percurso' : 'funil';
  const RULE_DUO = 'A dois: as mesmas 8 cartas, cada pessoa responde à sua vez (carta a carta, ou cada um as 8 de seguida) sem ver a resposta da outra; os votos dos partidos só aparecem depois das duas. «Iguais» conta as cartas com a mesma resposta (um «não sei» não conta). «Mais perto de» só se mostra com 4 leis respondidas ou mais e mostra os 3 primeiros, com todos os empatados com o 3.º. «Mais perto de» é a regra dos jogos aplicada às respostas de cada pessoa, sem linhas vermelhas nem final. Só quem jogou primeiro pode guardar as suas respostas, neste aparelho. Os nomes ficam neste ecrã e não são guardados.';
  /** The explainer's citizen greys: the two players are never a party colour. */
  const DUO_GREY = { 1: '#C3BAA8', 2: '#B5ADA5' } as const;
  /** The names, escaped; an empty one is «Pessoa N». The first letter goes in the player's grey dot. */
  const nm = (k: 1 | 2): string => esc((k === 1 ? F.n1 : F.n2).trim() || `Pessoa ${k}`);
  const ini = (v: string, k: 1 | 2): string => (Array.from(v.trim())[0] ?? String(k)).toUpperCase();
  /** The mark in a player's dot: the first letter of the name, or 1 / 2 when both names start with the same letter (so the two are never alike). */
  const mark = (k: 1 | 2): string => { const a = ini(F.n1, 1), b = ini(F.n2, 2); return a === b ? String(k) : k === 1 ? a : b; };
  const dot = (k: 1 | 2, size = ''): string => `<span class="duo-dot ${size}" data-dot="${k}" style="--dg:${DUO_GREY[k]}">${esc(mark(k))}</span>`;
  /** Two answers to one card: the same, one abstained, opposite, or one of them «não sei». */
  type Pair = 'same' | 'half' | 'opp' | 'skip';
  const pairOf = (a: Ans, b: Ans): Pair => a === 'skip' || b === 'skip' ? 'skip' : a === b ? 'same' : a === 'A' || b === 'A' ? 'half' : 'opp';
  const PAIR_SAY: Record<Pair, [string, string]> = { same: ['✓', 'Iguais'], half: ['½', 'Quase: um absteve-se'], opp: ['✗', 'Separaram-se'], skip: ['?', 'Sem par: um disse «não sei»'] };
  const sayPair = (a: Ans, b: Ans): [string, string] => a === 'skip' && b === 'skip' ? ['?', 'Sem par: nenhum dos dois escolheu'] : PAIR_SAY[pairOf(a, b)];
  const sayAns = (a: Ans): string => a === 'skip' ? 'não sei' : ANS_LABEL[a].toLowerCase();

  const Funil = {
    gameName,
    stageOf(): number { return ({ door: 0, names: 0, disagree: 3, themes: 0, swipe: 0, d1: 1, lines: 1, d2: 2, final: 2, result: 3 } as Record<FStep, number>)[F.step]; },
    stepName(): string {
      if (F.duo) return ({ door: '', names: 'Nomes', themes: 'Temas', swipe: F.hand ? 'Passa o telemóvel' : `Carta ${F.i + 1} de ${F.q.length}`, result: 'Resultado' } as Record<string, string>)[F.step] ?? '';
      if (F.journey) {
        const name = ({ door: '', names: '', themes: '1 de 6 · O que te preocupa', swipe: '2 de 6 · Cartas', d1: '3 de 6 · O teu funil', lines: '4 de 6 · Linhas vermelhas', d2: '4 de 6 · Linhas vermelhas', final: '5 de 6 · Final', disagree: '6 de 6 · A tua prova', result: '6 de 6 · A tua prova' } as Record<FStep, string>)[F.step];
        // The promise on the door is "15 minutos": from the cards on, the bar keeps the count.
        return F.step === 'door' || F.step === 'themes' ? name : `${name} · ${minutes()} min`;
      }
      const first = F.from === 'cartas' ? 'Da tua mão' : F.from === 'cegas' ? 'Das tuas propostas' : 'Cartas';
      return ({ themes: '1 de 4 · O que te preocupa', swipe: `2 de 4 · ${first}`, d1: `2 de 4 · ${first}`, lines: '3 de 4 · Linhas vermelhas', d2: '3 de 4 · Linhas vermelhas', final: '4 de 4 · Final', result: 'Resultado' } as Record<FStep, string>)[F.step];
    },
    /** Three boxes: À espera → No funil → Final. Chips move between them (FLIP in render). Round 1 is blind: neutral colours, no names. */
    funnel(): string {
      const st = this.stageOf(), fs = st >= 2 && F.fin.length ? finalState() : null;
      const winner = F.step === 'result' && fs ? fs.winner : null;
      const last = F.step === 'swipe' && F.rev ? F.ans[F.ans.length - 1] : null;
      const blind = st === 0;
      const box = (p: string): 0 | 1 | 2 => st >= 2 && F.fin.includes(p) ? 2 : st >= 1 && F.top.includes(p) ? 1 : 0;
      const isOut = (p: string) => (st >= 1 && box(p) === 0) || (st >= 2 && box(p) === 1);
      const tok = (p: string) => {
        let cls = isOut(p) ? 'out' : '';
        if (winner === p) cls = 'win'; else if (st === 3 && winner && box(p) === 2) cls = 'lose';
        if (last && last.a !== 'skip' && last.law.pos[p] === last.a) cls += ' pulse';
        if (F.step === 'swipe' && F.tb && F.tb.parties.includes(p)) cls += ' tied';
        const cr = (F.step === 'd2' || (st >= 2 && box(p) === 1)) && F.top.includes(p) ? crosses(p) : 0;
        return `<span class="tok ${p.length > 4 ? 'long' : ''} ${cls}" data-fk="t${esc(p)}" style="--c:${colorOf(p)};--nc:${F.nc[p]}" ${blind ? '' : `title="${esc(nameOf(p))}"`}>
          <b>${blind ? '' : esc(p)}</b>${cr ? `<em class="${F.step === 'd2' ? 'hit' : ''}">×${cr}</em>` : ''}</span>`;
      };
      const col = (k: 0 | 1 | 2, title: string) => {
        const ps = PARTIES.filter(p => box(p) === k), n = ps.filter(p => !isOut(p)).length;
        return `<div class="col ${k === 2 ? 'fin' : ''} ${ps.length ? '' : 'empty'}"><h4><span>${title}</span><b>${k === 0 && st >= 1 || k === 1 && st >= 2 ? ps.length : n}</b></h4><div class="cc">${ps.map(tok).join('')}</div></div>`;
      };
      const answered = F.ans.filter(x => x.a !== 'skip').length;
      const legend = marked().length ? ' <span class="muted">· ×N = linhas vermelhas cruzadas</span>' : '';
      const cap = ({
        names: '',
        themes: '',
        swipe: F.tb ? `<b>Carta de desempate</b> · ${F.tb.parties.length} partidos empatados` : answered >= 1 ? 'Cartas · acendem as cores que votaram como tu.' : 'Cartas · <b>decidem quem entra no funil</b>',
        d1: '',
        lines: 'Linhas vermelhas · <b>seguem os que cruzarem menos</b>',
        d2: F.fin.length === 1 ? `<b>Sem final:</b> só ficou ${esc(F.fin[0])}${legend}` : (F.fin.length > 3 ? `<b>Os últimos ${F.fin.length}:</b> ${list(F.fin)}` : `<b>A tua final:</b> ${list(F.fin)}`) + legend,
        final: fs ? `Final · ${F.fin.map(p => `<b>${esc(p)} ${fs.w[p]}</b>`).join(' · ')}${F.sudden ? ' · desempate' : ''}` : '',
        result: winner ? `<b>Resultado: ${esc(winner)}</b>` : '<b>Final empatada</b>'
      } as Record<FStep, string>)[F.step];
      // One plain sentence on what this stage is doing, above the boxes.
      const what = ['', 'As tuas linhas vermelhas decidem quem chega à final.', F.fin.length === 1 ? 'Só um partido ficou até ao fim das linhas vermelhas.' : 'Na final, à melhor de 5, as tuas respostas decidem com quem ficas.', 'O teu resultado.'][st];
      return `<div class="funnel"><p class="fhead"><b>O teu funil</b>${what ? `<span>${what}</span>` : ''}</p><div class="stg ${blind ? 'blind' : ''}">${col(0, st === 0 ? 'À espera' : 'Ficaram de fora')}<span class="arr" aria-hidden="true">→</span>${col(1, st >= 2 ? 'Cruzaram linhas' : 'No funil')}<span class="arr" aria-hidden="true">→</span>${col(2, st === 3 ? 'Resultado' : 'Final')}</div>${cap ? `<p class="fcap">${cap}</p>` : ''}</div>`;
    },
    themes(): string {
      const N = F.journey && !F.duo ? 10 : 8;
      const q = F.themes.length ? dealCards(F.themes, N, F.life) : [];
      const outside = q.filter(l => !inPicks(F.themes, l)).length;
      const at = (key: string) => F.themes.findIndex(p => themeOfPick(p) === key);
      // Under each chosen theme with more than one sub-theme: "Tudo" or one sub-theme, to narrow it.
      const narrow = PICKS.filter(t => at(t.key) >= 0 && t.subs.length).map(t => {
        const cur = F.themes[at(t.key)], b = (key: string, label: string, color: string | null, n: number) =>
          `<button type="button" class="${cur === key ? 'on' : ''}" data-act="sub" data-arg="${esc(key)}" aria-pressed="${cur === key}" ${n ? '' : 'disabled'}>${color ? `<i style="background:${esc(color)}"></i>` : ''}${esc(label)} <b>${n}</b></button>`;
        return `<div class="choice tsubs" role="group" aria-label="${esc(t.label)}"><span class="choice-label">${esc(t.label)}:</span>${b(t.key, 'Tudo', null, t.count)}${t.subs.map(s => b(s.key, s.label, s.color, s.count)).join('')}</div>`;
      }).join('');
      return `<div class="intro"><h2>O que te preocupa?</h2>
        <p>Escolhe <b>até 3 temas</b> <span class="tcount">${F.themes.length} de 3</span></p>
        <details class="rule"><summary>O que é um tema?</summary><p>Cada tema junta as comissões do Parlamento que tratam desse assunto (os mesmos seis temas de todo o site). As tuas ${N} cartas são leis reais desses temas.${F.journey && !F.duo ? ' «Estudo», «Trabalho» e «Pago renda» só mudam a ordem das cartas; nunca tiram nenhuma.' : ''}</p></details></div>
        <div class="tiles" role="group" aria-label="Temas">${PICKS.map(t => {
          const k = at(t.key), on = k >= 0;
          return `<button type="button" class="tile" data-act="theme" data-arg="${esc(t.key)}" aria-pressed="${on}" ${!on && (F.themes.length >= 3 || !t.count) ? 'disabled' : ''}><span class="tname">${on ? `<em class="tnum">${k + 1}</em>` : `<i class="tsq" style="background:${esc(t.color)}"></i>`}${esc(t.label)}</span><small class="n">${t.count} leis</small></button>`;
        }).join('')}</div>${narrow}${F.journey && !F.duo ? `<div class="choice life" role="group" aria-label="Isto afeta-te?"><span class="choice-label">Isto afeta-te?</span>${Object.entries(LIFE).map(([k, v]) => `<button type="button" class="${F.life.includes(k) ? 'on' : ''}" data-act="life" data-arg="${k}" aria-pressed="${F.life.includes(k)}">${esc(v.label)}</button>`).join('')}</div>` : ''}
        <div class="ready"><p>${!F.themes.length ? 'Escolhe pelo menos um.' : `<b>${F.duo ? '8 cartas, a vez de cada um' : F.journey ? 'Até 10 cartas' : '8 cartas'}</b>, ${F.journey && !F.duo ? 'aprovadas e rejeitadas à vez sempre que possível' : 'metade aprovadas e metade rejeitadas'}.${F.journey && !F.duo ? ' As primeiras são fixas; as seguintes escolhem-se pelas tuas respostas.' : ''}${F.life.length && !F.duo ? ' As primeiras cartas são do que marcaste.' : ''} ${outside ? `Os teus temas dão ${N - outside}; <b>${outside === 1 ? '1 vem de outro tema' : outside + ' vêm de outros temas'}</b>, marcada${outside === 1 ? '' : 's'}.` : 'Todas dos teus temas.'}`}</p>
          <button class="btn primary wide" data-act="go-swipe" ${F.themes.length ? '' : 'disabled'}>Começar</button></div>`;
    },
    swipe(): string {
      if (F.duo) return this.duoSwipe();
      const law = F.q[F.i], a = F.ans[F.i];
      const isTb = F.tb && F.i === F.q.length - 1 && F.tb.law === law;
      const back = F.rev ? backFace(law, a) : '';
      // The journey deals adaptively: the round is `cap` cards long (plus tie-break cards) and the next card is chosen as you go.
      const total = F.journey ? Math.max(F.cap, F.q.length) - F.r0 : F.q.length;
      const more = F.journey && F.q.length < F.cap && !F.tb, last = F.i + 1 >= F.q.length && !more;
      return `<div class="swp">${isTb && F.tb ? `<p class="tb-k">Carta de desempate</p><p class="small muted">Há partidos empatados a ${F.tb.pct}% no limite do funil (o 5.º lugar). Esta lei divide-os. Conta como as outras.</p>` : ''}
        <div class="q-top"><b>${F.i + 1 - F.r0} de ${total}</b>${dots(total, F.i - F.r0, F.rev)}</div>${F.journey ? this.certainty() : ''}
        ${swipeCard(law, { rev: F.rev, justRev: F.justRev, back, last, other: !inMine(law) })}
        ${F.rev ? `<button class="btn primary wide" data-act="next">${last ? 'Ver quem entrou no funil' : 'Próxima carta'}</button>` : `${swipeButtons()}<div class="ans-row"><button class="link" data-act="ans" data-arg="skip">Não sei</button></div>`}</div>`;
    },
    /**
     * Journey: one plain sentence under the dot strip, from the answers so far. It never names a party (round 1 is blind). When the
     * remaining cards can no longer change who enters the funnel (scoring.fieldLocked), it offers to go on.
     */
    certainty(): string {
      if (F.ans.filter(x => x.a !== 'skip').length < 2) return '<p class="cert">Responde a mais cartas para veres quem se aproxima.</p>';
      const left = Math.max(0, Math.max(F.cap, F.q.length) - F.ans.length), locked = left > 0 && scoring.fieldLocked(PARTIES, F.ans, left);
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
          return `<div class="lc ${m ? 'on ' + side : ''}">${m ? `<span class="rib">Linha vermelha ${order.indexOf(l.id) + 1} · ${m === 'F' ? 'tem de passar' : 'não pode passar'}</span>` : ''}<span class="lth">${themeLabel(l.theme)}${!inMine(l) ? ' · de outro tema' : ''}</span><span class="lt ${l.title.length > TITLE_CLAMP ? 'clamp' : ''}">${esc(l.title)}</span>${l.title.length > TITLE_CLAMP ? '<button type="button" class="link more" data-act="title-more">ver título completo</button>' : ''}${lawNotes(l)}
            <div class="lc-b"><button class="ob must ${m === 'F' ? 'on' : ''}" data-act="mark" data-arg="${esc(l.id)}|F" aria-pressed="${m === 'F'}" ${full ? 'disabled' : ''}>Tem de passar</button><button class="ob never ${m === 'C' ? 'on' : ''}" data-act="mark" data-arg="${esc(l.id)}|C" aria-pressed="${m === 'C'}" ${full ? 'disabled' : ''}>Não pode passar</button></div></div>`;
        };
            return `<div class="dec"><h2 style="font-size:23px">O que é inegociável para ti?</h2>
        <p class="muted small">Marca ${max === 3 ? '3' : `3 a ${max}`}. ${F.fromNote || ''} Só cruza quem votou ao contrário.</p>
        <div class="slots" aria-live="polite">${Array.from({ length: max }, (_, k) => `<span class="slot ${k < n ? 'f' : ''}">${k + 1}</span>`).join('')}<span>${n} de ${max} marcadas</span></div>
        <div class="lgrid">${F.lines.slice(0, 5).map(lineCard).join('')}</div>${F.lines.length > 5 ? `<details class="rule more" data-keep="morelines"><summary>Mais ${F.lines.length - 5} leis (opcional)</summary><div class="lgrid">${F.lines.slice(5).map(lineCard).join('')}</div></details>` : ''}
        <div class="ready"><p><b>${n} de ${max}</b> marcadas${n < MIN_LINES ? `: marca pelo menos ${MIN_LINES} para as linhas pesarem` : ''}.</p><button class="btn primary wide" data-act="go-d2" ${n >= MIN_LINES ? '' : 'disabled'}>Ver quem cruzou</button></div>${ruleBox(RULE_LINES)}</div>`;
    },
    d2(): string {
      // Say exactly what happened: nobody stays in by being kept "to have a final". Whoever crossed fewest lines goes on; one alone wins.
      const least = F.fin.length ? crosses(F.fin[0]) : 0, clean = least === 0, marks = marked().length;
      const lines = (k: number) => k === 1 ? '1 linha' : `${k} linhas`;
      const head = !marks ? `Não marcaste nenhuma linha: vão os ${F.fin.length} à final`
        : F.fin.length === 1 ? (clean ? `Só ${esc(F.fin[0])} não cruzou nenhuma das tuas linhas` : `${esc(F.fin[0])} foi quem cruzou menos linhas`)
        : clean ? `${list(F.out)} ${F.out.length === 1 ? 'sai' : 'saem'}: ${F.out.length === 1 ? 'cruzou' : 'cruzaram'} pelo menos uma linha`
        : `Todos cruzaram pelo menos uma linha`;
      const why = !marks ? 'Sem linhas marcadas ninguém sai.'
        : F.fin.length === 1 ? (clean ? `Os outros ${F.out.length} cruzaram pelo menos uma. Não há final: só ficou um.` : `Todos cruzaram alguma. ${esc(F.fin[0])} cruzou ${lines(least)}, menos do que os outros.`)
        : clean ? `${list(F.fin)} não cruzaram nenhuma.`
        : `Vão à final os que cruzaram menos: ${list(F.fin)}, com ${lines(least)} cada.`;
      const next = F.fin.length === 1 ? 'Vês o resultado e como lá chegaste.' : `<b>A seguir:</b> ${F.fin.length > 3 ? `os últimos ${F.fin.length}` : 'a final'} entre ${list(F.fin)}, à melhor de 5: cartas só com leis em que votaram de forma diferente. Respondes primeiro; os votos só aparecem depois.`;
      return `<div class="dec"><p class="dec-k">Isto decidiu</p><h2>${head}</h2>
        <div>${marked().map(l => {
          const x = F.top.filter(p => scoring.crossedOn(F.marks[l.id], l, p));
          return `<div class="xrow"><span class="lt">${esc(l.title)}</span>${lawNotes(l)}<span><span class="mk ${F.marks[l.id] === 'F' ? 'must' : 'never'}">${F.marks[l.id] === 'F' ? 'Tem de passar' : 'Não pode passar'}</span> · ${x.length ? `cruzaram: ${chips(x)}` : 'ninguém cruzou'}</span></div>`;
        }).join('')}</div>
        <p class="dec-next">${why} ${next}</p>
        <button class="btn primary wide" data-act="go-final">${F.fin.length === 1 ? 'Ver o resultado' : F.fin.length > 3 ? 'Começar os confrontos' : 'Começar a final'}</button>${ruleBox(RULE_LINES)}</div>`;
    },
    /** Journey: the front gate. Two cards of equal weight (alone, or two people on one phone); the primer link only when the visitor did not just come from the explainer. */
    door(): string {
      const fromExplainer = /\/explicador\//.test(document.referrer);
      return `<div class="scr gate">
    <div class="gate-h"><h1>${fromExplainer ? 'Já viste como funciona. Agora decide.' : 'Não sabes em quem votar?'}</h1>
    <p class="lede">Leis reais, sem saberes quem as propôs. No fim, vês quem votou como tu.</p></div>
    <div class="gate-two">
      <button type="button" class="gate-card" data-act="go-start">${S.imanPic()}<span class="t"><span class="kick">Sozinho</span><b>O teu percurso</b><span>Do que te preocupa até um partido.</span><small>10 cartas · 15 min</small>
        <span class="gate-route"><em>Temas</em><em>Cartas</em><em>Funil</em><em>Linhas</em><em>Final</em><em>A tua prova</em></span><span class="btn primary">Começar sozinho</span></span></button>
      <button type="button" class="gate-card two" data-act="go-duo">${S.twoPic()}<span class="t"><span class="kick">A dois</span><b>Com alguém</b><span>As mesmas leis, à vez, num telemóvel. Vejam onde concordam.</span><small>8 cartas · 6 min</small>
        <span class="gate-route"><em>Nomes</em><em>8 cartas à vez</em><em>Onde concordam</em></span><span class="btn primary">Jogar a dois</span></span></button>
    </div>
    <div class="gate-foot">${fromExplainer ? '' : '<a class="primer" href="/explicador/"><span class="pk" aria-hidden="true">?</span><span class="t"><b>Antes: como funciona o Parlamento?</b><span>4 histórias curtas · 4 min</span></span><span class="go" aria-hidden="true">→</span></a>'}
    <p class="not">Não é uma recomendação de voto. No fim, ficas com os votos e as regras, não com a nossa opinião.</p></div>
  </div>`;
    },
    /** A dois, first screen: who is playing. Optional; nothing here is stored or sent. */
    names(): string {
      const field = (k: 1 | 2) => `<label class="duo-field">${dot(k)}<input type="text" data-act-input="name${k}" placeholder="Pessoa ${k}" value="${esc(k === 1 ? F.n1 : F.n2)}" maxlength="12" autocomplete="off" enterkeyhint="done"></label>`;
      const mode = (block: boolean, t: string, sub: string) => `<button type="button" class="btn" data-act="duo-mode" data-arg="${block ? 'block' : 'turn'}" aria-pressed="${F.block === block}">${t}<small>${sub}</small></button>`;
      const stage = `<div class="duo-stage"><svg viewBox="0 0 340 170" role="img" aria-label="Dois jogadores">${pontos({ cx: 112, cy: 72, r: 38, fill: DUO_GREY[1], blink: 3.9 })}${pontos({ cx: 228, cy: 72, r: 38, fill: DUO_GREY[2], blink: 5.1, delay: 1.7 })}<text x="112" y="148" data-duo-name="1">${nm(1)}</text><text x="228" y="148" data-duo-name="2">${nm(2)}</text></svg></div>`;
      return `<div class="dec duo-names"><h2>Quem joga?</h2>${stage}<p class="muted small">Só para saberem de quem é a vez. Os nomes ficam neste ecrã e não são guardados.</p>${field(1)}${field(2)}
        <div class="duo-modes" role="group" aria-label="Como jogam">${mode(false, 'Carta a carta', 'troca a cada carta')}${mode(true, 'Um de cada vez', 'troca só uma vez')}</div>
        <p class="small muted">A seguir escolhem até 3 temas, juntos. Os votos dos partidos só aparecem quando os dois responderem.</p>
        <button class="btn primary wide" data-act="go-themes">Escolher os temas</button></div>`;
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
      const goOn = (skip?: string) => scoring.survivors(F.top, markedLines(), skip);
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
      const say = ans === 'skip' ? 'Não sei: não gasta confronto.' : `<span>Pontos desta carta:</span><span class="chips">${F.fin.map(p => { const v = pts(ans as Ans, item.pos[p]); return v === null ? '' : `${chip(p)}<b>+${v}</b>`; }).join('')}</span>`;
      const back = F.rev ? backFace(item, { a: ans as Ans }, say, F.fin, true) : '';
      return `<div class="swp">${head}${swipeCard(item, { rev: F.rev, justRev: F.justRev, back, other: !inMine(item), secret: true })}
        ${F.rev ? `<button class="btn primary wide" data-act="next">Seguinte</button>` : `${swipeButtons()}<div class="ans-row"><button class="link" data-act="ans" data-arg="skip">Não sei</button></div>`}</div>`;
    },
    /**
     * The result tells one story, top to bottom: who you ended with, then the three steps that got you there, each
     * with what decided it. Only the numbers that decided something are shown (no second percentage table), and every
     * confronto says why it gave a point or not, next to the finalists' official positions and the source.
     */
    result(): string {
      if (F.duo) return this.duoResult();
      const fs = finalState(), sc = scoreOf(F.ans);
      const prova = F.journey ? this.prova(fs) : '';
      const finAns = F.fq.map((item, i) => ({ item, a: F.fans[i] })).filter(x => x.a !== undefined);
      const byScore = [...F.fin].sort((a, b) => fs.w[b] - fs.w[a]);
      const score = byScore.map(p => `${esc(p)} ${fs.w[p]}`).join(' · ');
      const pl = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
      const solo = F.fin.length === 1, least = F.fin.length ? crosses(F.fin[0]) : 0;
      const why = solo ? (least === 0 ? `Só ${esc(F.fin[0])} não cruzou nenhuma das tuas linhas vermelhas.` : `${esc(F.fin[0])} foi quem cruzou menos das tuas linhas vermelhas (${pl(least, 'linha', 'linhas')}).`)
        : fs.winner ? `Ganhou a tua final com ${pl(fs.w[fs.winner], 'ponto', 'pontos')}, mais ${fs.w[fs.winner] - (byScore[1] ? fs.w[byScore[1]] : 0)} do que ${esc(byScore[1] ?? '')}.${fs.w[fs.winner] - (byScore[1] ? fs.w[byScore[1]] : 0) <= 1 ? ' Foi por pouco.' : ''}`
        : !F.fans.length ? `Votaram da mesma forma em todas as ${ALL.length} votações do jogo: não há nenhuma que os separe.`
        : 'Nem o desempate os separou: estás mesmo entre eles.';
      const cardsLine = (() => {
        const w = fs.winner; if (!w || !F.ans.some(x => x.a !== 'skip') || sc[w].pct === null) return '';
        const rank = PARTIES.filter(p => (sc[p].pct ?? -1) > (sc[w].pct as number)).length + 1, tied = PARTIES.filter(p => p !== w && sc[p].pct === sc[w].pct).length;
        return ` Nas cartas teve ${sc[w].pct}% de acordo contigo (${rank}.º de ${PARTIES.length} partidos${tied ? `, empatado com mais ${tied}` : ''}).`;
      })();
      // A red line is decisive when, without it, a different set of parties would have gone on.
      const goOn = (skip?: string) => scoring.survivors(F.top, markedLines(), skip);
      const decisive = marked().map(l => ({ l, w: goOn(l.id) })).filter(x => x.w.length !== F.fin.length || x.w.some(p => !F.fin.includes(p)));
      const topCards = F.ans.some(x => x.a !== 'skip') ? `<div class="res-cards"><span class="res-ck">Só pelas cartas</span>${[...rankOf(F.ans)].filter(x => x.pct !== null).slice(0, 3).map(x => `<span class="res-cr" style="--pc:${colorOf(x.p)}"><b>${esc(x.p)}</b><span class="res-bar"><i style="width:${x.pct}%"></i></span><b>${x.pct}%</b></span>`).join('')}</div>` : '';
      const hero = `<div class="res-h" style="--pc:${fs.winner ? colorOf(fs.winner) : 'var(--yellow)'}">
        <span class="rep-k">${fs.winner ? 'O teu resultado' : 'A tua final ficou empatada'}</span>
        <div class="big-who">${(fs.winner ? [fs.winner] : fs.leaders).map(p => `<span><i style="background:${colorOf(p)}"></i>${esc(p)}</span>`).join('')}</div>
        <p class="fullname">${(fs.winner ? [fs.winner] : fs.leaders).map(p => esc(nameOf(p))).join(' · ')}</p>
        ${topCards}<p class="res-why">${why}${solo ? '' : ` <b>${score}</b>.`}${cardsLine}${decisive.length === 1 ? ` Sem uma das tuas linhas vermelhas, seguiam ${list(decisive[0].w)}.` : decisive.length ? ` Se tirasses a linha ${decisive.map(d => F.mo.indexOf(d.l.id) + 1).sort((a, b) => a - b).join(' ou a ')}, o resultado seria outro.` : ''}</p></div>`;

      const step = (n: number, k: string, title: string, body: string) => `<section class="rp-s"><h3><span class="rp-n">${n}</span><span class="rp-k">${k}</span></h3><p class="rp-t">${title}</p>${body}</section>`;

      // 1 · Who fell into the funnel, and with what.
      const where = F.from ? esc(F.fromNote.replace(/<[^>]+>/g, '')) : `Em ${pl(F.ans.length, 'lei', 'leis')} de ${F.themes.map(p => esc(pickLabel(p))).join(', ')}.`;
      const s1 = step(1, F.from === 'cartas' ? 'Da tua mão' : F.from === 'cegas' ? 'Das tuas propostas' : 'Cartas', `Entraram no funil ${chips(F.top)}`,
        `<p class="rep-t">${where}${F.from ? '' : ' Entraram os ' + F.top.length + ' que mais votaram como tu.'}</p>${F.tiedNote ? `<p class="rep-t">${F.tiedNote}</p>` : ''}
        ${F.ans.length ? `<div class="rep-bars">${F.top.map(p => `<div class="ft-r" style="--pc:${colorOf(p)}"><span class="ft-p"><b>${esc(p)}</b></span><span class="ft-m"><span class="ft-bar"><i style="width:${sc[p].pct ?? 0}%"></i></span><b>${sc[p].pct === null ? '—' : sc[p].pct + '%'}</b></span></div>`).join('')}</div>${rankBox(F.ans, F.top)}` : ''}`);

      // 2 · Red lines: who crossed, who left.
      const crossers = F.top.filter(p => crosses(p) > 0);
      const t2 = !marked().length ? 'Não marcaste nenhuma: foram todos à final.' : F.out.length ? `${F.out.length === 1 ? 'Saiu' : 'Saíram'} ${chips(F.out)}` : crossers.length ? 'Todos cruzaram o mesmo número de linhas: foram todos à final.' : 'Ninguém cruzou: foram todos à final.';
      const s2 = step(2, 'Linhas vermelhas', t2, marked().map(l => {
        const x = F.top.filter(p => scoring.crossedOn(F.marks[l.id], l, p));
        return `<div class="rl"><span class="rl-t">${esc(l.title)}</span>${lawNotes(l)}<span class="rl-m"><span class="mk ${F.marks[l.id] === 'F' ? 'must' : 'never'}">${F.marks[l.id] === 'F' ? 'Tem de passar' : 'Não pode passar'}</span> · ${x.length ? `cruzaram: ${chips(x)}` : 'ninguém cruzou'}</span>${decisive.find(d => d.l.id === l.id) ? `<span class="rl-m"><b>Linha decisiva:</b> sem ela seguiam ${chips(decisive.find(d => d.l.id === l.id)!.w)}</span>` : ''}</div>`;
      }).join(''));

      // 3 · The final, confronto by confronto, with the running score and why each one counted or not.
      const run: Record<string, number> = Object.fromEntries(F.fin.map(p => [p, 0]));
      const s3 = solo ? '' : step(3, 'Final', fs.winner ? `${chips([fs.winner])} ganhou: ${score}` : `Empate: ${score}`, finAns.map((x, i) => {
        const law = x.item as Law, a = x.a as Ans;
        const got = a === 'skip' ? [] : F.fin.map(p => [p, pts(a, law.pos[p])] as [string, 0 | 1 | 2 | null]).filter(([, v]) => v !== null) as [string, number][];
        got.forEach(([p, v]) => { run[p] += v; });
        const res = a === 'skip' ? 'Não sei: não contou.' : `Pontos: ${got.map(([p, v]) => `<b>${esc(p)}</b> +${v}`).join(' · ')}`;
        return `<div class="rl won"><span class="rl-n">Carta ${i + 1} de ${finAns.length} · concordas?</span><span class="rl-t">«${esc(law.title.trim())}» · disseste <b>${ANS_LABEL[a]}</b></span>${a === 'skip' ? '' : `${posLine(law, F.fin)}${srcOf(law)}`}<span class="rl-m">${res}</span>${a === 'skip' ? '' : `<span class="rl-sc">${F.fin.map(p => `${esc(p)} ${run[p]}`).join(' · ')}</span>`}</div>`;
      }).join('') || '<p class="rep-t">Sem confrontos.</p>');

      // The short answer: the finalists as bars (final points, as a share of what was possible), or the funnel's card percentages when there was no final.
      const maxPts = 2 * finAns.filter(x => x.a !== 'skip').length;
      const bars = solo ? '' : `<div class="rep-bars res-bars">${byScore.map(p => `<div class="ft-r" style="--pc:${colorOf(p)}"><span class="ft-p"><b>${esc(p)}</b></span><span class="ft-m"><span class="ft-bar"><i style="width:${maxPts ? Math.round(100 * fs.w[p] / maxPts) : 0}%"></i></span><b>${fs.w[p]}</b></span></div>`).join('')}<p class="rep-sub">Pontos na final, em ${maxPts / 2} cartas (máximo ${maxPts}).</p></div>`;
      const rival = solo && F.ans.length ? rankOf(F.ans).filter(x => x.pct !== null && x.p !== F.fin[0])[0]?.p : null;
      const sepTop = F.ans.length ? (!solo && byScore.length > 1 ? separating(F.ans, byScore[0], byScore[1]) : rival ? separating(F.ans, F.fin[0], rival) : '') : '';
      const below = fs.winner && F.ans.some(x => x.a !== 'skip') && sc[fs.winner].pct !== null && PARTIES.filter(p => (sc[p].pct ?? -1) > (sc[fs.winner as string].pct as number)).length >= 3 ? `<p class="note">Nas cartas, ${esc(fs.winner)} ficou abaixo do 3.º lugar: foram as linhas vermelhas e a final que o trouxeram até aqui.</p>` : '';
      const ranOut = F.ranOut ? `<p class="note">Não há mais leis que separem ${list(F.fin)}: a final acabou aqui.</p>` : '';
      return `<div class="dec res">${prova}${F.journey ? this.deputies(fs) : ''}${hero}${below}${ranOut}
        <div class="endbtns"><button class="btn primary wide" data-act="share">Partilhar o jogo</button><button class="btn wide" data-act="home">Jogar outro jogo</button><button class="btn wide" data-act="restart">Jogar outra vez</button></div>
        ${F.journey && canInstall() ? '<p class="prova-dl"><button type="button" class="link" data-act="install">Guardar o Vota tu no telemóvel</button></p>' : ''}${bars}${sepTop}${recap()}<details class="rule rep-fold" data-keep="how"><summary>Como chegaste aqui</summary><div class="rep">${s1}${s2}${s3}<p class="rep-f">Cada passo segue as regras publicadas no jogo; cada lei tem ligação à fonte oficial.</p></div></details>
        ${notRec}${ruleBox(RULE_FINAL)}</div>`;
    },
    /** A dois: the card for whoever's turn it is (dot, name, how many answers matched so far), the hand-over screen between the two halves, and the shared back once both have answered. */
    duoSwipe(): string {
      const law = F.q[F.i], who = F.turn, total = F.q.length, last = F.i + 1 >= total;
      if (F.hand) return `<div class="swp duo-pass"><svg class="duo-scene" viewBox="0 0 340 190" aria-hidden="true">${pontos({ cx: 96, cy: 88, r: 40, fill: DUO_GREY[1], shut: true })}${pontos({ cx: 244, cy: 88, r: 40, fill: DUO_GREY[2], mouth: 'grin', wave: true, blink: 4.6, delay: .8 })}<g transform="translate(134 98)"><g class="pp-hand">${phoneShape(1.5)}</g></g></svg><h2>Passa o telemóvel a ${nm(2)}</h2><p class="muted">${nm(1)} fecha os olhos. A resposta fica escondida.</p><button class="btn primary" data-act="duo-pass">${F.n2.trim() ? `Sou ${nm(2)}` : 'Sou eu'}</button></div>`;
      const a1 = F.ans[F.i], a2 = F.ans2[F.i];
      let back = '';
      if (F.rev && a1 && a2) {
        const like = (a: Ans) => a === 'skip' ? [] : PARTIES.filter(p => law.pos[p] === a);
        const who = (label: string, a: Ans) => a === 'skip' ? '' : `<span>${label}</span>${like(a).length ? chips(like(a)) : '<span class="muted">nenhum partido</span>'}`;
        const kind = pairOf(a1.a, a2.a), v = sayPair(a1.a, a2.a);
        const lists = kind === 'same' ? who('Votaram assim:', a1.a) : who(`Votaram como ${nm(1)}:`, a1.a) + who(`Votaram como ${nm(2)}:`, a2.a);
        const say = `<span class="duo-law">«${esc(law.title.trim())}»</span><span class="duo-verdict ${kind}"><i aria-hidden="true">${v[0]}</i>${v[1]}</span><span class="duo-both"><b>${nm(1)}:</b> ${sayAns(a1.a)} · <b>${nm(2)}:</b> ${sayAns(a2.a)}</span>${lists}`;
        back = backFace(law, a1, say);
      }
      // While the votes are showing, the card is done: the bar stops saying whose turn it is and counts this card too.
      const upTo = F.rev ? F.i + 1 : F.i, same = F.q.slice(0, upTo).filter((_, i) => F.ans[i] && F.ans2[i] && pairOf(F.ans[i].a, F.ans2[i].a) === 'same').length;
      return `<div class="swp duo-n"><p class="duo-who" style="--dg:${DUO_GREY[who]}">${F.rev ? `<b>Iguais até agora: ${same} de ${upTo}</b>` : `${dot(who, 'sm')}<b>Vez de ${nm(who)}</b>${F.i && (!F.block || F.turn === 2) ? `<span>iguais: ${same} de ${F.i}</span>` : ''}`}</p><div class="q-top"><b>${F.i + 1} de ${total}</b>${dots(total, F.i, F.rev)}</div>
        ${swipeCard(law, { rev: F.rev, justRev: F.justRev, back, last })}
        ${F.rev ? `<button class="btn primary wide" data-act="next">${last ? 'Ver o resultado' : 'Próxima carta'}</button>` : `${swipeButtons()}<div class="ans-row"><button class="link" data-act="ans" data-arg="skip">Não sei</button></div>`}</div>`;
    },
    /** A dois: how many cards matched (one square per card), where they split, and who each is closest to. Nothing here is a funnel, a red line or a final. */
    duoResult(): string {
      const n = F.q.length, MIN = 4;
      const pairs = F.q.map((law, i) => ({ law, i, a: F.ans[i], b: F.ans2[i] })).filter(x => x.a && x.b);
      const kinds = pairs.map(x => pairOf(x.a.a, x.b.a));
      const agreed = kinds.filter(k => k === 'same').length;
      // Every card that was not «iguais», with its verdict word (a card both skipped has nothing to show).
      const apart = pairs.filter((x, i) => kinds[i] !== 'same' && (x.a.a !== 'skip' || x.b.a !== 'skip'));
      const likeP = (law: Law, a: Ans) => PARTIES.filter(p => law.pos[p] === a);
      const who = (k: 1 | 2, law: Law, a: Ans) => a === 'skip' ? '' : `<span class="rl-m">Votaram como ${nm(k)}:</span>${likeP(law, a).length ? posLine(law, likeP(law, a)) : '<span class="muted">nenhum partido</span>'}`;
      const splitHtml = apart.length ? apart.map(x => `<details class="rl rl-fold"><summary><span class="rl-t">«${esc(x.law.title.trim())}»</span><span class="rl-m"><b>${sayPair(x.a.a, x.b.a)[1]}.</b> ${nm(1)}: ${sayAns(x.a.a)} · ${nm(2)}: ${sayAns(x.b.a)}</span><span class="rl-more">Ver como votaram</span></summary>${who(1, x.law, x.a.a)}${who(2, x.law, x.b.a)}${srcOf(x.law)}</details>`).join('') : '<p class="rep-t">Todas as respostas foram iguais.</p>';
      const col = (k: 1 | 2, ans: Answered[]) => {
        const said = ans.filter(x => x.a !== 'skip').length;
        // One or two answers say nothing about a party: no percentage until there are enough laws.
        const ranked = said >= MIN ? rankOf(ans).filter(x => x.pct !== null) : [], third = ranked[2]?.pct ?? -1, top = ranked.filter((x, i) => i < 3 || x.pct === third);
        const body = top.length ? top.map(x => `<span class="res-cr" style="--pc:${colorOf(x.p)}"><b>${esc(x.p)}</b><span class="res-bar"><i style="width:${x.pct}%"></i></span><b>${x.pct}%</b></span>`).join('') + `<span class="small muted">Em ${said} leis respondidas.</span>` : `<span class="muted">Poucas respostas para comparar (${said} de ${n}).</span>`;
        return `<div class="duo-col"><h3 style="--dg:${DUO_GREY[k]}">${dot(k, 'sm')}<span>Mais perto de ${nm(k)}</span></h3><div class="res-cards">${body}</div></div>`;
      };
      const saidA = F.ans.filter(x => x.a !== 'skip').length, saidB = F.ans2.filter(x => x.a !== 'skip').length, few = saidA < MIN && saidB < MIN;
      const has = (k: Pair) => kinds.includes(k);
      const legend = [has('same') ? 'verde escuro: iguais' : '', has('half') ? 'verde claro: um absteve-se' : '', has('opp') || has('skip') ? 'branco: diferentes ou sem resposta' : ''].filter(Boolean).join(' · ');
      return `<div class="dec res duo-res"><div class="duo-hero"><span class="kick">${nm(1)} e ${nm(2)}</span><span class="duo-big">${agreed} de ${n}</span><span class="duo-sub">respostas iguais.</span>
          <div class="duo-strip">${pairs.map((x, i) => `<span class="${kinds[i]}" title="${esc(x.law.title.trim())}">${x.i + 1}</span>`).join('')}</div>
          ${legend ? `<span class="small muted">${legend[0].toUpperCase()}${legend.slice(1)}</span>` : ''}</div>
        ${few ? `<p class="muted duo-few">Poucas respostas para comparar com os partidos (${nm(1)}: ${saidA} de ${n}, ${nm(2)}: ${saidB} de ${n}).</p>` : `<div class="duo-cols">${col(1, F.ans)}${col(2, F.ans2)}</div>`}
        <h3 class="duo-h">Onde não coincidiram</h3>${splitHtml}
        <div class="endbtns"><button class="btn primary wide" data-act="share">Partilhar o jogo</button><button class="btn wide" data-act="duo-save" ${F.saved ? 'disabled' : ''}>${F.saved ? 'Guardado' : `Guardar só as respostas de ${nm(1)} no meu registo`}</button><button class="btn wide" data-act="restart">Jogar outra vez</button></div>
        ${notRec}${ruleBox(RULE_DUO)}</div>`;
    },
    view(): string {
      const screens: Record<FStep, () => string> = { door: () => this.door(), names: () => this.names(), disagree: () => this.disagree(), themes: () => this.themes(), swipe: () => this.swipe(), d1: () => this.d1(), lines: () => this.lines(), d2: () => this.d2(), final: () => this.final(), result: () => this.result() };
      return bar(F.duo ? 'A dois' : F.journey ? 'O teu percurso' : 'Funil', this.stepName(), F.journey ? 'Vota tu' : 'Jogos', F.step !== 'door') + (F.step === 'door' || F.duo ? '' : this.funnel()) + `<div class="scr">${screens[F.step]()}</div>` + toast();
    },
    /** Cartas and Às cegas hand their parties over: a fresh Funil that starts at the red lines. */
    /** A link with a theme (?tema=…): a fresh Funil at its first step, that theme already chosen. */
    preset(pick: string): void { F = freshF(); F.themes = [pick]; S.track('start:funil'); },
    /** A dois, from the Jogar door: a fresh two-player round at its names screen. */
    startDuo(): void { F = freshF(); F.journey = true; F.duo = true; F.step = 'names'; S.track('start:duo'); },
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
      const strict = balanced(ALL.filter(l => split(l) && full(l)), 8, inMine, null, true);
      const first = strict.length >= 8 ? strict : [...strict, ...balanced(ALL.filter(l => split(l) && !strict.includes(l)), 8 - strict.length, inMine, null, true)];
      F.lines = first.length >= 8 ? first : [...first, ...balanced(ALL.filter(l => !u.has(l.id) && !first.includes(l)), 8 - first.length, inMine, null, true)];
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
        case 'life': { const id = String(arg), k = F.life.indexOf(id); if (k >= 0) F.life.splice(k, 1); else if (LIFE[id]) F.life.push(id); break; }
        case 'install': installEvt()?.prompt(); break;
        case 'download': downloadJson(); break;
        case 'go-d1': { // journey: no remaining card can change the funnel; the cards not dealt stay undealt
          if (!F.journey) break;
          const n = F.ans.length; F.q = F.q.slice(0, n); F.i = n; F.rev = false; F.justRev = false; F.tb = null; this.afterSwipe();
          break;
        }
        case 'go-duo': F = freshF(); F.journey = true; F.duo = true; F.step = 'names'; S.track('start:duo'); break;
        case 'name1': case 'name2': { // typing: remember it and fix the dot's letter in place; no re-draw (it would drop the focus)
          const k = a === 'name1' ? 1 : 2, v = String(arg ?? '').slice(0, 12);
          if (k === 1) F.n1 = v; else F.n2 = v;
          S.scr.querySelectorAll<HTMLElement>('[data-dot]').forEach(d => { d.textContent = mark(d.dataset['dot'] === '1' ? 1 : 2); });
          S.scr.querySelectorAll<SVGTextElement>('[data-duo-name]').forEach(d => { d.textContent = (d.dataset['duoName'] === '1' ? F.n1 : F.n2).trim() || `Pessoa ${d.dataset['duoName']}`; });
          return;
        }
        case 'go-themes': if (F.duo) F.step = 'themes'; break;
        case 'duo-mode': if (F.duo && F.step === 'names') F.block = arg === 'block'; break;
        case 'duo-pass': if (F.duo && F.hand) { F.hand = false; F.turn = 2; } break;
        case 'duo-save': if (F.duo && !F.saved) { record(F.ans, 'duo'); F.saved = true; } break;
        case 'go-swipe': if (F.duo) { F.q = dealCards(F.themes, 8, []); F.cap = 8; F.r0 = 0; F.ans = []; F.ans2 = []; F.turn = 1; F.hand = false; F.i = 0; F.rev = false; F.tb = null; F.step = 'swipe'; break; }
          F.q = dealCards(F.themes, F.journey ? 3 : 8, F.life); F.cap = 10; F.r0 = 0; F.ans = []; F.i = 0; F.rev = false; F.tb = null; F.step = 'swipe'; break;
        case 'ans':
          if (F.rev) return; // once the votes are shown the answer is closed
          if (F.duo && F.step === 'swipe') {
            if (F.hand) return;
            if (F.turn === 1) { // the first player: the card stays shut
              F.ans[F.i] = { law: F.q[F.i], a: arg as Ans };
              if (!F.block) F.hand = true;
              else if (F.i + 1 >= F.q.length) { F.i = 0; F.hand = true; } // all answered: the phone changes hands once
              else F.i++;
            }
            else { F.ans2[F.i] = { law: F.q[F.i], a: arg as Ans }; F.rev = true; F.justRev = true; }
            break;
          }
          if (F.step === 'swipe') F.ans[F.i] = { law: F.q[F.i], a: arg as Ans };
          else if (F.step === 'final') F.fans[F.i] = arg as FinalAns;
          F.rev = true; F.justRev = true; break;
        case 'next':
          F.rev = false; F.justRev = false;
          if (F.duo && F.step === 'swipe') { F.turn = F.block ? 2 : 1; F.i++; if (F.i >= F.q.length) F.step = 'result'; break; }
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
          const least = Math.min(...F.top.map(p => crosses(p)));
          F.fin = F.top.filter(p => crosses(p) === least); F.out = F.top.filter(p => crosses(p) > least); F.step = 'd2';
          break;
        }
        case 'go-final': {
          F.fq = []; F.fans = []; F.sudden = null;
          if (F.fin.length < 2) { endFinal(false); break; }
          const item = nextFinalItem(F.fin);
          if (!item) { endFinal(true); break; }
          F.fq.push(item); F.i = 0; F.rev = false; F.step = 'final'; break;
        }
        case 'restart': if (F.duo) { if (F.step === 'names') break; const n1 = F.n1, n2 = F.n2, block = F.block; F = freshF(); F.block = block; F.journey = true; F.duo = true; F.step = 'themes'; F.n1 = n1; F.n2 = n2; S.track('start:duo'); } else if (F.journey) { if (F.step !== 'door') { this.startJourney(); F.step = 'themes'; } } else this.restartPlain(); resetAnim(); break;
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
        if (F.step === 'result' && !F.finished) { F.finished = true; S.track('finish:' + gameName() + (F.journey && !F.duo ? bucket() : '')); }
      }
      render(before !== F.step + F.i);
    },
    after(): void { if ((F.step === 'swipe' && !F.hand) || F.step === 'final') { if (!flipIn(F)) bindSwipe(v => this.act('ans', v)); } }
  };

  return Funil;
}
