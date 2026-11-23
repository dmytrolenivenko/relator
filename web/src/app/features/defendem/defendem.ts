/**
 * «O que defendem»: the pure rules of the page, no imports so tools/test can run them. The page shows what each party wrote in its own
 * election programme, word for word with the page, and how it voted on the laws of the same theme. It never labels, scores or ranks a party
 * (docs/produto.md §2, rules 7 to 9): the order of the parties is drawn at random once per visit.
 * The data is web/public/programas/defendem.json (tools/programas/defendem-data.mjs, from the frozen programmes of tools/frozen/programas).
 */
export type Stance = 'mantem' | 'recusa';
/** One proposal of a programme: id, party, themes, the party's own words, the PDF page, topics (`theme.topic`), what its opening verb says, and its hot-subject topics `h` (folded into `t` and `a` by mergeHot). */
export interface Entry { i: string; p: string; t: string[]; q: string; g: number; a?: string[]; s?: Stance; b?: 1; h?: string[] }
/** A topic: its word-stems `s` (and `n`, words that fence it out) are those of tools/programas/defendem-topics.mjs / defendem-hot.mjs. */
export interface Topic { id: string; label: string; s?: string; n?: string }
export interface Proposal { party: string; theme: string; outcome: 'lei' | 'rejeitada' | 'curso' }

/** Quotes a party shows before «ver mais», the same for every party. */
export const SHOWN = 3;
/** The pseudo-topic of the proposals that fit no topic of their theme. */
export const OTHER = 'outros';

export const RULE_DEFENDEM = 'As frases são do programa eleitoral de 2025 de cada partido, palavra por palavra, com a página (a frase pode trazer hífenes que o PDF pôs no fim de uma linha); só o começo de cada frase vai a negrito. Cada programa foi lido por inteiro e dividido em propostas; todas passaram por verificações de código e uma amostra por revisão humana. O Relator.pt não classifica os partidos, não diz que partido é de esquerda ou de direita e não conta «quem propõe mais»: um programa escrito em listas tem mais propostas do que um escrito em parágrafos. Um programa que não escreve sobre um assunto não é contra nem a favor: o círculo vazio quer dizer só isso. A votação mostra como cada partido votou numa lei do tema; não diz se cumpriu o programa. A AD vota como votaram o PSD e o CDS-PP; o ADN não elegeu deputados e o JPP não publicou um programa nacional. A ordem dos partidos é sorteada em cada visita.';
export const RULE_ASSUNTOS = 'Um assunto junta as propostas do tema que usam as mesmas palavras (por exemplo, «rendas» e «arrendamento»). A lista de palavras de cada assunto é fixa e igual para todos os partidos, sem IA e sem juízo: uma proposta pode estar em mais do que um assunto e algumas ficam em «Outras propostas do tema». Um número é o de propostas desse partido nesse assunto; um partido que escreveu mais propostas não é por isso mais a favor.';

/** A shuffle seeded per visit (mulberry32 + Fisher-Yates), so the order is never an editorial choice and a test can repeat it. */
export function drawOrder<T>(xs: readonly T[], seed: number): T[] {
  let a = seed >>> 0;
  const r = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const out = [...xs];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}

/** A party's proposals in a theme, in the programme's own order (by page). */
export function measuresOf(all: readonly Entry[], party: string, theme: string): Entry[] {
  return all.filter(m => m.p === party && m.t.includes(theme)).sort((x, y) => x.g - y.g || x.i.localeCompare(y.i));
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
/**
 * The share of a party's own proposals by theme (each counted once, under its first theme), largest first, as whole percentages that
 * add up to exactly 100 (largest remainder), so the 100 squares are never one short or over.
 */
export function weightsOf(all: readonly Entry[], party: string, themes: readonly { key: string; label: string }[]): Weight[] {
  const mine = all.filter(e => e.p === party);
  const n = mine.length || 1;
  const raw = themes.map(t => ({ key: t.key, label: t.label, x: (100 * mine.filter(e => e.t[0] === t.key).length) / n }));
  const rows = raw.map(r => ({ key: r.key, label: r.label, pct: Math.floor(r.x), frac: r.x - Math.floor(r.x) }));
  let left = mine.length ? 100 - rows.reduce((s, r) => s + r.pct, 0) : 0;
  for (const r of [...rows].sort((a, b) => b.frac - a.frac || a.label.localeCompare(b.label))) { if (left <= 0) break; r.pct++; left--; }
  return rows.map(r => ({ key: r.key, label: r.label, pct: r.pct })).sort((a, b) => b.pct - a.pct || a.label.localeCompare(b.label));
}

/** Words that mean the same thing in a search: a search for one also finds the others. Stems, so «renda» finds «rendas». */
export const SYNONYMS: readonly (readonly string[])[] = [
  ['renda', 'arrend', 'inquilin', 'senhori'], ['casa', 'habita', 'alojament', 'imove'], ['imposto', 'fiscal', 'irs', 'irc', 'iva', 'imi', 'imt', 'taxa', 'tribut'],
  ['salari', 'ordenad', 'remunera'], ['saude', 'sns', 'hospita', 'medic', 'enfermei', 'consulta'], ['escola', 'ensino', 'educa', 'professor', 'aluno', 'propina'],
  ['jove', 'juventude'], ['empresa', 'pme', 'investiment'], ['trabalh', 'emprego', 'laboral'], ['pensa', 'pensoe', 'reforma', 'reform']
];
export const fold = (s: string): string => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
/** A word becomes its stem (the first 5 letters, or the whole word if shorter) and every synonym group it falls in. */
export function expand(word: string): string[] {
  const w = fold(word), stem = w.length > 5 ? w.slice(0, 5) : w, out = new Set([stem]);
  for (const g of SYNONYMS) if (g.some(x => stem.startsWith(x) || x.startsWith(stem))) g.forEach(x => out.add(x));
  return [...out];
}
/** A word search over the proposals: accents and case ignored; every word must match, by stem or synonym. */
export function search(all: readonly Entry[], q: string): Entry[] {
  const words = fold(q).split(/\s+/).filter(w => w.length > 1);
  if (!words.length) return [];
  const alts = words.map(expand);
  return all.filter(m => { const t = fold(m.q); return alts.every(a => a.some(x => t.includes(x))); });
}

export interface TopicRow { id: string; label: string; counts: Record<string, number>; quotes: Record<string, Entry[]>; holders: string[] }
/** The topic ids an entry has in one theme. */
export const topicsIn = (e: Entry, theme: string): string[] => (e.a ?? []).filter(x => x.startsWith(theme + '.'));

/**
 * «Quem escreve sobre o quê»: one row per topic of a theme, then «Outras propostas do tema» for what fits none. For each party: its proposals in
 * the topic (by page), their number, and the parties that have any (`holders`, in the order given). Rows keep the topics' own order, so a
 * party never moves a row by what it wrote.
 */
export function topicRows(all: readonly Entry[], theme: string, topics: readonly Topic[], parties: readonly string[]): TopicRow[] {
  const inTheme = all.filter(e => e.t.includes(theme) && parties.includes(e.p));
  const mk = (id: string, label: string, pick: (e: Entry) => boolean): TopicRow => {
    const quotes: Record<string, Entry[]> = {}, counts: Record<string, number> = {};
    for (const p of parties) {
      const q = inTheme.filter(e => e.p === p && pick(e)).sort((x, y) => x.g - y.g || x.i.localeCompare(y.i));
      counts[p] = q.length;
      if (q.length) quotes[p] = q;
    }
    return { id, label, counts, quotes, holders: parties.filter(p => counts[p]) };
  };
  return [...topics.map(t => mk(t.id, t.label, e => topicsIn(e, theme).includes(t.id))), mk(`${theme}.${OTHER}`, 'Outras propostas do tema', e => !topicsIn(e, theme).length)];
}

/** The parties named in `?p=AD,PS` that exist, once each, in the order written; fewer than two (or none) = `fallback`. */
export function parseChosen(param: string | null | undefined, valid: readonly string[], fallback: readonly string[]): string[] {
  const got = [...new Set((param ?? '').split(',').map(s => s.trim()).filter(s => valid.includes(s)))];
  return got.length >= 2 ? got : [...fallback];
}
/* ---------- The subject board: the 13 themes and the hot subjects, sized by heat ---------- */

/** A hot subject of defendem.json: topics like a theme, plus the words that pick its bills by title (tools/programas/defendem-hot.mjs). */
export interface HotRow { key: string; label: string; topics: Topic[]; acts: string; actsNot?: string }
/** The fields of a bill that heat reads. */
export interface ActLite { title: string; date: string; committee: string | null }
export interface Subject { key: string; label: string; hot: boolean; recent: number | null; total: number | null; quotes: number; per: Record<string, number> }

/** Heat = bills (laws) that came into Parliament in the last HEAT_DAYS days on the subject. */
export const HEAT_DAYS = 180;
/** The subjects shown as big squares; the rest wait behind «ver mais». */
export const TOP_SUBJECTS = 6;

export const RULE_CALOR = '«Fala-se agora» conta as leis (projetos e propostas de lei) que entraram no Parlamento sobre cada tema nos últimos 180 dias: numa das 13 áreas, as da comissão competente; nos temas quentes, as que têm no título as palavras do tema. É uma regra fixa que se refaz todos os dias; não mede se o tema é importante, nem quem tem razão.';

/**
 * The entries with the hot subjects folded in as if they were themes: a quote that fits a hot topic gets the subject's key in `t` and the topic's
 * id in `a` (after what it already had, so its first theme never changes). Entries with no hot topic are the same objects. The compare view,
 * the stances and the game then need no hot-specific code.
 */
export function mergeHot(entries: readonly Entry[], hot: readonly { key: string }[]): Entry[] {
  const keys = new Set(hot.map(h => h.key));
  return entries.map(e => {
    const h = e.h;
    if (!h?.length) return e;
    const ts = [...new Set(h.map(x => x.split('.')[0]).filter(k => keys.has(k)))];
    return { ...e, t: [...e.t, ...ts.filter(k => !e.t.includes(k))], a: [...(e.a ?? []), ...h] };
  });
}

/** A bill-title test from a hot subject's stems: accents and case ignored, each stem at the start of a word, none of `actsNot` present. */
export function actTest(h: Pick<HotRow, 'acts' | 'actsNot'>): (title: string) => boolean {
  const rx = (x: string): RegExp => new RegExp('(?<![a-z0-9])(?:' + fold(x) + ')', 'u');
  const yes = rx(h.acts), no = h.actsNot ? rx(h.actsNot) : null;
  return title => { const t = fold(title); return yes.test(t) && !(no && no.test(t)); };
}

/**
 * The board: every theme and hot subject with its heat, hottest first (then the one the programmes write most about, then the given order).
 * `acts` null (the file did not load) = heat unknown: sorted by what the programmes write and all squares small, never a made-up number.
 * `themeOfCommittee` is the committee → theme key of core/site/themes.ts.
 */
export function heatBoard(
  themes: readonly { key: string; label: string }[], hot: readonly HotRow[], merged: readonly Entry[], acts: readonly ActLite[] | null,
  themeOfCommittee: (committee: string | null) => string | null, today: Date, days = HEAT_DAYS
): Subject[] {
  const since = new Date(today.getTime() - days * 864e5).toISOString().slice(0, 10);
  const tests = new Map(hot.map(h => [h.key, actTest(h)] as const));
  const rows = [...themes.map(t => ({ ...t, hot: false })), ...hot.map(h => ({ key: h.key, label: h.label, hot: true }))].map((s, order) => {
    const es = merged.filter(e => e.t.includes(s.key)), per: Record<string, number> = {};
    for (const e of es) per[e.p] = (per[e.p] ?? 0) + 1;
    const bills = acts ? acts.filter(a => (s.hot ? tests.get(s.key)!(a.title) : themeOfCommittee(a.committee) === s.key)) : null;
    return { key: s.key, label: s.label, hot: s.hot, recent: bills ? bills.filter(a => (a.date ?? '') >= since).length : null, total: bills ? bills.length : null, quotes: es.length, per, order };
  });
  rows.sort((a, b) => (b.recent ?? 0) - (a.recent ?? 0) || b.quotes - a.quotes || a.order - b.order);
  return rows.map(({ order: _o, ...r }) => r);
}

/* ---------- «Debate»: a subject topic by topic, one card per programme ---------- */

/**
 * A quote split for reading: its first words (up to the first comma, colon or semicolon if that is within 70 characters, else six words) are
 * set in bold. Nothing is added, removed or changed: head + rest is the quote exactly.
 */
export function leadOf(q: string): { head: string; rest: string } {
  const m = q.match(/^(.{12,70}?)([,:;])/);
  const n = m ? m[1].length + 1 : (q.match(/^\s*(?:\S+\s+){0,5}\S+/)?.[0].length ?? 0);
  return { head: q.slice(0, n), rest: q.slice(n) };
}

/**
 * The topic rows of a subject in reading order: the ones most programmes write about first, then by how many proposals they hold in all, then
 * the topics' own order (a stable sort); rows nobody chose a programme for are dropped, and «Outras propostas do tema» comes last. That a topic
 * holds more proposals says nothing about any party, only about the topic.
 */
export function sortDebate(rows: readonly TopicRow[]): TopicRow[] {
  const total = (r: TopicRow): number => Object.values(r.counts).reduce((s, n) => s + n, 0);
  const other = (r: TopicRow): boolean => r.id.endsWith('.' + OTHER);
  const main = rows.filter(r => !other(r) && r.holders.length).map((r, i) => ({ r, i }));
  main.sort((a, b) => b.r.holders.length - a.r.holders.length || total(b.r) - total(a.r) || a.i - b.i);
  return [...main.map(x => x.r), ...rows.filter(r => other(r) && r.holders.length)];
}

/* ---------- «Escreveu / Votou»: the laws of a subject and how each party voted ---------- */

/** A law (projeto or proposta de lei) as the votes file gives it, reduced to what this page reads. */
export interface BillLite { id: string; number: string; title: string; authors: string[]; result: string | null; date: string | null; committee: string | null; positions: Record<string, string | null> | null }
export interface EuAct { kind: 'Regulamento' | 'Diretiva'; ref: string; celex: string }
export const VOTE_LABEL = { F: 'A favor', A: 'Abstenção', C: 'Contra' } as const;

/**
 * The EU acts a law's title names («Regulamentos (UE) 2024/1347, 2024/1348 … Diretiva (UE) 2024/1346»): a regulation is CELEX 3YYYYR####, a
 * directive 3YYYYL####. Read from the title by rule, never kept by hand.
 */
export function euActs(title: string): EuAct[] {
  const out: EuAct[] = [];
  for (const m of title.matchAll(/(20\d\d)\/(\d{3,4})/g)) {
    const before = title.slice(0, m.index), reg = before.lastIndexOf('Regulamento'), dir = before.lastIndexOf('Diretiva');
    if (reg < 0 && dir < 0) continue;
    const d = dir > reg;
    out.push({ kind: d ? 'Diretiva' : 'Regulamento', ref: m[0], celex: '3' + m[1] + (d ? 'L' : 'R') + m[2].padStart(4, '0') });
  }
  return out;
}

/** The parties of a vote in three groups, in the given order inside each. AD voted as PSD and CDS-PP did together; a party not on the line (ADN has no seats) is in none. */
export function voteGroups(positions: Record<string, string | null> | null, parties: readonly string[]): { k: 'F' | 'A' | 'C'; parties: string[] }[] {
  if (!positions) return [];
  return (['F', 'A', 'C'] as const).map(k => ({ k, parties: parties.filter(c => posOf(positions, c) === k) })).filter(g => g.parties.length);
}

/**
 * The laws of one subject that have a recorded vote, once each, newest first. A theme's laws are those of its committee; a hot subject's are
 * the ones whose title has its words (actTest).
 */
export function subjectBills(
  votes: readonly BillLite[], subject: { key: string; hot: boolean; acts?: string; actsNot?: string }, themeOfCommittee: (committee: string | null) => string | null
): BillLite[] {
  const test = subject.hot && subject.acts ? actTest({ acts: subject.acts, actsNot: subject.actsNot }) : null;
  const seen = new Set<string>(), out: BillLite[] = [];
  for (const v of votes) {
    if (!v.positions || !Object.keys(v.positions).length) continue;
    if (test ? !test(v.title) : themeOfCommittee(v.committee) !== subject.key) continue;
    const id = v.number + '|' + v.title;
    if (seen.has(id)) continue;
    seen.add(id); out.push(v);
  }
  return out.sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '') || a.number.localeCompare(b.number));
}

/** Each law under the topics whose words its title has, or under «Outras propostas do tema» (`<theme>.outros`) when it has none. */
export function billsByTopic(bills: readonly BillLite[], topics: readonly Topic[], theme: string): Record<string, BillLite[]> {
  const rx = (x: string): RegExp => new RegExp('(?<![a-z0-9])(?:' + fold(x) + ')', 'u');
  const tests = topics.filter(t => t.s).map(t => ({ id: t.id, yes: rx(t.s!), no: t.n ? rx(t.n) : null }));
  const out: Record<string, BillLite[]> = {};
  for (const b of bills) {
    const t = fold(b.title), ids = tests.filter(x => x.yes.test(t) && !(x.no && x.no.test(t))).map(x => x.id);
    for (const id of ids.length ? ids : [theme + '.' + OTHER]) (out[id] ??= []).push(b);
  }
  return out;
}

/** How one party voted on a law: AD as PSD did (CDS-PP when PSD is missing); a party not on the line (ADN has no seats) is null. */
export function posOf(positions: Record<string, string | null> | null, code: string): 'F' | 'A' | 'C' | null {
  if (!positions) return null;
  const v = code === 'AD' ? positions['PSD'] ?? positions['CDS-PP'] ?? null : positions[code] ?? null;
  return v === 'F' || v === 'A' || v === 'C' ? v : null;
}

/* ---------- «Comparar»: the grid, topics × parties ---------- */

/** The diameter of a dot in the grid, in px: its area grows with the count (square root), from `min` for one proposal to `max` for the largest cell of the grid; 0 for none. */
export function dotSize(n: number, largest: number, min = 8, max = 30): number {
  if (n <= 0 || largest <= 0) return 0;
  return Math.round(min + (max - min) * Math.sqrt(Math.min(n, largest) / largest));
}

/* ---------- «Um partido» with a second one: face to face ---------- */

/**
 * Two parties on one subject: the topics either writes on, in sortDebate order but the ones both write on first (a stable split, so
 * neither party moves a row by what it wrote); `both` counts those; `neither` lists the topics none of the two writes on.
 * «Outras propostas do tema» is never a duel row.
 */
export function duel(rows: readonly TopicRow[], a: string, b: string): { rows: TopicRow[]; both: number; neither: TopicRow[] } {
  const main = rows.filter(r => !r.id.endsWith('.' + OTHER));
  const sorted = sortDebate(main);
  const two = sorted.filter(r => r.counts[a] && r.counts[b]), one = sorted.filter(r => !!r.counts[a] !== !!r.counts[b]);
  return { rows: [...two, ...one], both: two.length, neither: main.filter(r => !r.counts[a] && !r.counts[b]) };
}

/** The laws on which at least one of two parties voted, in the given order, each with both votes and whether they match; `same` counts the matches. */
export function voteMatch(bills: readonly BillLite[], a: string, b: string): { rows: { bill: BillLite; a: 'F' | 'A' | 'C' | null; b: 'F' | 'A' | 'C' | null; same: boolean }[]; same: number } {
  const rows = bills.map(bill => { const x = posOf(bill.positions, a), y = posOf(bill.positions, b); return { bill, a: x, b: y, same: !!x && x === y }; }).filter(r => r.a || r.b);
  return { rows, same: rows.filter(r => r.same).length };
}
