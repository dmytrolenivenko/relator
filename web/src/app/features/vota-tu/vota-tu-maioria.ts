import { Law } from './vota-tu-data';
import { Answered, Arg } from './vota-tu-types';
import { Game, Shared } from './vota-tu-shared';
import { createFunil } from './vota-tu-funil';
import { majorityHemicycle } from './hemicycle';
import * as mj from './maioria';
import { entry } from './vota-tu-entry';

type Funil = ReturnType<typeof createFunil>;

/*
 * Game · «Maioria» (took Cartas' place and its door, ?jogo=cartas, on 2026-11-24, so every game has its own action: here, building).
 * Three steps. «A tua agenda»: six real laws whose fate depends on the majority (maioria.ts `decisive`); the reader marks at least three
 * «Aprovar» or «Travar». «A tua maioria»: the real chamber, 230 seats in the home chart's order; the reader adds and removes candidacies and
 * watches each law of the agenda pass or fall, against the best any majority could do («Objetivo»). The end: the reader's majority, the
 * smallest one that does as well, and who no majority can do without. The game's own question: «Com quem precisavas de governar?».
 * One rule (maioria.ts): a law passes when the members of your majority that voted for it hold 116 seats or more. The whole chamber plays,
 * whatever «Com quem jogas?» says: a majority is counted in seats. Rules are pure, in maioria.ts (tests: tools/test/vota-tu-maioria.test.mjs).
 */
export function createMaioria(S: Shared, funil: Funil): Game {
  const { esc, list, bar, toast, render, endScreen, endButtons, ruleBox, chip, colorOf, record, saveCad, go, anim, notRec, lawHead, themeLabel, srcOf, posLine } = S;
  type Step = 'start' | 'agenda' | 'build' | 'end';
  interface St { step: Step; cards: Law[]; want: Record<string, mj.Want>; set: string[]; fresh: string | null }
  const N_CARDS = 6, MIN_MARKS = 3;
  const NUM_WORD: Record<number, string> = { 3: 'Três', 4: 'Quatro', 5: 'Cinco', 6: 'Seis' };
  const fresh = (): St => ({ step: 'start', cards: [], want: {}, set: [], fresh: null });
  let M = fresh();

  /** The chamber as the rules count it: every candidacy with seats, in the data's order (the home chart's), its groups inside. */
  const UNITS: mj.Unit[] = S.UNITS_ALL.map(u => ({ code: u, seats: S.SEATS[u] ?? 0, groups: S.GROUPS_OF(u).map(g => ({ code: g, seats: S.SEATS[g] ?? 0 })) })).filter(u => u.seats > 0);
  const MAJ = mj.majorityOf(UNITS), TOTAL = UNITS.reduce((t, u) => t + u.seats, 0);
  const SETS = mj.majorities(UNITS, MAJ);
  /** Laws whose fate the majority decides, worked out once (a law every majority passes, or none, gives nothing to build). */
  let POOL: Law[] | null = null;
  const pool = (): Law[] => POOL ??= S.ALL.filter(l => mj.decisive(UNITS, l.pos, MAJ, SETS));

  const picks = (): { law: Law; p: mj.Pick }[] => M.cards.filter(l => M.want[l.id]).map(l => ({ law: l, p: { pos: l.pos, want: M.want[l.id] } }));
  const setOf = (): Set<string> => new Set(M.set);
  const seats = (): number => mj.seatsOf(UNITS, setOf());
  const ordered = (codes: readonly string[]): string[] => UNITS.map(u => u.code).filter(c => codes.includes(c));
  const plus = (codes: readonly string[]): string => ordered(codes).map(esc).join(' + ');
  /** A law's short line: its card text (or simple title), else the official title; the author may show here (the parties are on the table). */
  const short = (l: Law): string => S.cardLead(l, true) ?? l.title;
  /** Build and end screens: the plain title (4 to 12 words, resumos.json) once loaded, else the short line. Less to read under each bar. */
  const TITLES = new Map<string, string | null>();
  function loadTitles(laws: readonly Law[]): void {
    for (const l of laws) {
      if (TITLES.has(l.iniId)) continue;
      TITLES.set(l.iniId, null);
      S.d.resumo(l.iniId).then(r => { const t = r?.plainTitle?.trim(); if (t) { TITLES.set(l.iniId, t); if (M.step === 'build' || M.step === 'end') render(false); } }, () => undefined);
    }
  }
  const tiny = (l: Law): string => short(l);
  const WANT: Record<mj.Want, string> = { F: 'Aprovar', C: 'Travar' };

  /* ---------- Start ---------- */
  function startView(): string {
    // Only laws of the chosen themes (S.temaHas): fewer than the agenda's floor and there is no game.
    // Laws of one debate (same theme, same day) count once: the deck never takes two of them (scoring.balancedDeck).
    return entry(S, { game: 'cartas', lead: `Aprova, trava, junta ${MAJ} deputados.`, field: false, topics: { optional: true, pool: pool() }, start: () => api.act('go', undefined),
      status: () => ({ needTopic: false, fieldShort: 0, n: new Set(pool().filter(S.temaHas()).map(l => `${l.theme}|${l.date}`)).size, play: N_CARDS, need: MIN_MARKS, names: S.temaNames(S.temaKey()) }) });
  }

  /* ---------- A tua agenda ---------- */
  function agendaView(): string {
    const n = Object.keys(M.want).length;
    const row = (l: Law) => {
      const w = M.want[l.id];
      return `<article class="mj-ag ${w ? 'on ' + w : ''}"><span class="lth">${themeLabel(l.theme)}</span>${lawHead(l, 'line')}
        <div class="mj-ab"><button type="button" class="ob ${w === 'F' ? 'on' : ''}" data-act="want" data-arg="${esc(l.id)}|F" aria-pressed="${w === 'F'}">Aprovar</button><button type="button" class="ob ${w === 'C' ? 'on' : ''}" data-act="want" data-arg="${esc(l.id)}|C" aria-pressed="${w === 'C'}">Travar</button></div></article>`;
    };
    // «Mais perto» (S.strip): the agenda step only (step 2 is the reader's own build); the end screen's own measure, «a teu gosto» yes / of.
    const ps = picks().map(x => x.p);
    const live = S.strip(UNITS.map(u => { const w = mj.withYou(u, ps); return { u: u.code, v: w.of ? w.yes / w.of : null }; }), { on: n >= 3 });
    return `<div class="scr mj">${bar('Faz maioria', '1 de 2 · A tua agenda')}${live}
      <div class="intro"><h2>Aprovar ou travar?</h2></div>
      <div class="mj-ags">${M.cards.map(row).join('')}</div>
      <div class="mj-foot"><button class="btn primary wide" data-act="build" ${n >= MIN_MARKS ? '' : 'disabled'}>${n >= MIN_MARKS ? 'Formar a maioria' : `Marca mais ${MIN_MARKS - n}`}</button></div></div>${toast()}`;
  }

  /* ---------- A tua maioria ---------- */
  /** The real chamber, the reader's majority in colour, the newest member lighting up. */
  function hemi(): string {
    const set = setOf(), n = seats();
    return majorityHemicycle(UNITS.map(u => ({ code: u.code, seats: u.seats, color: colorOf(u.code), on: set.has(u.code), fresh: u.code === M.fresh })),
      `A tua maioria: ${n} de ${TOTAL} deputados`);
  }
  function seatLine(): string {
    const n = seats(), ok = n >= MAJ;
    return `<p class="mj-n ${ok ? 'ok' : ''}" role="status"><b>${n}</b> <span>de ${TOTAL} deputados</span> <em>${ok ? 'Tens maioria' : M.set.length ? `Faltam ${MAJ - n} para ${MAJ}` : `Precisas de ${MAJ}`}</em></p>`;
  }
  function partyButtons(): string {
    return `<div class="mj-ps" role="group" aria-label="Partidos">${UNITS.map(u => { const on = M.set.includes(u.code);
      return `<button type="button" class="mj-p ${on ? 'on' : ''}" style="--c:${colorOf(u.code)}" data-act="join" data-arg="${esc(u.code)}" aria-pressed="${on}"><i></i><b>${esc(u.code)}</b><small>${u.seats}</small></button>`; }).join('')}</div>`;
  }
  /** One law of the agenda: what you want, the deputies of your majority in favour against the 116 line, and whether it goes your way. */
  function meter(x: { law: Law; p: mj.Pick }): string {
    const set = setOf(), f = mj.forSeats(UNITS, set, x.p.pos), pass = f >= MAJ, yours = pass === (x.p.want === 'F');
    const word = pass ? 'Passa' : x.p.want === 'C' ? 'Travada' : 'Não passa';
    const why = !M.set.length ? '' : yours ? '' : (() => { const w = mj.inTheWay(UNITS, set, x.p); return w.length ? ` · não ajudou: ${w.map(esc).join(', ')}` : ` · faltam ${MAJ - f}`; })();
    return `<li class="mj-m ${M.set.length ? (yours ? 'yes' : 'no') : ''}"><span class="mj-w ${x.p.want}">${WANT[x.p.want]}</span><span class="mj-t">${esc(tiny(x.law))}</span>
      <span class="mj-bar" aria-hidden="true"><i ${anim('mj-' + x.law.id, { width: (100 * f / TOTAL).toFixed(1) + '%' })}></i><s style="left:${(100 * MAJ / TOTAL).toFixed(1)}%"></s></span>
      <span class="mj-r">${M.set.length ? `<b>${yours ? '✓' : '✕'} ${word}</b>` : ''} <span>${f} a favor${why}</span></span></li>`;
  }
  function buildView(): string {
    const ps = picks(), best = mj.bestOf(UNITS, ps.map(x => x.p), MAJ), met = M.set.length ? mj.metOf(UNITS, setOf(), ps.map(x => x.p), MAJ) : 0, ok = seats() >= MAJ;
    return `<div class="scr mj">${bar('Faz maioria', '2 de 2 · A tua maioria')}
      <div class="mj-grid"><div class="mj-l">
        <div class="mj-hemi">${hemi()}</div>${seatLine()}
        ${partyButtons()}</div>
      <div class="mj-rgt"><div class="mj-goal"><span>Leis a teu gosto</span><b>${met} de ${ps.length}</b><small>máx. ${best.met}</small></div>
        <p class="mj-two" role="status"><b>${M.set.length}</b> ${M.set.length === 1 ? 'partido' : 'partidos'} · mínimo <b>${best.smallest[0]?.length ?? 0}</b></p>
        <ol class="mj-ms">${ps.map(meter).join('')}</ol>
        <p class="small muted">Linha: ${MAJ} a favor.</p></div></div>
      <div class="mj-foot"><button class="btn primary wide" data-act="close" ${ok ? '' : 'disabled'}>${ok ? 'Fechar a maioria' : `Faltam ${MAJ - seats()} deputados`}</button></div></div>${toast()}`;
  }

  /* ---------- The end ---------- */
  function endView(): string {
    const ps = picks(), p = ps.map(x => x.p), set = setOf(), mine = ordered(M.set), n = seats();
    const met = mj.metOf(UNITS, set, p, MAJ), best = mj.bestOf(UNITS, p, MAJ), fewest = best.smallest[0]?.length ?? 0;
    const smallestSeats = best.smallest[0] ? mj.seatsOf(UNITS, new Set(best.smallest[0])) : 0;
    const isBest = met === best.met && mine.length <= fewest && n <= smallestSeats;
    // Jimmy's version (owner 10-12-2026, Q8): laws passed stays the result; the number of parties is a second number to beat. No coalition is named as «the» better one.
    const two = `<p class="note mj-two2"><b>${mine.length}</b> ${mine.length === 1 ? 'partido' : 'partidos'} · mínimo <b>${fewest}</b>${mine.length > fewest ? ' · Consegues com menos?' : ''}</p>`;
    const cmp = (isBest ? `<p class="note mj-win">✓ A maioria mais pequena para ${met} de ${ps.length}.</p>`
      : `<p class="note">${met < best.met ? `Máximo possível: <b>${best.met} de ${ps.length}</b>.` : `Dava com menos ${mine.length > fewest ? 'partidos' : 'deputados'}.`}</p>`) + two;
    S.ui.shareText = `Maioria com ${mine.length} ${mine.length === 1 ? 'partido' : 'partidos'}: ${met} de ${ps.length} leis a meu gosto.${mine.length > fewest ? ' Consegues com menos?' : ''}`;
    const needed = best.needed.length ? `<p class="note">Sem ${list(ordered(best.needed))} não há ${best.met} de ${ps.length}.</p>` : '';
    const why = ps.map(x => {
      const f = mj.forSeats(UNITS, set, x.p.pos), pass = f >= MAJ, yours = mj.goesYourWay(UNITS, set, x.p, MAJ), w = mj.inTheWay(UNITS, set, x.p);
      // The verdict first: a long law text is clamped, and the verdict must never be the part cut off.
      return `<div class="rl"><p class="mj-v ${yours ? 'yes' : 'no'}"><b class="mj-w ${x.p.want}">${WANT[x.p.want]}</b> <b>${yours ? '✓' : '✕'} ${pass ? (x.p.want === 'C' ? 'Não ficava travada' : 'Passava') : x.p.want === 'C' ? 'Ficava travada' : 'Não passava'}</b> · ${f} a favor${!yours && w.length ? ` · não ajudou: ${w.map(esc).join(', ')}` : ''}</p><span class="rl-t">${esc(tiny(x.law))}</span>
        ${posLine(x.law, mine)} <span class="small muted">Na vida real: ${x.law.res === 'Aprovado' ? 'aprovada' : 'rejeitada'}.</span> ${srcOf(x.law)}</div>`;
    }).join('');
    const withYou = UNITS.map(u => ({ u: u.code, ...mj.withYou(u, p) })).filter(x => x.of).sort((a, b) => b.yes / b.of - a.yes / a.of || UNITS.findIndex(u => u.code === a.u) - UNITS.findIndex(u => u.code === b.u));
    // Equal counts are a tie, shown as one (never broken on seats): the rows keep the site's order.
    const groups: { of: number; yes: number; us: string[] }[] = [];
    for (const x of withYou) { const g = groups.find(y => y.yes * x.of === x.yes * y.of); if (g) g.us.push(x.u); else groups.push({ of: x.of, yes: x.yes, us: [x.u] }); }
    const ties = groups.filter(g => g.us.length > 1);
    const table = `<ol class="rank">${withYou.map(x => `<li class="${M.set.includes(x.u) ? '' : 'out'}">${chip(x.u)}<span class="tr"><span style="width:${Math.round(100 * x.yes / x.of)}%"></span></span><span class="v">${x.yes} de ${x.of}</span></li>`).join('')}</ol>${ties.length ? '<p class="small muted">Empates: pela ordem do site.</p>' : ''}`;
    const sigM = S.sig('cartas', 'sig-mj', `<span class="sig-k">A tua maioria</span><div class="mj-hemi sig-hemi">${majorityHemicycle(UNITS.map(u => ({ code: u.code, seats: u.seats, color: colorOf(u.code), on: set.has(u.code), fresh: set.has(u.code) })), '')}</div><span class="sig-w">Maioria</span><span class="sig-nm">${n} deputados · ${esc(mine.join(' + '))}</span>`, 3000);
    return `<div class="scr mj">${bar('Faz maioria', 'resultado')}${sigM}${endScreen({
      sentence: `<p class="dec-k">Com quem precisavas de governar</p><h2>${plus(mine)}</h2>`,
      aha: `<b>${met} de ${ps.length}</b> leis a teu gosto · <b>${n}</b> deputados`,
      picture: `<div class="mj-hemi end">${majorityHemicycle(UNITS.map(u => ({ code: u.code, seats: u.seats, color: colorOf(u.code), on: set.has(u.code) })), `A tua maioria: ${plus(mine)}, ${n} deputados`)}</div>`,
      why: `${cmp}${needed}<p class="small muted">Votou como querias (cinzento: fora da maioria)</p>${table}`,
      go: ordered(mine),
      buttons: endButtons({ act: 'toFunil', label: 'Levar a Linhas vermelhas' }, 'restart'),
      more: `<h3 class="dos-t">Lei a lei</h3>${why}${notRec}`,
      rules: RULE
    })}</div>${toast()}`;
  }

  const RULE = `Faz maioria: até seis leis desta legislatura, nunca duas do mesmo debate (mesmo tema e mesmo dia), cujo destino depende da maioria que se forma (há uma maioria de ${MAJ} deputados que a aprova e outra que não), escolhidas pela regra dos outros jogos (alternam aprovadas e rejeitadas, um autor de cada vez, só dos teus temas, se os escolheres). Marcas pelo menos ${MIN_MARKS}: Aprovar ou Travar. Depois formas uma maioria com os partidos do Parlamento, com os deputados que têm hoje. Uma lei passa quando os partidos da tua maioria que votaram a favor na primeira votação somam ${MAJ} deputados ou mais; na AD, o PSD e o CDS-PP contam cada um pelo seu voto. Uma lei que querias aprovar segue o teu caminho se passa; uma que querias travar, se não passa. O objetivo é o melhor que alguma maioria consegue com a tua agenda; a mais pequena é a que o faz com menos partidos e, depois, menos deputados. Os votos e os lugares são os registados; não é uma previsão nem uma recomendação de voto.`;

  const api: Game = {
    played: (): number => M.step === 'agenda' ? Object.keys(M.want).length : M.step === 'build' ? Math.max(1, Object.keys(M.want).length) : 0,
    save(): void { S.saveGame('cartas', M.step === 'agenda' || M.step === 'build' || M.step === 'end' ? { ...M, fresh: null } : null); },
    resume(): boolean {
      if (M.step !== 'start') return false;
      const s = S.loadGame<St>('cartas'); if (!s || !Array.isArray(s.cards) || !s.cards.length) return false;
      M = { ...fresh(), ...s, fresh: null };
      return true;
    },
    view(): string { if (M.step !== 'end') S.sigArm('cartas'); if (M.step === 'build' || M.step === 'end') loadTitles(M.cards); return M.step === 'start' ? startView() + toast() : M.step === 'agenda' ? agendaView() : M.step === 'build' ? buildView() : endView(); },
    act(a: string, arg: Arg): void {
      const before = M.step;
      switch (a) {
        case 'go': if (M.step === 'start') { const has = S.temaHas(), laws = pool().filter(has); if (new Set(laws.map(l => `${l.theme}|${l.date}`)).size < MIN_MARKS) return; M = fresh(); M.cards = S.temaDeal(S.temaKey(), N_CARDS, (ok, m, taken) => S.balanced(laws.filter(l => ok(l) && !taken.some(t => t.theme === l.theme && t.date === l.date)), m, has)); /* «O mais importante» takes the biggest share; one debate still counts once */ S.markSeen(M.cards.map(l => l.id)); M.step = 'agenda'; } break;
        case 'want': {
          if (M.step !== 'agenda') return;
          const [id, w] = String(arg).split('|') as [string, mj.Want];
          if (M.want[id] === w) delete M.want[id]; else M.want[id] = w;
          break;
        }
        case 'build': if (M.step === 'agenda' && Object.keys(M.want).length >= MIN_MARKS) M.step = 'build'; break;
        case 'join': {
          if (M.step !== 'build') return;
          const u = String(arg);
          if (M.set.includes(u)) { M.set = M.set.filter(x => x !== u); M.fresh = null; } else { M.set = [...M.set, u]; M.fresh = u; }
          break;
        }
        case 'close': {
          if (M.step !== 'build' || seats() < MAJ) return;
          M.step = 'end';
          const ans: Answered[] = picks().map(x => ({ law: x.law, a: x.p.want }));
          record(ans, 'cartas');
          const mine = ordered(M.set);
          saveCad('cartas', `a tua maioria: ${mine.join(' + ')}`); saveCad('cartasP', mine);
          break;
        }
        case 'toFunil': {
          const ans: Answered[] = picks().map(x => ({ law: x.law, a: x.p.want }));
          funil.begin('cartas', { ans, q: M.cards.slice(), top: ordered(M.set) }, `Vêm da tua maioria: ${list(ordered(M.set))}.`);
          go('funil'); return;
        }
        case 'restart': M = fresh(); S.resetAnim(); break;
      }
      render(before !== M.step);
    },
    after(): void { M.fresh = null; }
  };
  return api;
}
