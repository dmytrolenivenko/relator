/**
 * candidaturas.mjs — relator.pt
 *
 * Builds web/public/data/candidaturas.json: which lists were on the ballot in the last election and which parliamentary groups each one
 * became. It exists because the games answer «qual é o partido mais perto de mim?» and the answer has to be something a person can put
 * a cross on: PSD and CDS-PP are two groups in Parliament but were ONE list (AD) on the ballot, with one programme.
 * Everything that hands out a place (a top five, three finalists, a champion, a ballot row) hands it to a candidacy; evidence (a vote)
 * stays by group (docs/funcionalidades.md, the two levels).
 *
 * No download. The facts are in tools/frozen/eleicoes/ar-2025.json, kept by hand once per election next to the official map they were read
 * from (Mapa Oficial n.º 2-A/2025, Diário da República), whose sha256 this step checks. It reads votes.json from the same run (VP_OUT_DIR)
 * and stops when a group in the vote line belongs to no candidacy, or to two, or when sources.json (the programmes) disagrees about who
 * ran together. A new election means a new frozen file and a change of FROZEN below, by a person.
 *
 * Usage: node tools/candidaturas.mjs   (after votes.mjs; run.mjs runs it)
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { OUT_DIR, writeOut } from './lib/official.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FROZEN = path.join(ROOT, 'tools', 'frozen', 'eleicoes', 'ar-2025.json');
const PROGRAMMES = path.join(ROOT, 'tools', 'programas', 'sources.json');

/**
 * The published file from the frozen facts. Pure (the test calls it): throws on anything that would make a result name something
 * nobody can vote for.
 * @param frozen      tools/frozen/eleicoes/ar-2025.json
 * @param groups      the parliamentary groups of the vote line (votes.json `parties`)
 * @param programmes  tools/programas/sources.json (who each programme belongs to)
 * @param mapSha256   sha256 of the official map copy that sits next to the frozen file
 */
export function buildCandidaturas(frozen, groups, programmes, mapSha256) {
  if (mapSha256 !== frozen.source.sha256) throw new Error(`candidaturas: the saved official map has sha256 ${mapSha256}, the frozen file says ${frozen.source.sha256}. Nothing written.`);
  const codes = frozen.candidaturas.map(c => c.code);
  if (new Set(codes).size !== codes.length) throw new Error('candidaturas: a code appears twice. Nothing written.');
  const owner = new Map();
  for (const c of frozen.candidaturas) {
    if (!c.groups?.length || !c.ballotName || !c.ballotCode) throw new Error(`candidaturas: ${c.code} needs groups, ballotCode and ballotName. Nothing written.`);
    for (const g of c.groups) {
      if (owner.has(g)) throw new Error(`candidaturas: group ${g} is in both ${owner.get(g)} and ${c.code}. Nothing written.`);
      owner.set(g, c.code);
    }
  }
  const orphans = groups.filter(g => !owner.has(g));
  if (orphans.length) throw new Error(`candidaturas: group(s) in the vote line that belong to no candidacy: ${orphans.join(', ')}. Add them to ${path.relative(ROOT, FROZEN)}. Nothing written.`);
  const unknown = [...owner.keys()].filter(g => !groups.includes(g));
  if (unknown.length) throw new Error(`candidaturas: group(s) named here that are not in the vote line: ${unknown.join(', ')}. Nothing written.`);
  for (const c of frozen.candidaturas) {
    if (c.programme === null) continue;
    const p = programmes[c.programme];
    if (!p) throw new Error(`candidaturas: ${c.code} names programme ${c.programme}, which sources.json does not have. Nothing written.`);
    if (JSON.stringify([...p.parties].sort()) !== JSON.stringify([...c.groups].sort()))
      throw new Error(`candidaturas: ${c.code} has groups ${c.groups.join('+')} but its programme ${c.programme} belongs to ${p.parties.join('+')} (sources.json). Nothing written.`);
  }
  if (!frozen.government || !codes.includes(frozen.government.candidacy)) throw new Error('candidaturas: the government must be one of the candidacies. Nothing written.');
  return {
    election: frozen.election,
    src: { ...frozen.source },
    governmentSrc: { name: frozen.government.name, url: frozen.government.url, checkedAt: frozen.government.checkedAt },
    candidaturas: frozen.candidaturas.map(c => ({
      code: c.code, ...(c.fem ? { fem: true } : {}), ballotCode: c.ballotCode, ballotName: c.ballotName,
      ...(c.ballotNameBy ? { ballotNameBy: c.ballotNameBy } : {}),
      groups: c.groups, government: c.code === frozen.government.candidacy, programme: c.programme,
      ...(c.note ? { note: c.note } : {})
    }))
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const votesFile = path.join(OUT_DIR, 'votes.json');
  if (!fs.existsSync(votesFile)) throw new Error(`votes.json not found in ${OUT_DIR}: run votes.mjs first.`);
  const frozen = JSON.parse(fs.readFileSync(FROZEN, 'utf8'));
  const copy = fs.readFileSync(path.join(ROOT, frozen.source.copy));
  const out = buildCandidaturas(frozen, JSON.parse(fs.readFileSync(votesFile, 'utf8')).parties,
    JSON.parse(fs.readFileSync(PROGRAMMES, 'utf8')), crypto.createHash('sha256').update(copy).digest('hex'));
  writeOut('candidaturas.json', out);
  console.log(`candidaturas.json · ${out.candidaturas.length} candidaturas · ${out.candidaturas.flatMap(c => c.groups).length} grupos`);
}
