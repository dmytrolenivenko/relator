import { Position, VotesFile } from '../../core/models/vote.models';
import { PartiesFile } from '../../core/models/party.models';
import type { ResumoItem } from '../../core/models/resumos.models';
import type { PrimeiraCard } from './primeira';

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
  /** Parties in the official vote line, in the file's order. */
  parties: string[];
  names: Record<string, string>;
  seats: Record<string, number>;
  themes: GameTheme[];
  all: Law[];
  /** Official glossary entry for "Votação na Generalidade", word for word; null while or when the glossary is missing. */
  gloss: () => string | null;
  /** The E3 plain-language summary of one law (resumos.json), loaded the first time a card's «O que é isto?» is opened; null when there is none. */
  resumo: (iniId: string) => Promise<ResumoItem | null>;
  /** The sitting deputies (deputies.json, ~0.9 MB): fetched only when the reader opens «Os teus deputados». */
  deputies: () => Promise<DeputyLite[]>;
  /** The official questions of «Posso votar?» (primeira-vez.json): fetched the first time that game opens; null when the file is missing or cannot give a round. */
  primeira: () => Promise<PrimeiraCard[] | null>;
}

/** Published with the games: which votes are in the pool. */
export const POOL_SCOPE =
  'Entram as leis desta legislatura votadas na primeira votação (a votação na generalidade) e aprovadas ou rejeitadas, ' +
  'com autor identificado (um grupo parlamentar ou o Governo) e com a posição dos partidos registada. Votações repetidas contam uma vez. ' +
  'Ficam de fora as leis sobre as Regiões Autónomas (Açores e Madeira), que só dizem respeito a parte do país.';

/**
 * The pool rule: a law voted on in generalidade (first vote), decided, with an identified author, the parties' positions
 * recorded and a theme, that is not a duplicate vote and is not about the Autonomous Regions.
 */
export function isPoolLaw(v: VotesFile['votes'][number]): boolean {
  const res = v.result.value;
  return v.kind === 'lei' && !v.duplicateOf && !!v.vote.positions && !!v.theme.id && !!v.dates.generalidade
    && (res === 'Aprovado' || res === 'Rejeitado') && !REGIONAL.test(v.title.value)
    && (v.authors.kind === 'grupo' || v.authors.kind === 'outro') && v.authors.names.length > 0;
}

/** A law about the Autonomous Regions (its title says so). Case-sensitive on Madeira: «madeira ardida» is timber, not the island. */
export const REGIONAL = /\bAçores\b|[Rr]egi(?:ão|ões) [Aa]ut[oó]nomas?|\b(?:da|na|à|de) Madeira\b/;

const official = (u: string | null | undefined): string =>
  u && /^https:\/\//.test(u) ? u : 'https://www.parlamento.pt/ActividadeParlamentar/Paginas/IniciativasLegislativas.aspx';

/** Builds the pool from the site's own files. Same files, same pool, for every visitor. */
export function buildVotaTuData(votes: VotesFile, parties: PartiesFile, gloss: () => string | null, resumo: VotaTuData['resumo'] = async () => null, deputies: VotaTuData['deputies'] = async () => [], primeira: VotaTuData['primeira'] = async () => null): VotaTuData {
  const codes = votes.parties;
  const names: Record<string, string> = {};
  const seats: Record<string, number> = {};
  for (const p of parties.parties) {
    names[p.code] = p.name.value;
    seats[p.code] = p.seats.value;
  }

  const all: Law[] = [];
  for (const v of votes.votes) {
    if (!isPoolLaw(v)) continue;
    const res = v.result.value as 'Aprovado' | 'Rejeitado', date = v.dates.generalidade as string;
    const positions = v.vote.positions!;
    all.push({
      id: v.id,
      num: `${v.type.value} ${v.number}`,
      title: v.title.value,
      date,
      res,
      auth: v.authors.names.join(', '),
      solo: v.authors.names.length === 1 ? v.authors.names[0] : null,
      theme: v.theme.id as string,
      note: v.description?.value ?? null,
      phase: v.phaseNote?.value ?? null,
      pos: Object.fromEntries(codes.map(p => [p, positions[p] ?? null])),
      link: official(v.links.official),
      iniId: v.iniId,
      stage: v.stage?.label ?? '',
      end: v.stage?.end === 'publicada' || v.stage?.end === 'rejeitada' ? v.stage.end : null
    });
  }

  // Themes: the official committee names (trimmed), most laws first.
  const themes: GameTheme[] = votes.themes
    .map(t => ({ id: t.id, name: t.name.trim(), laws: all.filter(l => l.theme === t.id) }))
    .filter(t => t.laws.length)
    .map(t => ({ ...t, count: t.laws.length }))
    .sort((a, b) => b.count - a.count);

  // Only laws whose committee is in the themes list (so every law has a theme name to show).
  return { legislature: votes.legislature, parties: codes, names, seats, themes, all: themes.flatMap(t => t.laws), gloss, resumo, deputies, primeira };
}
