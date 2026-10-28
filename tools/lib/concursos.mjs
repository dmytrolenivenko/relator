/**
 * concursos.mjs — relator.pt
 *
 * The rules of D8 (open tenders), pure functions over the Portal BASE tender notices (IMPIC, "Anúncios"), covered by
 * tools/test/concursos.test.mjs. The notices say when a procedure opened and until when proposals are taken; they never say how it
 * ended (annulled, deserted, awarded): "open" here is only "the deadline in its notices has not passed", and the site says so.
 *
 *   T1  A procedure = one notice "Anúncio de procedimento" or "Anúncio de concurso urgente".
 *   T2  A change ("Anúncio de Alteração", "Declaração de retificação de anúncio") belongs to the latest procedure of the same buyer
 *       (NIF) with the same procedure documents address (PecasProcedimento) published on or before it. None → it stands alone.
 *   T3  The deadline = the latest DataLimitePropostas of the procedure and its changes (a change usually extends it).
 *   T4  Open = deadline on or after the day of the build. A notice without a deadline is not listed (counted).
 *   T5  Base price = PrecoBase when it is a number; otherwise none ("sem preço base no anúncio"), never zero.
 *   T6  Category = the CPV division (first two digits) of the first CPV of the notice.
 *   T7  A buyer whose NIF is in tools/takedown.json is left out.
 */
import { dayIso, parseDay, text } from './base.mjs';

export const PROCEDURE_ACTS = ['Anúncio de procedimento', 'Anúncio de concurso urgente'];
export const CHANGE_ACTS = ['Anúncio de Alteração', 'Declaração de retificação de anúncio'];

export const TENDER_RULES = {
  open: 'Concurso aberto = o prazo para propostas do anúncio (DataLimitePropostas), ou o mais tardio dos seus anúncios de alteração, ainda não passou no dia em que os dados foram lidos. O anúncio não diz se o procedimento foi depois anulado ou ficou deserto.',
  change: 'Um anúncio de alteração junta-se ao anúncio de procedimento mais recente da mesma entidade (NIF) com o mesmo endereço das peças do procedimento, publicado antes dele.',
  price: 'Preço base = PrecoBase do anúncio, quando é um número.',
  category: 'Categoria = a divisão CPV (dois primeiros algarismos) do primeiro CPV do anúncio.'
};

const httpUrl = s => { const v = String(s ?? '').trim(); return /^https?:\/\/\S+$/i.test(v) ? v : null; };
const number = s => { const v = String(s ?? '').trim().replace(',', '.'); return v !== '' && Number.isFinite(Number(v)) ? Number(v) : null; };
const list = v => (Array.isArray(v) ? v : []).map(x => text(x)).filter(x => x && x !== 'null');

/** One notice → a plain record, or { unreadable: reason } when a field every notice must have is missing or malformed. */
export function readNotice(n) {
  const id = text(n.nAnuncio), act = text(n.tipoActo), nif = text(n.nifEntidade), name = text(n.designacaoEntidade);
  const published = parseDay(n.dataPublicacao);
  if (!id || !act || !nif || !name || published === null) return { unreadable: `${id || '?'}: missing number, act, buyer or publication date` };
  const rawDeadline = String(n.DataLimitePropostas ?? '').trim();
  const deadline = rawDeadline ? parseDay(rawDeadline) : null;
  if (rawDeadline && deadline === null) return { unreadable: `${id}: deadline "${rawDeadline}" not read` };
  const cpvs = list(n.CPVs).map(c => c.match(/^(\d{8})/)?.[1]).filter(Boolean);
  return {
    id, act, nif, name, published, deadline,
    description: text(n.descricaoAnuncio),
    types: list(n.tiposContrato),
    model: text(n.modeloAnuncio) || null,
    cpvs, division: cpvs[0]?.slice(0, 2) ?? null,
    price: number(n.PrecoBase),
    dr: httpUrl(n.url),
    documents: httpUrl(n.PecasProcedimento),
    lots: list(n.Lotes).length
  };
}

/**
 * The notices of one or more years → the procedures still open on `today` (a day number, lib/base.mjs), newest deadline last.
 * Returns the rows and what was counted on the way (for the stop checks and the page's notes).
 */
export function openTenders(notices, { today, takedown = new Set() }) {
  const stats = { notices: 0, unreadable: [], unknownActs: new Map(), procedures: 0, changes: 0, attached: 0, noDeadline: 0, takedown: 0 };
  const procs = [], changes = [];
  for (const raw of notices) {
    stats.notices++;
    const n = readNotice(raw);
    if (n.unreadable) { stats.unreadable.push(n.unreadable); continue; }
    if (PROCEDURE_ACTS.includes(n.act)) procs.push({ ...n, urgent: n.act === PROCEDURE_ACTS[1], changes: [] });
    else if (CHANGE_ACTS.includes(n.act)) changes.push(n);
    else stats.unknownActs.set(n.act, (stats.unknownActs.get(n.act) ?? 0) + 1);
  }
  stats.procedures = procs.length;
  stats.changes = changes.length;

  // T2: by buyer and documents address, latest procedure published on or before the change.
  const byKey = new Map();
  for (const p of procs) if (p.documents) (byKey.get(p.nif + ' ' + p.documents) ?? byKey.set(p.nif + ' ' + p.documents, []).get(p.nif + ' ' + p.documents)).push(p);
  for (const l of byKey.values()) l.sort((a, b) => a.published - b.published || (a.id < b.id ? -1 : 1));
  const alone = [];
  for (const c of changes) {
    const l = c.documents ? byKey.get(c.nif + ' ' + c.documents) : null;
    const p = l?.filter(x => x.published <= c.published).at(-1);
    if (p) { p.changes.push(c); stats.attached++; } else alone.push({ ...c, urgent: false, changes: [], alone: true });
  }

  const rows = [];
  for (const p of [...procs, ...alone]) {
    const deadlines = [p.deadline, ...p.changes.map(c => c.deadline)].filter(d => d !== null);
    if (!deadlines.length) { stats.noDeadline++; continue; }
    const deadline = Math.max(...deadlines);
    if (deadline < today) continue;
    if (takedown.has(p.nif)) { stats.takedown++; continue; }
    rows.push({
      id: p.id, published: dayIso(p.published), deadline: dayIso(deadline), nif: p.nif, name: p.name, description: p.description,
      types: p.types, model: p.model, division: p.division, cpvs: p.cpvs, price: p.price, dr: p.dr, documents: p.documents,
      lots: p.lots, urgent: p.urgent, changed: p.changes.length > 0, alone: !!p.alone
    });
  }
  rows.sort((a, b) => (a.deadline < b.deadline ? -1 : a.deadline > b.deadline ? 1 : a.id < b.id ? -1 : 1));
  return { rows, stats };
}
