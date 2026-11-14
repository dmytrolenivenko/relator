/**
 * «O que defendem»: the pure rules of the page, no imports so tools/test can run them. The page shows what each party wrote in its
 * own election program, word for word with the page, and counts what it proposed in Parliament. It never labels, scores or ranks a
 * party (docs/produto.md §2, rules 7 to 9): the order of the parties is drawn at random once per visit.
 */
export interface Measure { id: string; party: string; theme: string; text: string; page: number; idea?: string }
export interface Proposal { party: string; theme: string; outcome: 'lei' | 'rejeitada' | 'curso' }

/** Measures each party shows before «ver mais», the same for every party. */
export const SHOWN = 2;

export const RULE_DEFENDEM = 'As frases são do programa eleitoral de cada partido, palavra por palavra, com a página. O título curto por cima de uma frase é resumido com IA e serve só para encontrar a medida: o que conta é a frase do partido.Cada partido mostra o mesmo número de frases antes de «ver mais». A ordem dos partidos é sorteada em cada visita. «No Parlamento» conta as propostas de lei que o partido entregou nesse tema, com o resultado oficial de cada uma. O Relator.pt não classifica os partidos.';
export const RULE_PESO = 'Peso = páginas do programa dedicadas ao tema, a dividir pelo total de páginas. «Outros» são os temas que esta página ainda não separa.';

/** A shuffle seeded per visit (mulberry32 + Fisher-Yates), so the order is never an editorial choice and a test can repeat it. */
export function drawOrder<T>(xs: readonly T[], seed: number): T[] {
  let a = seed >>> 0;
  const r = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const out = [...xs];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}

/** A party's measures in a theme, in the program's own order (by page). */
export function measuresOf(all: readonly Measure[], party: string, theme: string): Measure[] {
  return all.filter(m => m.party === party && m.theme === theme).sort((x, y) => x.page - y.page || x.id.localeCompare(y.id));
}

export interface ActCount { total: number; lei: number; rejeitada: number; curso: number }
/** What a party proposed in Parliament in a theme, by official outcome. */
export function actsOf(all: readonly Proposal[], party: string, theme: string): ActCount {
  const mine = all.filter(a => a.party === party && a.theme === theme);
  return { total: mine.length, lei: mine.filter(a => a.outcome === 'lei').length, rejeitada: mine.filter(a => a.outcome === 'rejeitada').length, curso: mine.filter(a => a.outcome === 'curso').length };
}

/** One line for the Parliament count, or the fact that there is none. */
export function actsLine(c: ActCount): string {
  if (!c.total) return 'Não entregou propostas de lei neste tema.';
  const bits = [c.lei && `${c.lei} ${c.lei === 1 ? 'virou' : 'viraram'} lei`, c.rejeitada && `${c.rejeitada} ${c.rejeitada === 1 ? 'rejeitada' : 'rejeitadas'}`, c.curso && `${c.curso} em curso`].filter(Boolean);
  return `${c.total} ${c.total === 1 ? 'proposta' : 'propostas'} de lei: ${bits.join(', ')}.`;
}

export interface Weight { key: string; label: string; pct: number }
/** The program's pages by theme, largest first, with «Outros» last for what is left (never negative). */
export function weightsOf(weights: Readonly<Record<string, number>>, themes: readonly { key: string; label: string }[]): Weight[] {
  const rows = themes.map(t => ({ key: t.key, label: t.label, pct: weights[t.key] ?? 0 })).sort((a, b) => b.pct - a.pct || a.label.localeCompare(b.label));
  const rest = Math.max(0, 100 - rows.reduce((s, r) => s + r.pct, 0));
  return [...rows, { key: 'outros', label: 'Outros', pct: rest }];
}

/** Words that mean the same thing in a search: a search for one also finds the others. Stems, so «renda» finds «rendas». */
export const SYNONYMS: readonly (readonly string[])[] = [
  ['renda', 'arrend', 'inquilin', 'senhori'], ['casa', 'habita', 'alojament', 'imove'], ['imposto', 'fiscal', 'irs', 'irc', 'iva', 'imi', 'imt', 'taxa'],
  ['salari', 'ordenad', 'remunera'], ['saude', 'sns', 'hospita', 'medic', 'enfermei', 'consulta'], ['escola', 'ensino', 'educa', 'professor', 'aluno', 'propina'],
  ['jove', 'juventude'], ['empresa', 'pme', 'investiment'], ['trabalh', 'emprego', 'laboral']
];
/** A word becomes its stem (the first 5 letters, or the whole word if shorter) and every synonym group it falls in. */
export function expand(word: string): string[] {
  const w = fold(word), stem = w.length > 5 ? w.slice(0, 5) : w, out = new Set([stem]);
  for (const g of SYNONYMS) if (g.some(x => stem.startsWith(x) || x.startsWith(stem))) g.forEach(x => out.add(x));
  return [...out];
}

/** A word search over the measures: accents and case ignored; every word must match, by stem or synonym. */
export const fold = (s: string): string => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export function search(all: readonly Measure[], q: string): Measure[] {
  const words = fold(q).split(/\s+/).filter(w => w.length > 1);
  if (!words.length) return [];
  const alts = words.map(expand);
  return all.filter(m => { const t = fold(m.text); return alts.every(a => a.some(x => t.includes(x))); });
}

export interface IdeaRow { id: string; label: string; holders: string[]; quotes: Record<string, Measure[]> }
/**
 * «Quem defende o quê»: one row per idea of a theme (an idea groups the measures that ask for the same thing), one column per party,
 * a mark where the party's program has a measure of that idea. Rows with most parties first; no party is placed or ranked.
 */
export function ideaMatrix(all: readonly Measure[], ideas: readonly { id: string; label: string }[], parties: readonly string[]): IdeaRow[] {
  return ideas.map(i => {
    const quotes: Record<string, Measure[]> = {};
    for (const p of parties) { const q = all.filter(m => m.idea === i.id && m.party === p).sort((x, y) => x.page - y.page); if (q.length) quotes[p] = q; }
    return { id: i.id, label: i.label, holders: parties.filter(p => quotes[p]), quotes };
  }).sort((a, b) => b.holders.length - a.holders.length || a.label.localeCompare(b.label));
}

/** «Quem escreve o mesmo»: for one party, how many of its ideas each other party also wrote, most first. */
export function sharedIdeas(all: readonly Measure[], party: string, parties: readonly string[]): { code: string; n: number; of: number }[] {
  const ideasOf = (p: string) => new Set(all.filter(m => m.party === p && m.idea).map(m => m.idea!));
  const mine = ideasOf(party);
  return parties.filter(p => p !== party).map(p => { const o = ideasOf(p); return { code: p, n: [...mine].filter(i => o.has(i)).length, of: mine.size }; })
    .sort((a, b) => b.n - a.n || a.code.localeCompare(b.code));
}

/** The program as 100 squares (a waffle): each square is 1% of the pages, coloured by theme, «Outros» last. */
export function waffle(weights: readonly Weight[]): string[] {
  const out: string[] = [];
  for (const w of weights) for (let i = 0; i < w.pct && out.length < 100; i++) out.push(w.key);
  while (out.length < 100) out.push('outros');
  return out;
}

export interface DuelIdea { id: string; label: string; a: Measure[]; b: Measure[] }
export interface Duel { onlyA: DuelIdea[]; both: DuelIdea[]; onlyB: DuelIdea[] }
/**
 * «Frente a frente»: the ideas of a list split three ways for two parties: only A's program has it, both do, only B's does. Ideas
 * neither holds are left out. Each side keeps its own quotes by page; the lists keep the ideas' given order. Swapping A and B swaps
 * onlyA and onlyB and nothing else, so neither side is ever the reference.
 */
export function duel(all: readonly Measure[], ideas: readonly { id: string; label: string }[], a: string, b: string): Duel {
  const of = (p: string, id: string) => all.filter(m => m.party === p && m.idea === id).sort((x, y) => x.page - y.page || x.id.localeCompare(y.id));
  const out: Duel = { onlyA: [], both: [], onlyB: [] };
  for (const i of ideas) {
    const row = { id: i.id, label: i.label, a: of(a, i.id), b: a === b ? [] : of(b, i.id) };
    if (a === b) { if (row.a.length) out.both.push({ ...row, b: row.a }); continue; }
    if (row.a.length && row.b.length) out.both.push(row); else if (row.a.length) out.onlyA.push(row); else if (row.b.length) out.onlyB.push(row);
  }
  return out;
}
