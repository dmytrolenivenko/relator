/**
 * Influência: the rules that read who Parliament heard and consulted (tools/influence.mjs) and the EU Transparency Register
 * (tools/eu-register.mjs). Pure functions, covered by tools/test/influence.test.mjs.
 *
 * Nothing here matches names: an organisation is shown as the file writes it. Joins are on official keys only:
 * a hearing to an initiative by the hearing's id (IniEventos[].Comissao[].Audicoes[].id = Audicoes[].IDAudicao),
 * a hearing to its committee by the committee code in its number ("12-COFAP-XVII" → COFAP → CmsAb/CmsNo).
 */

/* ------------------------------------------------------------------ *
 * Rules, word for word in the receipts
 * ------------------------------------------------------------------ */
export const HEARING_RULE =
  'Cada linha é um registo do ficheiro Atividades (Audicoes ou Audiencias), com a data, as entidades e o assunto do ficheiro, sem alterações. ' +
  'Entidades separadas por ";" no ficheiro são mostradas uma a uma. Comissão = o código no número do registo (ex.: "12-COFAP-XVII" → COFAP), ' +
  'com o nome que o ficheiro Atividade dos Deputados dá a esse código (CmsAb → CmsNo). Registos com a data, as entidades e o assunto vazios não são mostrados. ' +
  'Iniciativa = a que, no ficheiro de Iniciativas, cita o identificador do registo. Mais recentes primeiro.';
export const OPINION_RULE =
  'Pedidos de parecer e pareceres recebidos de cada comissão, como o ficheiro de Iniciativas os regista (IniEventos[].Comissao[].PedidosParecer / PareceresRecebidos). ' +
  'Cada entrada do ficheiro é "<entidade> em <AAAA-MM-DD>": a entidade e a data são lidas dessa forma. A mesma entidade com a mesma data em várias fases conta uma vez. ' +
  'Um pedido sem parecer recebido na lista não quer dizer que a entidade não respondeu: só que o ficheiro não regista um parecer recebido.';
export const CONSULTATION_RULE =
  'Iniciativas em apreciação pública, com as datas de início e de fim do ficheiro de Iniciativas (DatainicioApreciacaoPublica, DatafimApreciacaoPublica). ' +
  '"Aberta" = a data de hoje no seu dispositivo está entre as duas datas.';
export const GROUP_RULE =
  'Cada registo tem um grupo, por uma regra fixa sobre o texto do ficheiro (não liga nomes a nada): ' +
  '"Governo" se uma das entidades começa por Ministro/Ministra, Secretário/Secretária de Estado, Primeiro-Ministro ou Vice-Primeiro-Ministro ' +
  '(também depois de "Senhor(a)", "Sr.(ª)" ou "Sua Excelência"), ou se o assunto começa por "Audição do/da/com o" (ou "Audição regimental/conjunta/urgente do/da") seguido de um desses cargos; ' +
  'senão "Peticionários" se o assunto começa por "Petição" ou uma entidade começa por "Peticionári"; ' +
  'senão "Parlamentos e embaixadas" se uma entidade que não começa por "Associação" fala de Embaixada/Embaixador(a), Parlamento, Verkhovna Rada, ' +
  'Congresso Nacional/dos EUA/do Povo, Câmara dos Deputados, Senador(a), Assembleia Nacional, Grande Assembleia, Assembleia da República de outro país, NATO ou OSCE; ' +
  'senão "Organizações e pessoas". O grupo serve só para filtrar: todos os registos continuam na lista.';
export const COMMITTEE_RULE =
  'Nome da comissão = CmsNo do ficheiro Atividade dos Deputados para o código CmsAb. Um código com mais de um nome no ficheiro fica sem nome.';
export const EU_RULE =
  'Organizações do Registo de Transparência da UE com a sede (headOffice) em Portugal, como o ficheiro as publica. ' +
  'Fica de fora a categoria "Self-employed individuals" (pessoas singulares) e não se guardam moradas, telefones nem os nomes das pessoas (infoMembers). ' +
  'Montantes do último ano encerrado (closedYear), em euros, como o ficheiro os declara: um valor ou um intervalo. ' +
  'O registo é declarado pelas próprias organizações; não tem NIF, por isso não se liga às páginas de Dinheiro.';

/** "12-COFAP-XVII", "3-GT-ILRI-XVII": number, committee code, legislature. */
const NUMBER = /^(\d+)-(.+)-([IVXLCDM]+)$/;
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const text = v => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '');

/** Committee code → official name, from the deputies' activity records (CmsAb, CmsNo). A code with two names maps to null. */
export function committeeNames(records) {
  const names = new Map();
  for (const r of records ?? []) for (const l of r.AtividadeDeputadoList ?? []) for (const k of ['Audicoes', 'Audiencias']) for (const h of l[k] ?? []) {
    const code = text(h.CmsAb), name = text(h.CmsNo);
    if (!code || !name) continue;
    if (!names.has(code)) names.set(code, new Set());
    names.get(code).add(name);
  }
  return new Map([...names].map(([code, set]) => [code, set.size === 1 ? [...set][0] : null]));
}

/** A member of the Government, at the start of a name, after an honorific ("Senhor Ministro", "Sr.ª Ministra", "Sua Excelência o"). */
const GOV_TITLE = '(Ministr[oa]|Secret[áa]ri[oa]s? de Estado|Primeir[oa]-Ministr[oa]|Vice-Primeir[oa]-Ministr[oa])';
const HONORIFIC = '((Senhor[a]?|Sr\\.?ª?|Sra\\.?|S\\.? ?Ex\\.?ª?|Sua Excel[êe]ncia)( [oa])? )?';
const GOVERNMENT = new RegExp(`^${HONORIFIC}${GOV_TITLE}(?![\\p{L}-])`, 'iu');
/** The same titles at the very start of a name, no honorific: a recipient of a deputy's question (lib/respostas.mjs). */
export const GOVERNMENT_TITLE = new RegExp(`^${GOV_TITLE}(?![\\p{L}-])`, 'iu');
/** "Audição (regimental|conjunta|urgente) do/da/com o Ministro…": the subject names a Government member as the one heard. */
const GOVERNMENT_SUBJECT = new RegExp(`^Audi[çc][ãa]o( (regimental|conjunta|urgente))? (d[oa]s?|com [oa]s?) ${HONORIFIC}${GOV_TITLE}(?![\\p{L}-])`, 'iu');
const PETITION_SUBJECT = /^Peti[çc][ãa]o(\s|$)/i;
const PETITIONER = /^Peticion[áa]ri/i;
const ASSOCIATION = /^Associa[çc][ãa]o(\s|$)/i;
const FOREIGN = /Embaixad(a|or|ora)(\s|$|,)|(^|\s)Parlamento(\s|$)|Verkhovna Rada|Congresso (Nacional|dos EUA|do Povo)|C[âa]mara dos Deputados|(^|\s)Senador(a)?(\s|$)|Assembleia Nacional|Grande Assembleia|Assembleia da Rep[úu]blica de |(^|\W)(NATO|OSCE)(\W|$)/i;

/** The group of a hearing or audience (GROUP_RULE): governo | peticao | externo | outros. A filter only, never a judgement. */
export function hearingGroup(who, subject) {
  if (who.some(w => GOVERNMENT.test(w)) || GOVERNMENT_SUBJECT.test(subject)) return 'governo';
  if (PETITION_SUBJECT.test(subject) || who.some(w => PETITIONER.test(w))) return 'peticao';
  if (who.some(w => !ASSOCIATION.test(w) && FOREIGN.test(w))) return 'externo';
  return 'outros';
}

/** "Embaixada da Dinamarca;Novo Nordisk" →["Embaixada da Dinamarca", "Novo Nordisk"]. */
export const splitEntities = s => text(s).split(';').map(x => x.trim()).filter(Boolean);

/**
 * One list of the Atividades file (Audicoes or Audiencias) → rows, newest first. `refs` maps `${kind}:${id}` to the
 * initiatives that cite it. A record the rules cannot read in part is published without that part and listed in `unreadable`.
 */
export function hearings(list, kind, names, refs = new Map()) {
  if (!Array.isArray(list)) throw new Error(`Atividades: ${kind === 'audiencia' ? 'Audiencias' : 'Audicoes'} is missing — the format may have changed.`);
  const idKey = kind === 'audiencia' ? 'IDAudiencia' : 'IDAudicao';
  const numKey = kind === 'audiencia' ? 'NumeroAudiencia' : 'NumeroAudicao';
  const rows = [], unreadable = [], seen = new Set();
  for (const h of list) {
    const id = String(h[idKey] ?? '').trim();
    const date = text(h.Data), who = splitEntities(h.Entidades), subject = text(h.Assunto);
    if (!date && !who.length && !subject) continue; // an empty record (auditoria H3)
    if (!id) { unreadable.push({ kind, id: null, why: 'sem identificador' }); continue; }
    if (seen.has(id)) throw new Error(`Atividades: ${kind} ${id} appears twice — the format may have changed.`);
    seen.add(id);
    const number = text(h[numKey]);
    const m = number.match(NUMBER);
    const code = m ? m[2] : null;
    const committee = code && names.get(code) ? code : null;
    if (!m) unreadable.push({ kind, id, why: `número "${number}" fora do formato N-COMISSÃO-LEGISLATURA` });
    else if (!committee) unreadable.push({ kind, id, why: `comissão "${code}" sem nome no ficheiro Atividade dos Deputados` });
    if (date && !ISO.test(date)) unreadable.push({ kind, id, why: `data "${date}" num formato desconhecido` });
    rows.push({
      id, n: number, date: ISO.test(date) ? date : null, c: committee, who, subject, g: hearingGroup(who, subject),
      ...(kind === 'audiencia' ? { status: text(h.Concedida) || null } : {}),
      ini: refs.get(`${kind}:${id}`) ?? []
    });
  }
  rows.sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '') || Number(b.id) - Number(a.id));
  return { rows, unreadable };
}

/** "Conselho Superior da Magistratura em 2025-07-09" → { who, date }; anything else → null. */
export function opinionEntry(nome) {
  const m = text(nome).match(/^(.+?)\s+em\s+(\d{4}-\d{2}-\d{2})$/);
  return m ? { who: m[1], date: m[2] } : null;
}

/**
 * From the Iniciativas file: opinions asked and received per initiative and committee, public consultations, and which
 * hearings each initiative cites (by id). `unreadable` lists opinion entries outside the "<entidade> em <data>" form.
 */
export function fromInitiatives(initiatives) {
  if (!Array.isArray(initiatives) || !initiatives.length) throw new Error('Iniciativas is empty — the format may have changed.');
  const opinions = new Map(), consultations = new Map(), refs = new Map(), cited = new Map(), unreadable = [];
  const push = (map, key, value) => { if (!map.has(key)) map.set(key, []); if (!map.get(key).includes(value)) map.get(key).push(value); };
  for (const i of initiatives) {
    const ini = String(i.IniId);
    for (const e of i.IniEventos ?? []) for (const c of e.Comissao ?? []) {
      const committee = text(c.Nome) || null;
      for (const [field, side] of [['PedidosParecer', 'asked'], ['PareceresRecebidos', 'got']]) for (const p of c[field] ?? []) {
        const entry = opinionEntry(p?.nome);
        if (!entry) { unreadable.push({ kind: 'parecer', id: ini, why: `entrada "${text(p?.nome)}" fora do formato "<entidade> em <data>"` }); continue; }
        const key = `${ini}|${committee}`;
        if (!opinions.has(key)) opinions.set(key, { ini, committee, asked: [], got: [] });
        const list = opinions.get(key)[side];
        if (list.some(x => x.who === entry.who && x.date === entry.date)) continue;
        const url = /^https?:\/\//.test(text(p.link)) ? text(p.link) : null;
        list.push({ ...entry, ...(url ? { url } : {}) });
      }
      const from = text(c.DatainicioApreciacaoPublica), to = text(c.DatafimApreciacaoPublica);
      if (from || to) {
        const key = `${ini}|${from}|${to}`;
        if (!consultations.has(key)) consultations.set(key, { ini, committee, from: ISO.test(from) ? from : null, to: ISO.test(to) ? to : null });
      }
      for (const [field, kind] of [['Audicoes', 'audicao'], ['Audiencias', 'audiencia']]) for (const h of c[field] ?? []) {
        const id = String(h?.id ?? '').trim();
        if (!id) continue;
        push(refs, `${kind}:${id}`, ini);
        const list = cited.get(ini) ?? [];
        if (!list.some(x => x.kind === kind && x.id === id)) list.push({ kind, id, date: ISO.test(text(h.data)) ? text(h.data) : null });
        cited.set(ini, list);
      }
    }
  }
  const byDate = (a, b) => (a.date ?? '').localeCompare(b.date ?? '') || a.who.localeCompare(b.who, 'pt');
  const opinionRows = [...opinions.values()].map(o => ({ ...o, asked: o.asked.sort(byDate), got: o.got.sort(byDate) }));
  // Newest first by the latest date the row carries.
  const last = o => [...o.asked, ...o.got].map(x => x.date).sort().at(-1) ?? '';
  opinionRows.sort((a, b) => last(b).localeCompare(last(a)) || Number(b.ini) - Number(a.ini));
  const consultationRows = [...consultations.values()].sort((a, b) => (b.to ?? '').localeCompare(a.to ?? '') || Number(b.ini) - Number(a.ini));
  return { opinions: opinionRows, consultations: consultationRows, refs, cited, unreadable };
}

/** The initiatives a list of rows refers to, with what a row prints: type, number, official title, official page. */
/** The stage of an initiative as Leis shows it: the words, how it ended (null = on its way) and the date (STAGE_RULE). */
const stageLine = s => ({ label: s.label, end: s.end, date: s.date, i: s.index, n: s.steps.length });

/** Who proposed an initiative, as the file names them: the parliamentary groups, else the other author (Governo, Cidadãos...). Nothing else is guessed. */
export function authorNames(i) {
  const groups = [...new Set((i.IniAutorGruposParlamentares || []).map(g => text(g.GP)).filter(Boolean))];
  if (groups.length) return groups;
  const other = text(i.IniAutorOutros?.nome);
  return other ? [other] : [];
}

/** `stage` (optional): stageOf from lib/stages.mjs, so each law says where it is (in force, on its way, rejected...). */
export function initiativeIndex(initiatives, ids, stage = null) {
  const want = new Set(ids);
  const out = {};
  for (const i of initiatives) {
    const id = String(i.IniId);
    if (!want.has(id)) continue;
    out[id] = {
      type: text(i.IniDescTipo), number: `${i.IniNr}/${i.IniLeg}`, title: text(i.IniTitulo),
      url: `https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalheIniciativa.aspx?BID=${id}`,
      authors: authorNames(i),
      ...(stage ? { stage: stageLine(stage(i)) } : {})
    };
  }
  return out;
}

/* ------------------------------------------------------------------ *
 * EU Transparency Register (XML, one <interestRepresentative> per organisation)
 * ------------------------------------------------------------------ */
const xmlText = s => s == null ? null : s
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&')
  .replace(/\s+/g, ' ').trim();
/** The first <tag>…</tag> (or <tag attr>…</tag>) inside `xml`, raw; null if absent or empty (<tag/>). */
const inner = (xml, tag) => xml?.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`))?.[1] ?? null;
const all = (xml, tag) => xml ? [...xml.matchAll(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, 'g'))].map(m => m[1]) : [];
const value = (xml, tag) => { const v = xmlText(inner(xml, tag)); return v ? v : null; };
const num = s => { const n = Number(s); return s != null && s !== '' && Number.isFinite(n) ? n : null; };

/** A declared amount: { abs } or { min?, max? }; null when not declared. A currency other than € stops the run. */
export function money(xml, tag) {
  const m = xml?.match(new RegExp(`<${tag}(\\s[^>]*)?>([\\s\\S]*?)</${tag}>`));
  if (!m) return null;
  const currency = m[1]?.match(/currency="([^"]*)"/)?.[1];
  if (currency && currency !== '€') throw new Error(`EU register: amount in "${currency}", not € — the format may have changed.`);
  const abs = num(value(m[2], 'absoluteCost'));
  if (abs != null) return { abs };
  const range = inner(m[2], 'range');
  if (range == null) return null;
  const min = num(value(range, 'min')), max = num(value(range, 'max'));
  return min == null && max == null ? null : { ...(min != null ? { min } : {}), ...(max != null ? { max } : {}) };
}

/** Category the register gives to people registered in their own name: never stored (produto.md §2 rule 10). */
export const INDIVIDUALS = 'Self-employed individuals';
const COUNTRY = 'PORTUGAL';

/** The whole XML → { exportDate, total, rows (Portuguese head office, organisations only), individuals (how many left out) }. */
export function parseEuRegister(xml) {
  const total = num(value(inner(xml, 'metaData'), 'numberOfIR'));
  const blocks = xml.split('<interestRepresentative>').slice(1).map(b => b.split('</interestRepresentative>')[0]);
  if (!total || blocks.length !== total) throw new Error(`EU register: numberOfIR says ${total}, the file has ${blocks.length} entries — the format may have changed.`);
  const rows = [];
  let individuals = 0;
  for (const b of blocks) {
    if (value(inner(b, 'headOffice'), 'country') !== COUNTRY) continue;
    const category = value(b, 'registrationCategory');
    if (category === INDIVIDUALS) { individuals++; continue; }
    const id = value(b, 'identificationCode'), name = value(inner(b, 'name'), 'originalName');
    if (!id || !name || !category) throw new Error(`EU register: an entry with a Portuguese head office has no ${!id ? 'identificationCode' : !name ? 'name' : 'registrationCategory'} — the format may have changed.`);
    const closed = inner(inner(b, 'financialData'), 'closedYear');
    // <members> holds another <members> (the head count): read the number and membersFTE directly, not the outer block.
    const people = num(b.match(/<members>([\d.]+)<\/members>/)?.[1]);
    rows.push({
      id, name, acronym: value(b, 'acronym'), form: value(b, 'entityForm'), web: value(b, 'webSiteURL'), category,
      registered: value(b, 'registrationDate')?.slice(0, 10) ?? null, updated: value(b, 'lastUpdateDate')?.slice(0, 10) ?? null,
      represents: value(b, 'interestRepresented'),
      interests: all(inner(b, 'interests'), 'interest').map(x => value(x, 'name')).filter(Boolean),
      levels: all(inner(b, 'levelsOfInterest'), 'levelOfInterest').map(x => xmlText(x.replace(/<[^>]+>/g, ''))).filter(Boolean),
      people, fte: num(value(b, 'membersFTE')), ep: num(value(b, 'EPAccreditedNumber')),
      year: closed ? { from: value(closed, 'startDate'), to: value(closed, 'endDate') } : null,
      costs: money(closed, 'costs'),
      budget: money(closed, 'totalBudget'),
      revenue: money(closed, 'totalAnnualRevenue'),
      intermediaries: all(inner(closed, 'intermediaries'), 'intermediary').map(x => ({ name: value(x, 'name'), cost: money(x, 'representationCosts') })).filter(x => x.name),
      clients: all(inner(closed, 'clients'), 'client').map(x => ({ name: value(x, 'name'), revenue: money(x, 'revenue'), about: value(x, 'proposal') })).filter(x => x.name),
      funding: all(inner(closed, 'fundingSources'), 'fundingSource').map(x => value(x, 'source')).filter(Boolean),
      // "from", not "source": in our output files "source" is always a receipt key (lib/official.mjs keyReceipts).
      grants: all(inner(closed, 'grants'), 'grant').map(x => ({ from: value(x, 'source'), amount: money(x, 'amount') })).filter(x => x.from)
    });
  }
  rows.sort((a, b) => a.name.localeCompare(b.name, 'pt'));
  return { exportDate: value(inner(xml, 'metaData'), 'exportDate'), total, rows, individuals };
}
