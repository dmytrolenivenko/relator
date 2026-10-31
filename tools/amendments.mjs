/**
 * amendments.mjs — relator.pt
 *
 * Builds web/public/data/orcamento-alteracoes.json: for each State Budget whose amendments are in the current legislature's
 * folder of Parliament's "Orçamento do Estado" dataset, how many amendments each group proposed and how many were approved,
 * approved in part, rejected or not voted, plus the list of the approved ones with their official PDF, themes and each group's
 * vote on each of their votes, as published (D1.1, counts only).
 *
 * Nothing is typed by hand: the files are found in the dataset's folder (every "OEPropostasAlteracao<ano>Or_json.txt"), the
 * party codes and seat order come from parties.json of the same run. The rules live in lib/amendments.mjs (tested); a state
 * or a proposer they do not know stops the run, and run.mjs keeps the published copy.
 *
 * Usage: node tools/amendments.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { AR_LICENCE, AR_LICENCE_URL, OUT_DIR, arFolder, download, fact, keepRaw, parseJson, writeOut } from './lib/official.mjs';
import { ORDER_RULE, PROPOSER_RULE, STATE_RULE, VOTE_RULE, summarise, yearOfFile } from './lib/amendments.mjs';

const partiesFile = path.join(OUT_DIR, 'parties.json');
if (!fs.existsSync(partiesFile)) throw new Error(`parties.json not found in ${OUT_DIR} — run parties.mjs first.`);
const partiesData = JSON.parse(fs.readFileSync(partiesFile, 'utf8'));
const codes = partiesData.parties.map(p => p.code);
const seatsOf = p => Number(p.seats?.value ?? p.seats ?? 0);
const seatOrder = partiesData.parties.filter(p => p.inParliament).sort((a, b) => seatsOf(b) - seatsOf(a)).map(p => p.code);
const names = Object.fromEntries(partiesData.parties.map(p => [p.code, p.name?.value ?? p.name]));

const folder = await arFolder('DAOE');
const files = folder.files.filter(f => yearOfFile(f.fileName));
if (!files.length) throw new Error(`amendments: no OEPropostasAlteracao<ano>Or file in DAOE / ${folder.legislature}.`);

const sources = [];
const budgets = [];
for (const f of files) {
  const year = yearOfFile(f.fileName);
  const buf = await download(f.url);
  // Parliament opens each budget year's file before its first amendment: on 28 Oct 2026 the 2027 one held the four letters "null".
  // That is "no amendments yet", not a format change: the year is left out (nothing published for it, no receipt for an empty file).
  // Any other shape still stops the step below, as before.
  if (parseJson(buf) === null) {
    console.log(`amendments ${year}: o ficheiro oficial está vazio (null): ainda não há propostas de alteração. Ano não publicado.`);
    continue;
  }
  const id = `ar-oe-alteracoes-${year}`;
  sources.push(keepRaw(f.fileName, buf, {
    id, name: `Assembleia da República · Orçamento do Estado ${year}: propostas de alteração`, page: folder.page, url: f.url,
    legislature: folder.legislature, licence: AR_LICENCE, licenceUrl: AR_LICENCE_URL
  }));
  const s = summarise(parseJson(buf).PropostaDeAlteracao, seatOrder, codes, names);
  for (const w of s.warnings) console.warn(`amendments ${year}: AVISO ${w}`);
  budgets.push({
    year,
    total: fact(s.total, id, 'PropostaDeAlteracao[] (ID, Estado)', STATE_RULE),
    groups: fact(s.groups, id, 'PropostaDeAlteracao[] (GrupoParlamentar_Partido, Proponentes[].GP_Partido, Estado)', `${PROPOSER_RULE} ${STATE_RULE} ${ORDER_RULE}`),
    approved: fact(s.approved, id, 'PropostaDeAlteracao[] (ID, Numero, Titulo, Iniciativas_Artigos[].Titulo, Estado, Data, Ficheiro, Tema, Votacoes[])',
      `Propostas aprovadas ou aprovadas em parte (ver as listas de estados), pela ordem dos proponentes e do número. Título e estado oficiais, sem alterações; Data = data da proposta. ${VOTE_RULE}`)
  });
  console.log(`amendments ${year}: ${s.total.proposed} propostas, ${s.total.approved} aprovadas, ${s.total.partial} em parte, ${s.total.rejected} rejeitadas.`);
}
budgets.sort((a, b) => a.year - b.year);

writeOut('orcamento-alteracoes.json', {
  generatedAt: new Date().toISOString(),
  legislature: folder.legislature,
  names,
  sources,
  budgets
});
