/**
 * «O que defendem»: the pure rules of the page, no imports so tools/test can run them. The page shows what each party wrote in its own
 * election programme, word for word with the page, and counts what it proposed in Parliament. It never labels, scores or ranks a party
 * (docs/produto.md §2, rules 7 to 9): the order of the parties is drawn at random once per visit.
 * The data is web/public/programas/defendem.json (tools/programas/defendem-data.mjs, from the frozen programmes of tools/frozen/programas).
 */
export type Stance = 'mantem' | 'recusa';
/** One proposal of a programme: id, party, themes, the party's own words, the PDF page, topics (`theme.topic`), and what its opening verb says. */
export interface Entry { i: string; p: string; t: string[]; q: string; g: number; a?: string[]; s?: Stance; b?: 1 }
export interface Topic { id: string; label: string }
export interface Proposal { party: string; theme: string; outcome: 'lei' | 'rejeitada' | 'curso' }

/** Quotes a party shows before «ver mais», the same for every party. */
export const SHOWN = 3;
/** The pseudo-topic of the proposals that fit no topic of their theme. */
export const OTHER = 'outros';

export const RULE_DEFENDEM = 'As frases são do programa eleitoral de cada partido, palavra por palavra, com a página (a frase pode trazer hífenes que o PDF pôs no fim de uma linha). Cada programa foi lido por inteiro e dividido em propostas; todas passaram por verificações de código e uma amostra por revisão humana de IA. O Relator.pt não classifica os partidos, não diz que partido é de esquerda ou de direita e não conta «quem propõe mais»: um programa escrito em listas tem mais linhas do que um escrito em parágrafos. A ordem dos partidos é sorteada em cada visita. «No Parlamento» conta as propostas de lei que o partido entregou nesse tema, com o resultado oficial de cada uma. O ADN não elegeu deputados: não tem propostas no Parlamento. O JPP não publicou um programa nacional.';
export const RULE_ASSUNTOS = 'Um assunto junta as propostas do tema que usam as mesmas palavras (por exemplo, «rendas» e «arrendamento»). A lista de palavras de cada assunto é fixa e igual para todos os partidos, sem IA e sem juízo: uma proposta pode estar em mais do que um assunto e algumas ficam em «Outras propostas do tema». Um número é o de propostas desse partido nesse assunto; um partido que escreveu mais propostas não é por isso mais a favor.';
export const RULE_COMPARAR = 'Escolhe dois ou mais partidos. «Nos dois / em todos» são os assuntos em que cada um dos escolhidos tem pelo menos uma proposta; «Só em alguns» os que só uma parte dos escolhidos tem; «Só no …» os que só um tem. Ter uma proposta sobre um assunto não quer dizer que duas propostas peçam o mesmo: abre o assunto e lê as frases. Um assunto sem proposta num programa não quer dizer que o partido seja contra: quer dizer que o programa não fala disso.';
export const RULE_MANTEM = 'Um programa quase nunca diz «queremos que fique como está». Só incluímos o que o próprio partido escreve a abrir com «manter», «continuar», «preservar» ou «conservar» (quer manter) e com «não» + verbo, «rejeitar», «recusar» ou «opor-se» (diz que não quer). É a primeira palavra da frase, nada mais: não lemos a frase nem adivinhamos. O resto do programa propõe mudanças ou coisas novas. O que um programa não diz nunca conta como querer manter.';
export const RULE_PESO = 'Cada quadrado é 1% das propostas do próprio programa, pelo tema de cada uma. Mostra onde o programa escreve mais, não compara programas: um escrito em listas tem mais propostas do que um em parágrafos.';
export const RULE_IGUAL = 'Conta os assuntos em que este partido tem propostas e que o outro também tem. Não diz se as propostas pedem o mesmo, nem como votaram.';
export const RULE_INTERESSE = 'Marca os assuntos que te importam. Mostramos, partido a partido, em quantos desses assuntos o programa tem pelo menos uma proposta. É presença e não acordo: não sabemos se concordas com o que cada um escreveu, e a ordem dos partidos é a do sorteio. As marcas ficam só neste separador.';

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

/** The program as 100 squares (a waffle): each square is 1% of the proposals, coloured by theme. */
export function waffle(weights: readonly Weight[]): string[] {
  const out: string[] = [];
  for (const w of weights) for (let i = 0; i < w.pct && out.length < 100; i++) out.push(w.key);
  while (out.length < 100) out.push(OTHER);
  return out;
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

export interface Groups { all: TopicRow[]; some: TopicRow[]; only: { party: string; rows: TopicRow[] }[]; none: TopicRow[] }
/**
 * The topics of a comparison in four groups: every chosen party has proposals in it (`all`), some do (`some`), exactly one does (`only`, by
 * party), none does (`none`). With two parties there is no `some`. «Outras propostas» is never in a group (it is not a topic), and a row
 * keeps its place by the given order of topics, so the order says nothing about the parties.
 */
export function groupRows(rows: readonly TopicRow[], chosen: readonly string[]): Groups {
  const out: Groups = { all: [], some: [], only: chosen.map(party => ({ party, rows: [] })), none: [] };
  for (const r of rows) {
    if (r.id.endsWith('.' + OTHER)) continue;
    const h = chosen.filter(p => r.counts[p]);
    if (!h.length) out.none.push(r);
    else if (h.length === chosen.length) out.all.push(r);
    else if (h.length === 1) out.only.find(o => o.party === h[0])!.rows.push(r);
    else out.some.push(r);
  }
  return out;
}

/** Proposals of the chosen parties in a theme that open with «manter…» / «não…»: grouped by stance, then party, in the given order. */
export function stanceOf(all: readonly Entry[], theme: string, parties: readonly string[], stance: Stance): { party: string; items: Entry[] }[] {
  return parties.map(party => ({ party, items: measuresOf(all, party, theme).filter(e => e.s === stance) })).filter(x => x.items.length);
}

/** «Quem escreve o mesmo»: for one party, how many of its topics each other party also has proposals in, most first. */
export function sharedTopics(all: readonly Entry[], party: string, parties: readonly string[]): { code: string; n: number; of: number }[] {
  const of = (p: string) => new Set(all.filter(e => e.p === p).flatMap(e => e.a ?? []));
  const mine = of(party);
  return parties.filter(p => p !== party).map(p => { const o = of(p); return { code: p, n: [...mine].filter(x => o.has(x)).length, of: mine.size }; })
    .sort((a, b) => b.n - a.n || a.code.localeCompare(b.code));
}

/** «Os teus assuntos»: for each party, how many of the marked topics it has proposals in (presence, not agreement), in the order given. */
export function interestOverlap(all: readonly Entry[], marked: ReadonlySet<string>, parties: readonly string[]): { code: string; n: number; of: number }[] {
  return parties.map(code => { const has = new Set(all.filter(e => e.p === code).flatMap(e => e.a ?? [])); return { code, n: [...marked].filter(t => has.has(t)).length, of: marked.size }; });
}

/** The parties named in `?p=AD,PS` that exist, once each, in the order written; fewer than two (or none) = `fallback`. */
export function parseChosen(param: string | null | undefined, valid: readonly string[], fallback: readonly string[]): string[] {
  const got = [...new Set((param ?? '').split(',').map(s => s.trim()).filter(s => valid.includes(s)))];
  return got.length >= 2 ? got : [...fallback];
}
/** Add or remove a party from a choice; never fewer than two. */
export function toggleChosen(chosen: readonly string[], code: string): string[] {
  if (chosen.includes(code)) return chosen.length > 2 ? chosen.filter(c => c !== code) : [...chosen];
  return [...chosen, code];
}

/* ---------- «Às cegas»: pick topics, agree with quotes you cannot see the party of, then the masks come off ---------- */

/** A game round: one topic, up to CARDS_PER_ROUND quotes of different parties, in a drawn order. */
export interface Round { topic: string; cards: Entry[] }
export const CARDS_PER_ROUND = 4;
export const MAX_GAME_TOPICS = 5;
/** A topic is playable when at least this many programmes have a quote in it that can be shown blind. */
export const MIN_GAME_PARTIES = 3;

export const RULE_JOGO = 'Escolhes até cinco assuntos. Em cada um aparecem até quatro frases de programas diferentes, sem o nome do partido, em ordem sorteada: marcas as que subscreves (todas, algumas ou nenhuma). No fim vês de quem era cada frase. Só entram frases que se leem sozinhas (de 8 a 22 palavras, inteiras, sem o nome de nenhum partido), palavra por palavra, com a página. Os partidos que aparecem em cada assunto são sorteados entre os que têm frases sobre ele, dando a vez a quem apareceu menos, para que nenhum apareça muito mais do que os outros. Conta só as tuas escolhas, numa amostra pequena: é um ponto de partida para comparar, não uma recomendação de voto.';

const rng = (seed: number): (() => number) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

/** The parties with at least one quote that can be shown blind in a topic, in the order given. */
export function blindHolders(all: readonly Entry[], topic: string, parties: readonly string[]): string[] {
  const has = new Set(all.filter(e => e.b && (e.a ?? []).includes(topic)).map(e => e.p));
  return parties.filter(p => has.has(p));
}

/**
 * The rounds of a game, the same for the same seed (so a reload resumes it). Per topic: the parties that have a blind quote in it, the
 * ones shown least so far first (ties by the seeded draw), at most CARDS_PER_ROUND; one quote each, drawn; the cards in a drawn order.
 * A quote never comes back in a later round.
 */
export function dealRounds(all: readonly Entry[], topics: readonly string[], parties: readonly string[], seed: number, per = CARDS_PER_ROUND): Round[] {
  const r = rng(seed), shown = new Map(parties.map(p => [p, 0])), used = new Set<string>(), out: Round[] = [];
  const order = drawOrder(parties, seed);
  for (const topic of topics) {
    const pool = all.filter(e => e.b && (e.a ?? []).includes(topic) && !used.has(e.i));
    const holders = order.filter(p => pool.some(e => e.p === p)).sort((a, b) => shown.get(a)! - shown.get(b)!);
    const cards: Entry[] = [];
    for (const p of holders.slice(0, per)) {
      const mine = pool.filter(e => e.p === p).sort((x, y) => x.i.localeCompare(y.i));
      const pick = mine[Math.floor(r() * mine.length)];
      cards.push(pick); used.add(pick.i); shown.set(p, shown.get(p)! + 1);
    }
    out.push({ topic, cards: drawOrder(cards, Math.floor(r() * 1e9)) });
  }
  return out;
}

export interface Tally { code: string; n: number; of: number }
/**
 * The masks off: for each party that was shown, how many of its quotes the reader agreed with (`n`) out of how many were shown (`of`). Most
 * agreed first; then the fewer shown (2 of 2 before 2 of 3); then the order given. A party that was never shown is left out.
 */
export function tallyAgree(rounds: readonly Round[], picked: ReadonlySet<string>, parties: readonly string[]): Tally[] {
  const m = new Map<string, Tally>();
  for (const c of rounds.flatMap(x => x.cards)) {
    const t = m.get(c.p) ?? { code: c.p, n: 0, of: 0 };
    t.of++; if (picked.has(c.i)) t.n++;
    m.set(c.p, t);
  }
  return [...m.values()].sort((a, b) => b.n - a.n || a.of - b.of || parties.indexOf(a.code) - parties.indexOf(b.code));
}

/** The parties to open «Comparar» with after a game: those the reader agreed with most (ties kept, up to 4), always at least two. */
export function compareAfter(t: readonly Tally[]): string[] {
  const agreed = t.filter(x => x.n > 0);
  if (!agreed.length) return t.slice(0, 2).map(x => x.code);
  const cut = agreed[Math.min(2, agreed.length - 1)].n, top = agreed.filter(x => x.n >= cut).slice(0, 4).map(x => x.code);
  return top.length >= 2 ? top : [...top, ...t.filter(x => !top.includes(x.code)).slice(0, 2 - top.length).map(x => x.code)];
}
