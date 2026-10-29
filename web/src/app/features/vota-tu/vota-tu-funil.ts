import { Law } from './vota-tu-data';
import { Ans, Answered, Arg, FinalAns, FinalItem, Tb, has, isPair, lawsOf } from './vota-tu-types';
import { Game, Shared } from './vota-tu-shared';

/* Game 1 · Funil: from what worries you to one party (cards, red lines, a final of locked cards). */
export function createFunil(S: Shared): Game & { begin(from: 'cartas' | 'cegas', init: { ans?: Answered[]; q: Law[]; top: string[] }, note: string): void; startLines(note?: string): void; preset(pick: string): void } {
  const { PARTIES, nameOf, colorOf, PICKS, inPicks, pickLabel, ALL, byDate, TODAY, neutralMap, POOL_RULE, balanced, dealCards, pts, scoreOf, rankOf, shortlist, isTie, RULE_SCORE, countsLine, esc, dt, chip, chips, list, themeLabel, shortTheme, posGrid, lawNotes, separating, posLine, recap, srcOf, notRec, dots, ANS_LABEL, resultLine, ruleBox, rankBox, resetAnim, TITLE_CLAMP, swipeCard, swipeButtons, bindSwipe, flipIn, backFace, saveCad, sameAnswer, closeNote, splits, bar, toast, render } = S;

  type FStep = 'themes' | 'swipe' | 'd1' | 'lines' | 'd2' | 'final' | 'result';
  interface FState {
    step: FStep; themes: string[]; q: Law[]; i: number; ans: Answered[]; rev: boolean; justRev: boolean; tb: Tb | null;
    top: string[]; tiedNote: string; lines: Law[]; marks: Record<string, 'F' | 'C'>; fin: string[]; out: string[];
    fq: FinalItem[]; fans: FinalAns[]; sudden: { at: number; among: string[] } | null; from: 'cartas' | 'cegas' | null; fromNote: string;
    noPairs?: boolean; ranOut?: boolean; tbN?: number;
    /** Neutral colour per party for the blind first round; order in which red lines were marked; flash the point after a changed pick. */
    nc: Record<string, string>; mo: string[]; flash?: boolean;
  }
  const RULE_LINES = 'Aparecem 8 leis que dividiram os partidos do teu funil. Marcas 3 linhas (até 5 quando entram mais de 4 partidos), cada uma como «tem de passar» ou «não pode passar»; nunca menos de 3, para uma só linha não decidir o funil. Cruza a linha quem votou ao contrário; abstenção, ausência ou falta de posição no registo da votação não cruzam. Seguem os que cruzaram menos linhas (nenhuma, se algum partido não cruzou nenhuma). Se só um seguir, é o resultado e não há final.';
  const RULE_FINAL = 'Só leis em que os finalistas votaram de forma diferente: primeiro dos teus temas e de autores ainda não usados, e dentro de cada grupo as que mais os dividem; nunca duas do mesmo tema e dia. Respondes a cada carta sem veres os votos e a resposta fica fechada. Depois cada finalista ganha 2 pontos se votou como tu, 1 se um dos lados se absteve, 0 se votou ao contrário, e os pontos somam-se. «Não sei» não conta. São até 5 cartas: acaba antes se já ninguém pode apanhar o primeiro. Se houver empate, até 2 cartas de desempate entre os empatados; se continuar, fica empate. Se acabarem as leis que os separam, a final acaba aí e o ecrã diz.';
  const freshF = (): FState => ({ step: 'themes', themes: [], q: [], i: 0, ans: [], rev: false, justRev: false, tb: null, top: [], tiedNote: '', lines: [], marks: {}, fin: [], out: [], fq: [], fans: [], sudden: null, from: null, fromNote: '', nc: neutralMap(), mo: [] });
  let F = freshF();
  /** `F.themes` holds pick keys (vota-tu-shared.ts): a theme ('social') or one of its sub-themes ('social:saude'), one per theme, up to 3. */
  const inMine = (l: Law) => !F.themes.length || inPicks(F.themes, l);
  const themeOfPick = (pick: string): string => pick.split(':')[0];
  const usedF = () => new Set([...F.q, ...F.lines, ...F.fq.flatMap(lawsOf)].map(l => l.id));
  const crossedOn = (k: 'F' | 'C' | undefined, law: Law, p: string) => (k === 'F' && law.pos[p] === 'C') || (k === 'C' && law.pos[p] === 'F');
  const marked = () => F.lines.filter(l => F.marks[l.id]);
  /** Fewer than 3 lines would let one tap decide the funnel. */
  const MIN_LINES = 3;
  const maxLines = () => F.top.length > 4 ? 5 : 3;
  const crosses = (p: string) => marked().filter(l => crossedOn(F.marks[l.id], l, p)).length;
  function finalWins(parties: string[]): Record<string, number> {
    const w: Record<string, number> = Object.fromEntries(parties.map(p => [p, 0]));
    // Every card scores each finalist 2 / 1 / 0 against your answer (the same rule as the first round); the totals decide.
    F.fans.forEach((a, i) => { const it = F.fq[i]; if (a === 'skip' || isPair(it)) return; for (const p of parties) { const v = pts(a as Ans, it.pos[p]); if (v !== null) w[p] += v; } });
    return w;
  }
  function finalState() {
    const w = finalWins(F.fin), sorted = Object.entries(w).sort((a, b) => b[1] - a[1]);
    const leaders = sorted.filter(([, n]) => n === sorted[0][1]).map(([p]) => p);
    return { w, sorted, leaders, winner: leaders.length === 1 ? leaders[0] : null };
  }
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
    F.step = 'result'; F.ranOut = ranOut;
    const fs = finalState();
    saveCad('funil', fs.winner ? `resultado: ${fs.winner}` : `final empatada: ${fs.leaders.join(' · ')}`);
    saveCad('funilP', fs.winner ? [fs.winner] : fs.leaders);
  }

  const Funil = {
    stageOf(): number { return ({ themes: 0, swipe: 0, d1: 1, lines: 1, d2: 2, final: 2, result: 3 } as Record<FStep, number>)[F.step]; },
    stepName(): string {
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
      const q = F.themes.length ? dealCards(F.themes, 8) : [];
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
        <details class="rule"><summary>O que é um tema?</summary><p>Cada tema junta as comissões do Parlamento que tratam desse assunto (os mesmos seis temas de todo o site). As tuas 8 cartas são leis reais desses temas.</p></details></div>
        <div class="tiles" role="group" aria-label="Temas">${PICKS.map(t => {
          const k = at(t.key), on = k >= 0;
          return `<button type="button" class="tile" data-act="theme" data-arg="${esc(t.key)}" aria-pressed="${on}" ${!on && (F.themes.length >= 3 || !t.count) ? 'disabled' : ''}><span class="tname">${on ? `<em class="tnum">${k + 1}</em>` : `<i class="tsq" style="background:${esc(t.color)}"></i>`}${esc(t.label)}</span><small class="n">${t.count} leis</small></button>`;
        }).join('')}</div>${narrow}
        <div class="ready"><p>${!F.themes.length ? 'Escolhe pelo menos um.' : `<b>8 cartas</b>, metade aprovadas e metade rejeitadas. ${outside ? `Os teus temas dão ${8 - outside}; <b>${outside === 1 ? '1 vem de outro tema' : outside + ' vêm de outros temas'}</b>, marcada${outside === 1 ? '' : 's'}.` : 'Todas dos teus temas.'}`}</p>
          <button class="btn primary wide" data-act="go-swipe" ${F.themes.length ? '' : 'disabled'}>Começar</button></div>`;
    },
    swipe(): string {
      const law = F.q[F.i], a = F.ans[F.i];
      const isTb = F.tb && F.i === F.q.length - 1 && F.tb.law === law;
      const back = F.rev ? backFace(law, a) : '';
      return `<div class="swp">${isTb && F.tb ? `<p class="tb-k">Carta de desempate</p><p class="small muted">Há partidos empatados a ${F.tb.pct}% no limite do funil (o 5.º lugar). Esta lei divide-os. Conta como as outras.</p>` : ''}
        <div class="q-top"><b>${F.i + 1} de ${F.q.length}</b>${dots(F.q.length, F.i, F.rev)}</div>
        ${swipeCard(law, { rev: F.rev, justRev: F.justRev, back, last: F.i + 1 >= F.q.length, other: !inMine(law) })}
        ${F.rev ? `<button class="btn primary wide" data-act="next">${F.i + 1 < F.q.length ? 'Próxima carta' : 'Ver quem entrou no funil'}</button>` : `${swipeButtons()}<div class="ans-row"><button class="link" data-act="ans" data-arg="skip">Não sei</button></div>`}</div>`;
    },
    d1(): string {
      if (!F.top.length) return `<div class="dec"><h2>Nada para contar</h2><p class="muted">Respondeste «não sei» a todas.</p><button class="btn primary" data-act="restart">Recomeçar</button></div>`;
      // Wide screens: result left, receipt right (always open). Phones: the receipt is a tap. Its totals repeated the table, so they are gone.
      const wide = window.matchMedia('(min-width: 760px)').matches;
      return `<div class="dgrid"><div class="dec"><p class="dec-k">Isto decidiu</p><h2>Os teus ${F.top.length} entraram no funil</h2>
        ${F.tiedNote ? `<p class="note">${F.tiedNote}</p>` : ''}${sameAnswer(F.ans)}${closeNote(F.ans, F.top)}
        ${countsLine(F.ans, F.top)}
        ${sameAnswer(F.ans) ? '<button class="btn primary wide" data-act="restart">Responder outra vez</button><button class="btn wide" data-act="go-lines">Continuar assim mesmo: escolher as linhas vermelhas</button>' : '<button class="btn primary wide" data-act="go-lines">Escolher as linhas vermelhas</button>'}${rankBox(F.ans, F.top)}${ruleBox(RULE_SCORE + ' ' + POOL_RULE)}</div>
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
          const x = F.top.filter(p => crossedOn(F.marks[l.id], l, p));
          return `<div class="xrow"><span class="lt">${esc(l.title)}</span>${lawNotes(l)}<span><span class="mk ${F.marks[l.id] === 'F' ? 'must' : 'never'}">${F.marks[l.id] === 'F' ? 'Tem de passar' : 'Não pode passar'}</span> · ${x.length ? `cruzaram: ${chips(x)}` : 'ninguém cruzou'}</span></div>`;
        }).join('')}</div>
        <p class="dec-next">${why} ${next}</p>
        <button class="btn primary wide" data-act="go-final">${F.fin.length === 1 ? 'Ver o resultado' : F.fin.length > 3 ? 'Começar os confrontos' : 'Começar a final'}</button>${ruleBox(RULE_LINES)}</div>`;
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
      const fs = finalState(), sc = scoreOf(F.ans);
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
      const goOn = (skip?: string) => { const c = F.top.map(p => [p, marked().filter(l => l.id !== skip && crossedOn(F.marks[l.id], l, p)).length] as const); const m = Math.min(...c.map(x => x[1])); return c.filter(x => x[1] === m).map(x => x[0]); };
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
        const x = F.top.filter(p => crossedOn(F.marks[l.id], l, p));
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
      return `<div class="dec res">${hero}${below}${ranOut}
        <div class="endbtns"><button class="btn primary wide" data-act="share">Partilhar o jogo</button><button class="btn wide" data-act="home">Jogar outro jogo</button><button class="btn wide" data-act="restart">Jogar outra vez</button></div>
        ${bars}${sepTop}${recap()}<details class="rule rep-fold" data-keep="how"><summary>Como chegaste aqui</summary><div class="rep">${s1}${s2}${s3}<p class="rep-f">Cada passo segue as regras publicadas no jogo; cada lei tem ligação à fonte oficial.</p></div></details>
        ${notRec}${ruleBox(RULE_FINAL)}</div>`;
    },
    view(): string {
      const screens: Record<FStep, () => string> = { themes: () => this.themes(), swipe: () => this.swipe(), d1: () => this.d1(), lines: () => this.lines(), d2: () => this.d2(), final: () => this.final(), result: () => this.result() };
      return bar('Funil', this.stepName()) + this.funnel() + `<div class="scr">${screens[F.step]()}</div>` + toast();
    },
    /** Cartas and Às cegas hand their parties over: a fresh Funil that starts at the red lines. */
    /** A link with a theme (?tema=…): a fresh Funil at its first step, that theme already chosen. */
    preset(pick: string): void { F = freshF(); F.themes = [pick]; },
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
    },
    act(a: string, arg: Arg): void {
      const before = F.step + F.i;
      switch (a) {
        case 'theme': { const id = String(arg), k = F.themes.findIndex(p => themeOfPick(p) === id); if (k >= 0) F.themes.splice(k, 1); else if (F.themes.length < 3) F.themes.push(id); break; }
        case 'sub': { const id = String(arg), k = F.themes.findIndex(p => themeOfPick(p) === themeOfPick(id)); if (k >= 0) F.themes[k] = id; break; }
        case 'go-swipe': F.q = dealCards(F.themes, 8); F.ans = []; F.i = 0; F.rev = false; F.tb = null; F.step = 'swipe'; break;
        case 'ans':
          if (F.rev) return; // once the votes are shown the answer is closed
          if (F.step === 'swipe') F.ans[F.i] = { law: F.q[F.i], a: arg as Ans };
          else if (F.step === 'final') F.fans[F.i] = arg as FinalAns;
          F.rev = true; F.justRev = true; break;
        case 'next':
          F.rev = false; F.justRev = false;
          if (F.step === 'swipe') { F.i++; if (F.i >= F.q.length) this.afterSwipe(); }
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
        case 'restart': F = freshF(); resetAnim(); break;
      }
      render(before !== F.step + F.i);
    },
    after(): void { if (F.step === 'swipe' || F.step === 'final') { if (!flipIn(F)) bindSwipe(v => this.act('ans', v)); } }
  };

  return Funil;
}
