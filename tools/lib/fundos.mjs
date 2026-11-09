/**
 * fundos.mjs — relator.pt
 *
 * The rules of D4 (EU funds by NIF), pure functions over the rows of the PRR's entity and project lists (Estrutura de Missão
 * Recuperar Portugal) and of the PT2030 operations (AD&C), covered by tools/test/fundos.test.mjs. tools/derived.mjs reads the files
 * and puts the result on the entity pages and in derived/fundos.json.
 *
 *   F1  PRR: money received = the rows whose role is "Beneficiário Final" or "Beneficiário Direto". The file lists each project's
 *       money twice (for the intermediary that passes it on, and for the final beneficiary, with the same amounts), so counting every
 *       role would double it. Contracted = valor_contratado, paid = valor_pago, summed by NIF and by project (cd_projeto).
 *   F2  PT2030: per operation, Fundo Aprovado and Fundo Pago (the EU fund's part, not the operation's whole eligible cost), by the
 *       beneficiary's NIF.
 *   F3  Named only when the NIF is a company's or a public body's (the entity pages' rule, isPageableNif) and not removed on request.
 *       Everyone else (people, sole traders, the anonymised ids both files use for people) is one line: how many, how much.
 *   F4  A role, a header, an amount or a date the rules do not know stops the build; nothing is guessed.
 *   F5  PRR timing, per project of the project list: finished later than planned (dt_efetiva_conclusao after dt_prevista_conclusao),
 *       or the planned end passed with no completion date on the day the list refers to (dt_referencia). Dates only, never a cause.
 *   F6  PRR per project: the whole project's valor_aprovado and valor_pago, and a loan when emprestimos is above zero.
 *   F7  PT2030 execution: Custo Total Elegível Executado ÷ Custo Total Elegível Aprovado, per operation, recipient and in total. No
 *       "late" count from PT2030 dates: the actual end is filled on few operations (5,6% on 30 Sep 2026); the state says the rest.
 *   F8  PRR by head office: the F1 money summed by localizacao_sede (the beneficiary's head-office concelho, not where the money is
 *       spent), joined to a município by its normalised official name. "Nacional" is a line of its own; a name two municípios share
 *       (Calheta, Lagoa) or that no município holds is left unattributed and counted.
 */
import { isPageableNif } from './base.mjs';
import { excelDate } from './xlsx.mjs';

export const FUNDS_RULES = {
  prr: 'PRR: dinheiro recebido = linhas com papel «Beneficiário Final» ou «Beneficiário Direto» da lista de entidades da Estrutura de Missão Recuperar Portugal. A mesma lista repete o dinheiro de cada projeto no «Beneficiário Intermediário» que o faz chegar ao beneficiário final; contá-lo duas vezes dobraria o total. Contratado = valor_contratado; pago = valor_pago.',
  pt2030: 'PT2030: por operação, o Fundo Aprovado e o Fundo Pago (a parte paga pelo fundo europeu, não o custo total da operação), pelo NIF do beneficiário (lista de operações da AD&C).',
  timing: 'PRR, datas de cada projeto (lista de projetos): «concluído N dias depois do previsto» = dt_efetiva_conclusao posterior a dt_prevista_conclusao; «prazo previsto passou há N dias, sem conclusão» = sem dt_efetiva_conclusao e com dt_prevista_conclusao anterior a dt_referencia, o dia a que a lista se refere. São as datas da lista, não a razão da diferença.',
  project: 'PRR, por projeto: valor_aprovado e valor_pago do projeto inteiro (lista de projetos), que pode ter mais de um beneficiário. Empréstimo = emprestimos maior que zero; os outros são subvenções.',
  execution: 'PT2030: execução = Custo Total Elegível Executado ÷ Custo Total Elegível Aprovado (o custo total elegível da operação, não só a parte do fundo), por operação, por beneficiário e no total.',
  sede: 'PRR por concelho: contratado e pago (beneficiário final ou direto) somados pela localizacao_sede do beneficiário, isto é, a sede do beneficiário, não o local do investimento. O concelho junta-se ao município pelo nome oficial (sem acentos, maiúsculas, «Município de» nem «Câmara Municipal de»). «Nacional» fica numa linha à parte; Calheta e Lagoa (dois municípios com cada nome) e nomes sem município ficam por atribuir e contam-se.',
  named: 'Só se nomeiam empresas e organismos (NIF começado por 5, 6, 71, 72, 98 ou 99, com dígito de controlo válido). Pessoas, empresários em nome individual e os códigos anónimos que as listas usam para pessoas contam-se numa só linha.'
};

const PRR_HEADER = ['cd_entidade', 'dt_referencia', 'nif_entidade', 'ds_entidade', 'papel_entidade', 'atividade_economica', 'localizacao_sede', 'valor_contratado', 'valor_pago', 'cd_projeto'];
const PRR_PROJECT_HEADER = ['cd_projeto', 'dt_referencia', 'ds_projeto', 'sumario', 'valor_aprovado', 'valor_pago', 'subvencoes', 'emprestimos', 'nota_final_candidatura', 'cd_investimento', 'dt_inicio', 'dt_prevista_conclusao', 'dt_efetiva_conclusao'];
const PT_COLUMNS = {
  date: 'Data', code: 'Código da Operação', name: 'Nome da Operação', programme: 'Designação do Programa', nif: 'Nif Beneficiário', who: 'Nome do Beneficiário',
  fund: 'Sigla do Fundo', approved: 'Fundo Aprovado', paid: 'Fundo Pago', state: 'Designação do estado da Operação',
  costApproved: 'Custo Total Elegível Aprovado', costExecuted: 'Custo Total Elegível Executado'
};
/** F8: the two names that each belong to two municípios (Calheta: Madeira and São Jorge; Lagoa: Algarve and São Miguel). */
const HOMONYMS = new Set(['calheta', 'lagoa']);
/** F8: the head-office value that names no concelho. */
const NATIONAL = 'Nacional';

const clean = v => String(v ?? '').replace(/\s+/g, ' ').trim();
const money = (v, where) => {
  if (v === null || v === undefined || v === '') return 0;
  const n = typeof v === 'number' ? v : Number(String(v).trim());
  if (!Number.isFinite(n)) throw new Error(`fundos: ${where}: amount "${v}" is not a number`);
  return n;
};
const round2 = n => Math.round(n * 100) / 100;
const headerOf = (row, want, where) => {
  const got = (row ?? []).map(clean);
  if (want.some((h, i) => got[i] !== h)) throw new Error(`fundos: ${where} header changed: ${got.join(' | ')}`);
};
const DAY_MS = 86_400_000;
/** "AAAA-MM-DD" (or an Excel day number) → the same text; empty → null; anything else stops (F4). */
const day = (v, where) => {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'number') return excelDate(v);
  const s = clean(v);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(Date.parse(s))) throw new Error(`fundos: ${where}: date "${v}" not read`);
  return s;
};
const daysFrom = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY_MS);

/** Who may be named (F3). */
export const namedNif = (nif, takedown) => isPageableNif(nif) && !takedown.has(nif);

/** One recipient: totals and its items by key (project or operation), kept until the end to take the biggest. */
const recipient = (map, nif, name) => map.get(nif) ?? map.set(nif, { nif, name, a: 0, p: 0, ca: 0, ce: 0, items: new Map() }).get(nif);

/**
 * PRR entity rows (header first) → { byNif, others, roles, asOf, totals, bySede }. `byNif`: named recipients only (F3), each with
 * contracted (a), paid (p) and its projects; `others`: everyone else as counts and sums; `bySede`: everyone's money by head office (F8).
 */
export function prrRecipients(rows, { takedown = new Set() } = {}) {
  const byNif = new Map(), others = { ids: new Set(), a: 0, p: 0 }, roles = new Map(), dates = new Set(), bySede = new Map();
  let first = true, n = 0;
  const totals = { a: 0, p: 0, projects: new Set() };
  for (const r of rows) {
    if (first) { headerOf(r, PRR_HEADER, 'PRR entities'); first = false; continue; }
    if (!r.length || r.every(v => v === null || v === '')) continue;
    n++;
    const role = clean(r[4]);
    roles.set(role, (roles.get(role) ?? 0) + 1);
    if (!['Beneficiário Final', 'Beneficiário Direto'].includes(role)) continue;
    const nif = clean(r[2]), project = clean(r[9]);
    if (!nif || !project) throw new Error(`fundos: PRR entities row ${n + 1} has no NIF or project`);
    const a = money(r[7], `PRR row ${n + 1}`), p = money(r[8], `PRR row ${n + 1}`);
    dates.add(clean(r[1]));
    totals.a += a; totals.p += p; totals.projects.add(project);
    const sede = clean(r[6]);
    const s = bySede.get(sede) ?? bySede.set(sede, { a: 0, p: 0, ids: new Set() }).get(sede);
    s.a += a; s.p += p; s.ids.add(nif);
    if (!namedNif(nif, takedown)) { others.ids.add(nif); others.a += a; others.p += p; continue; }
    const x = recipient(byNif, nif, clean(r[3]));
    x.a += a; x.p += p;
    const it = x.items.get(project) ?? x.items.set(project, { code: project, a: 0, p: 0 }).get(project);
    it.a += a; it.p += p;
  }
  if (first) throw new Error('fundos: the PRR entity list is empty');
  if (dates.size > 1) throw new Error(`fundos: PRR entity rows of ${dates.size} different reference days (${[...dates].slice(0, 3).join(', ')})`);
  return { byNif, others, roles, rows: n, asOf: [...dates][0] ?? null, totals, bySede };
}

/**
 * F5: one project's dates → its state on `asOf` (the list's dt_referencia). `late` and `overdue` carry days; `onTime` and `running`
 * carry none; no planned end → null (not counted either way).
 */
export function projectTiming(plan, end, asOf) {
  if (!plan) return null;
  if (end) { const d = daysFrom(plan, end); return d > 0 ? { state: 'late', days: d } : { state: 'onTime', days: 0 }; }
  // asOf compares as text: both are "AAAA-MM-DD".
  if (asOf && plan < asOf) return { state: 'overdue', days: daysFrom(plan, asOf) };
  return { state: 'running', days: 0 };
}

/** F5 counts over a list of timings: finished (of them late), not finished (of them past the planned end). */
export function timingCounts(timings) {
  const c = { finished: 0, late: 0, open: 0, overdue: 0 };
  for (const t of timings) {
    if (!t) continue;
    if (t.state === 'late' || t.state === 'onTime') { c.finished++; if (t.state === 'late') c.late++; } else { c.open++; if (t.state === 'overdue') c.overdue++; }
  }
  return c;
}

/**
 * PRR project rows (header first) → { byCode, timing, totals, asOf }.
 *   byCode: the projects asked for in `codes` (a recipient's biggest): name, investment, the whole project's approved and paid, loan (F6),
 *           start, planned and actual end, and their timing (F5).
 *   timing: code → timing for every project in `all` (every project of a named recipient), for the counts on each page.
 *   totals: the whole list: projects, F5 counts, approved, paid, loans and their amount.
 */
export function prrProjects(rows, codes, all = codes) {
  const byCode = new Map(), timing = new Map(), dates = new Set();
  const totals = { projects: 0, finished: 0, late: 0, open: 0, overdue: 0, approved: 0, paid: 0, loans: 0, loanEuros: 0 };
  let first = true, n = 0;
  for (const r of rows) {
    if (first) { headerOf(r, PRR_PROJECT_HEADER, 'PRR projects'); first = false; continue; }
    if (!r.length || r.every(v => v === null || v === '')) continue;
    n++;
    const code = clean(r[0]), where = `PRR project ${code || n + 1}`;
    const asOf = day(r[1], where);
    dates.add(asOf);
    const approved = money(r[4], where), paid = money(r[5], where), loan = money(r[7], where);
    const start = day(r[10], where), plan = day(r[11], where), end = day(r[12], where);
    const t = projectTiming(plan, end, asOf);
    totals.projects++; totals.approved += approved; totals.paid += paid;
    if (loan > 0) { totals.loans++; totals.loanEuros += loan; }
    const c = timingCounts([t]);
    for (const k of ['finished', 'late', 'open', 'overdue']) totals[k] += c[k];
    if (all.has(code) && !timing.has(code)) timing.set(code, t);
    if (codes.has(code) && !byCode.has(code)) {
      byCode.set(code, { name: clean(r[2]), investment: clean(r[9]) || null, approved, paid, loan: loan > 0, start, plan, end, timing: t });
    }
  }
  if (first) throw new Error('fundos: the PRR project list is empty');
  if (dates.size > 1) throw new Error(`fundos: PRR project rows of ${dates.size} different reference days (${[...dates].slice(0, 3).join(', ')})`);
  totals.approved = round2(totals.approved); totals.paid = round2(totals.paid); totals.loanEuros = round2(totals.loanEuros);
  return { byCode, timing, totals, asOf: [...dates][0] ?? null };
}

/** F5 on one recipient: the counts over all its projects (a project missing from the project list is not counted). */
export const recipientTiming = (x, timing) => timingCounts([...x.items.keys()].map(code => timing.get(code) ?? null));

/** PT2030 operation rows (header first) → { byNif, others, asOf, totals }: the EU fund approved (a) and paid (p) (F2), the eligible cost approved (ca) and executed (ce) (F7). */
export function pt2030Recipients(rows, { takedown = new Set() } = {}) {
  const byNif = new Map(), others = { ids: new Set(), a: 0, p: 0 }, dates = new Set();
  let col = null, n = 0;
  const totals = { a: 0, p: 0, ca: 0, ce: 0, operations: new Set() };
  // F7, QA audit M1 (8 Nov 2026): the cost columns describe the operation, not the fund row. An operation of one beneficiary on several rows
  // that repeat the same cost is counted once; rows with different costs (a cost split by fund) are summed and counted in `cost.differ`.
  // The 30 Sep 2026 file has none of either (24,544 operations on 24,544 rows), so today this changes no number.
  const costSeen = new Map(), cost = { repeated: 0, differ: 0 };
  for (const r of rows) {
    if (!col) {
      const head = (r ?? []).map(clean);
      col = Object.fromEntries(Object.entries(PT_COLUMNS).map(([k, h]) => [k, head.indexOf(h)]));
      const missing = Object.entries(col).filter(([, i]) => i < 0).map(([k]) => PT_COLUMNS[k]);
      if (missing.length) throw new Error(`fundos: PT2030 columns missing: ${missing.join(', ')}`);
      continue;
    }
    if (!r.length || r.every(v => v === null || v === '')) continue;
    n++;
    const nif = clean(r[col.nif]), code = clean(r[col.code]);
    if (!nif || !code) throw new Error(`fundos: PT2030 row ${n + 1} has no NIF or operation code`);
    const a = money(r[col.approved], `PT2030 ${code}`), p = money(r[col.paid], `PT2030 ${code}`);
    let ca = money(r[col.costApproved], `PT2030 ${code}`), ce = money(r[col.costExecuted], `PT2030 ${code}`);
    const seenCost = costSeen.get(`${code}|${nif}`);
    if (!seenCost) costSeen.set(`${code}|${nif}`, { ca, ce });
    else if (seenCost.ca === ca && seenCost.ce === ce) { ca = 0; ce = 0; cost.repeated++; }
    else cost.differ++;
    const d = r[col.date];
    dates.add(typeof d === 'number' ? excelDate(d) : clean(d));
    totals.a += a; totals.p += p; totals.ca += ca; totals.ce += ce; totals.operations.add(code);
    if (!namedNif(nif, takedown)) { others.ids.add(nif); others.a += a; others.p += p; continue; }
    const x = recipient(byNif, nif, clean(r[col.who]));
    x.a += a; x.p += p; x.ca += ca; x.ce += ce;
    // An operation paid by two funds (FEDER and FSE+) is one row per fund: one item, its amounts summed, its funds named.
    const it = x.items.get(code) ?? x.items.set(code, { code, name: clean(r[col.name]), programme: clean(r[col.programme]), funds: [], state: clean(r[col.state]), a: 0, p: 0, ca: 0, ce: 0 }).get(code);
    it.a += a; it.p += p; it.ca += ca; it.ce += ce;
    const fund = clean(r[col.fund]);
    if (fund && !it.funds.includes(fund)) it.funds.push(fund);
  }
  if (!col) throw new Error('fundos: the PT2030 list is empty');
  if (dates.size > 1) throw new Error(`fundos: PT2030 rows of ${dates.size} different reference days`);
  return { byNif, others, rows: n, asOf: [...dates][0] ?? null, totals, cost };
}

/** F7: executed ÷ approved eligible cost, in % to one decimal; null when nothing was approved. */
export const executionPct = (ca, ce) => (ca > 0 ? Math.round(1000 * ce / ca) / 10 : null);

/** F8: a concelho or município name → its join key: no accents, case, "Município de"/"Câmara Municipal de", brackets or hyphens. */
export function placeKey(name) {
  return clean(name).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/\(.*?\)/g, ' ').replace(/^\s*(municipio|camara municipal)\s+(de|da|do|das|dos)\s+/, '')
    .replace(/[-‐–]/g, ' ').replace(/\s+/g, ' ').trim();
}

/**
 * F8: PRR money by head office → by município. `bySede`: from prrRecipients; `municipalities`: { nif, names: [official spellings] }.
 * Returns { byNif: nif → { sede, contracted, paid, recipients }, national, unattributed: [{ sede, why, contracted, paid, recipients }] }.
 * A name with no match is tried once more without a leading "Vila de/da/do" (the PRR writes "Vila da Praia da Vitória").
 */
export function prrByMunicipio(bySede, municipalities) {
  const byKey = new Map();
  for (const m of municipalities) for (const n of m.names ?? []) {
    const k = placeKey(n);
    if (k) (byKey.get(k) ?? byKey.set(k, new Set()).get(k)).add(m.nif);
  }
  const out = new Map(), unattributed = [];
  let national = null;
  const line = (sede, s) => ({ sede, contracted: round2(s.a), paid: round2(s.p), recipients: s.ids.size });
  for (const [sede, s] of [...bySede].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    if (sede === NATIONAL) { national = line(sede, s); continue; }
    const k = placeKey(sede);
    if (!k) { unattributed.push({ ...line(sede, s), why: 'vazio' }); continue; }
    if (HOMONYMS.has(k)) { unattributed.push({ ...line(sede, s), why: 'dois municípios' }); continue; }
    const hit = byKey.get(k) ?? byKey.get(k.replace(/^vila d[aeo] /, ''));
    if (!hit) { unattributed.push({ ...line(sede, s), why: 'sem município' }); continue; }
    if (hit.size > 1) { unattributed.push({ ...line(sede, s), why: 'dois municípios' }); continue; }
    const nif = [...hit][0];
    if (out.has(nif)) throw new Error(`fundos: two head-office names ("${out.get(nif).sede}", "${sede}") join município ${nif}`);
    out.set(nif, line(sede, s));
  }
  return { byNif: out, national, unattributed };
}

/** A recipient's biggest items (by the committed amount, then paid, then code), and how many there are. */
export function topItems(x, k) {
  const all = [...x.items.values()].sort((a, b) => b.a - a.a || b.p - a.p || (a.code < b.code ? -1 : 1));
  return { count: all.length, top: all.slice(0, k) };
}

/** Recipients in order of the money paid (then committed, then NIF): the national lists. */
export function biggest(byNif, k) {
  return [...byNif.values()].sort((a, b) => b.p - a.p || b.a - a.a || (a.nif < b.nif ? -1 : 1)).slice(0, k);
}

export const r2 = round2;
