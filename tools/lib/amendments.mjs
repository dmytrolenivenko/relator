/**
 * amendments.mjs — relator.pt
 *
 * The rules of D1.1 (docs/funcionalidades.md, docs/produto.md §2 rule 5's exception): State Budget amendments by party,
 * counted, and every amendment as one row with its official fields and votes. Pure functions over the parsed "OEPropostasAlteracao<ano>Or" file of Parliament's "Orçamento do Estado"
 * dataset; tools/amendments.mjs downloads, keeps and writes. No euros: the file has no amount field (the money fields
 * ProgramasMedidas / Medidas_Programas are empty in every 2026 amendment, the amounts live only in each PDF), and reading
 * them out of the text would be parsing, not reading a field (rule 3). Each amendment links to its official PDF instead.
 */

/** Official states (field Estado, word for word) per bucket. A state not listed here stops the run: the source changed. */
export const STATES = {
  approved: ['Aprovado(a) em Comissão', 'Aprovado(a) por Unanimidade em Comissão', 'Aprovado(a) em Plenário', 'Aprovado(a) por Unanimidade em Plenário'],
  partial: ['Aprovado(a) Parcialmente em Comissão', 'Aprovado(a) Parcialmente em Plenário'],
  rejected: ['Rejeitado(a) em Comissão', 'Rejeitado(a) em Plenário'],
  notVoted: ['Retirado(a)', 'Não Admitida', 'Prejudicado(a)'],
  // Entered or admitted, not voted yet: the 2027 file on 29 Oct 2026 held Admitida (53), Entrada (via IPA) (33) and Não Admitida (7).
  // «Aguarda Voto em Comissão» says it in words: waiting for its committee vote (QA audit 30 Oct 2026; it was counted as "outro estado").
  pending: ['Entrada (via IPA)', 'Admitida', 'Aguarda Voto em Comissão']
};
/** Bucket of an amendment with no state yet (a budget still being voted). */
export const PENDING = 'pending';
/** Bucket of a state the rules do not list yet: counted, never read as approved/rejected/pending. */
export const OTHER = 'other';
export const BUCKETS = ['approved', 'partial', 'rejected', 'notVoted', PENDING, OTHER];

export const STATE_RULE =
  'Contagem pelo campo Estado, sem alterações. Aprovadas: ' + STATES.approved.join('; ') + '. Aprovadas em parte: ' + STATES.partial.join('; ') +
  '. Rejeitadas: ' + STATES.rejected.join('; ') + '. Não votadas: ' + STATES.notVoted.join('; ') + '. Ainda por votar: ' + STATES.pending.join('; ') + ', ou sem estado no ficheiro. Qualquer outro estado conta em "outro estado", com o texto oficial.';
export const PROPOSER_RULE =
  'Proponente = campo GrupoParlamentar_Partido, sem alterações. Uma proposta conjunta (ex.: "PSD, CDS-PP") conta uma vez, na linha conjunta. ' +
  'Quando o campo traz nomes de deputados em vez de um grupo, conta na linha "Deputados do <partido>", com o partido do campo Proponentes[].GP_Partido.';
export const VOTE_RULE =
  'Votos de cada proposta, do campo Votacoes[].GruposParlamentares (GrupoParlamentar e Voto, lado a lado), sem alterações: cada votação como o Parlamento a publica ' +
  '(uma proposta votada por partes tem uma votação por parte, nunca juntas), com a data, o que foi votado (Descricoes, SubDescricao ou DiplomasTerceirosouPropostasDeLeiMapas) e o resultado (ResultadoCompleto). ' +
  'O nome do grupo passa a sigla pelo nome em parties.json (sem contar maiúsculas nem acentos); um deputado escrito "Nome(SIGLA)" fica com o nome e a sigla. Pela ordem dos lugares. ' +
  'Tema = campo Tema, separado por ";", sem alterações.';
export const TYPE_RULE = 'Tipo = campo Tipo, sem alterações (Aditamento, Substituição, Eliminação…, como o Parlamento os escreve).';
export const NO_VOTE_RULE =
  'Uma proposta sem nenhuma votação no ficheiro (campo Votacoes vazio) aparece sem posições, com o seu estado oficial, que diz porquê (ex.: Retirado(a), Não Admitida, Prejudicado(a)).';
export const REQUEST_RULE =
  'Pedidos de avocação = campo Requerimentos[].Requerimento (Data, Titulo, Observacoes, Ficheiro), sem alterações. «Aprovado» / «não aprovado» = o campo Aprovado (True / False), ' +
  'sem mais leitura: um pedido substituído ou retirado também tem False.';
/** Official vote words (Voto) → the site's position letters (X = absent). A word not listed is kept as written and reported. */
export const VOTE_WORDS = { 'Favor': 'F', 'Contra': 'C', 'Abstenção': 'A', 'Ausente': 'X' };
export const ORDER_RULE = 'Ordem dos lugares no Parlamento (do maior grupo para o menor); linhas conjuntas e de deputados a seguir ao primeiro partido. Não é uma classificação.';

const arr = v => (v == null ? [] : Array.isArray(v) ? v : [v]);

/** "OEPropostasAlteracao2026Or_json.txt" → 2026; null if the name has no year (the caller stops). */
export function yearOfFile(fileName) {
  const m = String(fileName).match(/^OEPropostasAlteracao(\d{4})Or_json\.txt$/);
  return m ? Number(m[1]) : null;
}

/**
 * Bucket of one official state. A state the rules do not list is NOT guessed from its wording (a wrong guess would be a wrong
 * published number): it is counted as OTHER, shown word for word in byState, and reported as a warning. The run goes on.
 */
export function bucketOf(estado) {
  const s = (estado ?? '').trim();
  if (!s) return PENDING;
  for (const [bucket, list] of Object.entries(STATES)) if (list.includes(s)) return bucket;
  return OTHER;
}

/**
 * Who proposed it. `codes` = every party code known to parties.json.
 * → { key, parties: [codes], kind: 'group' | 'joint' | 'deputies' }
 */
export function proposerOf(a, codes) {
  const field = String(a.GrupoParlamentar_Partido ?? '').trim();
  const tokens = field.split(',').map(t => t.trim()).filter(Boolean);
  if (tokens.length && tokens.every(t => codes.includes(t))) {
    return { key: tokens.join(', '), parties: tokens, kind: tokens.length > 1 ? 'joint' : 'group' };
  }
  // Names of deputies instead of a group: their party from Proponentes, which must be one known code.
  const parties = [...new Set(arr(a.Proponentes?.Proponente).map(p => String(p.GP_Partido ?? '').trim()))];
  if (parties.length === 1 && codes.includes(parties[0])) return { key: `deputados:${parties[0]}`, parties, kind: 'deputies' };
  // A proposer parties.json does not know: kept under its official wording (no party is claimed for it), reported.
  return { key: field || '(sem proponente)', parties: [], kind: 'group', unknown: true };
}

const emptyCounts = () => Object.fromEntries(['proposed', ...BUCKETS].map(b => [b, 0]));

/**
 * Counts per proposer, in seat order. `seatOrder` = party codes, largest group first; `names` = code → full name (parties.json),
 * to read who voted. Every amendment is one row (rowOf): `approved` holds the approved and partly approved ones, `others` every
 * other one (rejected, not voted, still to vote), each with its official type, themes, avocation requests and votes as published.
 * → { total, counts, groups: [{ key, kind, parties, counts, byState }], approved: [rows], others: [rows], warnings }
 */
export function summarise(amendments, seatOrder, codes = seatOrder, names = {}) {
  if (!Array.isArray(amendments) || !amendments.length) throw new Error('amendments: the file has no PropostaDeAlteracao list.');
  const seen = new Set();
  const groups = new Map();
  const total = emptyCounts();
  const approved = [];
  const others = [];
  const warnings = new Set();
  for (const a of amendments) {
    if (!a?.ID || seen.has(a.ID)) throw new Error(`amendments: missing or repeated ID "${a?.ID}".`);
    seen.add(a.ID);
    const who = proposerOf(a, codes);
    const bucket = bucketOf(a.Estado);
    if (who.unknown) warnings.add(`proponente desconhecido "${who.key}" (ex.: proposta ${a.ID}): contado com o texto oficial`);
    if (bucket === OTHER) warnings.add(`estado desconhecido "${(a.Estado ?? '').trim()}" (ex.: proposta ${a.ID}): contado em "outro estado". Classificar em STATES depois de ler o tutorial oficial`);
    const g = groups.get(who.key) ?? { key: who.key, kind: who.kind, parties: who.parties, counts: emptyCounts(), byState: {} };
    groups.set(who.key, g);
    for (const c of [g.counts, total]) { c.proposed++; c[bucket]++; }
    const state = (a.Estado ?? '').trim() || '(sem estado)';
    g.byState[state] = (g.byState[state] ?? 0) + 1;
    const row = rowOf(a, who.key, names, seatOrder, warnings);
    (bucket === 'approved' || bucket === 'partial' ? approved : others).push(row);
  }
  const rank = g => {
    const i = seatOrder.indexOf(g.parties[0]);
    return [i < 0 ? seatOrder.length : i, { group: 0, joint: 1, deputies: 2 }[g.kind], g.key];
  };
  const list = [...groups.values()].sort((x, y) => {
    const a = rank(x), b = rank(y);
    return a[0] - b[0] || a[1] - b[1] || a[2].localeCompare(b[2]);
  });
  const at = new Map(list.map((g, i) => [g.key, i]));
  const order = (x, y) => at.get(x.proposer) - at.get(y.proposer) || x.id.localeCompare(y.id, 'en', { numeric: true });
  approved.sort(order);
  others.sort(order);
  return { total, groups: list, approved, others, warnings: [...warnings] };
}

/**
 * One amendment as published: official number, titles, state, type (Tipo), date, PDF, themes (Tema), its votes (votesOf: none for
 * one never voted, whose state says why) and, only when it has any, the requests to bring it to a plenary vote (requestsOf).
 */
export function rowOf(a, proposer, names = {}, seatOrder = [], warnings = new Set()) {
  const votes = votesOf(a, names, seatOrder);
  for (const w of votes.warnings) warnings.add(`${w} (ex.: proposta ${a.ID}): mantido como publicado`);
  const requests = requestsOf(a);
  for (const w of requests.warnings) warnings.add(`${w} (ex.: proposta ${a.ID}): mantido como publicado`);
  const type = String(a.Tipo ?? '').trim() || null;
  return {
    id: String(a.ID), number: a.Numero ?? null, title: a.Titulo ?? null, about: articleTitles(a), state: a.Estado ?? null, proposer,
    date: dayOf(a.Data), pdf: a.Ficheiro ?? null, type, themes: themesOf(a), votes: votes.list,
    ...(requests.list.length ? { requests: requests.list } : {})
  };
}

/**
 * The requests to bring an amendment to a plenary vote ("Requerimento de Avocação"), as the file lists them: day, official title and
 * note word for word, the PDF, and the Aprovado field read only as True / False (anything else: null, reported).
 * → { list: [{ date, title, note?, approved: true | false | null, pdf }], warnings }
 */
export function requestsOf(a) {
  const warnings = [];
  const list = arr(a?.Requerimentos?.Requerimento).map(r => {
    const word = String(r?.Aprovado ?? '').trim();
    const approved = word === 'True' ? true : word === 'False' ? false : null;
    if (approved === null) warnings.push(`requerimento com Aprovado "${word}"`);
    const note = String(r?.Observacoes ?? '').trim();
    return { date: dayOf(r?.Data), title: String(r?.Titulo ?? '').trim() || null, ...(note ? { note } : {}), approved, pdf: r?.Ficheiro ?? null };
  });
  return { list, warnings };
}

/** Official titles of the articles an amendment touches (Iniciativas_Artigos[].Titulo), distinct, joined; null if none. */
export function articleTitles(a) {
  const t = [...new Set(arr(a.Iniciativas_Artigos?.Iniciativa_Artigo).map(x => String(x?.Titulo ?? '').trim()).filter(Boolean))];
  return t.length ? t.join('; ') : null;
}

/** "07/11/2025 20:00:00" → "2025-11-07"; anything else → null. */
export function dayOf(s) {
  const m = String(s ?? '').match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
}

/** Official Tema ("Saúde; Educação e Ciência; ") → ["Saúde", "Educação e Ciência"]: split on ";", word for word. */
export function themesOf(a) {
  return [...new Set(String(a?.Tema ?? '').split(';').map(t => t.trim()).filter(Boolean))];
}

const fold = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

/**
 * Who voted, as the file writes it → { code } for a group named in full (parties.json's `names`, case and accents aside), or
 * { code, name } for a deputy written "Pedro Coelho(PSD)". Anything else keeps the official wording and no code (the caller reports it).
 */
export function voterOf(label, names) {
  const raw = String(label ?? '').trim(), f = fold(raw);
  for (const [code, name] of Object.entries(names)) if (fold(name) === f || fold(code) === f) return { code };
  const m = raw.match(/^(.+?)\s*\(([^()]+)\)$/);
  if (m && Object.hasOwn(names, m[2].trim())) return { code: m[2].trim(), name: m[1].trim() };
  return { code: null, name: raw };
}

/**
 * Each vote on one amendment, as published: one entry per Votacoes[] item (an amendment voted in parts keeps one entry per part,
 * never merged), with its day, what was voted, the official result and each voter's position, in seat order (`seatOrder`; a
 * deputy voting on their own after the groups, an unknown name last). A vote with no groups (Prejudicado) has no positions.
 * → { list: [{ date, what, result, positions: [{ code, name?, vote: 'F'|'A'|'C'|'X'|'?', text? }] }], warnings }
 */
export function votesOf(a, names, seatOrder = []) {
  const warnings = [];
  const at = p => { const i = seatOrder.indexOf(p.code); return i < 0 ? seatOrder.length : i; };
  const list = arr(a?.Votacoes?.Votacao).map(v => {
    const g = v?.GruposParlamentares, who = arr(g?.GrupoParlamentar), said = arr(g?.Voto);
    if (who.length !== said.length) throw new Error(`amendments: proposta ${a.ID}: ${who.length} votantes e ${said.length} votos na mesma votação.`);
    const positions = who.map((label, i) => {
      const p = voterOf(label, names), word = String(said[i] ?? '').trim(), vote = VOTE_WORDS[word];
      if (!p.code) warnings.push(`votante desconhecido "${p.name}"`);
      if (!vote) warnings.push(`voto desconhecido "${word}"`);
      return vote ? { ...p, vote } : { ...p, vote: '?', text: word };
    });
    positions.sort((x, y) => (x.name ? 1 : 0) - (y.name ? 1 : 0) || at(x) - at(y) || String(x.name ?? '').localeCompare(String(y.name ?? '')));
    return { date: dayOf(v?.Data), what: voteSubject(v), result: String(v?.ResultadoCompleto ?? v?.Resultado ?? '').trim() || null, positions };
  });
  return { list, warnings };
}

/** What one vote was on, in the file's words: the parts voted (Descricoes), else its subtitle, else the law it changes. */
export function voteSubject(v) {
  const d = arr(v?.Descricoes?.Descricao).map(x => String(x).trim()).filter(Boolean);
  if (d.length) return d.join('; ');
  const sub = String(v?.SubDescricao ?? '').trim();
  if (sub) return sub;
  // DiplomasTerceiros…: an internal id ("S1VP41243") first, then the text; the id says nothing to a reader.
  const l = arr(v?.DiplomasTerceirosouPropostasDeLeiMapas?.Diploma).map(x => String(x).trim()).filter(x => x && !/^S\d+VP\d+$/.test(x));
  return l.length ? l.join('; ') : null;
}
