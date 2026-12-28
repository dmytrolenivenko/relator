import { dateNum } from '../../core/format';
import { Position } from '../../core/models/vote.models';
import { pontos, phoneShape } from './pontos';
import { partyColor } from '../../core/site/party-colors';
import { THEMES as SITE_THEMES, ThemeFilter, ThemeKey, committeeCode, matchesCommittee, readThemeFilter, subColor, subsOf, themeFilterLabel, themeFilterOn } from '../../core/site/themes';
import type { ResumoItem } from '../../core/models/resumos.models';
import { DeputyLite, Law, LawText, POOL_SCOPE, VotaTuData } from './vota-tu-data';
import type { ExplicacaoItem } from '../../core/models/explicacoes.models';
import * as scoring from './scoring';
import { VIDA, MAX_VIDA, lifeOfLaw, cardsOfTitle, toggleLife, picksOfLife } from './vida';
import { namesAuthorIn, titleToShow } from './plain-title';
import { Ans, Answered, Arg, Cad, FollowSink, GameId, RegistoSink, RepRow, Score, has } from './vota-tu-types';
import { authorUnits, signed } from './percurso-pontos';
import { familiesOf, similarIndex } from './familias';
import { tapField } from './field-pick';
import { NEUTRAL, imanPic, maioriaPic } from './game-pics';
import { explainHtml } from './jargon';

/*
 * What the hub and the three games share: the data, the scoring, the picking rules, the small view helpers (all text
 * goes through esc()), the swipe card, the caderneta kept in this browser, and render/go (supplied by the shell).
 * Created once per mount; each game receives it as `S`.
 */
export function createShared(scr: HTMLElement, d: VotaTuData, track: (g: string) => void = () => { /* no counting */ }, sink?: RegistoSink, follows?: FollowSink) {
  /** The reader's answers go to the voting record (not "não sei"); the party positions travel with them so the seat can be worked out later from the record alone. */
  /* The laws SHOWN in this browser by any game (localStorage since 16-12-2026, owner: «same game or another game, new laws»; it was this tab only; wiped with
     «O meu registo» › Apagar tudo): every game deals them last, so no law comes back until the unseen ones run out, today or next week. */
  /* Before: the laws shown in this tab by any game: every game deals them last, so no law comes twice in one sitting.
     One list for every game (panel, 2026-11-23: Às cegas, Diz e faz and the retired Caso aberto kept their own and the same law came back in 3 games). */
  const SEEN_KEY = 'relator.votaTu.seen';
  const SEEN = new Set<string>();
  // The tab's old list (sessionStorage) joins the kept one once.
  for (const store of [() => localStorage, () => sessionStorage]) { try { for (const id of JSON.parse(store().getItem(SEEN_KEY) ?? '[]') as unknown[]) if (typeof id === 'string') SEEN.add(id); } catch { /* blocked or unreadable: nothing seen */ } }
  /** Showing a law also marks the laws on its subject (familias.similarIndex: 3 shared meaningful words, any day) as seen: «seen» means the subject, so the rent freeze does not come back as another party's bill. */
  const markSeen = (ids: string[]): void => { for (const id of ids) { SEEN.add(id); for (const o of similarTo(id)) SEEN.add(o); } try { localStorage.setItem(SEEN_KEY, JSON.stringify([...SEEN])); sessionStorage.removeItem(SEEN_KEY); } catch { /* blocked: kept for this visit only */ } };
  const record = (answers: Answered[], via: string): void => {
    markSeen(answers.map(x => x.law.id));
    const items = answers.filter(x => x.a !== 'skip').map(x => ({ id: x.law.id, a: x.a as string, pos: Object.fromEntries(PARTIES.map(p => [p, x.law.pos[p] ?? null])) }));
    if (items.length) sink?.record(items, via);
  };
  const PARTIES = d.parties;
  /** What the games rank and give places to: one unit per candidacy (AD once), not per group. `PARTIES` stays the groups: evidence (a vote) is by group, places are by candidacy. */
  const UNITS_ALL: string[] = d.units?.length ? [...d.units] : [...d.parties];
  const GROUPS_OF = (u: string): string[] => d.unitGroups?.[u] ?? [u];
  /** Who the reader chose to compare («Quem queres comparar?»): all by default, at least 2. Kept for this tab only. UNITS is changed in place so every game sees it. */
  const FIELD_KEY = 'relator.votaTu.campo';
  /** The unit a saved code belongs to (an older caderneta kept groups: PSD and CDS-PP both read as AD). */
  const unitOf = (c: string): string => UNITS_ALL.find(u => u === c || GROUPS_OF(u).includes(c)) ?? c;
  /** The candidacy that forms the Government (candidaturas.json), or null without the file. A Government bill counts for it. */
  const GOV_UNIT: string | null = d.cands?.find(c => c.government)?.code ?? null;
  const UNITS: string[] = [...UNITS_ALL];
  const applyField = (codes: string[] | null): void => { const ok = codes?.filter(c => UNITS_ALL.includes(c)) ?? []; UNITS.length = 0; UNITS.push(...(ok.length >= 2 ? UNITS_ALL.filter(u => ok.includes(u)) : UNITS_ALL)); };
  try { const raw = JSON.parse(sessionStorage.getItem(FIELD_KEY) ?? 'null') as unknown; if (Array.isArray(raw)) applyField(raw.filter((x): x is string => typeof x === 'string')); } catch { /* blocked or unreadable: everyone */ }
  const setField = (codes: string[] | null): void => { applyField(codes); try { if (UNITS.length === UNITS_ALL.length) sessionStorage.removeItem(FIELD_KEY); else sessionStorage.setItem(FIELD_KEY, JSON.stringify(UNITS)); } catch { /* blocked: kept for this visit only */ } };
  const fieldIsAll = (): boolean => UNITS.length === UNITS_ALL.length;
  const nameOf = (p: string): string => p === 'Governo' ? 'Governo' : d.names[p] ?? p;
  const colorOf = (p: string): string => partyColor(p);
  const SEATS = d.seats;
  const POS_SHORT: Record<string, string> = { F: 'a favor', A: 'abstenção', C: 'contra', X: 'ausente', M: 'em mais de uma coluna', none: 'não consta' };
  const posKey = (v: Position | null | undefined): string => v ?? 'none';
  const THEMES = d.themes;
  const ALL = d.all;
  const FAMS = ALL.map(l => ({ id: l.id, title: l.title, theme: l.theme, date: l.date }));
  const similarTo = similarIndex(FAMS), FAM = familiesOf(FAMS);
  /** Two different laws on one subject: the same committee and day with shared words (a family), or three shared meaningful words on any day (familias.ts). A game never deals two such laws side by side. */
  const sameSubject = (a: Law, b: Law): boolean => a.id !== b.id && (FAM.get(a.id) === FAM.get(b.id) || similarTo(a.id).includes(b.id));
  const themeOf = (id: string) => THEMES.find(t => t.id === id);
  /*
   * What the player chooses: the site's six themes, or one sub-theme (docs/design.md §4.4, §6.6), as a pick key: 'social' or
   * 'social:saude'. A law belongs to a pick through its committee (its name in votes.json → code → sub-theme); a law of a
   * committee with no theme belongs to none and only ever comes in as "de outro tema".
   */
  const CODE = new Map(THEMES.map(t => [t.id, committeeCode(t.name)]));
  const pickFilter = (pick: string): ThemeFilter => { const [t, s] = pick.split(':'); return readThemeFilter(t, s ?? null); };
  const inPick = (pick: string, l: Law): boolean => { const f = pickFilter(pick); return themeFilterOn(f) && matchesCommittee(CODE.get(l.theme), f); };
  const inPicks = (picks: string[], l: Law): boolean => picks.some(p => inPick(p, l));
  const pickLabel = (pick: string): string => themeFilterLabel(pickFilter(pick))?.label ?? '';
  const pickColor = (pick: string): string => themeFilterLabel(pickFilter(pick))?.color ?? '';
  /** The six themes, each with its laws in the pool and its sub-themes (only for a theme that has more than one). */
  const PICKS = SITE_THEMES.map(t => ({
    key: t.key as string, label: t.label, color: t.color, count: ALL.filter(l => inPick(t.key, l)).length,
    subs: subsOf(t.key).length > 1 ? subsOf(t.key).map(s => ({ key: `${t.key}:${s.key}`, label: s.label, color: subColor(s), count: ALL.filter(l => inPick(`${t.key}:${s.key}`, l)).length })) : []
  }));
  /** A link's theme (?tema=&sub=, or an old committee: ?tema=<committee id, code or name>, ?comissao=<code>) as a pick key. */
  const pickOf = (tema: string | null, sub: string | null, comissao: string | null): string | null => {
    const f = readThemeFilter(THEMES.find(t => t.id === tema)?.name ?? tema, sub, comissao);
    return f.theme ? f.theme + (f.sub && subsOf(f.theme).length > 1 ? ':' + f.sub : '') : null;
  };
  const byDate = (a: Law, b: Law): number => b.date.localeCompare(a.date) || b.id.localeCompare(a.id);
  const now = new Date();
  const TODAY = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

  /* Round 1 of the Funil is blind: neutral colours, no names, shuffled each game (party colours are recognisable, and red means "contra"). */
  const shuffled = <T>(a: T[]): T[] => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  /** The colour of every masked dot: ONE colour for all. A palette, even shuffled, let readers guess a party by its colour (yellow, dark green…); a masked dot is told apart by its number. */
  const MASKED = '#8FB9A1';
  const neutralMap = (): Record<string, string> => Object.fromEntries([...new Set([...PARTIES, ...UNITS_ALL])].map(p => [p, MASKED]));

  /** "A dois": two grey dots (the explainer's citizens, never a party colour) and a card that goes from one to the other. */
  /** The A dois card: two Pontos citizens pass a phone back and forth (CSS motion only; it is a picture, not a screen). */
  const twoPic = (): string => `<span class="pic pic-two" aria-hidden="true"><svg viewBox="0 0 300 150" preserveAspectRatio="xMidYMid meet">${pontos({ cx: 92, cy: 76, r: 36, fill: '#C3BAA8' })}${pontos({ cx: 208, cy: 76, r: 36, fill: '#B5ADA5' })}<g transform="translate(126 86)"><g class="pp-fly">${phoneShape(1.3)}</g></g></svg></span>`;

  const timers: number[] = [];
  const later = (fn: () => void, ms: number): void => { timers.push(window.setTimeout(fn, ms)); };
  const POOL_RULE = 'Como se escolhem as leis: alternam uma rejeitada e uma aprovada, uma por autor sempre que possível. Primeiro dos teus temas (em Linhas vermelhas, um de cada vez), depois de outros temas, que vêm assinaladas. Duas leis do mesmo tema votadas no mesmo dia não aparecem juntas, se houver alternativa. ' +
    'As leis são escolhidas para que cada candidatura tenha votado a favor em cerca de metade e contra na outra metade: dizer sim a tudo, ou não a tudo, não aproxima ninguém. ' + `Votos verificados a ${dateNum(d.verified)}. ` + 'Nas primeiras 6 cartas não entram leis de interesse muito local (uma terra que passa a vila, uma freguesia nova, o estatuto de uma ordem profissional). ' + POOL_SCOPE;
  /** Published picking rule: alternate rejected / approved, one law per author while possible, your themes first. */
  function balanced(cands: Law[], n: number, isMine: (l: Law) => boolean, extra?: ((l: Law) => boolean) | null, authorFirst?: boolean, only?: readonly string[]): Law[] {
    return scoring.balancedDeck({ byDate, cands: d.cands, only },scoring.unseenFirst(cands, SEEN, n), n, isMine, extra, authorFirst);
  }
  /** The life cards («O que queres mudar?», vida.ts) by id: their theme picks also put their laws first in the deal (lifeRank). Never sent. */
  const LIFE: Record<string, { label: string; picks: readonly string[] }> = Object.fromEntries(VIDA.map(v => [v.id, { label: v.label, picks: v.picks }]));
  /**
   * The first screen of a game: the eight life cards, up to `max`, the tap order shown as 1, 2, 3. Same tiles as the theme pickers (design.md), no new look.
   * No «Escolher por tema» any more and no emoji (panel, 2026-11-23: switching to the committee themes mid-screen dropped the picked cards and
   * gave a second, different list of themes; the emoji broke the site's no-glyph rule). `themeAct` is kept for the callers and unused.
   */
  const lifePicker = (sel: readonly string[], o: { act?: string; themeAct?: string; max?: number }): string => {
    const max = o.max ?? MAX_VIDA;
    return `<div class="tiles vida" role="group" aria-label="A tua vida">${VIDA.map(v => { const k = sel.indexOf(v.id), on = k >= 0;
      return `<button type="button" class="tile" data-act="${o.act ?? 'life'}" data-arg="${v.id}" aria-pressed="${on}" ${!on && sel.length >= max ? 'disabled' : ''}><span class="tname">${on ? `<em class="tnum">${k + 1}</em>` : ''}${esc(v.label)}</span></button>`; }).join('')}</div>`;
  };
  /**
   * «Com quem jogas?» on every game's first screen (Percurso's look): «Todos» or the candidacies the reader thinks of voting for. It is the
   * one field of the whole page (the hub's «Quem queres comparar?», `UNITS`), so a choice made in one game holds in the next. A pick still
   * under the field's floor of 2 is kept as a draft and the field stays «todos» meanwhile; `min` is the game's own floor (the start button waits).
   */
  let fieldDraft: string[] | null = null;
  const fieldSel = (): string[] => fieldDraft ? [...fieldDraft] : fieldIsAll() ? [] : [...UNITS];
  /** Nobody is in yet: «Todos» was switched off, or the last party was taken out (the shell's switch). Not saved; a game start needs a pick, so it is not ready. */
  const fieldNone = (): boolean => !!fieldDraft && !fieldDraft.length;
  /** «Todos» is on: everyone plays, no draft. */
  const fieldAllOn = (): boolean => !fieldDraft && fieldIsAll();
  /** Who is in right now (everyone while «Todos» is on), in the site's order. */
  const fieldPicked = (): string[] => fieldDraft ? UNITS_ALL.filter(u => fieldDraft?.includes(u)) : [...UNITS];
  const fieldReady = (min = 2): boolean => { if (fieldNone()) return false; const n = fieldSel().length; return !n || n >= min; };
  /** `sel` = a game that keeps its own pick (O teu percurso) passes it; without it the page's one field is drawn. At `max` picks the rest are disabled. */
  const fieldPicker = (o: { min?: number; max?: number; note?: string; sel?: readonly string[] } = {}): string => {
    const min = o.min ?? 2, sel = o.sel ?? fieldSel(), n = sel.length;
    return `<section class="pt-field vt-field"><h2>Com quem jogas?</h2><p>Todos, ou <b>${o.max ? `de ${min} a ${o.max}` : `pelo menos ${min}`}</b>.</p>
      <div class="choice" role="group" aria-label="Com quem jogas"><button type="button" class="${!n && !fieldNone() ? 'on' : ''}" data-act="field-all" aria-pressed="${!n && !fieldNone()}">Todos os ${UNITS_ALL.length}</button>${UNITS_ALL.map(u => { const on = sel.includes(u); return `<button type="button" class="${on ? 'on' : ''}" data-act="field" data-arg="${esc(u)}" aria-pressed="${on}" ${!on && o.max && n >= o.max ? 'disabled' : ''}><i style="background:${colorOf(u)};border-radius:50%"></i>${esc(u)}</button>`; }).join('')}</div>${n && n < min ? `<p class="small muted">Mais ${min - n}, ou todos.</p>` : o.note ? `<p class="small muted">${o.note}</p>` : ''}</section>`;
  };
  /** The field's taps (`field`, `field-all`, `field-none`); true when the tap was one of them. A tap on a party takes out or puts in only that party, also while «Todos» is on (field-pick.ts). */
  const fieldAct = (a: string, arg: Arg): boolean => {
    if (a === 'field-all') { fieldDraft = null; setField(null); return true; }
    if (a === 'field-none') { fieldDraft = []; setField(null); return true; }
    if (a !== 'field') return false;
    const { picked, kind } = tapField(UNITS_ALL, fieldPicked(), String(arg));
    if (kind === 'all') { fieldDraft = null; setField(null); }
    else if (kind === 'some') { fieldDraft = null; setField(picked); }
    else { fieldDraft = picked; setField(null); }
    return true;
  };
  /*
   * «O que queres mudar?», ONE choice for every game (owner, 2026-12-02), kept for this tab like «Com quem jogas?»: up to 3 of the
   * eight life cards (vida.ts, «A tua vida», the default) or up to 3 of the site's 13 official areas («Temas do Parlamento», the same
   * areas as O que defendem and the law pages). Each list is kept when the reader switches, the mode says which one counts.
   * A game deals ONLY laws of the chosen themes (`temaHas`): a life card by its title rule, an area by its committee. Picking «Casa»
   * used to deal the whole housing committee, taxis included, and the games filled up with laws of other themes. None = every theme.
   * A game reads the choice when it starts (`temaKey`), so a game in play keeps its deal.
   */
  interface Tema { life: string[]; std: string[]; byTheme: boolean }
  /** The 13 areas as picks ('social:saude'; a theme with one area is its own key, 'ambiente'), with their O que defendem key. */
  const STD = PICKS.flatMap(t => t.subs.length ? t.subs.map(s => ({ ...s, def: s.key.split(':')[1] })) : [{ key: t.key, label: subsOf(t.key as ThemeKey)[0]?.label ?? t.label, color: t.color, count: t.count, def: subsOf(t.key as ThemeKey)[0]?.key ?? t.key }]);
  const MAX_TEMA = MAX_VIDA;
  const TEMA_KEY = 'relator.votaTu.tema';
  const TEMA: Tema = { life: [], std: [], byTheme: false };
  try {
    const raw = JSON.parse(sessionStorage.getItem(TEMA_KEY) ?? 'null') as Partial<Tema> | null;
    if (raw && typeof raw === 'object') {
      TEMA.life = (Array.isArray(raw.life) ? raw.life : []).filter(id => VIDA.some(v => v.id === id)).slice(0, MAX_TEMA);
      TEMA.std = (Array.isArray(raw.std) ? raw.std : []).filter(k => STD.some(s => s.key === k)).slice(0, MAX_TEMA);
      TEMA.byTheme = raw.byTheme === true;
    }
  } catch { /* blocked or unreadable: no themes */ }
  const saveTema = (): void => { try { sessionStorage.setItem(TEMA_KEY, JSON.stringify(TEMA)); } catch { /* blocked: kept for this visit only */ } };
  /** The choice as one string, for a game to keep: 'v:casa,saude' (life cards), 's:social:saude,ambiente' (areas) or '' (every theme). */
  const temaKey = (): string => TEMA.byTheme ? (TEMA.std.length ? 's:' + TEMA.std.join(',') : '') : (TEMA.life.length ? 'v:' + TEMA.life.join(',') : '');
  /** A key read back: its life cards or its areas. An older key with no prefix is one area ('social', 'social:saude'). */
  const temaOf = (key: string | null | undefined): { life: string[]; std: string[] } => {
    if (!key || key === '*') return { life: [], std: [] };
    if (key.startsWith('v:')) return { life: key.slice(2).split(',').filter(Boolean), std: [] };
    return { life: [], std: (key.startsWith('s:') ? key.slice(2) : key).split(',').filter(Boolean) };
  };
  /** Whether a law is in a chosen theme: tagged with a picked life card (its title, vida.ts), or in a picked area. Every law when none is picked. */
  const temaHas = (key: string | null | undefined = temaKey()) => {
    const t = temaOf(key);
    return (l: Law): boolean => t.life.length ? cardsOfTitle(t.life, l.title).length > 0 : !t.std.length || inPicks(t.std, l);
  };
  /** A law's place in the reader's tap order: 0 = «O mais importante», 1 and 2 the optional ones, -1 = in none of them. */
  const temaRank = (key: string | null | undefined = temaKey()) => {
    const t = temaOf(key);
    return (l: Law): number => t.life.length ? t.life.findIndex(id => cardsOfTitle([id], l.title).length > 0) : t.std.findIndex(k => inPick(k, l));
  };
  /** How many themes a key holds (0 = every theme). */
  const temaCount = (key: string | null | undefined = temaKey()): number => { const t = temaOf(key); return t.life.length || t.std.length; };
  /**
   * A game's deck of n with «O mais importante» honoured (scoring.quotaDeal): the first theme gets the biggest share, the game's own deal
   * (`deal`, its balance rules) picks inside each share. Every game that deals laws by theme goes through here.
   */
  const temaDeal = (key: string | null | undefined, n: number, deal: (ok: (l: Law) => boolean, m: number, taken: readonly Law[]) => Law[]): Law[] =>
    scoring.quotaDeal(n, temaCount(key), temaRank(key), deal);
  /** The committee picks a key stands for (a life card's own picks): the order the Funil's deal takes its themes in. Never a filter. */
  const temaPicks = (key: string | null | undefined): string[] => { const t = temaOf(key); return t.life.length ? picksOfLife(t.life) : t.std; };
  /** The names of a key's themes: «Casa e Saúde». '' for every theme. */
  const temaNames = (key: string | null | undefined): string => {
    const t = temaOf(key), names = t.life.length ? t.life.map(id => VIDA.find(v => v.id === id)?.label ?? '') : t.std.map(k => STD.find(s => s.key === k)?.label ?? pickLabel(k));
    return list(names.filter(Boolean));
  };
  const temaOn = (): number => TEMA.byTheme ? TEMA.std.length : TEMA.life.length;
  /** How many laws a life card or an area holds, `ok` being the game's own cut (its parties, its kind of law). */
  const lifeCount = (id: string, pool: readonly Law[]): number => pool.filter(l => cardsOfTitle([id], l.title).length > 0).length;
  /**
   * The picker: the two lists behind one switch, then the tiles (the tap order as 1, 2, 3) and each one's law count in this game (`pool`,
   * the game's own laws; tiles with none are off). `optional`: none = every theme. Acts: tm-life, tm-std, tm-mode (the switch).
   */
  /** The tiles of the current mode (life cards or areas), each with its law count in this game (`count` = the game's own cut, else `pool`) and its tap position `k` (0-based, -1 = not picked). */
  const themeTiles = (o: { pool?: readonly Law[]; count?: (key: string) => number } = {}): { act: string; key: string; label: string; n: number; k: number }[] => {
    const pool = o.pool ?? ALL, sel = TEMA.byTheme ? TEMA.std : TEMA.life;
    return TEMA.byTheme
      ? STD.map(s => ({ act: 'tm-std', key: s.key, label: s.label, n: o.count ? o.count('s:' + s.key) : pool.filter(l => inPick(s.key, l)).length, k: sel.indexOf(s.key) }))
      : VIDA.map(v => ({ act: 'tm-life', key: v.id, label: v.label, n: o.count ? o.count('v:' + v.id) : lifeCount(v.id, pool), k: sel.indexOf(v.id) }));
  };
  /** The picker's taps; true when the tap was one of them. */
  const importaAct = (a: string, arg: Arg): boolean => {
    if (a === 'tm-life') TEMA.life = toggleLife(TEMA.life, String(arg), MAX_TEMA);
    else if (a === 'tm-std') { const k = String(arg), at = TEMA.std.indexOf(k); if (at >= 0) TEMA.std.splice(at, 1); else if (TEMA.std.length < MAX_TEMA && STD.some(s => s.key === k)) TEMA.std.push(k); }
    else if (a === 'tm-mode') TEMA.byTheme = arg === 'std';
    // The choice is kept for every game (owner, 2026-12-02); the picker says so and lets the reader start from none (panel 2026-12-04: all 5 were surprised).
    else if (a === 'tm-clear') { if (TEMA.byTheme) TEMA.std = []; else TEMA.life = []; }
    else return false;
    saveTema();
    return true;
  };
  /** A link's theme (?tema=…): that one area, chosen. */
  const presetTema = (pick: string): void => {
    const keys = STD.filter(s => s.key === pick || s.key.startsWith(pick + ':')).map(s => s.key).slice(0, MAX_TEMA);
    if (!keys.length) return;
    TEMA.byTheme = true; TEMA.std = keys; saveTema();
  };
  /** «Escolheste: Casa» on a card's front: the reader's life cards this law is TAGGED with (its title, vida.ts), else the ones its theme belongs to. Why the card is here, nothing more. */
  const whyChip = (law: Law, life: readonly string[] | undefined): string => {
    const tagged = life?.length ? cardsOfTitle(life, law.title) : [], v = tagged.length ? tagged : life?.length ? lifeOfLaw(life, p => inPick(p, law)) : [];
    return v.length ? `<span class="why">${v.map(x => esc(x.label)).join(' · ')}</span>` : '';
  };
  /** 2 = the law is tagged with a picked card (its title is about it), 1 = only its theme is the card's, 0 = neither. */
  const lifeRank = (life: string[], l: Law): number => cardsOfTitle(life, l.title).length ? 2 : life.some(k => (LIFE[k]?.picks ?? []).some(p => inPick(p, l))) ? 1 : 0;
  /**
   * The journey's next card from the 4th on: of the laws not yet used, the one that most divides the parties closest to you now
   * (`close`), your themes first, keeping the approved/rejected alternation and a new author when possible, then your situation
   * (`life`), then the newest. A twin (same theme and day as a card already dealt) only when nothing else is left. null = none left.
   */
  function nextCard(o: { themes: string[]; used: Set<string>; played: Law[]; close: string[]; want: 'Aprovado' | 'Rejeitado'; life: string[]; has?: (l: Law) => boolean }): Law | null {
    const authors = new Set(o.played.map(l => l.auth));
    const twin = (c: Law) => o.played.some(p => p.theme === c.theme && p.date === c.date);
    const c = scoring.unseenFirst(ALL.filter(l => !o.used.has(l.id) && (!o.has || o.has(l))), SEEN, 1);
    const pool = c.some(l => !twin(l)) ? c.filter(l => !twin(l)) : c;
    const bal = scoring.balanceOf(o.played, d.cands);
    const key = (l: Law) => [inPicks(o.themes, l) ? 1 : 0, lifeRank(o.life, l), scoring.dividesTwoTwo(l) ? 1 : 0, -Math.round(1000 * scoring.balanceCost(l, bal, d.cands)), scoring.spread(l, o.close), l.res === o.want ? 1 : 0, authors.has(l.auth) ? 0 : 1];
    pool.sort((a, b) => { const ka = key(a), kb = key(b); for (let i = 0; i < ka.length; i++) if (ka[i] !== kb[i]) return kb[i] - ka[i]; return byDate(a, b); });
    return pool[0] ?? null;
  }
  const ADAPT_RULE = 'A partir da 4.ª carta, a próxima lei é a que mais divide os partidos que estão mais perto de ti nesse momento (os 5 primeiros e os empatados com o 5.º), primeiro entre as dos teus temas e, dentro deles, as que falam mesmo do que escolheste, mantendo a alternância aprovada/rejeitada e um autor diferente sempre que possível; depois conta o que marcaste em «Isto afeta-te?»; em empate, a mais recente.';
  /** The Funil's 8 cards: your themes take turns (so a run of recent votes on one theme cannot crowd out the others), alternating rejected / approved, no two laws of one committee voted the same day. `themes` are pick keys. */
  /** `has`: only these laws (the reader's themes, temaHas): the deal never reaches outside them. */
  function dealCards(themes: string[], n: number, life: string[] = [], has?: (l: Law) => boolean): Law[] {
    return scoring.dealFunnelDeck({ byDate, cands: d.cands, all: scoring.unseenFirst(has ? ALL.filter(has) : ALL, SEEN, n), lifeRank, inPick, inPicks, lifeTag: (id, l) => cardsOfTitle([id], l.title).length > 0 }, themes, n, life);
  }
  // The scoring rules live in scoring.ts (pure, tested); these keep the names every game already uses.
  const pts = scoring.pts;
  /** One point system (scoring.ts, the Percurso's rule): the author of a law counts it 3 times. A Government bill counts for the candidacy that forms the Government. */
  const authorOf = (l: Law): string[] => authorUnits(l, unitOf, GOV_UNIT);
  const scoreOf = (answers: Answered[]): Record<string, Score> => scoring.scoreOf(UNITS, answers, authorOf);
  /** What one answer did to one unit on the signed scale, and why, for every screen that shows a point: «+1», «−1», «+1,25 · propôs a lei». null = nothing counted. */
  const pointsWhy = (law: Law, p: string, a: Ans): { n: number; text: string } | null => { const v = scoring.pts(a, law.pos[p]); if (v === null) return null; const au = authorOf(law).includes(p), n = (v - 1) * (au ? scoring.AUTHOR_WEIGHT : 1); return { n, text: au && v !== 1 ? `${signed(n)} · autor ×${scoring.AUTHOR_WEIGHT}` : signed(n) }; };
  const rankOf = (answers: Answered[]) => scoring.rankOf(UNITS, answers, authorOf);
  const FUNNEL = scoring.FUNNEL;
  const shortlist = (answers: Answered[]) => scoring.shortlist(UNITS, answers, scoring.FUNNEL, authorOf);
  const isTie = (s: { top: string[]; tied: string[] }) => scoring.isTie(s);
  /** The one sentence every game prints for its points (the Percurso says the same in points). */
  const POINTS_RULE = 'Os pontos são os mesmos em todos os jogos e no Percurso: em cada lei a que respondes concordo ou discordo, quem a propôs conta 1,25 vezes (a iniciativa pesa um pouco mais, mas nunca vira um partido que votou menos como tu); cada outro partido conta uma vez: votou como tu = 2, absteve-se = 1, votou ao contrário = 0. «Abstenho-me» e «Não sei» não contam.';
  const LINES_RULE = scoring.RULE_LINE_COST;
  const RULE_SCORE = POINTS_RULE + ' Percentagem = pontos a dividir pelo máximo possível. Também não contam as leis em que o partido não tem uma posição clara no registo da votação. Entram no funil os 5 partidos com maior percentagem, mais os empatados com o 5.º; se o empate deixar mais de 5, aparecem até 2 cartas de desempate (leis que dividem os empatados).';
  /** "Disseste concordo a 8 de 10" + each party's own counts in those same laws. */
  function countsLine(answers: Answered[], parties: string[], extra = ''): string {
    const said = answers.filter(x => x.a !== 'skip');
    if (!said.length) return '';
    const n = said.length, f = said.filter(x => x.a === 'F').length, sc = scoreOf(answers);
    const a = said.filter(x => x.a === 'A').length, c = n - f - a, skipped = answers.length - n;
    const head = `<p class="ft-said"><b>${f}</b> concordo · <b>${a}</b> abstenho-me · <b>${c}</b> discordo${skipped ? ` · ${skipped} não sei` : ''}${esc(extra)}</p>`;
    if (!parties.length) return head;
    // A small table: party, how close to you, and its own votes on those same laws (one row on PC, two lines on a phone).
    const rows = [...parties].sort((a, b) => (sc[b].pct ?? -1) - (sc[a].pct ?? -1)).map(p => {
      const v = sc[p].pct;
      return `<div class="ft-r" style="--pc:${colorOf(p)}"><span class="ft-p"><b>${esc(p)}</b><small>${esc(nameOf(p))}</small></span>
        <span class="ft-m"><span class="ft-bar"><i style="width:${v ?? 0}%"></i></span>${SHOW_POINTS ? `<b>${scoring.shownLine(sc[p])}</b>` : ''}</span>
        <span class="ft-c">${GROUPS_OF(p).map(g => { const c = (k: string) => said.filter(x => x.law.pos[g] === k).length; return `<span>${GROUPS_OF(p).length > 1 ? `<b>${esc(g)}</b> ` : ''}${c('F')} a favor</span><span class="ab">${c('A')} abst.</span><span>${c('C')} contra</span>`; }).join('')}</span></div>`;
    }).join('');
    return `<div class="ftab">${head}<div class="ft-h"><span>Partido</span><span>Perto de ti</span><span>Votos</span></div>${rows}</div>`;
  }
  const esc = (s: unknown): string => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
  const chip = (p: string) => `<span class="chip"><i style="background:${colorOf(p)}"></i>${esc(p)}</span>`;
  const chips = (ps: string[]) => `<span class="chips">${ps.map(chip).join('')}</span>`;
  /**
   * «Mais perto» (owner pick 11-12-2026, docs/prototipos/progresso-simples-2026-12-11.html, option A «Fila»): the ONE live board of every game.
   * One line: the candidacies in places 1 to 3 as ring chips with their place number, then the others as small dots, in order. Equal values
   * share a place (1, 1, 3), the number written once before the group, and all keep their chip (past 5, «+N»); `note`: a short caption after the dots (the blind round says why it is grey); the input order (the site's) only decides who is drawn first in a tie.
   * Before `on` (the 3rd answer): three empty chips and grey dots. `blind`, or a row's own `hide`: no code, no number, the masked colour,
   * but the order still moves. Chips and dots carry data-fk, so the engine slides them to their new place. No arrows, no text about who moved.
   * `v` is the game's own score (higher = closer), null = not measured yet (a dot at the end). Never a new scoring rule.
   * Ties say so (playtest 14-12-2026, owner Q1 «empate»): a shared place reads «1 · empate» once before its group, never «1.º 1.º 1.º»;
   * when every measured candidacy is level, no chip is lit and the line says «Empate: ninguém à frente». `who`: «de ti» (default) or
   * «dos dois» (A dois), for the screen reader line.
   */
  function strip(rows: readonly { u: string; v: number | null; hide?: boolean }[], o: { on: boolean; blind?: boolean; wait?: string; note?: string; who?: string }): string {
    const m = rows.filter(r => r.v !== null).sort((a, b) => (b.v as number) - (a.v as number)), n: number[] = [];
    m.forEach((r, i) => n.push(i && r.v === m[i - 1].v ? n[i - 1] : i + 1));
    const hid = (r: { hide?: boolean }) => !!(o.blind || r.hide), fk = (u: string) => `data-fk="qs-${esc(u)}"`;
    const dot = (r: { u: string; v: number | null; hide?: boolean }, grey: boolean) => `<i class="qs-d${grey ? ' gh' : ''}" ${fk(r.u)} style="--c:${hid(r) ? MASKED : colorOf(r.u)}"></i>`;
    const empty = (say: string) => `<div class="qs"><span class="qs-l">Mais perto</span><span class="qs-r">${[0, 1, 2].map(i => `<span class="qs-t gh" data-fk="qs-g${i}"></span>`).join('')}<span class="qs-ds">${rows.map(r => dot(r, true)).join('')}</span><span class="qs-w">${esc(say)}</span></span></div>`;
    if (!o.on) return empty(o.wait ?? 'Os nomes aparecem à 3.ª resposta');
    // Everyone level (often after the first answers): a ranking of equals says nothing, so say «empate» and light no one.
    if (m.length > 1 && m[0].v === m[m.length - 1].v && !o.blind) return empty('Empate: ninguém à frente');
    const top = m.filter((_, i) => n[i] <= 3), shown = top.slice(0, 5), over = top.length - shown.length;
    const tied = (i: number) => shown.filter((_, j) => n[j] === n[i]).length > 1 || (over > 0 && n[i] === n[shown.length - 1]);
    const tok = (r: typeof m[number], i: number) => hid(r) ? `<span class="qs-i"><span class="qs-t bl" ${fk(r.u)} style="--c:${MASKED}"></span></span>`
      : `<span class="qs-i">${i && n[i] === n[i - 1] ? '' : `<small>${n[i]}${tied(i) ? ' · empate' : ''}</small>`}<span class="qs-t" ${fk(r.u)} style="--c:${colorOf(r.u)}" title="${esc(nameOf(r.u))}"><b>${esc(r.u)}</b></span></span>`;
    // Screen readers: «1.º, empate: PS, BE; 3.º CH», one place per group.
    const groups: string[] = [];
    shown.forEach((r, i) => { if (hid(r)) return; const names = esc(nameOf(r.u)); if (i && n[i] === n[i - 1] && groups.length) groups[groups.length - 1] += `, ${names}`; else groups.push(`${n[i]}.º${tied(i) ? ', empate' : ''}: ${names}`); });
    return `<div class="qs"><span class="qs-l">Mais perto</span><span class="qs-r">${shown.map((r, i) => tok(r, i)).join('')}${over > 0 ? `<span class="qs-m">+${over}</span>` : ''}<span class="qs-ds">${[...m.filter(r => !top.includes(r)), ...rows.filter(r => r.v === null)].map(r => dot(r, r.v === null)).join('')}</span>${o.note ? `<span class="qs-w">${esc(o.note)}</span>` : ''}</span>${groups.length ? `<span class="sr-only">Mais perto ${esc(o.who ?? 'de ti')} agora: ${groups.join('; ')}.</span>` : ''}</div>`;
  }
  /** The boards before «Mais perto» (funnel strip, bracket, the two players' line, «Até agora», ▲▼ strip): kept in the code, not drawn. true = draw them again. */
  const OLD_BOARDS = false;
  /** The point numbers (+3, −2, 79 %, «cartas +2 · linhas −3»): not drawn (owner 11-12-2026: places and bars say who is close, numbers only add weight; the exact rules sit in the «Regras» box). true draws them again. */
  const SHOW_POINTS = false;
  const list = (ps: string[]) => ps.length <= 1 ? ps.map(esc).join('') : ps.slice(0, -1).map(esc).join(', ') + ' e ' + esc(ps[ps.length - 1]);
  function themeLabel(id: string): string {
    const n = themeOf(id)?.name ?? '', m = n.match(/^(Comissão d[ae]s?) (.*)$/);
    return m ? `<span class="th"><small>${esc(m[1])}</small> ${esc(m[2])}</span>` : esc(n);
  }
  const shortTheme = (id: string) => (themeOf(id)?.name ?? '').replace(/^Comissão d[ae]s? /, '');
  const pc = (law: Law, p: string, dim: boolean) =>
    `<div class="pc ${dim ? 'dim' : ''}"><b>${esc(p)}</b><i class="p-${posKey(law.pos[p])}"></i><span>${POS_SHORT[posKey(law.pos[p])]}</span></div>`;
  const finGrid = (law: Law, ps: string[]) => `<div class="pos">${ps.flatMap(GROUPS_OF).map(p => pc(law, p, false)).join('')}</div>`;
  const posGrid = (law: Law, hl?: string[]) => `<div class="pos">${PARTIES.map(p => pc(law, p, !!hl && hl.length > 0 && !hl.flatMap(GROUPS_OF).includes(p))).join('')}</div>`;
  const lawNotes = (l: Law) => { const t = [l.phase, l.note].filter(Boolean).map(x => `<span class="lnote">${esc(x)}</span>`).join(''); return t ? `<details class="lnote-d"><summary>Nota oficial desta votação</summary>${t}</details>` : ''; };
  /** The (up to 3) cards where two parties voted differently, biggest gap in points first: your answer, then each one's official vote. */
  function separating(ans: Answered[], a: string, b: string, open = false): string {
    const rows = ans.filter(x => x.a !== 'skip' && has(x.law.pos[a]) && has(x.law.pos[b]) && x.law.pos[a] !== x.law.pos[b])
      .map(x => ({ x, gap: Math.abs((pts(x.a, x.law.pos[a]) ?? 0) - (pts(x.a, x.law.pos[b]) ?? 0)) })).filter(r => r.gap > 0)
      .sort((p, q) => q.gap - p.gap || byDate(p.x.law, q.x.law)).slice(0, 3);
    if (!rows.length) return '';
    return `<details class="rule more" data-keep="sep" ${open ? 'open' : ''}><summary>O que separa ${esc(a)} de ${esc(b)}</summary>${rows.map(({ x }) => `<div class="rl"><span class="rl-t">«${esc(x.law.title.trim())}» · disseste <b>${ANS_LABEL[x.a]}</b></span>${posLine(x.law, [a, b])}${srcOf(x.law)}</div>`).join('')}</details>`;
  }
  /** Inline official positions: "BE a favor · PAN contra". */
  const posLine = (law: Law, ps: string[]) => `<span class="pl">${ps.flatMap(GROUPS_OF).map(p => `<span><i class="p-${posKey(law.pos[p])}"></i><b>${esc(p)}</b> ${POS_SHORT[posKey(law.pos[p])]}</span>`).join('')}</span>`;
  /** Plain counts across the games played on this device: how many of the games each party appears in. No ranking, no score. */
  const recap = (): string => {
    const sets = [CAD.funilP, CAD.cartasP, CAD.cegasP].filter(Array.isArray) as string[][];
    if (sets.length < 2) return '';
    const cnt = UNITS_ALL.map(p => [p, sets.filter(l => l.some(c => unitOf(c) === p)).length] as const).filter(([, c]) => c >= 2).sort((x, y) => y[1] - x[1]);
    return cnt.length ? `<p class="note">Nos teus ${sets.length} jogos: ${cnt.map(([p, c]) => `${esc(p)} em ${c}`).join(' · ')}.</p>` : '';
  };
  const srcOf = (law: Law) => `<a class="src" href="${esc(law.link)}" target="_blank" rel="noopener">Ler a iniciativa ↗</a>`;
  const notRec = '<p class="not">Não é recomendação de voto.</p>';
  const dots = (n: number, i: number, rev: boolean) => `<span class="dots">${Array.from({ length: n }, (_, k) => `<i class="${k < i || (k === i && rev) ? 'done' : k === i ? 'now' : ''}"></i>`).join('')}</span>`;
  const ANS_LABEL: Record<string, string> = { F: 'concordo', A: 'abstenho-me', C: 'discordo', skip: 'não sei' };
  const glossBtn = () => d.gloss() ? ' <button class="gl" data-act="gloss" aria-label="O que é a votação na generalidade">?</button>' : '';
  const resultLine = (law: Law) => `${esc(law.num)} · <b>${esc(law.auth)}</b> · <b>${law.res}</b> na generalidade${glossBtn()}`;
  const resWord = (l: Law) => (l.num.startsWith('Proposta') ? { Aprovado: 'aprovada', Rejeitado: 'rejeitada' } : { Aprovado: 'aprovado', Rejeitado: 'rejeitado' })[l.res];
  const ruleBox = (text: string) => {
    const ps = text.split(/(?<=[.;:?]) (?=[A-ZÀ-Ú«])/).map(t => `<p>${esc(t)}</p>`);
    return `<details class="rule"><summary>Regra</summary>${ps[0] ?? ''}${ps.length > 1 ? `<details class="rule more"><summary>Tudo</summary>${ps.slice(1).join('')}</details>` : ''}</details>`;
  };
  const rankBox = (answers: Answered[], keep: string[], label?: string) => `<details class="rule"><summary>${label || `Ver os ${UNITS.length}`}</summary><ol class="rank${SHOW_POINTS ? '' : ' np'}">${rankOf(answers).map(x =>
    `<li class="${keep.includes(x.p) ? '' : 'out'}">${chip(x.p)}<span class="tr"><span style="width:${x.pct ?? 0}%"></span></span><span class="v">${scoring.shownLine(x)}</span></li>`).join('')}</ol></details>`;

  /* Animate between renders: an element starts from its previous inline styles, then moves to the new ones. */
  const animState = { prev: {} as Record<string, Record<string, string>> };
  const resetAnim = (): void => { animState.prev = {}; };
  function anim(key: string, obj: Record<string, string>): string {
    const from = animState.prev[key] || obj;
    return `style="${Object.entries(from).map(([k, v]) => `${k}:${v}`).join(';')}" data-ak="${key}" data-av='${JSON.stringify(obj)}'`;
  }

  /** Longer official titles are shown in 3 lines with a tap to read all of it; the wording itself is never shortened. */
  const TITLE_CLAMP = 110;

  /* The swipe card, shared by the Funil and Cartas. Right = Concordo, left = Discordo. Abstenho-me and Não sei are buttons only: up/down is left to the page scroll. */
  /** The card frame every swipe game shares: the deck, the flipping card, a front (its content, then the stamps) and a back. */
  function cardShell(front: string, stamps: string, o: { rev: boolean; justRev: boolean; back?: string; last?: boolean }): string {
    return `<div class="deck ${o.last ? 'last' : ''}"><div class="card ${o.rev && !o.justRev ? 'flip' : ''}">
      <div class="face front">${front}
        ${stamps}</div>
      <div class="face back">${o.back || ''}</div></div></div>`;
  }
  /** `plain`: lead with the law's plain sentence and keep the official title one tap away (lawHead); the journey uses it. */
  function swipeCard(law: Law, o: { rev: boolean; justRev: boolean; back?: string; last?: boolean; x2?: boolean; other?: boolean; secret?: boolean; plain?: boolean; labels?: [string, string]; why?: readonly string[] }): string {
    return cardShell(`<div class="q-theme">${themeLabel(law.theme)}${o.other ? '<span class="other">Outro tema</span>' : whyChip(law, o.why)}</div>
        ${lawHead(law, 'card')}<p class="q-date">${dateNum(law.date)}</p>`,
      `${o.x2 ? '<span class="x2">×2</span>' : ''}<span class="stamp st-r">${o.labels?.[1] ?? 'Concordo'}</span><span class="stamp st-l">${o.labels?.[0] ?? 'Discordo'}</span>`, o);
  }
  const swipeButtons = () => `<div class="hint"><span>‹ Discordo</span><span></span><span>Concordo ›</span></div>
    <div class="ans"><button class="btn" data-act="ans" data-arg="C">Discordo</button><button class="btn" data-act="ans" data-arg="A">Abstenho-me</button><button class="btn" data-act="ans" data-arg="F">Concordo</button></div>`;
  /**
   * Everything under a swipe card, shared by every card game: before the answer the three buttons + «Não sei» (`extra` goes beside it),
   * after it the one «next» button. Both are sticky through `.vt .swp` in the CSS, so never build this by hand in a game.
   */
  const cardFoot = (o: { rev: boolean; next: string; act?: string; extra?: string; yesNo?: boolean; nextDisabled?: boolean }): string => o.rev
    ? `<button class="btn primary wide" data-act="${o.act ?? 'next'}" ${o.nextDisabled ? 'disabled' : ''}>${o.next}</button>`
    : o.yesNo
      ? '<div class="hint"><span>Esquerda: Não</span><span>Direita: Sim</span></div><div class="ans two"><button class="btn" data-act="ans" data-arg="C">Não</button><button class="btn" data-act="ans" data-arg="F">Sim</button></div>'
      : `${swipeButtons()}<div class="ans-row"><button class="link" data-act="ans" data-arg="skip">Não sei</button>${o.extra ?? ''}</div>`;
  /** Sideways only: right (F) and left (C). Vertical movement is never read, so on a phone a finger on the card scrolls the page (touch-action: pan-y). */
  function bindSwipe(onAnswer: (a: Ans) => void): void {
    const card = scr.querySelector<HTMLElement>('.card');
    if (!card || card.classList.contains('flip')) return;
    let x0 = 0, drag = false;
    const reset = () => { card.style.transition = ''; card.style.transform = ''; card.style.setProperty('--p', '0'); card.dataset['dir'] = ''; card.dataset['pv'] = ''; };
    card.addEventListener('pointerdown', e => {
      if ((e.target as HTMLElement).closest('a,button,summary,details')) return;
      drag = true; x0 = e.clientX; card.setPointerCapture(e.pointerId); card.style.transition = 'none';
    });
    card.addEventListener('pointermove', e => {
      if (!drag) return;
      const dx = e.clientX - x0;
      card.style.transform = `translateX(${dx}px) rotate(${dx / 18}deg)`;
      card.dataset['dir'] = dx > 70 ? 'r' : dx < -70 ? 'l' : '';
      // The stamp sits on the trailing edge (opposite the way the card moves) and fades in with the distance.
      card.dataset['pv'] = Math.abs(dx) < 8 ? '' : dx > 0 ? 'r' : 'l';
      card.style.setProperty('--p', String(Math.min(1, Math.abs(dx) / 110)));
    });
    card.addEventListener('pointerup', () => {
      if (!drag) return; drag = false; card.style.transition = ''; card.dataset['pv'] = card.dataset['dir'] || '';
      const dir = card.dataset['dir'];
      if (!dir) { reset(); return; }
      card.style.transform = `translateX(${dir === 'r' ? 440 : -440}px) rotate(${dir === 'r' ? 18 : -18}deg)`;
      later(() => { card.style.transition = 'none'; card.style.transform = ''; onAnswer(dir === 'r' ? 'F' : 'C'); }, 230);
    });
    // The browser took the gesture for a scroll: put the card back, answer nothing.
    card.addEventListener('pointercancel', () => { if (drag) { drag = false; reset(); } });
  }
  function flipIn(state: { justRev: boolean }): boolean {
    const card = scr.querySelector('.card');
    if (card && state.justRev) { state.justRev = false; requestAnimationFrame(() => requestAnimationFrame(() => card.classList.add('flip'))); return true; }
    return false;
  }
  /** The author stays secret in the Funil's final: no "autor", no number, and not even "Proposta" vs "Projeto" (a Proposta is always the Governo's). */
  const secretRes = (law: Law) => `${law.res === 'Aprovado' ? 'Passou' : 'Chumbou'} no 1.º voto`;
  const secretLine = (law: Law, gloss = true) => `<b>${secretRes(law)}</b>${gloss ? glossBtn() : ''}`;
  /** The «surpresa» line of a card's back (scoring.surpriseOf), counted over the candidacies in play: the game's field unless given. */
  const surpriseLine = (law: Law, a: Ans, units: readonly string[] = UNITS): string => { const s = scoring.surpriseOf(a, units.map(u => law.pos[u]), units.length === UNITS_ALL.length); return s ? `<p class="fb-wow">${esc(s)}</p>` : ''; };
  /*
   * The result on a card after the answer, «Duas filas» (owner pick 11-12-2026, docs/prototipos/resultado-carta-2026-12-11.html A), in every
   * game: a green row «✓ Como tu» and a red row «✕ Ao contrário» with the parties as pills inside, a grey «Abstiveram-se» row only when there is
   * one, and «Sem voto claro» in a small line. Whoever proposed the law wears a yellow «propôs». No points on the card (they are the end
   * screen's). With «Não sei» or «Abstenho-me» there is no «como tu»: the rows say «A favor» / «Contra».
   */
  type Side = 'ok' | 'no' | 'ab' | null;
  const sides = (xs: readonly { u: string; s: Side; au?: boolean }[], neutral = false, double = false, you = 'tu'): string => {
    const row = (k: Exclude<Side, null>, lab: string): string => { const g = xs.filter(x => x.s === k);
      return g.length ? `<div class="sd ${k}"><span class="lab">${lab}</span><span class="sd-ps">${g.map(x => `<span class="sd-p" style="--c:${colorOf(x.u)}"><i></i>${esc(x.u)}${x.au ? '<span class="tag">propôs</span>' : ''}</span>`).join('')}</span></div>` : ''; };
    const none = xs.filter(x => x.s === null).map(x => x.u);
    return `<div class="sides">${row('ok', neutral ? 'A favor' : `Como ${you}${double ? ' (×2)' : ''}`)}${row('no', neutral ? 'Contra' : 'Ao contrário')}${row('ab', 'Abstiveram-se')}${none.length ? `<p class="sd-none">Sem voto claro (o grupo dividiu-se ou não votou): ${list(none)}</p>` : ''}</div>`;
  };
  /** Each candidacy's side on a law against the reader's answer (a candidacy whose groups split has no clear vote); `secret` hides the author. */
  const sidesOf = (law: Law, a: Ans, units: readonly string[] = UNITS, secret = false): { u: string; s: Side; au: boolean }[] => {
    const neutral = a === 'skip' || a === 'A', au = secret ? [] : authorOf(law);
    return units.map(u => { const p = law.pos[u], split = typeof p === 'string' && p.includes('|') && new Set(p.split('|')).size > 1, v = split ? null : scoring.pts(neutral ? 'F' : a, p);
      return { u, s: v === 2 ? 'ok' : v === 0 ? 'no' : v === 1 ? 'ab' : null, au: au.includes(u) }; });
  };
  function backFace(law: Law, a: { a: Ans; double?: boolean }, extra?: string, hl?: string[], secret?: boolean, units?: readonly string[]): string {
    return backFaceBase(law, a, extra, hl, secret, units) + (secret ? '' : whatIsIt(law, true));
  }
  function backFaceBase(law: Law, a: { a: Ans; double?: boolean }, extra?: string, hl?: string[], secret?: boolean, units?: readonly string[]): string {
    // By candidacy in play (the AD is one, not PSD and CDS-PP twice): a candidacy voted like you when every one of its groups did.
    // A game's own line (`extra`: the final's points between the finalists) replaces the rows; otherwise «Duas filas» (sides).
    const say = extra || sides(sidesOf(law, a.a, units ?? UNITS, secret), a.a === 'skip' || a.a === 'A', !!a.double);
    // After the vote: what it was (the simple title) and who proposed it, then who voted like you; the party grid and the link wait behind
    // «Detalhes». Where the author stays secret (the Funil's final, the journey) there is no author line, and the title shows only if it does not name the author.
    const t = (RES.get(law.iniId)?.plainTitle ?? '').trim();
    const head = (t && !(secret && namesAuthor(t, law)) ? `<p class="fb-t">${esc(t)}</p>` : '') + (secret ? '' : `<p class="fb-meta"><b>${esc(law.auth)}</b> · <b>${law.res}</b>${glossBtn()}</p>`);
    return `<div class="fb">${extra ? surpriseLine(law, a.a, units) : ''}${head}<div class="fb-say">${say}</div><details class="rule fb-more"><summary>Detalhes</summary><p class="fb-meta">${secret ? secretLine(law) : esc(law.num)}</p>${!secret && law.note ? `<p class="fb-meta">${esc(law.note)}</p>` : ''}${extra ? posGrid(law, hl) : ''}${srcOf(law)}</details></div>`;
  }

  /* «O que é isto?»: the E3 summary of the law's text as a closed fold on every swipe card. It only helps to answer: never the question, never the score. */
  const RES = new Map<string, LawText | null>();
  /** A summary that names a party, a parliamentary group or a deputy would give away the author the card hides: it waits for the back of the card. */
  const namesAuthor = (text: string, law: Law): boolean => namesAuthorIn(text, PARTIES.map(p => ({ code: p, name: nameOf(p) })), law.auth.split(', '));
  /**
   * The summary's sentences as the reader should see them. The step that made them split at abbreviations («I.P.», «E.P.E.»,
   * «S.A.»), leaving pieces such as «E.» and «P.»: put them back together. A sentence that is a note from the model to itself
   * («— não, começo pelo conteúdo») is not part of the summary and is left out.
   */
  const LEAK = /\[•\]|—\s*não, começo|começo pelo conteúdo/i;
  function sentencesOf(r: ResumoItem): { text: string; pages: number[] }[] {
    const out: { text: string; pages: number[] }[] = [];
    for (const s of r.sentences ?? []) {
      const t = s.text.trim(), prev = out[out.length - 1];
      if (prev && (/\b[A-Z]\.$/.test(prev.text) || /^[A-Z]\.(,|\s|$)/.test(t) || /^[a-zà-ú]/.test(t))) { prev.text = (prev.text + ' ' + t).replace(/\b([A-Z])\. (?=[A-Z]\.)/g, '$1.'); prev.pages = [...new Set([...prev.pages, ...s.pages])]; }
      else out.push({ text: t, pages: [...s.pages] });
    }
    return out.filter(s => !LEAK.test(s.text));
  }
  /** Opening sentences that only say which article changes: the plain line skips them for the first one that says what changes. */
  const PROCEDURAL = /^(São alterad|É alterad|É revogad|São revogad|No uso da autorização|A presente lei (tem por objeto|procede|altera|aprova)|Procede à|Altera o|Altera a|É aprovad|Procede-se|O presente (decreto|diploma))/;
  /**
   * The law in one plain sentence: the first sentence of its E3 summary (not a procedural one). null while the summary is
   * loading, when there is none, or when it names who proposed the law (the card keeps the author secret).
   */
  function plainPick(law: Law, open = false): { text: string; pages: number[]; by: string; pdf: string } | null {
    const r = RES.get(law.iniId);
    if (!r?.sentences?.length) return null;
    // Sentence by sentence: one that names who proposed the law stays out of the head (the card keeps the author secret), the next one leads.
    const ss = sentencesOf(r).filter(s => open || !namesAuthor(s.text, law));
    if (!ss.length) return null;
    const s = ss.find(x => !PROCEDURAL.test(x.text)) ?? ss[0];
    return { text: s.text, pages: s.pages.filter(Number.isInteger), by: r.modelLabel ?? 'IA', pdf: r.link.startsWith('https://') ? r.link : '' };
  }
  const plainOf = (law: Law): string | null => plainPick(law)?.text ?? null;
  /** Summaries on their way, and the ones that took too long (their head falls back to the official title instead of waiting). */
  const PENDING = new Set<string>(), GAVE_UP = new Set<string>();
  /** When each summary was asked for. A head still waiting past PLAIN_WAIT shows the official title even if the give-up timer never ran
   *  (panel r14: a throttled tab kept proposals blank for minutes and the reader answered on nothing). */
  const ASKED = new Map<string, number>(), PLAIN_WAIT = 2500;
  const waitedOut = (id: string): boolean => GAVE_UP.has(id) || Date.now() - (ASKED.get(id) ?? Date.now()) > PLAIN_WAIT;
  /**
   * What a card leads with, in this order: its short text (resumos.json `cardText`), else its plain title, else the first sentence of its summary.
   * A text that names who proposed the law (the «Autorizar o Governo» ones) waits for the back of the card (`open`): the next in line leads.
   */
  function cardLead(law: Law, open = false): string | null {
    const r = RES.get(law.iniId), hides = (t: string | undefined): boolean => !!t && namesAuthor(t, law);
    return titleToShow(r?.cardText, hides(r?.cardText), open) ?? titleToShow(r?.plainTitle, hides(r?.plainTitle), open) ?? plainPick(law, open)?.text ?? null;
  }
  /**
   * The two folds every law card carries under its text, wherever it is shown: the full description (the summary, behind «Ver descrição
   * completa») and the official title with the link to the official text (behind «Ver título original e texto»). A text too long to summarise
   * has no full description and says so.
   */
  function cardFolds(law: Law, kind: string, by = ""): string {
    const r = RES.get(law.iniId), hasText = !!r?.explicacao || !!r?.sentences?.length;
    const none = !hasText ? (r?.tooLong ? '<p class="q-by">Texto demasiado longo para resumir.</p>' : by ? `<p class="q-by">${by}</p>` : '') : '';
    // Owner 28-12-2026: two folds above the answer («Ler mais», «Título oficial») read as homework; with a text, the title closes «Ler mais».
    const off = `<p class="q-offt">«${esc(law.title.trim())}» <span class="q-num">${esc(law.num)}</span></p>${srcOf(law)}`;
    return hasText ? `${none}${whatIsIt(law, false, '', `<div class="q-off in"><p class="q-off-k">Título oficial</p>${off}</div>`)}`
      : `${none}<details class="q-off" data-keep="off-${kind}-${esc(law.id)}"><summary>Título oficial</summary>${off}</details>`;
  }
  /**
   * The head of a law on every card: its short text big, «Resumido com IA» (the only thing said about how it was made), then the two folds
   * (cardFolds). Without any text (loading, nothing made, or it names the author) it is the official title with the full description and the
   * link, as the games always showed it. `kind` = the card, a duel side or a red-line card, each with its own title element. The head is
   * refilled in place when the summary arrives (loadPlain, which lawHead starts itself).
   */
  /** The line under a card's lead: «Explicado com IA» when it is the law's AI package (card text or simple title), else «Resumido com IA» (the old summary texts). */
  function aiBy(law: Law, lead: string): string {
    const x = RES.get(law.iniId)?.explicacao;
    return x && (lead === x.cardText || lead === x.tituloSimples) ? 'Explicado com IA' : 'Resumido com IA';
  }
  /** The sentence each law's card first led with: kept for the journey. */
  const LEAD = new Map<string, string>();
  function lawHead(law: Law, kind: 'card' | 'duel' | 'line', open = false): string {
    loadPlain([law]);
    // The card's sentence from the first frame (ia/cartas.json over the summary, both in memory), never the official title while the package
    // is on its way; and the same sentence for the whole journey once shown (final round, all five testers: they answered on a title, then the
    // text changed under their answer).
    if (!RES.has(law.iniId)) { const q = d.quick?.(law.iniId); if (q) RES.set(law.iniId, q); }
    const long = law.title.length > TITLE_CLAMP, lead = LEAD.get(law.id) ?? cardLead(law, open);
    if (lead && !LEAD.has(law.id)) LEAD.set(law.id, lead);
    const more = long ? '<button type="button" class="link more" data-act="title-more">ver título completo</button>' : '';
    const title = kind === 'card' ? `<h2 class="q-title ${long ? 'clamp' : ''}">${explainHtml(esc(law.title))}</h2>${more}`
      : kind === 'duel' ? `<h3 class="${long ? 'clamp' : ''}">${explainHtml(esc(law.title))}</h3>${more}`
        : `<span class="lt ${long ? 'clamp' : ''}">${explainHtml(esc(law.title))}</span>${more}`;
    const at = `data-ph="${esc(law.id)}" data-hk="${kind}" data-ho="${open ? 1 : 0}"`;
    // Still loading: two quiet bars (not the long official title, which would jump to the text a moment later).
    if (!lead && !RES.has(law.iniId) && !waitedOut(law.iniId)) return `<div class="q-head ld" ${at} aria-busy="true"><span class="q-skel"></span><span class="q-skel s"></span><span class="q-late">${title}</span></div>`;
    if (!lead) return `<div class="q-head" ${at}>${title}${whatIsIt(law)}${srcOf(law)}</div>`;
    // How it was made is said inside «Ler mais» and in the text's title (panels r4 and r5: a tag or a ✦ on every card read as a warning).
    const by = aiBy(law, lead);
    return `<div class="q-head pl" ${at}><p class="q-plain" title="${by} a partir do texto oficial">${explainHtml(esc(lead))}</p>${cardFolds(law, kind, by)}</div>`;
  }
  /** Fetch the summaries of these laws (once each) and, as each one arrives, swap its plain head in where it is on screen. */
  function loadPlain(laws: (Law | undefined)[], then?: () => void): void {
    for (const law of laws) {
      if (!law || RES.has(law.iniId) || PENDING.has(law.iniId)) continue;
      PENDING.add(law.iniId); ASKED.set(law.iniId, Date.now());
      const swap = (): void => { scr.querySelectorAll<HTMLElement>(`.q-head[data-ph="${law.id}"]`).forEach(el => { el.outerHTML = lawHead(law, el.dataset['hk'] as 'card' | 'duel' | 'line', el.dataset['ho'] === '1'); }); then?.(); };
      const slow = window.setTimeout(() => { if (!RES.has(law.iniId)) { GAVE_UP.add(law.iniId); swap(); } }, 2500);
      timers.push(slow);
      d.resumo(law.iniId).then(r => RES.set(law.iniId, r), () => RES.set(law.iniId, null)).then(() => { PENDING.delete(law.iniId); clearTimeout(slow); swap(); });
    }
  }
  /** The six sections of a law's AI package, as the «Ler mais» fold shows them («O que o texto não diz» is not shown since 04-12-2026) (the card text is already the card's head). */
  const EXP_PARTS: [keyof ExplicacaoItem, string][] = [['hoje', 'Hoje'], ['oQueMudaria', 'O que mudaria'], ['quemSeriaAfetado', 'Quem seria afetado'], ['porque', 'Porquê, segundo quem propõe'], ['quando', 'Quando'], ['naPratica', 'Na prática']];
  const expText = (x: ExplicacaoItem): string => [x.hoje, ...x.oQueMudaria, x.quemSeriaAfetado, x.porque, x.quando, x.naPratica].filter(Boolean).join(' ');
  function expBody(x: ExplicacaoItem, link: string): string {
    const part = ([k, h]: [keyof ExplicacaoItem, string]): string => {
      const v = x[k];
      if (Array.isArray(v)) return `<p class="ex-h">${h}</p>${v.length > 1 ? `<ul class="ex-l">${v.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : `<p>${esc(v[0] ?? '')}</p>`}`;
      if (typeof v !== 'string' || !v.trim()) return '';
      const lines = v.split('\n').filter(l => l.trim());
      // «Na prática»: each «Hoje: / Com esta lei: / Diferença:» line as its own tinted row, the label in bold (owner 11-12-2026).
      if (k === 'naPratica') return `<p class="ex-h">${h}</p><div class="ex-np">${lines.map(l => { const m = /^([^:]{2,22}):\s(.+)$/.exec(l); return m ? `<p><b>${esc(m[1])}:</b> ${esc(m[2])}</p>` : `<p>${esc(l)}</p>`; }).join('')}</div>`;
      return `<p class="ex-h">${h}</p>${lines.map(l => `<p>${esc(l)}</p>`).join('')}`;
    };
    return `${EXP_PARTS.map(part).join('')}<p class="ai">Explicado com IA a partir do texto oficial${link ? ` · <a href="${esc(link)}" target="_blank" rel="noopener">ver o original</a>` : ''}</p>`;
  }
  function whatBody(law: Law, reveal: boolean): string {
    if (!RES.has(law.iniId)) return '<p class="muted">A carregar o resumo…</p>';
    const r = RES.get(law.iniId);
    // A law with an AI package: its six sections, held back until the vote if they name the author (the card keeps it secret).
    if (r?.explicacao) {
      if (!reveal && namesAuthor(expText(r.explicacao), law)) return '<p>Nomeia o autor: aparece depois de responderes.</p>';
      return expBody(r.explicacao, r.link.startsWith('https://') ? r.link : '');
    }
    if (r?.sentences?.length) {
      if (!reveal && namesAuthor(r.sentences.map(s => s.text).join(' '), law)) return '<p>Nomeia o autor: aparece depois de responderes.</p>';
      const pdf = r.link.startsWith('https://') ? r.link : '';
      return `<p>${sentencesOf(r).map(s =>`${esc(s.text)}${pdf ? s.pages.filter(Number.isInteger).map(n => ` <a class="pg" href="${esc(pdf)}#page=${n}" target="_blank" rel="noopener">pág. ${n}</a>`).join('') : ''}`).join(' ')}</p>
        <p class="ai">Resumido com IA</p>`;
    }
    if (r?.tooLong) return `<p>Texto demasiado longo para resumir${r.pages ? ` (${r.pages} páginas)` : ''}.</p>`;
    return '<p>Ainda sem resumo.</p>';
  }
  function whatIsIt(law: Law, reveal = false, by = "", tail = ""): string {
    // Loaded and nothing to show (no description, not too long): no fold at all, never «Ainda sem resumo.».
    const r = RES.get(law.iniId);
    if (RES.has(law.iniId) && !r?.explicacao && !r?.sentences?.length && !r?.tooLong) return '';
    // A law with an AI package shows its six sections («Ler mais»); the others keep the summary («Ver descrição completa»).
    return `<details class="rule what" data-keep="what${reveal ? 'b' : ''}-${esc(law.id)}" data-law="${esc(law.id)}" data-ini="${esc(law.iniId)}" data-rev="${reveal ? 1 : 0}"><summary>${r?.explicacao ? 'Ler mais' : 'Descrição'}${by ? ' <small>· ' + by.charAt(0).toLowerCase() + by.slice(1) + '</small>' : ''}</summary><div class="what-b">${whatBody(law, reveal)}</div>${tail}</details>`;
  }
  /** A fold was opened: load the summary once, then fill that fold's body in place (no re-render of the card). */
  function openWhat(el: HTMLDetailsElement): void {
    const law = ALL.find(l => l.id === el.dataset['law']);
    if (!law) return;
    const fill = (): void => { scr.querySelectorAll<HTMLElement>(`details.what[data-law="${law.id}"] .what-b`).forEach(b => { b.innerHTML = whatBody(law, (b.parentElement as HTMLElement).dataset['rev'] === '1'); }); };
    if (RES.has(law.iniId)) { fill(); return; }
    d.resumo(law.iniId).then(r => RES.set(law.iniId, r), () => RES.set(law.iniId, null)).then(fill);
  }

  /* «Os teus deputados»: the reader's electoral district (kept only in this browser, never sent) and the sitting deputies, fetched on demand. */
  const DIST_KEY = 'relator.votaTu.circulo';
  let DISTRICT = '';
  try { DISTRICT = localStorage.getItem(DIST_KEY) ?? ''; } catch { DISTRICT = ''; }
  const district = (): string => DISTRICT;
  function saveDistrict(v: string): void { DISTRICT = v; try { if (v) localStorage.setItem(DIST_KEY, v); else localStorage.removeItem(DIST_KEY); } catch { /* blocked: kept for this visit only */ } }
  let DEPS: DeputyLite[] | null = null, depsLoading = false;
  const deputiesLoaded = (): DeputyLite[] | null => DEPS;
  function loadDeps(): void {
    if (DEPS || depsLoading) return;
    depsLoading = true;
    d.deputies().then(x => { DEPS = x; }, () => { DEPS = []; }).then(() => { depsLoading = false; render(false); });
  }

  /* Caderneta: each game's last result, kept only in this browser. */
  const CAD_KEY = 'relator.votaTu.caderneta';
  let CAD: Cad = {};
  try {
    const raw = JSON.parse(localStorage.getItem(CAD_KEY) || '{}') as unknown;
    // Anything that is not a plain object (a stored `null`, a number…) is no caderneta.
    CAD = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw as Cad : {};
  } catch { CAD = {}; }
  function saveCad<K extends keyof Cad>(k: K, v: Cad[K]): void { CAD[k] = v; try { localStorage.setItem(CAD_KEY, JSON.stringify(CAD)); } catch { /* blocked: kept for this visit only */ } }
  /**
   * «Da última vez» on a result (owner 16-12-2026, plan playtest-14-12 §11 item 2): each game's last result stays in this browser (caderneta `res`), with the
   * laws of the game that made it as its key, so drawing or reloading the same result again never turns it into its own «last time». Chips only, one line.
   */
  function lastTime(g: string, codes: readonly string[], laws: readonly Law[]): string {
    const k = laws.map(l => l.id).sort().join(','), all = CAD.res ?? {};
    let r = all[g];
    if (!r || r.k !== k) { r = { k, now: [...codes], prev: r?.now }; saveCad('res', { ...all, [g]: r }); }
    const prev = [...new Set((r.prev ?? []).map(unitOf))];
    return prev.length ? `<p class="last"><span>Da última vez</span>${prev.map(chip).join('')}</p>` : '';
  }
  /** One answer to every card: say so, because then the result mostly shows how often each party votes that way. */
  const sameAnswer = (ans: Answered[]): string => {
    const said = ans.filter(x => x.a !== 'skip');
    if (said.length < 4 || new Set(said.map(x => x.a)).size > 1) return '';
    return `<p class="note">Sempre «${ANS_LABEL[said[0].a]}»: diz pouco sobre ti.</p>`;
  };
  /** The parties within 5 points of the first: said out loud, so a thin lead never reads as a verdict. */
  const closeNote = (ans: Answered[], ps: string[]): string => {
    const sc = scoreOf(ans), lead = Math.max(...ps.map(p => sc[p].pct ?? -1));
    const near = ps.filter(p => lead - (sc[p].pct ?? -100) <= 5);
    return near.length > 1 ? `<p class="note">Muito perto: ${list(near)}.</p>` : '';
  };
  const splits = (l: Law, ps: string[]) => ps.every(p => has(l.pos[p])) && new Set(ps.map(p => l.pos[p])).size > 1;

  /**
   * One end-screen skeleton for every game (F6). Top to bottom: the sentence (what the game says), the picture, «Porquê» (open, a few lines),
   * the three end buttons in one column, and everything else folded under one «Mais». `more` keeps each game's own blocks in their own order.
   */
  /**
   * «Conhece melhor» (owner 11-12-2026: every game ends by leading into the site). The result's parties (at most 3, in the order given), each
   * with three in-app links (`data-in`, vota-tu.component): its page, what it proposed in the reader's first theme (/iniciativas filtered by
   * party and theme, or every theme), and how it votes. A candidacy of several groups (AD) links its first group's page. '' when none is a party.
   */
  const goOn = (units: readonly string[], tk: string = temaKey()): string => {
    const ps = [...new Set(units)].filter(u => PARTIES.includes(GROUPS_OF(u)[0])).slice(0, 3);
    if (!ps.length) return '';
    const pick = temaPicks(tk)[0] ?? '', [t, sub] = pick.split(':');
    const q = pick ? `&tema=${encodeURIComponent(t)}${sub ? `&sub=${encodeURIComponent(sub)}` : ''}` : '', on = pick ? ' · ' + esc(pickLabel(pick)) : '';
    const row = (u: string): string => {
      const gs = GROUPS_OF(u), g = gs[0], slug = encodeURIComponent(g.toLowerCase());
      return `<li class="eg-r"><span class="eg-p" style="--c:${colorOf(u)}"><i></i>${esc(u)}</span><span class="eg-l"><a data-in href="/partido/${slug}" aria-label="Página do ${esc(g)}">${gs.length > 1 ? esc(g) : 'Página'}</a><a data-in href="/iniciativas?partido=${encodeURIComponent(g)}${q}#lista" aria-label="Propostas do ${esc(g)}${on}"${on ? ` title="${on.slice(3)}"` : ''}>Propostas</a><a data-in href="/partido/${slug}#como-vota" aria-label="Como vota o ${esc(g)}">Votos</a></span></li>`;
    };
    return `<section class="end-go" aria-labelledby="eg-h"><h3 id="eg-h">Conhece melhor</h3><ul>${ps.map(row).join('')}</ul>${followEnd(ps)}</section>`;
  };
  /**
   * «Seguir estes partidos» (plan docs/ToDo/plano-seguir-email.md §9 Q5): the result's closest parties (at most 3 candidacies, AD as its
   * groups) go to the browser's follow list in one tap; again = stop following them. Never sent anywhere; the email is a separate choice
   * on /seguir. Nothing without a sink.
   */
  const followEnd = (units: readonly string[]): string => {
    if (!follows) return '';
    const groups = [...new Set(units.slice(0, 3).flatMap(u => GROUPS_OF(u)))].filter(g => PARTIES.includes(g));
    if (!groups.length) return '';
    const on = groups.every(g => follows.has(g));
    return `<p class="end-follow"><button type="button" class="btn wide" data-act="follow-parties" data-arg="${esc(groups.join(','))}" aria-pressed="${on}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2Z"/></svg>${groups.length === 1 ? (on ? 'A seguir este partido' : 'Seguir este partido') : on ? 'A seguir estes partidos' : 'Seguir estes partidos'}</button><small>${list(groups)} · ${on ? '<a data-in href="/seguir">Ver as novidades ›</a>' : 'só neste aparelho'}</small></p>`;
  };
  /** The tap on «Seguir estes partidos»: follows them all, or stops when all are already followed. Returns what the toast says. */
  const followAct = (arg: string): string => {
    const said = (gs: string[]): string => gs.length <= 1 ? gs.join('') : `${gs.slice(0, -1).join(', ')} e ${gs.at(-1)}`;
    const groups = arg.split(',').filter(g => PARTIES.includes(g));
    if (!follows || !groups.length) return '';
    if (groups.every(g => follows.has(g))) { follows.unfollow(groups); return `Deixaste de seguir ${said(groups)}.`; }
    follows.follow(groups.map(code => ({ code, name: nameOf(code) })));
    return `A seguir ${said(groups)}. As novidades aparecem em Seguir.`;
  };
  /** «Abstenção vale 0»: the parties that abstained most in what the reader answered, as plain facts (no points). counts = answered cards where the party abstained. */
  const abstLine = (counts: readonly { u: string; n: number }[], of: number): string => { const x = counts.filter(c => c.n >= 3 && c.n / of >= .3).sort((a, b) => b.n - a.n).slice(0, 3); return x.length ? `<p class="note">Abstenção vale 0: ${x.map(c => `<b>${esc(c.u)}</b> absteve-se em ${c.n} das tuas ${of}`).join(' · ')}.</p>` : ''; };
  /** The full rule, one tap away on every end screen (testers 11-12-2026: «Regra» sat under Mais → Regra → Tudo). */
  const rulesEnd = (text: string): string => `<details class="rule rules-end" data-keep="regras"><summary>Regras</summary>${text.split(/(?<=[.;:?]) (?=[A-ZÀ-Ú«])/).map(t => `<p>${esc(t)}</p>`).join('')}</details>`;
  /** The reader's answer as the report's pill: its word and its tone (S like «Sim», N like «Não», q neutral). */
  const ANS_PILL: Record<string, [string, RepRow['tone']]> = { F: ['Concordo', 'S'], C: ['Discordo', 'N'], A: ['Abstenho-me', 'q'] };
  /**
   * One law answer as a report line: each party by its points on that law (2 voted like you, 0 the other way, 1 in between); no clear position = left out.
   * An «Abstenho-me» scores nothing (scoring.ts), so it is matched as A dois does: abstained = like you, a favor / contra = in between.
   */
  const repRow = (x: Answered, pill: [string, RepRow['tone']] = ANS_PILL[x.a] ?? ['', 'q']): RepRow => {
    const by = x.a === 'A' ? (k: number) => UNITS.filter(u => { const p = x.law.pos[u]; return k === 2 ? p === 'A' : k === 1 ? has(p) && p !== 'A' : false; })
      : (k: number) => UNITS.filter(u => pts(x.a, x.law.pos[u]) === k);
    return { q: cardLead(x.law) ?? x.law.title.trim(), a: pill[0], tone: pill[1], w: by(2), x: by(0), m: by(1) };
  };
  /** A report line from what one answer did to each party (+ like the reader, − the other way, 0 in between, null = not measured): Rápido e simples, Dizem e fazem?. */
  const repMoves = (q: string, pill: [string, RepRow['tone']], m: Readonly<Record<string, number | null | undefined>>): RepRow => {
    const by = (f: (v: number) => boolean) => UNITS.filter(u => typeof m[u] === 'number' && f(m[u] as number));
    return { q, a: pill[0], tone: pill[1], w: by(v => v > 0), x: by(v => v < 0), m: by(v => v === 0) };
  };
  const CHEV = '<svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
  /**
   * «As tuas respostas» on every end screen (owner 16-12-2026, option G «Só a pergunta» of docs/prototipos/relatorio-jogo-2026-12-16-3.html):
   * one line per answer, the reader's answer and the question, nothing else. A tap opens who voted like the reader (✓), the other way (✕) and
   * in between (–), so the result can be checked by hand. «Não sei» answers (`skipped`, under `skipLabel`) sit in one muted line at the end. `note`: a game's short line above.
   */
  function report(rows: readonly RepRow[], skipped: readonly string[] = [], note = '', skipLabel = '«Não sei» não conta'): string {
    if (!rows.length) return '';
    const side = (k: string, s: string, t: string, ps: readonly string[]) => ps.length ? `<div class="rpt-sd ${k}"><span class="s" title="${t}">${s}</span><span class="ps">${ps.map(chip).join('')}</span></div>` : '';
    // Every pill as wide as the longest answer word, so the questions start in one column («Abstenho-me» next to «Concordo»).
    const pw = Math.max(...rows.map(r => r.a.length));
    return `<section class="rpt${pw > 4 ? ' long' : ''}" aria-labelledby="rpt-h" style="--pw:${pw}"><p class="rpt-k">Como chegaste aqui</p><h3 id="rpt-h">As tuas respostas</h3><p class="rpt-sub">${rows.length} ${rows.length === 1 ? 'conta' : 'contam'} para o resultado · toca para ver os partidos</p>${note}`
      + rows.map((r, i) => `<details class="rpt-r" data-keep="rpt-${i}"${i === 0 ? ' open' : ''}><summary><span class="rpt-a ${r.tone}">${esc(r.a)}</span><span class="rpt-q">${esc(r.q)}</span>${CHEV}</summary><div class="rpt-o">${side('w', '+', 'como tu', r.w)}${side('x', '−', 'ao contrário', r.x)}${side('a', '–', 'nem como tu nem ao contrário', r.m)}</div></details>`).join('')
      + (skipped.length ? `<p class="rpt-skip"><b>${esc(skipLabel)}:</b> ${skipped.map(esc).join(' · ')}</p>` : '') + '</section>';
  }
  const endScreen = (o: { sentence: string; aha?: string; /** S.lastTime: the previous result of this game. */ last?: string; rules?: string; picture?: string; /** S.report: the reader's answers, line by line. */ report?: string; buttons: string; more?: string; cls?: string; /** The result's parties for «Conhece melhor» (goOn). */ go?: readonly string[] }): string =>
    `<div class="dec endscr ${o.cls ?? ''}">${o.sentence}${o.aha ? `<p class="aha">${o.aha}</p>` : ''}${o.last ?? ''}${o.picture ?? ''}${o.report ?? ''}${o.go ? goOn(o.go) : ''}${o.buttons}${o.rules ? rulesEnd(o.rules) : ''}${o.more ? `<details class="rule more-end" data-keep="mais"><summary>Mais</summary>${o.more}</details>` : ''}</div>`;
  /* Signature moments (24-11-2026): one big moment per game that no other game has, over the screen, about 2.6 s, played once
     per result. A game arms it at the action that reaches the moment (sigArm); sig() then starts the clock on its first render. A
     render during the moment keeps it going from where it was (--t0 is a negative delay every animation adds); after it, sig() is
     ''. Decoration only: aria-hidden, no clicks (the result underneath says the same in words), none with reduced motion. */
  const SIG = new Map<string, number | null>(), SIG_MS = 2600;
  const sigArm = (game: string): void => { SIG.set(game, null); };
  function sig(game: string, cls: string, inner: string, ms = SIG_MS): string {
    if (!SIG.has(game)) return '';
    const now = Date.now(), t = SIG.get(game) ?? now, el = now - t;
    SIG.set(game, t);
    return el >= ms ? '' : `<div class="sig ${cls}" aria-hidden="true" style="--t0:-${el}ms;--ms:${ms}ms"><div class="sig-c">${inner}</div></div>`;
  }
  /** The result as big party chips, for a moment's last beat. */
  const sigWho = (codes: readonly string[]): string => `<span class="sig-who">${codes.map(c => `<span><i style="background:${colorOf(c)}"></i>${esc(c)}</span>`).join('')}</span>`;
  /** The end buttons of every game, always in this order and in one column (plan docs/ToDo/plano-jogos-7-8.md F2.3): Partilhar o jogo, Jogar outra vez,
   *  a suggested next game (only when `other` names one, not the list), Todos os jogos. `shareAct` lets A dois keep its own share. */
  const endButtons = (other: { act: string; label: string; disabled?: boolean } | null, again: string, shareAct = 'share'): string =>
    `<div class="endbtns"><button class="btn primary wide" data-act="${shareAct}">Partilhar o jogo</button><button class="btn wide" data-act="${again}">Jogar com leis novas</button>${other && other.act !== 'home' ? `<button class="btn wide" data-act="${other.act}" ${other.disabled ? 'disabled' : ''}>${other.label}</button>` : ''}<button class="btn wide" data-act="games">Todos os jogos</button></div>`;

  /* The running game, kept for this tab (sessionStorage) so a reload goes on where it was (plan docs/ToDo/plano-jogos-7-8.md F2.5). A law is kept as its id and
     a Set as its members; a law that is gone from the data means no resume. One key per game, plus the marker of the game that was on screen. */
  const LIVE_KEY = 'relator.votaTu.live', GAME_KEY = (g: string): string => `relator.votaTu.game.${g}`;
  let lawIndex: Map<string, Law> | null = null;
  const lawById = (id: string): Law | undefined => { if (!lawIndex) { lawIndex = new Map(); for (const l of d.resolutions) lawIndex.set(l.id, l); for (const l of ALL) lawIndex.set(l.id, l); } return lawIndex.get(id); };
  const saveGame = (g: string, state: unknown | null): void => {
    try {
      if (state === null) { sessionStorage.removeItem(GAME_KEY(g)); if (sessionStorage.getItem(LIVE_KEY) === g) sessionStorage.removeItem(LIVE_KEY); return; }
      sessionStorage.setItem(GAME_KEY(g), JSON.stringify({ v: 1, s: state }, (_k, x) => x instanceof Set ? { __set: [...x] } : x && typeof x === 'object' && 'iniId' in x && 'pos' in x && typeof (x as Law).id === 'string' ? { __law: (x as Law).id } : x));
      sessionStorage.setItem(LIVE_KEY, g);
    } catch { /* no storage, or full: the game still runs */ }
  };
  const loadGame = <T>(g: string): T | null => {
    try {
      const raw = sessionStorage.getItem(GAME_KEY(g)); if (!raw) return null;
      let missing = false;
      const o = JSON.parse(raw, (_k, x) => { if (x && typeof x === 'object') { if ('__law' in x) { const l = lawById(x.__law); if (!l) missing = true; return l; } if ('__set' in x) return new Set(x.__set); } return x; }) as { v: number; s: T } | null;
      if (!o || o.v !== 1 || missing) { sessionStorage.removeItem(GAME_KEY(g)); return null; }
      return o.s;
    } catch { return null; }
  };
  /** The game that was running when the tab last drew a game screen ('' = none). */
  /** Back at the hub: no game is «on screen» any more, so a reload opens the hub. The games' own saves stay for the next time its door is tapped. */
  const clearLive = (): void => { try { sessionStorage.removeItem(LIVE_KEY); } catch { /* blocked */ } };
  const liveGame = (): string => { try { return sessionStorage.getItem(LIVE_KEY) ?? ''; } catch { return ''; } };

  /* The top bar of a game, and the short message (toast) shown after sharing. `sheet`: a question over the game («Sair do jogo?», «Recomeçar?»); the engine draws it and runs `run` on «sim». */
  const ui = { toast: '', /** What «Partilhar o jogo» says besides the link: the game sets it while it draws its result (the engine clears it before every draw). */ shareText: '', sheet: null as null | { title: string; text: string; ok: string; no: string; run: () => void } };
  const bar = (name: string, step: string, left = 'Jogos', restart = true) => `<div class="sbar"><button class="link sb-back" data-act="games" aria-label="Voltar a todos os jogos"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>${esc(left)}</button><span class="step">${name}${step ? ' · ' + step : ''}</span>${restart ? '<button class="link" data-act="restart">Recomeçar</button>' : ''}</div>`;
  const toast = () => ui.toast ? `<div class="toast" role="status">${esc(ui.toast)}</div>` : '';
  /* render and go live in the shell (vota-tu-engine.ts), which fills these in; the games call them through here. */
  const hooks = { render: (_toTop: boolean): void => { /* set by the shell */ }, go: (_g: GameId): void => { /* set by the shell */ }, journeyOn: (): boolean => false };
  const render = (toTop: boolean): void => hooks.render(toTop);
  const go = (g: GameId): void => hooks.go(g);

  return { saveGame, loadGame, liveGame, clearLive, endScreen, goOn, followEnd, followAct, endButtons, sig, sigArm, sigWho, SEEN, markSeen, authorOf, pointsWhy, sameSubject, POINTS_RULE, LINES_RULE, CANDS: d.cands, GOV_UNIT, UNITS, UNITS_ALL, GROUPS_OF, unitOf, setField, fieldIsAll, fieldSel, fieldNone, fieldAllOn, fieldPicked, fieldReady, fieldPicker, fieldAct, TEMA, STD, temaKey, temaOf, temaHas, temaRank, temaCount, temaDeal, temaPicks, temaNames, temaOn, themeTiles, MAX_TEMA, importaAct, presetTema, ptsSum: scoring.ptsSum, shownLine: scoring.shownLine, imanPic, twoPic, maioriaPic, PARTIES, nameOf, colorOf, SEATS, POS_SHORT, posKey, THEMES, ALL, themeOf, inPick, inPicks, pickLabel, pickColor, PICKS, pickOf, byDate, now, TODAY, NEUTRAL, shuffled, neutralMap, timers, later, POOL_RULE, ADAPT_RULE, LIFE, lifePicker, balanced, dealCards, nextCard, pts, scoreOf, rankOf, FUNNEL, shortlist, isTie, RULE_SCORE, countsLine, esc, chip, chips, strip, OLD_BOARDS, SHOW_POINTS, abstLine, list, themeLabel, shortTheme, pc, finGrid, posGrid, lawNotes, separating, posLine, recap, srcOf, notRec, dots, ANS_LABEL, glossBtn, resultLine, resWord, ruleBox, rankBox, animState, resetAnim, anim, TITLE_CLAMP, cardShell, swipeCard, swipeButtons, cardFoot, whatIsIt, openWhat, cardLead, aiBy, cardFolds, lawHead, loadPlain, plainOf, district, saveDistrict, deputiesLoaded, loadDeps, bindSwipe, flipIn, secretRes, secretLine, backFace, sides, sidesOf, surpriseLine, CAD_KEY, CAD, saveCad, lastTime, report, repRow, repMoves, sameAnswer, closeNote, splits, ui, bar, toast, hooks, render, go, scr, d, track, record };
}

export type Shared = ReturnType<typeof createShared>;
/** `progress`: answers in a running game (0 = nothing to lose, also on the end screen). `save`/`resume`: the running game kept for a reload; `resume` says whether it took one. */
export type Game = { view(): string; act(a: string, arg: Arg): void; after(): void; played?(): number; /** On its result screen: Back then goes to the list of games, never restarts (playtest 14-12-2026). */ ended?(): boolean; save?(): void; resume?(): boolean };
