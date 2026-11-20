import { Law } from './vota-tu-data';
import * as vida from './vida';
import { Answered, Arg } from './vota-tu-types';
import { Game, Shared } from './vota-tu-shared';
import { CITIZEN, pontos, phoneShape } from './pontos';
import { isSmallMatter } from './scoring';
import { ranAs } from './candidaturas';
import * as ds from './dois';

/*
 * Game · «A dois · A mesa» (Máscaras Fora plan §12). The only game for two, made a game about the two people. The phone lies flat between them:
 * the screen is two halves, the far one turned 180°, each half has its own Concordo / Abstenho-me / Discordo / Não sei and its own taps, so both
 * answer at the same time with their own thumb; a tap shows only «Respondido» (in place, without redrawing the other half), and when both are in
 * BOTH halves flip at once: the two answers, the verdict (Iguais / Quase / Separaram-se / Sem par) and who voted like each. Two taps a card for
 * two people. «Passa o telemóvel» is the other way, for a phone that will not lie flat, for a PC and for accessibility; from 700 px the split
 * is left and right, not turned. Eight cards from where people split (the most evenly divided laws first, never a small matter, balanced by
 * candidacy). Then «O acordo»: up to three cards where they split come back and the two settle one answer or tap «Sem acordo»; the end is a sentence
 * («O vosso acordo: em 6 de 8 leis têm uma posição comum…»), counts only, candidacies (AD once) and, small, «concorreu como CDU» after the reveal.
 * Names stay on screen; only the first player's answers can go to «O meu registo». Rules are pure functions in dois.ts
 * (tests: tools/test/vota-tu-dois.test.mjs). Docs: docs/funcionalidades.md (1.46), design.md §13.1.
 */
export function createDois(S: Shared): Game {
  const { PICKS, UNITS, PARTIES, GROUPS_OF, ALL, esc, chip, chips, ruleBox, bar, toast, render } = S;

  type Step = 'inicio' | 'mesa' | 'acordo' | 'fim';
  type Pi = 0 | 1;
  interface DState {
    step: Step; names: [string, string]; themes: string[]; passa: boolean;
    /** The life cards the two picked (vida.ts; they set `themes`), or `byTheme`: «Escolher por tema» is open. On this screen only. */
    life: string[]; byTheme: boolean;
    deck: Law[]; i: number; A: [ds.Answers, ds.Answers];
    /** «Passa o telemóvel»: whose half is on screen, and whether the hand-over screen is. */
    turn: Pi; hand: boolean; rev: boolean;
    settle: number[]; joint: ds.Joint; saved: boolean; img: string;
  }
  const fresh = (keep?: DState): DState => ({ step: 'inicio', names: keep?.names ?? ['', ''], themes: keep?.themes ?? [], life: keep?.life ?? [], byTheme: keep?.byTheme ?? false, passa: keep?.passa ?? false, deck: [], i: 0, A: [[], []], turn: 0, hand: false, rev: false, settle: [], joint: {}, saved: false, img: '' });
  let D = fresh();
  let gameNo = 0;

  const RULE_D = `Duas pessoas, as mesmas ${ds.N_CARDS} leis, num só telemóvel. Cada um responde pelo seu lado ao mesmo tempo (ou à vez, com «Passa o telemóvel»); as respostas só aparecem quando os dois responderam. As leis saem dos temas que escolheram: primeiro as que mais dividem os partidos (a favor e contra o mais igual possível), nunca as de interesse muito local, equilibradas para que nenhuma candidatura tenha votado a favor em tudo ou contra em tudo. «Iguais» é a mesma resposta; «Quase», uma abstenção contra uma posição; «Separaram-se», a favor contra contra; «Sem par», um «não sei». Em «O acordo» voltam até ${ds.MAX_SETTLE} leis em que se separaram (as de a favor contra contra primeiro): escolhem uma posição comum ou «Sem acordo». «Posição comum» é uma resposta igual (nunca «não sei») ou uma que decidiram juntos. «Quem mais votou como o vosso acordo» conta, em cada candidatura, as leis comuns em que votou exatamente assim (a AD, o PSD e o CDS-PP, só conta quando os dois votaram assim); o mais alto, por (n+1)/(m+2), e os empatados todos; só diz um nome com ${ds.MIN_NAME} ou mais leis. Contagens, nunca percentagens. Os nomes ficam neste ecrã; só as respostas do primeiro jogador podem ir para «O meu registo». Votos verificados a ${S.d.verified ? S.d.verified.split('-').reverse().join('/') : '—'}.`;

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
  const likeGroups = (l: Law, a: ds.Ans): string[] => a === 'skip' ? [] : PARTIES.filter(g => UNITS.includes(S.unitOf(g)) && l.pos[g] === a);
  /** A candidacy as a chip, with «concorreu como CDU» small when its list had another name (plan R6). */
  const cand = (c: string): string => { const ra = ranAs(S.CANDS.find(x => x.code === c)); return `${chip(c)}${ra ? `<small class="cq-ran2"> concorreu como ${esc(ra)}</small>` : ''}`; };
  const names = (cs: string[]): string => cs.map(cand).join(' e ');

  /* ---------- Start ---------- */
  function startGame(): void {
    const mine = (l: Law) => S.inPicks(D.themes, l), pool = ALL.filter(mine);
    const seenKey = 'relator.votaTu.seen'; let seen = new Set<string>();
    try { seen = new Set(JSON.parse(sessionStorage.getItem(seenKey) ?? '[]') as string[]); } catch { /* none */ }
    const slice = ds.splitPool(pool, PARTIES, isSmallMatter, seen, ds.N_CARDS * 4);
    D.deck = S.balanced(slice, ds.N_CARDS, () => true, l => !isSmallMatter(l.title), true);
    if (D.deck.length < ds.N_CARDS) D.deck = [...D.deck, ...slice.filter(l => !D.deck.includes(l))].slice(0, ds.N_CARDS);
    D.i = 0; D.A = [[], []]; D.turn = 0; D.hand = false; D.rev = false; D.joint = {}; D.settle = [];
    D.step = D.deck.length ? 'mesa' : 'inicio';
    if (D.deck.length) S.track('start:duo');
  }

  /* ---------- Screens ---------- */
  function inicio(): string {
    const at = (key: string) => D.themes.indexOf(key);
    const field = (pi: Pi) => `<label class="duo-field">${dot(pi)}<input type="text" data-act-input="dm-n${pi + 1}" placeholder="Pessoa ${pi + 1}" value="${esc(D.names[pi])}" maxlength="12" autocomplete="off" enterkeyhint="done" aria-label="Nome de quem joga em ${pi + 1}.º"></label>`;
    const stage = `<div class="duo-stage"><svg viewBox="0 0 340 170" role="img" aria-label="Dois jogadores">${pontos({ cx: 112, cy: 72, r: 38, fill: CITIZEN[0], blink: 3.9 })}${pontos({ cx: 228, cy: 72, r: 38, fill: CITIZEN[1], blink: 5.1, delay: 1.7 })}<g transform="translate(170 44)"><g class="pp-fly">${phoneShape(1.3)}</g></g><text x="112" y="148" data-dm-name="0">${nm(0)}</text><text x="228" y="148" data-dm-name="1">${nm(1)}</text></svg></div>`;
    return `<div class="scr dm"><div class="dec duo-names"><p class="dec-k">A dois</p><h2>Onde nos separamos?</h2>${stage}
      <p class="muted small">Os nomes ficam neste ecrã e não são guardados. Ponham o telemóvel plano entre os dois.</p>${field(0)}${field(1)}
      ${D.byTheme ? `<p class="choice-label">Escolham até 3 temas <span class="tcount">${D.themes.length} de 3</span></p>
      <div class="tiles" role="group" aria-label="Temas">${PICKS.map(t => { const k = at(t.key), on = k >= 0; return `<button type="button" class="tile" data-act="dm-theme" data-arg="${esc(t.key)}" aria-pressed="${on}" ${!on && (D.themes.length >= 3 || !t.count) ? 'disabled' : ''}><span class="tname">${on ? `<em class="tnum">${k + 1}</em>` : `<i class="tsq" style="background:${esc(t.color)}"></i>`}${esc(t.label)}</span><small class="n">${t.count} leis</small></button>`; }).join('')}</div>
      <button type="button" class="link vida-alt" data-act="dm-life-mode">← A vossa vida</button>`
      : `<p class="choice-label">O que vos pesa na vida? Até ${vida.MAX_VIDA} <span class="tcount">${D.life.length} de ${vida.MAX_VIDA}</span></p>${S.lifePicker(D.life, { act: 'dm-life', themeAct: 'dm-by-theme' })}`}
      <button class="btn primary wide" data-act="dm-go" ${D.themes.length ? '' : 'disabled'}>${D.themes.length ? `Pôr na mesa: ${ds.N_CARDS} leis` : 'Escolham pelo menos um tema'}</button>
      <button type="button" class="link dm-alt" data-act="dm-passa" aria-pressed="${D.passa}">${D.passa ? 'Vamos pôr o telemóvel plano na mesa' : 'O telemóvel não fica plano? Passamo-lo um ao outro'}</button>
      ${ruleBox(RULE_D)}</div></div>`;
  }
  /** One half of the table. `rev` = both answered: the two answers, the verdict, who voted like each; else the buttons, or «Respondido». */
  function half(pi: Pi): string {
    const l = law(), me = pi, other: Pi = pi === 0 ? 1 : 0, a = D.A[me][D.i], b = D.A[other][D.i];
    const far = pi === 1 && !D.passa;
    let body: string;
    if (D.rev && a !== undefined && b !== undefined) {
      const k = ds.kindOf(a, b), sym = k === 'same' ? '=' : k === 'half' ? '½' : k === 'opp' ? '≠' : '?';
      const lk = (p: Pi, x: ds.Ans) => { const g = likeGroups(l, x); return x === 'skip' ? '' : `<p class="dm-like"><span>Votaram como ${nm(p)}:</span>${g.length ? chips(g) : '<span class="muted">nenhum partido</span>'}</p>`; };
      const lists = k === 'same' ? (a === 'skip' ? '' : `<p class="dm-like"><span>Votaram assim:</span>${likeGroups(l, a).length ? chips(likeGroups(l, a)) : '<span class="muted">nenhum partido</span>'}</p>`) : lk(0, D.A[0][D.i]!) + lk(1, D.A[1][D.i]!);
      const last = D.i + 1 >= D.deck.length;
      body = `<div class="dm-rev"><p class="duo-verdict ${k}"><i aria-hidden="true">${sym}</i>${ds.VERDICT[k]}</p><p class="dm-both"><b>${nm(0)}:</b> ${ds.ANSWER[D.A[0][D.i]!]} · <b>${nm(1)}:</b> ${ds.ANSWER[D.A[1][D.i]!]}</p>${lists}
        <button type="button" class="btn primary dm-next" data-act="dm-next">${last ? 'Ver o acordo' : 'Seguinte'}</button></div>`;
    } else if (a !== undefined) body = `<div class="dm-ans"><p class="dm-done">Respondido</p></div>`;
    else body = `<div class="dm-ans" role="group" aria-label="Resposta de ${nm(me)}">${(['F', 'A', 'C', 'skip'] as const).map(x => `<button type="button" class="btn dm-b ${x}" data-act="dm-ans" data-arg="${me}:${x}">${ds.ANSWER[x]}</button>`).join('')}</div>`;
    return `<section class="dm-half ${far ? 'far' : ''} p${pi + 1}" data-half="${pi}" style="--dg:${CITIZEN[pi]}" aria-label="Lado de ${nm(pi)}"><p class="dm-who">${dot(pi, 'sm')}<b>${nm(pi)}</b></p><p class="dm-law">${lead(l)}</p>${body}</section>`;
  }
  function mesa(): string {
    if (D.hand) return `<div class="scr dm"><div class="swp duo-pass"><svg class="duo-scene" viewBox="0 0 340 190" aria-hidden="true">${pontos({ cx: 96, cy: 88, r: 40, fill: CITIZEN[0], shut: true })}${pontos({ cx: 244, cy: 88, r: 40, fill: CITIZEN[1], mouth: 'grin', wave: true, blink: 4.6, delay: .8 })}<g transform="translate(134 98)"><g class="pp-hand">${phoneShape(1.5)}</g></g></svg><h2>Passa o telemóvel a ${nm(1)}</h2><p class="muted">${nm(0)} fecha os olhos. A resposta fica escondida.</p><button class="btn primary" data-act="dm-ready">Sou ${nm(1)}</button></div></div>`;
    const total = D.deck.length, same = D.deck.slice(0, D.rev ? D.i + 1 : D.i).filter((_, i) => both2(i) && ds.kindOf(D.A[0][i]!, D.A[1][i]!) === 'same').length;
    const mid = `<div class="dm-mid"><p class="dm-k">Lei ${D.i + 1} de ${total}${D.i || D.rev ? ` · iguais até agora: ${same}` : ''}</p>${S.dots(total, D.i, D.rev)}</div>`;
    const halves = D.passa ? (D.rev ? `${half(0)}${half(1)}` : half(D.turn)) : `${half(1)}${mid}${half(0)}`;
    return `<div class="scr dm"><div class="dm-table ${D.passa ? 'passa' : 'flat'}">${D.passa ? mid : ''}${halves}</div>${D.passa ? ruleBox(RULE_D) : ''}</div>`;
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
    return `<div class="scr dm"><div class="dec"><p class="dec-k">O acordo</p><h2>${left ? `Voltam ${D.settle.length === 1 ? 'a lei' : `as ${D.settle.length} leis`} em que se separaram` : 'Há acordo'}</h2>
      <p class="muted small">Falem um com o outro e escolham uma posição para cada uma, ou «Sem acordo».</p></div>
      <ol class="dm-awl">${D.settle.map(row).join('')}</ol>
      <button class="btn primary wide" data-act="dm-close" ${left ? 'disabled' : ''}>${left ? `Faltam ${left}` : 'Ver o acordo'}</button>${ruleBox(RULE_D)}</div>`;
  }

  /* ---------- The end ---------- */
  function sentences(): { head: string; joint: string; near: string; cc: ReturnType<typeof ds.commonCount> } {
    const cc = ds.commonCount(D.A[0], D.A[1], D.joint);
    const s = ds.acordoSentences({ names: [plain(0), plain(1)], total: D.deck.length, common: cc.common, joint: ds.closestOf(UNITS, commonItems()), a: ds.closestOf(UNITS, items(0)), b: ds.closestOf(UNITS, items(1)) });
    return { ...s, cc };
  }
  function fim(): string {
    const s = sentences(), jc = ds.closestOf(UNITS, commonItems()), ac = ds.closestOf(UNITS, items(0)), bc = ds.closestOf(UNITS, items(1));
    const sentence = `<section class="dm-end"><p class="dec-k">O vosso acordo</p><h2 class="cq-sent">${esc(s.head)}</h2>${s.joint ? `<p class="dm-s2">${esc(s.joint.split(': ')[0])}: ${jc ? `${names(jc.codes)} <b>(${jc.like.n} de ${jc.like.m})</b>` : esc(s.joint.split(': ')[1] ?? '')}</p>` : ''}
      ${s.near ? `<p class="dm-s3">${ac ? `Mais perto de ${nm(0)}: ${names(ac.codes)}.` : ''} ${bc ? `Mais perto de ${nm(1)}: ${names(bc.codes)}.` : ''}</p>` : ''}</section>`;
    const picture = `<div class="dm-pic" aria-label="Os dois e o acordo"><svg viewBox="0 0 340 160" role="img" aria-label="${esc(plain(0))} e ${esc(plain(1))}: ${s.cc.common} de ${D.deck.length} leis em comum">${pontos({ cx: 82, cy: 66, r: 34, fill: CITIZEN[0], hands: 'up', mouth: 'grin', blink: 4 })}${pontos({ cx: 258, cy: 66, r: 34, fill: CITIZEN[1], hands: 'up', mouth: 'grin', blink: 5, delay: 1.2 })}<text x="170" y="78" text-anchor="middle" class="dm-n">${s.cc.common} de ${D.deck.length}</text><text x="82" y="140" text-anchor="middle">${nm(0)}</text><text x="258" y="140" text-anchor="middle">${nm(1)}</text></svg></div>`;
    const rows = D.deck.map((l, i) => {
      const a = D.A[0][i], b = D.A[1][i], c = ds.commonOf(i, D.A[0], D.A[1], D.joint), k = a !== undefined && b !== undefined ? ds.kindOf(a, b) : 'skip';
      return `<li class="qz-r"><span class="qz-oks"><span class="qz-ok ${c ? 'y' : 'n'}">${c ? 'comum' : 'sem posição'}</span></span><span class="qz-t">${lead(l)}</span><span class="qz-m"><small>${esc(plain(0))}: ${a ? ds.ANSWER[a] : '—'} · ${esc(plain(1))}: ${b ? ds.ANSWER[b] : '—'}${c ? ` · comum: ${ds.ANSWER[c]}` : ''}</small> <span class="duo-verdict ${k}"><i aria-hidden="true">${k === 'same' ? '=' : k === 'half' ? '½' : k === 'opp' ? '≠' : '?'}</i>${ds.VERDICT[k]}</span><a class="src" href="${esc(l.link)}" target="_blank" rel="noopener">texto ↗</a></span></li>`;
    }).join('');
    // The AD line always shows both groups (plan R2): every unit named above, its groups' own counts on the common laws.
    const named = [...new Set([...(jc?.codes ?? []), ...(ac?.codes ?? []), ...(bc?.codes ?? [])])].filter(c => GROUPS_OF(c).length > 1);
    const groupsLine = named.map(c => { const it = commonItems(); return `<p class="small"><b>${esc(c)}</b> (${GROUPS_OF(c).map(esc).join(' e ')}) conta como uma só candidatura: ${GROUPS_OF(c).map(g => { const x = ds.likeOf(g, it); return `${esc(g)} ${x.n} de ${x.m}`; }).join(' · ')}.</p>`; }).join('');
    const why = `<p class="small">Cada um respondeu às mesmas ${D.deck.length} leis. «Posição comum» é uma resposta igual ou uma que decidiram juntos; «Quem mais votou como o vosso acordo» conta as leis comuns em que cada candidatura votou exatamente assim. Só contagens, nunca percentagens.</p>${groupsLine}<p class="small muted cq-ver">Verificado a ${S.d.verified ? S.d.verified.split('-').reverse().join('/') : '—'}.</p>`;
    const more = `<h3 class="dos-t">As ${D.deck.length} leis</h3><ol class="qz-list">${rows}</ol>
      <section class="qz-share"><img class="qz-img ${D.img ? 'in' : ''}" alt="O cartão do acordo, para partilhar" ${D.img ? `src="${D.img}"` : ''}><p class="small muted">O cartão que vai na partilha: os dois, «${s.cc.common} de ${D.deck.length}» e as candidaturas. Nunca as respostas.<br><button type="button" class="link" data-act="dm-dl">Descarregar a imagem</button></p></section>
      <button class="btn wide" data-act="dm-save" ${D.saved ? 'disabled' : ''}>${D.saved ? 'Guardado' : `Guardar só as respostas de ${nm(0)} no meu registo`}</button>${S.notRec}${ruleBox(RULE_D)}`;
    return S.endScreen({ cls: 'dm-fim', sentence, picture, why, more, buttons: `<div class="endbtns"><button class="btn primary wide" data-act="dm-share">Partilhar o jogo</button><button class="btn wide" data-act="home">Jogar outro jogo</button><button class="btn wide" data-act="dm-again">Jogar outra vez</button></div>` });
  }

  /* ---------- The share picture: the two, «6 de 8», the candidacies; never the answers ---------- */
  function paint(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, fill: string): void {
    const k = r / 26, INK = '#1C2621', disc = (x: number, y: number, rr: number, c: string) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.fill(); };
    g.fillStyle = 'rgba(28,38,33,.12)'; g.beginPath(); g.ellipse(cx, cy + r, 22 * k, 3.7 * k, 0, 0, Math.PI * 2); g.fill();
    for (const d of [-1, 1]) { disc(cx + d * 1.08 * r, cy - .62 * r, 6 * k, fill); disc(cx + d * 1.08 * r, cy - .62 * r, 6 * k, 'rgba(28,38,33,.18)'); }
    disc(cx, cy, r, fill); disc(cx - .38 * r, cy - .44 * r, .2 * r, 'rgba(255,255,255,.25)');
    for (const d of [-1, 1]) disc(cx + d * .56 * r, cy + .18 * r, 3.9 * k, 'rgba(240,143,127,.4)');
    const ey = cy - .1 * r; for (const d of [-1, 1]) { const x = cx + d * .3 * r; g.fillStyle = INK; g.beginPath(); g.ellipse(x, ey, 2.9 * k, 3.8 * k, 0, 0, Math.PI * 2); g.fill(); disc(x + .95 * k, ey - 1.3 * k, 1.05 * k, '#FFFFFF'); }
    const my = cy + .26 * r; g.fillStyle = INK; g.beginPath(); g.moveTo(cx - 5.8 * k, my - 1.2 * k); g.quadraticCurveTo(cx, my + 8.2 * k, cx + 5.8 * k, my - 1.2 * k); g.closePath(); g.fill();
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
    if (jc) { font(700, 32); text('QUEM MAIS VOTOU COMO O ACORDO', W / 2, 1090, MUTED, 'center'); fit(jc.codes.join(' · '), 800, 84, W - 2 * X); text(jc.codes.join(' · '), W / 2, 1180, INK, 'center'); }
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
    D.rev = false; D.hand = false; D.turn = 0; D.i++;
    if (D.i < D.deck.length) return;
    D.settle = ds.splitCards(D.A[0], D.A[1]);
    if (D.settle.length) D.step = 'acordo'; else { D.step = 'fim'; gameNo++; S.track('finish:duo'); }
  }
  /** The first player's answers go to «O meu registo» only if they ask; the pass-the-phone and the table both answer the same laws. */
  const mine = (): Answered[] => D.deck.flatMap((l, i) => D.A[0][i] !== undefined ? [{ law: l, a: D.A[0][i] as Answered['a'] }] : []);

  return {
    view(): string {
      const step = D.step === 'inicio' ? 'Nomes e temas' : D.step === 'mesa' ? (D.hand ? 'Passa o telemóvel' : `Lei ${D.i + 1} de ${D.deck.length}`) : D.step === 'acordo' ? 'O acordo' : 'O vosso acordo';
      const body = D.step === 'inicio' ? inicio() : D.step === 'mesa' ? mesa() : D.step === 'acordo' ? acordo() : fim();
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
        case 'dm-life': D.life = vida.toggleLife(D.life, String(arg)); D.themes = vida.picksOfLife(D.life); break;
        case 'dm-by-theme': D.byTheme = true; D.life = []; D.themes = []; break;
        case 'dm-life-mode': D.byTheme = false; D.themes = []; break;
        case 'dm-theme': { const k = String(arg), at = D.themes.indexOf(k); if (at >= 0) D.themes.splice(at, 1); else if (D.themes.length < 3) D.themes.push(k); break; }
        case 'dm-passa': D.passa = !D.passa; break;
        case 'dm-go': if (D.themes.length) startGame(); break;
        case 'dm-ans': {
          if (D.step !== 'mesa' || D.rev || D.hand) return;
          const [p, x] = String(arg).split(':'), pi = Number(p) as Pi;
          if (D.passa && pi !== D.turn) return;
          if (answered(pi)) return;
          D.A[pi][D.i] = x as ds.Ans;
          if (D.passa && pi === 0) { D.hand = true; D.turn = 1; break; }
          if (!both()) {
            // The other half is not touched: a finger already on its way down must still land on a button that exists.
            const el = S.scr.querySelector<HTMLElement>(`[data-half="${pi}"] .dm-ans`);
            if (el) { el.innerHTML = '<p class="dm-done">Respondido</p>'; return; }
            break;
          }
          D.rev = true; break;
        }
        case 'dm-ready': if (D.hand) { D.hand = false; D.turn = 1; } break;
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
      if (D.step === 'mesa' && !D.hand) S.loadPlain([law(), D.deck[D.i + 1]], () => { if (D.step === 'mesa' && !D.rev) render(false); });
      if (D.step === 'acordo') S.loadPlain(D.settle.map(i => D.deck[i]), () => { if (D.step === 'acordo') render(false); });
    }
  };
}
