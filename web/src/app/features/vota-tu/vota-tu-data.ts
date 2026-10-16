import { Position, VotesFile } from '../../core/models/vote.models';
import { PartiesFile } from '../../core/models/party.models';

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
  pos: Record<string, Position | null>;
  link: string;
}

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
}

/** Published with the games: which votes are in the pool. */
export const POOL_SCOPE =
  'Entram as votações na generalidade de projetos e propostas de lei desta legislatura com resultado Aprovado ou Rejeitado, ' +
  'com comissão competente indicada, com a posição dos partidos na linha oficial e com autor identificado (grupos parlamentares ou outro autor, ex.: Governo). ' +
  'Registos repetidos da mesma votação contam uma vez.';

const official = (u: string | null | undefined): string =>
  u && /^https:\/\//.test(u) ? u : 'https://www.parlamento.pt/ActividadeParlamentar/Paginas/IniciativasLegislativas.aspx';

/** Builds the pool from the site's own files. Same files, same pool, for every visitor. */
export function buildVotaTuData(votes: VotesFile, parties: PartiesFile, gloss: () => string | null): VotaTuData {
  const codes = votes.parties;
  const names: Record<string, string> = {};
  const seats: Record<string, number> = {};
  for (const p of parties.parties) {
    names[p.code] = p.name.value;
    seats[p.code] = p.seats.value;
  }

  const all: Law[] = [];
  for (const v of votes.votes) {
    const res = v.result.value;
    const date = v.dates.generalidade;
    if (v.kind !== 'lei' || v.duplicateOf || !v.vote.positions || !v.theme.id || !date) continue;
    if (res !== 'Aprovado' && res !== 'Rejeitado') continue;
    if ((v.authors.kind !== 'grupo' && v.authors.kind !== 'outro') || !v.authors.names.length) continue;
    const positions = v.vote.positions;
    all.push({
      id: v.id,
      num: `${v.type.value} ${v.number}`,
      title: v.title.value,
      date,
      res,
      auth: v.authors.names.join(', '),
      solo: v.authors.names.length === 1 ? v.authors.names[0] : null,
      theme: v.theme.id,
      pos: Object.fromEntries(codes.map(p => [p, positions[p] ?? null])),
      link: official(v.links.official)
    });
  }

  // Themes: the official committee names (trimmed), most laws first.
  const themes: GameTheme[] = votes.themes
    .map(t => ({ id: t.id, name: t.name.trim(), laws: all.filter(l => l.theme === t.id) }))
    .filter(t => t.laws.length)
    .map(t => ({ ...t, count: t.laws.length }))
    .sort((a, b) => b.count - a.count);

  // Only laws whose committee is in the themes list (so every law has a theme name to show).
  return { legislature: votes.legislature, parties: codes, names, seats, themes, all: themes.flatMap(t => t.laws), gloss };
}
