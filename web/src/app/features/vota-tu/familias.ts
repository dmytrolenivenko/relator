/*
 * Near-twin bills (the panel of 2026-11-23): Parliament debates the parties' bills on one subject together, so seven bills on who chairs
 * the hospital boards reach the vote on the same day in the same committee. A reader asked about all seven answers the same question
 * seven times. A FAMILY is such a group: same committee, same day of the first vote, and titles that share at least two meaningful words
 * (single link inside the day). Families are a preference, never a filter: a game deals a law whose twin it already showed only when
 * nothing fresh is left. Pure functions, no DOM; tested in tools/test/vota-tu-familias.test.mjs.
 */

export interface FamLaw { id: string; title: string; theme: string; date: string }

/** Words that say nothing about the subject of a bill title (the verbs and nouns every title uses). Compared without accents. */
const STOP = new Set(('altera alteracao alteracoes procede primeira segunda terceira quarta quinta sexta setima oitava nona decima regime juridico juridica ' +
  'estabelece aprovado aprovada aprova decreto codigo garante reforca reforco cria criacao institui define promove preve sobre artigo artigos diploma ' +
  'diplomas medidas medida direito direitos regras normas termos ambito aplicavel aplicacao relativo relativa partir atual todos todas pelo pela pelos ' +
  'pelas entre outros outras janeiro fevereiro marco abril maio junho julho agosto setembro outubro novembro dezembro deste desta nacional publico publica ' +
  'autoriza governo assegura consagra determina').split(' '));

/** The meaningful words of a title: 5 letters or more, no accents, no stop word, no number, nothing in brackets. */
export function titleWords(title: string): Set<string> {
  const plain = title.replace(/\(.*?\)/g, ' ').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  return new Set(plain.split(/[^a-z0-9]+/).filter(w => w.length >= 5 && !STOP.has(w) && !/^\d+$/.test(w)));
}

/** Each law's family: the id of the first law of its group (a law alone is its own family). */
export function familiesOf(laws: readonly FamLaw[]): Map<string, string> {
  const day = new Map<string, FamLaw[]>();
  for (const l of laws) { const k = `${l.theme}|${l.date}`; const g = day.get(k); if (g) g.push(l); else day.set(k, [l]); }
  const out = new Map<string, string>();
  for (const g of day.values()) {
    const w = g.map(l => titleWords(l.title)), root = g.map((_, i) => i);
    const find = (i: number): number => root[i] === i ? i : (root[i] = find(root[i]));
    for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) {
      let s = 0;
      for (const x of w[i]) if (w[j].has(x) && ++s >= 2) break;
      if (s >= 2) root[find(j)] = find(i);
    }
    g.forEach((l, i) => out.set(l.id, g[find(i)].id));
  }
  return out;
}

/**
 * Laws on the same SUBJECT across days and committees (panel round 2: the rent freeze came three times in one sitting, as bills of three parties
 * voted on different days). Two laws are `similar` when their titles share at least `min` meaningful words. Returns, for a law id, the ids of the
 * other laws that are similar to it. Built once per pool: an index word → laws, so it stays cheap on 500 laws.
 */
export function similarIndex(laws: readonly FamLaw[], min = 3): (id: string) => string[] {
  const words = new Map<string, Set<string>>(), byWord = new Map<string, string[]>();
  for (const l of laws) { const w = titleWords(l.title); words.set(l.id, w); for (const x of w) { const a = byWord.get(x); if (a) a.push(l.id); else byWord.set(x, [l.id]); } }
  const memo = new Map<string, string[]>();
  return id => {
    const hit = memo.get(id); if (hit) return hit;
    const n = new Map<string, number>();
    for (const x of words.get(id) ?? []) for (const o of byWord.get(x) ?? []) if (o !== id) n.set(o, (n.get(o) ?? 0) + 1);
    const out = [...n].filter(([, k]) => k >= min).map(([o]) => o);
    memo.set(id, out); return out;
  };
}
