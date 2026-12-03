import { Law } from './vota-tu-data';
import { Arg } from './vota-tu-types';
import { Game, Shared } from './vota-tu-shared';
import { isAbout, lifeCard } from './vida';
import * as pp from './percurso-pontos';
import { one } from './dossier';
import { pontos } from './pontos';
import * as cr from './claras-rules';

/*
 * «Às claras» (docs/ToDo/plano-diz-propoe-vota.md), the game that replaced «Diz e faz» (2026-11-23): one life card, the candidacies in play,
 * and two laps of three rounds with no name on the cards. «Dizem»: one sentence of each programme (Concordo / Não concordo). «Propõem»: a
 * proposal each one took to Parliament (a law, or a «Recomendação ao Governo»; Sim / Não). «Votam»: five proposals where they split (A favor /
 * Contra). After each round the cards turn: the party, the stamp, the votes. Between the laps, «Até agora». The end: the points (a sentence ±1,
 * a proposal ±2, a vote ±1, the proposer of a voted one ±2), where a party's words and votes part from the reader, every party's answer card
 * (Diz · Propõe · Vota) and Frente a frente on any two. «Palavra dada» (2026-11-24, the game's own action): after answering a Dizem card (a sentence:
 * the word given) the reader bets (did that party get a law on it approved / did one become law?), settled when the cards turn; never in the points.
 * Proposals carry no bet (24-11-2026: the stamp already turns with them, and a bet on every card made the game too long). The rules are pure, in claras-rules.ts. Laws answered go to the voting record,
 * resolutions do not (as in the Questionário).
 */
export function createClaras(S: Shared): Game & { enter(): void } {
  const { esc, list, bar, toast, render, endScreen, endButtons, ruleBox, chip, nameOf, colorOf, record, dt } = S;
  type Step = 'start' | 'play' | 'mid' | 'end';
  type Kind = 'diz' | 'prop' | 'vota';
  const KINDS: { k: Kind; kick: string; ask: string }[] = [
    { k: 'diz', kick: 'Dizem', ask: 'Uma frase de cada programa. Concordas?' },
    { k: 'prop', kick: 'Propõem', ask: 'O que cada partido levou ao Parlamento. Votavas sim?' },
    { k: 'vota', kick: 'Votam', ask: 'Propostas em que se dividiram. E tu?' }
  ];
  /** Six rounds: Dizem, Propõem, Votam, twice. */
  const N_ROUNDS = KINDS.length * cr.LAPS;
  const roundOf = (r: number) => ({ ...KINDS[r % KINDS.length], lap: Math.floor(r / KINDS.length) });

  interface DefParty { code: string; name: string; short: string; url: string }
  /** `themes`: the 13 areas and their topics, for a game played on «Temas do Parlamento». */
  interface DefFile { parties: DefParty[]; entries: cr.Entry[]; themes?: { key: string; topics: { id: string }[] }[] }
  let def: DefFile | null | undefined;
  /** One card of a Dizem or Propõem round: its party and what is dealt (nothing = the anonymous «não fala» / «nenhuma» card). */
  interface Item { u: string; id: string; q?: cr.Quote; a?: cr.Act }
  interface St {
    /** `tk`: the reader's themes when the game started (S.temaKey). */
    step: Step; r: number; tk: string; field: string[];
    /** The deal, fixed when the game starts: per lap, the Dizem and Propõem cards (shuffled) and the Votam proposals. */
    deal: { diz: Item[][]; prop: Item[][]; vota: cr.Act[][] };
    open: boolean[];
    /** Answers by card id: «d:<quote>», «p:<law>», «v:<law>». */
    ans: Record<string, boolean>;
    /** «Palavra dada»: the bet on each Dizem / Propõem card, by card id (true = «Sim»). */
    bet: Record<string, boolean>;
    cmp: string[]; allSplit: boolean;
  }
  const fresh = (tk = ''): St => ({ step: 'start', r: 0, tk, field: [], deal: { diz: [], prop: [], vota: [] }, open: Array(N_ROUNDS).fill(false), ans: {}, bet: {}, cmp: [], allSplit: false });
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
    acts.sort((a, b) => b.law.date.localeCompare(a.law.date) || b.law.id.localeCompare(a.law.id));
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
  const face = (u: string, size = 34, mood: 'smile' | 'grin' = 'smile'): string =>
    `<svg class="ac-face" viewBox="0 0 64 62" width="${size}" height="${size}" aria-hidden="true">${pontos({ cx: 32, cy: 32, r: 22, fill: colorOf(u), mouth: mood })}</svg>`;
  const OUT: Record<cr.Fate, string> = { lei: 'Virou lei', aprovada: 'Aprovada', rejeitada: 'Rejeitada', curso: 'Em curso' };
  const stamp = (f: cr.Fate, land = false): string => `<span class="ac-stamp ${f} ${land ? 'land' : ''}">${OUT[f]}</span>`;
  const kindTag = (a: cr.Act): string => `<span class="ac-kind ${a.kind}">${isRec(a) ? 'Recomendação ao Governo · não é lei' : 'Lei'}</span>`;
  const pg = (u: string, g: number): string => { const p = partyOf(u); return p?.url?.startsWith('https://') ? `<a class="ac-pg" href="${esc(p.url)}#page=${g}" target="_blank" rel="noopener">pág. ${g}</a>` : `<span class="ac-pg">pág. ${g}</span>`; };
  /** «de PS», «de PS, BE», «do Governo». */
  const de = (a: cr.Act): string => (a.law.auth === 'Governo' ? 'do Governo' : `de ${a.law.auth}`);
  const POS: Record<cr.Pos, string> = { F: 'A favor', A: 'Abstenção', C: 'Contra' };
  const lawLink = (a: cr.Act): string => `<a class="ac-src" href="/votacao/${esc(a.law.id)}">Ver a votação e o texto oficial</a>`;
  /**
   * A proposal's short name: its plain title (resumos.json `plainTitle`, 4 to 12 words), else the official title, three lines at most. Not the
   * long card text: this game shows many proposals at once, and the official text is one tap away («Ver a votação e o texto oficial»).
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
  const ttl = (a: cr.Act): string => `<p class="ac-t ${TITLES.get(a.law.iniId) ? '' : 'off'}">${esc(titleOf(a))}</p>`;
  /** The cards turn once: right after «Virar as cartas», not on every redraw after it. */
  let turning = false;
  const openCls = (open: boolean): string => (open ? (turning ? 'open turn' : 'open') : '');
  /** Frente a frente lists this many proposals where the two split, then «Ver todas». */
  const SPLIT_SHOWN = 6;

  /**
   * The deal of a game: per lap, a sentence and a proposal of each party (none twice, a joint bill to one party only) in a fresh random order
   * (a position never gives a party away), and five proposals to vote on. A party with nothing in the first lap gets the anonymous «não fala» /
   * «nenhuma» card (that is the finding); with nothing left for the second lap it sits that round out.
   */
  function deal(): void {
    const field = M.field, m = mat(), used = new Set<string>();
    const quotes = Object.fromEntries(field.map(u => [u, cr.dealtQuotes(m.quotes[u])]));
    const acts: Record<string, cr.Act[]> = Object.fromEntries(field.map(u => [u, [] as cr.Act[]]));
    for (let lap = 0; lap < cr.LAPS; lap++) for (const u of field) {
      const a = cr.dealtActs(m.acts.filter(x => x.by.includes(u)), 1, used)[0];
      if (a) { acts[u].push(a); used.add(a.law.id); }
    }
    for (let lap = 0; lap < cr.LAPS; lap++) {
      const d: Item[] = [], p: Item[] = [];
      for (const u of field) {
        const q = quotes[u][lap], a = acts[u][lap];
        if (q) d.push({ u, id: `d:${q.id}`, q }); else if (lap === 0 && !m.quotes[u].length) d.push({ u, id: `d0:${u}` });
        if (a) p.push({ u, id: `p:${a.law.id}`, a }); else if (lap === 0) p.push({ u, id: `p0:${u}` });
      }
      M.deal.diz.push(S.shuffled(d)); M.deal.prop.push(S.shuffled(p));
    }
    // Two bills on the same subject («Mudar a Lei da Nacionalidade» twice) teach nothing new: one of them (the shared same-subject rule, which knows laws only).
    const votes = cr.splitActs(m.acts, field, used, cr.N_VOTES * cr.LAPS * 3).filter((a, i, xs) => !xs.slice(0, i).some(b => a.kind === 'lei' && b.kind === 'lei' && S.sameSubject(a.law, b.law))).slice(0, cr.N_VOTES * cr.LAPS);
    for (let lap = 0; lap < cr.LAPS; lap++) M.deal.vota.push(votes.slice(lap * cr.N_VOTES, (lap + 1) * cr.N_VOTES));
    loadTitles(m.acts.map(a => a.law));
  }

  /* ---------- Start ---------- */
  const startView = (): string => {
    const tk = S.temaKey(), n = tk ? material(tk).acts.length : 0, ready = !!def && n > 0 && fieldOk();
    const msg = def === undefined ? 'A carregar os programas…' : def === null ? 'Os programas não estão disponíveis agora. Tenta mais tarde.'
      : !tk ? 'Escolhe pelo menos um tema.' : !n ? 'Nenhuma proposta nestes temas.' : !fieldOk() ? 'Escolhe pelo menos 2 partidos, ou todos.' : `${n} propostas votadas. Duas voltas de três rondas.`;
    return `<div class="scr mini ac">${bar('Palavras e votos', '', 'Jogos', false)}
      <div class="intro"><h1 class="mini-h">Palavras e votos</h1><p class="muted">O que dizem, propõem e votam, sem saberes de quem é. Tu apostas se passaram das palavras à lei.</p></div>
      <div class="ac-lanes" aria-hidden="true"><span><b>Diz</b>o programa de 2025</span><span><b>Propõe</b>leis e recomendações</span><span><b>Vota</b>a favor e contra</span></div>
      ${S.fieldPicker({ min: 2, note: 'O JPP não tem programa nacional e não entra.' })}
      ${S.importa({ count: k => material(k).acts.length, unit: ['proposta', 'propostas'] })}
      <p class="mini-count" role="status">${esc(msg)}</p>
      <button class="btn primary wide" data-act="go" ${ready ? '' : 'disabled'}>Começar</button></div>`;
  };

  /* ---------- The rounds ---------- */
  const yn = (id: string, yes: string, no: string, cur: boolean | undefined): string =>
    `<div class="ac-yn"><button type="button" class="btn ${cur === true ? 'pick y' : ''}" data-act="ans" data-arg="${esc(id)}~1" aria-pressed="${cur === true}">${yes}</button><button type="button" class="btn ${cur === false ? 'pick' : ''}" data-act="ans" data-arg="${esc(id)}~0" aria-pressed="${cur === false}">${no}</button></div>`;
  const mine = (cur: boolean | undefined, yes: string, no: string): string => cur === undefined ? '' : `<p class="ac-mine ${cur ? 'y' : 'n'}">${cur ? '✓ ' + yes : '✕ ' + no}</p>`;
  /** «Palavra dada» on a card: the question until it turns (only once the card is answered), then what really happened and whether the reader got it. */
  const ASK: Record<cr.Bet, string> = { aprovou: 'Passou das palavras à lei?', virou: 'Alguma lei sua já virou lei?', passou: 'Passou na votação?' };
  const betSub = (b: cr.Bet): string => b === 'passou' ? '' : b === 'aprovou' ? `Propôs alguma lei sobre ${esc(label())} que foi aprovada?` : `Das leis que propôs sobre ${esc(label())}, alguma foi publicada?`;
  function betRow(k: 'diz' | 'prop', it: Item, open: boolean): string {
    if (k !== 'diz' || !it.q || (!open && M.ans[it.id] === undefined)) return '';
    const b = cr.betOf(k, roundOf(M.r).lap), mine = M.bet[it.id];
    if (!open) return `<div class="ac-bet"><p class="ac-bk"><b>Palavra dada</b> ${ASK[b]}${betSub(b) ? `<small>${betSub(b)}</small>` : ''}</p><div class="ac-yn sm"><button type="button" class="btn ${mine === true ? 'pick y' : ''}" data-act="bet" data-arg="${esc(it.id)}~1" aria-pressed="${mine === true}">Aposto que sim</button><button type="button" class="btn ${mine === false ? 'pick' : ''}" data-act="bet" data-arg="${esc(it.id)}~0" aria-pressed="${mine === false}">Aposto que não</button></div></div>`;
    if (mine === undefined) return '';
    const m = mat(), f = cr.factsOf(it.u, m.quotes[it.u].length, m.acts), t = cr.betTruth(b, f, it.a);
    return `<p class="ac-bet done ${mine === t ? 'ok' : 'ko'} ${turning ? 'land' : ''}"><b>${mine === t ? '✓ Acertaste' : '✕ Falhaste'}</b> ${esc(cr.betFact(b, f, label(), it.a))}</p>`;
  }
  function itemCard(k: 'diz' | 'prop', it: Item, i: number, open: boolean): string {
    const u = it.u, cur = M.ans[it.id], m = mat();
    const head = open ? `${face(u)}<span class="ac-nm">${esc(u)}</span><span class="ac-full">${esc(fullName(u))}</span>` : `<span class="ac-no">${i + 1}</span><span class="ac-hid">${k === 'diz' ? 'Frase' : 'Proposta'} ${i + 1} · de quem?</span>`;
    let body = '', top = '';
    if (k === 'diz') {
      body = it.q ? `<p class="ac-q">«${esc(it.q.q)}»</p>${open ? `<p class="small muted">${pg(u, it.q.g)} · ${m.quotes[u].length} ${m.quotes[u].length === 1 ? 'frase' : 'frases'} sobre ${esc(label())}</p>` : ''}`
        : `<p class="ac-void">Este programa <b>não fala</b> de ${esc(label())}.</p>`;
    } else if (it.a) {
      const f = cr.factsOf(u, m.quotes[u].length, m.acts), more = f.leis.length + f.recs.length - 1;
      body = `${kindTag(it.a)}${ttl(it.a)}${open ? `<p class="small muted">${more > 0 ? `e mais ${more} ${more === 1 ? 'proposta' : 'propostas'} sobre ${esc(label())} · ` : ''}${lawLink(it.a)}</p>` : ''}`;
      if (open) top = stamp(it.a.fate, turning);
    } else {
      const n = m.quotes[u].length;
      body = `<p class="ac-void"><b>Nenhuma lei nem recomendação</b> sobre ${esc(label())}, nesta legislatura.</p>${open && n ? `<p class="small muted">Escreve ${n} ${n === 1 ? 'frase' : 'frases'} sobre isto no programa.</p>` : ''}`;
    }
    const can = !!(it.q || it.a);
    const answer = !can ? '' : open ? mine(cur, k === 'diz' ? 'Concordaste' : 'Votavas sim', k === 'diz' ? 'Não concordaste' : 'Votavas não') : yn(it.id, k === 'diz' ? 'Concordo' : 'Sim', k === 'diz' ? 'Não concordo' : 'Não', cur);
    return `<article class="ac-cd ${openCls(open)}">${top}<div class="ac-h">${head}</div>${body}${answer}${betRow(k, it, open)}</article>`;
  }
  function voteCard(a: cr.Act, i: number, open: boolean): string {
    const id = `v:${a.law.id}`, cur = M.ans[id];
    const ps = M.field.map(u => [u, a.pos[u]] as const).filter((x): x is readonly [string, cr.Pos] => !!x[1]);
    const chips = (['F', 'A', 'C'] as const).map(k => ps.filter(x => x[1] === k).map(([u]) => `<span class="ac-pp">${face(u, 18)}<b>${esc(u)}</b><i class="ac-pos ${k}">${POS[k]}</i></span>`).join('')).join('');
    return `<article class="ac-cd ${openCls(open)}">${open ? stamp(a.fate, turning) : ''}
      <div class="ac-h"><span class="ac-no">${i + 1}</span><span class="ac-hid">${open ? `Proposta ${esc(de(a))} · ${esc(dt(a.law.date))}` : `Proposta ${i + 1} · de quem?`}</span></div>
      ${kindTag(a)}${ttl(a)}
      ${open ? `${cur === undefined ? '' : `<p class="ac-mine ${cur ? 'y' : 'n'}">Tu: ${cur ? 'a favor' : 'contra'}</p>`}<div class="ac-chips">${chips}</div>${lawLink(a)}` : yn(id, 'A favor', 'Contra', cur)}</article>`;
  }
  /** The ids the reader must answer in a round (an anonymous «não fala» card needs no answer). */
  const needOf = (r: number): string[] => {
    const R = roundOf(r);
    if (R.k === 'vota') return M.deal.vota[R.lap].map(a => `v:${a.law.id}`);
    return (R.k === 'diz' ? M.deal.diz : M.deal.prop)[R.lap].filter(it => it.q || it.a).map(it => it.id);
  };
  function playView(): string {
    const R = roundOf(M.r), open = M.open[M.r];
    const cards = R.k === 'vota' ? M.deal.vota[R.lap].map((a, i) => voteCard(a, i, open)) : (R.k === 'diz' ? M.deal.diz : M.deal.prop)[R.lap].map((it, i) => itemCard(R.k as 'diz' | 'prop', it, i, open));
    const need = needOf(M.r), bets = R.k === 'diz' ? need : [], done = need.filter(id => M.ans[id] !== undefined).length + bets.filter(id => M.bet[id] !== undefined).length, all = need.length + bets.length;
    const empty = !cards.length ? `<p class="ac-void">${R.k === 'vota' ? `Não há mais propostas de ${esc(label())} em que estes partidos se tenham dividido.` : `Nenhum destes partidos tem mais nada sobre ${esc(label())} para esta ronda.`}</p>` : '';
    const lastOfLap = M.r % KINDS.length === KINDS.length - 1;
    const nextLabel = M.r === N_ROUNDS - 1 ? 'Ver o resultado' : lastOfLap ? 'Ver como vai' : 'Próxima ronda';
    const btn = open || !need.length ? `<button class="btn primary wide" data-act="next">${nextLabel}</button>`
      : `<button class="btn primary wide" data-act="flip" ${done >= all ? '' : 'disabled'}>${done >= all ? 'Virar as cartas' : `${bets.length ? 'Responde e aposta' : 'Responde a todas'} · ${done} de ${all}`}</button>`;
    const lapName = R.lap === 0 ? '1.ª volta' : '2.ª volta';
    return `<div class="scr ac">${bar('Palavras e votos', `${label()} · ${M.r + 1} de ${N_ROUNDS}`)}
      <div class="ac-rh"><div class="q-top"><b>${R.kick}</b><span class="ac-lap">${lapName}</span>${S.dots(N_ROUNDS, M.r, open)}</div><h2>${R.ask}</h2>${open || !cards.length ? '' : `<p class="muted">${M.field.length === 2 ? 'Os dois partidos' : `Os ${M.field.length} partidos`}, sem nomes.${R.k === 'vota' ? '' : R.k === 'diz' ? ' Uma carta de cada, por ordem ao acaso. Depois de responderes, apostas.' : ' Uma carta de cada, por ordem ao acaso.'}</p>`}${open ? betRound(M.r) : ''}</div>
      ${empty}<div class="ac-deck">${cards.join('')}</div>
      <div class="ac-foot">${btn}</div></div>${toast()}`;
  }

  /* ---------- Palavra dada: the bets, counted ---------- */
  interface Placed { u: string; b: cr.Bet; bet: boolean; truth: boolean; r: number }
  /** Every bet settled so far: a bet counts once its card has turned. */
  function betsDone(): Placed[] {
    const m = mat(), out: Placed[] = [];
    for (let r = 0; r < N_ROUNDS; r++) {
      const R = roundOf(r);
      if (R.k !== 'diz' || !M.open[r]) continue;
      for (const it of M.deal.diz[R.lap] ?? []) {
        const v = M.bet[it.id]; if (v === undefined) continue;
        const b = cr.betOf(R.k, R.lap);
        out.push({ u: it.u, b, bet: v, truth: cr.betTruth(b, cr.factsOf(it.u, m.quotes[it.u].length, m.acts), it.a), r });
      }
    }
    return out;
  }
  /** The round's own line once it turns: «Palavra dada · 3 de 5 certas nesta ronda · 7 de 10 no jogo». */
  function betRound(r: number): string {
    const xs = betsDone(), all = cr.betTally(xs), here = cr.betTally(xs.filter(x => x.r === r));
    return here.of ? `<p class="ac-tally"><b>Palavra dada</b> ${here.right} de ${here.of} certas nesta ronda${all.of > here.of ? ` · ${all.right} de ${all.of} no jogo` : ''}</p>` : '';
  }
  /** Between the laps and at the end: the count, then the parties the reader bet would act and stayed with words (and the other way round). */
  function betEnd(): string {
    const xs = betsDone(), t = cr.betTally(xs);
    if (!t.of) return '';
    const words = [...new Set(xs.filter(x => x.b === 'aprovou' && x.bet && !x.truth).map(x => x.u))];
    const did = [...new Set(xs.filter(x => x.b === 'aprovou' && !x.bet && x.truth).map(x => x.u))];
    return `<div class="ac-betend"><p><b>Palavra dada</b> Acertaste <b>${t.right} de ${t.of}</b> apostas.</p>${words.length ? `<p>Apostaste que sim, e nenhuma lei sua sobre isto foi aprovada: <b>${list(words)}</b>.</p>` : ''}${did.length ? `<p>Apostaste que não, e tiveram leis aprovadas: <b>${list(did)}</b>.</p>` : ''}</div>`;
  }

  /* ---------- Points ---------- */
  const allItems = (k: 'diz' | 'prop'): Item[] => (k === 'diz' ? M.deal.diz : M.deal.prop).flat();
  const allVotes = (): cr.Act[] => M.deal.vota.flat();
  function ledger(): Record<string, pp.Pts> {
    const f = M.field, e: { proof: pp.Proof; moves: pp.Moves }[] = [];
    for (const it of allItems('diz')) { const v = M.ans[it.id]; if (v !== undefined) e.push({ proof: 'diz', moves: cr.dizMoves(it.u, v, f) }); }
    for (const it of allItems('prop')) { const v = M.ans[it.id]; if (v !== undefined) e.push({ proof: 'faz', moves: cr.propMoves(it.u, v, f) }); }
    for (const a of allVotes()) { const v = M.ans[`v:${a.law.id}`]; if (v !== undefined) e.push({ proof: 'vota', moves: cr.voteMoves(a, v, f) }); }
    return pp.ledger(e, f);
  }
  const answered = (k: 'diz' | 'prop', u: string): boolean => allItems(k).some(it => it.u === u && M.ans[it.id] !== undefined);
  /** How many of the reader's Votam answers a party voted the same way / the other way (abstentions and the proposer left out). */
  function sameApart(u: string): { same: number; apart: number } {
    let same = 0, apart = 0;
    for (const a of allVotes()) { const v = M.ans[`v:${a.law.id}`], p = a.pos[u]; if (v === undefined || a.by.includes(u) || !p || p === 'A') continue; if ((p === 'F') === v) same++; else apart++; }
    return { same, apart };
  }
  const sg = (v: number | null) => (v === null ? '—' : pp.signed(v));
  function rankRows(sc: Record<string, pp.Pts>): { order: string[]; top: string[]; rows: string } {
    const f = M.field, order = [...f].sort((x, y) => pp.keyOf(sc[y]) - pp.keyOf(sc[x]) || f.indexOf(x) - f.indexOf(y));
    const measured = order.filter(u => sc[u].pts !== null);
    const best = measured.length ? sc[measured[0]].pts : null, top = measured.filter(u => sc[u].pts === best).slice(0, 3);
    const max = Math.max(1, ...measured.map(u => Math.abs(sc[u].pts as number)));
    const rows = order.map(u => { const p = sc[u].pts; return `<li class="${top.includes(u) ? '' : 'out'}">${chip(u)}<span class="tr"><span style="width:${p === null ? 0 : Math.max(0, Math.round(100 * p / max))}%"></span></span><span class="v">${sg(p)}</span></li>`; }).join('');
    return { order, top, rows };
  }

  /* ---------- Between the laps ---------- */
  function midView(): string {
    const { top, rows } = rankRows(ledger());
    return `<div class="scr ac">${bar('Palavras e votos', `${label()} · a meio`)}
      <div class="dec endscr ac-mid"><p class="dec-k">Fim da 1.ª volta · até agora</p><h2>${top.length ? (top.length === 1 ? esc(fullName(top[0])) : list(top)) : 'Ainda ninguém'}</h2>
        <p class="dec-next">Na 2.ª volta, frases e propostas novas de cada partido, e mais cinco votações. A aposta sobe: alguma lei sua já virou lei? Tudo pode mudar.</p>
        <ol class="rank">${rows}</ol>${betEnd()}
        <button class="btn primary wide" data-act="lap2">Começar a 2.ª volta</button></div></div>${toast()}`;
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
    const qs = seenQ.length ? seenQ.map(it => `<li>«${esc(it.q!.q)}» ${pg(u, it.q!.g)} ${you(M.ans[it.id], 'concordaste', 'não concordaste')}</li>`).join('')
      : m.quotes[u][0] ? `<li>«${esc(m.quotes[u][0].q)}» ${pg(u, m.quotes[u][0].g)}</li>` : '';
    const diz = qs ? `<ul class="ac-rl">${qs}</ul><span class="ac-sub">${pl(f.n, 'frase', 'frases')} sobre ${esc(label())} no programa</span>` : `<span class="ac-none">Não fala de ${esc(label())} no programa.</span>`;
    // Propôs: the proposals dealt, with the stamp and the reader's answer; then how many more.
    const seenA = allItems('prop').filter(it => it.u === u && it.a);
    const counts = [f.leis.length ? pl(f.leis.length, 'lei', 'leis') : '', f.recs.length ? pl(f.recs.length, 'recomendação', 'recomendações') : ''].filter(Boolean).join(' e ');
    const prop = !counts ? `<span class="ac-none">Nenhuma lei nem recomendação sobre ${esc(label())}.</span>`
      : `<ul class="ac-rl">${(seenA.length ? seenA.map(it => it.a!) : cr.dealtActs(f.leis.concat(f.recs), 1)).map(a => `<li><a href="/votacao/${esc(a.law.id)}">${esc(titleOf(a))}</a> ${stamp(a.fate)} ${you(M.ans[`p:${a.law.id}`], 'votavas sim', 'votavas não')}</li>`).join('')}</ul>
        <span class="ac-sub">${counts} sobre ${esc(label())} nesta legislatura${f.lei ? ` · ${f.lei} ${f.lei === 1 ? 'virou' : 'viraram'} lei` : ''}${f.aprov ? ` · ${f.aprov} ${f.aprov === 1 ? 'recomendação aprovada' : 'recomendações aprovadas'}` : ''}</span>`;
    // Votou: on the proposals the reader voted (not its own), for and against, «como tu» / «ao contrário»; then its totals on the card.
    const voted = allVotes().filter(a => !a.by.includes(u) && (a.pos[u] === 'F' || a.pos[u] === 'C'));
    const side = (k: 'F' | 'C') => voted.filter(a => a.pos[u] === k).map(a => { const v = M.ans[`v:${a.law.id}`]; return `<li><a href="/votacao/${esc(a.law.id)}">${esc(titleOf(a))}</a> ${v === undefined ? '' : (a.pos[u] === 'F') === v ? '<em class="ac-you y">como tu</em>' : '<em class="ac-you n">ao contrário de ti</em>'}</li>`; }).join('');
    const vF = side('F'), vC = side('C');
    const vota = `${vF ? `<p class="ac-vk F">A favor de</p><ul class="ac-rl">${vF}</ul>` : ''}${vC ? `<p class="ac-vk C">Contra</p><ul class="ac-rl">${vC}</ul>` : ''}
      ${f.others.length ? `<span class="ac-sub">Em todas as ${f.others.length} propostas dos outros sobre ${esc(label())}:</span><span class="ac-vbar" role="img" aria-label="A favor ${f.F.length}, abstenção ${f.A.length}, contra ${f.C.length}"><i class="F" style="width:${w(f.F.length)}"></i><i class="A" style="width:${w(f.A.length)}"></i><i class="C" style="width:${w(f.C.length)}"></i></span><span class="ac-vleg"><span class="F">A favor <b>${f.F.length}</b></span><span>Abstenção <b>${f.A.length}</b></span><span class="C">Contra <b>${f.C.length}</b></span></span>` : '<span class="ac-none">Sem votos registados.</span>'}`;
    const li = (a: cr.Act, right = '') => `<li><a href="/votacao/${esc(a.law.id)}">${esc(titleOf(a))}</a><small>${isRec(a) ? 'Recomendação' : 'Lei'} · ${esc(a.law.num)} · ${esc(de(a))}</small>${right}</li>`;
    const lst = (xs: cr.Act[], st = false) => xs.length ? `<ul class="ac-bl">${xs.map(a => li(a, st ? stamp(a.fate) : '')).join('')}</ul>` : '<p class="small muted">Nenhuma.</p>';
    return `<article class="ac-fi ac-ret">
      <div class="ac-fh">${face(u, 30)}<b>${esc(u)}</b><small>${esc(fullName(u))}</small>${pts === null ? '' : `<span class="ac-pts">${esc(sg(pts))}</span>`}</div>
      <div class="ac-fr"><span class="ac-k">Diz</span><span class="ac-v">${diz}</span></div>
      <div class="ac-fr"><span class="ac-k">Propôs</span><span class="ac-v">${prop}</span></div>
      <div class="ac-fr"><span class="ac-k">Votou</span><span class="ac-v">${vota}</span></div>
      ${gap ? `<p class="ac-gap">${esc(gap)}</p>` : ''}
      <details class="ac-more" data-keep="fi-${esc(u)}"><summary>Ver tudo</summary><div class="ac-in">
        <div><h4>Escreveu</h4><ul class="ac-ql">${m.quotes[u].slice(0, 8).map(x => `<li>«${esc(x.q)}» ${pg(u, x.g)}</li>`).join('') || '<li class="muted">Nada.</li>'}${m.quotes[u].length > 8 ? `<li class="small muted">e mais ${m.quotes[u].length - 8} no programa</li>` : ''}</ul></div>
        <div><h4>Propôs</h4>${lst([...f.leis, ...f.recs], true)}</div>
        <div><h4 class="F">Votou a favor</h4>${lst(f.F)}</div>
        <div><h4 class="C">Votou contra</h4>${lst(f.C)}</div>
      </div></details></article>`;
  }

  /* ---------- The end ---------- */
  function endView(): string {
    const sc = ledger(), f = M.field, m = mat(), { order, top, rows } = rankRows(sc);
    if (!top.length) return `<div class="scr ac">${bar('Palavras e votos', 'resultado')}${endScreen({ sentence: '<p class="dec-k">Sem resultado</p><h2>Não há nada para contar</h2>', buttons: endButtons({ act: 'home', label: 'Jogar outro jogo' }, 'restart') })}</div>`;
    const why = order.filter(u => sc[u].pts !== null).map(u => {
      const s = sc[u], sa = sameApart(u), gap = cr.readerGap(s.diz, sa.same, sa.apart);
      return `<p><b>${esc(u)}</b>: diz ${sg(answered('diz', u) ? s.diz : null)} · propõe ${sg(answered('prop', u) ? s.faz : null)} · vota ${sg(s.vota)}${gap ? `<br><span class="ac-gapme">${esc(gap)}</span>` : ''}</p>`;
    }).join('');
    const cmp = M.cmp.length === 2 ? compare(M.cmp[0], M.cmp[1]) : '';
    // The answer to the game's question: how far each party got on this card, wrote → proposed → became law (claras-rules.ts stepsOf).
    const steps = cr.orderBySteps(f.map(u => cr.stepsOf(u, cr.factsOf(u, m.quotes[u].length, m.acts))));
    const stepRows = steps.map(s => `<li>${chip(s.unit)}<span>${esc(cr.stepsLine(s))}</span></li>`).join('');
    const winner = top.length === 1 ? esc(fullName(top[0])) : list(top);
    const sigA = S.sig('claras', 'sig-ac', `<span class="sig-ws"><b>Dizem</b><b>Propõem</b><b>Votam</b></span>`, 1800);
    return `<div class="scr ac">${bar('Palavras e votos', 'resultado')}${sigA}${endScreen({
      sentence: `<p class="dec-k">${esc(label())} · das palavras à lei</p><h2>${esc(cr.stepsSentence(label(), steps))}</h2><ul class="ac-steps">${stepRows}</ul>${betEnd()}`,
      picture: `<h3 class="dos-t">Com quem concordas, pelas tuas respostas</h3><p class="dec-next"><b>${winner}</b> ${top.length === 1 ? 'somou' : 'somaram'} mais pontos no que diz, propõe e vota, com as tuas respostas.</p><ol class="rank">${rows}</ol>`,
      why,
      buttons: endButtons({ act: 'home', label: 'Jogar outro jogo' }, 'restart'),
      more: ruleBox(RULE)
    })}
      <section class="ac-ans"><div class="ac-ansh"><p class="dec-k">A resposta</p><h2>Quem é quem em ${esc(label())}</h2>
        <p>O que cada partido diz, o que propôs e como votou: primeiro o que viste no jogo, depois tudo o resto. ${m.acts.filter(a => !isRec(a)).length} leis e ${m.acts.filter(isRec).length} recomendações ao Governo votadas nesta legislatura; programas de 2025, palavra por palavra.</p>
        </div>
        <div class="ac-board">${order.map(u => ficha(u, sc[u].pts)).join('')}</div>
        <div class="choice ac-cmpb" role="group" aria-label="Frente a frente"><span class="choice-label">Frente a frente: escolhe dois</span>${f.map(u => `<button type="button" class="${M.cmp.includes(u) ? 'on' : ''}" aria-pressed="${M.cmp.includes(u)}" data-act="cmp" data-arg="${esc(u)}">${esc(u)}</button>`).join('')}</div>
        ${cmp}
        <p class="small muted">Diz: o programa eleitoral de 2025. Propõe: projetos e propostas de lei, e recomendações ao Governo (projetos de resolução), desta legislatura; as do Governo contam pela AD. Vota: votos registados na primeira votação. O tema é o cartão «${esc(label())}» do Vota tu. Não diz se cumpriram o programa. Verificado a ${esc(dt(S.d.verified))}.</p>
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
    return `<div class="ac-duo-h"><h3>${esc(a)} e ${esc(b)}</h3><p class="muted">Votaram igual em ${same} de ${both.length} propostas de ${esc(label())}.</p></div>
      <div class="ac-duo">${ficha(a, ledger()[a].pts)}${ficha(b, ledger()[b].pts)}</div>
      ${apart.length ? `<div class="ac-split"><p class="ac-split-h">${apart.length === 1 ? 'A proposta' : `As ${apart.length} propostas`} em que um votou a favor e o outro contra</p><ul>${shown.map(row).join('')}</ul>
        ${apart.length > shown.length ? `<button type="button" class="btn wide ac-allsplit" data-act="allsplit">Ver todas <span class="muted">· mais ${apart.length - shown.length}</span></button>` : ''}</div>` : '<p class="muted">Nunca votaram um a favor e o outro contra neste tema.</p>'}`;
  }
  const RULE = 'Palavras e votos junta três provas de cada partido, num dos oito temas do Vota tu (o mesmo cartão que escolhes nos outros jogos), em duas voltas de três rondas. «Diz»: uma frase do programa eleitoral de 2025 por volta, palavra por palavra, com a página; só entram frases que não dizem o nome de nenhum partido e que são do tema. «Propõe»: uma proposta por volta que o partido levou ao Parlamento nesta legislatura (primeiro as leis que passaram, depois as outras leis, depois as recomendações ao Governo, que não são lei); as do Governo contam pela AD; uma proposta de dois partidos só aparece uma vez. «Votam»: cinco propostas do tema por volta em que os partidos em jogo votaram uns a favor e outros contra (primeiro as leis), na primeira votação. Os pontos: uma frase com que concordas +1, sem concordar −1; uma proposta em que votavas sim +2, não −2; em cada proposta que votas, quem a propôs ±2 e cada outro partido +1 se votou como tu, −1 se ao contrário, 0 se se absteve. Um partido sem frase ou sem proposta numa ronda não ganha nem perde nessa ronda. «Palavra dada»: depois de responderes a uma frase, apostas, antes de as cartas virarem. Na 1.ª volta, se esse partido propôs alguma lei sobre o tema que foi aprovada nesta legislatura (uma recomendação ao Governo não é lei); na 2.ª volta, se alguma lei sua sobre o tema virou lei. As apostas não contam para os pontos dos partidos: só dizem quantas acertaste. Não é uma recomendação de voto: é a contagem das tuas respostas.';

  return {
    enter(): void {
      S.track('start:claras');
      if (def !== undefined) return;
      fetch('programas/defendem.json').then(r => (r.ok ? r.json() : null), () => null).then((j: DefFile | null) => { def = j && Array.isArray(j.entries) ? j : null; render(false); });
    },
    view(): string { if (M.step === 'start' || M.step === 'play' || M.step === 'mid') S.sigArm('claras'); return M.step === 'start' ? startView() + toast() : M.step === 'play' ? playView() : M.step === 'mid' ? midView() : endView(); },
    act(a: string, arg: Arg): void {
      const before = `${M.step}${M.r}${M.open.join()}`;
      if (M.step === 'start' && (a === 'field' || a === 'field-all')) { S.fieldAct(a, arg); render(false); return; }
      switch (a) {
        case 'tm-life': case 'tm-std': case 'tm-mode': if (M.step === 'start') S.importaAct(a, arg); break;
        case 'go': {
          const tk = S.temaKey();
          if (M.step !== 'start' || !def || !tk || !material(tk).acts.length || !fieldOk()) return;
          M = fresh(tk); M.field = eligible(); deal(); M.step = 'play';
          break;
        }
        case 'ans': {
          if (M.step !== 'play' || M.open[M.r]) return;
          const s = String(arg), cut = s.lastIndexOf('~'), id = s.slice(0, cut);
          if (!needOf(M.r).includes(id)) return;
          M.ans[id] = s.slice(cut + 1) === '1';
          break;
        }
        case 'bet': {
          if (M.step !== 'play' || M.open[M.r] || roundOf(M.r).k !== 'diz') return;
          const s = String(arg), cut = s.lastIndexOf('~'), id = s.slice(0, cut);
          if (!needOf(M.r).includes(id) || M.ans[id] === undefined) return;
          M.bet[id] = s.slice(cut + 1) === '1';
          break;
        }
        case 'flip': if (M.step === 'play' && !M.open[M.r] && needOf(M.r).every(id => M.ans[id] !== undefined && (roundOf(M.r).k !== 'diz' || M.bet[id] !== undefined))) { M.open[M.r] = true; turning = true; } break;
        case 'next':
          if (M.step !== 'play') return;
          if (M.r === N_ROUNDS - 1) {
            M.step = 'end';
            if (M.field.length === 2) M.cmp = [...M.field];
            // Laws only go to the voting record (it was built for laws): the reader's «Sim» to a proposal and their vote in Votam.
            const laws: { law: Law; a: 'F' | 'C' }[] = [];
            for (const it of allItems('prop')) { const v = M.ans[it.id]; if (it.a && it.a.kind === 'lei' && v !== undefined) laws.push({ law: it.a.law, a: v ? 'F' : 'C' }); }
            for (const x of allVotes()) { const v = M.ans[`v:${x.law.id}`]; if (x.kind === 'lei' && v !== undefined) laws.push({ law: x.law, a: v ? 'F' : 'C' }); }
            record(laws, 'claras');
          } else if (M.r % KINDS.length === KINDS.length - 1) M.step = 'mid';
          else M.r++;
          break;
        case 'lap2': if (M.step === 'mid') { M.step = 'play'; M.r++; } break;
        case 'cmp': { const u = String(arg); M.allSplit = false; M.cmp = M.cmp.includes(u) ? M.cmp.filter(x => x !== u) : [...M.cmp, u].slice(-2); break; }
        case 'allsplit': M.allSplit = true; break;
        case 'restart': M = fresh(); break;
      }
      render(before !== `${M.step}${M.r}${M.open.join()}`);
    },
    after(): void { turning = false; }
  };
}
