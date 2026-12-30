/**
 * Agenda: the next plenary sittings and what is on them, from Parliament's own «Agenda Parlamentar» open data
 * (DABoletimInformativo, AgendaParlamentar_json.txt), read by tools/ordem-do-dia.mjs into ordem-do-dia.json and shown on the home.
 *
 * Copying only: each sitting's day, hour and number, its numbered points as the file writes them, and under each point the
 * initiatives it links (the official page's BID, the label «Projeto de Lei n.º 850/XVII/2.ª (BE)» and the title paragraph under it).
 * The speaking-time tables and notes are left out. Pure functions, covered by tools/test/ordem-do-dia.test.mjs.
 */
import { assertDecoded, decode } from './official.mjs';

export const AGENDA_RULE =
  'Registos do ficheiro Agenda Parlamentar com SectionId 4 («Plenário»): dia (EventStartDate), hora (EventStartTime) e número da reunião (ReuNumero). ' +
  'Do texto da ordem do dia (InternetText) copiam-se, sem alterações, os pontos numerados e, em cada ponto, as iniciativas com ligação à página oficial ' +
  '(BID da ligação, a designação e o título no parágrafo seguinte). As tabelas de tempos e as notas ficam de fora. ' +
  '«Há votações» = um ponto cujo título começa por «Votações». Só os dias de hoje em diante aparecem no site.';

/** The plenary section of the agenda file. */
export const PLENARY_SECTION = 4;

const text = v => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '');
/** "06/01/2027" → "2027-01-06"; anything else → null. */
const isoDay = v => { const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text(v)); return m ? `${m[3]}-${m[2]}-${m[1]}` : null; };
/** "15:00:00" → "15:00"; anything else → null. */
const hour = v => { const m = /^(\d{2}):(\d{2})/.exec(text(v)); return m ? `${m[1]}:${m[2]}` : null; };
/** One paragraph's visible text: tags out, entities decoded, spaces collapsed. */
const plain = (html, where) => assertDecoded(text(decode(html.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ''))), where);

/** «Projeto de Lei n.º 850/XVII/2.ª (BE)» → { kind, number, party }; a label it cannot read keeps its kind whole, number null. */
export function readLabel(label) {
  const m = /^(.+?)\s+n\.?\s*º\s*(\d+(?:-[A-Z])?)\/([IVXLC]+)(?:\/\d+\.?\s*ª)?\s*(?:\(([^)]+)\))?/i.exec(label);
  if (!m) return { kind: label, number: null, party: null };
  return { kind: m[1], number: `${m[2]}/${m[3]}`, party: m[4] ? m[4].trim() : null };
}

const LEAD = /^(ORDEM DO DIA|Tempos|Notas?:)/i;
const TIME = /^\d{1,2}[:h]\d{2}$/;
const NUMBERED = /^(\d+)\s*[-–]\s*(.+)$/;

/**
 * One sitting's InternetText (HTML escaped once more, as the file has it) → points [{ n, heading, items }].
 * A point is a bold paragraph (numbered or not); an item is a paragraph with a link to DetalheIniciativa.aspx?BID=…, and its title is
 * the plain paragraph right after it. Tables (speaking times) are dropped; free paragraphs (rules, notes) are ignored.
 */
export function readPoints(escaped, where = 'agenda') {
  const html = decode(String(escaped ?? '')).replace(/<table[\s\S]*?<\/table>/gi, ' ');
  const points = [];
  let open = null; // the item waiting for its title
  for (const m of html.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)) {
    const inner = m[1], line = plain(inner, where);
    if (!line) continue;
    const bid = /DetalheIniciativa\.aspx\?BID=(\d+)/i.exec(inner)?.[1];
    if (bid) {
      // «1 - Proposta de Lei n.º 113/…»: the point's number written in the link itself opens a point with no heading of its own.
      const num = NUMBERED.exec(line);
      if (num) points.push({ n: Number(num[1]), heading: null, items: [] });
      else if (!points.length) points.push({ n: null, heading: null, items: [] });
      open = { bid, ...readLabel(num ? num[2] : line), title: null };
      points.at(-1).items.push(open);
      continue;
    }
    // Bold = the paragraph opens with <strong>/<b>, after any <br> or <span …> wrappers («<br><strong>2 - Debate setorial…»).
    const bold = /^(?:\s|<br\s*\/?>|<span\b[^>]*>)*<(strong|b)\b/i.test(inner);
    if ((bold || (NUMBERED.test(line) && !open)) && !LEAD.test(line) && !TIME.test(line)) {
      open = null;
      const num = NUMBERED.exec(line);
      const heading = num ? num[2] : line;
      if (points.at(-1)?.heading !== heading) points.push({ n: num ? Number(num[1]) : null, heading, items: [] });
      continue;
    }
    if (open && !open.title && !bold && !LEAD.test(line)) { open.title = line; open = null; continue; }
    open = null;
  }
  return points.filter(p => p.heading || p.items.length);
}

/**
 * The whole agenda file → { days, unreadable }: the plenary sittings, oldest first. A file that is not a list stops the run
 * (the format changed); a sitting whose day cannot be read is reported and left out.
 */
export function plenarySittings(file) {
  if (!Array.isArray(file)) throw new Error('Agenda Parlamentar: the file is not a list of events — the format may have changed.');
  const days = [], unreadable = [];
  for (const e of file) {
    if (e?.SectionId !== PLENARY_SECTION) continue;
    const date = isoDay(e.EventStartDate);
    if (!date) { unreadable.push({ kind: 'agenda', id: String(e.Id), why: `EventStartDate "${text(e.EventStartDate)}" num formato desconhecido` }); continue; }
    const points = readPoints(e.InternetText, `agenda ${e.Id}`);
    days.push({
      id: String(e.Id), date, time: hour(e.EventStartTime), meeting: text(e.ReuNumero) || null,
      points, votes: points.some(p => /^Vota[çc][õo]es/i.test(p.heading ?? ''))
    });
  }
  days.sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? '').localeCompare(b.time ?? ''));
  return { days, unreadable };
}
