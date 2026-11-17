/**
 * ideias-atos.mjs — relator.pt
 *
 * Builds web/public/data/ideias-atos.json: the proposals of law the game «Diz e faz» (Vota tu) shows in its second round,
 * so the game does not load votes.json (several MB). No download and no network: it only reads votes.json from the same run
 * (VP_OUT_DIR when tools/run.mjs runs it) and cites its receipt.
 *
 * One row per projeto de lei or proposta de lei of the legislature, with its authors as the file names them, its committee,
 * its official title, its number, the day it was handed in and what became of it (`outcome`). Who counts as which party in the
 * game, and which themes a committee belongs to, is the game's rule (web/.../ideias/ideias-scoring.ts and core/site/themes.ts), not
 * this file's: here nothing is attributed, so a change of that rule needs no new data run.
 *
 *   outcome  lei        = «Publicada no Diário da República»
 *            rejeitada  = «Rejeitada na generalidade» or «Rejeitada na votação final global»
 *            curso      = every other stage (in committee, in the final vote, with the President)
 *
 * An initiative with a stage this file does not know stops the run (a new stage must be placed in one of the three, by a person).
 * Resolutions (projetos de resolução) are not laws and are left out.
 *
 * Usage: node tools/ideias-atos.mjs   (after votes.mjs; run.mjs runs it)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { OUT_DIR, citedSources, writeOut } from './lib/official.mjs';

export const TYPES = ['Projeto de Lei', 'Proposta de Lei'];
export const OUTCOME = {
  'Publicada no Diário da República': 'lei',
  'Rejeitada na generalidade': 'rejeitada',
  'Rejeitada na votação final global': 'rejeitada',
  'Em especialidade': 'curso',
  'Aprovada em votação final global': 'curso',
  'Na votação final global': 'curso',
  'No Presidente da República': 'curso',
  // Labels tools/lib/stages.mjs can give a bill that has passed but is not yet in the Diário da República. All «Em curso».
  'A aguardar publicação': 'curso',
  'Promulgada': 'curso',
  'Vetada pelo Presidente': 'curso',
  'Aprovada na generalidade': 'curso',
  'Aprovada na nova votação do decreto': 'curso'
};
export const RULE = 'Todos os projetos e propostas de lei da legislatura, um por linha, com os autores como o ficheiro oficial os dá. «Virou lei» = publicada no Diário da República; «Rejeitada» = rejeitada na generalidade ou na votação final global; «Em curso» = qualquer outra fase. Projetos de resolução ficam de fora. Os votos repetidos (duplicateOf) não contam duas vezes.';

/** The rows of the game's file from votes.json's records: pure, so tools/test/ideias-atos.test.mjs can run it. */
export function actsFrom(votes) {
  const unknown = new Set(), acts = [];
  for (const r of votes) {
    if (!TYPES.includes(r.type?.value) || r.duplicateOf) continue;
    const outcome = OUTCOME[r.stage?.label];
    if (!outcome) { unknown.add(r.stage?.label ?? '(no stage)'); continue; }
    if (!r.dates?.entrada || !r.title?.value?.trim()) continue;
    acts.push({
      id: r.iniId, type: r.type.value, num: r.number, date: r.dates.entrada, outcome,
      authors: r.authors?.names ?? [], committee: (r.theme?.name ?? '').trim() || null,
      title: r.title.value.replace(/\s+/g, ' ').trim(), url: r.links?.official ?? null
    });
  }
  if (unknown.size) throw new Error(`Stage not placed in OUTCOME: ${[...unknown].join('; ')}. Nothing written.`);
  return acts.sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const file = path.join(OUT_DIR, 'votes.json');
  if (!fs.existsSync(file)) throw new Error(`votes.json not found in ${OUT_DIR} — run votes.mjs first.`);
  const votesFile = JSON.parse(fs.readFileSync(file, 'utf8'));
  const INI = (votesFile.sources.find(s => s.id.split(':')[0] === 'ar-iniciativas') ?? {}).id;
  if (!INI) throw new Error('No ar-iniciativas receipt in votes.json. Nothing written.');

  const acts = actsFrom(votesFile.votes);
  if (!acts.length) throw new Error('No projeto or proposta de lei in votes.json. Nothing written.');
  const out = {
    generatedAt: votesFile.generatedAt, legislature: votesFile.legislature,
    src: { source: INI, field: 'IniDescTipo, IniNr, IniLeg, IniTitulo, IniAutor*, IniEventos[].DataFase, IniEventos[].Comissao[]', rule: RULE },
    acts
  };

  const cited = [...citedSources(out)];
  const sources = [];
  for (const key of cited) {
    const versions = votesFile.sources.filter(s => s.id === key);
    if (!versions.length) throw new Error(`ideias-atos.json cites ${key}, which votes.json does not carry. Nothing written.`);
    const base = key.split(':')[0];
    sources.push({ ...versions.reduce((a, b) => (b.fetchedAt < a.fetchedAt ? b : a)), id: base });
  }
  const toBase = v => {
    if (Array.isArray(v)) return v.map(toBase);
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === 'source' && typeof x === 'string' ? x.split(':')[0] : toBase(x)]));
    return v;
  };
  writeOut('ideias-atos.json', { ...toBase(out), sources }, { compact: true });

  const by = {};
  for (const a of acts) by[a.outcome] = (by[a.outcome] ?? 0) + 1;
  console.log(`ideias-atos.json · ${acts.length} projetos e propostas de lei · ${Object.entries(by).map(([k, n]) => `${k} ${n}`).join(' · ')}`);
}
