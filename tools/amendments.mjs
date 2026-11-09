/**
 * amendments.mjs — relator.pt
 *
 * Builds web/public/data/orcamento-alteracoes.json: for each State Budget whose amendments are in the current legislature's
 * folder of Parliament's "Orçamento do Estado" dataset, how many amendments each group proposed and how many were approved,
 * approved in part, rejected or not voted, plus the list of the approved ones with their official PDF, type, themes, avocation
 * requests and each group's vote on each of their votes, as published (D1.1).
 * Every other amendment (rejected, not voted, still to vote) goes, with the same fields, to orcamento-alteracoes/<ano>.json:
 * about 2 000 rows a year, loaded only when a reader opens the list, so /orcamento does not download them all.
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
import { NO_VOTE_RULE, ORDER_RULE, PROPOSER_RULE, REQUEST_RULE, STATE_RULE, TYPE_RULE, VOTE_RULE, summarise, yearOfFile } from './lib/amendments.mjs';

/** The folder of the per-year lists of every amendment not approved (one file per budget year). */
const REST_DIR = 'orcamento-alteracoes';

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

const ROW_FIELD = 'PropostaDeAlteracao[] (ID, Numero, Titulo, Iniciativas_Artigos[].Titulo, Estado, Tipo, Data, Ficheiro, Tema, Requerimentos[], Votacoes[])';
const ROW_RULE = `Título, estado e tipo oficiais, sem alterações; Data = data da proposta. ${TYPE_RULE} ${VOTE_RULE} ${NO_VOTE_RULE} ${REQUEST_RULE}`;

const sources = [];
const budgets = [];
const rest = []; // [{ year, receipt, file, rows }], written after the main file and its checks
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
  const receipt = keepRaw(f.fileName, buf, {
    id, name: `Assembleia da República · Orçamento do Estado ${year}: propostas de alteração`, page: folder.page, url: f.url,
    legislature: folder.legislature, licence: AR_LICENCE, licenceUrl: AR_LICENCE_URL
  });
  sources.push(receipt);
  const s = summarise(parseJson(buf).PropostaDeAlteracao, seatOrder, codes, names);
  for (const w of s.warnings) console.warn(`amendments ${year}: AVISO ${w}`);
  const restFile = `${REST_DIR}/${year}.json`;
  budgets.push({
    year,
    total: fact(s.total, id, 'PropostaDeAlteracao[] (ID, Estado)', STATE_RULE),
    groups: fact(s.groups, id, 'PropostaDeAlteracao[] (GrupoParlamentar_Partido, Proponentes[].GP_Partido, Estado)', `${PROPOSER_RULE} ${STATE_RULE} ${ORDER_RULE}`),
    approved: fact(s.approved, id, ROW_FIELD,
      `Propostas aprovadas ou aprovadas em parte (ver as listas de estados), pela ordem dos proponentes e do número. ${ROW_RULE}`),
    // Where every other amendment of the year is: the list loads that file when a reader opens it. Absent in files built before 1 Nov 2026.
    others: s.others.length ? { file: restFile, count: s.others.length } : null
  });
  if (s.others.length) rest.push({ year, receipt, file: restFile, rows: s.others });
  const voted = s.others.filter(r => r.votes.length).length;
  console.log(`amendments ${year}: ${s.total.proposed} propostas, ${s.total.approved} aprovadas, ${s.total.partial} em parte, ${s.total.rejected} rejeitadas; `
    + `${s.others.length} não aprovadas na lista (${voted} com votos, ${s.others.length - voted} sem votação); `
    + `${[...s.approved, ...s.others].filter(r => r.requests).length} com pedido de avocação.`);
}
budgets.sort((a, b) => a.year - b.year);

writeOut('orcamento-alteracoes.json', {
  generatedAt: new Date().toISOString(),
  legislature: folder.legislature,
  names,
  sources,
  budgets
});
// One file per year, compact (no indentation: about 2 000 rows), each citing the same official file as the counts.
fs.rmSync(path.join(OUT_DIR, REST_DIR), { recursive: true, force: true });
for (const r of rest) {
  writeOut(r.file, {
    generatedAt: new Date().toISOString(),
    legislature: folder.legislature,
    year: r.year,
    sources: [r.receipt],
    others: fact(r.rows, r.receipt.id, ROW_FIELD,
      `Propostas rejeitadas, não votadas ou ainda por votar (ver as listas de estados), pela ordem dos proponentes e do número. ${ROW_RULE}`)
  }, { compact: true });
  console.log(`${r.file}: ${r.rows.length} propostas, ${fs.statSync(path.join(OUT_DIR, r.file)).size} bytes.`);
}
