import type { Shared } from './vota-tu-shared';
import { ALL_GAMES } from './catalogo';
import type { Law } from './vota-tu-data';
import type { Arg } from './vota-tu-types';
import { EMBLEMS, TICK, iconSvg } from './entry-icons';
import { pickerOf } from './entry-pickers';
export { favPane, namesPane } from './entry-pickers';
import { OPEN_MS, OPEN_MS_REDUCED, opening } from './entry-scenes';
import { maioriaPic } from './game-pics';
import type { PickIn } from './entry-pickers';

/*
 * The first screen of every Vota tu game: ONE step shell (docs/design.md §13.1 «A abertura dos jogos», plan docs/ToDo/plano-abertura-jogos.md).
 * A game passes an EntrySpec (its floor, its count, its own step, its start); the pickers are the game's own (entry-pickers.ts), the openings
 * entry-scenes.ts. The wording of the status line and of the CTA lives here (entryStatus, entryCta) and nowhere else.
 */
/** The pieces of the status line, all of them already known to the game when it draws its first screen. */
export interface EntryState {
  loading?: boolean;
  missing?: boolean;
  /** A theme is required and none is chosen. */
  needTopic: boolean;
  /** How many more parties «Com quem jogas?» still needs (0 = enough or «Todos»); see `fieldShort`. */
  fieldShort: number;
  /** What the choices give: laws, questions, proposals, authors… */
  n: number;
  /** The least the game needs to start. */
  need: number;
  /** The chosen themes, already escaped (`S.temaNames`); '' = every theme. */
  names: string;
  /** The noun of `n`, singular and plural. Default laws. */
  noun?: [string, string];
  /** How many of `n` the game really plays («10 de 63 perguntas»): the honest count on the CTA. Absent or ≥ n = all of them. */
  play?: number;
  /** A short sentence appended to the ready line (a game's own caveat). Literal text, never user data. */
  tail?: string;
}

/** «Com quem jogas?» for a game whose own screen keeps its pick (O teu percurso, act 1): the same picker as every entry, drawn from `sel`. */
export const fieldBlock = (S: Shared, o: { min?: number; max?: number; note?: string; sel?: readonly string[] }): string => S.fieldPicker(o);

/** How many more parties the field needs to reach the game's floor: 0 when «Todos» or already enough. */
export const fieldShort = (S: Shared, min: number): number => (S.fieldNone() || S.fieldSel().length) && !S.fieldReady(min) ? min - S.fieldSel().length : 0;

/** The one hint wording, singular «tu» in every game; `ready` is whether «Começar» is on. */
export function entryStatus(o: EntryState): { ready: boolean; say: string } {
  const [one, many] = o.noun ?? ['lei', 'leis'], where = o.names ? `de ${o.names}` : 'de todos os temas';
  if (o.loading) return { ready: false, say: 'A carregar…' };
  if (o.missing) return { ready: false, say: 'Os dados deste jogo não estão disponíveis agora.' };
  if (o.needTopic) return { ready: false, say: 'Escolhe pelo menos 1 tema.' };
  if (o.fieldShort > 0) return { ready: false, say: `Escolhe mais ${o.fieldShort} ${o.fieldShort === 1 ? 'partido' : 'partidos'}, ou Todos.` };
  if (o.n < o.need) return { ready: false, say: `Só ${o.n} ${o.n === 1 ? one : many}${o.names ? ` em ${o.names}` : ''}. ${o.names ? 'Junta outro tema.' : 'Junta mais partidos.'}` };
  return { ready: true, say: `${o.play && o.play < o.n ? `${o.play} de ${o.n}` : o.n} ${o.n === 1 ? one : many} ${where}.${o.tail ? ' ' + o.tail : ''}` };
}

/* ===========================================================================================================================
 * The shell (plan docs/ToDo/plano-abertura-jogos.md §3.1–§4.3): ONE flow for the games that have moved over (F2: Linhas vermelhas).
 * strip → header (emblem, minutes, the question) → step bar (Partidos · Temas · own step · Já!) → ONE pane → Voltar + ONE CTA that says what
 * happens next. The picks live in Shared (`fieldPicked`, `TEMA`): the shell has no copy. A tap on a party or a theme (the `en-*` acts) is
 * patched into the page in place (`paint`), with no redraw, so the pickers' transitions run; only a step change or the themes' mode redraws.
 * =========================================================================================================================== */
export interface EntrySpec {
  /** The catalogo id: its question is the title, its minutes the tag, its `rule` the fold, its name the strip. */
  game: string;
  /** Overrides the catalogo `text` under the title on step 1 (may hold <b>). */
  lead?: string;
  /** «Com quem jogas?»: `false` = no party step (Faz maioria). `locked` cannot play (Dizem e fazem?: the JPP). */
  field: false | { min: number; note?: string; locked?: readonly string[] };
  topics: { optional?: boolean; /** Only «A tua vida» (Rápido e simples, owner 11-12-2026: a simple game has one list, no «Temas do Parlamento» switch). */ lifeOnly?: boolean; pool?: readonly Law[]; count?: (key: string) => number; unit?: [string, string] };
  /** The game's own step after the themes («Favorito», «Nomes»): its taps keep going to the game's act(). */
  own?: { label: string; view: () => string; ready?: () => boolean };
  /** A FUNCTION: the shell asks again after every in-place tap. */
  status: () => EntryState;
  /** What starts the game (the old start act's body). */
  start: () => void;
  /** A dois: the typed names, for the opening. */
  names?: () => [string, string];
}

type StepKind = 'p' | 't' | 'o';
export interface CtaIn {
  step: StepKind;
  /** The last real step: its CTA starts the game. */
  last: boolean;
  /** «Todos» is on. */
  all: boolean;
  /** How many candidacies are in. */
  picked: number;
  min: number;
  /** Themes picked (0 = none). */
  themes: number;
  state: EntryState;
  /** The game's own step is ready (default yes). */
  ownReady?: boolean;
}

/** The CTA's words and whether it can be tapped (§3.3). The one source: no game and no picker retypes them. */
export function entryCta(o: CtaIn): { label: string; ok: boolean } {
  const s = o.state, [one, many] = s.noun ?? ['lei', 'leis'];
  if (s.loading) return { label: 'A carregar…', ok: false };
  if (s.missing) return { label: 'Sem dados agora', ok: false };
  if (s.fieldShort > 0) return { label: `Escolhe mais ${s.fieldShort}`, ok: false };
  if (o.step === 'p') {
    if (o.all) return { label: 'Jogar com todos', ok: true };
    if (o.picked >= o.min) return { label: `Continuar com ${o.picked} partidos`, ok: true };
    return { label: o.picked ? `Escolhe mais ${o.min - o.picked}` : `Escolhe pelo menos ${o.min}`, ok: false };
  }
  if (o.step === 't') {
    const verb = o.last ? 'Começar' : 'Continuar';
    if (s.needTopic) return { label: 'Escolhe pelo menos 1 tema', ok: false };
    const noun = s.n === 1 ? one : many;
    if (s.n < s.need) return { label: `Só ${s.n} ${noun}${s.names ? ` em ${s.names}` : ''} · ${s.names ? 'junta outro tema' : 'junta mais partidos'}`, ok: false };
    return { label: o.themes ? (/autor/.test(noun) ? verb : (s.play && s.play < s.n ? `${verb} · ${s.play} ${s.play === 1 ? one : many} (de ${s.n})` : `${verb} · ${s.n} ${noun}`)) : `${verb} com todos os temas`, ok: true };
  }
  return { label: 'Começar', ok: o.ownReady !== false };
}

interface Shell { /** The spec of the screen on show. */ cur: EntrySpec | null; step: Map<string, number>; /** The next draw slides its pane in. */ enter: boolean; /** The opening is playing (the game that started it), or null. */ opening: string | null; /** Bumped on every reset: a late opening timer with an old token does nothing (§4.3). */ token: number }
const SHELLS = new WeakMap<Shared, Shell>();
const shellOf = (S: Shared): Shell => { let h = SHELLS.get(S); if (!h) { h = { cur: null, step: new Map(), enter: false, opening: null, token: 0 }; SHELLS.set(S, h); } return h; };

/** Forget the steps and the screen (leaving a game, or starting it): the next entry runs D4 again. */
export function entryReset(S: Shared): void { const h = shellOf(S); h.cur = null; h.step.clear(); h.enter = false; h.opening = null; h.token++; }

const stepsOf = (spec: EntrySpec): { k: StepKind; label: string }[] => [
  ...(spec.field ? [{ k: 'p' as const, label: 'Partidos' }] : []), { k: 't' as const, label: 'Temas' }, ...(spec.own ? [{ k: 'o' as const, label: spec.own.label }] : [])];

const stepOk = (S: Shared, spec: EntrySpec, k: StepKind): boolean => {
  const st = spec.status();
  if (k === 'p') return S.fieldReady(spec.field ? spec.field.min : 2) && st.fieldShort <= 0 && !st.loading && !st.missing;
  if (k === 't') return (!!spec.topics.optional || S.temaOn() > 0) && !st.needTopic && st.n >= st.need;
  return true;
};

/** What the pickers draw: plain data from Shared (never kept by the shell). */
function pickIn(S: Shared, spec: EntrySpec): PickIn {
  // A theme kept from the last game that has no laws in this one would take one of the 3 places and add nothing (playtest 14-12-2026 r2:
  // «Reforma e idosos, 0 leis (ligado)»): it is let go here, once the counts are in (some theme has laws: before the data loads, all read 0).
  { const tl = S.themeTiles({ pool: spec.topics.pool, count: spec.topics.count }); if (!spec.status().loading && tl.some(t => t.n > 0)) tl.filter(t => t.k >= 0 && !t.n).forEach(t => S.importaAct(t.act, t.key)); }
  const picked = S.fieldPicked(), locked = spec.field ? spec.field.locked ?? [] : [], sel = S.TEMA.byTheme ? S.TEMA.std.length : S.TEMA.life.length;
  const parties = S.UNITS_ALL.map(u => ({ code: u, name: S.nameOf(u), color: S.colorOf(u), seats: S.SEATS[u] ?? 0, on: picked.includes(u) && !locked.includes(u), ...(locked.includes(u) ? { locked: 'não entra neste jogo' } : {}) }));
  return {
    min: spec.field ? spec.field.min : 2, all: S.fieldAllOn(), parties, byTheme: S.TEMA.byTheme, lifeOnly: !!spec.topics.lifeOnly, max: S.MAX_TEMA, optional: !!spec.topics.optional, unit: spec.topics.unit ?? ['lei', 'leis'],
    tiles: S.themeTiles({ pool: spec.topics.pool, count: spec.topics.count }).filter(t => t.n > 0 || t.k >= 0).map(t => ({ key: t.key, label: t.label, icon: iconSvg(t.key, 20), n: t.n, k: t.k, disabled: t.k < 0 && (sel >= S.MAX_TEMA || !t.n) })),
    count: parties.filter(p => p.on).length
  };
}

/** The theme step's hint: the cap, what the order does (owner 11-12-2026: «O mais importante» must work: it takes the biggest share), and once it is full, how to swap (testers 10-12-2026: a 4th tap did nothing, silently). */
const themeHint = (pk: PickIn): string => {
  const sel = pk.tiles.filter(t => t.k >= 0).length;
  return sel >= pk.max ? `Máximo ${pk.max}. Toca para tirar.` : `Até ${pk.max}${pk.optional ? ', ou nenhum' : ''}. O 1.º dá mais ${pk.unit[1]}.`;
};

function ctaFor(S: Shared, spec: EntrySpec, i: number): { label: string; ok: boolean } {
  const st = stepsOf(spec), k = st[i].k;
  return entryCta({ step: k, last: i === st.length - 1, all: S.fieldAllOn(), picked: S.fieldPicked().length, min: spec.field ? spec.field.min : 2, themes: S.temaOn(), state: spec.status(), ownReady: spec.own?.ready?.() });
}

/** D4: a tab that already has a theme pick (from another game or a ?tema= link) opens on the last step, the earlier ones done. */
const firstStep = (S: Shared, spec: EntrySpec, st: { k: StepKind }[]): number => S.temaOn() > 0 && st.slice(0, -1).every(s => stepOk(S, spec, s.k)) ? st.length - 1 : 0;

/** The game's own caveat under the CTA on the last step; literal text from the game, never user data. */
const tailOf = (spec: EntrySpec, last: boolean): string => { const t = last ? spec.status().tail : ''; return `<p class="ent-tail small muted" data-tail ${t ? '' : 'hidden'}>${t ?? ''}</p>`; };

export function entry(S: Shared, spec: EntrySpec): string {
  const g = ALL_GAMES.find(x => x.id === spec.game);
  if (!g) throw new Error('entry: unknown game ' + spec.game);
  const sh = shellOf(S), st = stepsOf(spec);
  let i = sh.step.get(spec.game);
  if (i === undefined || i >= st.length) {
    /* Owner 11-12-2026: the party step ALWAYS opens with nobody in («Todos» off), in every game, every time it is entered. */
    if (i === undefined && spec.field) S.fieldAct('field-none', undefined);
    i = firstStep(S, spec, st); sh.step.set(spec.game, i);
  }
  sh.cur = spec;
  if (spec.topics.lifeOnly && S.TEMA.byTheme) S.importaAct('tm-mode', 'life');
  if (sh.opening === spec.game) return stage(S, spec, g);
  const k = st[i].k, pk = pickIn(S, spec), picker = pickerOf(spec.game), cta = ctaFor(S, spec, i);
  const enter = sh.enter; sh.enter = false;
  const cur = i;
  const canGo = (n: number): boolean => st.slice(0, n).every(s => stepOk(S, spec, s.k));
  const steps = `<div class="ent-steps">${st.map((s, n) => `${n ? `<i class="ent-ln${cur >= n ? ' done' : ''}"></i>` : ''}<button type="button" class="ent-st ${n < cur ? 'done' : n === cur ? 'on' : ''}" data-act="en-step" data-arg="${n}" aria-label="${s.label}${n < cur ? ', feito' : n === cur ? ', agora' : ''}" ${n === cur ? 'aria-current="step"' : ''} ${canGo(n) ? '' : 'disabled'}><span>${n < cur ? TICK : n + 1}</span><b>${s.label}</b></button>`).join('')}</div>`;
  const head = `<header class="ent-h"><span class="ent-emb" aria-hidden="true">${spec.game === 'cartas' ? maioriaPic() : `<svg viewBox="0 0 48 48">${EMBLEMS[spec.game] ?? ''}</svg>`}</span><div><p class="kick">${g.min} min · ${S.esc(g.name)}</p><h1>${S.esc(g.ask)}</h1>${cur === 0 ? `<p class="ent-lead">${spec.lead ?? S.esc(g.text)}</p>` : ''}</div></header>`;
  const min = spec.field ? spec.field.min : 2;
  const pane = k === 'p'
    ? `<h2 class="ent-s" tabindex="-1">Com quem jogas?</h2><p class="ent-hint">Pelo menos <b>${min}</b>.${spec.field && spec.field.note ? ' ' + spec.field.note : ''}</p>${picker.party(pk)}`
    : k === 't'
      ? `<h2 class="ent-s" tabindex="-1">${spec.game === 'duo' ? 'O que querem mudar?' : 'O que queres mudar?'}</h2><p class="ent-hint" data-thint>${themeHint(pk)}</p>${picker.theme(pk, picker.slots(pk))}`
      : (spec.own as NonNullable<EntrySpec['own']>).view();
  const nav = `<div class="ent-nav">${cur > 0 ? '<button type="button" class="btn" data-act="en-back">Voltar</button>' : ''}<div class="ent-cta" role="status"><button type="button" class="btn primary wide" data-act="en-next" data-cta ${cta.ok ? '' : 'disabled'}>${S.esc(cta.label)}</button></div></div>${tailOf(spec, cur === st.length - 1)}`;
  return S.bar(g.name, '', 'Jogos', false) + `<div class="scr entry ent"><div class="ent-in">${head}${steps}<div class="ent-pane${enter ? ' enter' : ''}">${pane}</div>${nav}${cur === 0 ? S.ruleBox(g.rule) : ''}</div></div>`;
}

/** The opening: the game's own short scene (no 3·2·1 numbers) around one tap-to-skip button; one live line says what is starting (§3.5). */
function stage(S: Shared, spec: EntrySpec, g: { name: string }): string {
  const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const art = opening(spec.game, { parties: S.fieldPicked().map(c => ({ code: c, color: S.colorOf(c) })), names: spec.names?.() }, reduced);
  return S.bar(g.name, '', 'Jogos', false) + `<div class="scr entry ent ent-opening"><div class="ent-in"><p class="sr-only" role="status">${S.esc(g.name)}</p><button type="button" class="ent-stage" data-act="en-skip" aria-label="Saltar a abertura"><span class="ent-art" aria-hidden="true">${art}</span></button></div></div>`;
}

/** The in-place repaint after a tap on a party or a theme: classes, aria, counts, the slots and the CTA. No redraw, so every transition runs. */
function paint(S: Shared, spec: EntrySpec, fresh: string | null, f: { party?: string | null; all?: boolean } = {}): void {
  const root = S.scr, st = stepsOf(spec), i = shellOf(S).step.get(spec.game) ?? 0, pk = pickIn(S, spec), picker = pickerOf(spec.game);
  root.querySelectorAll<HTMLElement>('[data-p]').forEach(el => { const on = !!pk.parties.find(p => p.code === el.dataset['p'])?.on; el.classList.toggle('on', on); if (el.tagName === 'BUTTON') el.setAttribute('aria-pressed', String(on)); });
  root.querySelectorAll('[data-act="en-all"]').forEach(el => el.setAttribute('aria-pressed', String(pk.all)));
  root.querySelectorAll('[data-act="en-tall"]').forEach(el => el.setAttribute('aria-pressed', String(!pk.tiles.some(t => t.k >= 0))));
  const cn = root.querySelector('[data-count]'); if (cn) cn.textContent = String(pk.count);
  root.querySelectorAll<HTMLButtonElement>('[data-t]').forEach(el => {
    const t = pk.tiles.find(x => x.key === el.dataset['t']); if (!t) return;
    el.setAttribute('aria-pressed', String(t.k >= 0)); el.disabled = t.disabled;
    const em = el.querySelector<HTMLElement>('.tnum, [data-num]'); if (em) { em.textContent = t.k >= 0 ? String(t.k + 1) : ''; if (em.classList.contains('tnum')) em.hidden = t.k < 0; }
  });
  const th = root.querySelector('[data-thint]'); if (th) th.textContent = themeHint(pk);
  const sl = root.querySelector('[data-slots]'); if (sl) sl.outerHTML = picker.slots(pk, fresh);
  picker.paint?.(root, pk, { theme: fresh, party: f.party, all: f.all });
  const tl = root.querySelector<HTMLElement>('[data-tail]'); if (tl) { const t = i === st.length - 1 ? spec.status().tail ?? '' : ''; tl.textContent = t; tl.hidden = !t; }
  const b = root.querySelector<HTMLButtonElement>('[data-cta]');
  if (b) { const c = ctaFor(S, spec, i); b.textContent = c.label; b.disabled = !c.ok; }
  root.querySelectorAll<HTMLButtonElement>('.ent-st[data-act="en-step"]').forEach((el, n) => { el.disabled = n !== i && !st.slice(0, n).every(s => stepOk(S, spec, s.k)); });
}

/** The opening is over (or skipped): the game starts. A game that cannot start (its own guard said no) leaves the stage, never a dead screen. */
function begin(S: Shared): void {
  const spec = shellOf(S).cur;
  entryReset(S);
  if (!spec) return;
  spec.start();
  if (S.scr.querySelector('.ent-stage')) S.render(false);
}

/**
 * The browser's Back on an entry screen (plan docs/ToDo/plano-jogos-7-8.md F2.4): the opening is cancelled, or the screen goes one step back
 * (Temas → Partidos). 'hub' = already on the first step, so Back leaves the game; null = no entry screen is on show (a game is running).
 */
export function entryBack(S: Shared): 'step' | 'hub' | null {
  const sh = shellOf(S), spec = sh.cur;
  if (!spec) return null;
  if (sh.opening === spec.game) { sh.opening = null; sh.token++; sh.enter = true; S.render(false); return 'step'; }
  const i = sh.step.get(spec.game) ?? 0;
  if (i <= 0) return 'hub';
  sh.step.set(spec.game, i - 1); sh.enter = true; S.render(false);
  if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') window.scrollTo({ top: 0 });
  return 'step';
}

/** The `en-*` acts (§4.3). True when the tap was one of them, so the game's act() never sees it. */
export function entryTap(S: Shared, a: string, arg: Arg): boolean {
  if (!a.startsWith('en-')) return false;
  const sh = shellOf(S), spec = sh.cur;
  if (!spec) return true;
  const st = stepsOf(spec), i = sh.step.get(spec.game) ?? 0, go = (n: number): void => {
    sh.step.set(spec.game, n); sh.enter = true; S.render(false);
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') window.scrollTo({ top: 0 });
    const focus = (): void => S.scr.querySelector<HTMLElement>('.ent-s')?.focus({ preventScroll: true });
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(focus); else focus();
  };
  switch (a) {
    case 'en-p': { const was = S.fieldPicked().includes(String(arg)); S.fieldAct('field', arg); paint(S, spec, null, { party: was ? null : String(arg) }); break; }
    case 'en-all': { /* owner 11-12-2026: the switch is all or none: on fills the field, off empties it */ const on = !S.fieldAllOn(); S.fieldAct(on ? 'field-all' : 'field-none', undefined); paint(S, spec, null, { all: on }); break; }
    case 'en-t': {
      const key = String(arg), was = S.TEMA.byTheme ? S.TEMA.std.includes(key) : S.TEMA.life.includes(key);
      S.importaAct(S.TEMA.byTheme ? 'tm-std' : 'tm-life', key);
      paint(S, spec, was ? null : key); break;
    }
    case 'en-tall': S.importaAct('tm-clear', undefined); paint(S, spec, null); break;
    case 'en-mode': S.importaAct('tm-mode', arg); S.render(false); break;
    case 'en-step': { const n = Number(arg); if (n !== i && n >= 0 && n < st.length && st.slice(0, n).every(s => stepOk(S, spec, s.k))) go(n); break; }
    case 'en-back': if (i > 0) go(i - 1); break;
    case 'en-next': {
      if (!ctaFor(S, spec, i).ok) break;
      if (i < st.length - 1) { go(i + 1); break; }
      const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches, token = ++sh.token;
      sh.opening = spec.game; S.render(true);
      S.later(() => { if (sh.token === token && sh.opening === spec.game) begin(S); }, reduced ? OPEN_MS_REDUCED : OPEN_MS[spec.game] ?? 2400);
      break;
    }
    case 'en-skip': if (sh.opening === spec.game) begin(S); break;
  }
  return true;
}
