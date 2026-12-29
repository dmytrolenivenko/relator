import { dateNum } from '../../core/format';
import { showQuote } from '../../core/util/text';
import { Law } from './vota-tu-data';
import { Arg, RepRow } from './vota-tu-types';
import { Game, Shared } from './vota-tu-shared';
import { isAbout, lifeCard } from './vida';
import * as pp from './percurso-pontos';
import { one } from './dossier';
import { pontos } from './pontos';
import * as cr from './claras-rules';
import * as scoring from './scoring';
import { entry, fieldShort } from './vota-tu-entry';

/*
 * «Dizem e fazem?» (once «Às claras», docs/ToDo/plano-diz-propoe-vota.md): one life card, the candidacies in play, three rounds with no name
 * on the cards, each played in 1 to 3 steps (cr.stepsFor / cr.voteSteps: 2026-12-03, the owner found one sentence and then on «too fast»).
 * «Dizem»: a sentence of each programme per step (Concordo / Não concordo). «Propõem»: a proposal each one took to Parliament per step, on the
 * standard law card (simple title, then «Ler mais» and the official title and link: lawCard; A favor / Contra). «Votam»: a few proposals where they
 * split per step (A favor / Contra), then how each one voted. After each step the cards turn: the party, the stamp, the votes. The end: the
 * points (a sentence ±1, a proposal ±2, a vote ±1, the proposer of a voted one ±2), where a party's words and votes part from the reader, every
 * party's answer card (Diz · Propõe · Vota) and Frente a frente on any two. «Palavra dada» (2026-11-24, the game's own action): after answering
 * a Dizem card the reader MAY bet (did that party get a law on it approved?), settled when the cards turn; never in the points, never needed to
 * turn the cards. The rules are pure, in claras-rules.ts. Laws answered go to the voting record, resolutions do not (as in the Questionário).
 */
export function createClaras(S: Shared): Game & { enter(): void } {
  const { esc, list, bar, toast, render, endScreen, endButtons, ruleBox, chip, nameOf, colorOf, record } = S;
  type Step = 'start' | 'play' | 'end';
  type Kind = 'diz' | 'prop' | 'vota';
  const KINDS: Record<Kind, { kick: string; ask: string; sub: string }> = {
    diz: { kick: 'Dizem', ask: 'Concordas?', sub: '' },
    prop: { kick: 'Propõem', ask: 'Votavas a favor?', sub: '' },
    vota: { kick: 'Votam', ask: 'Votavas a favor?', sub: '' }
  };
  /** One step of the game: its round and its place in it («Dizem · 2 de 3»). The plan is fixed when the game is dealt. */
  interface Turn { k: Kind; i: number; n: number }
  const roundOf = (r: number): Turn & (typeof KINDS)[Kind] => ({ ...M.plan[r], ...KINDS[M.plan[r].k] });

  interface DefParty { code: string; name: string; short: string; url: string }
  /** `themes`: the 13 areas and their topics, for a game played on «Temas do Parlamento». */
  interface DefFile { parties: DefParty[]; entries: cr.Entry[]; themes?: { key: string; topics: { id: string }[] }[] }
  let def: DefFile | null | undefined;
  /** One card of a Dizem or Propõem round: its party and what is dealt (nothing = the anonymous «não fala» / «nenhuma» card). */
  interface Item { u: string; id: string; q?: cr.Quote; a?: cr.Act }
  interface St {
    /** `tk`: the reader's themes when the game started (S.temaKey). */
    step: Step; r: number; tk: string; field: string[];
    /** The deal, fixed when the game starts: per step, the Dizem and Propõem cards (shuffled) and the Votam proposals; `plan` = every step in order. */
    deal: { diz: Item[][]; prop: Item[][]; vota: cr.Act[][] };
    plan: Turn[];
    /** The round's own screen is up (before the first step of each round). */
    intro: boolean;
    open: boolean[];
    /** Answers by card id: «d:<quote>», «p:<law>», «v:<law>». */
    ans: Record<string, boolean>;
    /** «Palavra dada»: the optional bet on each Dizem card, by card id (true = «Sim»). */
    bet: Record<string, boolean>;
    cmp: string[]; allSplit: boolean;
    /** Sentences and proposals the reader let go by («Passar»): they count for nobody. */
    pass: Record<string, boolean>;
    /** «Mais uma ronda?» is on screen (after Propõem; Votam is optional), and the reader said no: Votam is left out of the result. */
    ask: boolean; noVota: boolean;
  }
  const fresh = (tk = ''): St => ({ step: 'start', r: 0, tk, field: [], deal: { diz: [], prop: [], vota: [] }, plan: [], intro: false, open: [], ans: {}, bet: {}, cmp: [], allSplit: false, pass: {}, ask: false, noVota: false });
  const nSteps = (): number => M.plan.length;
  let M = fresh();

  /* ---------- Data ---------- */
  const programmeOf = (u: string): string | null => {
    const c = S.CANDS.find(x => x.code === u);
    const code = S.CANDS.length ? c?.programme ?? null : u;
    return code && def?.parties.some(p => p.code === code) ? code : null;
  };
  const partyOf = (u: string): DefParty | undefined => def?.parties.find(p => p.code === programmeOf(u));
  /** The candidacies that can play: a programme of 2025 (the JPP has no national one). */
  const eligible = (): string[] => S.UNITS.filter(u => programmeOf(u) !== null);
  const fieldOk = (): boolean => S.fieldReady(2) && eligible().length >= 2;
  const cache = new Map<string, { acts: cr.Act[]; quotes: Record<string, cr.Quote[]> }>();
  /**
   * The material of a tema key: every law and recomendação in its themes (a life card by its title rule, an area by its committee), and
   * each candidacy's sentences on its topics (a card's own topics; an area's O que defendem topics). Nothing from outside the themes.
   */
  function material(tk: string): { acts: cr.Act[]; quotes: Record<string, cr.Quote[]> } {
    const hit = cache.get(tk); if (hit) return hit;
    const t = S.temaOf(tk), cards = t.life.map(id => lifeCard(id)).filter(c => !!c), has = S.temaHas(tk), seen = new Set<string>(), acts: cr.Act[] = [];
    const areas = t.std.map(k => S.STD.find(s => s.key === k)?.def).filter((k): k is string => !!k);
    const topics = cards.length ? cards.flatMap(c => c.topics) : (def?.themes ?? []).filter(th => areas.includes(th.key)).flatMap(th => th.topics.map(x => x.id));
    const onRule = (q: string): boolean => cards.some(c => isAbout(c, q));
    for (const law of [...S.ALL, ...S.d.resolutions]) {
      if (seen.has(law.id) || !tk || !has(law)) continue;
      seen.add(law.id);
      acts.push({ law, kind: cr.kindOf(law), fate: cr.fateOf(law), by: S.authorOf(law), pos: Object.fromEntries(S.UNITS_ALL.map(u => [u, one(law.pos[u])])) });
    }
    // «O mais importante» first (owner 11-12-2026): the first theme's proposals lead, newest first inside each theme.
    const rank = S.temaRank(tk);
    acts.sort((a, b) => rank(a.law) - rank(b.law) || b.law.date.localeCompare(a.law.date) || b.law.id.localeCompare(a.law.id));
    const quotes: Record<string, cr.Quote[]> = {};
    for (const u of S.UNITS_ALL) {
      const code = programmeOf(u);
      quotes[u] = code && def ? cr.quotesOf(def.entries, code, topics, onRule, allNames()) : [];
    }
    const out = { acts, quotes };
    if (def) cache.set(tk, out); // before the programmes load there are no sentences yet: not kept
    return out;
  }
  /** Every party's names, for «a sentence dealt face-down names no party»: all from the data files (cr.partyNames), never typed here. */
  let NAMES: string[] | null = null;
  const allNames = (): string[] => NAMES ??= cr.partyNames([
    ...(def?.parties ?? []).flatMap(p => [p.name, p.short, p.code]),
    ...S.CANDS.flatMap(c => [c.code, c.ballotName, c.ballotCode, ...c.groups]),
    ...S.PARTIES, ...S.PARTIES.map(p => S.d.names[p])
  ]);
  /** A full name as the file has it, with the small words small («Bloco De Esquerda» → «Bloco de Esquerda»), as the Questionário prints it. */
  const fullName = (u: string): string => nameOf(u).replace(/ De /g, ' de ');
  /** The themes' names, plain (every use escapes it): «Casa e Saúde». */
  const label = (): string => { const t = S.temaOf(M.tk), n = t.life.length ? t.life.map(id => lifeCard(id)?.label ?? '') : t.std.map(k => S.STD.find(s => s.key === k)?.label ?? ''); return n.length > 1 ? n.slice(0, -1).join(', ') + ' e ' + n[n.length - 1] : n.join(''); };
  const mat = () => material(M.tk);
  const isRec = (a: cr.Act): boolean => a.kind === 'rec';

  /* ---------- Pieces ---------- */
  /** A party: a flat disc in its colour, its initials next to it in the markup (never a face, owner 10-12-2026). */
  const face = (u: string, size = 34): string =>
    `<svg class="ac-face" viewBox="0 0 64 62" width="${size}" height="${size}" aria-hidden="true">${pontos({ cx: 32, cy: 32, r: 22, fill: colorOf(u), icon: false })}</svg>`;
  const OUT: Record<cr.Fate, string> = { lei: 'Virou lei', aprovada: 'Aprovada', rejeitada: 'Rejeitada', curso: 'Em curso' };
  const stamp = (f: cr.Fate, land = false): string => `<span class="ac-stamp ${f} ${land ? 'land' : ''}">${OUT[f]}</span>`;
  const kindTag = (a: cr.Act): string => `<span class="ac-kind ${a.kind}">${isRec(a) ? 'Recomendação ao Governo · não é lei' : 'Lei'}</span>`;
  const pg = (u: string, g: number): string => { const p = partyOf(u); return p?.url?.startsWith('https://') ? `<a class="ac-pg" href="${esc(p.url)}#page=${g}" target="_blank" rel="noopener">pág. ${g}</a>` : `<span class="ac-pg">pág. ${g}</span>`; };
  /** «de PS», «de PS, BE», «do Governo». */
  const de = (a: cr.Act): string => (a.law.auth === 'Governo' ? 'do Governo' : `de ${a.law.auth}`);
  const POS: Record<cr.Pos, string> = { F: 'A favor', A: 'Abstenção', C: 'Contra' };
  /**
   * A proposal's short name in the result's lists (answer cards, Frente a frente): its plain title (resumos.json `plainTitle`, 4 to 12 words),
   * else the official title. Each one links to its vote page. The cards in play use the standard law card instead (lawCard).
   */
  const TITLES = new Map<string, string | null>();
  let titlesPending = 0;
  function loadTitles(laws: readonly Law[]): void {
    for (const l of laws) {
      if (TITLES.has(l.iniId)) continue;
      TITLES.set(l.iniId, null); titlesPending++;
      S.d.resumo(l.iniId).then(r => { const t = r?.plainTitle?.trim(); if (t) TITLES.set(l.iniId, t); }, () => undefined)
        .then(() => { if (--titlesPending === 0) render(false); });
    }
  }
  const titleOf = (a: cr.Act): string => TITLES.get(a.law.iniId) ?? a.law.title;
  /**
   * A proposal on a card in play (2026-12-03, the owner: «the simple title, but also the option to see the explanation and the link»): the
   * simple title big (never the long card text, which made every card a paragraph), then the shared folds of every game (S.cardFolds:
   * «Ler mais», «Ver título original e texto»). The folds need the law's text, loaded once (S.loadPlain); the screen redraws when it arrives.
   */
  let redraw = 0;
  const refresh = (): void => { if (!redraw) redraw = window.setTimeout(() => { redraw = 0; render(false); }, 60); };
  const lawCard = (a: cr.Act): string => { S.loadPlain([a.law], refresh); return `<p class="ac-t">${esc(titleOf(a))}</p>${S.cardFolds(a.law, 'claras')}`; };
  /** The cards turn once: right after «Virar as cartas», not on every redraw after it. */
  let turning = false;
  const openCls = (open: boolean): string => (open ? (turning ? 'open turn' : 'open') : '');
  /** Frente a frente lists this many proposals where the two split, then «Ver todas». */
  const SPLIT_SHOWN = 6;

  /**
   * The deal of a game: per step, a sentence and a proposal of each party (none twice, a joint bill to one party only) in a fresh random order
   * (a position never gives a party away), and a few proposals to vote on. How many steps each round gets comes from the material
   * (cr.stepsFor, cr.voteSteps): a theme the parties write a lot about plays Dizem three times, one with few laws plays Propõem less. A party
   * with nothing in the first step gets the anonymous «não fala» / «nenhuma» card (that is the finding); with nothing left later it sits out.
   */
  function deal(): void {
    const field = M.field, m = mat(), used = new Set<string>(), order = S.shuffled(field);
    const quotes = Object.fromEntries(field.map(u => [u, cr.dealtQuotes(m.quotes[u])]));
    const acts: Record<string, cr.Act[]> = Object.fromEntries(field.map(u => [u, [] as cr.Act[]])), dealt: Law[] = [];
    for (let s = 0; s < cr.MAX_STEPS; s++) for (const u of field) {
      // Never two proposals on the same subject in one game (playtest 14-12-2026: two dentist careers, two IRS-for-abuse bills, «reforma aos 65» twice).
      const a = cr.dealtActs(m.acts.filter(x => x.by.includes(u) && !dealt.some(l => S.sameSubject(x.law, l))), 1, used)[0];
      if (a) { acts[u].push(a); used.add(a.law.id); dealt.push(a.law); }
    }
    // At most 4 cards a step (cr.ITEMS_PER_STEP): each step takes the parties dealt fewest times so far, in a random order; a party with no sentence (or no
    // proposal) at all gets the anonymous «não fala» / «nenhuma» card, which is the finding. A proposal not dealt stays free for Votam.
    const take = (cards: (u: string) => number, none: (u: string) => boolean, make: (u: string, k: number) => Item | null): Item[][] => {
      const seen: Record<string, number> = {};
      return cr.spreadSteps(order.map(u => Math.max(cards(u), none(u) ? 1 : 0))).map(ix => S.shuffled(ix.flatMap(i => { const u = order[i], k = seen[u] ?? 0; seen[u] = k + 1; const it = make(u, k); return it ? [it] : []; })));
    };
    M.deal.diz = take(u => quotes[u].length, u => !m.quotes[u].length, (u, k) => quotes[u][k] ? { u, id: `d:${quotes[u][k].id}`, q: quotes[u][k] } : !m.quotes[u].length ? { u, id: `d0:${u}` } : null);
    M.deal.prop = take(u => acts[u].length, u => !acts[u].length, (u, k) => acts[u][k] ? { u, id: `p:${acts[u][k].law.id}`, a: acts[u][k] } : !acts[u].length ? { u, id: `p0:${u}` } : null);
    used.clear();
    for (const it of M.deal.prop.flat()) if (it.a) used.add(it.a.law.id);
    // Two bills on the same subject («Mudar a Lei da Nacionalidade» twice) teach nothing new: one of them (the shared same-subject rule, which knows laws only).
    const max = cr.VOTES_PER_STEP * cr.MAX_STEPS;
    const votes = cr.splitActs(m.acts, field, used, max * 3).filter((a, i, xs) => !xs.slice(0, i).some(b => a.kind === 'lei' && b.kind === 'lei' && S.sameSubject(a.law, b.law)))
      .filter(a => !M.deal.prop.flat().some(it => it.a && S.sameSubject(a.law, it.a.law))).slice(0, max);
    M.deal.vota = votes.length ? cr.voteSteps(votes) : [];
    const turns = (k: Kind, n: number): Turn[] => Array.from({ length: n }, (_, i) => ({ k, i, n }));
    M.plan = [...turns('diz', M.deal.diz.length), ...turns('prop', M.deal.prop.length), ...turns('vota', M.deal.vota.length)];
    M.open = M.plan.map(() => false);
    loadTitles(m.acts.map(a => a.law));
  }

  /* ---------- Start ---------- */
  const startView = (): string => {
    return entry(S, { game: 'claras', lead: '<b>Dizem</b> · <b>propõem</b> · <b>votam</b>',
      field: { min: 2, locked: def ? S.UNITS_ALL.filter(u => programmeOf(u) === null) : [] }, topics: { count: k => material(k).acts.length, unit: ['proposta', 'propostas'] }, start: () => api.act('go', undefined),
      status: () => { const k = S.temaKey(); return { loading: def === undefined, missing: def === null, needTopic: !k, fieldShort: fieldOk() ? 0 : Math.max(1, fieldShort(S, 2)), n: k ? material(k).acts.length : 0, need: 1, names: S.temaNames(k), noun: ['proposta', 'propostas'] }; } });
  };

  /* ---------- The rounds ---------- */
  const yn = (id: string, yes: string, no: string, cur: boolean | undefined): string =>
    `<div class="ac-yn"><button type="button" class="btn ${cur === true ? 'pick y' : ''}" data-act="ans" data-arg="${esc(id)}~1" aria-pressed="${cur === true}">${yes}</button><button type="button" class="btn ${cur === false ? 'pick' : ''}" data-act="ans" data-arg="${esc(id)}~0" aria-pressed="${cur === false}">${no}</button></div>`;
  const mine = (cur: boolean | undefined, yes: string, no: string): string => cur === undefined ? '' : `<p class="ac-mine ${cur ? 'y' : 'n'}">${cur ? '✓ ' + yes : '— ' + no}</p>`;
  /**
   * «Palavra dada» on a Dizem card, optional: one short question once the card is answered, then, when the cards turn, what really happened and
   * whether the reader got it (nothing when they did not bet).
   */
  /** The bet lines already drawn once (by card id): only a new one animates. */
  const BET_SHOWN = new Set<string>();
  function betRow(k: 'diz' | 'prop', it: Item, open: boolean): string {
    // Drawn from the start, its buttons off until the card is answered, so nothing jumps under a tired thumb (playtest 14-12-2026).
    if (k !== 'diz' || !it.q) return '';
    const off = M.ans[it.id] === undefined ? 'disabled' : '';
    const b: cr.Bet = 'aprovou', mine = M.bet[it.id];
    // Every tap redraws the round: the line rises in only the first time it is drawn, or every bet line on screen would flicker.
    const rise = !BET_SHOWN.has(it.id);
    if (!open) BET_SHOWN.add(it.id);
    if (!open) return `<div class="ac-bet ${rise ? 'rise' : ''}"><p class="ac-bk">${it.id === M.deal.diz.flat().find(x => x.q)?.id ? `<b>Aposta, se quiseres:</b> quem disse isto teve leis aprovadas sobre ${esc(label())}? Vês quando a ronda virar.` : '<b>Aposta</b> Teve leis aprovadas?'}</p><div class="ac-yn sm"><button type="button" ${off} class="btn ${mine === true ? 'pick y' : ''}" data-act="bet" data-arg="${esc(it.id)}~1" aria-pressed="${mine === true}">Sim</button><button type="button" ${off} class="btn ${mine === false ? 'pick' : ''}" data-act="bet" data-arg="${esc(it.id)}~0" aria-pressed="${mine === false}">Não</button></div></div>`;
    if (mine === undefined) return '';
    const m = mat(), f = cr.factsOf(it.u, m.quotes[it.u].length, m.acts), t = cr.betTruth(b, f, it.a);
    return `<p class="ac-bet done ${mine === t ? 'ok' : 'ko'} ${turning ? 'land' : ''}"><b>${mine === t ? '✓ Acertaste.' : '✕ Não acertaste.'}</b> ${esc(it.u)}: ${esc(((x: string) => x.charAt(0).toLowerCase() + x.slice(1))(cr.betFact(b, f, label(), it.a)))}</p>`;
  }
  /** A turned card's head: the party's face, its short and full name. Face down a card has no head at all: the text is the card. */
  const partyHead = (u: string): string => `<div class="ac-h">${face(u)}<span class="ac-nm">${esc(u)}</span><span class="ac-full">${esc(fullName(u))}</span></div>`;
  function itemCard(k: 'diz' | 'prop', it: Item, open: boolean): string {
    const u = it.u, cur = M.ans[it.id], m = mat();
    let body = '', top = '';
    if (k === 'diz') {
      body = it.q ? `<p class="ac-q">«${esc(showQuote(it.q.q))}»</p>${open ? `<p class="small muted">${pg(u, it.q.g)} · ${m.quotes[u].length} ${m.quotes[u].length === 1 ? 'frase' : 'frases'}</p>` : ''}`
        : `<p class="ac-void"><b>Não fala</b> de ${esc(label())}.</p>`;
    } else if (it.a) {
      // The law card: its simple title, then «Ler mais» and the official title and link one tap away (lawCard).
      // «+42 propostas» said nothing (playtest 14-12-2026 r3): whose, and on what.
      const f = cr.factsOf(u, m.quotes[u].length, m.acts), more = f.leis.length + f.recs.length - 1;
      body = `${kindTag(it.a)}${lawCard(it.a)}${open && more > 0 ? `<p class="small muted">${esc(u)} tem mais ${more} ${more === 1 ? 'proposta' : 'propostas'} sobre ${esc(label())}</p>` : ''}`;
      if (open) top = stamp(it.a.fate, turning);
    } else {
      const n = m.quotes[u].length;
      body = `<p class="ac-void"><b>Nenhuma proposta</b> sobre ${esc(label())}.</p>${open && n ? `<p class="small muted">${n} ${n === 1 ? 'frase' : 'frases'} no programa</p>` : ''}`;
    }
    const can = !!(it.q || it.a);
    // One result line per card (testers 10-12-2026): the bet's line when a bet was placed, else the answer's.
    const passed = !!M.pass[it.id], hasBet = k === 'diz' && M.bet[it.id] !== undefined;
    const answer = !can ? '' : open ? (passed ? '<p class="ac-mine n">Passaste</p>' : hasBet ? '' : mine(cur, k === 'diz' ? 'Concordaste' : 'Votavas a favor', k === 'diz' ? 'Não concordaste' : 'Votavas contra'))
      : yn(it.id, k === 'diz' ? 'Concordo' : 'A favor', k === 'diz' ? 'Não concordo' : 'Contra', cur) + `<p class="ac-pass-r"><button type="button" class="link ac-pass" data-act="pass" data-arg="${esc(it.id)}" aria-pressed="${passed}">${passed ? 'Passada: toca para responder' : 'Passar'}</button></p>`;
    return `<article class="ac-cd ${openCls(open)} ${open ? '' : 'down'}">${top}${open ? partyHead(u) : ''}${body}${answer}${betRow(k, it, open)}</article>`;
  }
  /** A Votam card: the proposal on the standard law card; turned, who proposed it and how each party in play voted. */
  function voteCard(a: cr.Act, open: boolean): string {
    const id = `v:${a.law.id}`, cur = M.ans[id];
    // After the answer: «Duas filas» like every game (S.sides, owner pick 11-12-2026).
    return `<article class="ac-cd ${openCls(open)} ${open ? '' : 'down'}">${open ? `${stamp(a.fate, turning)}<p class="ac-by">Proposta ${esc(de(a))} · ${esc(dateNum(a.law.date))}</p>` : ''}
      ${kindTag(a)}${lawCard(a)}
      ${open ? `${cur === undefined ? '' : `<p class="ac-mine ${cur ? 'y' : 'n'}">Tu: ${cur ? 'a favor' : 'contra'}</p>`}${S.sides(S.sidesOf(a.law, cur === undefined ? 'skip' : cur ? 'F' : 'C', M.field), cur === undefined)}` : yn(id, 'A favor', 'Contra', cur)}</article>`;
  }
  /** The ids the reader must answer in a round (an anonymous «não fala» card needs no answer). */
  const needOf = (r: number): string[] => {
    const R = roundOf(r);
    if (R.k === 'vota') return M.deal.vota[R.i].map(a => `v:${a.law.id}`);
    return (R.k === 'diz' ? M.deal.diz : M.deal.prop)[R.i].filter(it => it.q || it.a).map(it => it.id);
  };
  /**
   * The three rounds as three labelled stretches of dots (2026-12-03, the owner: «the separation between the rounds has to be more clear»):
   * the round being played in green, the ones done ticked, the next ones grey; one dot per step.
   */
  const ROUNDS: Kind[] = ['diz', 'prop', 'vota'];
  function roundBar(open: boolean): string {
    const cur = M.plan[M.r];
    return `<div class="ac-path" aria-label="Ronda ${ROUNDS.indexOf(cur.k) + 1} de 3, passo ${cur.i + 1} de ${cur.n}">${ROUNDS.map((k, ri) => {
      const steps = M.plan.filter(t => t.k === k), ci = ROUNDS.indexOf(cur.k), st = ri < ci ? 'done' : ri === ci ? 'now' : '';
      const dots = steps.map(t => { const r = M.plan.indexOf(t); return `<i class="${r < M.r || (r === M.r && open) ? 'done' : r === M.r ? 'now' : ''}"></i>`; }).join('');
      return `<span class="ac-seg ${st}"><b>${st === 'done' ? '✓ ' : ''}${KINDS[k].kick}${k === 'vota' ? ' · opcional' : ''}</b><span class="dots">${dots}</span></span>`;
    }).join('')}</div>`;
  }
  /** What each round asks, on its own screen before its first step. */
  const ROUND_WHAT: Record<Kind, string> = {
    diz: 'Frases dos programas de 2025, sem nomes.',
    prop: 'Propostas levadas ao Parlamento, sem nomes.',
    vota: 'Votas tu primeiro. Depois vês os votos.'
  };
  function roundView(): string {
    const R = roundOf(M.r), ri = ROUNDS.indexOf(R.k), xs = betsDone(), t = cr.betTally(xs);
    return `<div class="scr ac">${bar('Dizem e fazem?', `${label()} · ronda ${ri + 1} de 3`)}
      <div class="ac-rh">${roundBar(false)}</div>
      <div class="ac-round"><h2>${R.kick}</h2><p>${ROUND_WHAT[R.k]}</p>
        <p class="small muted">${R.n} ${R.n === 1 ? 'passo' : 'passos'}${ri > 0 && t.of ? ` · apostas ${t.right} de ${t.of}` : ''}</p>
        <button class="btn primary wide" data-act="round-go">Começar</button></div></div>${toast()}`;
  }
  /** «Mais uma ronda?»: Diz and Propõe are played; Votam is the optional third (owner 10-12-2026, Q7). */
  function moreView(): string {
    const n = M.deal.vota.length, k = M.deal.vota.flat().length;
    return `<div class="scr ac">${bar('Dizem e fazem?', `${label()} · mais uma ronda?`)}
      <div class="ac-rh">${roundBar(true)}${runLine()}</div>
      <div class="ac-round"><h2>Mais uma ronda?</h2><p>${ROUND_WHAT.vota}</p>
        <p class="small muted">Opcional · ${k} ${k === 1 ? 'proposta' : 'propostas'}${n > 1 ? ` · ${n} passos` : ''}</p>
        <button class="btn primary wide" data-act="more-yes">Jogar a ronda Votam</button><button class="btn wide" data-act="more-no">Ver o resultado</button></div></div>${toast()}`;
  }
  /**
   * «Mais perto» (S.strip): the end screen's points (ledger, pp.keyOf). The cards of the round in play count only once they are turned (a face-down
   * card has no author, so the order must not give it away). A party with 0 points or fewer takes no place and stays a dot (testers
   * 11-12-2026: «2 AD CH IL» after disagreeing with all three read as "close to you").
   */
  function live(open: boolean): string {
    const skip = new Set(open ? [] : needOf(M.r)), sc = ledger(skip), n = Object.keys(M.ans).filter(id => !skip.has(id)).length;
    return S.strip(M.field.map(u => ({ u, v: sc[u].pts === null || sc[u].pts <= 0 ? null : pp.keyOf(sc[u]) })), { on: n >= 3, wait: 'Nomes quando a ronda é virada' });
  }
  function playView(): string {
    if (M.ask) return moreView();
    if (M.intro) return roundView();
    const R = roundOf(M.r), open = M.open[M.r], N = nSteps();
    const cards = R.k === 'vota' ? M.deal.vota[R.i].map(a => voteCard(a, open)) : (R.k === 'diz' ? M.deal.diz : M.deal.prop)[R.i].map(it => itemCard(R.k as 'diz' | 'prop', it, open));
    const need = needOf(M.r), done = need.filter(isDone).length;
    if (M.ask) return moreView();
    const empty = !cards.length ? `<p class="ac-void">${R.k === 'vota' ? `Não há propostas de ${esc(label())} em que estes partidos se tenham dividido.` : `Nenhum destes partidos tem mais nada sobre ${esc(label())} para esta ronda.`}</p>` : '';
    const nx = M.plan[M.r + 1];
    // Votam is optional: after Propõem the game asks (moreView), so this button never says «Seguinte: Votam».
    const nextLabel = !nx ? 'Ver o resultado' : nx.k === 'vota' && R.k !== 'vota' ? 'Continuar' : nx.k !== R.k ? `Seguinte: ${KINDS[nx.k].kick}` : 'Continuar';
    const btn = open || !need.length ? `<button class="btn primary wide" data-act="next">${nextLabel}</button>`
      : `<button class="btn primary wide" data-act="flip" ${done >= need.length ? '' : 'disabled'}>${done >= need.length ? 'Virar as cartas' : `Responde a todas · ${done} de ${need.length}`}</button>`;
    return `<div class="scr ac">${bar('Dizem e fazem?', `${label()} · ${R.kick}`)}
      ${S.OLD_BOARDS ? '' : live(open)}<div class="ac-rh">${roundBar(open)}${S.OLD_BOARDS ? runLine() : ''}<h2>${R.ask}</h2>${open || !cards.length || !R.sub ? '' : `<p class="muted">${R.sub}</p>`}</div>
      ${empty}<div class="ac-deck">${cards.join('')}</div>${open ? (S.OLD_BOARDS ? moveStrip(M.r) : '') + betRound(M.r) : ''}
      <div class="ac-foot">${btn}</div></div>${toast()}`;
  }

  /* ---------- Palavra dada: the bets, counted ---------- */
  interface Placed { u: string; b: cr.Bet; bet: boolean; truth: boolean; r: number }
  /** Every bet settled so far: a bet counts once its card has turned. */
  function betsDone(): Placed[] {
    const m = mat(), out: Placed[] = [];
    for (let r = 0; r < nSteps(); r++) {
      const R = roundOf(r);
      if (R.k !== 'diz' || !M.open[r]) continue;
      for (const it of M.deal.diz[R.i] ?? []) {
        const v = M.bet[it.id]; if (v === undefined) continue;
        const b: cr.Bet = 'aprovou';
        out.push({ u: it.u, b, bet: v, truth: cr.betTruth(b, cr.factsOf(it.u, m.quotes[it.u].length, m.acts), it.a), r });
      }
    }
    return out;
  }
  /** Who this step moved closer or away: the change in each party's points caused by this step's answers (the same points as the end). */
  function moveStrip(r: number): string {
    const now = ledger(), before = ledger(new Set(needOf(r)));
    const ds = M.field.map(u => ({ u, d: (now[u].pts ?? 0) - (before[u].pts ?? 0) })).filter(x => x.d !== 0 && now[x.u].pts !== null).sort((a, b) => Math.abs(b.d) - Math.abs(a.d) || M.field.indexOf(a.u) - M.field.indexOf(b.u)).slice(0, 5);
    if (!ds.length || r < 1) return '';
    const topOf = (s: Record<string, pp.Pts>): string | undefined => M.field.filter(u => s[u].pts !== null).sort((x, y) => pp.keyOf(s[y]) - pp.keyOf(s[x]) || M.field.indexOf(x) - M.field.indexOf(y))[0];
    const lead = topOf(now) !== topOf(before) ? topOf(now) : undefined;
    return `<p class="ac-move" role="status">${ds.map(x => `<span class="mv ${x.d > 0 ? 'up' : 'dn'}">${chip(x.u)}<b>${x.d > 0 ? '▲' : '▼'} ${esc(pp.signed(x.d))}</b></span>`).join('')}${lead ? `<span class="muted"> · 1.º agora: <b>${esc(lead)}</b></span>` : ''}</p>`;
  }
  /** The step's own line once it turns: «Apostas · 3 de 4 certas · 7 de 10 no jogo». */
  function betRound(r: number): string {
    const xs = betsDone(), all = cr.betTally(xs), here = cr.betTally(xs.filter(x => x.r === r));
    return here.of ? `<p class="ac-tally"><b>Apostas</b> ${here.right} de ${here.of} certas${all.of > here.of ? ` · ${all.right} de ${all.of} no jogo` : ''}</p>` : '';
  }
  /** At the end: the count, then the parties the reader bet would act and stayed with words (and the other way round). */
  function betEnd(): string {
    const xs = betsDone(), t = cr.betTally(xs);
    if (!t.of) return '';
    const words = [...new Set(xs.filter(x => x.b === 'aprovou' && x.bet && !x.truth).map(x => x.u))];
    const did = [...new Set(xs.filter(x => x.b === 'aprovou' && !x.bet && x.truth).map(x => x.u))];
    return `<div class="ac-betend"><p><b class="ac-bl">Apostas</b> <b>${t.right} de ${t.of}</b> certas</p>${words.length ? `<p>«Sim», mas sem leis aprovadas: <b>${list(words)}</b></p>` : ''}${did.length ? `<p>«Não», mas com leis aprovadas: <b>${list(did)}</b></p>` : ''}</div>`;
  }

  /* ---------- Points ---------- */
  const allItems = (k: 'diz' | 'prop'): Item[] => (k === 'diz' ? M.deal.diz : M.deal.prop).flat();
  const allVotes = (): cr.Act[] => (M.noVota ? [] : M.deal.vota.flat());
  /** A card is done when it has an answer or was let go by («Passar»). */
  const isDone = (id: string): boolean => M.ans[id] !== undefined || !!M.pass[id];
  /** Every answer given so far, and the bets that are right of the bets placed (after their card turned). */
  const runLine = (): string => { const n = Object.keys(M.ans).length, t = cr.betTally(betsDone()); return n ? `<p class="ac-run" role="status"><b>${n}</b> ${n === 1 ? 'resposta' : 'respostas'}${t.of ? ` · apostas certas <b>${t.right} de ${t.of}</b>` : ''}</p>` : ''; };
  function ledger(skip: ReadonlySet<string> = new Set()): Record<string, pp.Pts> {
    const f = M.field, e: { proof: pp.Proof; moves: pp.Moves }[] = [];
    for (const it of allItems('diz')) { const v = skip.has(it.id) ? undefined : M.ans[it.id]; if (v !== undefined) e.push({ proof: 'diz', moves: cr.dizMoves(it.u, v, f) }); }
    for (const it of allItems('prop')) { const v = skip.has(it.id) ? undefined : M.ans[it.id]; if (v !== undefined) e.push({ proof: 'faz', moves: cr.propMoves(it.u, v, f) }); }
    for (const a of allVotes()) { const v = skip.has(`v:${a.law.id}`) ? undefined : M.ans[`v:${a.law.id}`]; if (v !== undefined) e.push({ proof: 'vota', moves: cr.voteMoves(a, v, f) }); }
    return pp.ledger(e, f);
  }
  const answered = (k: 'diz' | 'prop', u: string): boolean => allItems(k).some(it => it.u === u && M.ans[it.id] !== undefined);
  /** How many of the reader's Votam answers a party voted the same way / the other way (abstentions and the proposer left out). */
  function sameApart(u: string): { same: number; apart: number } {
    let same = 0, apart = 0;
    for (const a of allVotes()) { const v = M.ans[`v:${a.law.id}`], p = a.pos[u]; if (v === undefined || a.by.includes(u) || !p || p === 'A') continue; if ((p === 'F') === v) same++; else apart++; }
    return { same, apart };
  }
  const sg = (v: number | null) => { if (v === null) return '—'; const r = Math.round(v * 10) / 10; return pp.signed(r, Number.isInteger(r) ? 0 : 1); };
  function rankRows(sc: Record<string, pp.Pts>): { order: string[]; top: string[]; rows: string } {
    const f = M.field, order = [...f].sort((x, y) => pp.keyOf(sc[y]) - pp.keyOf(sc[x]) || f.indexOf(x) - f.indexOf(y));
    const measured = order.filter(u => sc[u].pts !== null);
    const best = measured.length ? sc[measured[0]].pts : null, top = measured.filter(u => (best as number) - (sc[u].pts as number) < scoring.TIE_FIT); // ties never split (owner rule); a gap under TIE_FIT is a tie
    const max = Math.max(1, ...measured.map(u => Math.abs(sc[u].pts as number)));
    const rows = order.map(u => { const p = sc[u].pts; return `<li class="${top.includes(u) ? '' : 'out'}">${chip(u)}<span class="tr"><span style="width:${p === null ? 0 : Math.max(0, Math.round(100 * p / max))}%"></span></span><span class="v">${sg(p)}</span></li>`; }).join('');
    return { order, top, rows };
  }

  /* ---------- The portrait of one party: the answer to «what is this party about, here?» ---------- */
  /**
   * Built first from what the reader saw and answered (its sentences, its proposals and their stamps, how it voted on the proposals the
   * reader voted, «como tu» / «ao contrário»), then its totals on every proposal of the card, then the one counted gap line. Everything
   * else one tap away («Ver tudo»). Facts and counts only: no verdict.
   */
  function ficha(u: string, pts: number | null = null): string {
    const m = mat(), f = cr.factsOf(u, m.quotes[u].length, m.acts), gap = cr.gapLine(f, label());
    const pl = (n: number, a: string, b: string) => `${n} ${n === 1 ? a : b}`;
    const T = f.others.length || 1, w = (n: number) => `${(100 * n / T).toFixed(1)}%`;
    const you = (v: boolean | undefined, yes: string, no: string) => v === undefined ? '' : `<em class="ac-you ${v ? 'y' : 'n'}">${v ? yes : no}</em>`;
    // Diz: the sentences dealt to the reader, with their answer; none dealt: the first one of the programme, or «não fala».
    const seenQ = allItems('diz').filter(it => it.u === u && it.q);
    const qs = seenQ.length ? seenQ.map(it => `<li>«${esc(showQuote(it.q!.q))}» ${pg(u, it.q!.g)} ${you(M.ans[it.id], 'concordaste', 'não concordaste')}</li>`).join('')
      : m.quotes[u][0] ? `<li>«${esc(showQuote(m.quotes[u][0].q))}» ${pg(u, m.quotes[u][0].g)}</li>` : '';
    // Visible: the counts and the bar only; what the reader saw in the game waits under «Ver tudo» (owner 10-12-2026: too much to read).
    const diz = qs ? `<span class="ac-sub">${pl(f.n, 'frase', 'frases')} no programa</span>` : '<span class="ac-none">Não fala disto.</span>';
    // Propôs: the proposals dealt, with the stamp and the reader's answer; then how many more.
    const seenA = allItems('prop').filter(it => it.u === u && it.a);
    const counts = [f.leis.length ? pl(f.leis.length, 'lei', 'leis') : '', f.recs.length ? pl(f.recs.length, 'recomendação', 'recomendações') : ''].filter(Boolean).join(' e ');
    const seenProps = counts ? `<ul class="ac-rl">${(seenA.length ? seenA.map(it => it.a!) : cr.dealtActs(f.leis.concat(f.recs), 1)).map(a => `<li><a href="/votacao/${esc(a.law.id)}">${esc(titleOf(a))}</a> ${stamp(a.fate)} ${you(M.ans[`p:${a.law.id}`], 'votavas sim', 'votavas não')}</li>`).join('')}</ul>` : '';
    const prop = !counts ? '<span class="ac-none">Nenhuma proposta.</span>'
      : `<span class="ac-sub">${counts}${f.lei ? ` · <b>${f.lei}</b> ${f.lei === 1 ? 'virou' : 'viraram'} lei` : ''}${f.aprov ? ` · ${f.aprov} ${f.aprov === 1 ? 'recomendação aprovada' : 'recomendações aprovadas'}` : ''}</span>`;
    // Votou: on the proposals the reader voted (not its own), for and against, «como tu» / «ao contrário»; then its totals on the card.
    const voted = allVotes().filter(a => !a.by.includes(u) && (a.pos[u] === 'F' || a.pos[u] === 'C'));
    const side = (k: 'F' | 'C') => voted.filter(a => a.pos[u] === k).map(a => { const v = M.ans[`v:${a.law.id}`]; return `<li><a href="/votacao/${esc(a.law.id)}">${esc(titleOf(a))}</a> ${v === undefined ? '' : (a.pos[u] === 'F') === v ? '<em class="ac-you y">como tu</em>' : '<em class="ac-you n">ao contrário de ti</em>'}</li>`; }).join('');
    const vF = side('F'), vC = side('C');
    const seenVotes = `${vF ? `<p class="ac-vk F">A favor de</p><ul class="ac-rl">${vF}</ul>` : ''}${vC ? `<p class="ac-vk C">Contra</p><ul class="ac-rl">${vC}</ul>` : ''}`;
    const vota = `${f.others.length ? `<span class="ac-sub">${f.others.length} propostas dos outros</span><span class="ac-vbar" role="img" aria-label="A favor ${f.F.length}, abstenção ${f.A.length}, contra ${f.C.length}"><i class="F" style="width:${w(f.F.length)}"></i><i class="A" style="width:${w(f.A.length)}"></i><i class="C" style="width:${w(f.C.length)}"></i></span><span class="ac-vleg"><span class="F">A favor <b>${f.F.length}</b></span><span>Abstenção <b>${f.A.length}</b></span><span class="C">Contra <b>${f.C.length}</b></span></span>` : '<span class="ac-none">Sem votos registados.</span>'}`;
    const li = (a: cr.Act, right = '') => `<li><a href="/votacao/${esc(a.law.id)}">${esc(titleOf(a))}</a><small>${isRec(a) ? 'Recomendação' : 'Lei'} · ${esc(a.law.num)} · ${esc(de(a))}</small>${right}</li>`;
    const lst = (xs: cr.Act[], st = false) => xs.length ? `<ul class="ac-bl">${xs.map(a => li(a, st ? stamp(a.fate) : '')).join('')}</ul>` : '<p class="small muted">Nenhuma.</p>';
    return `<article class="ac-fi ac-ret">
      <div class="ac-fh">${face(u, 30)}<b>${esc(u)}</b><small>${esc(fullName(u))}</small>${pts === null || !S.SHOW_POINTS ? '' : `<span class="ac-pts">${esc(sg(pts))}</span>`}</div>
      <div class="ac-fr"><span class="ac-k">Diz</span><span class="ac-v">${diz}</span></div>
      <div class="ac-fr"><span class="ac-k">Propôs</span><span class="ac-v">${prop}</span></div>
      <div class="ac-fr"><span class="ac-k">Votou</span><span class="ac-v">${vota}</span></div>
      ${gap ? `<p class="ac-gap">${esc(gap)}</p>` : ''}
      <details class="ac-more" data-keep="fi-${esc(u)}"><summary>Ver tudo</summary><div class="ac-in">
        ${qs || seenProps || seenVotes ? `<div><h4>No jogo</h4>${qs ? `<ul class="ac-rl">${qs}</ul>` : ''}${seenProps}${seenVotes}</div>` : ''}
        <div><h4>Escreveu</h4><ul class="ac-ql">${m.quotes[u].slice(0, 8).map(x => `<li>«${esc(showQuote(x.q))}» ${pg(u, x.g)}</li>`).join('') || '<li class="muted">Nada.</li>'}${m.quotes[u].length > 8 ? `<li class="small muted">e mais ${m.quotes[u].length - 8} no programa</li>` : ''}</ul></div>
        <div><h4>Propôs</h4>${lst([...f.leis, ...f.recs], true)}</div>
        <div><h4 class="F">Votou a favor</h4>${lst(f.F)}</div>
        <div><h4 class="C">Votou contra</h4>${lst(f.C)}</div>
      </div></details></article>`;
  }

  /* ---------- The end ---------- */
  /** The report's lines: what they said (the quote), what they proposed, how they voted; each with the moves that answer made. */
  function reportRows(): RepRow[] {
    const f = M.field, lead = (l: Law) => S.cardLead(l) ?? l.title.trim(), yn = (v: boolean, y: string, n: string): [string, RepRow['tone']] => v ? [y, 'S'] : [n, 'N'];
    return [
      ...allItems('diz').filter(it => it.q && M.ans[it.id] !== undefined).map(it => S.repMoves(`«${showQuote(it.q!.q)}»`, yn(M.ans[it.id], 'Concordo', 'Não concordo'), cr.dizMoves(it.u, M.ans[it.id], f))),
      ...allItems('prop').filter(it => it.a && M.ans[it.id] !== undefined).map(it => S.repMoves(lead(it.a!.law), yn(M.ans[it.id], 'A favor', 'Contra'), cr.propMoves(it.u, M.ans[it.id], f))),
      ...allVotes().filter(a => M.ans[`v:${a.law.id}`] !== undefined).map(a => S.repMoves(lead(a.law), yn(M.ans[`v:${a.law.id}`], 'A favor', 'Contra'), cr.voteMoves(a, M.ans[`v:${a.law.id}`], f)))
    ];
  }
  function endView(): string {
    const sc = ledger(), f = M.field, m = mat(), { order, top, rows } = rankRows(sc);
    if (!top.length) return `<div class="scr ac">${bar('Dizem e fazem?', 'resultado')}${endScreen({ sentence: '<p class="dec-k">Sem resultado</p><h2>Não há nada para contar</h2>', buttons: endButtons(null, 'restart') })}</div>`;
    const cmp = M.cmp.length === 2 ? compare(M.cmp[0], M.cmp[1]) : '';
    // The share line: only the count of bets that were right (the scoring was checked: «Propõe» gives every party the same +6 only when the reader says «sim» to every proposal, which is the rule working, not a bug).
    const bt = cr.betTally(betsDone());
    S.ui.shareText = bt.of ? `Acertei ${bt.right} de ${bt.of} apostas em «Dizem e fazem?» (${label()}). E tu?` : '';
    // The answer to the game's question: how far each party got on this card, wrote → proposed → became law (claras-rules.ts stepsOf).
    const steps = cr.orderBySteps(f.map(u => cr.stepsOf(u, cr.factsOf(u, m.quotes[u].length, m.acts))));
    // A small table, not a line of text per party (2026-12-03, the owner): one row per party, three counts in columns; a 0 is grey, a law
    // that became law green. Each row also reads as one sentence to a screen reader (stepsLine).
    const cell = (v: number, win = false) => `<span role="cell" class="${v === 0 ? 'z' : win ? 'win' : ''}">${v}</span>`;
    const stepRows = steps.map(s => `<div role="row" aria-label="${esc(s.unit)}: ${esc(cr.stepsLine(s))}"><span role="cell">${chip(s.unit)}</span>${cell(s.n)}${cell(s.leis)}${cell(s.lei, true)}</div>`).join('');
    const stepTable = `<div class="ac-steps" role="table" aria-label="Das palavras à lei, por partido"><div role="row" class="hd"><span role="columnheader"></span><span role="columnheader">Frases</span><span role="columnheader">Leis propostas</span><span role="columnheader">Viraram lei</span></div>${stepRows}</div>`;
    const winner = top.length === 1 ? esc(fullName(top[0])) : list(top);
    // The end moment (F9): the three rounds fill to the top candidacy's share of each lane, shrink back, and the top candidacy (a tie: all) lands. Same values as the table below; nothing new is scored.
    const lane = (k: 'diz' | 'faz' | 'vota'): number => { const best = Math.max(1, ...order.map(u => Math.max(0, sc[u][k] ?? 0))); return Math.max(0, sc[top[0]][k] ?? 0) / best; };
    const bars = ([['Diz', 'diz'], ['Propõe', 'faz'], ['Vota', 'vota']] as const).map(([w, k], i) => `<span class="sig-ac-l" style="--f:${lane(k).toFixed(2)};--i:${i}"><b>${w}</b><span><i></i></span></span>`).join('');
    const lanes = ([['diz', 'diz'], ['faz', 'propõe'], ['vota', 'vota']] as const).map(([k, w]) => [w, sc[top[0]][k] ?? 0] as [string, number]).sort((a, b) => b[1] - a[1]);
    // Which round put it in front (playtest 14-12-2026: «the headline doesn't say which round decided it»): the lane where it gained most on the 2nd.
    const second = order.find(u => !top.includes(u) && sc[u].pts !== null);
    const decider = top.length === 1 && second ? ([['diz', 'diz'], ['faz', 'propõe'], ['vota', 'vota']] as const)
      .map(([k, w]) => [w, (sc[top[0]][k] ?? 0) - (sc[second][k] ?? 0)] as [string, number]).sort((a, b) => b[1] - a[1])[0] : null;
    const passed = decider && decider[1] > 0 && second ? (decider[0] === lanes[0][0] ? `: foi aí que passou à frente de ${esc(second)}` : `; passou à frente de ${esc(second)} no que <b>${decider[0]}</b>`) : '';
    const ahaC = !S.SHOW_POINTS ? (top.length === 1 ? (lanes[0][1] > 0 ? `Ficou mais perto no que <b>${lanes[0][0]}</b>${passed}.` : '') : `Empate: ${list(top)}.`) : top.length === 1 && lanes[0][1] > 0 ? `<b>${sg(sc[top[0]].pts)}</b> pontos · mais no que <b>${lanes[0][0]}</b> (${sg(lanes[0][1])})` : `Empate: ${list(top)} somaram <b>${sg(sc[top[0]].pts)}</b> cada${(() => { const next = order.find(u => !top.includes(u) && sc[u].pts !== null); return next ? `; a seguir, ${esc(next)} com ${sg(sc[next].pts)}` : ''; })()}.`;
    const sigA = S.sig('claras', 'sig-ac', `<span class="sig-k">As tuas três rondas</span><span class="sig-ac-b">${bars}</span>${S.sigWho(top)}<span class="sig-nm">Diz · propõe · vota</span>`);
    return `<div class="scr ac">${sigA}${bar('Dizem e fazem?', 'resultado')}${endScreen({
      sentence: `<p class="dec-k">${esc(label())} · mais perto de ti</p><h2>${winner}</h2>`,
      aha: ahaC,
      last: S.lastTime('claras', top, allVotes().map(x => x.law)),
      picture: `<h3 class="dos-t">${S.SHOW_POINTS ? 'Os teus pontos' : 'Quem ficou mais perto'}</h3><ol class="rank${S.SHOW_POINTS ? '' : ' np'}">${rows}</ol><h3 class="dos-t">Das palavras à lei</h3>${stepTable}<p class="small muted">Quem está na oposição raramente vê uma lei sua aprovada: «Viraram lei» mostra isso, não o esforço.</p>${betEnd()}`,
      // «As tuas respostas» (owner 16-12-2026): every card answered, round by round, and on a tap who it counted for or against. Replaces «Porquê».
      report: S.report(reportRows()),
      go: top,
      buttons: endButtons(null, 'restart'),
      rules: RULE
    })}
      <section class="ac-ans"><div class="ac-ansh"><p class="dec-k">A resposta</p><h2>Quem é quem em ${esc(label())}</h2>
        <p class="small muted">${m.acts.filter(a => !isRec(a)).length} leis · ${m.acts.filter(isRec).length} recomendações · programas de 2025</p>
        </div>
        <div class="ac-board">${order.map(u => ficha(u, sc[u].pts)).join('')}</div>
        <div class="choice ac-cmpb" role="group" aria-label="Frente a frente"><span class="choice-label">Frente a frente: escolhe dois</span>${f.map(u => `<button type="button" class="${M.cmp.includes(u) ? 'on' : ''}" aria-pressed="${M.cmp.includes(u)}" data-act="cmp" data-arg="${esc(u)}">${esc(u)}</button>`).join('')}</div>
        ${cmp}
        <p class="small muted">Não diz se cumpriram o programa. Verificado a ${esc(dateNum(S.d.verified))}.</p>
      </section></div>${toast()}`;
  }
  function compare(a: string, b: string): string {
    const both = mat().acts.filter(x => x.pos[a] && x.pos[b]);
    const apart = both.filter(x => (x.pos[a] === 'F' && x.pos[b] === 'C') || (x.pos[a] === 'C' && x.pos[b] === 'F'));
    const same = both.filter(x => x.pos[a] === x.pos[b]).length;
    // One row per proposal: its short name, then how each of the two voted (one line under it, so a phone keeps the title wide).
    const side = (u: string, x: cr.Act) => `<span>${face(u, 16)}<b>${esc(u)}</b> <i class="ac-pos ${x.pos[u]}">${POS[x.pos[u] as cr.Pos]}</i></span>`;
    const row = (x: cr.Act) => `<li><a href="/votacao/${esc(x.law.id)}">${esc(titleOf(x))}</a><small>${isRec(x) ? 'Recomendação' : 'Lei'} · ${esc(de(x))} · ${OUT[x.fate].toLowerCase()}</small><span class="ac-two">${side(a, x)}${side(b, x)}</span></li>`;
    const shown = M.allSplit ? apart : apart.slice(0, SPLIT_SHOWN);
    return `<div class="ac-duo-h"><h3>${esc(a)} e ${esc(b)}</h3><p class="muted">Igual em <b>${same} de ${both.length}</b></p></div>
      <div class="ac-duo">${ficha(a, ledger()[a].pts)}${ficha(b, ledger()[b].pts)}</div>
      ${apart.length ? `<div class="ac-split"><p class="ac-split-h">${apart.length === 1 ? '1 proposta' : `${apart.length} propostas`}: um a favor, outro contra</p><ul>${shown.map(row).join('')}</ul>
        ${apart.length > shown.length ? `<button type="button" class="btn wide ac-allsplit" data-act="allsplit">Ver todas <span class="muted">· mais ${apart.length - shown.length}</span></button>` : ''}</div>` : '<p class="muted">Nunca votaram um a favor e o outro contra.</p>'}`;
  }
  const RULE = '«Dizem e fazem?» junta três provas de cada partido, num dos oito temas do Vota tu (o mesmo cartão que escolhes nos outros jogos), em três rondas seguidas: Dizem, Propõem, Votam. Cada ronda tem 2 ou 3 passos quando há material para isso (um partido sem mais nada fica de fora desse passo; com muito pouco, a ronda tem só 1). «Dizem»: em cada passo, uma frase do programa eleitoral de 2025 de cada partido, palavra por palavra, com a página; só entram frases que não dizem o nome de nenhum partido e que são do tema. «Propõem»: em cada passo, uma proposta que cada partido levou ao Parlamento nesta legislatura (primeiro as leis que passaram, depois as outras leis, depois as recomendações ao Governo, que não são lei); as do Governo contam pela AD; uma proposta de dois partidos só aparece uma vez. «Votam»: até três propostas do tema por passo em que os partidos em jogo votaram uns a favor e outros contra (primeiro as leis), na primeira votação. Os pontos: uma frase com que concordas +1, sem concordar −1; uma proposta em que votavas a favor +2, contra −2; em cada proposta que votas, quem a propôs ±2 e cada outro partido +1 se votou como tu, −1 se ao contrário, 0 se se absteve. Um partido sem frase ou sem proposta num passo não ganha nem perde nesse passo. «Palavra dada»: depois de responderes a uma frase, podes apostar, antes de as cartas virarem, se esse partido teve alguma lei sobre o tema aprovada numa votação nesta legislatura (uma recomendação ao Governo não é lei). A aposta é opcional e não conta para os pontos dos partidos: só diz quantas acertaste. Não é uma recomendação de voto: é a contagem das tuas respostas.';

  /** A saved game waits here until the programmes file is in (its sentences need it). */
  let pend: St | null = null;
  const take = (): void => { const s = pend; pend = null; if (s && def) { M = { ...fresh(s.tk), ...s, open: (s.open ?? []).map(x => !!x) }; } };
  /** The result: the answers go to the voting record (laws only, it was built for laws) and the game is over. */
  function finish(): void {
    M.step = 'end';
    if (M.field.length === 2) M.cmp = [...M.field];
    const laws: { law: Law; a: 'F' | 'C' }[] = [];
    for (const it of allItems('prop')) { const v = M.ans[it.id]; if (it.a && it.a.kind === 'lei' && v !== undefined) laws.push({ law: it.a.law, a: v ? 'F' : 'C' }); }
    for (const x of allVotes()) { const v = M.ans[`v:${x.law.id}`]; if (x.kind === 'lei' && v !== undefined) laws.push({ law: x.law, a: v ? 'F' : 'C' }); }
    record(laws, 'claras');
  }
  const api: Game & { enter(): void } = {
    ended: (): boolean => M.step === 'end',
    played: (): number => M.step === 'play' ? Object.keys(M.ans).length : 0,
    save(): void { if (pend) return; S.saveGame('claras', M.step === 'play' || M.step === 'end' ? M : null); },
    resume(): boolean {
      if (M.step !== 'start') return false;
      const s = S.loadGame<St>('claras'); if (!s || !s.plan?.length) return false;
      pend = s; if (def) take();
      return true;
    },
    enter(): void {
      S.track('start:claras');
      if (def !== undefined) return;
      fetch('programas/defendem.json').then(r => (r.ok ? r.json() : null), () => null).then((j: DefFile | null) => { def = j && Array.isArray(j.entries) ? j : null; if (pend) take(); render(false); });
    },
    view(): string { if (M.step !== 'end') S.sigArm('claras'); return M.step === 'start' ? startView() + toast() : M.step === 'play' ? playView() : endView(); },
    act(a: string, arg: Arg): void {
      const before = `${M.step}${M.intro}${M.r}${M.open.join()}${M.ask}`;
      switch (a) {
        case 'go': {
          const tk = S.temaKey();
          if (M.step !== 'start' || !def || !tk || !material(tk).acts.length || !fieldOk()) return;
          M = fresh(tk); M.field = eligible(); deal(); M.step = 'play'; M.intro = true; BET_SHOWN.clear();
          break;
        }
        case 'ans': {
          if (M.step !== 'play' || M.open[M.r]) return;
          const s = String(arg), cut = s.lastIndexOf('~'), id = s.slice(0, cut);
          if (!needOf(M.r).includes(id)) return;
          M.ans[id] = s.slice(cut + 1) === '1'; delete M.pass[id];
          break;
        }
        case 'bet': {
          if (M.step !== 'play' || M.open[M.r] || roundOf(M.r).k !== 'diz') return;
          const s = String(arg), cut = s.lastIndexOf('~'), id = s.slice(0, cut);
          if (!needOf(M.r).includes(id) || M.ans[id] === undefined) return;
          // Optional: the same answer tapped again takes the bet back.
          const v = s.slice(cut + 1) === '1';
          if (M.bet[id] === v) delete M.bet[id]; else M.bet[id] = v;
          break;
        }
        case 'pass': {
          const id = String(arg);
          if (M.step !== 'play' || M.open[M.r] || !needOf(M.r).includes(id)) return;
          if (M.pass[id]) delete M.pass[id]; else { M.pass[id] = true; delete M.ans[id]; delete M.bet[id]; }
          break;
        }
        case 'flip': if (M.step === 'play' && !M.open[M.r] && needOf(M.r).every(isDone)) { M.open[M.r] = true; turning = true; } break;
        case 'more-yes': if (M.ask) { M.ask = false; M.r++; M.intro = true; } break;
        case 'more-no': if (M.ask) { M.ask = false; M.noVota = true; finish(); } break;
        case 'next':
          if (M.step !== 'play' || M.ask) return;
          if (M.r === nSteps() - 1) finish();
          // The last Propõem step: ask before the optional Votam round.
          else if (M.plan[M.r + 1].k === 'vota' && M.plan[M.r].k !== 'vota') M.ask = true;
          else { M.r++; M.intro = M.plan[M.r].i === 0; }
          break;
        case 'round-go': if (M.step === 'play' && M.intro) M.intro = false;
          break;
        case 'cmp': { const u = String(arg); M.allSplit = false; M.cmp = M.cmp.includes(u) ? M.cmp.filter(x => x !== u) : [...M.cmp, u].slice(-2); break; }
        case 'allsplit': M.allSplit = true; break;
        case 'restart': M = fresh(); break;
      }
      render(before !== `${M.step}${M.intro}${M.r}${M.open.join()}${M.ask}`);
    },
    after(): void { turning = false; }
  };
  return api;
}
