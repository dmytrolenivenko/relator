import { Law } from './vota-tu-data';
import { Ans, Arg } from './vota-tu-types';
import { Game, Shared } from './vota-tu-shared';
import { CITIZEN, pontos } from './pontos';
import * as dos from './dossier';
import * as qz from './quem';

/*
 * Game · «Caso aberto» (first called «Quem escreveu?»): what a party really wants is what it writes and takes to a vote. Real
 * proposals, two (or three, «Completo») from each of five parties drawn at random, the author hidden. For each: did you want it
 * (no points; it builds «quem escreve o que tu queres»), then whose is it, out of four suspects: the author, the two parties that
 * vote most like it, one other. The clue (who voted against) arrives in round 2 and halves the points; two bets per game from
 * round 3 double them or cost two; three right in a row and more earn +1 each. Then two final rounds: «qual destas três é do X?».
 * «A dois»: two players on one phone take turns on the same proposals (a hand-over screen hides the first answers); both say
 * «querias?», no clue, no bets. The end: a rank, an image card to share, who writes what you want, who you mix up, the proposals.
 *
 * The look is the other games' (the swipe card, the explainer's Pontos, --band panels, the A dois greys and hand-over) with its
 * own case file: the suspects are Pontos in their party's colour, the answer turns them into a line-up where the author raises
 * both hands, and the end is stamped «Caso fechado». A new case deals proposals this browser has not seen first (SEEN_KEY).
 * The rules are pure functions in quem.ts (tests: tools/test/vota-tu-quem.test.mjs). Docs: docs/funcionalidades.md (1.30), design.md §13.1.
 */
export function createQuem(S: Shared): Game {
  const { PARTIES, nameOf, colorOf, PICKS, inPick, ALL, shuffled, esc, chip, chips, swipeCard, bindSwipe, flipIn, ruleBox, bar, toast, render, srcOf, whatIsIt, dt } = S;

  type Step = 'temas' | 'nomes' | 'play' | 'fim';
  /** want → guess → (A dois: pass → want → guess) → rev; in the final, pick → (A dois: fpass → pick) → frev. */
  type Phase = 'want' | 'guess' | 'pass' | 'rev' | 'pick' | 'fpass' | 'frev';
  type Pi = 0 | 1;
  type Want = Record<string, 'y' | 'n'>;
  interface QRound extends qz.Round { sus: string[] }
  interface QState {
    step: Step; theme: string | null; rounds: QRound[]; finals: qz.Final[]; i: number; phase: Phase; rev: boolean; justRev: boolean;
    /** Per player (only 0 when alone): «querias?» by law id, the guess by law id, the final pick (a law id) by final index. */
    W: [Want, Want]; G: [Record<string, string>, Record<string, string>]; F: [Record<number, string>, Record<number, string>];
    clue: Record<string, boolean>; bet: Record<string, boolean>; armed: boolean;
    /** «Completo»: three proposals a party instead of two. «A dois»: two players, their names (optional, never stored), whose turn it is. */
    long: boolean; duo: boolean; names: [string, string]; turn: Pi;
    /** The effect to play after the next render (confetti or a shake), and the score last shown (for the «+n» that floats up). */
    fx: '' | 'win' | 'lose'; shown: [number, number];
    /** The image card's preview, drawn once per finished game. */
    img: string;
  }
  const fresh = (keep?: QState): QState => ({
    step: 'temas', theme: null, rounds: [], finals: [], i: 0, phase: 'want', rev: false, justRev: false, W: [{}, {}], G: [{}, {}], F: [{}, {}],
    clue: {}, bet: {}, armed: false, long: keep?.long ?? false, duo: keep?.duo ?? false, names: keep?.names ?? ['', ''], turn: 0, fx: '', shown: [0, 0], img: ''
  });
  let Q = fresh();
  let pendingTheme: string | null = null;
  /** Counts finished games, so a card still being drawn for an old one never lands on a new one. */
  let gameNo = 0;
  /** «Querias?» was just answered: on a phone the card fills the screen, so the suspects are brought up under the bar once. */
  let toAsk = false;

  const RULE_Q = `Propostas de lei que os partidos escreveram (sozinhos ou com outros) e levaram a votos nesta legislatura; as do Governo ficam de fora. Sorteamos ${qz.N_PARTIES} partidos com propostas suficientes no tema e mostramos ${qz.PER_PARTY} de cada (${qz.PER_PARTY + 1} no modo «Completo»), misturando as que viraram lei, as chumbadas e as que estão a caminho; num caso novo saem primeiro as que ainda não viste neste aparelho (a lista fica só neste navegador). Os suspeitos são 4: o autor, os 2 partidos que mais votam como ele em todas as leis do ficheiro e 1 sorteado; quem escreveu a proposta com ele nunca é suspeito. Acertar vale ${qz.BASE}; com a pista (quem votou contra, que nunca é o autor), ${qz.CLUE}; errar, 0. ${qz.BETS} apostas por jogo: acertar com aposta vale o dobro, errar tira ${qz.BET_LOSS} (o total nunca fica abaixo de 0). A partir de ${qz.STREAK_FROM} certas seguidas, cada certa vale mais 1. Na ronda final, ${qz.N_FINALS} perguntas «qual destas é do partido?», com uma proposta que ele escreveu sozinho e duas de partidos que votam parecido: ${qz.FINAL} pontos cada. O título mede-se contra o máximo sem apostas nem séries. «Querias isto?» não dá pontos. «A dois»: cada um responde à vez no mesmo telemóvel, sem pistas nem apostas; «Querem o mesmo?» conta as propostas a que os dois responderam «querias?» da mesma maneira. Os textos são resumos feitos por IA a partir do texto oficial; o autor só aparece depois de responderes.`;
  const inTheme = (key: string | null) => (l: Law) => !key || inPick(key, l);
  const closeCache = new Map<string, Record<string, number | null>>();
  /** How often each party votes like `p`, over every law in the file (dossier.sameVote). */
  const closeTo = (p: string): Record<string, number | null> => {
    if (!closeCache.has(p)) closeCache.set(p, Object.fromEntries(PARTIES.filter(q => q !== p).map(q => [q, dos.sameVote(ALL, p, q, () => true).pct])));
    return closeCache.get(p)!;
  };

  /* ---------- What this browser has already been dealt (quem.remember; wiped with «O meu registo» › Apagar tudo) ---------- */
  const SEEN_KEY = 'relator.votaTu.quem';
  const loadSeen = (): string[] => {
    try { const v = JSON.parse(localStorage.getItem(SEEN_KEY) || '[]') as unknown; return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []; } catch { return []; }
  };
  const saveSeen = (ids: string[]): void => { try { localStorage.setItem(SEEN_KEY, JSON.stringify(qz.remember(loadSeen(), ids))); } catch { /* blocked: every case starts from the newest */ } };

  const per = (): number => Q.long ? qz.PER_PARTY + 1 : qz.PER_PARTY;
  const nMain = () => Q.rounds.length, nAll = () => Q.rounds.length + Q.finals.length;
  const inFinal = () => Q.i >= nMain();
  const round = (): QRound => Q.rounds[Q.i];
  const fin = (): qz.Final => Q.finals[Q.i - nMain()];
  const players = (): Pi[] => Q.duo ? [0, 1] : [0];

  /* ---------- The two players: the A dois greys and dots of the Funil, their names or «Pessoa N» ---------- */
  const nm = (pi: Pi): string => esc(Q.names[pi].trim() || `Pessoa ${pi + 1}`);
  const ini = (pi: Pi): string => (Array.from(Q.names[pi].trim())[0] ?? String(pi + 1)).toUpperCase();
  /** First letters, or 1 / 2 when both names start alike (so the two dots never look the same). */
  const mark = (pi: Pi): string => ini(0) === ini(1) ? String(pi + 1) : ini(pi);
  const dot = (pi: Pi, size = ''): string => `<span class="duo-dot ${size}" data-qz-dot="${pi}" style="--dg:${CITIZEN[pi]}">${esc(mark(pi))}</span>`;

  /** Only what is on the table counts: a round once its card has flipped (in «A dois» the first answer stays hidden until then). */
  const shownAt = (k: number, flipped: Phase): boolean => Q.step === 'fim' || k < Q.i || (k === Q.i && Q.phase === flipped);
  const results = (pi: Pi) => Q.rounds.filter((r, k) => shownAt(k, 'rev') && Q.G[pi][r.law.id]).map(r => ({ right: Q.G[pi][r.law.id] === r.who, clue: !Q.duo && !!Q.clue[r.law.id], bet: !Q.duo && !!Q.bet[r.law.id] }));
  const isTarget = (f: qz.Final, id: string | undefined): boolean => { const l = f.options.find(x => x.id === id); return !!l && qz.partiesOf(l, PARTIES).join() === f.target; };
  const finalsRight = (pi: Pi): number => Q.finals.filter((f, k) => shownAt(nMain() + k, 'frev') && isTarget(f, Q.F[pi][k])).length;
  const score = (pi: Pi): number => qz.tally(results(pi)).total + finalsRight(pi) * qz.FINAL;
  const streak = (pi: Pi): number => { const e = qz.tally(results(pi)).each; return e.length ? e[e.length - 1].streak : 0; };
  const bestStreak = (pi: Pi): number => Math.max(0, ...qz.tally(results(pi)).each.map(x => x.streak));
  const rightOf = (pi: Pi): number => results(pi).filter(x => x.right).length;
  const betsLeft = (): number => qz.BETS - Object.values(Q.bet).filter(Boolean).length;
  const outWord = (l: Law): string => { const o = dos.outcomeOf(l); return o === 'lei' ? 'Virou lei' : o === 'caiu' ? 'Foi chumbada' : 'Ainda está a caminho'; };
  const authorChips = (l: Law): string => qz.partiesOf(l, PARTIES).map(p => `<span class="qz-a" style="--c:${colorOf(p)}"><i></i><b>${esc(p)}</b></span>`).join(' <span class="muted">e</span> ');
  const lead = (l: Law): string => esc(S.cardLead(l) ?? l.title);
  const votesLine = (l: Law): string => {
    const g = (v: 'F' | 'A' | 'C') => PARTIES.filter(p => l.pos[p] === v);
    const row = (t: string, ps: string[]) => ps.length ? `<p class="qz-v"><span>${t}</span>${chips(ps)}</p>` : '';
    return row('A favor', g('F')) + row('Abstenção', g('A')) + row('Contra', g('C'));
  };
  /** The mix-ups of one player, the pair confused most often first. */
  const mixesOf = (pi: Pi): { a: string; g: string; n: number }[] => {
    const m = new Map<string, number>();
    Q.rounds.forEach(r => { const g = Q.G[pi][r.law.id]; if (g && g !== r.who) m.set(`${r.who}|${g}`, (m.get(`${r.who}|${g}`) ?? 0) + 1); });
    return [...m].sort((x, y) => y[1] - x[1]).map(([k, n]) => { const [a, g] = k.split('|'); return { a, g, n }; });
  };
  /** «Querias?» of both players on one proposal, in words. */
  const wantSaid = (id: string): string => {
    if (!Q.duo) { const w = Q.W[0][id]; return w ? (w === 'y' ? 'querias' : 'não querias') : ''; }
    const a = Q.W[0][id], b = Q.W[1][id];
    if (!a || !b) return a ? `${nm(0)} ${a === 'y' ? 'queria' : 'não queria'}` : b ? `${nm(1)} ${b === 'y' ? 'queria' : 'não queria'}` : '';
    return a === b ? (a === 'y' ? 'os dois queriam' : 'nenhum queria') : `só ${nm(a === 'y' ? 0 : 1)} queria`;
  };

  /* ---------- Pictures: a party as one of the explainer's Pontos, and the case folder that changes hands ---------- */
  type Mood = '' | 'up' | 'low';
  const face = (p: string, k: number, m: Mood = ''): string => `<svg class="qz-p" viewBox="0 0 64 62" aria-hidden="true">${pontos({
    cx: 32, cy: 32, r: 22, fill: colorOf(p), hands: m === 'up' ? 'up' : m === 'low' ? 'low' : undefined,
    mouth: m === 'up' ? 'grin' : m === 'low' ? 'frown' : 'smile', blink: 3.6 + (k % 4) * .45, delay: (k * .37) % 3
  })}</svg>`;
  /** A manila folder with a «?», centred on 0,0 and `s` times its 24 × 18 size (the phone of the other games' hand-over). */
  const folderShape = (s = 1): string => `<g transform="scale(${s})"><path d="M-12 -7h8l2 -3h7v3h7v16h-24z" fill="#C9A659"/><rect x="-12" y="-5" width="24" height="14" rx="1.6" fill="#E8C77A"/><text x="0" y="6" text-anchor="middle" font-size="10" font-weight="900" fill="#7A5A1E">?</text></g>`;

  function start(key: string | null): void {
    Q = fresh(Q); Q.theme = key;
    const th = inTheme(key), seen = new Set(loadSeen());
    Q.rounds = shuffled(qz.deal(ALL, PARTIES, shuffled(PARTIES), th, qz.N_PARTIES, per(), seen)).map(r => ({ ...r, sus: qz.suspectsOf(r, PARTIES, closeTo(r.who), shuffled) }));
    const used = new Set(Q.rounds.map(r => r.law.id));
    for (const t of shuffled([...new Set(Q.rounds.map(r => r.who))])) {
      if (Q.finals.length >= qz.N_FINALS) break;
      const f = qz.finalFor(ALL, PARTIES, t, used, th, closeTo(t), shuffled, seen);
      if (f) { Q.finals.push(f); f.options.forEach(l => used.add(l.id)); }
    }
    Q.phase = 'want';
    Q.step = Q.rounds.length ? 'play' : 'temas';
    if (Q.rounds.length) { saveSeen([...used]); S.track(Q.duo ? 'start:quem-duo' : 'start:quem'); }
  }

  /* ---------- Screens ---------- */
  function temas(): string {
    const tile = (key: string | null, label: string, color: string) => {
      const n = qz.dealable(ALL, PARTIES, inTheme(key), per()), ok = n >= qz.N_PARTIES;
      return `<button type="button" class="tile qz-tile" data-act="q-theme" data-arg="${esc(key ?? '*')}" style="--c:${esc(color)}" ${ok ? '' : 'disabled'}><span class="tname"><i class="tsq" style="background:${esc(color)}"></i>${esc(label)}</span><small class="n">${ok ? `${n} partidos com propostas` : 'poucas propostas'}</small></button>`;
    };
    const opt = (act: string, on: boolean, val: number, label: string, sub: string) => `<button type="button" class="btn" data-act="${act}" data-arg="${val}" aria-pressed="${on}">${label}<small>${sub}</small></button>`;
    return `<div class="scr qz"><div class="qz-hero"><span class="qz-folder" aria-hidden="true"><i></i><b>?</b></span><div><p class="dec-k">Caso aberto</p><h2>O que querem mesmo?</h2>
      <p>O que um partido escreve e leva a votos mostra o que quer. Lês propostas reais, sem autor, e descobres quem as escreveu.</p></div></div>
      <ol class="qz-how">
        <li><b>Querias isto?</b> Não dá pontos; no fim diz quem escreve o que tu queres.</li>
        <li><b>Quem escreveu?</b> 4 suspeitos; 2 votam quase sempre como o autor.</li>
        <li><b>Ronda final:</b> qual destas três é do partido?</li></ol>
      <div class="duo-modes qz-mode" role="group" aria-label="Jogadores">${opt('q-duo', !Q.duo, 0, 'Sozinho', 'com pistas e apostas')}${opt('q-duo', Q.duo, 1, 'A dois', 'à vez, no mesmo telemóvel')}</div>
      <div class="duo-modes qz-mode" role="group" aria-label="Duração">${opt('q-long', !Q.long, 0, 'Rápido', `${qz.N_PARTIES * qz.PER_PARTY} propostas · 5 min`)}${opt('q-long', Q.long, 1, 'Completo', `${qz.N_PARTIES * (qz.PER_PARTY + 1)} propostas · 8 min`)}</div>
      <p class="choice-label">Escolhe o tema</p>
      <div class="tiles" role="group" aria-label="Temas">${tile(null, 'Todos os temas', '#1C2621')}${PICKS.map(t => tile(t.key, t.label, t.color)).join('')}</div>${ruleBox(RULE_Q)}</div>`;
  }
  /** A dois, first screen: the Funil's «Quem joga?» (two greys on a stage, the names under them as you type). */
  function nomes(): string {
    const field = (pi: Pi) => `<label class="duo-field">${dot(pi)}<input type="text" data-act-input="q-n${pi + 1}" placeholder="Pessoa ${pi + 1}" value="${esc(Q.names[pi])}" maxlength="12" autocomplete="off" enterkeyhint="done" aria-label="Nome de quem joga em ${pi + 1}.º"></label>`;
    const stage = `<div class="duo-stage"><svg viewBox="0 0 340 170" role="img" aria-label="Dois jogadores">${pontos({ cx: 112, cy: 72, r: 38, fill: CITIZEN[0], blink: 3.9 })}${pontos({ cx: 228, cy: 72, r: 38, fill: CITIZEN[1], blink: 5.1, delay: 1.7 })}<g transform="translate(170 40)"><g class="qz-bob">${folderShape(1.6)}</g></g><text x="112" y="148" data-qz-name="0">${nm(0)}</text><text x="228" y="148" data-qz-name="1">${nm(1)}</text></svg></div>`;
    return `<div class="scr qz"><div class="dec duo-names"><p class="dec-k">Caso aberto · a dois</p><h2>Quem joga?</h2>${stage}
      <p class="muted small">Só para saberem de quem é a vez. Os nomes ficam neste ecrã e não são guardados.</p>${field(0)}${field(1)}
      <button class="btn primary wide" data-act="q-go">Abrir o caso</button><button class="link" data-act="q-again">Voltar</button></div></div>`;
  }
  function hud(): string {
    const pill = (pi: Pi) => {
      const s = score(pi), d = s - Q.shown[pi], on = Q.duo && Q.turn === pi && (Q.phase === 'want' || Q.phase === 'guess' || Q.phase === 'pick');
      return `<span class="qz-score ${on ? 'turn' : ''}" aria-live="polite">${Q.duo ? dot(pi, 'sm') : ''}<b>${s}</b> pts${d > 0 ? `<em class="qz-pop">+${d}</em>` : ''}</span>`;
    };
    const st = !Q.duo ? streak(0) : 0;
    return `<div class="q-top qz-top"><b>${inFinal() ? `Final ${Q.i - nMain() + 1} de ${Q.finals.length}` : `${Q.i + 1} de ${nMain()}`}</b>${S.dots(nAll(), Q.i, Q.phase === 'rev' || Q.phase === 'frev')}
      <span class="qz-hud">${st >= 2 ? `<span class="qz-st ${st >= qz.STREAK_FROM ? 'hot' : ''}">Série ${st}</span>` : ''}${players().map(pill).join('')}</span></div>`;
  }
  /** Whose turn it is (A dois only), the Funil's turn bar. */
  const turnBar = (): string => Q.duo ? `<p class="duo-who" style="--dg:${CITIZEN[Q.turn]}">${dot(Q.turn, 'sm')}<b>Vez de ${nm(Q.turn)}</b></p>` : '';
  /** The hand-over of «A dois»: the Funil's scene (the giver shuts their eyes, the receiver waves) with the case folder flying instead of the phone. */
  function pass(): string {
    const scene = `<svg class="duo-scene" viewBox="0 0 340 190" aria-hidden="true">${pontos({ cx: 96, cy: 88, r: 40, fill: CITIZEN[0], shut: true })}${pontos({ cx: 244, cy: 88, r: 40, fill: CITIZEN[1], mouth: 'grin', wave: true, blink: 4.6, delay: .8 })}<g transform="translate(134 98)"><g class="pp-hand">${folderShape(1.6)}</g></g></svg>`;
    return `<div class="scr qz">${hud()}<div class="swp duo-pass qz-pass">${scene}<p class="dec-k">${inFinal() ? 'Ronda final' : `Proposta ${Q.i + 1} de ${nMain()}`}</p><h2>Passa o telemóvel a ${nm(1)}</h2><p class="muted">${nm(0)} fecha os olhos. A resposta fica escondida.</p><button class="btn primary" data-act="q-ready">Sou ${nm(1)}</button></div></div>`;
  }
  function back(r: QRound): string {
    const l = r.law;
    const line = (pi: Pi): string => {
      const g = Q.G[pi][l.id], ok = g === r.who, k = results(pi).length - 1, e = qz.tally(results(pi)).each[k], why: string[] = [];
      if (ok) { why.push(!Q.duo && Q.clue[l.id] ? `${qz.CLUE} com pista` : `${qz.BASE}`); if (!Q.duo && Q.bet[l.id]) why.push('aposta ×2'); if (e && e.streak >= qz.STREAK_FROM) why.push(`+1 série de ${e.streak}`); }
      if (ok) return `<p class="qz-say ok">${Q.duo ? dot(pi, 'sm') : ''}<b>${Q.duo ? `${nm(pi)} acertou.` : 'Acertaste.'}</b> +${e?.pts ?? 0} <small>(${why.join(' · ')})</small></p>`;
      return `<p class="qz-say no">${Q.duo ? dot(pi, 'sm') : ''}<b>${Q.duo ? `${nm(pi)} disse ${esc(g)}.` : `Não foi ${esc(g)}.`}</b>${!Q.duo && Q.bet[l.id] ? ` <small>Aposta perdida: −${qz.BET_LOSS}</small>` : ''}</p>`;
    };
    const e0 = qz.tally(results(0)).each, firstStreak = !Q.duo && Q.G[0][l.id] === r.who && e0.length && e0[e0.length - 1].streak === qz.STREAK_FROM, w = wantSaid(l.id);
    return `<div class="fb qz-back" style="--c:${colorOf(r.who)}"><div class="fb-say">${players().map(line).join('')}</div>${firstStreak ? `<p class="qz-tip"><em class="qz-new">Série</em> ${qz.STREAK_FROM} certas seguidas: enquanto não errares, cada certa vale mais 1.</p>` : ''}
      <p class="qz-who">Escreveu-a ${authorChips(l)}</p><p class="qz-wn">${qz.partiesOf(l, PARTIES).map(p => esc(nameOf(p))).join(' · ')}</p>
      <p><span class="dl-out o-${dos.outcomeOf(l)}">${outWord(l)}</span> <span class="small muted">votada a ${dt(l.date)}</span>${w ? ` <span class="small">· ${w}</span>` : ''}</p>
      <details class="rule fb-more"><summary>Como votaram</summary>${votesLine(l)}${srcOf(l)}</details>${whatIsIt(l, true)}</div>`;
  }
  /** The four suspects as buttons: each a Pontos in its party's colour, with the code and the name. */
  const suspects = (r: QRound): string => `<div class="qz-sus" role="group" aria-label="Suspeitos">${r.sus.map((p, k) => `<button type="button" class="qz-s" data-act="q-guess" data-arg="${esc(p)}" style="--c:${colorOf(p)};--k:${k}">${face(p, k)}<b>${esc(p)}</b><small>${esc(nameOf(p))}</small></button>`).join('')}</div>`;
  /** After the answer the same four, in the same places, as a line-up: the author raises both hands, a wrong pick looks down, the rest step back. */
  function lineup(r: QRound): string {
    const cells = r.sus.map((p, k) => {
      const au = p === r.who, by = players().filter(pi => Q.G[pi][r.law.id] === p);
      const picks = by.map(pi => Q.duo ? dot(pi, 'sm') : `<span class="qz-mine">${au ? 'a tua' : 'escolheste'}</span>`).join('');
      return `<li class="qz-l ${au ? 'au' : by.length ? 'no' : 'off'}" style="--c:${colorOf(p)};--k:${k}">${face(p, k, au ? 'up' : by.length ? 'low' : '')}<b>${esc(p)}</b>${au ? '<em class="qz-tag">Escreveu</em>' : ''}<span class="qz-picks">${picks}</span></li>`;
    }).join('');
    return `<ol class="qz-line" aria-label="Os suspeitos: quem escreveu e quem foi escolhido">${cells}</ol>`;
  }
  function play(): string {
    if (Q.phase === 'pass' || Q.phase === 'fpass') return pass();
    if (inFinal()) return finalRound();
    const r = round(), l = r.law, last = Q.i + 1 >= nAll();
    const card = swipeCard(l, { rev: Q.rev, justRev: Q.justRev, back: Q.rev ? back(r) : '', last, secret: true, plain: true, labels: ['Não queria', 'Queria'] });
    let below = '';
    if (Q.phase === 'want') below = `<p class="qz-ask"><b>${Q.duo ? `${nm(Q.turn)}, querias que isto passasse?` : 'Querias que isto passasse?'}</b> <span class="muted">Não conta pontos.</span></p>
      <div class="hint"><span>‹ Não queria</span><span></span><span>Queria ›</span></div><div class="ans"><button class="btn" data-act="ans" data-arg="C">Não queria</button><button class="btn" data-act="ans" data-arg="F">Queria</button></div><div class="ans-row"><button class="link" data-act="ans" data-arg="skip">Não sei</button></div>`;
    else if (Q.phase === 'guess') {
      const against = PARTIES.filter(p => l.pos[p] === 'C'), bl = betsLeft();
      const tools = Q.duo ? '' : Q.i === 0 ? `<p class="qz-tip">Dois deles votam quase sempre como o autor. Pensa no que cada um costuma propor.</p>` : `<div class="qz-tools">
          ${Q.i >= 2 ? `<button type="button" class="qz-bet ${Q.armed ? 'on' : ''}" data-act="q-bet" aria-pressed="${Q.armed}" ${!bl && !Q.armed ? 'disabled' : ''}>${Q.i === 2 ? '<em class="qz-new">Novo</em>' : ''}<b>${Q.armed ? 'Aposta feita' : 'Apostar'}</b><small>${Q.armed ? `acertar vale o dobro, errar tira ${qz.BET_LOSS}` : `${bl} por usar · dobro ou −${qz.BET_LOSS}`}</small></button>` : ''}
          ${Q.clue[l.id] ? `<p class="qz-clue"><b>Pista:</b> ${against.length ? `votaram contra ${chips(against)}. O autor nunca vota contra a sua proposta.` : 'ninguém votou contra.'}</p>` : `<button type="button" class="qz-bet" data-act="q-clue">${Q.i === 1 ? '<em class="qz-new">Novo</em>' : ''}<b>Pedir pista</b><small>quem votou contra · acertar vale ${qz.CLUE}</small></button>`}
        </div>`;
      below = `<p class="qz-ask"><b>${Q.duo ? `${nm(Q.turn)}: quem escreveu?` : 'Quem escreveu?'}</b></p>${suspects(r)}${tools}`;
    } else below = `${lineup(r)}<button class="btn primary wide" data-act="q-next">${last ? 'Fechar o caso' : Q.i + 1 === nMain() ? 'Ronda final' : 'Próxima proposta'}</button>`;
    return `<div class="scr qz swp">${hud()}${Q.phase === 'rev' ? '' : turnBar()}${card}${below}${ruleBox(RULE_Q)}</div>`;
  }
  function finalRound(): string {
    const k = Q.i - nMain(), f = fin(), done = Q.phase === 'frev', last = Q.i + 1 >= nAll();
    const opt = (l: Law, n: number) => {
      const right = qz.partiesOf(l, PARTIES).join() === f.target, by = players().filter(pi => Q.F[pi][k] === l.id);
      const cls = !done ? '' : right ? 'right' : by.length ? 'wrong' : 'other';
      return `<article class="dl qz-fo ${cls}" style="--k:${n}"><span class="qz-fn">${String.fromCharCode(65 + n)}</span><p class="q-plain">${lead(l)}</p>
        ${done ? `<p class="qz-fa">${authorChips(l)} <span class="dl-out o-${dos.outcomeOf(l)}">${outWord(l)}</span>${by.map(pi => Q.duo ? ` <span class="qz-by">${dot(pi, 'sm')} escolha de ${nm(pi)}</span>` : ' <span class="qz-by">a tua escolha</span>').join('')}</p>` : `<button type="button" class="btn" data-act="q-fpick" data-arg="${esc(l.id)}">É esta</button>`}</article>`;
    };
    const verdict = done ? players().map(pi => isTarget(f, Q.F[pi][k]) ? `<p class="qz-say ok">${Q.duo ? dot(pi, 'sm') : ''}<b>${Q.duo ? `${nm(pi)} acertou.` : 'Certo!'}</b> +${qz.FINAL}</p>` : `<p class="qz-say no">${Q.duo ? dot(pi, 'sm') : ''}<b>${Q.duo ? `${nm(pi)} errou.` : 'Não era essa.'}</b></p>`).join('') : '';
    return `<div class="scr qz">${hud()}${done ? '' : turnBar()}<div class="qz-fh" style="--c:${colorOf(f.target)}">${face(f.target, 0, done ? 'up' : '')}<div><p class="dec-k">Ronda final</p><h2 class="qz-fq">Qual destas três é do ${chip(f.target)}?</h2></div></div>
      <p class="muted small">Uma foi escrita por ${esc(nameOf(f.target))}, sozinho. As outras duas, por partidos que votam parecido. Vale ${qz.FINAL} pontos, sem pistas.</p>
      <div class="qz-fin">${f.options.map(opt).join('')}</div><div class="qz-fv">${verdict}</div>
      ${done ? `<button class="btn primary wide" data-act="q-next">${last ? 'Fechar o caso' : 'Próxima'}</button>` : ''}${ruleBox(RULE_Q)}</div>`;
  }

  /* ---------- The end: the rank, the image card, what the game found ---------- */
  const rankFor = (pi: Pi) => qz.rankOf(score(pi), qz.maxBase(nMain(), Q.finals.length));
  const winner = (): Pi | null => !Q.duo ? 0 : score(0) === score(1) ? null : score(0) > score(1) ? 0 : 1;
  const agree = () => qz.agreeOf(Q.rounds.map(r => r.law.id), Q.W[0], Q.W[1]);
  const plain = (pi: Pi): string => Q.names[pi].trim() || `Pessoa ${pi + 1}`;
  /** The line to share: rank, points, and one mix-up (never what the reader wanted: that stays private). */
  function shareText(): string {
    if (Q.duo) { const w = winner(); return `Caso aberto a dois · ${plain(0)} ${score(0)} · ${plain(1)} ${score(1)}${w === null ? ' · empate' : ` · ganhou ${plain(w)}`}. Descobre quem escreve o quê:`; }
    const rk = rankFor(0), mx = mixesOf(0)[0];
    return `Caso aberto · ${rk.title} · ${score(0)} pontos · acertei ${rightOf(0)} de ${nMain()} autores${mx ? ` · confundi ${mx.a} com ${mx.g}` : ''}. Descobre quem escreve o quê:`;
  }

  /** One Pontos on the card's canvas: the same proportions as pontos.ts (shadow, hands, dot, highlight, cheeks, eyes, mouth). */
  function paintPonto(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, fill: string, m: Mood): void {
    const k = r / 26, INK = '#1C2621', disc = (x: number, y: number, rr: number, c: string) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.fill(); };
    g.fillStyle = 'rgba(28,38,33,.12)'; g.beginPath(); g.ellipse(cx, cy + r, 22 * k, 3.7 * k, 0, 0, Math.PI * 2); g.fill();
    const hand = (x: number, y: number) => { disc(x, y, 6 * k, fill); disc(x, y, 6 * k, 'rgba(28,38,33,.18)'); };
    if (m === 'up') { hand(cx - 1.08 * r, cy - .62 * r); hand(cx + 1.08 * r, cy - .62 * r); }
    else if (m === 'low') { hand(cx - .78 * r, cy + .72 * r); hand(cx + .78 * r, cy + .72 * r); }
    else { hand(cx - 1.02 * r, cy + .38 * r); hand(cx + 1.02 * r, cy + .38 * r); }
    disc(cx, cy, r, fill); disc(cx - .38 * r, cy - .44 * r, .2 * r, 'rgba(255,255,255,.25)');
    for (const d of [-1, 1]) disc(cx + d * .56 * r, cy + .18 * r, 3.9 * k, 'rgba(240,143,127,.4)');
    const ey = cy - .1 * r;
    for (const d of [-1, 1]) { const x = cx + d * .3 * r; g.fillStyle = INK; g.beginPath(); g.ellipse(x, ey, 2.9 * k, 3.8 * k, 0, 0, Math.PI * 2); g.fill(); disc(x + .95 * k, ey - 1.3 * k, 1.05 * k, '#FFFFFF'); }
    const my = cy + .26 * r; g.strokeStyle = INK; g.fillStyle = INK; g.lineWidth = 2.1 * k; g.lineCap = 'round'; g.beginPath();
    if (m === 'up') { g.moveTo(cx - 5.8 * k, my - 1.2 * k); g.quadraticCurveTo(cx, my + 8.2 * k, cx + 5.8 * k, my - 1.2 * k); g.closePath(); g.fill(); }
    else if (m === 'low') { g.moveTo(cx - 4 * k, my + 2.6 * k); g.quadraticCurveTo(cx, my - 1.2 * k, cx + 4 * k, my + 2.6 * k); g.stroke(); }
    else { g.moveTo(cx - 4.7 * k, my - .6 * k); g.quadraticCurveTo(cx, my + 3.9 * k, cx + 4.7 * k, my - .6 * k); g.stroke(); }
  }
  /**
   * The image card (1080 × 1350), in the family of the seat card (seat-card.ts: cream, ink, muted, the site font, the link in green,
   * parties' colours only on their Pontos) with this game's rust «Caso fechado» stamp. Solo: the title, the points, one mix-up;
   * A dois: both players and who won. Never what anyone wanted.
   */
  function drawCard(): HTMLCanvasElement {
    const W = 1080, H = 1350, X = 96, BG = '#FFF7DD', INK = '#1C2621', MUTED = '#56625B', GREEN = '#046A38', RUST = '#9A4B2B';
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d')!, FONT = `'Schibsted Grotesk', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`;
    const font = (w: number, px: number) => { g.font = `${w} ${px}px ${FONT}`; };
    const fit = (t: string, w: number, px: number, max: number) => { font(w, px); while (g.measureText(t).width > max && px > 30) { px -= 4; font(w, px); } };
    const text = (t: string, x: number, y: number, color: string, align: CanvasTextAlign = 'left') => { g.fillStyle = color; g.textAlign = align; g.fillText(t, x, y); g.textAlign = 'left'; };
    g.fillStyle = BG; g.fillRect(0, 0, W, H); g.textBaseline = 'alphabetic';
    font(700, 28); text('CASO ABERTO · VOTA TU, RELATOR.PT', X, 120, MUTED);
    // The stamp, top right.
    g.save(); g.translate(W - 230, 250); g.rotate(-0.12); g.strokeStyle = RUST; g.lineWidth = 8; g.strokeRect(-170, -58, 340, 116);
    font(900, 50); text('FECHADO', 0, 18, RUST, 'center'); g.restore();
    let y = 300;
    if (!Q.duo) {
      const rk = rankFor(0);
      font(700, 32); text('O MEU TÍTULO', X, y - 60, MUTED);
      fit(rk.title, 800, 92, W - 2 * X - 330); text(rk.title, X, y + 30, INK);
      font(800, 180); text(String(score(0)), X, y + 250, GREEN); const pw = g.measureText(String(score(0))).width;
      font(600, 54); text('pontos', X + pw + 24, y + 250, GREEN);
      font(500, 40); text(`Acertei ${rightOf(0)} de ${nMain()} autores${Q.finals.length ? ` · ${finalsRight(0)} de ${Q.finals.length} na final` : ''}`, X, y + 330, INK);
      if (bestStreak(0) >= 2) text(`Melhor série: ${bestStreak(0)} seguidas`, X, y + 390, MUTED);
      const mx = mixesOf(0)[0];
      if (mx) {
        font(700, 32); text('CONFUNDI', X, y + 490, MUTED);
        const yy = y + 580; paintPonto(g, X + 46, yy - 14, 40, colorOf(mx.g), 'low'); font(800, 52); text(mx.g, X + 112, yy, INK);
        let x = X + 112 + g.measureText(mx.g).width + 28; font(500, 44); text('com', x, yy, MUTED); x += g.measureText('com').width + 70;
        paintPonto(g, x, yy - 14, 40, colorOf(mx.a), ''); font(800, 52); text(mx.a, x + 66, yy, INK);
      }
    } else {
      const w = winner(), a = agree();
      font(700, 32); text('A DOIS', X, y - 60, MUTED);
      fit(w === null ? 'Empate!' : `Ganhou ${plain(w)}`, 800, 92, W - 2 * X - 330); text(w === null ? 'Empate!' : `Ganhou ${plain(w)}`, X, y + 30, INK);
      ([0, 1] as Pi[]).forEach(pi => {
        const cx = pi === 0 ? 300 : 780;
        paintPonto(g, cx, y + 200, 76, CITIZEN[pi], w === pi ? 'up' : '');
        fit(plain(pi), 700, 46, 400); text(plain(pi), cx, y + 350, INK, 'center');
        font(800, 120); text(String(score(pi)), cx, y + 480, w === pi ? GREEN : INK, 'center');
        font(500, 32); text(`${rightOf(pi)} de ${nMain()} autores`, cx, y + 530, MUTED, 'center');
      });
      if (a.both) { font(700, 40); text(`Querem o mesmo em ${a.same} de ${a.both} propostas`, W / 2, y + 640, INK, 'center'); }
    }
    // The suspects of this case, as Pontos in their colours.
    const met = [...new Set(Q.rounds.map(r => r.who))], sw = (W - 2 * X) / Math.max(1, met.length);
    font(700, 28); text('OS SUSPEITOS DESTE CASO', X, 1040, MUTED);
    met.forEach((p, k) => { const cx = X + sw * (k + .5); paintPonto(g, cx, 1110, 36, colorOf(p), ''); font(800, 34); text(p, cx, 1190, INK, 'center'); });
    font(400, 30); text('Propostas reais, escritas e levadas a votos no Parlamento.', X, 1262, MUTED);
    font(700, 34); text('relator.pt/vota-tu', W - X, 1310, GREEN, 'right');
    return c;
  }
  /** The card as a PNG, made when the end screen is drawn: the share sheet must open straight from the tap (Safari refuses a stale one). */
  let cardPng: Blob | null = null;
  async function prepCard(): Promise<void> {
    const no = gameNo; cardPng = null;
    try { await document.fonts.load(`700 48px "Schibsted Grotesk"`); } catch { /* the fallback font is fine */ }
    if (no !== gameNo || Q.step !== 'fim') return;
    try {
      const c = drawCard(); Q.img = c.toDataURL('image/png');
      const img = S.scr.querySelector<HTMLImageElement>('.qz-img'); if (img) { img.src = Q.img; img.classList.add('in'); }
      c.toBlob(b => { if (no === gameNo) cardPng = b; }, 'image/png');
    } catch { Q.img = ''; }
  }
  const cardBlob = (): Promise<Blob | null> => cardPng ? Promise.resolve(cardPng) : new Promise(res => drawCard().toBlob(b => res(b), 'image/png'));
  async function share(): Promise<void> {
    const url = `${location.origin}/vota-tu?jogo=quem`, text = shareText();
    const toastFor = (t: string) => { S.ui.toast = t; render(false); S.later(() => { S.ui.toast = ''; S.scr.querySelector('.toast')?.remove(); }, 3200); };
    const copy = async () => { try { await navigator.clipboard.writeText(`${text} ${url}`); toastFor('Copiado: o teu caso e a ligação.'); } catch { toastFor('Não deu para partilhar. Descarrega a imagem.'); } };
    try {
      const blob = cardPng ?? await cardBlob(), file = blob ? new File([blob], 'caso-aberto.png', { type: 'image/png' }) : null;
      if (file && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'Caso aberto · Relator.pt', text: `${text} ${url}` }); return; }
      if (typeof navigator.share === 'function') { await navigator.share({ title: 'Caso aberto · Relator.pt', text, url }); return; }
      await copy();
    } catch (e) {
      // The reader closed the sheet: nothing to say. Anything else (the browser refused): the text goes to the clipboard instead.
      if ((e as DOMException)?.name !== 'AbortError') await copy();
    }
  }
  function download(): void {
    void cardBlob().then(b => {
      if (!b) return;
      const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'caso-aberto.png'; document.body.appendChild(a); a.click(); a.remove();
      S.later(() => URL.revokeObjectURL(a.href), 1000);
    });
  }
  function fim(): string {
    const max = qz.maxBase(nMain(), Q.finals.length);
    let head: string, extra = '';
    if (Q.duo) {
      const w = winner(), a = agree();
      const col = (pi: Pi) => `<div class="qz-pl ${w === pi ? 'win' : ''}"><svg class="qz-pp" viewBox="0 0 64 62" aria-hidden="true">${pontos({ cx: 32, cy: 32, r: 22, fill: CITIZEN[pi], hands: w === pi ? 'up' : undefined, mouth: w === pi ? 'grin' : 'smile', blink: 4 + pi, delay: pi * 1.3 })}</svg><span class="qz-pn">${nm(pi)}</span><b class="qz-big" data-count="${score(pi)}">${score(pi)}</b><small>${rightOf(pi)} de ${nMain()} autores · ${finalsRight(pi)} de ${Q.finals.length} na final${bestStreak(pi) >= 2 ? ` · série ${bestStreak(pi)}` : ''}</small>${w === pi ? '<em class="qz-crown">Ganhou</em>' : ''}</div>`;
      head = `<section class="qz-badge duo"><span class="qz-case">Caso fechado</span><h2>${w === null ? 'Empate!' : `Ganhou ${nm(w)}`}</h2><div class="qz-duo">${col(0)}<span class="qz-vs">vs</span>${col(1)}</div></section>`;
      if (a.both) {
        const sq = Q.rounds.map((r, k) => { const x = Q.W[0][r.law.id], y = Q.W[1][r.law.id]; return !x || !y ? `<span title="Proposta ${k + 1}: um dos dois não sabia">?</span>` : x === y ? `<span class="same" title="Proposta ${k + 1}: iguais">=</span>` : `<span title="Proposta ${k + 1}: diferentes">≠</span>`; }).join('');
        extra = `<section class="duo-hero qz-agree"><p class="kick">Querem o mesmo?</p><p class="duo-big">${a.same} de ${a.both}</p><p class="duo-sub">propostas com a mesma resposta a «querias isto?»</p><div class="duo-strip" aria-hidden="true">${sq}</div></section>`;
      }
    } else {
      const rk = rankFor(0);
      head = `<section class="qz-badge lv${rk.level}"><span class="qz-case">Caso fechado</span><span class="qz-rank">${rk.title}</span><p class="qz-pts"><b class="qz-big" data-count="${score(0)}">${score(0)}</b> pontos</p><p class="qz-sub">${rightOf(0)} de ${nMain()} autores${Q.finals.length ? ` · ${finalsRight(0)} de ${Q.finals.length} na final` : ''}${bestStreak(0) >= 2 ? ` · melhor série ${bestStreak(0)}` : ''} · máximo sem bónus ${max}</p><p>${rk.line}</p></section>`;
    }
    const wa = dos.wantOf(Q.rounds.map(r => r.law), Q.W[0], PARTIES), met = [...new Set(Q.rounds.map(r => r.who))];
    const wrows = Q.duo ? '' : met.filter(p => wa[p].m).sort((a, b) => (wa[b].pct ?? -1) - (wa[a].pct ?? -1) || wa[b].m - wa[a].m).map(p => `<div class="dsum-r" style="--c:${colorOf(p)}"><span class="dsum-p"><i></i><b>${esc(p)}</b><small>${esc(nameOf(p))}</small></span><span class="bud-bar"><i style="width:${wa[p].pct ?? 0}%"></i></span><span class="dsum-n">querias <b>${wa[p].s} de ${wa[p].m}</b></span></div>`).join('');
    const mixes = players().flatMap(pi => mixesOf(pi).slice(0, 3).map(m => { const c = closeTo(m.a)[m.g]; return `<li>${Q.duo ? `${dot(pi, 'sm')} <b>${nm(pi)}</b> achou` : 'Achaste'} que era ${chip(m.g)} e era ${chip(m.a)}${m.n > 1 ? ` (${m.n} vezes)` : ''}.${c != null ? ` <small class="muted">Votam igual em ${c}% das leis.</small>` : ''}</li>`; })).join('');
    const mark1 = (pi: Pi, r: QRound) => { const g = Q.G[pi][r.law.id], ok = g === r.who; return `<span class="qz-ok ${ok ? 'y' : 'n'}" title="${Q.duo ? nm(pi) + ': ' : ''}${ok ? 'acertou' : 'disse ' + esc(g ?? '')}">${Q.duo ? esc(mark(pi)) : ''}${ok ? '✓' : '✕'}</span>`; };
    const rows = Q.rounds.map(r => {
      const l = r.law, w = wantSaid(l.id), g = Q.G[0][l.id];
      return `<li class="qz-r" style="--c:${colorOf(r.who)}"><span class="qz-oks">${players().map(pi => mark1(pi, r)).join('')}</span><span class="qz-t">${lead(l)}</span>
        <span class="qz-m">${chips(qz.partiesOf(l, PARTIES))} <span class="dl-out o-${dos.outcomeOf(l)}">${outWord(l)}</span>${w ? `<small>${w}</small>` : ''}${!Q.duo && g && g !== r.who ? `<small>disseste ${esc(g)}</small>` : ''}<a class="src" href="${esc(l.link)}" target="_blank" rel="noopener">texto ↗</a></span></li>`;
    }).join('');
    return `<div class="scr qz"><div class="dec res"><p class="dec-k">O teu caso</p>${head}${extra}
      <section class="qz-share"><img class="qz-img ${Q.img ? 'in' : ''}" alt="O cartão do caso: ${Q.duo ? 'os dois jogadores e os pontos' : 'o título, os pontos e uma confusão'}, para partilhar" ${Q.img ? `src="${Q.img}"` : ''}><p class="small muted">O cartão que vai na partilha. Nunca diz o que querias.<br><button type="button" class="link" data-act="q-dl">Descarregar a imagem</button></p></section>
      ${wrows ? `<h3 class="dos-t">Quem escreve o que tu queres</h3><p class="small muted">Das propostas de cada partido que leste, quantas querias. É uma pista, não um resultado.</p><div class="dsum">${wrows}</div>` : ''}
      ${mixes ? `<h3 class="dos-t">Quem ${Q.duo ? 'confundiram' : 'confundiste'}</h3><ul class="qz-mix">${mixes}</ul>` : ''}
      <h3 class="dos-t">As ${nMain()} propostas</h3><ol class="qz-list">${rows}</ol>
      <div class="endbtns"><button class="btn primary wide" data-act="q-share">Partilhar o jogo</button><button class="btn wide" data-act="home">Jogar outro jogo</button><button class="btn wide" data-act="q-again">Jogar outra vez</button></div>
      ${S.notRec}${ruleBox(RULE_Q)}</div></div>`;
  }

  /* ---------- Effects (all skipped with prefers-reduced-motion) ---------- */
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  /** Confetti in the colours given, from the middle of the game. */
  function burst(colors: string[]): void {
    if (still()) return;
    const host = S.scr.querySelector<HTMLElement>('.qz'); if (!host) return;
    const b = document.createElement('div'); b.className = 'qz-burst'; b.setAttribute('aria-hidden', 'true');
    for (let k = 0; k < 34; k++) {
      const i = document.createElement('i'), a = Math.random() * Math.PI * 2, d = 120 + Math.random() * 220;
      i.style.cssText = `--x:${Math.cos(a) * d}px;--y:${Math.sin(a) * d - 120}px;--r:${Math.round(Math.random() * 720 - 360)}deg;--c:${colors[k % colors.length]};--t:${(.7 + Math.random() * .6).toFixed(2)}s`;
      b.appendChild(i);
    }
    host.appendChild(b); S.later(() => b.remove(), 1500);
  }
  function shake(sel: string): void { if (still()) return; const el = S.scr.querySelector<HTMLElement>(sel); if (!el) return; el.classList.remove('qz-shake'); void el.offsetWidth; el.classList.add('qz-shake'); }
  /** The big numbers count up from 0. */
  function countUp(): void {
    S.scr.querySelectorAll<HTMLElement>('[data-count]').forEach(el => {
      const to = Number(el.dataset['count']); if (still() || !to) return;
      const t0 = performance.now(), step = (t: number) => { const p = Math.min(1, (t - t0) / 900); el.textContent = String(Math.round(to * (1 - Math.pow(1 - p, 3)))); if (p < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    });
  }

  return {
    view(): string {
      const step = Q.step === 'temas' ? 'Escolhe o tema' : Q.step === 'nomes' ? 'A dois' : Q.step === 'play' ? (inFinal() ? 'Ronda final' : `Proposta ${Q.i + 1} de ${nMain()}`) : 'O teu caso';
      const body = Q.step === 'temas' ? temas() : Q.step === 'nomes' ? nomes() : Q.step === 'play' ? play() : fim();
      return bar('Caso aberto', step) + body + toast();
    },
    act(a: string, arg: Arg): void {
      const before = `${Q.step}${Q.i}${Q.phase === 'pass' || Q.phase === 'fpass'}`;
      switch (a) {
        // The names of «A dois», keystroke by keystroke: the stage and the dots follow without a redraw (it would drop the focus).
        case 'q-n1': case 'q-n2': {
          const pi: Pi = a === 'q-n1' ? 0 : 1; Q.names[pi] = String(arg ?? '').slice(0, 12);
          S.scr.querySelectorAll<SVGTextElement>('[data-qz-name]').forEach(t => { t.textContent = plain(Number(t.dataset['qzName']) as Pi); });
          S.scr.querySelectorAll<HTMLElement>('[data-qz-dot]').forEach(d => { d.textContent = mark(Number(d.dataset['qzDot']) as Pi); });
          return;
        }
        case 'q-duo': Q.duo = arg === 1; break;
        case 'q-long': Q.long = arg === 1; break;
        case 'q-theme': { const key = arg === '*' ? null : String(arg); if (Q.duo) { pendingTheme = key; Q.step = 'nomes'; } else start(key); break; }
        case 'q-go': start(pendingTheme); break;
        case 'ans': {
          if (Q.step !== 'play' || inFinal() || Q.phase !== 'want') return;
          const id = round().law.id, v = arg as Ans;
          if (v === 'F') Q.W[Q.turn][id] = 'y'; else if (v === 'C') Q.W[Q.turn][id] = 'n';
          Q.phase = 'guess'; Q.armed = false; toAsk = true; break;
        }
        case 'q-clue': if (Q.phase === 'guess' && !Q.duo) Q.clue[round().law.id] = true; break;
        case 'q-bet': if (Q.phase === 'guess' && !Q.duo && (Q.armed || betsLeft() > 0)) Q.armed = !Q.armed; break;
        case 'q-guess': {
          if (Q.phase !== 'guess') return;
          const r = round(), id = r.law.id;
          Q.G[Q.turn][id] = String(arg);
          if (Q.duo && Q.turn === 0) { Q.turn = 1; Q.phase = 'pass'; break; }
          if (!Q.duo) { Q.bet[id] = Q.armed; Q.armed = false; }
          Q.turn = 0; Q.phase = 'rev'; Q.rev = true; Q.justRev = true;
          Q.fx = players().some(pi => Q.G[pi][id] === r.who) ? 'win' : 'lose';
          break;
        }
        case 'q-fpick': {
          if (Q.phase !== 'pick' || !inFinal()) return;
          const k = Q.i - nMain();
          Q.F[Q.turn][k] = String(arg);
          if (Q.duo && Q.turn === 0) { Q.turn = 1; Q.phase = 'fpass'; break; }
          Q.turn = 0; Q.phase = 'frev';
          Q.fx = players().some(pi => isTarget(fin(), Q.F[pi][k])) ? 'win' : 'lose';
          break;
        }
        case 'q-ready': if (Q.phase === 'pass') Q.phase = 'want'; else if (Q.phase === 'fpass') Q.phase = 'pick'; break;
        case 'q-next':
          Q.rev = false; Q.justRev = false; Q.turn = 0; Q.i++;
          if (Q.i >= nAll()) { Q.step = 'fim'; Q.fx = 'win'; gameNo++; S.track(Q.duo ? 'finish:quem-duo' : 'finish:quem'); }
          else Q.phase = inFinal() ? 'pick' : 'want';
          break;
        case 'q-share': S.track('share:quem'); void share(); return;
        case 'q-dl': download(); return;
        case 'q-again': case 'restart': Q = fresh(Q); break;
      }
      render(before !== `${Q.step}${Q.i}${Q.phase === 'pass' || Q.phase === 'fpass'}`);
    },
    after(): void {
      const fx = Q.fx; Q.fx = '';
      // The «+n» floated once: what is on screen now is the new base.
      Q.shown = [score(0), score(1)];
      if (Q.step === 'fim') {
        if (!Q.img) void prepCard();
        if (fx) { countUp(); burst(Q.duo ? [CITIZEN[0], CITIZEN[1], '#046A38', '#E8C77A'] : ['#046A38', '#E8C77A', '#1C2621']); }
        return;
      }
      if (Q.step !== 'play' || Q.phase === 'pass' || Q.phase === 'fpass') return;
      if (inFinal()) {
        S.loadPlain(fin().options, () => { if (Q.step === 'play' && inFinal() && Q.phase !== 'fpass') render(false); });
        if (fx === 'win') burst([colorOf(fin().target), '#E8C77A', '#FFFFFF']); else if (fx === 'lose') shake('.qz-fin');
        return;
      }
      S.loadPlain([round().law, Q.rounds[Q.i + 1]?.law]);
      const r = round();
      if (fx === 'win') S.later(() => burst(qz.partiesOf(r.law, PARTIES).map(colorOf).concat('#E8C77A')), still() ? 0 : 380);
      else if (fx === 'lose') S.later(() => shake('.card'), still() ? 0 : 380);
      if (toAsk && Q.phase === 'guess') {
        toAsk = false;
        const ask = S.scr.querySelector<HTMLElement>('.qz-ask'), y = ask ? ask.getBoundingClientRect().top + window.scrollY - 96 : 0;
        if (ask && y > window.scrollY) window.scrollTo({ top: y, behavior: still() ? 'auto' : 'smooth' });
      }
      if (flipIn(Q)) return;
      if (Q.phase === 'want') bindSwipe(v => this.act('ans', v));
    }
  };
}
