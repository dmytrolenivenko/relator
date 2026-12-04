import { Law } from './vota-tu-data';
import { Arg } from './vota-tu-types';
import { Game, Shared } from './vota-tu-shared';
import { VIDA } from './vida';
import * as pp from './percurso-pontos';
import { one } from './dossier';
import * as mr from './mini-rules';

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
    const pool = poolNow(), n = mr.countGroups(pool);
    let msg: string;
    if (M.file === undefined) msg = 'A carregar as perguntas…';
    else if (M.file === null) msg = 'As perguntas ainda não estão disponíveis.';
    else if (!S.temaOn()) msg = 'Escolhe pelo menos um tema.';
    else if (!fieldOk()) msg = 'Escolhe pelo menos 4 partidos, ou todos.';
    else if (n < mr.THIN) msg = `${n} ${n === 1 ? 'pergunta' : 'perguntas'} . Poucas: junta outro tema para teres ${mr.N_QUESTIONS}.`;
    else msg = `${n} perguntas para ti. Respondes a ${mr.N_QUESTIONS}.`;
    const ready = !!M.file && S.temaOn() > 0 && fieldOk() && n > 0;
    return `<div class="scr mini">${bar('Rápido e simples', '', 'Jogos', false)}
      <div class="intro"><h1 class="mini-h">10 perguntas sobre a tua vida</h1><p class="muted">Leis que o Parlamento votou. Sim, Não ou Não sei, e vês como votou cada partido.</p></div>
      ${S.fieldPicker({ min: 4 })}
      ${S.importa({ count: k => mr.countGroups(poolOf(k)), unit: ['pergunta', 'perguntas'] })}
      <p class="mini-count" role="status">${esc(msg)}</p>
      <button class="btn primary wide" data-act="go" ${ready ? '' : 'disabled'}>Começar</button></div>`;
  };

  const glosses = (c: mr.Cand): string => c.item.palavras.length ? `<p class="small muted mini-gl">${c.item.palavras.map(p => `<b>${esc(p.palavra)}</b>: ${esc(p.texto)}`).join(' · ')}</p>` : '';
  const askView = (): string => {
    const c = M.qs[M.ans.length], n = mr.N_QUESTIONS;
    return `<div class="scr mini">${bar('Rápido e simples', `${M.ans.length + 1} de ${n}`)}<div class="mc">
      <div class="q-top"><b>${M.ans.length + 1} de ${n}</b>${dots(n, M.ans.length, false)}</div>
      ${c.item.situacao ? `<p class="mini-sit">${esc(c.item.situacao)}</p>` : ''}
      <h2 class="mini-q">${esc(c.item.q)}</h2>${glosses(c)}
      <div class="mini-ans"><button class="btn primary" data-act="ans" data-arg="F">Sim</button><button class="btn" data-act="ans" data-arg="C">Não</button></div>
      <p class="mini-skip"><button class="link" data-act="ans" data-arg="skip">Não sei</button></p></div></div>`;
  };

  /** A verb in the singular for one candidacy, in the plural for several: «AD votou», «PS e BE votaram». */
  const verb = (us: string[], one_: string, many: string): string => us.length > 1 ? many : one_;
  /** «+2 Chega propôs isto · +1 AD votou como tu · −1 PS votou ao contrário»: the points of this one answer, grouped. «Não sei»: the same lines, no points. */
  const ptsLine = (a: A): string => {
    const skip = a.a === 'skip', m = skip ? a.cand.moves : flip(a.cand.moves, a.a === 'F');
    const rows = pp.groupMoves(m, UNITS).map(g => {
      const au = Math.abs(g.d) === mr.MINI_AUTHOR;
      if (skip) return `<li>${list(g.us)} <span class="muted">${au ? verb(g.us, 'propôs isto', 'propuseram isto') : g.d > 0 ? verb(g.us, 'votou a favor', 'votaram a favor') : g.d < 0 ? verb(g.us, 'votou contra', 'votaram contra') : verb(g.us, 'absteve-se', 'abstiveram-se')}</span></li>`;
      const how = au ? verb(g.us, 'propôs isto', 'propuseram isto') : g.d > 0 ? verb(g.us, 'votou como tu', 'votaram como tu') : g.d < 0 ? verb(g.us, 'votou ao contrário', 'votaram ao contrário') : verb(g.us, 'absteve-se', 'abstiveram-se');
      return `<li><b>${esc(pp.signed(g.d))}</b> ${list(g.us)} <span class="muted">${how}</span></li>`;
    });
    const none = UNITS.filter(u => m[u] === null);
    return `<ul class="mini-pts">${skip ? '<li class="muted">Sem pontos: «Não sei» não conta.</li>' : ''}${rows.join('')}${none.length ? `<li class="muted">${list(none)}: sem voto claro (não votou, ou dividiu-se)</li>` : ''}</ul>`;
  };
  /** «Lei X · autor: Y · Não foi aprovado na 1.ª votação» (the shared line says «rejeitado na generalidade», which a reader does not know). */
  const resultOf = (law: Law): string => {
    const ap = law.num.startsWith('Proposta') ? 'aprovada' : 'aprovado';
    return `${esc(law.num)} · autor: <b>${esc(law.auth)}</b> · <b>${law.res === 'Aprovado' ? ap : 'não foi ' + ap}</b> na 1.ª votação${S.glossBtn()}`;
  };
  const cardOf = (c: mr.Cand): string => {
    const rec = c.item.tipo === 'recomendacao';
    const tag = rec ? '<p class="mini-tag">Recomendação ao Governo · não é lei</p>' : '';
    if (rec && c.item.cartao) return `${tag}<div class="q-head pl"><p class="q-plain">${esc(c.item.cartao)}</p><p class="q-by">Resumido com IA</p><details class="q-off"><summary>Ver título original</summary><p class="q-offt">«${esc(c.law.title.trim())}» <span class="q-num">${esc(c.law.num)}</span></p></details></div><p class="small muted">${resultOf(c.law)}</p>`;
    return `${tag}${lawHead(c.law, 'card', true)}<p class="small muted">${resultOf(c.law)}</p>`;
  };
  const fbView = (): string => {
    const a = M.ans[M.ans.length - 1], last = M.ans.length >= mr.N_QUESTIONS || !nextCand(true);
    const said = a.a === 'F' ? 'Sim' : a.a === 'C' ? 'Não' : 'Não sei';
    return `<div class="scr mini">${bar('Rápido e simples', `${M.ans.length} de ${mr.N_QUESTIONS}`)}<div class="mc">
      <div class="q-top"><b>${M.ans.length} de ${mr.N_QUESTIONS}</b>${dots(mr.N_QUESTIONS, M.ans.length - 1, true)}</div>
      <p class="mini-fbq">${esc(a.cand.item.q)} <b>${said}</b></p>${ptsLine(a)}${cardOf(a.cand)}
      <button class="btn primary wide" data-act="next">${last ? 'Ver o resultado' : 'Próxima pergunta'}</button></div></div>`;
  };

  /** The next question to ask, or null: peek = true only tells whether there is one. */
  const nextCand = (peek = false): mr.Cand | null => {
    const c = mr.pickNext(M.pool, M.qs, given(), UNITS, Math.random);
    if (c && !peek) M.qs.push(c);
    return c;
  };

  const endView = (): string => {
    const gs = given(), sc = pp.ledger(gs.map(g => ({ proof: 'vota' as const, moves: flip(g.cand.moves, g.want) })), UNITS);
    const order = [...UNITS].sort((x, y) => pp.keyOf(sc[y]) - pp.keyOf(sc[x]) || UNITS.indexOf(x) - UNITS.indexOf(y));
    const measured = order.filter(u => sc[u].pts !== null);
    if (!gs.length || !measured.length) {
      return `<div class="scr mini">${bar('Rápido e simples', 'resultado')}${endScreen({ sentence: '<p class="dec-k">Sem resultado</p><h2 style="font-size:28px">Respondeste «Não sei» a tudo</h2>', buttons: endButtons({ act: 'home', label: 'Ver os jogos' }, 'restart') })}</div>${toast()}`;
    }
    const top = measured.filter(u => (sc[u].pts as number) === (sc[measured[0]].pts as number)).slice(0, 3), max = Math.max(1, ...measured.map(u => Math.abs(sc[u].pts as number)));
    const count = (u: string) => {
      let wrote = 0, with_ = 0, against = 0;
      for (const g of gs) { const m = flip(g.cand.moves, g.want)[u]; if (m === null || m === undefined) continue; if (Math.abs(m) === mr.MINI_AUTHOR) wrote++; else if (m > 0) with_++; else if (m < 0) against++; }
      return { wrote, with_, against };
    };
    const rows = order.map(u => { const p = sc[u].pts; return `<li class="${top.includes(u) ? '' : 'out'}">${chip(u)}<span class="tr"><span style="width:${p === null ? 0 : Math.max(0, Math.round(100 * p / max))}%"></span></span><span class="v">${p === null ? '—' : esc(pp.signed(p))}</span></li>`; });
    const noWrite = measured.filter(u => count(u).wrote === 0);
    const hasRec = gs.some(g => g.cand.item.tipo === 'recomendacao');
    const proofs = measured.slice(0, 3).map(u => { const c = count(u); return `<p><b>${esc(u)}</b>: ${c.wrote ? `propôs ${c.wrote}` : 'não propôs nenhuma'} · votou como tu em ${c.with_} · ao contrário em ${c.against}</p>`; }).join('');
    const why = `${proofs}${noWrite.length ? `<p class="note">${list(noWrite)} ${verb(noWrite, 'não propôs nenhuma', 'não propuseram nenhuma')} destas perguntas: só ${noWrite.length > 1 ? 'contam' : 'conta'} pelos votos.</p>` : ''}${hasRec ? '<p class="note">Algumas perguntas eram recomendações ao Governo. Quase só a oposição as apresenta, por isso o partido do Governo soma sobretudo pelos votos.</p>' : ''}`;
    // Signature moment: the answers (Sim, Não; «Não sei» stays put) pour into the party they add up to.
    const n = M.ans.length, drops = M.ans.map((x, k) => `<i class="${x.a === 'skip' ? 'sk' : x.a}" style="--dx:${Math.round(((n - 1) / 2 - k) * 24)}px;--k:${k}"></i>`).join('');
    const sigQ = S.sig('mini', 'sig-mn', `<span class="sig-k">As tuas ${n} respostas</span><span class="sig-ds">${drops}</span><span class="sig-o" style="background:linear-gradient(90deg, ${top.map((u, i) => `${S.colorOf(u)} ${Math.round(100 * i / top.length)}% ${Math.round(100 * (i + 1) / top.length)}%`).join(', ')})"></span>${S.sigWho(top)}`);
    return `<div class="scr mini">${bar('Rápido e simples', 'resultado')}${sigQ}${endScreen({
      sentence: `<p class="dec-k">Isto decidiu</p><h2 style="font-size:28px">${top.length === 1 ? esc(nameOf(top[0]).replace(/ De /g, ' de ')) : list(top)}</h2><p class="dec-next">Somaram mais pontos com as ${gs.length} perguntas a que respondeste Sim ou Não. Não é uma recomendação de voto.</p>`,
      picture: `<ol class="rank">${rows.join('')}</ol>`,
      why,
      buttons: endButtons({ act: 'home', label: 'Ver os jogos' }, 'restart'),
      more: ruleBox('Os pontos desta pergunta: o partido que propôs a lei conta 2 (votou a favor e escreveu-a); cada outro partido conta 1 se votou como tu, 0 se se absteve, −1 se votou ao contrário. «Não sei» não conta. Em regra, um partido não propõe mais de 2 das 10 perguntas.')
    })}</div>${toast()}`;
  };

  return {
    enter(): void {
      if (M.file !== undefined) return;
      S.track('start:mini');
      S.d.mini().then(f => { M.file = f; render(false); }, () => { M.file = null; render(false); });
    },
    view(): string {
      if (M.step === 'start' || M.step === 'ask' || M.step === 'fb') S.sigArm('mini');
      return (M.step === 'start' ? startView() : M.step === 'ask' ? askView() : M.step === 'fb' ? fbView() : endView()) + (M.step === 'start' || M.step === 'ask' || M.step === 'fb' ? toast() : '');
    },
    act(a: string, arg: Arg): void {
      const before = M.step + M.ans.length;
      if (M.step === 'start' && (a === 'field' || a === 'field-all')) { S.fieldAct(a, arg); render(false); return; }
      switch (a) {
        case 'tm-life': case 'tm-std': case 'tm-mode': case 'tm-clear': if (M.step === 'start') S.importaAct(a, arg); break;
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
}

/** The life cards the picker offers (kept here so a test can read them). */
export const MINI_CARDS = VIDA.map(v => v.id);
