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
 *   F4  A role, a header or an amount the rules do not know stops the build; nothing is guessed.
 */
import { isPageableNif } from './base.mjs';
import { excelDate } from './xlsx.mjs';

export const FUNDS_RULES = {
  prr: 'PRR: dinheiro recebido = linhas com papel «Beneficiário Final» ou «Beneficiário Direto» da lista de entidades da Estrutura de Missão Recuperar Portugal. A mesma lista repete o dinheiro de cada projeto no «Beneficiário Intermediário» que o faz chegar ao beneficiário final; contá-lo duas vezes dobraria o total. Contratado = valor_contratado; pago = valor_pago.',
  pt2030: 'PT2030: por operação, o Fundo Aprovado e o Fundo Pago (a parte paga pelo fundo europeu, não o custo total da operação), pelo NIF do beneficiário (lista de operações da AD&C).',
  named: 'Só se nomeiam empresas e organismos (NIF começado por 5, 6, 71, 72, 98 ou 99, com dígito de controlo válido). Pessoas, empresários em nome individual e os códigos anónimos que as listas usam para pessoas contam-se numa só linha.'
};

const PRR_HEADER = ['cd_entidade', 'dt_referencia', 'nif_entidade', 'ds_entidade', 'papel_entidade', 'atividade_economica', 'localizacao_sede', 'valor_contratado', 'valor_pago', 'cd_projeto'];
const PRR_PROJECT_HEADER = ['cd_projeto', 'dt_referencia', 'ds_projeto', 'sumario', 'valor_aprovado', 'valor_pago', 'subvencoes', 'emprestimos', 'nota_final_candidatura', 'cd_investimento', 'dt_inicio', 'dt_prevista_conclusao', 'dt_efetiva_conclusao'];
const PT_COLUMNS = { date: 'Data', code: 'Código da Operação', name: 'Nome da Operação', programme: 'Designação do Programa', nif: 'Nif Beneficiário', who: 'Nome do Beneficiário', fund: 'Sigla do Fundo', approved: 'Fundo Aprovado', paid: 'Fundo Pago', state: 'Designação do estado da Operação' };

const clean = v => String(v ?? '').replace(/\s+/g, ' ').trim();
const money = (v, where) => {
  if (v === null || v === '') return 0;
  const n = typeof v === 'number' ? v : Number(String(v).trim());
  if (!Number.isFinite(n)) throw new Error(`fundos: ${where}: amount "${v}" is not a number`);
  return n;
};
const round2 = n => Math.round(n * 100) / 100;
const headerOf = (row, want, where) => {
  const got = (row ?? []).map(clean);
  if (want.some((h, i) => got[i] !== h)) throw new Error(`fundos: ${where} header changed: ${got.join(' | ')}`);
};

/** Who may be named (F3). */
export const namedNif = (nif, takedown) => isPageableNif(nif) && !takedown.has(nif);

/** One recipient: totals and its items by key (project or operation), kept until the end to take the biggest. */
const recipient = (map, nif, name) => map.get(nif) ?? map.set(nif, { nif, name, a: 0, p: 0, items: new Map() }).get(nif);

/**
 * PRR entity rows (header first) → { byNif, others, roles, asOf, totals }. `byNif`: named recipients only (F3), each with
 * contracted (a), paid (p) and its projects; `others`: everyone else as counts and sums.
 */
export function prrRecipients(rows, { takedown = new Set() } = {}) {
  const byNif = new Map(), others = { ids: new Set(), a: 0, p: 0 }, roles = new Map(), dates = new Set();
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
    if (!namedNif(nif, takedown)) { others.ids.add(nif); others.a += a; others.p += p; continue; }
    const x = recipient(byNif, nif, clean(r[3]));
    x.a += a; x.p += p;
    const it = x.items.get(project) ?? x.items.set(project, { code: project, a: 0, p: 0 }).get(project);
    it.a += a; it.p += p;
  }
  if (first) throw new Error('fundos: the PRR entity list is empty');
  if (dates.size > 1) throw new Error(`fundos: PRR entity rows of ${dates.size} different reference days (${[...dates].slice(0, 3).join(', ')})`);
  return { byNif, others, roles, rows: n, asOf: [...dates][0] ?? null, totals };
}

/** PRR project rows (header first) → the name and investment of the projects asked for (`codes`). */
export function prrProjects(rows, codes) {
  const out = new Map();
  let first = true;
  for (const r of rows) {
    if (first) { headerOf(r, PRR_PROJECT_HEADER, 'PRR projects'); first = false; continue; }
    const code = clean(r[0]);
    if (codes.has(code) && !out.has(code)) out.set(code, { name: clean(r[2]), investment: clean(r[9]) || null });
  }
  if (first) throw new Error('fundos: the PRR project list is empty');
  return out;
}

/** PT2030 operation rows (header first) → { byNif, others, asOf, totals }: the EU fund approved (a) and paid (p) (F2). */
export function pt2030Recipients(rows, { takedown = new Set() } = {}) {
  const byNif = new Map(), others = { ids: new Set(), a: 0, p: 0 }, dates = new Set();
  let col = null, n = 0;
  const totals = { a: 0, p: 0, operations: new Set() };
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
    const d = r[col.date];
    dates.add(typeof d === 'number' ? excelDate(d) : clean(d));
    totals.a += a; totals.p += p; totals.operations.add(code);
    if (!namedNif(nif, takedown)) { others.ids.add(nif); others.a += a; others.p += p; continue; }
    const x = recipient(byNif, nif, clean(r[col.who]));
    x.a += a; x.p += p;
    // An operation paid by two funds (FEDER and FSE+) is one row per fund: one item, its amounts summed, its funds named.
    const it = x.items.get(code) ?? x.items.set(code, { code, name: clean(r[col.name]), programme: clean(r[col.programme]), funds: [], state: clean(r[col.state]), a: 0, p: 0 }).get(code);
    it.a += a; it.p += p;
    const fund = clean(r[col.fund]);
    if (fund && !it.funds.includes(fund)) it.funds.push(fund);
  }
  if (!col) throw new Error('fundos: the PT2030 list is empty');
  if (dates.size > 1) throw new Error(`fundos: PT2030 rows of ${dates.size} different reference days`);
  return { byNif, others, rows: n, asOf: [...dates][0] ?? null, totals };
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
