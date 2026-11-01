/**
 * Plenário: the big political moments and the elections the Atividades file records next to the hearings
 * (AtividadesGerais.Atividades[]), read by tools/influence.mjs into plenario.json and shown on /votacoes.
 *
 *   MOC  Moção (de rejeição do programa do Governo, de censura, de confiança)
 *   PRG  Programa do Governo
 *   ITG  Interpelação ao Governo
 *   OEX  Eleições e composições de órgãos (who Parliament elected or designated, and to what)
 *
 * Copying only: types, subjects, names and results as the file writes them. A party's position is shown only when the
 * file carries the vote line (VotacaoDebate[].detalhe), as text. Names are never linked to anything (no matching).
 * Pure functions, covered by tools/test/plenario.test.mjs. The Relatorios[] list of the same file is not read here.
 */

/* ------------------------------------------------------------------ *
 * Rules, word for word in the receipts
 * ------------------------------------------------------------------ */
export const MOTIONS_RULE =
  'Registos do ficheiro Atividades (AtividadesGerais.Atividades[]) do tipo MOC (moções), PRG (programa do Governo) e ITG (interpelações ao Governo), ' +
  'como o ficheiro os escreve: tipo (DescTipo), número, autor (AutoresGP; sem ele, TipoAutor), assunto e o resultado de cada votação (VotacaoDebate[].resultado, com a data). ' +
  'Data = DataAgendamentoDebate (o dia marcado para o debate); sem ela, DataEntrada. ' +
  'A posição de cada partido só é mostrada quando o ficheiro a traz (VotacaoDebate[].detalhe), sem alterações; sem ela, diz-se que o ficheiro não a traz. ' +
  'Ligação = a primeira publicação no Diário da Assembleia da República (Publicacao; sem ela, PublicacaoDebate). Mais recentes primeiro.';
export const ELECTIONS_RULE =
  'Registos do ficheiro Atividades (AtividadesGerais.Atividades[]) do tipo OEX («Eleições e composições de órgãos»): o órgão (OrgaoExterior), o assunto, ' +
  'os eleitos (Eleitos[]: nome e cargo) e as observações (Observacoes), sem alterações; o partido aparece só quando o ficheiro o escreve no nome. ' +
  'Data = DataAgendamentoDebate (o dia marcado no ficheiro); sem ela, DataEntrada. Um registo sem eleitos no ficheiro é mostrado sem nomes. ' +
  'Os nomes não são ligados a nenhuma outra página. Ligação = a primeira publicação no Diário da Assembleia da República (Publicacao). Mais recentes primeiro.';

export const MOTION_TYPES = ['MOC', 'PRG', 'ITG'];
export const ELECTION_TYPE = 'OEX';

const ISO = /^\d{4}-\d{2}-\d{2}/;
const text = v => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '');
const orNull = v => text(v) || null;
const url = pubs => (pubs ?? []).map(p => text(p?.URLDiario)).find(u => /^https?:\/\//.test(u)) ?? null;

/** "2025-06-18" or "2025-06-18T00:00:00" → "2025-06-18"; empty → null; anything else → undefined (unreadable). */
function day(v) {
  const s = text(v);
  if (!s) return null;
  return ISO.test(s) ? s.slice(0, 10) : undefined;
}

/** The record's date (DataAgendamentoDebate, else DataEntrada) and what could not be read. */
function dateOf(a, id, unreadable) {
  const sched = day(a.DataAgendamentoDebate), entered = day(a.DataEntrada);
  if (sched === undefined) unreadable.push({ kind: 'plenario', id, why: `DataAgendamentoDebate "${text(a.DataAgendamentoDebate)}" num formato desconhecido` });
  if (entered === undefined) unreadable.push({ kind: 'plenario', id, why: `DataEntrada "${text(a.DataEntrada)}" num formato desconhecido` });
  return sched || entered || null;
}

/** A stable id for a record: type, session and number, else type and date and subject (the file has no id of its own). */
const idOf = (a, i) => [text(a.Tipo), text(a.Sessao), text(a.Numero) || `#${i}`].join('-');

/**
 * The whole Atividades file → { motions, elections, unreadable }. Empty records (no Tipo) are skipped; an Atividades list
 * that is missing stops the run (the format changed).
 */
export function plenaryEvents(file) {
  const list = file?.AtividadesGerais?.Atividades;
  if (!Array.isArray(list)) throw new Error('Atividades: AtividadesGerais.Atividades is missing — the format may have changed.');
  const motions = [], elections = [], unreadable = [];
  list.forEach((a, i) => {
    const type = text(a?.Tipo);
    if (!type) return; // an empty record
    if (MOTION_TYPES.includes(type)) {
      const id = idOf(a, i);
      const votes = (a.VotacaoDebate ?? []).map(v => {
        const d = day(v?.data);
        if (d === undefined) unreadable.push({ kind: 'plenario', id, why: `data de votação "${text(v?.data)}" num formato desconhecido` });
        return { date: d || null, result: orNull(v?.resultado), line: orNull(v?.detalhe) };
      }).filter(v => v.date || v.result || v.line);
      const authors = (a.AutoresGP ?? []).map(text).filter(Boolean);
      motions.push({
        id, type, kind: orNull(a.DescTipo), number: orNull(a.Numero), date: dateOf(a, id, unreadable),
        authors, authorType: authors.length ? null : orNull(a.TipoAutor), subject: orNull(a.Assunto),
        votes, url: url(a.Publicacao) ?? url(a.PublicacaoDebate)
      });
    } else if (type === ELECTION_TYPE) {
      const id = idOf(a, i);
      elections.push({
        id, date: dateOf(a, id, unreadable), body: orNull(a.OrgaoExterior), subject: orNull(a.Assunto),
        elected: (a.Eleitos ?? []).map(e => ({ name: orNull(e?.nome), role: orNull(e?.cargo) })).filter(e => e.name),
        note: orNull(a.Observacoes), url: url(a.Publicacao)
      });
    }
  });
  const newest = (x, y) => (y.date ?? '').localeCompare(x.date ?? '');
  motions.sort(newest);
  elections.sort(newest);
  // Two records with the same type, session and number: the second gets its position, so every id is unique.
  for (const rows of [motions, elections]) {
    const seen = new Map();
    for (const r of rows) { const n = seen.get(r.id) ?? 0; seen.set(r.id, n + 1); if (n) r.id = `${r.id}-${n}`; }
  }
  return { motions, elections, unreadable };
}
