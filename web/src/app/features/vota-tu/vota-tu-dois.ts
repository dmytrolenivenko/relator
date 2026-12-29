import { Law } from './vota-tu-data';
import { Answered, Arg } from './vota-tu-types';
import { Game, Shared } from './vota-tu-shared';
import { entry, fieldShort, namesPane } from './vota-tu-entry';
import { dateNum } from '../../core/format';
import { CITIZEN, phoneShape } from './pontos';

/** A person of A dois: a disc with the plain account icon, never a face (plan-abertura rule 6; owner 10-12-2026: no smiles). */
const person = (o: { cx: number; cy: number; r: number; fill: string }): string => {
  const k = (o.r * 1.5) / 24, x = o.cx - 12 * k, y = o.cy - 12 * k;
  return `<circle cx="${o.cx}" cy="${o.cy}" r="${o.r}" fill="${o.fill}"/><g transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${k.toFixed(3)})" fill="#fff"><circle cx="12" cy="8" r="4.2"/><path d="M4.6 20.4c.6-3.9 3.7-6.5 7.4-6.5s6.8 2.6 7.4 6.5Z"/></g>`;
};
import { isSmallMatter } from './scoring';
import { ranAs } from './candidaturas';
import * as ds from './dois';

/*
 * Game · «A dois · A linha» (Máscaras Fora plan §12; redrawn 20-11-2026 onto the Funil's card). The only game for two, made a game about the two
 * people. One card, the Funil's swipe card, passed between them: the one holding the phone answers, hands it over (the hand-over scene, eyes
 * shut), the other answers, and the card flips for both: the verdict (Iguais / Quase / Separaram-se / Não conta), both answers and who voted like
 * each. The next card starts with whoever holds the phone, so it changes hands once a card. Over it all, the game's own picture: the line
 * between the two (line()), which pulls them together or pushes them apart and shows the candidacies between them. Eight cards from where people split (the most evenly divided laws first, never a small matter, balanced by
 * candidacy). Then «O acordo»: up to three cards where they split come back and the two settle one answer or tap «Sem acordo»; the end is a sentence
 * («O vosso acordo: em 6 de 8 leis têm uma posição comum…»), counts only, candidacies (AD once) and, small, «concorreu como CDU» after the reveal.
 * Names stay on screen; only the first player's answers can go to «O meu registo». Rules are pure functions in dois.ts
 * (tests: tools/test/vota-tu-dois.test.mjs). Docs: docs/funcionalidades.md (1.46), design.md §13.1.
 */
export function createDois(S: Shared): Game {
  const { UNITS, PARTIES, GROUPS_OF, ALL, esc, chip, chips, ruleBox, bar, toast, render } = S;

  type Step = 'inicio' | 'mesa' | 'acordo' | 'fim';
  type Pi = 0 | 1;
  interface DState {
    step: Step; names: [string, string];
    deck: Law[]; i: number; A: [ds.Answers, ds.Answers];
    /** Whose turn it is, whether the hand-over screen is up, and the card's flip (rev; justRev = flip it on this render). */
    turn: Pi; hand: boolean; rev: boolean; justRev: boolean;
    settle: number[]; joint: ds.Joint; saved: boolean; img: string;
  }
  const fresh = (keep?: DState): DState => ({ step: 'inicio', names: keep?.names ?? ['', ''], deck: [], i: 0, A: [[], []], turn: 0, hand: false, rev: false, justRev: false, settle: [], joint: {}, saved: false, img: '' });
  let D = fresh();
  let gameNo = 0;

  const RULE_D = `Duas pessoas, as mesmas ${ds.N_CARDS} leis, num só telemóvel. Respondem à vez, sem ver a resposta do outro; as respostas só aparecem quando os dois responderam. A linha junta-vos quando respondem igual e afasta-vos quando respondem ao contrário («Quase» conta metade, «não sei» não conta); cada candidatura fica mais perto de quem ela votou como mais vezes. As leis saem dos temas que escolheram: primeiro as que mais dividem os partidos (a favor e contra o mais igual possível), nunca as de interesse muito local, equilibradas para que nenhuma candidatura tenha votado a favor em tudo ou contra em tudo. «Iguais» é a mesma resposta; «Quase», uma abstenção contra uma posição; «Separaram-se», a favor contra contra; «Não conta», um «não sei». Em «O acordo» voltam até ${ds.MAX_SETTLE} leis em que se separaram (as de a favor contra contra primeiro): escolhem uma posição comum ou «Sem acordo». «Posição comum» é uma resposta igual (nunca «não sei») ou uma que decidiram juntos. «Quem mais votou como o vosso acordo» conta, em cada candidatura, as leis comuns em que votou exatamente assim (a AD, o PSD e o CDS-PP, só conta quando os dois votaram assim); o mais alto, por (n+1)/(m+2), e os empatados todos; só diz um nome com ${ds.MIN_NAME} ou mais leis, e só de uma candidatura que votou em pelo menos metade delas. Contagens, nunca percentagens. Os nomes ficam neste ecrã; só as respostas do primeiro jogador podem ir para «O meu registo». Votos verificados a ${dateNum(S.d.verified)}.`;

  /* ---------- The two players ---------- */
  const plain = (pi: Pi): string => D.names[pi].trim() || `Pessoa ${pi + 1}`;
  const nm = (pi: Pi): string => esc(plain(pi));
  const ini = (pi: Pi): string => (Array.from(D.names[pi].trim())[0] ?? String(pi + 1)).toUpperCase();
  const mark = (pi: Pi): string => ini(0) === ini(1) ? String(pi + 1) : ini(pi);
  const dot = (pi: Pi, size = ''): string => `<span class="duo-dot ${size}" data-dm-dot="${pi}" style="--dg:${CITIZEN[pi]}">${esc(mark(pi))}</span>`;

  const law = (): Law => D.deck[D.i];
  const answered = (pi: Pi, i = D.i): boolean => D.A[pi][i] !== undefined;
  const both = (): boolean => answered(0) && answered(1);
  const lead = (l: Law): string => esc(S.cardLead(l) ?? l.title);
  const items = (pi: Pi): { law: Law; a: ds.Ans }[] => D.deck.flatMap((l, i) => D.A[pi][i] !== undefined ? [{ law: l, a: D.A[pi][i]! }] : []);
  const commonItems = (): { law: Law; a: ds.Ans }[] => D.deck.flatMap((l, i) => { const c = ds.commonOf(i, D.A[0], D.A[1], D.joint); return c ? [{ law: l, a: c }] : []; });
  /** The groups (not candidacies: evidence is by group) that took the same position as an answer, among those the reader chose to compare. */
  /** The candidacies that voted exactly this way (every group of it: «AD», never «PSD CDS-PP» apart, panel 2026-12-04), in seat order. */
  /** A candidacy as a chip, with «concorreu como CDU» small when its list had another name (plan R6). */
  const cand = (c: string): string => { const ra = ranAs(S.CANDS.find(x => x.code === c)); return `${chip(c)}${ra ? `<small class="cq-ran2"> concorreu como ${esc(ra)}</small>` : ''}`; };
  /** «IL, BE e JPP»: commas, «e» before the last; «concorreu como» goes in a note (ranNote), never mid-sentence. */
  const names = (cs: string[]): string => { const c = cs.map(x => chip(x)); return c.length < 2 ? c.join('') : `${c.slice(0, -1).join(', ')} e ${c[c.length - 1]}`; };
  const ranNote = (cs: string[]): string => { const r = [...new Set(cs)].map(c => { const ra = ranAs(S.CANDS.find(x => x.code === c)); return ra ? `${esc(c)} concorreu como ${esc(ra)}` : ''; }).filter(Boolean); return r.length ? `<p class="small muted">${r.join('; ')}.</p>` : ''; };

  /* ---------- Start ---------- */
  function startGame(): void {
    // Only laws of the chosen themes (S.temaHas): a life card used to bring its whole committee in.
    const pool = ALL.filter(S.temaHas());
    // Every law dealt is marked as seen at once, so «Jogar outra vez» deals new ones (the same 8 came back before).
    const seen = S.SEEN;
    const slice = ds.splitPool(pool, PARTIES, isSmallMatter, seen, ds.N_CARDS * 4);
    // «O mais importante» takes the biggest share of the deck (S.temaDeal), the balance rules picking inside each share.
    D.deck = S.temaDeal(S.temaKey(), ds.N_CARDS, (ok, m) => S.balanced(slice.filter(ok), m, () => true, l => !isSmallMatter(l.title), true));
    if (D.deck.length < ds.N_CARDS) D.deck = [...D.deck, ...slice.filter(l => !D.deck.includes(l))].slice(0, ds.N_CARDS);
    S.markSeen(D.deck.map(l => l.id));
    D.i = 0; D.A = [[], []]; D.turn = firstOf(0); D.hand = false; D.rev = false; D.justRev = false; D.joint = {}; D.settle = [];
    D.step = D.deck.length ? 'mesa' : 'inicio';
    if (D.deck.length) S.track('start:duo');
  }

  /* ---------- Screens ---------- */
  /** How many laws the chosen themes hold. */
  const nIn = (): number => ALL.filter(S.temaHas()).length;
  function inicio(): string {
    return entry(S, { game: 'duo', lead: 'As mesmas leis para os dois, num só telemóvel.', field: { min: 2 }, topics: {}, own: { label: 'Nomes', view: () => namesPane(D.names[0], D.names[1]) },
      names: () => [D.names[0], D.names[1]], start: () => api.act('dm-go', undefined),
      status: () => ({ needTopic: !S.temaOn(), fieldShort: fieldShort(S, 2), n: nIn(), play: ds.N_CARDS, need: ds.N_CARDS, names: S.temaNames(S.temaKey()) }) });
  }
  /**
   * The game's own picture, the way the bracket is Às cegas' and the funnel is the Funil's: one line with the two players at its ends. Every
   * card moves them: equal answers pull them together, opposite ones push them apart (Iguais 0, Quase ½, Separaram-se 1, «não sei» nothing).
   * The candidacies sit on the line between them, nearer the one they voted like more often, so it answers the game's own question, «quem
   * está entre nós?». Neutral dots while playing (the card's back already names who voted like whom); colour and name on the end picture.
   * Positions glide (S.anim) from where they were.
   */
  const UNIT_VOTE = (l: Law, u: string): ds.Ans | null => { const gs = GROUPS_OF(u).length ? GROUPS_OF(u) : [u], v = l.pos[gs[0]]; return v && gs.every(g => l.pos[g] === v) ? v as ds.Ans : null; };
  /** «Concordaram em N de 8»: one segment per law, green when equal, amber when almost, red when split, grey until revealed. Counts only. */
  function agree(idx: number[], final = false): string {
    const n = D.deck.length, same = idx.filter(i => ds.kindOf(D.A[0][i]!, D.A[1][i]!) === 'same').length;
    // On the result the dial counts what the headline counts, «em comum» = iguais + combinadas (playtest 14-12-2026 r2: «Em comum: 2 de 8»
    // above «0 de 8 iguais» read as a contradiction). A law settled in «O acordo» is its own colour.
    const kindAt = (i: number): string => { const k = ds.kindOf(D.A[0][i]!, D.A[1][i]!); return final && k !== 'same' && ds.commonOf(i, D.A[0], D.A[1], D.joint) ? 'comb' : k; };
    const seg = D.deck.map((_, i) => `<i class="${idx.includes(i) ? kindAt(i) : ''}"></i>`).join('');
    if (final) { const c = idx.filter(i => !!ds.commonOf(i, D.A[0], D.A[1], D.joint)).length;
      return `<div class="dm-ag" role="img" aria-label="Posição comum em ${c} de ${n} leis"><span class="dm-agn"><b>${c}</b> de ${n}</span><span class="dm-ags">${seg}</span><small>em comum</small></div>`; }
    return `<div class="dm-ag" role="img" aria-label="Concordaram em ${same} de ${n} leis"><span class="dm-agn"><b>${same}</b> de ${n}</span><span class="dm-ags">${seg}</span><small>${same === 1 ? 'igual' : 'iguais'}</small></div>`;
  }
  function line(final = false): string {
    const upto = D.rev || D.step !== 'mesa' ? D.i + 1 : D.i, idx = D.deck.map((_, i) => i).filter(i => i < upto && both2(i));
    const DIFF: Record<string, number | null> = { same: 0, half: .5, opp: 1, skip: null };
    const ds2 = idx.map(i => DIFF[ds.kindOf(D.A[0][i]!, D.A[1][i]!)]).filter((x): x is number => x !== null);
    const d = ds2.length ? ds2.reduce((a, b) => a + b, 0) / ds2.length : .5, gap = 24 + 62 * d, p1 = 50 - gap / 2, p2 = 50 + gap / 2;
    const units = UNITS.map((u, k) => {
      let a = 0, b = 0, m = 0;
      for (const i of idx) { const v = UNIT_VOTE(D.deck[i], u), x = D.A[0][i], y = D.A[1][i]; if (!v || x === 'skip' || y === 'skip') continue; m++; if (v === x) a++; if (v === y) b++; }
      return { u, k, t: m ? .5 + (b - a) / (2 * m) : (k + 1) / (UNITS.length + 1), m };
    }).sort((x, y) => x.t - y.t);
    const rows: number[] = []; let lastX = -99, row = 0;
    const dots = units.map(o => { const x = p1 + o.t * (p2 - p1); row = x - lastX < 5 ? (row + 1) % 3 : 0; lastX = x; rows.push(row);
      return `<span class="dm-c r${row}" ${S.anim('dmc' + o.u, { left: x.toFixed(2) + '%', '--c': final ? S.colorOf(o.u) : '#8B958E' })}></span>`; }).join('');
    // On the end picture the names go in one row under the line, in the line's order: dots alone would be colour alone.
    const order = final ? `<p class="dm-order"><b>${nm(0)}</b><span class="chips">${units.map(o => chip(o.u)).join('')}</span><b>${nm(1)}</b></p>` : '';
    const k = D.rev && both() ? ds.kindOf(D.A[0][D.i]!, D.A[1][D.i]!) : null;
    const pl = (pi: Pi, x: number) => `<span class="dm-pl p${pi + 1} ${k ? 'go' : ''}" ${S.anim('dmp' + pi, { left: x.toFixed(2) + '%' })}><svg viewBox="0 0 64 60" aria-hidden="true">${person({ cx: 32, cy: 30, r: 19, fill: CITIZEN[pi] })}</svg><b>${nm(pi)}</b></span>`;
    const same = idx.filter(i => ds.kindOf(D.A[0][i]!, D.A[1][i]!) === 'same').length, opp = idx.filter(i => ds.kindOf(D.A[0][i]!, D.A[1][i]!) === 'opp').length;
    // Every answered law in one of the four kinds, so the numbers add up to the total (panel 2026-12-04: «3 iguais · 1 separados» under «5 de 8»);
    // at the end, the laws the two settled in «O acordo» too: iguais + combinadas = «posições em comum».
    const half = idx.filter(i => ds.kindOf(D.A[0][i]!, D.A[1][i]!) === 'half').length, skip = idx.filter(i => ds.kindOf(D.A[0][i]!, D.A[1][i]!) === 'skip').length;
    const settled = final ? Math.max(0, sentences().cc.common - sentences().cc.same) : 0;
    const kinds = [[same, same === 1 ? 'igual' : 'iguais'], [half, 'quase'], [opp, opp === 1 ? 'separado' : 'separados'], [skip, 'com «não sei»']].filter(([n]) => n).map(([n, w]) => `<b>${n}</b> ${w}`).join(' · ');
    const cap = idx.length ? `${kinds}${settled ? ` · <b>${settled}</b> ${settled === 1 ? 'combinada' : 'combinadas'}` : ''}` : '● = partido';
    return `<section class="dm-line ${final ? 'fin' : ''}" aria-label="${esc(plain(0))} e ${esc(plain(1))}: ${same} respostas iguais e ${opp} opostas em ${idx.length} leis"><div class="dm-tr"><i class="dm-gap" ${S.anim('dmg', { left: p1.toFixed(2) + '%', width: (p2 - p1).toFixed(2) + '%' })}></i>${dots}${pl(0, p1)}${pl(1, p2)}</div>${order}${agree(idx, final)}<p class="dm-cap">${cap}</p></section>`;
  }
  /** Who answers this card first: the one holding the phone after the last reveal, so it changes hands once a card. */
  const firstOf = (i: number): Pi => (i % 2) as Pi;
  /** The back of the card once both are in: the verdict, both answers, who voted like each (by group). */
  function back(): string {
    const l = law(), a = D.A[0][D.i]!, b = D.A[1][D.i]!, k = ds.kindOf(a, b), sym = k === 'same' ? '=' : k === 'half' ? '½' : k === 'opp' ? '≠' : '?';
    // «Duas filas» like every game (S.sides, owner pick 11-12-2026): the same answer = «Como vocês» / «Ao contrário»; different answers = «A favor» / «Contra».
    const lists = S.sides(S.sidesOf(l, k === 'same' ? a : 'skip', UNITS), k !== 'same' || a === 'skip', false, 'vocês');
    return `<div class="fb dm-rev"><p class="fb-t">${lead(l)}</p><p class="duo-verdict ${k}"><i aria-hidden="true">${sym}</i>${ds.VERDICT[k]}</p><p class="dm-both">${dot(0, 'sm')}<b>${nm(0)}:</b> ${ds.ANSWER[a]}<br>${dot(1, 'sm')}<b>${nm(1)}:</b> ${ds.ANSWER[b]}</p>${lists}</div>`;
  }
  /**
   * «Mais perto» (S.strip): closest to BOTH, as the end screen's «O acordo» picks it (ds.closestOf over the laws the two answered alike: likeOf,
   * likeKey, on at least half the laws and MIN_NAME: ds.minLaws). Only laws both answered and revealed count, so a hidden answer is never given away.
   */
  function live(): string {
    const upto = D.rev ? D.i + 1 : D.i;
    const it = D.deck.flatMap((l, i) => { if (i >= upto) return []; const c = ds.commonOf(i, D.A[0], D.A[1], D.joint); return c ? [{ law: l, a: c }] : []; });
    const need = ds.minLaws(it.length); // common answers are never «não sei»
    const fit = ds.fitsOf(UNITS, it);
    return S.strip(UNITS.map(u => { const x = ds.likeOf(u, it); return { u, v: x.m >= need ? fit[u] : null }; }), { on: it.length >= ds.MIN_NAME, wait: `Os nomes aparecem à ${ds.MIN_NAME}.ª lei em que concordam`, who: 'dos dois' });
  }
  const board = (): string => S.OLD_BOARDS ? line() : live();
  function mesa(): string {
    const total = D.deck.length, pi = D.turn;
    if (D.hand) {
      const giver: Pi = pi === 0 ? 1 : 0;
      return `<div class="scr dm"><div class="swp">${board()}<div class="duo-pass"><svg class="duo-scene" viewBox="0 0 340 190" aria-hidden="true">${person({ cx: 96, cy: 88, r: 40, fill: CITIZEN[giver] })}${person({ cx: 244, cy: 88, r: 40, fill: CITIZEN[pi] })}<g transform="translate(134 98)"><g class="pp-hand">${phoneShape(1.5)}</g></g></svg><h2>Passa o telemóvel a ${nm(pi)}</h2><p class="muted">Resposta escondida.</p><button class="btn primary" data-act="dm-ready">Sou ${nm(pi)}</button><button class="link" data-act="dm-undo">Desfazer a resposta de ${nm(giver)}</button></div></div></div>`;
    }
    const last = D.i + 1 >= total;
    const turn = D.rev ? `<p class="dm-turn"><span class="dm-k">Lei ${D.i + 1} de ${total}</span>${S.dots(total, D.i, true)}</p>`
      : `<p class="dm-turn">${dot(pi)}<span>Vez de <b>${nm(pi)}</b></span><span class="dm-k">Lei ${D.i + 1} de ${total}</span></p>`;
    const card = S.swipeCard(law(), { rev: D.rev, justRev: D.justRev, back: D.rev ? back() : '', last });
    const under = S.cardFoot({ rev: D.rev, act: 'dm-next', next: last ? 'Ver onde ficaram' : 'Seguinte' });
    return `<div class="scr dm"><div class="swp">${board()}${turn}${card}${under}</div>${ruleBox(RULE_D)}</div>`;
  }
  const both2 = (i: number): boolean => D.A[0][i] !== undefined && D.A[1][i] !== undefined;
  function acordo(): string {
    const row = (i: number) => {
      const l = D.deck[i], a = D.A[0][i]!, b = D.A[1][i]!, j = D.joint[i], k = ds.kindOf(a, b);
      const btn = (x: ds.Ans | 'none', t: string) => `<button type="button" class="btn dm-j ${x} ${j === x ? 'on' : ''}" data-act="dm-joint" data-arg="${i}:${x}" aria-pressed="${j === x}">${t}</button>`;
      return `<li class="dm-aw ${j ? 'done' : ''}"><p class="dm-law">${lead(l)}</p><p class="small"><b>${esc(plain(0))}:</b> ${ds.ANSWER[a]} · <b>${esc(plain(1))}:</b> ${ds.ANSWER[b]} <span class="duo-verdict ${k}"><i aria-hidden="true">${k === 'opp' ? '≠' : '½'}</i>${ds.VERDICT[k]}</span></p>
        <div class="dm-js" role="group" aria-label="Posição comum">${btn('F', 'Concordamos')}${btn('A', 'Abstemo-nos')}${btn('C', 'Discordamos')}${btn('none', 'Sem acordo')}</div></li>`;
    };
    const left = D.settle.filter(i => !D.joint[i]).length;
    // More laws apart than the cap: say which ones came back (playtest 14-12-2026: a «Quase» law was missing and nothing said why).
    const apart = D.deck.filter((_, i) => { const x = D.A[0][i], y = D.A[1][i]; return !!x && !!y && x !== 'skip' && y !== 'skip' && x !== y; }).length;
    // The same words as the line above it (playtest 14-12-2026 r4: «Separaram-se em 5» under «4 separados · 1 quase»).
    const oppN = D.deck.filter((_, i) => { const x = D.A[0][i], y = D.A[1][i]; return !!x && !!y && ds.kindOf(x, y) === 'opp'; }).length, halfN = apart - oppN;
    const capNote = apart > D.settle.length ? `<p class="muted small">Responderam diferente em ${apart} leis (${oppN} ${oppN === 1 ? 'separada' : 'separadas'}${halfN ? `, ${halfN} quase` : ''}). Voltam ${D.settle.length}: primeiro as separadas, em que um disse «a favor» e o outro «contra».</p>` : '';
    return `<div class="scr dm"><div class="dec"><p class="dec-k">O acordo</p><h2>${left ? 'Escolham juntos' : 'Há acordo'}</h2>${capNote}</div>
      <ol class="dm-awl">${D.settle.map(row).join('')}</ol>
      <button class="btn primary wide" data-act="dm-close" ${left ? 'disabled' : ''}>${left ? `Faltam ${left} ${left === 1 ? 'lei' : 'leis'}` : 'Ver o acordo'}</button>${ruleBox(RULE_D)}</div>`;
  }

  const nSplit = (): number => D.deck.filter((_, i) => { const a = D.A[0][i], b = D.A[1][i]; return a !== undefined && b !== undefined && ['half', 'opp'].includes(ds.kindOf(a, b)); }).length;

  /* ---------- The end ---------- */
  function sentences(): { head: string; joint: string; near: string; cc: ReturnType<typeof ds.commonCount> } {
    const cc = ds.commonCount(D.A[0], D.A[1], D.joint);
    const s = ds.acordoSentences({ names: [plain(0), plain(1)], total: D.deck.length, common: cc.common, same: cc.same, joint: ds.closestOf(UNITS, commonItems()), a: ds.closestOf(UNITS, items(0)), b: ds.closestOf(UNITS, items(1)) });
    return { ...s, cc };
  }
  /** Signature moment: the two walk toward each other along one line and stop as far apart as their answers are (together at all common). */
  function dmSig(): string {
    const n = D.deck.length, c = sentences().cc.common, r = n ? c / n : 0, gap = (1 - r) * 38;
    const face = (pi: Pi, x: number) => `<span class="sig-dm-p p${pi + 1} ${r >= .5 ? 'near' : ''}" style="--x1:${x.toFixed(1)}%"><svg viewBox="0 0 64 60">${person({ cx: 32, cy: 30, r: 19, fill: CITIZEN[pi] })}</svg><b>${nm(pi)}</b></span>`;
    return `<span class="sig-k">Onde ficaram</span><div class="sig-dmt"><i class="sig-dm-ln"></i>${face(0, 45 - gap)}${face(1, 55 + gap)}</div><span class="sig-w">${c} de ${n}</span><span class="sig-nm">posições em comum${(() => { const cc = sentences().cc, k = c - cc.same; return k > 0 ? ` (${cc.same} iguais + ${k} ${k === 1 ? 'combinada' : 'combinadas'} no acordo)` : ''; })()}</span>`;
  }
  /** «Mais perto de X: IL.»; more than two tied is no answer, so it says so (and how many laws it was counted on). */
  function nearTxt(pi: Pi, c: ReturnType<typeof ds.closestOf>): string {
    if (!c) return '';
    // Always with its count, as the joint line has (playtest 14-12-2026 r2: «Mais perto de Pessoa 2: JPP» with no number read as luck).
    return c.codes.length > 2 ? `Mais perto de ${nm(pi)}: ${names(c.codes)}, todos votaram igual em ${c.like.n} de ${c.like.m}.` : `Mais perto de ${nm(pi)}: ${names(c.codes)} (votou igual em ${c.like.n} de ${c.like.m}).`;
  }
  /**
   * A named party that voted «a favor» on (almost) every law of this game sits near whoever says «a favor» most: say so, as a fact of its
   * votes (playtest 14-12-2026 r3: «JPP (5 de 6)» for a nurse and a self-employed man read as luck; JPP votes «a favor» on 85 % of all laws).
   * Points are not touched (strict scoring).
   */
  const yesNote = (cs: string[]): string => [...new Set(cs)].map(c => {
    const vs = D.deck.map(l => UNIT_VOTE(l, c)).filter((v): v is ds.Ans => !!v), f = vs.filter(v => v === 'F').length;
    return vs.length >= 4 && f >= vs.length - 1 ? `${esc(c)} votou a favor em ${f === vs.length ? `todas as ${f}` : `${f} das ${vs.length}`} leis deste jogo: fica perto de quem diz «a favor».` : '';
  }).filter(Boolean).map(t => `<p class="small muted">${t}</p>`).join('');
  function fim(): string {
    const s = sentences(), jc = ds.closestOf(UNITS, commonItems()), ac = ds.closestOf(UNITS, items(0)), bc = ds.closestOf(UNITS, items(1));
    const sentence = `<section class="dm-end"><p class="dec-k">O vosso acordo</p><h2 class="cq-sent">${esc(s.head)}</h2>${s.joint ? `<p class="dm-s2">${jc ? `${esc(s.joint.split(': ')[0])}: ${names(jc.codes)} <b>(votou igual em ${jc.like.n} de ${jc.like.m})</b>` : esc(s.joint)}</p>` : ''}
      ${s.near ? `<p class="dm-s3">${nearTxt(0, ac)} ${nearTxt(1, bc)}</p>` : ''}${ranNote([...(jc?.codes ?? []), ...(ac?.codes ?? []), ...(bc?.codes ?? [])])}${yesNote([...(jc?.codes ?? []), ...(ac?.codes ?? []), ...(bc?.codes ?? [])])}</section>`;
    const picture = line(true);
    const rows = D.deck.map((l, i) => {
      const a = D.A[0][i], b = D.A[1][i], c = ds.commonOf(i, D.A[0], D.A[1], D.joint), k = a !== undefined && b !== undefined ? ds.kindOf(a, b) : 'skip';
      return `<li class="qz-r"><span class="qz-oks"><span class="qz-ok ${c ? 'y' : 'n'}">${c ? 'comum' : 'sem posição'}</span></span><span class="qz-t">${lead(l)}</span><span class="qz-m"><small>${esc(plain(0))}: ${a ? ds.ANSWER[a] : '—'} · ${esc(plain(1))}: ${b ? ds.ANSWER[b] : '—'}${c ? ` · comum: ${ds.ANSWER[c]}` : ''}</small> <span class="duo-verdict ${k}"><i aria-hidden="true">${k === 'same' ? '=' : k === 'half' ? '½' : k === 'opp' ? '≠' : '?'}</i>${ds.VERDICT[k]}</span><a class="src" href="${esc(l.link)}" target="_blank" rel="noopener">texto ↗</a></span></li>`;
    }).join('');
    // The AD line always shows both groups (plan R2): every unit named above, its groups' own counts on the common laws.
    const named = [...new Set([...(jc?.codes ?? []), ...(ac?.codes ?? []), ...(bc?.codes ?? [])])].filter(c => GROUPS_OF(c).length > 1);
    const groupsLine = named.map(c => { const it = commonItems(); return `<p class="small"><b>${esc(c)}</b>: ${GROUPS_OF(c).map(g => { const x = ds.likeOf(g, it); return `${esc(g)} ${x.n} de ${x.m}`; }).join(' · ')}.</p>`; }).join('');
    // The definitions live in the rule (RULE_D, under «Mais»); here only the counts that are not on the picture.
    // «As tuas respostas» (owner 16-12-2026): the laws with a common position, that position, and on a tap who voted that way. Replaces «Porquê».
    const report = S.report(commonItems().map(x => S.repRow(x)), D.deck.filter((l, i) => !ds.commonOf(i, D.A[0], D.A[1], D.joint)).map(l => S.cardLead(l) ?? l.title.trim()), groupsLine, 'Sem posição comum, não conta');
    const more = `<h3 class="dos-t">As ${D.deck.length} leis</h3><ol class="qz-list">${rows}</ol>
      <section class="qz-share"><img class="qz-img ${D.img ? 'in' : ''}" alt="O cartão do acordo, para partilhar" ${D.img ? `src="${D.img}"` : ''}><p class="small muted">Nunca mostra as respostas.<br><button type="button" class="link" data-act="dm-dl">Descarregar a imagem</button></p></section>
      <button class="btn wide" data-act="dm-save" ${D.saved ? 'disabled' : ''}>${D.saved ? 'Guardado' : `Guardar as respostas de ${nm(0)}`}</button>${S.notRec}`;
    const aha = `Só <b>${D.deck.length}</b> leis: um retrato, não um veredicto.`;
    return S.endScreen({ cls: 'dm-fim', sentence, aha, last: S.lastTime('duo', jc?.codes ?? [], D.deck), picture, report, more: `${more}<p class="small muted cq-ver">Verificado a ${dateNum(S.d.verified)}.</p>`, rules: RULE_D, go: jc?.codes ?? [], buttons: S.endButtons(null, 'dm-again', 'dm-share') });
  }

  /* ---------- The share picture: the two, «6 de 8», the candidacies; never the answers ---------- */
  function paint(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, fill: string): void {
    // The same plain account icon as on screen (person()): a flat disc, a head and shoulders in white. No face (owner 10-12-2026).
    g.fillStyle = fill; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
    const k = (r * 1.5) / 24, x0 = cx - 12 * k, y0 = cy - 12 * k;
    g.fillStyle = '#FFFFFF'; g.beginPath(); g.arc(x0 + 12 * k, y0 + 8 * k, 4.2 * k, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(x0 + 4.6 * k, y0 + 20.4 * k); g.bezierCurveTo(x0 + 5.2 * k, y0 + 16.5 * k, x0 + 8.3 * k, y0 + 13.9 * k, x0 + 12 * k, y0 + 13.9 * k);
    g.bezierCurveTo(x0 + 15.7 * k, y0 + 13.9 * k, x0 + 18.8 * k, y0 + 16.5 * k, x0 + 19.4 * k, y0 + 20.4 * k); g.closePath(); g.fill();
  }
  function drawCard(): HTMLCanvasElement {
    const W = 1080, H = 1350, X = 96, BG = '#FFF7DD', INK = '#1C2621', MUTED = '#56625B', GREEN = '#046A38';
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d')!, FONT = `'Schibsted Grotesk', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`;
    const font = (w: number, px: number) => { g.font = `${w} ${px}px ${FONT}`; };
    const text = (t: string, x: number, y: number, color: string, align: CanvasTextAlign = 'left') => { g.fillStyle = color; g.textAlign = align; g.fillText(t, x, y); g.textAlign = 'left'; };
    const fit = (t: string, w: number, px: number, max: number) => { font(w, px); while (g.measureText(t).width > max && px > 30) { px -= 4; font(w, px); } };
    g.fillStyle = BG; g.fillRect(0, 0, W, H); g.textBaseline = 'alphabetic';
    font(700, 28); text('A DOIS · VOTA TU, RELATOR.PT', X, 120, MUTED);
    const s = sentences(), jc = ds.closestOf(UNITS, commonItems());
    paint(g, 300, 430, 90, CITIZEN[0]); paint(g, 780, 430, 90, CITIZEN[1]);
    fit(plain(0), 700, 52, 420); text(plain(0), 300, 620, INK, 'center'); fit(plain(1), 700, 52, 420); text(plain(1), 780, 620, INK, 'center');
    font(800, 200); text(`${s.cc.common} de ${D.deck.length}`, W / 2, 880, GREEN, 'center');
    font(500, 44); text('leis com uma posição comum', W / 2, 950, INK, 'center');
    if (jc) { font(700, 32); text('MAIS PERTO DO ACORDO', W / 2, 1090, MUTED, 'center'); fit(jc.codes.join(' · '), 800, 84, W - 2 * X); text(jc.codes.join(' · '), W / 2, 1180, INK, 'center'); }
    font(400, 30); text('Votos reais do Parlamento. Nunca mostra as respostas.', X, 1262, MUTED);
    font(700, 34); text('relator.pt/vota-tu', W - X, 1310, GREEN, 'right');
    return c;
  }
  let cardPng: Blob | null = null;
  async function prepCard(): Promise<void> {
    const no = gameNo; cardPng = null;
    try { await document.fonts.load(`700 48px "Schibsted Grotesk"`); } catch { /* fallback font */ }
    if (no !== gameNo || D.step !== 'fim') return;
    try { const c = drawCard(); D.img = c.toDataURL('image/png'); const img = S.scr.querySelector<HTMLImageElement>('.qz-img'); if (img) { img.src = D.img; img.classList.add('in'); } c.toBlob(b => { if (no === gameNo) cardPng = b; }, 'image/png'); } catch { D.img = ''; }
  }
  const cardBlob = (): Promise<Blob | null> => cardPng ? Promise.resolve(cardPng) : new Promise(res => drawCard().toBlob(b => res(b), 'image/png'));
  async function share(): Promise<void> {
    const url = `${location.origin}/vota-tu?jogo=duo`, s = sentences(), text = `A dois · ${plain(0)} e ${plain(1)}: ${s.cc.common} de ${D.deck.length} leis com uma posição comum. Onde é que vocês se separam?`;
    const toastFor = (t: string) => { S.ui.toast = t; render(false); S.later(() => { S.ui.toast = ''; S.scr.querySelector('.toast')?.remove(); }, 3200); };
    const copy = async () => { try { await navigator.clipboard.writeText(`${text} ${url}`); toastFor('Copiado: o acordo e a ligação.'); } catch { toastFor('Não deu para partilhar. Descarrega a imagem.'); } };
    try {
      const blob = cardPng ?? await cardBlob(), file = blob ? new File([blob], 'a-dois.png', { type: 'image/png' }) : null;
      if (file && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'A dois · Relator.pt', text: `${text} ${url}` }); return; }
      if (typeof navigator.share === 'function') { await navigator.share({ title: 'A dois · Relator.pt', text, url }); return; }
      await copy();
    } catch (e) { if ((e as DOMException)?.name !== 'AbortError') await copy(); }
  }
  function download(): void {
    void cardBlob().then(b => { if (!b) return; const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'a-dois.png'; document.body.appendChild(a); a.click(); a.remove(); S.later(() => URL.revokeObjectURL(a.href), 1000); });
  }

  /** Both are in (or the passed phone is back): the reveal, both halves at once. Or the next card / the end. */
  function nextCard(): void {
    D.rev = false; D.justRev = false; D.hand = false; D.i++; D.turn = firstOf(D.i);
    if (D.i < D.deck.length) return;
    D.settle = ds.splitCards(D.A[0], D.A[1]);
    if (D.settle.length) D.step = 'acordo'; else { D.step = 'fim'; gameNo++; S.track('finish:duo'); }
  }
  /** The first player's answers go to «O meu registo» only if they ask; the pass-the-phone and the table both answer the same laws. */
  const mine = (): Answered[] => D.deck.flatMap((l, i) => D.A[0][i] !== undefined ? [{ law: l, a: D.A[0][i] as Answered['a'] }] : []);

  const api: Game = {
    /** Answers given so far (0 = nothing to lose, also at the start and the end). */
    ended: (): boolean => D.step === 'fim',
    played: (): number => D.step === 'mesa' || D.step === 'acordo' ? D.A[0].filter(x => x != null).length + D.A[1].filter(x => x != null).length : 0,
    save(): void { S.saveGame('dois', D.step === 'mesa' || D.step === 'acordo' || D.step === 'fim' ? { ...D, justRev: false, saved: D.saved, img: undefined } : null); },
    resume(): boolean {
      if (D.step !== 'inicio') return false;
      const s = S.loadGame<DState>('dois'); if (!s || !Array.isArray(s.deck) || !s.deck.length || !Array.isArray(s.A)) return false;
      // A hole in the answers (a card not yet answered) came back from JSON as null.
      D = { ...fresh(), ...s, A: [s.A[0].map(x => x ?? undefined), s.A[1].map(x => x ?? undefined)] as DState['A'], justRev: false };
      return true;
    },
    view(): string {
      const step = D.step === 'inicio' ? 'Quem joga' : D.step === 'mesa' ? (D.hand ? 'Passa o telemóvel' : `Lei ${D.i + 1} de ${D.deck.length}`) : D.step === 'acordo' ? 'O acordo' : 'Onde ficaram';
      if (D.step !== 'fim') S.sigArm('dois');
      const body = D.step === 'inicio' ? inicio() : D.step === 'mesa' ? mesa() : D.step === 'acordo' ? acordo() : `<div class="scr dm">${S.sig('dois', 'sig-dm', dmSig())}${fim()}</div>`;
      if (D.step === 'inicio') return body + toast();
      return bar('A dois', step) + body + toast();
    },
    act(a: string, arg: Arg): void {
      const before = `${D.step}${D.i}${D.hand}${D.rev}`;
      switch (a) {
        case 'dm-n1': case 'dm-n2': {
          const pi: Pi = a === 'dm-n1' ? 0 : 1; D.names[pi] = String(arg ?? '').slice(0, 12);
          S.scr.querySelectorAll<SVGTextElement>('[data-dm-name]').forEach(t => { t.textContent = plain(Number(t.dataset['dmName']) as Pi); });
          S.scr.querySelectorAll<HTMLElement>('[data-dm-dot]').forEach(d => { d.textContent = mark(Number(d.dataset['dmDot']) as Pi); });
          return;
        }
        case 'dm-go': if (S.temaOn() && nIn() >= ds.N_CARDS && S.fieldReady()) startGame(); break;
        case 'ans': {
          // The swipe card and its buttons (S.swipeButtons, the Funil's): the one whose turn it is answers; then the hand-over, or the flip.
          if (D.step !== 'mesa' || D.rev || D.hand) return;
          const pi = D.turn;
          if (answered(pi)) return;
          D.A[pi][D.i] = String(arg) as ds.Ans;
          if (!both()) { D.turn = pi === 0 ? 1 : 0; D.hand = true; break; }
          D.rev = true; D.justRev = true; break;
        }
        case 'dm-ready': if (D.hand) D.hand = false; break;
        // A mis-tap, before the phone changes hands (playtest 14-12-2026): the one who just answered takes the answer back. Never after the flip.
        case 'dm-undo': if (D.step === 'mesa' && D.hand && !D.rev) { const g: Pi = D.turn === 0 ? 1 : 0; D.A[g][D.i] = undefined; D.turn = g; D.hand = false; } break;
        case 'dm-next': if (D.step === 'mesa' && D.rev) nextCard(); break;
        case 'dm-joint': {
          const [i, x] = String(arg).split(':'); if (D.step === 'acordo') D.joint[Number(i)] = x as ds.Ans | 'none'; break;
        }
        case 'dm-close': D.step = 'fim'; gameNo++; S.track('finish:duo'); break;
        case 'dm-save': if (!D.saved) { S.record(mine(), 'duo'); D.saved = true; } break;
        case 'dm-share': S.track('share:duo'); void share(); return;
        case 'dm-dl': download(); return;
        case 'dm-again': case 'restart': { const k = fresh(D); k.step = 'inicio'; D = k; break; }
      }
      render(before !== `${D.step}${D.i}${D.hand}${D.rev}`);
    },
    after(): void {
      if (D.step === 'fim' && !D.img) void prepCard();
      if (D.step === 'mesa' && !D.hand) {
        S.loadPlain([law(), D.deck[D.i + 1]], () => { if (D.step === 'mesa' && !D.rev && !D.hand) render(false); });
        if (!S.flipIn(D)) S.bindSwipe(v => this.act('ans', v));
      }
      if (D.step === 'acordo') S.loadPlain(D.settle.map(i => D.deck[i]), () => { if (D.step === 'acordo') render(false); });
    }
  };
  return api;
}
