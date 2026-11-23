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
import { logFlags } from './lib/flags.mjs';
import { WEEKLY_NETWORK_TRIES, OUT_DIR, LIVE_DIR, fetchOrKept, isUnreachable, ACCEPT_DATA_DROP, warnAccepted, AR, AR_LICENCE, AR_LICENCE_URL, download, keepRaw, decode, assertDecoded, arDataset, fetchArDataset, parseJson, sha256, fact, versionDay, writeOut } from './lib/official.mjs';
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
// The Tribunal Constitucional's site refuses GitHub's runners for minutes at a time (29–30 Oct 2026). When it cannot be
// reached, the register is read from its last copy (fetchOrKept) and the logos are the published ones: the register
// changes a few times a year, and every Parliament file is still today's.
let registerFromCopy = false;
async function readRegister() {
  const { buf, receipt, kept, weeklySkipped } = await fetchOrKept('tc-registo', async () => {
    const buf = await download(TC_LIST, { tries: WEEKLY_NETWORK_TRIES });
    return { buf, receipt: keepRaw('tc-partidos.html', buf, {
      id: 'tc-registo',
      name: 'Tribunal Constitucional · Lista de Partidos',
      page: TC_LIST,
      url: TC_LIST,
      licence: 'A página oficial não indica licença'
    }) };
  }, { weekly: true }); // the register changes a few times a year: asked once a week (lib/weekly.mjs)
  registerFromCopy = kept || !!weeklySkipped;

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
    // Notes after the date, e.g. "[ex-MEP-PV]" (former names), copied as they are. The page writes them
    // either on a new line in <span class="links"> (PAN) or straight after the date (ADN, A)T): the
    // whole rest of the date cell is read, so no text there is ever dropped.
    const dateCell = row.match(/<td class="h7b">\s*\d{2}-\d{2}-\d{4}([\s\S]*?)<\/td>/);
    const note = dateCell ? dateCell[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() : '';
    parties.push({
      name: assertDecoded(decode(name[1].replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim(), 'the register'),
      sigla: assertDecoded(decode(cells[0]).trim(), 'the register'),
      logoUrl: new URL(logo[1], TC_LIST).href,
      registeredOn: `${date[3]}-${date[2]}-${date[1]}`,
      registeredOnText: date[0],
      note: note ? assertDecoded(decode(note).replace(/\s+/g, ' ').trim(), 'the register') : null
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
  // The same receipts votes.mjs makes (fetchArDataset): one version of each file per run, also when it is the last copy.
  const { receipt: baseReceipt, buf: baseBuf } = await fetchOrKept('ar-base', async () => {
    const base = await arDataset('DAInformacaoBase');
    const buf = await download(base.url);
    return { buf, receipt: keepRaw(base.fileName, buf, {
      id: 'ar-base', name: 'Assembleia da República · Informação Base',
      page: base.page, url: base.url, legislature: base.legislature,
      licence: AR_LICENCE, licenceUrl: AR_LICENCE_URL
    }) };
  });

  const { receipt: orgaosReceipt, buf: orgaosBuf } = await fetchOrKept('ar-orgaos', async () => {
    const orgaos = await arDataset('DAComposicaoOrgaos');
    const buf = await download(orgaos.url);
    return { buf, receipt: keepRaw(orgaos.fileName, buf, {
      id: 'ar-orgaos', name: 'Assembleia da República · Composição de Órgãos',
      page: orgaos.page, url: orgaos.url, legislature: orgaos.legislature,
      licence: AR_LICENCE, licenceUrl: AR_LICENCE_URL
    }) };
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

  return { receipts: [baseReceipt, orgaosReceipt], legislature: baseReceipt.legislature, groups, deputies, leaders, noCurrentStatus };
}

/* ------------------------------------------------------------------ *
 * 5. Logos — copied from the register, each with its own hash
 * ------------------------------------------------------------------ */
// PNG, GIF and JPEG (the formats the register uses), by their first bytes. An error page served with 200
// must never be kept as a logo: the site would show it.
const IMAGE_MAGIC = [
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.from('GIF87a'),
  Buffer.from('GIF89a'),
  Buffer.from([0xff, 0xd8, 0xff])
];
function assertImage(buf, url) {
  if (buf.contentType && !/^image\//i.test(buf.contentType)) throw new Error(`Logo ${url} served as "${buf.contentType}", not an image — not kept.`);
  if (!IMAGE_MAGIC.some(magic => buf.subarray(0, magic.length).equals(magic))) {
    throw new Error(`Logo ${url} is not a PNG, GIF or JPEG (starts with "${buf.subarray(0, 16).toString('latin1').replace(/[^\x20-\x7e]/g, '.')}") — not kept.`);
  }
}

/** The published logo for this image address, if its file is here and still has its fingerprint. */
function publishedLogo(url) {
  const livePartiesFile = path.join(LIVE_DIR, 'parties.json');
  if (!fs.existsSync(livePartiesFile)) return null;
  const logo = JSON.parse(fs.readFileSync(livePartiesFile, 'utf8')).parties.map(p => p.logo).find(l => l?.sourceUrl === url);
  const file = logo && path.join(LIVE_DIR, logo.path.slice('data/'.length));
  if (!file || !fs.existsSync(file) || sha256(fs.readFileSync(file)) !== logo.sha256) return null;
  fs.mkdirSync(LOGO_DIR, { recursive: true });
  fs.copyFileSync(file, path.join(LOGO_DIR, path.basename(file)));
  return { path: logo.path, sourceUrl: logo.sourceUrl, sha256: logo.sha256 };
}

async function keepLogo(code, url) {
  // Register read from its copy = the Tribunal's site is down: each logo would wait out the same 150 s of retries.
  const kept = registerFromCopy && publishedLogo(url);
  if (kept) return kept;
  let buf;
  try { buf = await download(url); } catch (err) {
    // The site went away between the register and this logo: the published one, if this address had one.
    const published = isUnreachable(err) && publishedLogo(url);
    if (!published) throw err;
    console.log(`::warning title=Logo from its published copy::${url}: ${err.cause?.code ?? err.message}`);
    return published;
  }
  assertImage(buf, url);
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

// Files that read fine but changed much more than usual against the published data (same legislature only;
// a new one starts from scratch). Published as the files give them, with a flag the site shows: the official
// export has dropped records it still shows on its own pages. A flag keeps its first baseline (value and day of
// that file version) until the value is back within the tolerance. VP_ACCEPT_DATA_DROP=1 = the change is real, no flag.
const SEAT_TOTAL_TOLERANCE = 5;        // seat holders + deputies without a current status: at most this change
const PARTY_SEAT_CHANGE_MIN = 3;       // a party in Parliament: at most max(this, share below × published seats)
const PARTY_SEAT_CHANGE_SHARE = 0.25;
const REGISTER_DROP_MAX = 2;           // parties in the Tribunal Constitucional register: at most this many fewer
const livePartiesFile = path.join(LIVE_DIR, 'parties.json');
const published = fs.existsSync(livePartiesFile) ? JSON.parse(fs.readFileSync(livePartiesFile, 'utf8')) : null;
const partyFlags = [];
if (published && published.legislature !== parliament.legislature) console.log(`legislatura nova (${published.legislature} → ${parliament.legislature}): sem comparação com os dados publicados`);
if (published?.legislature === parliament.legislature) {
  /** The baseline: a flag already published keeps its own, else the published value and its file's day. */
  const baseline = (kind, party, value, base) => {
    const kept = (published.flags ?? []).find(f => f.kind === kind && (f.party ?? null) === party);
    return kept ? { was: kept.was, wasDate: kept.wasDate } : { was: value, wasDate: versionDay(published, base) };
  };
  const flag = (kind, party, b, now) => partyFlags.push({ kind, ...(party ? { party } : {}), was: b.was, now, wasDate: b.wasDate });

  const total = parliament.deputies.length + parliament.noCurrentStatus.length;
  const totalB = baseline('seats-total', null, (published.totalSeats ?? 0) + (published.noCurrentStatus?.deputies?.length ?? 0), 'ar-base');
  if (Math.abs(total - totalB.was) > SEAT_TOTAL_TOLERANCE) flag('seats-total', null, totalB, total);

  const groupCodes = new Set(parliament.groups.map(g => g.sigla));
  const wasIn = published.parties.filter(p => p.inParliament);
  for (const code of new Set([...wasIn.map(p => p.code), ...groupCodes])) {
    const b = baseline('party-seats', code, wasIn.find(p => p.code === code)?.seats?.value ?? 0, 'ar-base');
    const now = groupCodes.has(code) ? parliament.deputies.filter(d => d.party === code).length : 0;
    if (Math.abs(now - b.was) > Math.max(PARTY_SEAT_CHANGE_MIN, b.was * PARTY_SEAT_CHANGE_SHARE)) flag('party-seats', code, b, now);
  }

  const registerB = baseline('register', null, published.parties.filter(p => p.registerCode).length, 'tc-registo');
  if (registerB.was - register.parties.length > REGISTER_DROP_MAX) flag('register', null, registerB, register.parties.length);

  const leadersB = baseline('leaders', null, published.parties.filter(p => p.leader?.value).length, 'ar-orgaos');
  const leadersNow = Object.keys(parliament.leaders).length;
  if (leadersB.was && !leadersNow) flag('leaders', null, leadersB, leadersNow);

  if (partyFlags.length && ACCEPT_DATA_DROP) {
    warnAccepted(partyFlags);
    partyFlags.length = 0;
  } else logFlags('Parties: published with a flag (the official files may be wrong)', partyFlags);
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
          'Membro ativo da Conferência de Líderes com o cargo "Líder de Grupo Parlamentar" sem data de fim.')
      : fact(null, 'ar-orgaos', 'ConferenciaLideres.HistoricoComposicao[]',
          'Nenhum membro ativo com o cargo "Líder de Grupo Parlamentar" na data de geração.'),
    leaderId: leader?.id ?? null,
    deputies: own
      .sort((a, b) => a.district.localeCompare(b.district, 'pt') || a.name.localeCompare(b.name, 'pt'))
      .map(({ id, name, district, status }) => ({ id, name, district, status })),
    deputiesSrc: { source: 'ar-base', field: 'Deputados[]', rule: 'Deputados com situação atual "Efetivo…", agrupados por círculo eleitoral (campo DepCPDes). O número ao lado de cada círculo é a contagem dos nomes listados; a situação ("Efetivo Definitivo", etc.) é a do campo DepSituacao do ficheiro de dados abertos, não a da página de deputados do site do Parlamento. Cada nome abre a página do deputado neste site.' }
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
      `A sigla ${code} não consta da lista GruposParlamentares[] do ficheiro Informação Base da legislatura atual (nenhuma sigla corresponde pela regra: maiúsculas, sem pontos nem espaços).`),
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
      rule: 'Deputados sem nenhuma situação registada (DepSituacao) em vigor na data de geração (nenhuma em vigor nessa data): o ficheiro não indica a situação atual. Não são contados nos lugares. Mostra-se a última situação registada e a sua data de fim, sem alterações.' }
  },
  sources: [register.receipt, ...parliament.receipts],
  parties
};

if (partyFlags.length) out.flags = partyFlags;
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

// Biographies that disappear from the Registo Biográfico file: more than BIO_DROP_SHARE fewer deputies with one
// than published → published as the file gives it, with a flag (same rules as the flags above).
const BIO_DROP_SHARE = 0.1;
const liveDeputiesFile = path.join(LIVE_DIR, 'deputies.json');
const publishedDeputies = fs.existsSync(liveDeputiesFile) ? JSON.parse(fs.readFileSync(liveDeputiesFile, 'utf8')) : null;
const deputyFlags = [];
if (publishedDeputies?.legislature === parliament.legislature) {
  const kept = (publishedDeputies.flags ?? []).find(f => f.kind === 'bios');
  const was = kept ? kept.was : publishedDeputies.deputies.filter(d => d.bio).length;
  const now = built.deputies.filter(d => d.bio).length;
  const flag = { kind: 'bios', was, now, wasDate: kept ? kept.wasDate : versionDay(publishedDeputies, 'ar-bio') };
  if (now < was * (1 - BIO_DROP_SHARE) && ACCEPT_DATA_DROP) warnAccepted([flag]);
  else if (now < was * (1 - BIO_DROP_SHARE)) {
    deputyFlags.push(flag);
    logFlags('Biographies: published with a flag (the official file may be wrong)', [flag]);
  }
}

writeOut('deputies.json', {
  generatedAt: out.generatedAt,
  legislature: parliament.legislature,
  sources: [parliament.receipts[0], bio.receipt],
  deputies: built.deputies,
  ...(deputyFlags.length ? { flags: deputyFlags } : {})
}, { compact: true });

console.log(`${built.deputies.length} deputados · ${built.deputies.length - built.missing.length} com biografia`);
if (built.missing.length) console.warn('Sem biografia no ficheiro:', built.missing.join(', '));
