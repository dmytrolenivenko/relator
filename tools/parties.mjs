/**
 * parties.mjs — relator.pt
 *
 * Builds web/public/data/parties.json: every party that legally exists in Portugal,
 * and, for the ones in parliament, seats, parliamentary leader and deputies.
 *
 * Nothing is typed by hand. Every value carries its receipt: which official file it
 * came from, the SHA-256 of that file as downloaded, the field it was read from and
 * the rule applied. Anyone can download the same files and check.
 *
 * Sources
 *   ar-base    Assembleia da República · Dados Abertos · Informação Base
 *   ar-orgaos  Assembleia da República · Dados Abertos · Composição de Órgãos
 *   tc-registo Tribunal Constitucional · Lista de Partidos (the legal register)
 *   ar-bio     Assembleia da República · Dados Abertos · Registo Biográfico (deputies.json only)
 *
 * Also writes deputies.json (see lib/deputies.mjs), from the same Informação Base download.
 *
 * Usage: node tools/parties.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { OUT_DIR, AR, AR_LICENCE, AR_LICENCE_URL, download, keepRaw, decode, assertDecoded, arDataset, fetchArDataset, parseJson, sha256, fact, writeOut } from './lib/official.mjs';
import { buildDeputies } from './lib/deputies.mjs';

const LOGO_DIR = path.join(OUT_DIR, 'logos');
const TC_LIST = 'https://www.tribunalconstitucional.pt/tc/partidos.html';

/* ------------------------------------------------------------------ *
 * 2. Party identity — one code per party across both sources
 *    AR writes "PSD", "BE"; the register writes "PPD/PSD", "B.E.".
 *    Normalising (drop dots and spaces, split on "/") matches them without a
 *    hand-written table.
 * ------------------------------------------------------------------ */
const norm = s => s.toUpperCase().replace(/[.\s]/g, '');
const codesOf = sigla => norm(sigla).split('/').filter(Boolean);
const slugOf = code => code.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/* ------------------------------------------------------------------ *
 * 3. Tribunal Constitucional — every legally registered party
 * ------------------------------------------------------------------ */
async function readRegister() {
  const buf = await download(TC_LIST);
  const receipt = keepRaw('tc-partidos.html', buf, {
    id: 'tc-registo',
    name: 'Tribunal Constitucional · Lista de Partidos',
    page: TC_LIST,
    url: TC_LIST,
    licence: 'A página oficial não indica licença'
  });

  // Read each table row on its own: rows carry stray HTML comments and extra notes,
  // so one big regex silently skips some of them.
  // Rows inside HTML comments are parties the Tribunal removed from the list: not shown on its page, not read here.
  const html = buf.toString('utf8').replace(/<!--[\s\S]*?-->/g, '');
  const parties = [];
  let partyRows = 0;
  for (const [row] of html.matchAll(/<tr>[\s\S]*?<\/tr>/g)) {
    const name = row.match(/<h5>([\s\S]*?)<\/(?:h5|td)>/); // the IL row closes <h5> with </td>
    if (!name) continue; // header rows
    partyRows++;
    const logo = row.match(/<img src="([^"]*partidos\/[^"]+)"/);
    const cells = [...row.matchAll(/<td class="h7b">([^<]+)</g)].map(m => m[1]);
    const date = cells[1]?.match(/(\d{2})-(\d{2})-(\d{4})/);
    // A party row we cannot read in full stops the build: a row is never skipped silently.
    if (!logo || !date || !cells[0]) throw new Error(`Register parse: party row without logo, acronym or date — the page changed:\n${row.slice(0, 300)}`);
    // Notes after the date, e.g. "[ex-MEP-PV]" (former names), copied as they are.
    const note = row.match(/<span class="links">([\s\S]*?)<\/span>/);
    parties.push({
      name: decode(name[1].replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim(),
      sigla: decode(cells[0]).trim(),
      logoUrl: new URL(logo[1], TC_LIST).href,
      registeredOn: `${date[3]}-${date[2]}-${date[1]}`,
      registeredOnText: date[0],
      note: note ? assertDecoded(decode(note[1].replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim(), 'the register') : null
    });
  }
  if (!parties.length || parties.length !== partyRows) throw new Error(`Register parse: ${parties.length} of ${partyRows} party rows read`);
  return { receipt, parties };
}

/* ------------------------------------------------------------------ *
 * 4. Assembleia da República — who is in parliament today
 * ------------------------------------------------------------------ */
// Current = in force on the day of the build: started on or before today, and no end date or one not yet passed.
const TODAY = new Date().toISOString().slice(0, 10);
const isCurrent = entry => {
  const start = entry.sioDtInicio || entry.SioDtInicio;
  const end = entry.sioDtFim || entry.SioDtFim;
  return (!start || start <= TODAY) && (!end || end >= TODAY);
};
// On a changeover day two entries can both be in force; the one that started last wins.
const currentOf = list => (list || []).filter(isCurrent)
  .sort((x, y) => (y.sioDtInicio || '').localeCompare(x.sioDtInicio || ''))[0];

async function readParliament() {
  const base = await arDataset('DAInformacaoBase');
  const baseBuf = await download(base.url);
  const baseReceipt = keepRaw(base.fileName, baseBuf, {
    id: 'ar-base', name: 'Assembleia da República · Informação Base',
    page: base.page, url: base.url, legislature: base.legislature,
    licence: AR_LICENCE, licenceUrl: AR_LICENCE_URL
  });

  const orgaos = await arDataset('DAComposicaoOrgaos');
  const orgaosBuf = await download(orgaos.url);
  const orgaosReceipt = keepRaw(orgaos.fileName, orgaosBuf, {
    id: 'ar-orgaos', name: 'Assembleia da República · Composição de Órgãos',
    page: orgaos.page, url: orgaos.url, legislature: orgaos.legislature,
    licence: AR_LICENCE, licenceUrl: AR_LICENCE_URL
  });

  const info = parseJson(baseBuf);
  const groups = info.GruposParlamentares.map(g => ({ sigla: g.sigla, name: g.nome }));

  // A seat is held by a deputy whose current status starts with "Efetivo"
  // (Efetivo, Efetivo Temporário, Efetivo Definitivo). Substitutes and suspended
  // deputies do not count.
  const deputies = [];
  // Deputies whose every situation entry has an end date: the file does not say what they are now.
  // They are not counted, and they are listed, so the gap is visible instead of silent.
  const noCurrentStatus = [];
  for (const d of info.Deputados) {
    const status = currentOf(d.DepSituacao);
    const group = (d.DepGP || []).at(-1);
    if (!status) {
      const lastEntry = [...(d.DepSituacao || [])].sort((x, y) => (y.sioDtInicio || '').localeCompare(x.sioDtInicio || ''))[0];
      noCurrentStatus.push({
        id: String(d.DepCadId), name: d.DepNomeParlamentar, district: d.DepCPDes, party: group?.gpSigla ?? null,
        lastStatus: lastEntry?.sioDes ?? null, lastEnd: lastEntry?.sioDtFim ?? null
      });
      continue;
    }
    if (!status || !/^Efetivo/.test(status.sioDes)) continue;
    if (!group?.gpSigla) throw new Error(`Deputy ${d.DepCadId} (${d.DepNomeParlamentar}) holds a seat but has no group in DepGP — not counted anywhere. Decide how to show it before publishing.`);
    deputies.push({
      id: String(d.DepCadId),
      name: d.DepNomeParlamentar,
      district: d.DepCPDes,
      party: group.gpSigla,
      status: status.sioDes
    });
  }

  // Parliamentary leader = current member of the Conferência de Líderes holding the
  // "Líder de Grupo Parlamentar" role with no end date.
  const leaders = {};
  for (const m of parseJson(orgaosBuf).ConferenciaLideres.HistoricoComposicao || []) {
    const active = (m.depSituacao || []).some(s => isCurrent(s) && s.sioDes === 'Ativo');
    const role = (m.depCargo || []).some(c => !c.carDtFim && c.carDes === 'Líder de Grupo Parlamentar');
    const party = (m.depGP || []).at(-1)?.gpSigla;
    if (active && role && party) leaders[party] = { id: String(m.depCadId), name: m.depNomeParlamentar };
  }

  return { receipts: [baseReceipt, orgaosReceipt], legislature: base.legislature, groups, deputies, leaders, noCurrentStatus };
}

/* ------------------------------------------------------------------ *
 * 5. Logos — copied from the register, each with its own hash
 * ------------------------------------------------------------------ */
async function keepLogo(code, url) {
  const buf = await download(url);
  const ext = path.extname(new URL(url).pathname) || '.png';
  const file = `${slugOf(code)}${ext}`;
  fs.mkdirSync(LOGO_DIR, { recursive: true });
  fs.writeFileSync(path.join(LOGO_DIR, file), buf);
  return { path: `data/logos/${file}`, sourceUrl: url, sha256: sha256(buf) };
}

/* ------------------------------------------------------------------ *
 * 6. Join and write
 * ------------------------------------------------------------------ */
const register = await readRegister();
const parliament = await readParliament();

const registerByCode = new Map();
for (const p of register.parties) for (const c of codesOf(p.sigla)) {
  if (registerByCode.has(c)) throw new Error(`Register: acronym "${c}" matches two parties (${registerByCode.get(c).sigla}, ${p.sigla}) — cannot tell them apart.`);
  registerByCode.set(c, p);
}

const MATCH_RULE =
  'Linha do registo do Tribunal Constitucional encontrada pela sigla: as duas siglas em maiúsculas, sem pontos nem espaços, ' +
  'e a sigla do registo separada em "/" (ex.: "PPD/PSD" corresponde a "PSD", "B.E." a "BE"). Valor copiado do registo, sem alterações.';
const LOGO_RULE = 'Imagem descarregada do registo do Tribunal Constitucional e publicada sem alterações; a impressão digital (SHA-256) é a do ficheiro descarregado.';
const regFacts = (reg, matchedByCode) => {
  const rule = matchedByCode ? MATCH_RULE : undefined;
  return {
    registerCode: fact(reg.sigla, 'tc-registo', 'sigla', rule),
    officialName: fact(reg.name, 'tc-registo', 'denominação', rule),
    registeredOn: fact(reg.registeredOn, 'tc-registo', 'data de inscrição',
      `No registo: "${reg.registeredOnText}". Guardada como ano-mês-dia.` + (rule ? ' ' + rule : '')),
    registerNote: reg.note ? fact(reg.note, 'tc-registo', 'nota junto à data de inscrição', rule) : null
  };
};

const parties = [];
const matched = new Set();

for (const g of parliament.groups) {
  const reg = registerByCode.get(norm(g.sigla));
  if (reg) matched.add(reg);
  const own = parliament.deputies.filter(d => d.party === g.sigla);
  const leader = parliament.leaders[g.sigla];

  parties.push({
    code: g.sigla,
    slug: slugOf(g.sigla),
    inParliament: true,
    name: fact(g.name, 'ar-base', 'GruposParlamentares[].nome'),
    ...(reg ? regFacts(reg, true) : { registerCode: null, officialName: null, registeredOn: null, registerNote: null }),
    logo: reg ? { ...(await keepLogo(g.sigla, reg.logoUrl)), src: { source: 'tc-registo', field: 'símbolo (imagem)', rule: LOGO_RULE + ' ' + MATCH_RULE } } : null,
    seats: fact(own.length, 'ar-base', 'Deputados[] (DepSituacao, DepGP)',
      `Contagem de deputados cuja situação em vigor na data de geração (DepSituacao com início até essa data e sem data de fim ou com fim ainda não passado) começa por "Efetivo" e cujo último grupo registado (último elemento de DepGP) é ${g.sigla}. Suplentes e suspensos não contam.`),
    leader: leader
      ? fact(leader.name, 'ar-orgaos', 'ConferenciaLideres.HistoricoComposicao[]',
          'Membro activo da Conferência de Líderes com o cargo "Líder de Grupo Parlamentar" sem data de fim.')
      : fact(null, 'ar-orgaos', 'ConferenciaLideres.HistoricoComposicao[]',
          'Nenhum membro activo com o cargo "Líder de Grupo Parlamentar" neste momento.'),
    leaderId: leader?.id ?? null,
    deputies: own
      .sort((a, b) => a.district.localeCompare(b.district, 'pt') || a.name.localeCompare(b.name, 'pt'))
      .map(({ id, name, district, status }) => ({ id, name, district, status })),
    deputiesSrc: { source: 'ar-base', field: 'Deputados[]', rule: 'Deputados com situação actual "Efetivo…", agrupados por círculo eleitoral (campo DepCPDes). O número ao lado de cada círculo é a contagem dos nomes listados; a situação ("Efetivo Definitivo", etc.) é a do campo DepSituacao do ficheiro de dados abertos, não a da página de deputados do site do Parlamento. Cada nome abre a página do deputado neste site.' }
  });
}

for (const reg of register.parties) {
  if (matched.has(reg)) continue;
  const code = reg.sigla;
  parties.push({
    code,
    slug: slugOf(code),
    inParliament: false,
    name: fact(reg.name, 'tc-registo', 'denominação'),
    ...regFacts(reg, false),
    logo: { ...(await keepLogo(code, reg.logoUrl)), src: { source: 'tc-registo', field: 'símbolo (imagem)', rule: LOGO_RULE } },
    seats: fact(0, 'ar-base', 'GruposParlamentares[].sigla',
      `A sigla ${code} não consta da lista GruposParlamentares[] do ficheiro Informação Base da legislatura actual (nenhuma sigla corresponde pela regra: maiúsculas, sem pontos nem espaços).`),
    leader: null,
    leaderId: null,
    deputies: [],
    deputiesSrc: null
  });
}

parties.sort((a, b) => b.seats.value - a.seats.value
  || (a.registeredOn?.value ?? '').localeCompare(b.registeredOn?.value ?? ''));

const out = {
  generatedAt: new Date().toISOString(),
  legislature: parliament.legislature,
  totalSeats: parliament.deputies.length,
  /** Deputies the file gives no current situation for (not counted above), word for word. */
  noCurrentStatus: {
    deputies: parliament.noCurrentStatus,
    src: { source: 'ar-base', field: 'Deputados[].DepSituacao',
      rule: 'Deputados sem nenhuma situação registada (DepSituacao) em vigor na data de geração — todas terminaram antes dessa data: o ficheiro não indica a situação actual. Não são contados nos lugares. Mostra-se a última situação registada e a sua data de fim, sem alterações.' }
  },
  sources: [register.receipt, ...parliament.receipts],
  parties
};

writeOut('parties.json', out);

console.log(`legislatura ${out.legislature} · ${out.totalSeats} lugares`);
console.log(`${parties.filter(p => p.inParliament).length} partidos no Parlamento · ${parties.filter(p => !p.inParliament).length} registados sem lugares`);
for (const p of parties) console.log(' ', p.code.padEnd(10), String(p.seats.value).padStart(3), p.leader?.value ?? '');
for (const s of out.sources) console.log('fonte', s.id.padEnd(11), s.sha256.slice(0, 16), s.bytes, 'bytes');
if (out.totalSeats !== 230) console.warn(`ATENÇÃO: ${out.totalSeats} lugares, esperado 230`);

/* ------------------------------------------------------------------ *
 * 7. Deputies (F6), the same people as the seats above
 * ------------------------------------------------------------------ */
const bio = await fetchArDataset('DARegistoBiografico', 'ar-bio', 'Assembleia da República · Registo Biográfico');
const built = buildDeputies({ deputies: parliament.deputies, bios: bio.data, legislature: parliament.legislature });

writeOut('deputies.json', {
  generatedAt: out.generatedAt,
  legislature: parliament.legislature,
  sources: [parliament.receipts[0], bio.receipt],
  deputies: built.deputies
}, { compact: true });

console.log(`${built.deputies.length} deputados · ${built.deputies.length - built.missing.length} com biografia`);
if (built.missing.length) console.warn('Sem biografia no ficheiro:', built.missing.join(', '));
