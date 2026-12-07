import type { Shared } from './vota-tu-shared';
import { ALL_GAMES } from './catalogo';
import type { Law } from './vota-tu-data';

/*
 * The first screen of every Vota tu game (docs/design.md §13.1, «Every game's first screen», plan docs/ToDo/plano-biblioteca-padrao.md §2.4).
 * One order, one wording, one button: strip (no step, no «Recomeçar») → the question as the title (the game's name is the strip, its minutes the
 * small tag) → the game's own block (`extra`) → «Com quem jogas?» → «O que queres mudar?» (the tile count is the bare number, the unit is said once
 * in the status line) → the sticky bar with ONE status line and ONE full-width «Começar» → one short «Regra» fold.
 * A game's file passes what is its own (its floor, its count, its block, its start action) and writes no other copy for these pieces.
 */
export interface EntryOpts {
  /** The catalogo id: its question is the title, its minutes the tag, its `rule` the fold, its name the strip. */
  game: string;
  /** Extra class(es) on the screen, for the game's own look (`mini`, `ac`, `mj`). */
  cls?: string;
  /** One optional line under the title, ≤ 90 characters (may hold <b>). */
  lead?: string;
  /** The game's own block, between the title and the pickers (A dois' names, Às cegas' favourite party, Dizem e fazem?' three lanes). */
  extra?: string;
  /** «Com quem jogas?»: `false` = none. `max` only changes the wording; the game enforces it. */
  field?: false | { min?: number; max?: number; note?: string };
  /** «O que queres mudar?»: `false` = none. `unit` is the noun on the tiles' accessible name and in the hint under the title. */
  topics?: false | { optional?: boolean; pool?: readonly Law[]; count?: (key: string) => number; unit?: [string, string] };
  /** Built by `entryStatus()`. */
  status: { ready: boolean; say: string };
  /** The start tap; `label` defaults to «Começar». */
  start: { act: string; label?: string };
  /** The SHORT rule (catalogo `rule` by default), 3 sentences at most. */
  rule?: string;
  /** Wraps everything after the strip (Às cegas' bracket frame). */
  wrap?: (inner: string) => string;
}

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
  /** A short sentence appended to the ready line (a game's own caveat). Literal text, never user data. */
  tail?: string;
}

/** «Com quem jogas?» for a game whose own screen keeps its pick (O teu percurso, act 1): the same picker as every entry, drawn from `sel`. */
export const fieldBlock = (S: Shared, o: { min?: number; max?: number; note?: string; sel?: readonly string[] }): string => S.fieldPicker(o);

/** How many more parties the field needs to reach the game's floor: 0 when «Todos» or already enough. */
export const fieldShort = (S: Shared, min: number): number => { const k = S.fieldSel().length; return k && !S.fieldReady(min) ? min - k : 0; };

/** The one hint wording, singular «tu» in every game; `ready` is whether «Começar» is on. */
export function entryStatus(o: EntryState): { ready: boolean; say: string } {
  const [one, many] = o.noun ?? ['lei', 'leis'], where = o.names ? `de ${o.names}` : 'de todos os temas';
  if (o.loading) return { ready: false, say: 'A carregar…' };
  if (o.missing) return { ready: false, say: 'Os dados deste jogo não estão disponíveis agora.' };
  if (o.needTopic) return { ready: false, say: 'Escolhe pelo menos 1 tema.' };
  if (o.fieldShort > 0) return { ready: false, say: `Escolhe mais ${o.fieldShort} ${o.fieldShort === 1 ? 'partido' : 'partidos'}, ou Todos.` };
  if (o.n < o.need) return { ready: false, say: `Só ${o.n} ${o.n === 1 ? one : many}${o.names ? ` em ${o.names}` : ''}. ${o.names ? 'Junta outro tema.' : 'Junta mais partidos.'}` };
  return { ready: true, say: `${o.n} ${o.n === 1 ? one : many} ${where}.${o.tail ? ' ' + o.tail : ''}` };
}

export function entry(S: Shared, o: EntryOpts): string {
  const g = ALL_GAMES.find(x => x.id === o.game);
  if (!g) throw new Error('entry: unknown game ' + o.game);
  const head = `<header class="entry-h"><p class="entry-k kick">${g.min} min</p><h1>${S.esc(g.ask)}</h1>${o.lead ? `<p class="entry-lead">${o.lead}</p>` : ''}</header>`;
  const f = o.field === false ? '' : fieldBlock(S, o.field ?? {});
  const t = o.topics === false ? '' : S.importa(o.topics ?? {});
  const go = `<div class="ready"><p role="status">${o.status.say}</p><button class="btn primary wide" data-act="${o.start.act}" ${o.status.ready ? '' : 'disabled'}>${S.esc(o.start.label ?? 'Começar')}</button></div>`;
  const inner = `${head}${o.extra ?? ''}${f}${t}${go}${S.ruleBox(o.rule ?? g.rule)}`;
  return S.bar(g.name, '', 'Jogos', false) + (o.wrap ? o.wrap(inner) : `<div class="scr entry${o.cls ? ' ' + o.cls : ''}">${inner}</div>`);
}
