/*
 * «A tua vida primeiro» (docs/arquivo/plano-vida-primeiro.md): the first screen of a Vota tu game asks what weighs on the reader's life,
 * not which parliamentary committee. Eight life cards, only what weighs on most people; every other theme stays behind «Escolher por
 * tema». Each card is a FIXED table, reviewed by a person: the programme topics it opens (ids in programas/defendem.json) and the
 * game's theme picks its laws come from (pick keys as `inPick` reads them, `tema:sub`). No AI, no guessing at runtime.
 *
 * Privacy: the picks live in the game's own state on this device only; never in track(), never in a share image.
 */

export interface LifeCard {
  /** Stable id, saved with a journey. */
  id: string;
  /** Shown before the label. */
  icon: string;
  label: string;
  /** Programme topics, the most common worry first. */
  topics: readonly string[];
  /** The game's theme picks (`tema:sub`) whose laws the cards are dealt from, first one first. */
  picks: readonly string[];
}

export const VIDA: readonly LifeCard[] = [
  { id: 'casa', icon: '🏠', label: 'Casa', topics: ['habitacao.rendas', 'habitacao.compra'], picks: ['economia:habitacao'] },
  { id: 'saude', icon: '🩺', label: 'Médico e urgências', topics: ['saude.primarios', 'saude.urgencias'], picks: ['social:saude'] },
  { id: 'salario', icon: '💶', label: 'Salário e custo de vida', topics: ['trabalho.salarios', 'economia.energia', 'economia.consumidores'], picks: ['social:trabalho', 'economia:economia'] },
  { id: 'impostos', icon: '🧾', label: 'Impostos', topics: ['financas.irs'], picks: ['estado:financas'] },
  { id: 'pensoes', icon: '👵', label: 'Pensões', topics: ['trabalho.pensoes'], picks: ['social:trabalho'] },
  { id: 'filhos', icon: '👶', label: 'Filhos e escola', topics: ['educacao.pre', 'educacao.escola'], picks: ['educacao:educacao'] },
  { id: 'seguranca', icon: '🛡️', label: 'Segurança', topics: ['justica.policia'], picks: ['seguranca:justica'] },
  { id: 'imigracao', icon: '🌍', label: 'Imigração', topics: ['justica.imigracao'], picks: ['seguranca:justica'] }
];

/** At most this many life cards, as the theme pickers allow at most 3 themes. */
export const MAX_VIDA = 3;

export const lifeCard = (id: string): LifeCard | undefined => VIDA.find(v => v.id === id);

/** Toggle a life card in the reader's picks (in tap order), never more than `max`. Returns a new list. */
export function toggleLife(sel: readonly string[], id: string, max = MAX_VIDA): string[] {
  if (sel.includes(id)) return sel.filter(x => x !== id);
  return lifeCard(id) && sel.length < max ? [...sel, id] : [...sel];
}

/**
 * Round-robin over the picked cards, in tap order: every card's 1st item, then every card's 2nd, … Duplicates are dropped, and `ok`
 * decides on each item given what is already taken (a limit, a missing speaker). So three cards each get their first item in before
 * any card gets a second one.
 */
function roundRobin(lists: readonly (readonly string[])[], ok: (taken: readonly string[], x: string) => boolean): string[] {
  const out: string[] = [], depth = Math.max(0, ...lists.map(l => l.length));
  for (let k = 0; k < depth; k++) for (const l of lists) { const x = l[k]; if (x !== undefined && !out.includes(x) && ok(out, x)) out.push(x); }
  return out;
}

/** The game's theme picks of the life cards, round-robin in tap order, at most `max` (3, the games' limit). */
export function picksOfLife(ids: readonly string[], max = 3): string[] {
  return roundRobin(ids.map(id => lifeCard(id)?.picks ?? []), taken => taken.length < max);
}

/** The programme topics of the life cards, round-robin in tap order; `ok` holds the game's own limits (count, themes, speakers). */
export function topicsOfLife(ids: readonly string[], ok: (taken: readonly string[], topic: string) => boolean): string[] {
  return roundRobin(ids.map(id => lifeCard(id)?.topics ?? []), ok);
}

/** The life cards (of the reader's picks) a law's theme belongs to: why this card was dealt. */
export function lifeOfLaw(ids: readonly string[], inPick: (pick: string) => boolean): LifeCard[] {
  return ids.map(lifeCard).filter((v): v is LifeCard => !!v && v.picks.some(inPick));
}
