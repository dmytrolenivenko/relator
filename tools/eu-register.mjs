/**
 * eu-register.mjs — relator.pt
 *
 * Builds web/public/data/registo-ue.json: every organisation in the EU Transparency Register with its head office in
 * Portugal, as the register publishes it (category, interests, people, declared costs, clients, grants). The register's
 * own open-data export (XML, refreshed daily by the European Commission), never its search pages.
 *
 * Personal data is dropped by rule before anything is written: the "Self-employed individuals" category, addresses,
 * phone numbers and the names in infoMembers. The register's id is not a NIF: nothing here joins Dinheiro.
 * The rules live in lib/influence.mjs (tested); an entry they cannot read stops the run, and run.mjs keeps the published copy.
 *
 * Usage: node tools/eu-register.mjs
 */
import { download, fact, keepRaw, writeOut } from './lib/official.mjs';
import { EU_RULE, parseEuRegister } from './lib/influence.mjs';

const URL = 'https://ec.europa.eu/transparencyregister/public/files/ODP/download/XML/latest';
const PAGE = 'https://transparency-register.europa.eu/';
// The register had 269 organisations with a Portuguese head office on 21 Oct 2026; far fewer means the export changed.
const MIN_ROWS = 150;

const buf = await download(URL);
const receipt = keepRaw('ODP_latest.xml', buf, {
  id: 'eu-registo', name: 'Comissão Europeia · Registo de Transparência da UE (dados abertos)', page: PAGE, url: URL,
  licence: 'Reutilização dos documentos da Comissão, com indicação da fonte (Decisão 2011/833/UE). Licença do conjunto de dados não verificada.',
  licenceUrl: 'https://eur-lex.europa.eu/legal-content/PT/TXT/?uri=CELEX:32011D0833'
});
const reg = parseEuRegister(buf.toString('utf8'));
if (reg.rows.length < MIN_ROWS) throw new Error(`EU register: only ${reg.rows.length} organisations with a Portuguese head office (expected ${MIN_ROWS}+) — the export may have changed. Nothing published.`);

writeOut('registo-ue.json', {
  // No exportDate: it moves every day, and run.mjs would then see a new 118 MB file (and a data change) each day.
  // A new copy is kept only when an organisation's published data changed; the receipt's fetchedAt says when it was read.
  generatedAt: new Date().toISOString(),
  sources: [receipt],
  src: fact(null, 'eu-registo', 'interestRepresentative[] (headOffice.country = PORTUGAL): identificationCode, name, registrationCategory, interests, members, EPAccreditedNumber, financialData.closedYear', EU_RULE).src,
  total: reg.total,
  individuals: reg.individuals,
  rows: reg.rows
}, { compact: true });

console.log(`registo UE: ${reg.rows.length} organizações com sede em Portugal (de ${reg.total}; ${reg.individuals} pessoa(s) singular(es) deixada(s) de fora).`);
