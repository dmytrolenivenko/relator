/**
 * The events of a day: what changed in the official Parliament data since the last published copy, for «Seguir»
 * (docs/ToDo/plano-seguir-email.md §4). Pure functions, no I/O: tools/events.mjs reads the files, tools/test/events.test.mjs
 * tests these.
 *
 * Two copies of the same two files are compared, yesterday's (the data committed in git) and today's:
 *   activity.json  each initiative's type, number, title, authors, competent committee and stage (lib/stages.mjs)
 *   percurso.json  each initiative's phases, with every plenary vote and each party's position
 *
 * One item per initiative that changed, of one kind (the first that applies):
 *   nova   the initiative is not in yesterday's copy                  → followers of its author parties and of its theme
 *   fim    its route ended today (published, rejected, withdrawn…), or its end changed («no Diário da Assembleia» → «da República»)
 *                                                                     → followers of the initiative
 *   fase   its stage moved forward, or its label changed within the stage («Aprovada na generalidade») → followers of the initiative
 *   voto   only new plenary votes                                      → followers of the initiative and of its theme
 * Every new plenary vote is listed on its item, and summed per party (`parties`): one line per party, a burst of 30 votes
 * stays one line («PS em 30 votações: 22 a favor, 6 contra, 2 abstenções»).
 *
 * People in it: only deputies, as public officials, by the official file's id and name: a new initiative lists the deputies who
 * signed it (`deps`, ids from activity.json's signers) and the day file names them (`deputies`, from activity.json's deputyNames),
 * so «Seguir» can follow a deputy (plano-cofre-tres-partes.md step 1b). Nothing else about a person. Every text comes from `itemText` / `partyText` below, the one
 * place the words are written (the page, the email and RSS read them). Nothing is invented: titles, phase names and results
 * are the file's words; the rest is a fixed template.
 *
 * "Novo" = the day Relator first saw it, not the official date. `seen` (from the previous event files) keeps a change that
 * was already reported (a day whose data was not committed) from being reported twice.
 * A phase whose name the stage rule does not know (lib/stages.mjs, index -1) makes no event: it is listed in `unreadable`.
 * A stage that moved back (a known phase renamed) makes no event either, and is listed too.
 */

export const EVENTS_FORMAT = 1;
/** Days kept in web/public/data/events/ and listed in its index. */
export const KEEP_DAYS = 90;

export const EVENTS_RULE =
  'Novidades do dia = o que mudou nos ficheiros oficiais do Parlamento desde a última cópia publicada pelo Relator ' +
  '(activity.json e percurso.json da véspera, em git, contra os de hoje). Iniciativa nova: não estava na cópia anterior. ' +
  'Fim: a etapa passou a terminada (publicada, rejeitada, retirada, não admitida, caducada) ou o fim mudou (publicada no Diário da Assembleia → da República). Etapa: a etapa avançou, ou mudou de nome dentro da mesma etapa (aprovada na generalidade). ' +
  'Votação: uma votação em plenário que não estava na cópia anterior; a posição de cada partido é a da linha oficial ' +
  '(F a favor, C contra, A abstenção, X ausência, M em mais de uma coluna); sem linha e por unanimidade conta como «por unanimidade». ' +
  'A data é a do dia em que o Relator viu a mudança, não a data oficial. Uma fase com um nome que a regra das etapas não conhece não dá novidade.';

const POS_WORDS = { F: ['a favor', 'a favor'], C: ['contra', 'contra'], A: ['abstenção', 'abstenções'], X: ['ausência', 'ausências'], M: ['em mais de uma coluna', 'em mais de uma coluna'], U: ['por unanimidade', 'por unanimidade'] };
const POS_ORDER = ['F', 'C', 'A', 'X', 'M', 'U'];
const VOTED = { F: 'votou a favor', C: 'votou contra', A: 'absteve-se', X: 'esteve ausente', M: 'ficou em mais de uma coluna da linha oficial', U: 'votou por unanimidade' };

/** «Projeto de Lei 12/XVII». */
export const refOf = a => [a?.type, a?.number].filter(Boolean).join(' ');

/** «a» → lower case first letter, for a label after a colon («Aprovada em…» → «aprovada em…»). Names in capitals stay. */
const lc = s => !s ? '' : /^[A-ZÀ-Ý](?![A-ZÀ-Ý])/.test(s) ? s[0].toLowerCase() + s.slice(1) : s;
/** A result counted over several votes ("votações", feminine): «2 rejeitadas, 1 aprovada»; a word we do not know stays as the file writes it. */
const RESULT_N = { aprovado: ['aprovada', 'aprovadas'], rejeitado: ['rejeitada', 'rejeitadas'], prejudicado: ['prejudicada', 'prejudicadas'] };

/** «PS», «PS e PCP», «PS, PCP e BE»; no group → the file's other author («Governo»). */
export function authorsText(authors) {
  const g = authors?.groups ?? [];
  const names = g.length ? g : [authors?.committee || authors?.other].filter(Boolean);
  return names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} e ${names.at(-1)}`;
}

/** The sentence after the title, for one item. The display is «<title>: <text>». */
export function itemText(item) {
  if (item.k === 'nova') return `nova iniciativa${item.by ? ' · ' + item.by : ''}`;
  if (item.k === 'fim') return lc(item.stage.label);
  if (item.k === 'fase') return `${lc(item.stage.label)} · etapa ${item.stage.i + 1} de ${item.stage.n}`;
  const v = item.votes;
  if (v.length === 1) return `${lc(v[0].fase)}: ${lc(v[0].result ?? 'sem resultado')}`;
  const res = count(v.map(x => lc(x.result ?? 'sem resultado')));
  return `${v.length} votações: ${[...res].sort((a, b) => b[1] - a[1]).map(([r, n]) => `${n} ${RESULT_N[r]?.[n === 1 ? 0 : 1] ?? r}`).join(', ')}`;
}

/** One party's line for the day. One vote: «votou contra» (shown «PS votou contra: <title>»); more: the counts. */
export function partyText(party, p) {
  if (p.n === 1) return `${party} ${VOTED[POS_ORDER.find(k => p[k])]}`;
  const parts = POS_ORDER.filter(k => p[k]).map(k => `${p[k]} ${POS_WORDS[k][p[k] === 1 ? 0 : 1]}`);
  return `${party} em ${p.n} votações: ${parts.join(', ')}`;
}

const count = list => { const m = new Map(); for (const x of list) m.set(x, (m.get(x) ?? 0) + 1); return m; };

/** Plenary votes of one initiative in percurso.json: id → { id, fase, date, result, pos (one letter per party or null), unanime }. */
function votesOf(entry) {
  const out = new Map();
  for (const e of entry?.e ?? []) for (const v of e[3] ?? []) out.set(String(v[0]), { id: String(v[0]), fase: e[1], date: e[0], result: v[1] ?? null, pos: v[2] ?? null, unanime: v[3] === 1 });
  return out;
}

/** The keys a change is remembered by, to report it once (see `seen`). */
export const keysOf = item => [
  item.k === 'nova' ? `nova:${item.ini}` : null,
  item.stage && (item.k === 'fase' || item.k === 'fim') ? `etapa:${item.ini}:${item.stage.i}:${item.stage.end ?? ''}:${item.stage.label}` : null,
  ...item.votes.map(v => `voto:${v.id}`)
].filter(Boolean);

/** Everything an earlier event file reported, as keys. */
export function seenKeys(files) {
  const s = new Set();
  for (const f of files) for (const it of f?.items ?? []) for (const k of keysOf(it)) s.add(k);
  return s;
}

/**
 * Yesterday × today → the day's events.
 * @param prev  { activity, percurso } of the published copy (null when there is none: nothing is new, nothing is written)
 * @param today { activity, percurso } of today's run
 * @param opts  { seen: Set of keys already reported }
 * @returns { items, parties, unreadable, note }: note says why nothing was compared (no earlier copy, a new legislature)
 */
export function diffEvents(prev, today, { seen = new Set() } = {}) {
  if (!prev?.activity || !prev?.percurso || !today?.activity || !today?.percurso) return { items: [], parties: {}, unreadable: [], note: 'sem cópia anterior para comparar' };
  if (prev.activity.legislature !== today.activity.legislature) return { items: [], parties: {}, unreadable: [], note: `legislatura nova (${prev.activity.legislature} → ${today.activity.legislature}): nada é novidade hoje` };
  const order = today.percurso.parties ?? [];
  const committees = new Map((today.activity.themes ?? []).map(t => [String(t.id), String(t.name).trim()]));
  const items = [], unreadable = [];

  for (const [id, a] of Object.entries(today.activity.initiatives ?? {})) {
    const old = prev.activity.initiatives?.[id];
    const route = today.percurso.initiatives?.[id];
    const oldRoute = prev.percurso.initiatives?.[id];
    // Phases the stage rule cannot read, new today: no event from them, said in the day's file.
    const oldPhases = new Set((oldRoute?.e ?? []).map(e => `${e[0]}|${e[1]}`));
    for (const e of route?.e ?? []) if (e[2] === -1 && !oldPhases.has(`${e[0]}|${e[1]}`)) unreadable.push({ ini: id, fase: e[1], date: e[0], why: 'fase que a regra das etapas não conhece' });

    const oldVotes = votesOf(oldRoute);
    const votes = [...votesOf(route).values()].filter(v => !oldVotes.has(v.id) && !seen.has(`voto:${v.id}`));
    const st = a.stage ?? null, os = old?.stage ?? null;
    let k = null;
    if (!old) k = 'nova';
    else if (st && st.end && (st.end !== os?.end || st.label !== os?.label)) k = 'fim';
    else if (st && os && (st.i > os.i || (st.i === os.i && st.label !== os.label && !os.end))) k = 'fase';
    else if (st && os && (st.i < os.i || (os.end && !st.end))) unreadable.push({ ini: id, fase: st.label, date: st.date, why: `a etapa recuou (${os.label} → ${st.label})` });
    if (!k && votes.length) k = 'voto';
    if (!k) continue;
    const item = {
      k, ini: id, ref: refOf(a), title: a.title ?? '', url: a.url ?? null,
      groups: a.authors?.groups ?? [], by: authorsText(a.authors),
      // The deputies who signed a new initiative (ids), for followers of a deputy; empty on any other change.
      deps: k === 'nova' ? (a.authors?.signers ?? []).map(String) : [],
      com: a.themeId ? committees.get(String(a.themeId)) ?? null : null,
      stage: st ? { label: st.label, i: st.i, n: st.n, end: st.end ?? null, date: st.date ?? null } : null,
      votes: votes.map(v => ({ id: v.id, fase: v.fase, date: v.date, result: v.result, pos: v.pos, unanime: v.unanime }))
    };
    // Already reported on an earlier day (that day's data was not committed): only its new votes are news.
    if (k !== 'voto' && keysOf({ ...item, votes: [] }).some(x => seen.has(x))) {
      if (!votes.length) continue;
      item.k = 'voto';
    }
    item.t = itemText(item);
    items.push(item);
  }
  items.sort((x, y) => KIND_ORDER[x.k] - KIND_ORDER[y.k] || Number(x.ini) - Number(y.ini));

  return { items, parties: partiesOf(items, order), unreadable, note: null };
}
const KIND_ORDER = { fim: 0, fase: 1, voto: 2, nova: 3 };

/** Per party: every plenary vote of the items, by position (`order` = percurso.json's parties, one letter each in `pos`). */
export function partiesOf(items, order) {
  const parties = {};
  for (const it of items) for (const v of it.votes) order.forEach((p, i) => {
    const c = v.pos ? v.pos[i] : v.unanime ? 'U' : '-';
    if (!c || c === '-') return;
    const row = parties[p] ??= { n: 0, votes: [] };
    row.n++; row[c] = (row[c] ?? 0) + 1;
    row.votes.push([it.ini, v.id, c]);
  });
  for (const [p, row] of Object.entries(parties)) row.t = partyText(p, row);
  return parties;
}

/** id → official name of every deputy in the items' `deps` (activity.json's deputyNames); an id with no name is left out. */
export function deputiesOf(items, names = {}) {
  const out = {};
  for (const it of items) for (const id of it.deps ?? []) if (names[id]) out[id] = names[id];
  return out;
}

/** The 90-day index: the days with a file, newest first, after adding `day`. Files older than the window are returned in `drop`. */
export function indexOf(days, today) {
  const cut = new Date(Date.parse(today + 'T00:00:00Z') - (KEEP_DAYS - 1) * 864e5).toISOString().slice(0, 10);
  const sorted = [...days].sort((a, b) => a.day < b.day ? 1 : -1);
  return { keep: sorted.filter(d => d.day >= cut), drop: sorted.filter(d => d.day < cut).map(d => d.day) };
}
