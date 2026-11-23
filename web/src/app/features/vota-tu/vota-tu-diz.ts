import { Arg } from './vota-tu-types';
import { Game, Shared } from './vota-tu-shared';
import { pontos } from './pontos';
import { THEME_SUBS, committeeCode } from '../../core/site/themes';
import { namesAuthorIn } from './plain-title';
import { candOfAuthors } from './candidaturas';
import { shown } from './scoring';
import * as dz from './ideias/ideias-scoring';

/*
 * Game · «Diz e faz · O palco» (Máscaras Fora plan §10, option A). The only game with two kinds of evidence, now a show. Ato 1, «Dizem»: up to sixteen duels of
 * programme quotes between two masked speakers (every candidacy in exactly four); you applaud one or none, «Importa-me muito» on at most three. Ato 2, «Fazem»:
 * the four masks you applauded most play up to twelve duels of bills (six each: every pair meets twice), the outcome stamped on both pages
 * after you choose. Then a bet («quem achas que é o mais perto?»), the masks fall one tap each (furthest first) with two bars, Diz and Faz, and the end
 * picture: the eight on one line, far to near, «tu» at the near end. Candidacies, never groups (AD once; the Government's bills count for it); the JPP has no
 * programme and does not play (said in «Regras»). The rules are pure functions in ideias/ideias-scoring.ts (tests: tools/test/ideias-*.test.mjs); the quotes are
 * programas/ideias-frases.json (tools/programas/game-cards.mjs), the bills data/ideias-atos.json. Progress is kept in this tab only (sessionStorage), never sent.
 */
export function createDiz(S: Shared): Game & { enter(): void } {
  const { esc, bar, toast, render, ruleBox, later, endScreen, dt, nameOf, colorOf, UNITS, UNITS_ALL, GROUPS_OF, CANDS, d, ui } = S;
  const KEY = 'relator.votaTu.ideias', VERSION = 6;
  const URL_GAME = 'https://relator.pt/vota-tu/diz-e-faz';
  const GREY = '#9AA59F', INK = '#1C2621';
  const OUTCOME: Record<dz.Act['outcome'], string> = { lei: 'Virou lei', rejeitada: 'Rejeitada', curso: 'Em curso' };
  const calm = (): boolean => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };

  /* ---------- Data: the quotes and the bills, fetched when the game opens ---------- */
  interface Cards { parties: { code: string; name: string; pages: number; url: string; title: string }[]; themes: { key: string; label: string; offered: boolean; min: number; playing?: number; sitsOut?: string[] }[]; pledges: dz.Pledge[] }
  let cards: Cards | null = null, acts: dz.Act[] = [], loading = false, failed = false;
  /** The app's own committee → sub-theme rule (core/site/themes.ts); null for a committee with no sub-theme. */
  const subOfCommittee = (name: string | null): string | null => THEME_SUBS.find(s => s.committees.includes(committeeCode(name) ?? ''))?.key ?? null;
  const named = (): { code: string; name: string }[] => [...d.parties, ...UNITS_ALL].map(p => ({ code: p, name: p === 'Governo' ? '' : d.names[p] ?? '' }));
  async function load(): Promise<void> {
    if (cards || loading) return;
    loading = true;
    const get = <T,>(u: string): Promise<T | null> => fetch(u).then(r => (r.ok ? r.json() as Promise<T> : null), () => null);
    const [c, atos] = await Promise.all([get<Cards>('programas/ideias-frases.json'), get<{ acts: dz.RawAct[] }>('data/ideias-atos.json')]);
    if (!c || !c.pledges?.length) { failed = true; loading = false; render(false); return; }
    const raw = atos?.acts ?? [], who = named();
    // The short text of every bill (resumos.json is already loaded by the page): its plain title, else a short summary, else a title that can be read as it is.
    const item = new Map<string, { cardText?: string; plainTitle?: string } | null>();
    await Promise.all(raw.map(r => d.resumo(r.id).then(x => { item.set(r.id, x); }, () => { item.set(r.id, null); })));
    const lead = (r: dz.RawAct): { text: string; ai: boolean } | null => {
      const it = item.get(r.id), ok = (t: string | undefined): string | null => (t && t.trim() && !namesAuthorIn(t, who, r.authors) ? t.trim() : null);
      const plain = ok(it?.plainTitle), card = ok(it?.cardText);
      if (plain) return { text: plain, ai: true };
      if (card && card.split(/\s+/).length <= 30) return { text: card, ai: true };
      return dz.readable(r.title) && !dz.unusableTitle(r.title) && !namesAuthorIn(r.title, who, r.authors) ? { text: r.title, ai: false } : null;
    };
    acts = dz.buildActs(raw, a => candOfAuthors(CANDS, a), subOfCommittee, lead);
    cards = c; loading = false;
    resume(); render(false);
  }

  /* ---------- State ---------- */
  type Step = 'capa' | 'diz' | 'faz' | 'aposta' | 'reveal' | 'fim';
  interface DState {
    step: Step; picked: string[]; seed: number; units: string[];
    /** The answers of the quote duels (a, b or none), and whether each was a «importa-me muito»; the bill duels' answers. */
    w: ('a' | 'b' | null)[]; wd: boolean[]; f: ('a' | 'b' | null)[];
    guess: string | null; k: number;
    /** The quotes and bills this tab has already been dealt when the game began: dealt last, so a second game is not the first again. */
    skip: string[];
    /** «Importa-me muito» armed for the duel on screen; a short lock while the speaker bows or the stamps land. */
    imp: boolean; lock: 'bow' | 'stamp' | null; bow: 'a' | 'b' | 'n' | null; curtain: boolean;
  }
  const fresh = (): DState => ({ step: 'capa', picked: [], seed: 1, units: [], w: [], wd: [], f: [], guess: null, k: 0, skip: [], imp: false, lock: null, bow: null, curtain: false });
  let D = fresh();
  let started = false;

  const hasProgramme = (u: string): boolean => !!cards?.parties.some(p => p.code === u) && (!CANDS.length || CANDS.find(c => c.code === u)?.programme === u);
  /** The candidacies in the game: the ones the reader plays with («Com quem jogas?») that have a programme (at least MIN_PLAYERS; otherwise all that have one). */
  const eligible = (): string[] => { const e = UNITS.filter(hasProgramme); return e.length >= dz.MIN_PLAYERS ? e : UNITS_ALL.filter(hasProgramme); };
  /** «Com quem jogas?» is ready: all, or at least MIN_PLAYERS of the chosen have a programme (the JPP has none and does not count). */
  const fieldOk = (): boolean => { const sel = S.fieldSel(); return !sel.length || sel.filter(hasProgramme).length >= dz.MIN_PLAYERS; };
  const offered = (): Cards['themes'] => (cards?.themes ?? []).filter(t => t.offered);
  const themeLabel = (k: string): string => cards?.themes.find(t => t.key === k)?.label ?? k;
  /** Rule D: theme → the candidacies too thin in it to play its duels (from the cards file). */
  const sits = (): dz.SitsOut => Object.fromEntries((cards?.themes ?? []).map(t => [t.key, t.sitsOut ?? []]));
  /** How many of the game's candidacies play a theme, and whether the reader can pick it (fewer than MIN_PLAYERS: no). */
  const playersIn = (t: string): number => dz.playersOf(eligible(), [t], sits()).length;
  const pickable = (t: string): boolean => playersIn(t) >= dz.MIN_PLAYERS;

  /* The deck and the scores are worked out from the seed and the answers, so a saved game comes back exactly as it was. */
  let memoK = '', memo: { duels: dz.Duel[]; order: string[]; out: string[] } = { duels: [], order: [], out: [] };
  function base(): { duels: dz.Duel[]; order: string[]; out: string[] } {
    const k = `${D.seed}|${D.picked.join()}|${D.units.join()}|${D.skip.length}`;
    if (k !== memoK && cards) {
      memoK = k;
      const skip = new Set(D.skip), all = dz.pickDuels(cards.pledges, D.units, D.picked, D.seed, sits()), fresh = dz.pickDuels(cards.pledges.filter(p => !skip.has(p.id)), D.units, D.picked, D.seed, sits());
      memo = { duels: fresh.duels.length >= all.duels.length ? fresh.duels : all.duels, order: dz.shuffled(D.units, dz.rng(D.seed + 1)), out: all.outOfGame };
    }
    return memo;
  }
  const duels = (): dz.Duel[] => base().duels;
  const order = (): string[] => base().order;
  /** The candidacies that played none of the reader's themes: they sat the whole game out. */
  const outAll = (): string[] => base().out;
  /** The reader's themes this candidacy sat out (thin in them), for the line «não jogou neste tema». */
  const satOut = (c: string): string[] => D.picked.filter(t => (sits()[t] ?? []).includes(c));
  /** «não jogou neste tema» (one theme) / «não jogou nos teus temas» (all of several) / «não jogou em Saúde» (some). Empty when it played them all. */
  const sat = (c: string): string => { const s = satOut(c); return !s.length ? '' : s.length === D.picked.length ? (D.picked.length === 1 ? 'não jogou neste tema' : 'não jogou nos teus temas') : `não jogou em ${dz.joinNames(s.map(themeLabel))}`; };
  /** A quote as the card shows it. A list item (`cont`) starts in lowercase, so the card shows it with a capital first letter, not with «…»: only the display changes, the stored words are the programme's. */
  const qt = (p: dz.Pledge): string => `«${esc(p.cont ? p.text.charAt(0).toLocaleUpperCase('pt-PT') + p.text.slice(1) : p.text)}»`;
  const maskOf = (c: string): number => order().indexOf(c) + 1;
  const wAnswers = (): (dz.Answer & { id: string })[] => duels().flatMap((du, i) => (i < D.w.length ? dz.duelAnswers(du, D.w[i], D.wd[i]) : []));
  const wScore = (): Record<string, dz.Score> => dz.tally(D.units, wAnswers());
  let finK = '', fin: string[] = [], fdeck: dz.FazDuel[] = [];
  function bills(): { fin: string[]; deck: dz.FazDuel[] } {
    const k = `${D.seed}|${D.picked.join()}|${D.units.join()}|${D.w.join()}|${D.wd.join()}|${D.skip.length}`;
    if (k !== finK) {
      finK = k; fin = dz.finalistsOf(D.units.filter(u => !outAll().includes(u)), wScore(), D.seed, D.units.length);
      const skip = new Set(D.skip), all = dz.fazDuels(fin, acts, D.picked, D.seed), fresh = dz.fazDuels(fin, acts.filter(a => !skip.has(a.id)), D.picked, D.seed);
      fdeck = fresh.length >= all.length ? fresh : all;
    }
    return { fin, deck: fdeck };
  }
  const finalists = (): string[] => bills().fin;
  const fazDeck = (): dz.FazDuel[] => bills().deck;
  const fAnswers = (): (dz.Answer & { id: string })[] => fazDeck().flatMap((du, i) => (i < D.f.length ? dz.duelAnswers(du, D.f[i], false) : []));
  const fScore = (): Record<string, dz.Score> => dz.tally(finalists(), fAnswers());
  const standing = (): dz.Standing[] => dz.standings(D.units, wScore(), fScore(), order());
  const sigOf = (): string => duels().map(x => x.id).join(',');

  /* ---------- Seen (this tab only, like the laws of the other games: wiped with «Apagar tudo») ---------- */
  const SEEN_KEY = 'relator.votaTu.dizSeen';
  // Its sentences keep this list; its laws also join the one list of every game (S.SEEN), and the laws the other games showed come last here too.
  // A bill here is keyed by its initiative (ideias-atos `id` = iniId); the shared list by the law's vote id: map both ways (round 2 of the panel: a teachers' bill seen in Caso aberto came back here).
  const lawOfIni = new Map(S.ALL.map(l => [l.iniId, l.id])), iniOfLaw = new Map(S.ALL.map(l => [l.id, l.iniId]));
  const sharedSeen = (): string[] => [...S.SEEN].map(id => iniOfLaw.get(id) ?? id);
  const seenIds = (): string[] => { try { const v = JSON.parse(sessionStorage.getItem(SEEN_KEY) ?? '[]') as unknown; return [...new Set([...(Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []), ...sharedSeen()])]; } catch { return sharedSeen(); } };
  const markSeen = (ids: string[]): void => { S.markSeen(ids.flatMap(id => lawOfIni.get(id) ?? [])); try { sessionStorage.setItem(SEEN_KEY, JSON.stringify([...new Set([...seenIds(), ...ids])].slice(-800))); } catch { /* blocked: kept for this visit only */ } };

  /* ---------- Save (this tab only) ---------- */
  function save(): void {
    try {
      if (D.step === 'capa' || D.step === 'fim') sessionStorage.removeItem(KEY);
      else sessionStorage.setItem(KEY, JSON.stringify({ v: VERSION, step: D.step, picked: D.picked, seed: D.seed, units: D.units, w: D.w, wd: D.wd, f: D.f, guess: D.guess, k: D.k, skip: D.skip, sig: sigOf() }));
    } catch { /* no storage: the game still runs */ }
  }
  /** A saved game that is still valid comes back; a finished one, another version or one whose duels changed (new data) is dropped. */
  function resume(): void {
    if (D.step !== 'capa' || started || !cards) return;
    try {
      const s = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as { v: number; step: Step; picked: string[]; seed: number; units: string[]; w: DState['w']; wd: boolean[]; f: DState['f']; guess: string | null; k: number; skip?: string[]; sig: string } | null;
      if (!s || s.v !== VERSION || !['diz', 'faz', 'aposta', 'reveal'].includes(s.step) || !Array.isArray(s.picked) || !s.picked.every(t => offered().some(o => o.key === t)) || !Array.isArray(s.units) || !s.units.every(hasProgramme)) { sessionStorage.removeItem(KEY); return; }
      const keep = D; D = { ...fresh(), step: s.step, picked: s.picked, seed: s.seed, units: s.units, w: s.w, wd: s.wd, f: s.f, guess: s.guess, k: s.k, skip: Array.isArray(s.skip) ? s.skip : [] };
      memoK = ''; finK = '';
      if (sigOf() !== s.sig || D.w.length > duels().length || D.f.length > fazDeck().length) { D = keep; memoK = ''; finK = ''; sessionStorage.removeItem(KEY); return; }
      started = true;
    } catch { /* unreadable: start fresh */ }
  }
  function start(): void {
    if (!cards || !D.picked.length || !fieldOk()) return;
    const units = eligible();
    D = { ...fresh(), step: 'diz', picked: D.picked, seed: Math.floor(Math.random() * 1e9), units, skip: seenIds() };
    memoK = ''; finK = ''; started = true;
    markSeen(duels().flatMap(x => [x.a.id, x.b.id]));
    S.track('start:diz'); save();
  }
  function toFaz(): void {
    D.step = fazDeck().length ? 'faz' : 'aposta'; D.curtain = D.step === 'faz'; D.lock = null; D.bow = null; D.imp = false;
    markSeen(fazDeck().flatMap(x => [x.a.id, x.b.id])); save();
  }
  function toReveal(): void { D.step = 'reveal'; D.k = 0; }

  /* ---------- Pictures ---------- */
  /** One of the explainer's Pontos as an inline SVG, with the number of its mask on a small tag under the chin (`label`): grey and nameless until the masks fall. */
  function face(o: { fill: string; r: number; mouth?: 'smile' | 'grin' | 'frown' | 'open'; hands?: 'up' | 'low'; label?: string; i?: number }): string {
    const r = o.r, w = Math.ceil(r * 2.7), h = Math.ceil(o.label ? r * 2.7 : r * 2.35), cx = w / 2, cy = r * 1.15, i = o.i ?? 0;
    const tag = o.label ? `<rect x="${(cx - r * .62).toFixed(1)}" y="${(cy + r * .78).toFixed(1)}" width="${(r * 1.24).toFixed(1)}" height="${(r * .72).toFixed(1)}" rx="${(r * .3).toFixed(1)}" fill="#fff" stroke="${INK}" stroke-width="${Math.max(1, r * .06).toFixed(1)}"/><text x="${cx}" y="${(cy + r * 1.3).toFixed(1)}" text-anchor="middle" font-size="${(r * .6).toFixed(1)}" font-weight="700" fill="${INK}" font-family="inherit">${esc(o.label)}</text>` : '';
    return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">${pontos({ cx, cy, r, fill: o.fill, mouth: o.mouth ?? 'smile', hands: o.hands, blink: 3.6 + (i % 4) * .7, delay: (i * .37) % 2 })}${tag}</svg>`;
  }
  /**
   * The game's own picture, the way the bracket is Às cegas' and the scoreboard is Cartas': every mask in one row, in mask order, two bars
   * over each, **Diz** solid (the quotes you applauded) and **Faz** hatched (the bills you wanted). It grows as you play (S.anim: the
   * bar glides from its last height), the voices on stage stand up, the others wait at half strength. Act 2 sends the four finalists on
   * and the rest step back; the masks fall on it one by one. Grey until a mask falls: colour is for who it is, never before.
   */
  function board(o: { on?: string[]; phase: 'diz' | 'faz' | 'rev'; shown?: string[]; fresh?: string | null; cut?: boolean }): string {
    const dz2 = wScore(), fz = fScore(), fin = finalists(), shown = new Set(o.shown ?? []), on = o.on ?? [];
    const cols = order(), dTop = Math.max(2, ...cols.map(c => dz2[c]?.s ?? 0)), fTop = Math.max(2, ...fin.map(c => fz[c]?.s ?? 0));
    const cheer = D.lock === 'bow' && D.bow !== null && D.bow !== 'n' ? duels()[D.w.length - 1]?.[D.bow]?.party : null;
    const gain = cheer ? (D.wd[D.wd.length - 1] ? 2 : 1) : 0;
    const col = (c: string, i: number): string => {
      const open = shown.has(c), colour = open ? colorOf(c) : NEUTRAL_BAR, out = o.phase === 'faz' && !fin.includes(c);
      const dh = Math.round(100 * (dz2[c]?.s ?? 0) / dTop), fh = fin.includes(c) ? Math.round(100 * (fz[c]?.s ?? 0) / fTop) : 0;
      const cls = [on.includes(c) ? 'now' : on.length ? 'wait' : '', out ? 'out' : '', open ? 'open' : '', o.fresh === c ? 'flip' : '', cheer === c ? 'cheer' : ''].filter(Boolean).join(' ');
      return `<div class="dz-bc ${cls}" style="--i:${i}"><span class="dz-bb">${cheer === c ? `<span class="plus">+${gain}</span>` : ''}<i class="d" ${S.anim('dzd' + c, { height: dh + '%', '--c': colour })}></i><i class="f ${fin.includes(c) || o.phase === 'diz' ? '' : 'none'}" ${S.anim('dzf' + c, { height: fh + '%', '--c': colour })}></i></span>
        <span class="dz-bf">${face({ fill: open ? colorOf(c) : GREY, r: 11, i, mouth: cheer === c ? 'grin' : on.includes(c) ? 'open' : 'smile', hands: cheer === c ? 'up' : undefined })}</span><b>${open ? esc(c) : maskOf(c)}</b></div>`;
    };
    const lbl = o.phase === 'rev' ? `${shown.size} de ${cols.length} máscaras caíram` : `${cols.length} vozes sem nome: o que aplaudiste e o que quiseste de cada uma`;
    return `<div class="dz-board ${o.phase} ${o.cut ? 'cut' : ''}" role="img" aria-label="${lbl}">${cols.map(col).join('')}</div>
      <p class="dz-bleg" aria-hidden="true"><span><i class="d"></i>Diz</span><span><i class="f"></i>Faz</span></p>`;
  }
  const NEUTRAL_BAR = '#8B958E';
  const dotsRow = (n: number, i: number): string => S.dots(n, Math.min(i, n - 1), false);

  /* ---------- Screens ---------- */
  function capa(): string {
    const ts = offered(), noProg = UNITS_ALL.filter(u => !hasProgramme(u));
    const n = eligible().length;
    // The cover picture: the masks in a row with their two empty bars, the board the game will fill.
    const pic = `<div class="dz-cover" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<span class="dz-bc" style="--i:${i}"><span class="dz-bb"><i class="d" style="height:${[30, 70, 45, 85, 20, 60, 40, 75, 50][i % 9]}%;--c:${NEUTRAL_BAR}"></i><i class="f" style="height:${[55, 25, 80, 35, 65, 15, 70, 30, 45][i % 9]}%;--c:${NEUTRAL_BAR}"></i></span><span class="dz-bf">${face({ fill: GREY, r: 11, i, mouth: i % 3 === 0 ? 'open' : 'smile' })}</span></span>`).join('')}</div>`;
    const tiles = ts.map(t => { const k = D.picked.indexOf(t.key), on = k >= 0;
      return `<button type="button" class="tile" data-act="dz-theme" data-arg="${esc(t.key)}" aria-pressed="${on}" ${pickable(t.key) && (on || D.picked.length < 3) ? '' : 'disabled'}><span class="tname">${on ? `<em class="tnum">${k + 1}</em>` : ''}${esc(t.label)}</span></button>`; }).join('');
    const sel = S.fieldSel(), noP = sel.filter(u => !hasProgramme(u)), withP = sel.length - noP.length;
    const choices = (dz.PHRASES_PER_PARTY * n) / 2 + (n > dz.FINALISTS ? n : (n * dz.FAZ_PER_FINALIST) / 2);
    const fieldNote = sel.length && withP < dz.MIN_PLAYERS ? `Com programa: ${withP}. Mais ${dz.MIN_PLAYERS - withP}, ou todos.` : noP.length ? `${esc(noProgramme(noP))} Não joga.` : '';
    return `<div class="scr dz">${pic}<div class="intro"><h2>O que dizem, e o que fazem?</h2>
      <p>${esc(numberWord(n))} vozes sem nome. Primeiro aplaudes o que escreveram nos programas; depois escolhes o que propuseram no Parlamento.</p></div>
      ${S.fieldPicker({ min: dz.MIN_PLAYERS, note: fieldNote })}
      <h2 class="vt-ask">O que queres mudar?</h2>
      <p class="choice-label">Escolhe até 3 temas <span class="tcount">${D.picked.length} de 3</span></p>
      <div class="tiles dz-themes" role="group" aria-label="Temas">${tiles}</div>
      ${ts.some(t => !pickable(t.key)) ? `<p class="small muted">Os temas esbatidos têm frases de menos de ${numberWord(dz.MIN_PLAYERS).toLowerCase()} das candidaturas: não dá para os jogar.</p>` : ''}${sitNote()}
      <div class="ready"><p><b>2 atos</b>, até ${choices} escolhas, cerca de ${Math.max(2, Math.round(choices * 0.3))} minutos. Fica só neste separador.</p><button type="button" class="btn primary wide" data-act="dz-start" ${D.picked.length && fieldOk() ? '' : 'disabled'}>Começar</button></div>
      ${noProg.length ? `<p class="small muted">${esc(noProgramme(noProg))}</p>` : ''}${S.notRec}${rules()}${verified()}</div>`;
  }
  /** On the cover: which candidacies will not play which of the picked themes, before the game starts. */
  const sitNote = (): string => { const l = D.picked.flatMap(t => { const o = dz.playersOf(eligible(), [t], {}).filter(c => (sits()[t] ?? []).includes(c)); return o.length ? [`${themeLabel(t)}: ${dz.joinNames(o)}`] : []; }); return l.length ? `<p class="small muted">Candidaturas com poucas frases num tema não jogam os duelos desse tema, e não perdem por isso. Neste jogo: ${esc(l.join('; '))}.</p>` : ''; };
  const numberWord = (n: number): string => ['Zero', 'Uma', 'Duas', 'Três', 'Quatro', 'Cinco', 'Seis', 'Sete', 'Oito', 'Nove', 'Dez'][n] ?? String(n);
  const noProgramme = (us: string[]): string => (us.length === 1 ? `O ${us[0]} não publicou um programa nacional em 2025.` : `${dz.joinNames(us)} não publicaram um programa nacional em 2025.`);
  const rules = (): string => ruleBox(`${dz.RULE_PALAVRAS} ${dz.RULE_ATOS} ${dz.RULE_ORDEM}`);
  const verified = (): string => `<p class="small muted dz-ver">Verificado a ${d.verified ? d.verified.split('-').reverse().join('/') : '—'}.</p>`;

  /** The head of a stage screen: which act, which duel, a line to say what to do. */
  /** The head of a round: the act as a kicker, its dots, and the question in the games' heading size (Às cegas' `.cg-h`). */
  const head = (act: string, i: number, n: number, line: string): string => `<div class="dz-head"><p class="cg-k">${act}</p>${n > 1 ? dotsRow(n, i) : ''}<h2 class="cg-h">${line}</h2></div>`;
  /** A masked voice's head on a card: its grey Ponto (it bows when chosen) and «Voz N». */
  const voice = (party: string, k: number, bow: boolean, extra: string): string =>
    `<span class="dz-who"><span class="dz-fig ${bow ? 'bow' : ''}">${face({ fill: GREY, r: 13, i: k, mouth: bow ? 'grin' : 'open', hands: bow ? 'up' : undefined })}</span><b>Voz ${maskOf(party)}</b>${extra}</span>`;

  function dizView(): string {
    const du = duels(), i = D.lock === 'bow' ? D.w.length - 1 : D.w.length, x = du[i];
    if (!x) return '<div class="scr dz"><p class="vt-loading">A preparar o palco…</p></div>';
    const speaker = (side: 'a' | 'b'): string => {
      const p = x[side], chosen = D.bow === side, other = D.bow !== null && D.bow !== side;
      return `<button type="button" class="prop dz-spk ${chosen ? 'pick' : ''} ${other ? 'dim' : ''}" data-act="dz-pick" data-arg="${side}" ${D.lock ? 'disabled' : ''}>
        ${voice(p.party, side === 'a' ? 0 : 1, chosen, '')}<span class="dz-q">${qt(p)}</span><small class="dz-pg">Programa de 2025 · pág. ${p.page}</small></button>`;
    };
    const used = D.wd.filter(Boolean).length, left = dz.MAX_IMPORTANT - used;
    return `<div class="scr dz">${board({ on: [x.a.party, x.b.party], phase: 'diz' })}
      ${head('Ato 1 · Dizem', i, du.length, i === 0 ? 'Duas vozes, sem nome. Qual aplaudes?' : 'Qual aplaudes?')}
      <p class="q-theme">${esc(themeLabel(x.theme))}</p>
      <div class="dz-duel">${speaker('a')}<span class="ou" aria-hidden="true">ou</span>${speaker('b')}</div>
      <div class="dz-opts">
        <button type="button" class="joker" data-act="dz-imp" aria-pressed="${D.imp}" ${D.lock || (!D.imp && left <= 0) ? 'disabled' : ''}>Importa-me muito (×2) <small>${used + (D.imp ? 1 : 0)} de ${dz.MAX_IMPORTANT}</small></button>
        <button type="button" class="link" data-act="dz-pick" data-arg="n" ${D.lock ? 'disabled' : ''}>Nenhuma das duas</button>
      </div></div>`;
  }

  function fazView(): string {
    const deck = fazDeck(), i = D.lock === 'stamp' ? D.f.length - 1 : D.f.length, x = deck[i];
    if (!x) return '<div class="scr dz"><p class="vt-loading">A preparar as propostas…</p></div>';
    const paper = (side: 'a' | 'b'): string => {
      const a = x[side], chosen = D.f[i] === side && D.lock === 'stamp', other = D.lock === 'stamp' && D.f[i] !== side && D.f[i] !== null, off = !D.picked.includes(a.theme);
      return `<button type="button" class="prop dz-paper ${chosen ? 'pick' : ''} ${other ? 'dim' : ''}" data-act="dz-fpick" data-arg="${side}" ${D.lock ? 'disabled' : ''}>
        ${voice(a.party, side === 'a' ? 0 : 1, chosen, `<small>Proposta · ${esc(dt(a.date))}</small>`)}
        <span class="dz-pl">${esc(a.lead)}</span>${a.ai ? '<small class="q-by">Resumido com IA</small>' : ''}${off ? '<small class="other">Outro tema: sobre o teu já não havia.</small>' : ''}
        ${D.lock === 'stamp' ? `<span class="dz-stamp ${a.outcome}">${OUTCOME[a.outcome]}</span>` : ''}</button>`;
    };
    const first = i === 0 && D.f.length === 0, nf = finalists().length, cut = nf < D.units.length;
    const cutLine = cut ? `As ${numberWord(nf).toLowerCase()} vozes que mais aplaudiste passam ao ato 2. As outras ficam à espera.` : `As ${numberWord(nf).toLowerCase()} vozes passam ao ato 2.`;
    return `<div class="scr dz">${board({ on: [x.a.party, x.b.party], phase: 'faz', cut: first && D.curtain && cut })}${first && D.curtain ? `<p class="dz-cut" role="status">${cutLine}</p>` : ''}
      ${head('Ato 2 · Fazem', i, deck.length, first ? 'Agora, o que propuseram no Parlamento. Qual preferias que passasse?' : 'Qual preferias que passasse?')}
      <p class="q-theme">${x.same ? esc(themeLabel(x.a.theme)) : 'Temas diferentes'}</p>
      <div class="dz-duel faz">${paper('a')}<span class="ou" aria-hidden="true">ou</span>${paper('b')}</div>
      <div class="dz-opts">${D.lock === 'stamp' ? '<button type="button" class="btn primary wide" data-act="dz-fnext">Seguinte</button>' : ''}<button type="button" class="link" data-act="dz-fpick" data-arg="n" ${D.lock ? 'disabled' : ''}>Nenhuma das duas</button></div></div>`;
  }

  function apostaView(): string {
    return `<div class="scr dz">${board({ phase: 'faz' })}
      ${head('A aposta', 0, 1, 'Antes de as máscaras caírem: quem achas que está mais perto de ti?')}
      <div class="guess dz-bet" role="group" aria-label="As candidaturas">${D.units.map(u => `<button type="button" data-act="dz-bet" data-arg="${esc(u)}"><b>${esc(u)}</b></button>`).join('')}</div>
      <p class="small muted">Uma só escolha. A seguir, as máscaras caem uma a uma.</p></div>`;
  }

  /** The two bars of a candidacy: «Diz» (the quotes you applauded) and «Faz» (the bills you wanted), each with its count, never a percentage on this few answers. */
  function bars(row: dz.Standing, finalist: boolean): string {
    const bar = (label: string, sc: dz.Score, c: string, none: string): string => {
      const x = shown(sc);
      return `<span class="dz-bl"><span>${label}</span><span class="dz-bt"><i style="--c:${c};width:${sc.m ? Math.max(4, Math.round(100 * sc.s / sc.m)) : 0}%"></i></span><b>${sc.m ? x.text : none}</b></span>`;
    };
    const sit = sat(row.code);
    return `${sit ? `<span class="dz-sit">${esc(sit)}</span>` : ''}${bar('Diz', row.diz, colorOf(row.code), sit && !row.diz.m ? sit : 'sem frases em jogo')}${bar('Faz', row.faz, colorOf(row.code), finalist ? 'sem propostas' : 'não chegou às propostas')}`;
  }
  function revealView(): string {
    const st = standing(), n = st.length, k = D.k, fallen = st.slice(0, k), fin = finalists();
    const rows = [...fallen].reverse().map((r, j) => `<li class="dz-fr ${j === 0 ? 'new' : ''}" style="--c:${colorOf(r.code)}"><span class="dz-fn">${face({ fill: colorOf(r.code), r: 9, i: j })}<b>${esc(r.code)}</b><small>${esc(nameOf(r.code))}</small><em>Voz ${maskOf(r.code)}</em></span>${bars(r, fin.includes(r.code))}</li>`).join('');
    return `<div class="scr dz">${board({ phase: 'rev', shown: fallen.map(r => r.code), fresh: fallen[k - 1]?.code ?? null })}
      ${head('As máscaras caem', k, n, k === 0 ? 'Da voz mais longe de ti à mais perto. Uma por toque.' : k < n - 1 ? 'Mais perto…' : 'A última: a mais perto de ti.')}
      <button type="button" class="btn primary wide dz-peel" data-act="dz-peel">${k === n - 1 ? 'Tirar a última máscara' : `Tirar a máscara ${k + 1} de ${n}`}</button>
      ${rows ? `<ul class="dz-falls">${rows}</ul>` : ''}</div>`;
  }

  /* The end */
  const placeOf = (c: string, st: dz.Standing[]): number => st.length - st.findIndex(r => r.code === c);
  function headline(st: dz.Standing[]): { near: string[]; h: string; text: string; flat: boolean } {
    const near = dz.closest(st);
    if (!near.length) return { near, h: 'Sem resultado', text: 'Não escolheste nenhuma frase nem proposta: o resultado diz pouco sobre ti.', flat: true };
    const top = st[st.length - 1], names = near.map(c => (GROUPS_OF(c).length > 1 ? `${c} (${nameOf(c)})` : c));
    // A near tie is said, not hidden behind one name (panel, 2026-11-23: L and PCP at 0.69 and 0.70, the screen named only PCP).
    const second = st[st.length - 2], close = near.length === 1 && !!second && top.all.pct !== null && second.all.pct !== null && top.all.pct - second.all.pct <= 3;
    const text = dz.closeSentence(top.diz, top.faz) + (close ? ` Por pouco: ${second.code} ficou quase igual.` : '');
    return { near, h: near.length > 2 ? `Empate entre ${near.length} candidaturas` : `O mais perto de ti: ${dz.joinNames(names)}`, text: (near.length > 1 ? `${dz.joinNames(near)} ficaram iguais. ${text}` : text) + (near.length === 1 && sat(near[0]) ? ` Ela ${sat(near[0])}: conta só o que jogou.` : ''), flat: false };
  }
  function betLine(st: dz.Standing[], near: string[]): string {
    if (!D.guess || !near.length) return '';
    const hit = dz.guessHit(D.guess, near);
    return hit ? `A tua aposta, ${D.guess}, estava certa.` : `A tua aposta, ${D.guess}, ficou em ${placeOf(D.guess, st)}.º lugar de ${st.length}.`;
  }
  const pdf = (code: string, page: number): string => { const u = cards?.parties.find(p => p.code === code)?.url ?? ''; return u.startsWith('https://') ? `${u}#page=${page}` : ''; };

  /** The picture of the game: the candidacies on one line from far to near, two bars each (Diz, Faz), and «tu» at the near end. */
  function picture(st: dz.Standing[]): string {
    const fin = finalists();
    const col = (r: dz.Standing, i: number): string => {
      const h = (x: dz.Score): number => (x.m ? Math.max(5, Math.round(100 * x.s / x.m)) : 0);
      return `<div class="dz-col ${fin.includes(r.code) ? '' : 'out'}" style="--c:${colorOf(r.code)};--i:${i}"><span class="dz-cb"><i class="d" style="height:${h(r.diz)}%"></i><i class="f ${r.faz.m ? '' : 'none'}" style="height:${h(r.faz)}%"></i></span>
        <span class="dz-cf">${face({ fill: colorOf(r.code), r: 11, mouth: i === st.length - 1 ? 'grin' : 'smile', hands: i === st.length - 1 ? 'up' : undefined, i })}</span><b>${esc(r.code)}</b><small>${r.diz.m ? shown(r.diz).text : outAll().includes(r.code) ? 'não jogou' : '—'}</small><small>${r.faz.m ? shown(r.faz).text : '—'}</small></div>`;
    };
    return `<section class="dz-pic" aria-label="As candidaturas da mais longe à mais perto de ti"><div class="dz-cols">${st.map(col).join('')}<div class="dz-col you"><span class="dz-cb"></span><span class="dz-cf">${face({ fill: '#4A524D', r: 12, mouth: 'grin', i: 9 })}</span><b>tu</b><small>&nbsp;</small><small>&nbsp;</small></div></div>
      <p class="dz-leg"><span><i class="d"></i> Diz: frases que aplaudiste</span><span><i class="f"></i> Faz: propostas que querias</span><span class="dz-way">longe ← → perto</span></p></section>`;
  }
  /** «Isto disse → isto propôs»: one quote you applauded beside its bills on the same theme. The link is the theme and nothing more. */
  function saidDid(code: string): string {
    const applauded = duels().flatMap((du, i) => { const c = D.w[i]; return c ? [{ p: du[c], double: D.wd[i] }] : []; });
    const r = dz.saidAndDid(code, applauded, acts, new Set(fazDeck().flatMap(x => [x.a.id, x.b.id])));
    if (!r) return `<section class="dz-sd"><h3>Isto disse → isto propôs</h3><p class="small muted">${esc(code)} não tem propostas sobre o tema de nenhuma das frases que aplaudiste.</p></section>`;
    const link = pdf(code, r.quote.page);
    return `<section class="dz-sd"><h3>Isto disse → isto propôs</h3><p class="small muted">No mesmo tema: <b>${esc(themeLabel(r.quote.theme))}</b>. ${esc(code)} escreveu e propôs, mas uma coisa não prova a outra.</p>
      <blockquote class="dz-say"><span>${qt(r.quote)}</span><small>Programa de 2025 · ${link ? `<a href="${esc(link)}" target="_blank" rel="noopener">pág. ${r.quote.page} ↗</a>` : `pág. ${r.quote.page}`}</small></blockquote>
      <ul class="dz-bills">${r.acts.map(a => `<li><span class="dz-bl2">${esc(a.lead)}${a.ai ? ' <small class="dz-ai">Escrito com IA</small>' : ''}</span><span class="dz-meta"><span class="dz-stamp s ${a.outcome}">${OUTCOME[a.outcome]}</span> ${esc(a.by === 'Governo' ? 'Proposta do Governo' : `Projeto de ${esc(a.by)}`)} · ${esc(dt(a.date))}${a.url && a.url.startsWith('https://') ? ` · <a href="${esc(a.url)}" target="_blank" rel="noopener">Ler a iniciativa ↗</a>` : ''}</span></li>`).join('')}</ul></section>`;
  }
  /** The candidacy that forms the Government, split by who signed what in the bills round: «do Governo n · do PSD n · do CDS-PP n». */
  function govSplit(): string {
    return S.UNITS_ALL.filter(u => GROUPS_OF(u).length > 1).map(u => {
      const mine = fazDeck().flatMap(x => [x.a, x.b]).filter(a => a.party === u);
      if (!mine.length) return '';
      const labels = ['Governo', ...GROUPS_OF(u)], count = (l: string): number => mine.filter(a => a.by === l).length, both = mine.filter(a => !labels.includes(a.by)).length;
      return `<p class="small"><b>${esc(u)}</b> nas propostas: ${labels.map(l => `${l === 'Governo' ? 'do Governo' : `do ${esc(l)}`} ${count(l)}`).join(' · ')}${both ? ` · em conjunto ${both}` : ''}.</p>`;
    }).join('');
  }
  function fimView(): string {
    const st = standing(), { near, h, text, flat } = headline(st), bet = betLine(st, near), top = st[st.length - 1];
    const applauded = [...st].reverse().map(r => ({ r, items: duels().flatMap((du, i) => { const c = D.w[i]; return c && du[c].party === r.code ? [du[c]] : []; }) })).filter(x => x.items.length);
    const sentence = `<p class="dec-k">Isto decidiu</p><h2>${esc(h)}</h2><p class="dec-next">${esc(text)}</p>${bet ? `<p class="dec-next">${esc(bet)}</p>` : ''}`;
    const why = `<p class="note">Cada candidatura entrou em ${dz.PHRASES_PER_PARTY} duelos de frases, e ${D.units.length > dz.FINALISTS ? 'todas jogaram 2 duelos de propostas' : `as ${D.units.length} que mais aplaudiste em ${dz.FAZ_PER_FINALIST} de propostas`}. Cada escolha vale um ponto (dois se marcaste «Importa-me muito»), por isso a contagem pode passar o número de duelos («5 de 5» em 4 duelos). São poucas respostas: vês contagens, não percentagens. Ordenámos por (pontos + 1) ÷ (pontos em jogo + 2), frases e propostas juntas.</p>
      <p class="note">As frases e as propostas só se ligam pelo tema: nada aqui diz que uma proposta cumpre uma frase.</p>${near.length ? `<p class="note">${esc(top.code)}: ${esc(shown(top.diz).text)} nas frases${top.faz.m ? ` e ${esc(shown(top.faz).text)} nas propostas` : ', sem propostas respondidas'}.</p>` : ''}`;
    const buttons = `<div class="endbtns"><button class="btn primary wide" data-act="dz-share">Partilhar o jogo</button><button class="btn wide" data-act="home">Jogar outro jogo</button><button class="btn wide" data-act="dz-again">Jogar outra vez</button></div>`;
    const noProg = UNITS_ALL.filter(u => !hasProgramme(u));
    const more = `${applauded.length ? `<details class="rule" data-keep="dz-agreed"><summary>As frases que aplaudiste</summary>${applauded.map(({ r, items }) => `<div class="dz-ag"><b style="color:${colorOf(r.code)}">${esc(r.code)}</b>${items.map(p => { const l = pdf(r.code, p.page); return `<p>${qt(p)} <small>${esc(themeLabel(p.theme))} · ${l ? `<a href="${esc(l)}" target="_blank" rel="noopener">pág. ${p.page} ↗</a>` : `pág. ${p.page}`}</small></p>`; }).join('')}</div>`).join('')}</details>` : ''}${govSplit()}${noProg.length ? `<p class="small muted">${esc(noProgramme(noProg))}</p>` : ''}${S.notRec}${rules()}${verified()}`;
    return `<div class="scr dz">${endScreen({ sentence, picture: picture(st) + (near.length ? saidDid(near[0]) : ''), why, buttons, more, cls: 'dz-end' })}</div>`;
  }

  /* ---------- Share ---------- */
  function shareLine(): string {
    const st = standing(), { near, h, text } = headline(st);
    return dz.shareText(`${h}. ${text}`, dz.guessHit(D.guess, near), URL_GAME);
  }
  async function share(): Promise<void> {
    const text = shareLine(), flash = (t: string): void => { ui.toast = t; render(false); later(() => { ui.toast = ''; S.scr.querySelector('.toast')?.remove(); }, 3200); };
    try {
      if (typeof navigator.share === 'function') { await navigator.share({ title: 'Diz e faz · Relator.pt', text }); return; }
      await navigator.clipboard.writeText(text); flash('Copiado: o resultado e a ligação para o jogo.');
    } catch (e) { if ((e as DOMException)?.name !== 'AbortError') flash('Não deu para partilhar.'); }
  }

  /* ---------- Taps ---------- */
  /** Applaud a quote (or none): the speaker bows, the audience cheers, then the next pair walks on. No «Seguinte». */
  function pickDiz(c: 'a' | 'b' | 'n'): void {
    if (D.lock || D.step !== 'diz' || D.w.length >= duels().length) return;
    const choice = c === 'n' ? null : c;
    D.w.push(choice); D.wd.push(choice !== null && D.imp); D.bow = c; D.lock = 'bow'; save(); render(false);
    later(() => { D.lock = null; D.bow = null; D.imp = false; if (D.w.length >= duels().length) { toFaz(); render(true); } else render(false); }, calm() ? 150 : 780);
  }
  /** Choose a bill (or none): the stamps land on both pages, then the next pair. */
  function pickFaz(c: 'a' | 'b' | 'n'): void {
    if (D.lock || D.step !== 'faz' || D.f.length >= fazDeck().length) return;
    D.f.push(c === 'n' ? null : c); D.lock = 'stamp'; D.curtain = false; save(); render(false);
    // The stamps stay until the reader taps «Seguinte» (panel round 2: the next pair walked on after 2 s, before the stamps were read).
  }
  function nextFaz(): void {
    if (D.lock !== 'stamp') return;
    D.lock = null; if (D.f.length >= fazDeck().length) { D.step = 'aposta'; save(); render(true); } else render(false);
  }
  function peel(): void {
    const n = D.units.length;
    if (D.k >= n) return;
    D.k++;
    if (D.k >= n) { D.step = 'fim'; S.track('finish:diz'); save(); render(true); } else { save(); render(false); }
  }

  return {
    /** Opens the game: loads its data and brings back a saved game of this tab. */
    enter(): void { void load(); resume(); },
    view(): string {
      const body = failed ? '<div class="scr dz"><p class="note">Não foi possível carregar as frases dos programas. Tenta outra vez mais tarde.</p></div>'
        : !cards ? '<div class="scr dz"><p class="vt-loading">A carregar…</p></div>'
          : D.step === 'capa' ? capa() : D.step === 'diz' ? dizView() : D.step === 'faz' ? fazView() : D.step === 'aposta' ? apostaView() : D.step === 'reveal' ? revealView() : fimView();
      const name = D.step === 'diz' ? `Ato 1 · ${Math.min(D.w.length + (D.lock ? 0 : 1), duels().length)} de ${duels().length}` : D.step === 'faz' ? `Ato 2 · ${Math.min(D.f.length + (D.lock ? 0 : 1), fazDeck().length)} de ${fazDeck().length}`
        : D.step === 'aposta' ? 'A aposta' : D.step === 'reveal' ? 'As máscaras' : D.step === 'fim' ? 'O resultado' : '';
      return bar('Diz e faz', name, 'Jogos', D.step !== 'capa') + body + toast();
    },
    act(a: string, arg: Arg): void {
      switch (a) {
        case 'dz-theme': { const k = String(arg); D.picked = D.picked.includes(k) ? D.picked.filter(x => x !== k) : D.picked.length < 3 ? [...D.picked, k] : D.picked; memoK = ''; finK = ''; render(false); return; }
        case 'dz-start': start(); render(true); return;
        case 'field': case 'field-all': if (D.step === 'capa' && S.fieldAct(a, arg)) { D.picked = D.picked.filter(pickable); memoK = ''; finK = ''; render(false); } return;
        case 'dz-imp': if (!D.lock && D.step === 'diz' && (D.imp || D.wd.filter(Boolean).length < dz.MAX_IMPORTANT)) { D.imp = !D.imp; render(false); } return;
        case 'dz-pick': pickDiz(String(arg) as 'a' | 'b' | 'n'); return;
        case 'dz-fpick': pickFaz(String(arg) as 'a' | 'b' | 'n'); return;
        case 'dz-fnext': nextFaz(); return;
        case 'dz-bet': if (D.step === 'aposta') { D.guess = String(arg); toReveal(); save(); render(true); } return;
        case 'dz-peel': if (D.step === 'reveal') peel(); return;
        case 'dz-share': S.track('share:diz'); void share(); return;
        case 'restart': case 'dz-again': { if (a === 'dz-again') S.track('again:diz'); const keep = D.picked; D = { ...fresh(), picked: a === 'dz-again' ? keep : [] }; memoK = ''; finK = ''; started = false; save(); render(true); return; }
      }
      render(false);
    },
    after(): void { /* nothing to bind: taps are plain buttons */ }
  } as Game & { enter(): void };
}
