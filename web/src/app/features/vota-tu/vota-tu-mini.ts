import { Law } from './vota-tu-data';
import { Arg } from './vota-tu-types';
import { Game, Shared } from './vota-tu-shared';
import { VIDA } from './vida';
import * as pp from './percurso-pontos';
import { one } from './dossier';
import * as mr from './mini-rules';
import * as scoring from './scoring';
import { entry, fieldShort } from './vota-tu-entry';

/*
 * «Questionário · 10 perguntas» (docs/ToDo/plano-mini-percurso-perguntas.md §12): ten short questions about the reader's life, each one a real law
 * (or, labelled «Recomendação», a resolution) the Parliament voted on. «Sim» = for it. After each answer: who proposed it and how each
 * candidacy voted (the points of every game, percurso-pontos.ts), then its real card. The questions are written by hand and published by
 * tools/perguntas; the picking is mini-rules.ts (pure, tested). Resolutions are NOT written to the voting record: it was built for laws (§12, R16).
 */
export function createMini(S: Shared): Game & { enter(): void } {
  const { esc, list, UNITS, bar, toast, render, endScreen, endButtons, ruleBox, chip, dots, lawHead, record, nameOf } = S;
  type Step = 'start' | 'ask' | 'fb' | 'end';
  interface A { cand: mr.Cand; a: 'F' | 'C' | 'skip' }
  /** `tk`: the reader's themes when the game started (S.temaKey). */
  interface St { step: Step; tk: string; file: mr.MiniFile | null | undefined; qs: mr.Cand[]; ans: A[]; pool: mr.Cand[] }
  const fresh = (file: mr.MiniFile | null | undefined = undefined): St => ({ step: 'start', tk: '', file, qs: [], ans: [], pool: [] });
  let M = fresh();
  interface Saved { step: Step; tk: string; qs: mr.Cand[]; ans: A[] }
  let pend: Saved | null = null;
  /** The saved game goes in once the questions file is here. */
  const take = (): void => { const s = pend; pend = null; if (!s || !M.file) return; M.tk = s.tk; M.pool = poolOf(s.tk); M.qs = s.qs; M.ans = s.ans; M.step = s.step === 'fb' ? 'fb' : s.step === 'end' ? 'end' : 'ask'; };

  /** The law (or resolution) of an initiative, by its id. */
  const lawOf = (() => {
    let map: Map<string, Law> | null = null;
    return (iniId: string): Law | undefined => {
      if (!map) { map = new Map(); for (const l of S.d.resolutions) map.set(l.iniId, l); for (const l of S.ALL) map.set(l.iniId, l); }
      return map.get(iniId);
    };
  })();
  /** What «Sim» does to each candidacy in play: proposed +3, voted with +1, abstained 0, against −1 (percurso-pontos.ts). */
  const movesOf = (law: Law): mr.Moves => {
    const au = pp.authorUnits(law, S.unitOf, S.GOV_UNIT);
    return mr.miniMoves(pp.lawMoves(true, UNITS, u => au.includes(u), u => one(law.pos[u])));
  };
  const flip = (m: mr.Moves, want: boolean): mr.Moves => Object.fromEntries(Object.entries(m).map(([u, v]) => [u, v === null ? null : want ? v : -v]));
  /**
   * The universal score (scoring.ts fitOf, 29-12-2026), the same rule as every game: each answer moves a party +1 (voted like you), 0
   * (abstained) or −1 (the other way), the author as its own vote (no bonus): «como tu − ao contrário», exactly the counts on screen.
   * The Sim-habit bias is handled in the deck (mini-rules balancedHalf), not by weighting answers.
   */
  const scored = (gs: mr.Given[]) =>
    pp.ledger(gs.map(g => ({ proof: 'vota' as const, moves: Object.fromEntries(Object.entries(flip(g.cand.moves, g.want)).map(([u, v]) => [u, v === null || v === undefined ? null : Math.sign(v)])) })), UNITS);
  /** A score as printed: «+3», «−1», «0». */
  const fmt = (p: number): string => pp.signed(Math.round(p));
  const given = (): mr.Given[] => M.ans.filter(x => x.a !== 'skip').map(x => ({ cand: x.cand, want: x.a === 'F' }));
  /**
   * The questions of a tema key: those written for its life cards, or (an area of the Parliament) every question whose law sits in one of its
   * committees. Never a question outside the themes (owner, 2026-12-02).
   */
  const POOLS = new Map<string, mr.Cand[]>();
  const poolOf = (key: string): mr.Cand[] => {
    if (!M.file || !key) return [];
    const t = S.temaOf(key), ck = key + '|' + UNITS.join(','), hit = POOLS.get(ck);
    if (hit) return hit;
    const out = t.life.length ? mr.candidates(M.file.items, t.life, UNITS, lawOf, movesOf) : mr.candidates(M.file.items, MINI_CARDS, UNITS, lawOf, movesOf).filter(c => S.inPicks(t.std, c.law));
    POOLS.set(ck, out);
    return out;
  };
  const poolNow = (): mr.Cand[] => poolOf(S.temaKey());
  const fieldOk = (): boolean => S.fieldReady(4);

  const startView = (): string => {
    // The button works with any question at all (a thin pool says so); the words are the shell's (entryCta).
    return entry(S, { game: 'mini', field: { min: 4 }, topics: { lifeOnly: true, count: k => mr.countGroups(poolOf(k)), unit: ['pergunta', 'perguntas'] }, start: () => api.act('go', undefined),
      status: () => ({ loading: M.file === undefined, missing: M.file === null, needTopic: !S.temaOn(), fieldShort: fieldShort(S, 4), n: mr.countGroups(poolNow()), play: mr.N_QUESTIONS, need: 1, names: S.temaNames(S.temaKey()), noun: ['pergunta', 'perguntas'] }) });
  };

  const glosses = (c: mr.Cand): string => c.item.palavras.length ? `<p class="mini-gl">${c.item.palavras.map(p => `<b>${esc(p.palavra)}</b>: ${esc(p.texto)}`).join(' · ')}</p>` : '';
  const askView = (): string => {
    const c = M.qs[M.ans.length], n = mr.N_QUESTIONS;
    return `<div class="scr mini">${bar('Rápido e simples', `${M.ans.length + 1} de ${n}`)}<div class="mc">
      <div class="q-top"><b>${M.ans.length + 1} de ${n}</b>${dots(n, M.ans.length, false)}</div>
      ${c.item.situacao ? `<p class="mini-sit">${esc(c.item.situacao)}</p>` : ''}
      <h2 class="mini-q">${esc(c.item.q)}</h2>${glosses(c)}
      <div class="mini-ans"><button class="btn primary" data-act="ans" data-arg="F">Sim</button><button class="btn" data-act="ans" data-arg="C">Não</button></div>
      <p class="mini-skip"><button class="link" data-act="ans" data-arg="skip">Não sei</button></p></div></div>`;
  };

  /**
   * This answer's result, «Duas filas» like every game (S.sides, owner pick 11-12-2026): «✓ Como tu» and «✕ Ao contrário» rows with the parties,
   * «propôs» on the author; no points on the card (they are on the end screen). «Não sei»: the same rows as «A favor» / «Contra».
   */
  const ptsLine = (a: A): string => {
    const skip = a.a === 'skip', m = skip ? a.cand.moves : flip(a.cand.moves, a.a === 'F');
    return S.sides(UNITS.map(u => { const v = m[u]; return { u, s: v === null || v === undefined ? null : v > 0 ? 'ok' as const : v < 0 ? 'no' as const : 'ab' as const, au: v !== null && v !== undefined && Math.abs(v) === mr.MINI_AUTHOR }; }), skip);
  };
  /** «Lei X · autor: Y · Não foi aprovado na 1.ª votação» (the shared line says «rejeitado na generalidade», which a reader does not know). */
  const resultOf = (law: Law): string => {
    const ap = law.num.startsWith('Proposta') ? 'aprovada' : 'aprovado';
    return `<b>${esc(law.auth)}</b> · <b>${law.res === 'Aprovado' ? ap : 'não ' + ap}</b>${S.glossBtn()}`;
  };
  const cardOf = (c: mr.Cand): string => {
    const rec = c.item.tipo === 'recomendacao';
    const tag = rec ? '<p class="mini-tag">Recomendação ao Governo · não é lei</p>' : '';
    if (rec && c.item.cartao) return `${tag}<div class="q-head pl"><p class="q-plain">${esc(c.item.cartao)}</p><details class="q-off"><summary>Título oficial <small>· resumido com IA</small></summary><p class="q-offt">«${esc(c.law.title.trim())}» <span class="q-num">${esc(c.law.num)}</span></p></details></div>`;
    return `${tag}${lawHead(c.law, 'card', true)}`;
  };
  /** Running read, from the third answer on: the three candidacies closest so far (ties kept, counts only, never «vota X»). The same ledger as the end screen. */
  const running = (): string => {
    const gs = given(); if (gs.length < 5) return '';
    const sc = scored(gs);
    const order = [...UNITS].filter(u => sc[u].pts !== null).sort((x, y) => pp.keyOf(sc[y]) - pp.keyOf(sc[x]) || UNITS.indexOf(x) - UNITS.indexOf(y));
    if (order.length < 2) return '';
    const cut = Math.max(1, sc[order[Math.min(2, order.length - 1)]].pts as number), top = order.filter(u => (sc[u].pts as number) >= cut).slice(0, 4);
    if (!top.length) return '';
    return `<p class="mini-run" role="status"><span class="muted">Até agora</span> ${top.map(u => `${chip(u)}<b>${esc(fmt(sc[u].pts as number))}</b>`).join(' ')}</p>`;
  };
  /** «Mais perto» (S.strip): the same ledger and order as the end screen, from the 3rd real answer. Not drawn (owner 11-12-2026): the
   * answer box («Como tu / Ao contrário») already names the parties after every answer. Kept for reuse. */
  const live = (): string => {
    const gs = given(), sc = scored(gs);
    return S.strip(UNITS.map(u => ({ u, v: sc[u].pts === null ? null : pp.keyOf(sc[u]) })), { on: gs.length >= 3 });
  };
  const fbView = (): string => {
    const a = M.ans[M.ans.length - 1], last = M.ans.length >= mr.N_QUESTIONS || !nextCand(true);
    const said = a.a === 'F' ? 'Sim' : a.a === 'C' ? 'Não' : 'Não sei';
    return `<div class="scr mini">${bar('Rápido e simples', `${M.ans.length} de ${mr.N_QUESTIONS}`)}<div class="mc">
      <div class="q-top"><b>${M.ans.length} de ${mr.N_QUESTIONS}</b>${dots(mr.N_QUESTIONS, M.ans.length - 1, true)}</div>
      <p class="mini-fbq">${esc(a.cand.item.q)} <b>${said}</b></p><p class="mini-res">${resultOf(a.cand.law)}</p>${ptsLine(a)}${S.OLD_BOARDS ? running() : ''}${cardOf(a.cand)}
      <button class="btn primary wide" data-act="next">${last ? 'Ver o resultado' : 'Próxima pergunta'}</button></div></div>`;
  };

  /** The next question to ask, or null: peek = true only tells whether there is one. */
  const nextCand = (peek = false): mr.Cand | null => {
    // «O mais importante» (owner 11-12-2026): the questions come from the themes still under their share (scoring.openRanks: 10 = 6 · 4 or 5 · 3 · 2);
    // a theme with nothing left to ask gives its share to the others.
    const t = S.temaOf(M.tk), k = t.life.length || t.std.length, rank = (c: mr.Cand): number => t.life.length ? t.life.findIndex(id => c.item.cards.includes(id)) : S.temaRank(M.tk)(c.law);
    const open = scoring.openRanks(mr.N_QUESTIONS, k, M.qs.map(rank)), share = k > 1 && open.length ? M.pool.filter(c => open.includes(rank(c))) : [];
    const c = (share.length ? mr.pickNext(share, M.qs, given(), UNITS, Math.random, S.SEEN) : null) ?? mr.pickNext(M.pool, M.qs, given(), UNITS, Math.random, S.SEEN);
    if (c && !peek) M.qs.push(c);
    return c;
  };

  const endView = (): string => {
    const gs = given(), sc = scored(gs);
    const order = [...UNITS].sort((x, y) => pp.keyOf(sc[y]) - pp.keyOf(sc[x]) || UNITS.indexOf(x) - UNITS.indexOf(y));
    const measured = order.filter(u => sc[u].pts !== null);
    if (!gs.length || !measured.length) {
      return `<div class="scr mini">${bar('Rápido e simples', 'resultado')}${endScreen({ sentence: '<p class="dec-k">Sem resultado</p><h2 style="font-size:28px">Respondeste «Não sei» a tudo</h2>', buttons: endButtons(null, 'restart') })}</div>${toast()}`;
    }
    // Ties are never split (owner rule): every party tied for 1st is named, and the proof rows take everyone tied with the 3rd.
    const top = measured.filter(u => (sc[measured[0]].pts as number) - (sc[u].pts as number) < scoring.TIE_FIT), max = Math.max(1, ...measured.map(u => Math.abs(sc[u].pts as number)));
    const count = (u: string) => {
      // A law it proposed and you answered «Não» is against you (−1,25), not «como tu» (playtest 14-12-2026 r3 check: it was counted as written,
      // and «autor» was added to «como tu»). `wrote` = proposed and with you; `wroteNo` = proposed and against you (still «autor» in the proof row).
      let wrote = 0, wroteNo = 0, with_ = 0, against = 0;
      for (const g of gs) { const m = flip(g.cand.moves, g.want)[u]; if (m === null || m === undefined) continue; if (m === mr.MINI_AUTHOR) wrote++; else if (m === -mr.MINI_AUTHOR) { wroteNo++; against++; } else if (m > 0) with_++; else if (m < 0) against++; }
      return { wrote, wroteNo, with_, against };
    };
    // Zero sits in the middle when any party is below it: a negative bar is drawn leftwards in red (−5 used to look like 0).
    const neg = measured.some(u => (sc[u].pts as number) < 0);
    // Each row says what its bar is made of, in words (playtest 14-12-2026 r3: «PS last with no reason», «only party letters, no score»).
    const counts = (u: string): string => { const c = count(u), ab = gs.filter(g => flip(g.cand.moves, g.want)[u] === 0).length;
      return `<small class="rk-c">${[`${c.with_ + c.wrote} como tu`, c.against ? `${c.against} ao contrário` : '', ab ? `${ab} ${ab === 1 ? 'abstenção' : 'abstenções'}` : ''].filter(Boolean).join(' · ')}</small>`; };
    const rows = order.map(u => { const p = sc[u].pts, w = p === null ? 0 : Math.round((neg ? 50 : 100) * Math.abs(p) / max); return `<li class="${top.includes(u) ? '' : 'out'}">${chip(u)}<span class="tr${neg ? ' two' : ''}"><span class="${p !== null && p < 0 ? 'ng' : ''}" style="width:${w}%"></span></span><span class="v">${p === null ? '—' : esc(fmt(p))}</span>${counts(u)}</li>`; });
    // «Não sei» answers are not counted: say so where the count is (playtest 14-12-2026 r4: «nestas 8 perguntas» after 10 answers).
    const sk = M.ans.filter(x => x.a === 'skip').length, skTxt = sk ? ` · ${sk} «Não sei» não ${sk === 1 ? 'conta' : 'contam'}` : '';
    // «As tuas respostas» (owner 16-12-2026): each answer and, on a tap, who voted like you, the other way, in between. Replaces «Porquê».
    const repRows = gs.map(g => S.repMoves(g.cand.item.q, g.want ? ['Sim', 'S'] : ['Não', 'N'], flip(g.cand.moves, g.want)));
    const skipped = M.ans.filter(x => x.a === 'skip').map(x => x.cand.item.q);
    // Signature moment: the answers (Sim, Não; «Não sei» stays put) pour into the party they add up to.
    const n = M.ans.length, drops = M.ans.map((x, k) => `<i class="${x.a === 'skip' ? 'sk' : x.a}" style="--dx:${Math.round(((n - 1) / 2 - k) * 24)}px;--k:${k}"></i>`).join('');
    S.ui.shareText = `Mais perto de mim nestas ${gs.length} perguntas${top.length > 1 ? ' (empate)' : ''}: ${top.map(u => nameOf(u)).join(', ')}.`;
    const lead = top.length === 1 ? count(top[0]) : null;
    const ahaMini = lead ? `<b>${esc(top[0])}</b>: como tu em <b>${lead.with_ + lead.wrote} de ${gs.length}</b>${lead.against ? ` · ao contrário em ${lead.against}` : ''}` : `Empate: ${list(top)}.`;
    const sigQ = S.sig('mini', 'sig-mn', `<span class="sig-k">As tuas ${n} respostas</span><span class="sig-ds">${drops}</span><span class="sig-o" style="background:linear-gradient(90deg, ${top.map((u, i) => `${S.colorOf(u)} ${Math.round(100 * i / top.length)}% ${Math.round(100 * (i + 1) / top.length)}%`).join(', ')})"></span>${S.sigWho(top)}`);
    return `<div class="scr mini">${bar('Rápido e simples', 'resultado')}${sigQ}${endScreen({
      last: S.lastTime('mini', top, M.qs.map(c => c.law)),
      sentence: `<p class="dec-k">Mais perto de ti nestas ${gs.length} perguntas${skTxt}${top.length > 1 ? ' · empate' : ''}</p><h2 style="font-size:28px">${top.length === 1 ? esc(nameOf(top[0]).replace(/ De /g, ' de ')) : list(top)}</h2>`,
      aha: ahaMini,
      picture: `<ol class="rank${S.SHOW_POINTS ? '' : ' np'}">${rows.join('')}</ol>`,
      report: S.report(repRows, skipped) + S.notRec,
      go: top,
      buttons: endButtons(null, 'restart'),
      rules: 'Como tu +1, abstenção 0, ao contrário −1, quem propôs a lei conta como qualquer voto; «Não sei» não conta. Em regra, um partido não propõe mais de 2 das 10 perguntas.'
    })}</div>${toast()}`;
  };

  const api: Game & { enter(): void } = {
    enter(): void {
      if (M.file !== undefined) return;
      S.track('start:mini');
      S.d.mini().then(f => { M.file = f; if (pend) take(); render(false); }, () => { M.file = null; render(false); });
    },
    ended: (): boolean => M.step === 'end',
    played: (): number => M.step === 'ask' || M.step === 'fb' ? M.ans.length : 0,
    /** A reload goes on at the question it was on (the pool is worked out again from the themes once the questions file is in). */
    save(): void { if (pend) return; S.saveGame('mini', M.step === 'ask' || M.step === 'fb' || M.step === 'end' ? { step: M.step, tk: M.tk, qs: M.qs, ans: M.ans } : null); },
    resume(): boolean {
      if (M.step !== 'start') return false;
      const s = S.loadGame<Saved>('mini'); if (!s || !Array.isArray(s.qs) || !Array.isArray(s.ans)) return false;
      pend = s; if (M.file) take();
      return true;
    },
    view(): string {
      if (M.step === 'start' || M.step === 'ask' || M.step === 'fb') S.sigArm('mini');
      return (M.step === 'start' ? startView() : M.step === 'ask' ? askView() : M.step === 'fb' ? fbView() : endView()) + (M.step === 'start' || M.step === 'ask' || M.step === 'fb' ? toast() : '');
    },
    act(a: string, arg: Arg): void {
      const before = M.step + M.ans.length;
      switch (a) {
        case 'go': {
          if (M.step !== 'start' || !M.file || !S.temaOn() || !fieldOk()) return;
          M.tk = S.temaKey(); M.pool = poolNow(); M.qs = []; M.ans = [];
          if (!nextCand()) return;
          M.step = 'ask';
          break;
        }
        case 'ans': {
          if (M.step !== 'ask') return;
          const c = M.qs[M.ans.length], v = arg === 'F' || arg === 'C' ? arg : 'skip';
          M.ans.push({ cand: c, a: v }); M.step = 'fb';
          break;
        }
        case 'next':
          if (M.step !== 'fb') return;
          if (M.ans.length >= mr.N_QUESTIONS || !nextCand()) {
            M.step = 'end';
            S.markSeen(M.qs.map(c => c.law.id));
            // Laws only: the voting record was built for laws (a resolution is left out until its page reads one, R16).
            record(M.ans.filter(x => x.a !== 'skip' && x.cand.item.tipo === 'lei').map(x => ({ law: x.cand.law, a: x.a as 'F' | 'C' })), 'mini');
          } else M.step = 'ask';
          break;
        case 'restart': M = fresh(M.file); break;
      }
      render(before !== M.step + M.ans.length);
    },
    after(): void { /* nothing to bind */ }
  };
  return api;
}

/** The life cards the picker offers (kept here so a test can read them). */
export const MINI_CARDS = VIDA.map(v => v.id);
