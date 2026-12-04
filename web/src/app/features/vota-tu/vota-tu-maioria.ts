import { Law } from './vota-tu-data';
import { Answered, Arg } from './vota-tu-types';
import { Game, Shared } from './vota-tu-shared';
import { createFunil } from './vota-tu-funil';
import { majorityHemicycle } from './hemicycle';
import * as mj from './maioria';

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
  const WANT: Record<mj.Want, string> = { F: 'Aprovar', C: 'Travar' };

  /* ---------- Start ---------- */
  function startView(): string {
    // Only laws of the chosen themes (S.temaHas): fewer than the agenda's floor and there is no game.
    // Laws of one debate (same theme, same day) count once: the deck never takes two of them (scoring.balancedDeck).
    const n = new Set(pool().filter(S.temaHas()).map(l => `${l.theme}|${l.date}`)).size, ok = n >= MIN_MARKS;
    const msg = !ok ? `Só ${n} ${n === 1 ? 'lei' : 'leis'} em ${S.temaNames(S.temaKey())}. Junta outro tema.` : n < N_CARDS ? `${n} leis em ${S.temaNames(S.temaKey())}.` : '';
    return `<div class="scr mj">${bar('Faz maioria', '', 'Jogos', false)}
      <div class="intro"><h1 class="mini-h">Faz maioria</h1><p>Escolhe o que queres <b>aprovar</b> e <b>travar</b>. Depois junta partidos até aos <b>${MAJ}</b> deputados.</p></div>
      ${S.importa({ optional: true, pool: pool() })}
      ${msg ? `<p class="mini-count" role="status">${msg}</p>` : ''}
      <button class="btn primary wide" data-act="go" ${ok ? '' : 'disabled'}>Ver a agenda</button>${ruleBox(RULE)}</div>`;
  }

  /* ---------- A tua agenda ---------- */
  function agendaView(): string {
    const n = Object.keys(M.want).length;
    const row = (l: Law) => {
      const w = M.want[l.id];
      return `<article class="mj-ag ${w ? 'on ' + w : ''}"><span class="lth">${themeLabel(l.theme)}</span>${lawHead(l, 'line')}
        <div class="mj-ab"><button type="button" class="ob ${w === 'F' ? 'on' : ''}" data-act="want" data-arg="${esc(l.id)}|F" aria-pressed="${w === 'F'}">Aprovar</button><button type="button" class="ob ${w === 'C' ? 'on' : ''}" data-act="want" data-arg="${esc(l.id)}|C" aria-pressed="${w === 'C'}">Travar</button></div></article>`;
    };
    return `<div class="scr mj">${bar('Faz maioria', '1 de 2 · A tua agenda')}
      <div class="intro"><h2>A tua agenda</h2><p>${NUM_WORD[M.cards.length] ?? M.cards.length} leis que o Parlamento votou, sem autor. Marca pelo menos ${MIN_MARKS}: o que queres que passe, e o que queres travar. As outras ficam de fora.</p></div>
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
    const why = !M.set.length ? '' : yours ? '' : (() => { const w = mj.inTheWay(UNITS, set, x.p); return w.length ? ` · ${x.p.want === 'F' ? 'não votou a favor' : 'votou a favor'}: ${w.map(esc).join(', ')}` : ` · faltam ${MAJ - f}`; })();
    return `<li class="mj-m ${M.set.length ? (yours ? 'yes' : 'no') : ''}"><span class="mj-w ${x.p.want}">${WANT[x.p.want]}</span><span class="mj-t">${esc(short(x.law))}</span>
      <span class="mj-bar" aria-hidden="true"><i ${anim('mj-' + x.law.id, { width: (100 * f / TOTAL).toFixed(1) + '%' })}></i><s style="left:${(100 * MAJ / TOTAL).toFixed(1)}%"></s></span>
      <span class="mj-r">${M.set.length ? `<b>${yours ? '✓' : '✕'} ${word}</b>` : ''} <span>${f} a favor${why}</span></span></li>`;
  }
  function buildView(): string {
    const ps = picks(), best = mj.bestOf(UNITS, ps.map(x => x.p), MAJ), met = M.set.length ? mj.metOf(UNITS, setOf(), ps.map(x => x.p), MAJ) : 0, ok = seats() >= MAJ;
    return `<div class="scr mj">${bar('Faz maioria', '2 de 2 · A tua maioria')}
      <div class="mj-grid"><div class="mj-l">
        <div class="mj-hemi">${hemi()}</div>${seatLine()}
        <p class="mj-ask">Toca nos partidos para os juntar à tua maioria.</p>${partyButtons()}</div>
      <div class="mj-rgt"><div class="mj-goal"><span>Objetivo</span><b>${met} de ${ps.length}</b><small>${ok ? '' : 'com maioria, '}o melhor possível é ${best.met} de ${ps.length}</small></div>
        <ol class="mj-ms">${ps.map(meter).join('')}</ol>
        <p class="small muted">Uma lei passa quando os partidos da tua maioria que votaram a favor somam ${MAJ} deputados ou mais.</p></div></div>
      <div class="mj-foot"><button class="btn primary wide" data-act="close" ${ok ? '' : 'disabled'}>${ok ? 'Fechar a maioria' : `Faltam ${MAJ - seats()} deputados`}</button></div></div>${toast()}`;
  }

  /* ---------- The end ---------- */
  function endView(): string {
    const ps = picks(), p = ps.map(x => x.p), set = setOf(), mine = ordered(M.set), n = seats();
    const met = mj.metOf(UNITS, set, p, MAJ), best = mj.bestOf(UNITS, p, MAJ), fewest = best.smallest[0]?.length ?? 0;
    const smallestSeats = best.smallest[0] ? mj.seatsOf(UNITS, new Set(best.smallest[0])) : 0;
    const isBest = met === best.met && mine.length <= fewest && n <= smallestSeats;
    const cmp = isBest ? `<p class="note mj-win">É a maioria mais pequena que consegue ${met} de ${ps.length}.</p>`
      : `<p class="note">${met < best.met ? `Dava para mais: <b>${best.met} de ${ps.length}</b>` : `O mesmo com menos ${mine.length > fewest ? 'partidos' : 'deputados'}`}, com ${best.smallest.map(s => `<b>${plus(s)}</b> (${mj.seatsOf(UNITS, new Set(s))})`).join(' ou ')}.</p>`;
    const needed = best.needed.length ? `<p class="note">Sem ${list(ordered(best.needed))}, nenhuma maioria chega a ${best.met} de ${ps.length}.</p>` : '';
    const why = ps.map(x => {
      const f = mj.forSeats(UNITS, set, x.p.pos), pass = f >= MAJ, yours = mj.goesYourWay(UNITS, set, x.p, MAJ), w = mj.inTheWay(UNITS, set, x.p);
      // The verdict first: a long law text is clamped, and the verdict must never be the part cut off.
      return `<div class="rl"><p class="mj-v ${yours ? 'yes' : 'no'}"><b class="mj-w ${x.p.want}">${WANT[x.p.want]}</b> <b>${yours ? '✓' : '✕'} ${pass ? 'Passava' : x.p.want === 'C' ? 'Ficava travada' : 'Não passava'}</b> · ${f} a favor${!yours && w.length ? ` · ${x.p.want === 'F' ? 'não votaram a favor' : 'votaram a favor'}: ${w.map(esc).join(', ')}` : ''}</p><span class="rl-t">«${esc(short(x.law))}»</span>
        ${posLine(x.law, mine)} <span class="small muted">Na vida real: ${x.law.res === 'Aprovado' ? 'aprovada' : 'rejeitada'} na generalidade.</span> ${srcOf(x.law)}</div>`;
    }).join('');
    const withYou = UNITS.map(u => ({ u: u.code, ...mj.withYou(u, p) })).filter(x => x.of).sort((a, b) => b.yes / b.of - a.yes / a.of || UNITS.findIndex(u => u.code === a.u) - UNITS.findIndex(u => u.code === b.u));
    const table = `<ol class="rank">${withYou.map(x => `<li class="${M.set.includes(x.u) ? '' : 'out'}">${chip(x.u)}<span class="tr"><span style="width:${Math.round(100 * x.yes / x.of)}%"></span></span><span class="v">${x.yes} de ${x.of}</span></li>`).join('')}</ol>`;
    const sigM = S.sig('cartas', 'sig-mj', `<span class="sig-k">A tua maioria</span><div class="mj-hemi sig-hemi">${majorityHemicycle(UNITS.map(u => ({ code: u.code, seats: u.seats, color: colorOf(u.code), on: set.has(u.code), fresh: set.has(u.code) })), '')}</div><span class="sig-w">Maioria</span><span class="sig-nm">${n} deputados · ${esc(mine.join(' + '))}</span>`, 3000);
    return `<div class="scr mj">${bar('Faz maioria', 'resultado')}${sigM}${endScreen({
      sentence: `<p class="dec-k">Com quem precisavas de governar</p><h2>${plus(mine)}</h2><p class="dec-next"><b>${n}</b> deputados · <b>${met} de ${ps.length}</b> leis da tua agenda seguiam o teu caminho.</p>${cmp}${needed}`,
      picture: `<div class="mj-hemi end">${majorityHemicycle(UNITS.map(u => ({ code: u.code, seats: u.seats, color: colorOf(u.code), on: set.has(u.code) })), `A tua maioria: ${plus(mine)}, ${n} deputados`)}</div>`,
      why: `${why}<p class="small muted">Cada partido, nas leis da tua agenda: quantas votou como querias (a cinzento, os que ficaram fora da tua maioria).</p>${table}`,
      buttons: endButtons({ act: 'toFunil', label: 'Jogar outro jogo: leva esta maioria a Linhas vermelhas' }, 'restart'),
      more: `${ruleBox(RULE)}${notRec}`
    })}</div>${toast()}`;
  }

  const RULE = `Faz maioria: até seis leis desta legislatura, nunca duas do mesmo debate (mesmo tema e mesmo dia), cujo destino depende da maioria que se forma (há uma maioria de ${MAJ} deputados que a aprova e outra que não), escolhidas pela regra dos outros jogos (alternam aprovadas e rejeitadas, um autor de cada vez, só dos teus temas, se os escolheres). Marcas pelo menos ${MIN_MARKS}: Aprovar ou Travar. Depois formas uma maioria com os partidos do Parlamento, com os deputados que têm hoje. Uma lei passa quando os partidos da tua maioria que votaram a favor na primeira votação somam ${MAJ} deputados ou mais; na AD, o PSD e o CDS-PP contam cada um pelo seu voto. Uma lei que querias aprovar segue o teu caminho se passa; uma que querias travar, se não passa. O objetivo é o melhor que alguma maioria consegue com a tua agenda; a mais pequena é a que o faz com menos partidos e, depois, menos deputados. Os votos e os lugares são os registados; não é uma previsão nem uma recomendação de voto.`;

  return {
    view(): string { if (M.step !== 'end') S.sigArm('cartas'); return M.step === 'start' ? startView() + toast() : M.step === 'agenda' ? agendaView() : M.step === 'build' ? buildView() : endView(); },
    act(a: string, arg: Arg): void {
      const before = M.step;
      if (M.step === 'start' && S.importaAct(a, arg)) { render(false); return; }
      switch (a) {
        case 'go': if (M.step === 'start') { const has = S.temaHas(), laws = pool().filter(has); if (new Set(laws.map(l => `${l.theme}|${l.date}`)).size < MIN_MARKS) return; M = fresh(); M.cards = S.balanced(laws, N_CARDS, has); S.markSeen(M.cards.map(l => l.id)); M.step = 'agenda'; } break;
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
}
