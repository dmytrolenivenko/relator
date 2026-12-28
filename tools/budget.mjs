/**
 * budget.mjs — relator.pt
 *
 * Builds web/public/data/budget.json: for each State Budget (Orçamento do Estado) since FIRST_YEAR,
 * the money approved for each of the ten areas of spending, what was actually spent, and how each
 * parliamentary group voted the budget law in the final overall vote.
 *
 * Nothing is typed by hand:
 *   - money: the Entidade Orçamental's tables on dados.gov.pt (millions of euros, contabilidade
 *     pública, Administração Central), one file per year and kind, found through the dados.gov.pt API;
 *       approved  "Orçamento do Estado – Despesa por classificação funcional"   (Orçamento Aprovado)
 *       spent     "Conta Geral do Estado – Despesa por classificação funcional"  (Valor CGE)
 *       by month  "Execução orçamental – Despesa por classificação funcional"   (Mês Atual, accumulated from January),
 *                 every month published for the two budgets the screen shows (D6); for a year whose Conta Geral is
 *                 not out yet, the latest of them is also "spent so far";
 *   - votes: the official vote line of each budget law, read with the same rule as votes.mjs
 *     (lib/vote-line.mjs). The current legislature's from the Iniciativas file; earlier ones from
 *     copies of the official initiative pages kept in tools/frozen/parlamento/ (a final vote never
 *     changes, and parlamento.pt often fails on those pages and on past legislatures' files);
 *   - the State's account (Conta Geral do Estado) of each year, as Parliament voted it: Parliament's Atividades file
 *     (AtividadesGerais.Relatorios[], Tipo "CGE"; rules in lib/accounts.mjs), the vote line read with the same rule.
 *
 * Reads parties.json (the party codes a vote line may contain) and votes.json (its Iniciativas receipt) from the same run.
 * Usage: node --max-old-space-size=4096 tools/budget.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { AR, AR_LICENCE, AR_LICENCE_URL, OUT_DIR, ROOT, download, fetchArDataset, keepRaw, localCopy, parseJson, writeOut } from './lib/official.mjs';
import { readSheet } from './lib/xls.mjs';
import { parseLine, plainLine } from './lib/vote-line.mjs';
import { ACCOUNT_RULE, accountsOf } from './lib/accounts.mjs';

/** Oldest budget shown: the first year with approved money, actual spending and a final vote kept here. */
const FIRST_YEAR = 2022;
const API = 'https://dados.gov.pt/api/1/datasets/';
const AREAS = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10'];
const INITIATIVE_URL = `${AR}/ActividadeParlamentar/Paginas/DetalheIniciativa.aspx?BID=`;

/** Budget laws of past legislatures: the page id of each; the year and law number are read from the page. */
const FROZEN = [
  { bid: '121394', copiedAt: '2026-10-14T15:21:26Z' },
  { bid: '152005', copiedAt: '2026-10-14T15:23:17Z' },
  { bid: '253373', copiedAt: '2026-10-14T15:05:07Z' },
  { bid: '304233', copiedAt: '2026-10-14T15:04:05Z' }
];
const FROZEN_DIR = path.join(ROOT, 'tools', 'frozen', 'parlamento');

const TOTAL_RULE = 'Total = soma das dez áreas (códigos 01 a 10). A linha "Diferenças de consolidação" (código 99) fica de fora.';

/* ------------------------------------------------------------------ *
 * 1. Money: three datasets, one .xls per year (and per month for the current year)
 * ------------------------------------------------------------------ */
const KINDS = {
  plan: { slug: 'orcamento-do-estado-despesa-por-classificacao-funcional', prefix: 'OE', column: 'Orçamento Aprovado' },
  spent: { slug: 'conta-geral-do-estado-despesa-por-classificacao-funcional', prefix: 'CGE', column: 'Valor CGE' },
  exec: { slug: 'execucao-orcamental-despesa-por-classificacao-funcional', column: 'Mês Atual' }
};

async function dataset(slug) {
  const d = parseJson(await download(API + slug + '/'));
  if (!d.resources?.length) throw new Error(`dados.gov.pt: dataset ${slug} has no files`);
  return d;
}

/** One table → { year, month, byArea, names }. Stops on any header, area or year it does not expect. */
function readTable(buf, kind, where) {
  const { name, rows } = readSheet(buf);
  if (name !== 'FUNCIONAL') throw new Error(`${where}: sheet "${name}", expected FUNCIONAL`);
  const head = rows[0].map(h => String(h ?? '').trim());
  const col = re => { const i = head.findIndex(h => re.test(h)); if (i < 0) throw new Error(`${where}: no column ${re} in ${head.join(' | ')}`); return i; };
  const iY = col(/^Ano/), iC = col(/^Código$/), iD = col(/^Descrição$/), iV = col(new RegExp('^' + KINDS[kind].column + '$'));
  const iM = kind === 'exec' ? col(/^Mês/) : -1;
  const years = new Set(), months = new Set(), byArea = {}, names = {};
  for (const r of rows.slice(1)) {
    if (!r || r.every(v => v === null || v === '')) continue;
    const code = String(r[iC]).trim().padStart(2, '0'), v = r[iV];
    if (typeof v !== 'number' || !isFinite(v)) throw new Error(`${where}: value of area ${code} is not a number (${v})`);
    years.add(Number(r[iY]));
    if (iM >= 0) months.add(Number(r[iM]));
    if (code === '99') continue;
    if (!AREAS.includes(code)) throw new Error(`${where}: unknown area code ${code}`);
    if (code in byArea) throw new Error(`${where}: area ${code} twice`);
    byArea[code] = v; names[code] = String(r[iD]).trim();
  }
  const missing = AREAS.filter(c => !(c in byArea));
  if (missing.length) throw new Error(`${where}: areas missing: ${missing.join(', ')}`);
  if (years.size !== 1 || months.size > 1) throw new Error(`${where}: more than one year or month in one file`);
  const total = Math.round(AREAS.reduce((t, c) => t + byArea[c], 0) * 10) / 10;
  // Millions of euros: a State budget is tens of thousands of millions. Anything else = the unit changed.
  if (kind !== 'exec' && (total < 30000 || total > 400000)) throw new Error(`${where}: total ${total} is not in millions of euros`);
  return { year: [...years][0], month: [...months][0] ?? null, byArea, total, names };
}

const sources = [];
async function keepTable(d, res, id, kind) {
  const buf = await download(res.url);
  const fileName = decodeURIComponent(res.url.split('/').pop());
  const receipt = keepRaw(fileName, buf, {
    id, name: `Entidade Orçamental · ${res.title.trim()}`, page: d.page, url: res.url,
    licence: `Licença ${String(d.license).toUpperCase()} indicada em dados.gov.pt (citar a fonte: Entidade Orçamental)`
  });
  sources.push(receipt);
  return { ...readTable(buf, kind, fileName), source: id };
}

const yearOf = (res, prefix) => Number(res.title.match(new RegExp(`^${prefix}\\s*(\\d{4})\\b`))?.[1]);
const tables = { plan: new Map(), spent: new Map() };
for (const kind of ['plan', 'spent']) {
  const d = await dataset(KINDS[kind].slug);
  for (const res of d.resources) {
    const y = yearOf(res, KINDS[kind].prefix);
    if (!y || y < FIRST_YEAR) continue;
    if (tables[kind].has(y)) throw new Error(`dados.gov.pt: two ${KINDS[kind].prefix}${y} files`);
    const t = await keepTable(d, res, `eo-${kind === 'plan' ? 'oe' : 'cge'}-${y}`, kind);
    if (t.year !== y) throw new Error(`${res.title}: the file says year ${t.year}`);
    tables[kind].set(y, t);
  }
}
if (!tables.plan.size) throw new Error('dados.gov.pt: no approved budget found');

// Month by month (D6): every monthly file of the two budgets the screen shows, each the spending accumulated from January to the
// end of its month. A month the Entidade Orçamental did not publish is simply absent (never filled in). Spent so far: for the newest
// approved year without its Conta Geral, the latest of those months.
const lastPlan = Math.max(...tables.plan.keys());
const MONTH_YEARS = [lastPlan - 1, lastPlan].filter(y => tables.plan.has(y));
const execByYear = new Map(MONTH_YEARS.map(y => [y, []]));
{
  const d = await dataset(KINDS.exec.slug);
  const monthOf = r => r.url.match(/execucao-funcional-(\d{4})(\d{2})\.xls$/i);
  const files = d.resources.map(r => ({ r, m: monthOf(r) })).filter(x => x.m && execByYear.has(Number(x.m[1])))
    .sort((a, b) => a.m[1] - b.m[1] || a.m[2] - b.m[2]);
  for (const { r, m } of files) {
    const year = Number(m[1]), month = Number(m[2]), list = execByYear.get(year);
    if (month < 1 || month > 12) throw new Error(`${r.title}: month ${m[2]} in the file name`);
    if (list.some(x => x.month === month)) throw new Error(`dados.gov.pt: two execution files for ${year}-${m[2]}`);
    const t = await keepTable(d, r, `eo-exec-${year}-${m[2]}`, 'exec');
    if (t.year !== year || t.month !== month) throw new Error(`${r.title}: the file says ${t.year}-${t.month}`);
    list.push(t);
  }
}
// Stop checks: the months are spending accumulated over the year, so each one is at least the one before (a correction may take a
// little back), and in millions of euros: a whole year's spending stays within reach of the approved total.
for (const [year, list] of execByYear) {
  const plan = tables.plan.get(year).total;
  for (const [i, t] of list.entries()) {
    if (!(t.total > 0) || t.total > plan * 1.5) throw new Error(`execução ${year}-${t.month}: total ${t.total} is not in millions of euros against ${plan} approved`);
    if (i > 0 && t.total < list[i - 1].total * 0.98) throw new Error(`execução ${year}: ${t.total} at the end of month ${t.month}, less than ${list[i - 1].total} a month before (accumulated spending fell)`);
  }
}
const lastMonth = execByYear.get(lastPlan)?.at(-1) ?? null;
const soFar = !tables.spent.has(lastPlan) ? lastMonth : null;

/* ------------------------------------------------------------------ *
 * 2. Votes: the final overall vote of each budget law
 * ------------------------------------------------------------------ */
const partiesFile = path.join(OUT_DIR, 'parties.json');
if (!fs.existsSync(partiesFile)) throw new Error(`parties.json not found in ${OUT_DIR} — run parties.mjs first.`);
const partiesData = JSON.parse(fs.readFileSync(partiesFile, 'utf8'));
// Every code the party register knows: a past legislature's line may name a group that has no seats today.
const knownCodes = partiesData.parties.map(p => p.code);
const inParliament = partiesData.parties.filter(p => p.inParliament).map(p => p.code);

const LAW_TITLE = /^(?:Aprova o )?Orçamento do Estado para (\d{4})$/i;
const votes = new Map();

function addVote(year, { law, date, result, detalhe, source, field, url }) {
  if (votes.has(year)) throw new Error(`Two budget laws for ${year}`);
  const parsed = parseLine(detalhe, knownCodes);
  if (parsed.unknown.length) throw new Error(`Budget ${year}: vote line with tokens not read: ${parsed.unknown.join(', ')}`);
  const positions = Object.fromEntries(Object.entries(parsed.positions).filter(([, p]) => p !== null));
  const src = { source, field };
  votes.set(year, {
    law: { value: law, src }, date: { value: date, src }, result: { value: result, src },
    line: { value: plainLine(detalhe), src: { ...src, rule: 'Posição de cada partido = a coluna da linha oficial onde a sigla aparece sem número (mesma regra das outras votações do site).' } },
    positions, dissent: parsed.dissent, counts: parsed.counts, url
  });
}

// Earlier legislatures: the kept copies of the official pages.
const between = (s, a, b) => { const i = s.indexOf(a); if (i < 0) return null; const j = s.indexOf(b, i + a.length); return j < 0 ? null : s.slice(i + a.length, j); };
for (const f of FROZEN) {
  const fileName = `DetalheIniciativa-BID${f.bid}.html`;
  const buf = fs.readFileSync(path.join(FROZEN_DIR, fileName));
  const html = buf.toString('utf8');
  const text = s => s.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
  const title = text(html).match(/Proposta de Lei (\d+\/[XVI]+)\/\d\s+(?:Aprova o )?Orçamento do Estado para (\d{4})/);
  if (!title) throw new Error(`${fileName}: not a State Budget law page`);
  const phase = html.indexOf('Votação final global</span>');
  const block = phase < 0 ? null : html.slice(phase, phase + 20000);
  const date = block && between(block, '>Votação em ', ' na Reunião');
  const result = block && text(between(block, '_lblResultado" class="TextoRegular">', '</span>') ?? '');
  const detalhe = block && between(block, '_lblDetalhes" class="TextoRegular">', '</span>');
  if (!date || !result || !detalhe) throw new Error(`${fileName}: final overall vote not found`);
  const id = `ar-oe-${title[2]}`, url = INITIATIVE_URL + f.bid;
  sources.push({
    ...keepRaw(fileName, buf, {
      id, name: `Assembleia da República · Proposta de Lei ${title[1]} (Orçamento do Estado para ${title[2]})`, page: url, url,
      licence: AR_LICENCE, licenceUrl: AR_LICENCE_URL,
      note: 'Cópia da página oficial guardada pelo Relator.pt: a votação final global não muda, e o site do Parlamento falha muitas vezes nesta página. A página tem partes que mudam a cada pedido, por isso uma nova cópia nunca dá a mesma impressão digital.'
    }),
    fetchedAt: f.copiedAt
  });
  addVote(Number(title[2]), { law: `Proposta de Lei ${title[1]}`, date, result, detalhe, source: id, field: 'Fase "Votação final global": data, resultado e linha de votação (página da iniciativa)', url });
}

// Current legislature: the Iniciativas file votes.mjs kept in this run (its receipt, its untouched copy), not a second download.
const votesFile = path.join(OUT_DIR, 'votes.json');
if (!fs.existsSync(votesFile)) throw new Error(`votes.json not found in ${OUT_DIR} — run votes.mjs first.`);
const iniReceipt = JSON.parse(fs.readFileSync(votesFile, 'utf8')).sources.find(s => s.id.startsWith('ar-iniciativas:'));
if (!iniReceipt) throw new Error('votes.json cites no Iniciativas file.');
/** The raw copy a votes.json receipt cites. Missing = votes.mjs did not download in this run (tools/run.mjs then skips this step). */
function votesCopy(receipt) {
  const file = localCopy(receipt.copy);
  if (!fs.existsSync(file)) throw new Error(`votes.json cites ${receipt.copy}, which is not on this machine: votes.mjs did not download it in this run. Run votes.mjs first (tools/run.mjs does not run budget.mjs when votes.mjs failed).`);
  return fs.readFileSync(file);
}
const ini = { receipt: { ...iniReceipt, id: 'ar-iniciativas' }, data: parseJson(votesCopy(iniReceipt)) };
let iniUsed = false;
for (const i of ini.data) {
  const m = (i.IniTitulo ?? '').trim().match(LAW_TITLE);
  if (!m || i.IniDescTipo !== 'Proposta de Lei') continue;
  const fin = (i.IniEventos ?? []).filter(e => /^Votação final global$/i.test((e.Fase ?? '').trim())).flatMap(e => e.Votacao ?? []);
  if (!fin.length) continue;
  if (fin.length > 1) throw new Error(`Budget ${m[1]}: more than one final overall vote`);
  addVote(Number(m[1]), {
    law: `Proposta de Lei ${i.IniNr}/${i.IniLeg}`, date: fin[0].data, result: fin[0].resultado, detalhe: fin[0].detalhe,
    source: 'ar-iniciativas', field: 'IniEventos[] (Fase "Votação final global") · Votacao[].data, resultado, detalhe', url: INITIATIVE_URL + i.IniId
  });
  iniUsed = true;
}
if (iniUsed) sources.push(ini.receipt);

/* ------------------------------------------------------------------ *
 * 2b. Seats on the day of each vote, and who decided the result
 *     The vote line names parties, not how many deputies each had: the seats come from the Parliament's
 *     composition file of that legislature (Informação Base): deputies whose status on the vote day starts with
 *     "Efetivo", by the parliamentary group they belonged to that day. The current legislature's file is the one
 *     parties.mjs/votes.mjs kept in this run; earlier ones are kept in tools/frozen/parlamento/ (they no longer change).
 * ------------------------------------------------------------------ */
const SEATS_RULE = 'Deputados com situação em vigor no dia da votação a começar por «Efetivo» (DepSituacao), contados pelo grupo parlamentar em que estavam nesse dia (DepGP).';
const composition = new Map(); // legislature → { data, source }
function compositionOf(leg) {
  if (composition.has(leg)) return composition.get(leg);
  const frozen = path.join(FROZEN_DIR, `InformacaoBase${leg}_json.txt.gz`);
  let entry;
  if (fs.existsSync(frozen)) {
    const buf = zlib.gunzipSync(fs.readFileSync(frozen));
    const id = `ar-base-${leg.toLowerCase()}`;
    sources.push({
      ...keepRaw(`InformacaoBase${leg}_json.txt`, buf, {
        id, name: `Assembleia da República · Informação Base, ${leg} Legislatura`, page: `${AR}/Cidadania/Paginas/DAInformacaoBase.aspx`, url: `${AR}/Cidadania/Paginas/DAInformacaoBase.aspx`,
        licence: AR_LICENCE, licenceUrl: AR_LICENCE_URL,
        note: 'Cópia guardada pelo Relator.pt do ficheiro de uma legislatura que já terminou (não muda).'
      }),
      fetchedAt: '2026-10-15T10:00:00Z'
    });
    entry = { data: parseJson(buf), source: id };
  } else {
    // The current legislature: the copy votes.mjs cites in this run.
    const receipt = JSON.parse(fs.readFileSync(votesFile, 'utf8')).sources.find(s => s.id.startsWith('ar-base:'));
    if (!receipt || receipt.legislature !== leg) throw new Error(`No Informação Base file for the ${leg} legislature (votes.json cites ${receipt?.legislature ?? 'none'}).`);
    sources.push({ ...receipt, id: 'ar-base' });
    entry = { data: parseJson(votesCopy(receipt)), source: 'ar-base' };
  }
  composition.set(leg, entry);
  return entry;
}
const inForce = (list, from, to, day) => (list ?? []).find(x => (x[from] ?? '') <= day && (!x[to] || x[to] >= day));

for (const [year, v] of votes) {
  const leg = v.law.value.match(/\/([XVI]+)$/)?.[1];
  if (!leg) throw new Error(`Budget ${year}: no legislature in "${v.law.value}"`);
  const { data, source } = compositionOf(leg);
  const day = v.date.value;
  const seats = {};
  for (const d of data.Deputados) {
    const s = inForce(d.DepSituacao, 'sioDtInicio', 'sioDtFim', day);
    if (!s || !/^Efetivo/i.test(s.sioDes ?? '')) continue;
    const g = inForce(d.DepGP, 'gpDtInicio', 'gpDtFim', day)?.gpSigla;
    if (!g) throw new Error(`Budget ${year}: deputy ${d.DepCadId} holds a seat on ${day} with no group.`);
    seats[g] = (seats[g] ?? 0) + 1;
  }
  const total = Object.values(seats).reduce((a, b) => a + b, 0);
  if (total < 220 || total > 230) throw new Error(`Budget ${year}: ${total} seats on ${day}, expected about 230.`);

  // Deputies per column: each group in its column, minus its deputies the line lists in another one ("3-PSD").
  const col = { F: 0, A: 0, C: 0 };
  for (const [p, n] of Object.entries(seats)) {
    const pos = v.positions[p];
    if (!['F', 'A', 'C'].includes(pos)) continue;
    const moved = Object.values(v.counts[p] ?? {}).reduce((a, b) => a + b, 0);
    col[pos] += n - moved;
    for (const [b, k] of Object.entries(v.counts[p] ?? {})) if (b in col) col[b] += k;
  }
  // Decided it: a group not voting for, whose deputies voting against instead would have turned "for > against" round.
  const passes = col.F > col.C;
  const decisive = passes ? Object.keys(seats).filter(p => v.positions[p] === 'A' && col.F <= col.C + seats[p]) : [];
  const rule = `${SEATS_RULE} Aprovado quando a favor > contra. «Decidiu»: um partido que se absteve e que, votando contra com todos os seus deputados, faria os votos contra igualar ou passar os a favor.`;
  v.seats = { value: seats, src: { source, field: 'Deputados[] (DepSituacao, DepGP)', rule } };
  v.tally = { for: col.F, abstain: col.A, against: col.C, total, majorityAlone: col.F > total / 2, decisive };
}

/* ------------------------------------------------------------------ *
 * 2c. The State's account of each year (Conta Geral do Estado), as Parliament voted it
 *     The Atividades file of the current legislature (AtividadesGerais.Relatorios[], Tipo "CGE"): the plenary vote with its official
 *     line, the committee's opinion, the rapporteurs and the documents (rules in lib/accounts.mjs). Downloaded with the shared helper,
 *     so the run reads one copy of it with influence.mjs. Each account sits on its year's row; a new year's appears by itself.
 * ------------------------------------------------------------------ */
const atividades = await fetchArDataset('DAatividades', 'ar-atividades', 'Assembleia da República · Atividades');
const relatorios = atividades.data?.AtividadesGerais?.Relatorios;
if (!Array.isArray(relatorios)) throw new Error('Atividades: no AtividadesGerais.Relatorios list — the format may have changed.');
const seatsOf = p => Number(p.seats?.value ?? p.seats ?? 0);
const seatOrder = partiesData.parties.filter(p => p.inParliament).sort((a, b) => seatsOf(b) - seatsOf(a)).map(p => p.code);
const accounts = new Map(accountsOf(relatorios, knownCodes, seatOrder).map(a => [a.year, a]));
const ACCOUNT_FIELD = 'AtividadesGerais.Relatorios[] (Tipo "CGE"): Assunto, DataEntrada, Comissao, VotacaoDebate[], VotacaoRelatorio, Relatores[], Documentos[]';

/* ------------------------------------------------------------------ *
 * 3. One row per year (areas after section 4)
 * ------------------------------------------------------------------ */
const money = (t, field) => ({ byArea: t.byArea, total: t.total, src: { source: t.source, field, rule: TOTAL_RULE } });
const EXEC_FIELD = 'Código, Descrição, Mês Atual (despesa acumulada até ao fim do mês)';
// A budget Parliament has voted but whose approved money the Entidade Orçamental has not published yet (it does a few months after
// the law: OE2026 on 12 Mar 2026, OE2025 on 30 May 2025) gets its row now, with plan null: its vote and its amendments are shown
// at once, and the money fills in by itself on the first run after the file appears. Only years after the newest money file.
const votedAhead = [...votes.keys()].filter(y => y > lastPlan);
const years = [...tables.plan.keys(), ...votedAhead].sort((a, b) => a - b).map(year => {
  const plan = tables.plan.get(year), spent = tables.spent.get(year);
  return {
    year,
    plan: plan ? money(plan, 'Código, Descrição, Orçamento Aprovado') : null,
    spent: spent ? { ...money(spent, 'Código, Descrição, Valor CGE'), untilMonth: null }
      : soFar?.year === year ? { ...money(soFar, EXEC_FIELD), untilMonth: soFar.month } : null,
    // D6: one entry per monthly file published (accumulated from January), only for the two budgets the screen shows.
    months: (execByYear.get(year) ?? []).map(t => ({ month: t.month, ...money(t, EXEC_FIELD) })),
    vote: votes.get(year) ?? null,
    // The year's account as Parliament voted it (absent until the Atividades file has it; absent in files built before 1 Nov 2026).
    account: accounts.has(year) ? { value: accounts.get(year), src: { source: 'ar-atividades', field: ACCOUNT_FIELD, rule: ACCOUNT_RULE } } : null
  };
});
for (const y of years) if (!y.vote) console.warn(`  budget ${y.year}: no final overall vote found (shown as "por votar").`);
for (const y of votedAhead) console.log(`  budget ${y}: voted, approved money not on dados.gov.pt yet (shown with its vote and amendments only).`);
for (const [year, a] of accounts) {
  if (!years.some(y => y.year === year)) { console.warn(`  Conta Geral do Estado de ${year}: no budget row for that year, not shown.`); continue; }
  console.log(`  Conta Geral do Estado de ${year}: ${a.plenary.length ? a.plenary.map(v => `${v.result} a ${v.date}`).join('; ') : 'sem votação em plenário ainda'}.`);
}
if (years.some(y => y.account)) sources.push({ ...atividades.receipt, id: 'ar-atividades' });

/* ------------------------------------------------------------------ *
 * 4. What each area includes: the COFOG groups, word for word from the EU regulation
 *    (Regulamento (UE) n.º 549/2013, SEC 2010, Anexo A, capítulo 23), in Portuguese.
 *    EUR-Lex blocks scripts, so a copy from the Publications Office is kept in tools/frozen/eu/.
 * ------------------------------------------------------------------ */
const COFOG_URL = 'http://publications.europa.eu/resource/celex/32013R0549';
const cofogBuf = zlib.gunzipSync(fs.readFileSync(path.join(ROOT, 'tools', 'frozen', 'eu', 'CELEX-32013R0549-PT.xhtml.gz')));
sources.push({
  ...keepRaw('CELEX-32013R0549-PT.xhtml', cofogBuf, {
    id: 'eu-sec2010', name: 'Regulamento (UE) n.º 549/2013 (SEC 2010), versão portuguesa', page: 'https://eur-lex.europa.eu/legal-content/PT/TXT/?uri=CELEX:32013R0549', url: COFOG_URL,
    licence: 'Reutilização autorizada desde que a fonte seja indicada (Decisão 2011/833/UE)',
    note: 'Cópia do Serviço das Publicações da UE guardada pelo Relator.pt (o EUR-Lex não deixa programas descarregar a página). O texto do regulamento não muda.'
  }),
  fetchedAt: '2026-10-14T17:24:00Z'
});
const cofogText = cofogBuf.toString('utf8').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/\s+/g, ' ');
const COFOG_START = 'CLASSIFICAÇÃO DAS FUNÇÕES DAS ADMINISTRAÇÕES PÚBLICAS (COFOG) 01 ', COFOG_END = ' CLASSIFICAÇÃO DO CONSUMO INDIVIDUAL';
const cofogFrom = cofogText.indexOf(COFOG_START);
if (cofogFrom < 0) throw new Error('SEC 2010: COFOG table not found');
const cofogBlock = cofogText.slice(cofogFrom + COFOG_START.length - 3, cofogText.indexOf(COFOG_END, cofogFrom));
// "01 Serviços gerais … 01.1 Órgãos executivos … 01.2 …": every code followed by its name, up to the next code.
const groups = {};
for (const m of cofogBlock.matchAll(/(\d{2})\.(\d) (.+?)(?= \d{2}(?:\.\d)? |$)/g)) (groups[m[1]] ??= []).push(m[3].trim());
for (const c of AREAS) if (!(groups[c]?.length >= 4)) throw new Error(`SEC 2010: COFOG division ${c} has ${groups[c]?.length ?? 0} groups`);
const COFOG_FIELD = 'Anexo A, capítulo 23: Classificação das funções das administrações públicas (COFOG), grupos de cada divisão';

/* ------------------------------------------------------------------ *
 * 5. What each group costs: Eurostat, general government expenditure by function (gov_10a_exp),
 *    central government (S1311) of Portugal, total expenditure, millions of euros. National accounts:
 *    close to, but not the same as, the Ministry's public-accounts tables above. Latest year with every group.
 * ------------------------------------------------------------------ */
const ES_URL = 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/gov_10a_exp?format=JSON&lang=EN&geo=PT&sector=S1311&na_item=TE&unit=MIO_EUR&sinceTimePeriod=' + FIRST_YEAR;
const esBuf = await download(ES_URL);
sources.push(keepRaw('eurostat-gov_10a_exp-PT-S1311.json', esBuf, {
  id: 'eurostat-cofog', name: 'Eurostat · Despesa das administrações públicas por função (gov_10a_exp), Portugal, administração central',
  page: 'https://ec.europa.eu/eurostat/databrowser/view/gov_10a_exp/default/table', url: ES_URL,
  licence: 'Reutilização autorizada desde que a fonte seja indicada (© União Europeia, Eurostat)'
}));
const es = parseJson(esBuf);
const esIdx = Object.fromEntries(es.id.map(d => [d, Object.entries(es.dimension[d].category.index).sort((a, b) => a[1] - b[1]).map(x => x[0])]));
const esValue = (cofog, time) => {
  let k = 0;
  for (const [i, d] of es.id.entries()) {
    const want = { cofog99: cofog, time }[d] ?? esIdx[d][0];
    if (!esIdx[d].includes(want)) return null;
    if (d !== 'cofog99' && d !== 'time' && esIdx[d].length !== 1) throw new Error(`Eurostat: more than one ${d} in the answer`);
    k = k * es.size[i] + esIdx[d].indexOf(want);
  }
  return es.value[k] ?? null;
};
const groupCode = (div, i) => `GF${div}${String(i + 1).padStart(2, '0')}`;
// A few groups have no value for Portugal's central government in any year (e.g. civil defence, street lighting):
// they are shown as "sem valor", never as zero. The year = the newest one with at most MAX_EMPTY such gaps.
const MAX_EMPTY = 5;
const emptyIn = t => AREAS.reduce((n, c) => n + groups[c].filter((_, i) => esValue(groupCode(c, i), t) === null).length, 0);
const esYear = [...esIdx.time].reverse().find(t => emptyIn(t) <= MAX_EMPTY);
if (!esYear) throw new Error('Eurostat: no year with the central government\'s COFOG groups');
for (const c of AREAS) {
  // The regulation and Eurostat must list the same groups, in the same order (01.1 … 01.8 = GF0101 … GF0108).
  const esGroups = esIdx.cofog99.filter(g => g.startsWith('GF' + c) && g.length === 6);
  if (esGroups.length !== groups[c].length) throw new Error(`Eurostat: division ${c} has ${esGroups.length} groups, the regulation ${groups[c].length}`);
}
// Every year of the same answer (FIRST_YEAR on), for an area's own page (/orcamento/area/:code): each group's euros year by year,
// null where Eurostat has no value. The headline year above stays the newest one with few gaps.
const esYears = esIdx.time.filter(t => Number(t) >= FIRST_YEAR);
const groupMoney = {
  year: Number(esYear),
  byArea: Object.fromEntries(AREAS.map(c => [c, groups[c].map((_, i) => esValue(groupCode(c, i), esYear))])),
  years: esYears.map(Number),
  history: Object.fromEntries(AREAS.map(c => [c, groups[c].map((_, i) => esYears.map(t => esValue(groupCode(c, i), t)))])),
  src: { source: 'eurostat-cofog', field: `cofog99 = GF0101 … GF1009 · time = ${esYear} · sector = S1311 (administração central) · na_item = TE (despesa total) · unit = MIO_EUR` },
  historySrc: { source: 'eurostat-cofog', field: `cofog99 = GF0101 … GF1009 · time = ${esYears.join(', ')} · sector = S1311 (administração central) · na_item = TE (despesa total) · unit = MIO_EUR` }
};

// Area names as the newest approved budget writes them.
const newest = tables.plan.get(lastPlan);
const areas = AREAS.map(code => ({
  code,
  name: { value: newest.names[code], src: { source: newest.source, field: 'Descrição' } },
  includes: { value: groups[code], src: { source: 'eu-sec2010', field: COFOG_FIELD } }
}));

writeOut('budget.json', { generatedAt: new Date().toISOString(), firstYear: FIRST_YEAR, parties: inParliament, areas, groupMoney, years, sources });
console.log(`budget.json: ${years.length} budgets (${years[0].year}–${years.at(-1).year}), ${years.filter(y => y.vote).length} with their final vote, ${years.filter(y => !y.plan).length} without their money yet, ${sources.length} official files.`);
