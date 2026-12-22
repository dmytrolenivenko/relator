import { Position, VotesFile } from '../../core/models/vote.models';
import { PartiesFile } from '../../core/models/party.models';
import type { ResumoItem } from '../../core/models/resumos.models';
import type { ExplicacaoItem } from '../../core/models/explicacoes.models';
import type { PrimeiraCard } from './primeira';
import { pastDeadline } from './deadline';

/** What the games read about one law's text: its summary entry (resumos.json) with its AI package (ia/explicacoes.json) laid over it. */
export type LawText = ResumoItem & { explicacao?: ExplicacaoItem };
/**
 * One AI text per law (docs/ToDo/plano-textos-ia.md): when the law has a package, its card text and simple title replace the summary's
 * `cardText`/`plainTitle` in every game, and the package rides along for the «Ler mais» fold. Without one the summary entry is used as it is.
 * No summary entry, no text: a package is only published for the bytes the summary was made from (buildPackages), so it never comes alone.
 */
export function withPackage(r: ResumoItem | null, p: ExplicacaoItem | null | undefined): LawText | null {
  if (!r) return null;
  if (!p) return r;
  return { ...r, cardText: p.cardText, plainTitle: p.tituloSimples ?? r.plainTitle, explicacao: p };
}
import type { Candidatura } from './candidaturas';
import type { MiniFile } from './mini-rules';

/** One law vote as the three games use it. Every field is copied from votes.json / parties.json. */
export interface Law {
  id: string;
  /** "Projeto de Lei 760/XVII" */
  num: string;
  /** Official title, word for word. */
  title: string;
  /** Day of the vote on the generalidade. */
  date: string;
  res: 'Aprovado' | 'Rejeitado';
  /** Authors as the file names them, e.g. "PCP", "PSD, CDS-PP", "Governo". */
  auth: string;
  /** The single author (party code or "Governo"), null when there are several or another kind. */
  solo: string | null;
  theme: string;
  /** The vote's own official description (e.g. "Texto de substituição…"), word for word; null when there is none. */
  note: string | null;
  /** The vote's official phase note (e.g. "Retirada da iniciativa pelo autor a favor do texto de substituição."), word for word; null when there is none. */
  phase: string | null;
  pos: Record<string, Position | null>;
  link: string;
  /** IniId: the key of resumos.json (the E3 summary of the law's text). */
  iniId: string;
  /** Where the initiative is on its route, as votes.json words it (e.g. "Em especialidade"); '' in files built before the Percurso. */
  stage: string;
  /** How it ended: 'publicada' = became law, 'rejeitada' = fell; null = still on its way (or not known). */
  end: 'publicada' | 'rejeitada' | null;
}

/** A sitting deputy, as «O teu deputado» needs it (deputies.json). */
export interface DeputyLite { id: string; name: string; party: string; district: string }

export interface GameTheme { id: string; name: string; count: number; laws: Law[] }

export interface VotaTuData {
  legislature: string;
  /** The day the votes were last read from Parliament (votes.json `generatedAt`), as YYYY-MM-DD: the one «Verificado a» date every game prints. */
  verified: string;
  /** Parties in the official vote line, in the file's order. */
  parties: string[];
  names: Record<string, string>;
  seats: Record<string, number>;
  themes: GameTheme[];
  all: Law[];
  /** Official glossary entry for "Votação na Generalidade", word for word; null while or when the glossary is missing. */
  gloss: () => string | null;
  /** The law's text for a card: its summary entry with its AI package laid over it (withPackage), loaded when a card is drawn; null when there is none. */
  resumo: (iniId: string) => Promise<LawText | null>;
  /** The summary entry alone, already in memory (resumos.json is loaded before the games open): what a card leads with when its AI package
   *  is late (panel r16: two runs lost to official titles while the package was on its way). */
  quick?: (iniId: string) => LawText | null;
  /** The law's simple title (ia/titulos.json, else the summary's plain title), already in memory: what twin detection compares (familias.ts withTwins). */
  simple?: (iniId: string) => string | null;
  /** The sitting deputies (deputies.json, ~0.9 MB): fetched only when the reader opens «Os teus deputados». */
  deputies: () => Promise<DeputyLite[]>;
  /** The official questions of «Posso votar?» (primeira-vez.json): fetched the first time that game opens; null when the file is missing or cannot give a round. */
  primeira: () => Promise<PrimeiraCard[] | null>;
  /** The lists of the last election and the groups each became (candidaturas.json). Empty when the file is missing: every group is then its own candidacy. */
  cands: Candidatura[];
  /** What a game ranks and gives places to: one code per candidacy (AD once), in the seat order of the first group of each; the groups when there is no candidaturas file. */
  units: string[];
  /** The groups inside each unit (AD: PSD, CDS-PP; PS: PS). */
  unitGroups: Record<string, string[]>;
  /**
   * The resolutions («Recomenda ao Governo…») voted on in generalidade and decided, as `Law`-shaped items, for «Questionário · 10 perguntas» ONLY
   * (docs/ToDo/plano-mini-percurso-perguntas.md §12): the other games keep their pool of laws. A resolution needs no committee theme (`theme` is '' without one).
   */
  resolutions: Law[];
  /** The questions of «Questionário · 10 perguntas» (ia/perguntas.json, tools/perguntas publish), fetched when that game opens; null when the file is missing. */
  mini: () => Promise<MiniFile | null>;
}

/** Published with the games: which votes are in the pool. */
export const POOL_SCOPE =
  'Entram as leis desta legislatura votadas na primeira votação (a votação na generalidade) e aprovadas ou rejeitadas, ' +
  'com autor identificado (um grupo parlamentar ou o Governo) e com a posição dos partidos registada. Votações repetidas contam uma vez. ' +
  'O tema é a comissão competente; uma lei votada sem passar por uma comissão fica com a comissão da maioria das leis discutidas em conjunto com ela (empate ou nenhuma: fica de fora). ' +
  'Ficam de fora as leis sobre as Regiões Autónomas (Açores e Madeira), que só dizem respeito a parte do país. ' +
  'Só entram leis com um texto curto que se perceba sem ir ler a lei.';

/**
 * The pool rule: a law voted on in generalidade (first vote), decided, with an identified author, the parties' positions
 * recorded and a theme (gameTheme), that is not a duplicate vote and is not about the Autonomous Regions.
 */
export function isPoolLaw(v: VotesFile['votes'][number]): boolean {
  const res = v.result.value;
  return v.kind === 'lei' && !v.duplicateOf && !!v.vote.positions && !!gameTheme(v) && !!v.dates.generalidade
    && (res === 'Aprovado' || res === 'Rejeitado') && !REGIONAL.test(v.title.value)
    && (v.authors.kind === 'grupo' || v.authors.kind === 'outro') && v.authors.names.length > 0;
}

/** The theme a game files a law under: its competent committee, else the one from the laws debated together with it (votes.mjs JOINT_THEME_RULE). */
export function gameTheme(v: VotesFile['votes'][number]): string | null {
  return v.theme.id ?? v.jointTheme?.id ?? null;
}

/** A resolution for the quick game: voted on in generalidade, decided, positions recorded, an identified author, not regional (a committee theme is not needed). */
export function isResolutionItem(v: VotesFile['votes'][number]): boolean {
  const res = v.result.value;
  return v.kind === 'recomendacao' && !v.duplicateOf && !!v.vote.positions && !!v.dates.generalidade
    && (res === 'Aprovado' || res === 'Rejeitado') && !REGIONAL.test(v.title.value)
    && (v.authors.kind === 'grupo' || v.authors.kind === 'outro') && v.authors.names.length > 0;
}

/** A law about the Autonomous Regions (its title says so). Case-sensitive on Madeira: «madeira ardida» is timber, not the island. */
export const REGIONAL = /\bAçores\b|[Rr]egi(?:ão|ões) [Aa]ut[oó]nomas?|\b(?:da|na|à|de) Madeira\b|\bMadeira-[Cc]ontinente\b|\bcontinuidade territorial\b/;

/**
 * The joined position of a candidacy of several groups: the groups' positions in order joined by «|» («F|F», «F|C»), so that both always count;
 * the one position when only one group has one; null when none has one. Added to a law's `pos` under the candidacy's code (AD); evidence stays by group.
 */
function withUnits(pos: Record<string, Position | null>, cands: Candidatura[]): Record<string, Position | null> {
  for (const c of cands) {
    if (c.groups.length < 2) continue;
    const v = c.groups.map(g => pos[g]).filter((x): x is Position => x === 'F' || x === 'A' || x === 'C');
    pos[c.code] = !v.length ? null : v.length === 1 ? v[0] : v.join('|') as Position;
  }
  return pos;
}

const official = (u: string | null | undefined): string =>
  u && /^https:\/\//.test(u) ? u : 'https://www.parlamento.pt/ActividadeParlamentar/Paginas/IniciativasLegislativas.aspx';

/** Builds the pool from the site's own files. Same files, same pool, for every visitor. */
export function buildVotaTuData(votes: VotesFile, parties: PartiesFile, gloss: () => string | null, resumo: VotaTuData['resumo'] = async () => null, deputies: VotaTuData['deputies'] = async () => [], primeira: VotaTuData['primeira'] = async () => null, playable: ((law: Law) => boolean) | null = null, cands: Candidatura[] = [], mini: VotaTuData['mini'] = async () => null): VotaTuData {
  const codes = votes.parties;
  const names: Record<string, string> = {};
  const seats: Record<string, number> = {};
  for (const p of parties.parties) {
    names[p.code] = p.name.value;
    seats[p.code] = p.seats.value;
  }

  // A law whose own period is over (deadline.ts) asks about something that can no longer happen: out of the pool.
  const today = new Date().toISOString().slice(0, 10);
  const all: Law[] = [];
  for (const v of votes.votes) {
    if (!isPoolLaw(v) || pastDeadline(v.title.value, today)) continue;
    const res = v.result.value as 'Aprovado' | 'Rejeitado', date = v.dates.generalidade as string;
    const positions = v.vote.positions!;
    const law: Law = {
      id: v.id,
      num: `${v.type.value} ${v.number}`,
      title: v.title.value,
      date,
      res,
      auth: v.authors.names.join(', '),
      solo: v.authors.names.length === 1 ? v.authors.names[0] : null,
      theme: gameTheme(v) as string,
      note: v.description?.value ?? null,
      phase: v.phaseNote?.value ?? null,
      pos: withUnits(Object.fromEntries(codes.map(p => [p, positions[p] ?? null])), cands),
      link: official(v.links.official),
      iniId: v.iniId,
      stage: v.stage?.label ?? '',
      end: v.stage?.end === 'publicada' || v.stage?.end === 'rejeitada' ? v.stage.end : null
    };
    // «Só entram leis com um texto curto» (POOL_SCOPE): the cut was taken as a parameter and never applied, so a 127-page Budget was dealt as «Texto demasiado longo para resumir».
    if (!playable || playable(law)) all.push(law);
  }

  // Resolutions, for the quick game only: the pool rule except the kind, and no committee theme needed (316 of 631 have none).
  const resolutions: Law[] = [];
  for (const v of votes.votes) {
    if (!isResolutionItem(v)) continue;
    const res = v.result.value as 'Aprovado' | 'Rejeitado', positions = v.vote.positions!;
    resolutions.push({
      id: v.id, num: `${v.type.value} ${v.number}`, title: v.title.value, date: v.dates.generalidade as string, res,
      auth: v.authors.names.join(', '), solo: v.authors.names.length === 1 ? v.authors.names[0] : null, theme: (v.theme.id as string | null) ?? '',
      note: v.description?.value ?? null, phase: v.phaseNote?.value ?? null,
      pos: withUnits(Object.fromEntries(codes.map(p => [p, positions[p] ?? null])), cands), link: official(v.links.official), iniId: v.iniId,
      stage: v.stage?.label ?? '', end: v.stage?.end === 'publicada' || v.stage?.end === 'rejeitada' ? v.stage.end : null
    });
  }

  // Themes: the official committee names (trimmed), most laws first.
  const themes: GameTheme[] = votes.themes
    .map(t => ({ id: t.id, name: t.name.trim(), laws: all.filter(l => l.theme === t.id) }))
    .filter(t => t.laws.length)
    .map(t => ({ ...t, count: t.laws.length }))
    .sort((a, b) => b.count - a.count);

  // Only laws whose committee is in the themes list (so every law has a theme name to show).
  const units: string[] = [], unitGroups: Record<string, string[]> = {};
  for (const g of codes) {
    const c = cands.find(x => x.groups.includes(g));
    const u = c ? c.code : g;
    if (!unitGroups[u]) { unitGroups[u] = c ? c.groups.filter(x => codes.includes(x)) : [g]; units.push(u); }
  }
  for (const u of units) if (unitGroups[u].length > 1) { names[u] = 'Coligação ' + unitGroups[u].join(' e '); seats[u] = unitGroups[u].reduce((n, g) => n + (seats[g] ?? 0), 0); }
  return { legislature: votes.legislature, verified: (votes.generatedAt ?? '').slice(0, 10), parties: codes, names, seats, themes, all: themes.flatMap(t => t.laws), gloss, resumo, deputies, primeira, cands, units, unitGroups, resolutions, mini };
}
