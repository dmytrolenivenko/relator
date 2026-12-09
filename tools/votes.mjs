/**
 * votes.mjs — relator.pt
 *
 * Builds web/public/data/votes.json (and activity.json, see lib/activity.mjs): every first-reading ("na generalidade") plenary
 * vote of the current legislature, with how each parliamentary group voted.
 *
 * Nothing is typed by hand and nothing is interpreted:
 *   - the question is the initiative's official title, word for word, and the vote's own
 *     official description and notes (e.g. "Texto de substituição…") are copied next to it;
 *   - the theme is the competent committee parliament assigned by the time of the vote — or none;
 *   - each party's position is read from the official vote line, which is also
 *     published next to it so anyone can compare;
 *   - where the source contradicts itself (a vote flagged "unanime" whose line shows
 *     different positions) both are published as they are, flagged, and left out of scoring.
 *
 * Sources
 *   ar-iniciativas  Assembleia da República · Dados Abertos · Iniciativas
 *   ar-base         Assembleia da República · Dados Abertos · Informação Base (party list)
 *   ar-orgaos       Assembleia da República · Dados Abertos · Composição de Órgãos (committee list)
 *
 * Usage: node --max-old-space-size=4096 tools/votes.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { AR, LIVE_DIR, ACCEPT_DATA_DROP, warnAccepted, fetchArDataset, fact, versionDay, writeOut } from './lib/official.mjs';
import { logFlags, failIfTooMany } from './lib/flags.mjs';
import { RULES, LAST_PHASE_RULE, buildActivity, lastEvent } from './lib/activity.mjs';
import { parseLine, plainLine } from './lib/vote-line.mjs';
import { COMMITTEE_VOTE_RULE, ROUTES, STAGE_LABEL, STAGE_RULE, stageOf } from './lib/stages.mjs';
import { JOINT_RULE, RAPPORTEUR_RULE, jointOf, rapporteursOf } from './lib/initiative-links.mjs';

const INITIATIVE_URL = `${AR}/ActividadeParlamentar/Paginas/DetalheIniciativa.aspx?BID=`;

/* ------------------------------------------------------------------ *
 * 1. Load the three official files
 * ------------------------------------------------------------------ */
const ini = await fetchArDataset('DAIniciativas', 'ar-iniciativas', 'Assembleia da República · Iniciativas');
const base = await fetchArDataset('DAInformacaoBase', 'ar-base', 'Assembleia da República · Informação Base');
const orgaos = await fetchArDataset('DAComposicaoOrgaos', 'ar-orgaos', 'Assembleia da República · Composição de Órgãos');

// Party columns, in the order of the official file.
const parties = base.data.GruposParlamentares.map(g => g.sigla);

// Themes = permanent committees: every committee except "Eventual" and "Inquérito" ones.
const isPermanent = name => !/^Comissão (Eventual|Parlamentar de Inquérito)/i.test(name);
// The theme's name is the committee's official name (nomeSigla), not shortened.
const themes = orgaos.data.Comissoes
  .map(c => ({ id: String(c.DetalheOrgao.idOrgao), number: Number(c.DetalheOrgao.numeroOrgao), committee: c.DetalheOrgao.nomeSigla }))
  .filter(t => isPermanent(t.committee.trim()))
  .sort((a, b) => a.number - b.number)
  .map(t => ({ ...t, name: t.committee }));
const themeById = new Map(themes.map(t => [t.id, t]));

/* ------------------------------------------------------------------ *
 * 2. Walk initiatives → one row per first-reading plenary vote
 * ------------------------------------------------------------------ */
const KIND = { 'Projeto de Lei': 'lei', 'Proposta de Lei': 'lei', 'Projeto de Resolução': 'recomendacao' };

export const AUTHORS_RULE =
  'Partidos autores (lista IniAutorGruposParlamentares). Sem partido nessa lista e com autor "Deputados" (IniAutorOutros): ' +
  'os deputados autores, com o partido indicado no ficheiro (IniAutorDeputados). Nos restantes casos: o autor indicado em IniAutorOutros (ex.: "Governo").';

function authorsOf(i) {
  const groups = (i.IniAutorGruposParlamentares || []).map(g => g.GP).filter(Boolean);
  if (groups.length) return { kind: 'grupo', names: groups };
  const other = i.IniAutorOutros?.nome;
  const deputies = (i.IniAutorDeputados || []).map(d => `${d.nome} (${d.GP})`);
  if (other === 'Deputados' && deputies.length) return { kind: 'deputados', names: deputies };
  if (other) return { kind: 'outro', names: [other] };
  return { kind: 'desconhecido', names: [] };
}

export const THEME_RULE =
  'Tema = a comissão que o Parlamento marcou como competente (Comissao[] com Competente = "S") mais recentemente até à data da votação. ' +
  'Nome = nome oficial da comissão (Composição de Órgãos).';
export const NO_THEME_RULE = 'Nenhuma comissão marcada como competente (Competente = "S") até à data da votação.';
export const OTHER_COMMITTEE_RULE =
  'Tema = a comissão que o Parlamento marcou como competente (Comissao[] com Competente = "S") mais recentemente até à data da votação. ' +
  'Esta comissão não está entre as comissões permanentes da Composição de Órgãos (por exemplo, uma comissão eventual ou de outra legislatura): ' +
  'nome = campo Nome do ficheiro Iniciativas, sem alterações.';

/**
 * Competent committee = the one parliament flagged "Competente: S". An initiative can be
 * sent to another committee later, so take the most recent "S" up to `until` (a date;
 * null = any time). The flag also repeats with "N" in later phases.
 * Returns null only when no committee is flagged. A flagged committee that is not a permanent
 * one of the Composição de Órgãos keeps its own name from the Iniciativas file (`other: true`):
 * it must never read as "no competent committee".
 */
function themeOf(i, until = null) {
  let competent = null;
  for (const e of i.IniEventos || []) {
    if (until && (e.DataFase || '') > until) continue;
    for (const c of e.Comissao || []) if (c.Competente === 'S') competent = c;
  }
  if (!competent) return null;
  const id = String(competent.IdComissao);
  const theme = themeById.get(id);
  if (theme) return theme;
  const name = (competent.Nome ?? '').trim();
  if (!name) throw new Error(`Initiative ${i.IniId}: competent committee ${id} is not in Composição de Órgãos and has no Nome — cannot name it.`);
  return { id, name, other: true };
}

export const JOINT_THEME_RULE =
  'Esta iniciativa não tem comissão competente no ficheiro oficial (foi discutida e votada sem passar por uma comissão). ' +
  'Tema dos jogos = a comissão permanente competente que tem o maior número das iniciativas discutidas em conjunto com ela ' +
  '(IniEventos[].IniciativasConjuntas[]), cada uma pela regra do tema até à data desta votação. Empate ou nenhuma: sem tema. ' +
  'Só o Vota tu usa este tema; a lista de votações continua a mostrar "sem comissão".';

/**
 * The games' theme of an initiative the file gives no competent committee: the permanent committee most of its jointly
 * debated initiatives (official IniciativasConjuntas ids) have by `until`. A tie, or no sibling with one, gives null.
 * Returns { id, name, from } — from: the sibling IniIds that carry the winning committee.
 */
function jointThemeOf(i, until, byIni) {
  const count = new Map();
  for (const j of jointOf(i)) {
    const sib = byIni.get(j.id);
    const t = sib && themeOf(sib, until);
    if (!t || t.other) continue;
    const c = count.get(t.id) ?? { theme: t, from: [] };
    c.from.push(j.id);
    count.set(t.id, c);
  }
  const ranked = [...count.values()].sort((a, b) => b.from.length - a.from.length);
  if (!ranked.length || (ranked[1] && ranked[1].from.length === ranked[0].from.length)) return null;
  return { id: ranked[0].theme.id, name: ranked[0].theme.name, from: ranked[0].from };
}

const firstDate = (events, re) => events.find(e => re.test(e.Fase || ''))?.DataFase ?? null;

/* ------------------------------------------------------------------ *
 * 2b. Initiatives the rules cannot read: left out of votes.json and activity.json, with a flag (unreadable).
 *     One odd record is AR's data entry (e.g. registered today, phases not entered yet), not a format change.
 *     Checked once here, so both files leave out the same initiatives; the checks further down stay as backstops.
 * ------------------------------------------------------------------ */
const VOTE_RESULTS = new Set(['Aprovado', 'Rejeitado']);
/** Why the initiative cannot be read, or null. Reasons in Portuguese: they are the site's notice line. */
function unreadableReason(i) {
  const events = i.IniEventos || [];
  if (!events.length) return 'ainda sem fases no ficheiro oficial';
  if (!events.find(e => /^entrada/i.test(e.Fase || ''))?.DataFase) return 'sem data de entrada (fase "Entrada") no ficheiro oficial';
  const groups = (i.IniAutorGruposParlamentares || []).map(g => g.GP).filter(Boolean);
  const notGroups = groups.filter(g => !parties.includes(g));
  if (notGroups.length) return `autor que não é grupo parlamentar desta legislatura (${notGroups.join(', ')})`;
  if (!groups.length && !i.IniAutorOutros?.nome?.trim() && !(i.IniAutorDeputados || []).some(d => d.nome?.trim())) return 'sem autor no ficheiro oficial';
  for (const e of events) {
    for (const c of e.Comissao || []) {
      if (c.Competente === 'S' && !themeById.has(String(c.IdComissao)) && !(c.Nome ?? '').trim()) return `comissão competente ${c.IdComissao} sem nome`;
    }
    const gen = /^votação na generalidade/i.test(e.Fase || '');
    if (!gen && !/^votação final global/i.test(e.Fase || '')) continue;
    for (const v of e.Votacao || []) {
      if (!VOTE_RESULTS.has(v.resultado)) return `votação ${v.id} com resultado "${v.resultado ?? ''}"`;
      if (gen && v.tipoReuniao !== 'RP') return `votação na generalidade ${v.id} fora do plenário (${v.tipoReuniao ?? 'sem tipo'})`;
      if (gen && v.detalhe && parseLine(v.detalhe, parties).unknown.length) return `votação ${v.id} com siglas que não conhecemos na linha oficial`;
    }
  }
  return null;
}
const unreadable = [];
const initiatives = ini.data.filter(i => {
  const reason = unreadableReason(i);
  if (reason) unreadable.push({ kind: 'unreadable', id: String(i.IniId), what: `${i.IniDescTipo} ${i.IniNr}/${i.IniLeg}`, reason: `${reason}; fica de fora`, url: INITIATIVE_URL + i.IniId });
  return !reason;
});
failIfTooMany(unreadable, Math.max(10, Math.ceil(ini.data.length * 0.01)), 'Iniciativas');
logFlags(`${unreadable.length} initiative(s) the rules cannot read, left out with a flag`, unreadable);
const unreadableIds = new Set(unreadable.map(f => f.id));
const iniById = new Map(initiatives.map(i => [String(i.IniId), i]));

/* ------------------------------------------------------------------ *
 * 2c. Where each initiative is on its route (lib/stages.mjs): the short form goes on every vote row and initiative,
 *     the whole route (every phase and vote) into percurso.json, read only by the initiative and vote pages.
 *     A phase name the rule does not know: one "unreadable" flag per name; the phase is shown without a stage.
 * ------------------------------------------------------------------ */
const STAGE_SRC = { source: 'ar-iniciativas', field: 'IniEventos[]: Fase, DataFase, Votacao[].resultado', rule: STAGE_RULE };
const stageById = new Map(initiatives.map(i => [String(i.IniId), stageOf(i)]));
/** What a list shows: the words, how it ended (null = on its way), the stage number of the route's n, and the date. */
const stageShort = id => {
  const s = stageById.get(id);
  return s ? { label: s.label, end: s.end, i: s.index, n: s.steps.length, date: s.date } : null;
};
const unknownPhases = new Map();
for (const i of initiatives) for (const name of stageById.get(String(i.IniId)).unknown) {
  const u = unknownPhases.get(name) ?? { count: 0, first: i };
  u.count++;
  unknownPhases.set(name, u);
}
const phaseFlags = [...unknownPhases].map(([name, u]) => ({
  kind: 'unreadable', id: `fase:${name}`, what: `Fase «${name}»`, url: INITIATIVE_URL + u.first.IniId,
  reason: `nome de fase que a regra do percurso não conhece (${u.count} ${u.count === 1 ? 'iniciativa' : 'iniciativas'}); aparece com o nome oficial, sem etapa`
}));
logFlags(`${phaseFlags.length} official phase name(s) the stage rule does not know, shown without a stage`, phaseFlags);

// A committee vote whose line has a code we cannot read: shown on the Percurso with its result and without positions, flagged.
// Committee votes never stop the build (they count in nothing): the plenary check in section 3 stays the one that throws.
const committeeLineFlags = [];
for (const i of initiatives) for (const e of stageById.get(String(i.IniId)).events) for (const v of e.committee) {
  if (!v.line) continue;
  const unknownTokens = parseLine(v.line, parties).unknown;
  if (!unknownTokens.length) continue;
  v.line = null;
  committeeLineFlags.push({
    kind: 'unreadable', id: `comissao-votacao:${v.id}`, what: `Votação na comissão ${v.id} (${i.IniDescTipo} ${i.IniNr}/${i.IniLeg})`, url: INITIATIVE_URL + i.IniId,
    reason: `linha oficial com siglas que não conhecemos (${unknownTokens.join(', ')}); aparece no percurso sem as posições`
  });
}
logFlags(`${committeeLineFlags.length} committee vote line(s) we cannot read, shown without positions`, committeeLineFlags);

/** How a party's position is read from the official line: every vote row, and every vote of percurso.json. */
const VOTE_LINE_RULE =
  'Posição de cada partido = a coluna da linha oficial (mostrada ao lado) onde a sigla aparece sem número. ' +
  'Um número antes da sigla (ex.: "5-PSD") = esse número de deputados do partido está nessa coluna. ' +
  'Deputados com nome na linha ("Nome (PARTIDO)") são mostrados na coluna onde aparecem. ' +
  'Sigla sem número em mais de uma coluna, ou só com números = "em mais de uma coluna": a linha não dá uma posição única. ' +
  'Sigla que não aparece na linha = "não consta da linha oficial".';

/**
 * The text link already published for an initiative, for when the file comes with IniLinkTexto empty. 18 Nov 2026: Parliament's export left it
 * empty for 1,011 initiatives (their texts still online) and ~490 voted laws lost the link on the site. A voted law's text is not withdrawn, so
 * the link we had stays. resumos.json first (the register of every text, refused when it falls), then the published votes.json.
 */
const readLive = f => { try { return JSON.parse(fs.readFileSync(path.join(LIVE_DIR, f), 'utf8')); } catch { return null; } };
const keptTextLink = new Map();
for (const v of readLive('votes.json')?.votes ?? []) if (v.links?.text) keptTextLink.set(String(v.iniId), v.links.text);
for (const [id, e] of Object.entries(readLive('resumos.json')?.items ?? {})) if (e?.link) keptTextLink.set(id, e.link);
const textLink = i => i.IniLinkTexto || keptTextLink.get(String(i.IniId)) || null;

const rows = [];
const seen = new Set();
const problems = [];

for (const i of initiatives) {
  const kind = KIND[i.IniDescTipo];
  if (!kind) continue;
  const events = i.IniEventos || [];

  const notaTecnica = events.flatMap(e => e.Comissao || []).flatMap(c => c.Documentos || [])
    .find(d => /^nota t[ée]cnica$/i.test((d.TipoDocumento || '').trim()))?.URL ?? null;

  // Every final overall vote of the initiative, from every "Votação final global" event: when
  // several texts are voted, the file may put each one in its own event.
  const finals = events
    .filter(e => /^votação final global/i.test(e.Fase || ''))
    .flatMap(e => (e.Votacao || []).map(f => ({ ...f, date: f.data ?? e.DataFase ?? null })));
  // One final vote: that one. Several (one per text): the only one with the same official
  // description as the first-reading vote; none or more than one → not shown (no guessing).
  const finalVoteFor = v => {
    if (finals.length <= 1) return finals[0] ?? null;
    const desc = (v.descricao ?? '').trim();
    const same = desc ? finals.filter(f => (f.descricao ?? '').trim() === desc) : [];
    return same.length === 1 ? same[0] : null;
  };
  const multiFinal = finals.length > 1;
  const last = lastEvent(events);

  for (const ev of events) {
    if (!/^votação na generalidade/i.test(ev.Fase || '')) continue;
    for (const v of ev.Votacao || []) {
      const id = String(v.id);
      if (seen.has(id)) continue;
      seen.add(id);
      // The rules say "em plenário": true only while every first-reading vote is a plenary meeting (RP).
      if (v.tipoReuniao !== 'RP') throw new Error(`Vote ${id} (initiative ${i.IniId}): tipoReuniao "${v.tipoReuniao}", not "RP" (plenary), but the rules call every vote a plenary vote. Decide how to show it before publishing.`);

      const unanimous = v.unanime === 'unanime';
      const line = v.detalhe ? plainLine(v.detalhe) : null;
      const parsed = v.detalhe ? parseLine(v.detalhe, parties) : null;
      if (parsed?.unknown.length) problems.push({ id, iniId: i.IniId, unknown: parsed.unknown });

      // The source contradicts itself: flagged "unanime", but the line shows different positions.
      const shown = new Set(Object.values(parsed?.positions ?? {}).filter(p => p === 'F' || p === 'C' || p === 'A'));
      const conflict = unanimous && shown.size > 1;

      const voteDate = v.data ?? ev.DataFase ?? null;
      const theme = themeOf(i, voteDate);
      const joint = theme ? null : jointThemeOf(i, voteDate, iniById);
      const finalVote = finalVoteFor(v);

      rows.push({
        id,
        iniId: String(i.IniId),
        kind,
        type: fact(i.IniDescTipo, 'ar-iniciativas', 'IniDescTipo'),
        number: `${i.IniNr}/${i.IniLeg}`,
        numberSrc: { source: 'ar-iniciativas', field: 'IniDescTipo, IniNr, IniLeg' },
        title: fact(i.IniTitulo, 'ar-iniciativas', 'IniTitulo'),
        // The vote's own official description (e.g. which substitute text was voted) and the
        // phase's note, word for word. null when the source has none.
        description: v.descricao ? fact(v.descricao, 'ar-iniciativas', 'IniEventos[].Votacao[].descricao') : null,
        phaseNote: ev.ObsFase ? fact(ev.ObsFase, 'ar-iniciativas', 'IniEventos[].ObsFase (fase "Votação na generalidade")') : null,
        authors: { ...authorsOf(i), src: { source: 'ar-iniciativas', field: 'IniAutorGruposParlamentares / IniAutorOutros / IniAutorDeputados', rule: AUTHORS_RULE } },
        theme: !theme
          ? { id: null, name: null, src: { source: 'ar-iniciativas', field: 'IniEventos[].Comissao[]', rule: NO_THEME_RULE } }
          : theme.other
            ? { id: theme.id, name: theme.name, src: { source: 'ar-iniciativas', field: 'IniEventos[].Comissao[] (Competente = "S"): IdComissao, Nome', rule: OTHER_COMMITTEE_RULE } }
            : { id: theme.id, name: theme.name, src: { source: 'ar-iniciativas', field: 'IniEventos[].Comissao[] (Competente = "S"); nome: Comissoes[].DetalheOrgao.nomeSigla (Composição de Órgãos)', rule: THEME_RULE } },
        // Only when `theme` has no committee: the games' theme taken from the initiatives debated together with it (JOINT_THEME_RULE).
        jointTheme: joint
          ? { id: joint.id, name: joint.name, from: joint.from, src: { source: 'ar-iniciativas', field: 'IniEventos[].IniciativasConjuntas[].id → Comissao[] (Competente = "S") de cada uma', rule: JOINT_THEME_RULE } }
          : null,
        dates: {
          entrada: firstDate(events, /^entrada/i),
          generalidade: voteDate,
          finalGlobal: finalVote ? finalVote.date : null,
          src: { source: 'ar-iniciativas', field: 'IniEventos[].DataFase / Votacao[].data' }
        },
        result: fact(v.resultado ?? null, 'ar-iniciativas', 'IniEventos[].Votacao[].resultado'),
        finalResult: finalVote
          ? fact(finalVote.resultado ?? null, 'ar-iniciativas', 'Votação final global · Votacao[].resultado',
              multiFinal ? 'A iniciativa tem várias votações na fase "Votação final global" (uma por texto); esta é a única com a mesma descrição oficial (Votacao[].descricao) que a votação na generalidade.' : undefined)
          : null,
        stage: stageShort(String(i.IniId)),
        status: last ? fact(`${last.Fase} (${last.DataFase})`, 'ar-iniciativas', 'IniEventos[] (última fase)', LAST_PHASE_RULE.charAt(0).toUpperCase() + LAST_PHASE_RULE.slice(1) + '.') : null,
        unanimous,
        unanime: fact(v.unanime ?? null, 'ar-iniciativas', 'IniEventos[].Votacao[].unanime', 'Valor do campo oficial, sem alterações ("unanime" ou vazio).'),
        conflict: conflict
          ? 'O ficheiro oficial marca esta votação como unânime (campo unanime), mas a linha oficial da votação (campo detalhe) mostra posições diferentes. ' +
            'Mostramos os dois tal como estão. Esta votação não entra no Vota tu nem nas percentagens de «Como vota» e «Com quem vota».'
          : null,
        absences: v.ausencias?.length ? fact(v.ausencias, 'ar-iniciativas', 'IniEventos[].Votacao[].ausencias') : null,
        // Filled in below: other records of the same vote.
        alsoRecordedAs: [],
        sameVoteSrc: null,
        duplicateOf: null,
        vote: {
          line,
          positions: parsed?.positions ?? null,
          counts: parsed && Object.keys(parsed.counts).length ? parsed.counts : null,
          dissent: parsed?.dissent ?? [],
          src: { source: 'ar-iniciativas', field: 'IniEventos[].Votacao[].detalhe', rule: VOTE_LINE_RULE }
        },
        links: { official: INITIATIVE_URL + i.IniId, text: textLink(i), notaTecnica }
      });
    }
  }
}

// Newest first — the order the site uses unless the reader changes it.
rows.sort((a, b) => (b.dates.generalidade ?? '').localeCompare(a.dates.generalidade ?? ''));

/* ------------------------------------------------------------------ *
 * 3b. The same vote recorded under several initiatives
 *     A joint text (e.g. a committee's substitute text for two initiatives) is voted once
 *     but recorded in each initiative. Records with the same date, meeting, official
 *     description, phase note, vote line and result — and a description or note to go on —
 *     are linked, and only the lowest vote id counts in the game and the party statistics.
 * ------------------------------------------------------------------ */
export const SAME_VOTE_RULE =
  'O ficheiro oficial regista esta votação em mais de uma iniciativa, com a mesma data, reunião e tipo de reunião, descrição (Votacao[].descricao), ' +
  'nota da fase (ObsFase), linha de votação (detalhe), campo unânime e resultado (só registos com descrição ou nota da fase). Conta uma só vez no Vota tu e nas percentagens de «Como vota» e «Com quem vota» (o registo com o número de votação mais baixo).';

const rawById = new Map();
for (const i of ini.data) for (const ev of i.IniEventos || []) {
  if (!/^votação na generalidade/i.test(ev.Fase || '')) continue;
  for (const v of ev.Votacao || []) rawById.set(String(v.id), { v, ev });
}
const sameKey = r => {
  const { v, ev } = rawById.get(r.id);
  if (!v.descricao && !ev.ObsFase) return null;
  return JSON.stringify([v.data, v.reuniao, v.tipoReuniao, (v.descricao ?? '').trim(), (ev.ObsFase ?? '').trim(), v.detalhe ?? '', v.unanime ?? '', v.resultado ?? '']);
};
const byKey = new Map();
for (const r of rows) {
  const k = sameKey(r);
  if (k) byKey.set(k, [...(byKey.get(k) ?? []), r]);
}
for (const group of byKey.values()) {
  if (group.length < 2) continue;
  const first = [...group].sort((a, b) => Number(a.id) - Number(b.id))[0];
  for (const r of group) {
    r.alsoRecordedAs = group.filter(o => o !== r).map(o => ({ id: o.id, iniId: o.iniId, type: o.type.value, number: o.number }));
    r.sameVoteSrc = { source: 'ar-iniciativas', field: 'IniEventos[].Votacao[] (data, reuniao, descricao, detalhe, resultado) · IniEventos[].ObsFase', rule: SAME_VOTE_RULE };
    if (r !== first) r.duplicateOf = first.id;
  }
}

/* ------------------------------------------------------------------ *
 * 3. Fail loudly if the official format changed under us
 * ------------------------------------------------------------------ */
if (problems.length) {
  console.error(problems.slice(0, 10));
  throw new Error(`${problems.length} vote lines have tokens we cannot read — the format may have changed. Nothing was written.`);
}

// A vote already published that is no longer in the file, or whose result or line changed: the export can drop records it still shows on
// its own pages (2026-10-06: Projeto de Lei 642/XVII, approved). Published as the file gives it (without the
// vote), with a flag the site shows; the flag stays until the vote is back in the file.
// VP_ACCEPT_DATA_DROP=1 = the removal is real, no flag.
const liveVotes = path.join(LIVE_DIR, 'votes.json');
const voteFlags = [];
if (fs.existsSync(liveVotes)) {
  const before = JSON.parse(fs.readFileSync(liveVotes, 'utf8'));
  if (before.legislature === ini.legislature) {
    const now = new Set(rows.map(r => String(r.id)));
    const label = v => `${v.type?.value ?? v.type} ${v.number}`;
    // Votes of an initiative left out as unreadable are still in the file: that flag says why, not this one.
    const stillGone = (before.flags ?? []).filter(f => f.kind === 'vote-gone' && !now.has(f.id) && !unreadableIds.has(f.iniId));
    const newlyGone = (before.votes ?? []).filter(v => !now.has(String(v.id)) && !unreadableIds.has(String(v.iniId))).map(v => ({
      kind: 'vote-gone', id: String(v.id), iniId: String(v.iniId), vote: label(v), date: v.dates?.generalidade ?? null,
      wasDate: versionDay(before, 'ar-iniciativas')
    }));
    voteFlags.push(...stillGone, ...newlyGone);

    // A vote is a one-off event: once published, its result and its official line (every party's position)
    // should never change. Any change is published as the file gives it, with the earlier values; the flag
    // keeps its first baseline until the file gives those values again.
    const beforeById = new Map((before.votes ?? []).map(v => [String(v.id), v]));
    const keptChange = new Map((before.flags ?? []).filter(f => f.kind === 'vote-changed').map(f => [f.id, f]));
    for (const r of rows) {
      const id = String(r.id);
      const kept = keptChange.get(id);
      const b = beforeById.get(id);
      const was = kept ? { result: kept.wasResult, line: kept.wasLine } : b ? { result: b.result?.value ?? null, line: b.vote?.line ?? null } : null;
      if (!was) continue; // a new vote
      const nowResult = r.result?.value ?? null, nowLine = r.vote?.line ?? null;
      if (was.result === nowResult && was.line === nowLine) continue;
      voteFlags.push({
        kind: 'vote-changed', id, vote: label(r), date: r.dates?.generalidade ?? null,
        wasResult: was.result, wasLine: was.line, nowResult, nowLine,
        wasDate: kept ? kept.wasDate : versionDay(before, 'ar-iniciativas')
      });
    }
  }
  if (voteFlags.length && ACCEPT_DATA_DROP) {
    warnAccepted(voteFlags);
    voteFlags.length = 0;
  } else logFlags(`${voteFlags.length} published vote(s) gone from or changed in the official file, published with a flag`, voteFlags);
}

// Party activity (section 5) is built here: its final-vote check gives flags that go into votes.json.
const activity = buildActivity({ initiatives, parties, themeOf, rows });

// The file disagrees with itself (not a change against the published data): always a flag, also with the override.
voteFlags.push(...unreadable, ...phaseFlags, ...committeeLineFlags); // the file's own records, not a change against the published data: also with the override
for (const [id, ref] of Object.entries(activity.initiatives)) ref.stage = stageShort(id);
for (const c of activity.finalConflicts) {
  voteFlags.push({ kind: 'final-results-differ', ...c });
}
logFlags(`${activity.finalConflicts.length} initiative(s) whose final overall votes disagree, published without a final result`,
  voteFlags.filter(f => f.kind === 'final-results-differ'));

writeOut('votes.json', {
  generatedAt: new Date().toISOString(),
  legislature: ini.legislature,
  parties,
  partiesSrc: { source: 'ar-base', field: 'GruposParlamentares[].sigla', rule: 'Siglas da lista GruposParlamentares da legislatura atual, na ordem do ficheiro oficial.' },
  themes: themes.map(({ id, name, committee }) => ({ id, name, committee })),
  themesSrc: { source: 'ar-orgaos', field: 'Comissoes[].DetalheOrgao.nomeSigla', rule: 'Comissões permanentes: todas as comissões cujo nome não começa por "Comissão Eventual" nem por "Comissão Parlamentar de Inquérito". Nome oficial, sem alterações.' },
  sources: [ini.receipt, base.receipt, orgaos.receipt],
  stageSrc: STAGE_SRC,
  votes: rows,
  ...(voteFlags.length ? { flags: voteFlags } : {})
}, { compact: true });

/* ------------------------------------------------------------------ *
 * 4. Party activity (F5.1, F5.2), from the same download
 * ------------------------------------------------------------------ */
writeOut('activity.json', {
  generatedAt: new Date().toISOString(),
  legislature: ini.legislature,
  parties,
  partiesSrc: { source: 'ar-base', field: 'GruposParlamentares[].sigla', rule: 'Siglas da lista GruposParlamentares da legislatura atual, na ordem do ficheiro oficial.' },
  src: {
    proposals: { source: 'ar-iniciativas', field: 'IniAutorGruposParlamentares[].GP, IniDescTipo', rule: RULES.proposals },
    laws: { source: 'ar-iniciativas', field: 'IniEventos[].Fase, IniEventos[].Votacao[].resultado', rule: RULES.laws },
    themes: { source: 'ar-iniciativas', field: 'IniEventos[].Comissao[] (Competente = "S")', rule: RULES.themes },
    latest: { source: 'ar-iniciativas', field: 'IniEventos[] (Fase "Entrada"), IniTitulo, IniDescTipo, IniNr', rule: RULES.latest },
    approved: { source: 'ar-iniciativas', field: 'IniEventos[] (Fase "Votação final global").Votacao[].resultado, IniTitulo', rule: RULES.approved },
    profile: { source: 'ar-iniciativas', field: 'IniEventos[].Votacao[].detalhe, IniAutorOutros', rule: RULES.profile },
    allies: { source: 'ar-iniciativas', field: 'IniEventos[].Votacao[].detalhe, IniAutorOutros', rule: RULES.allies },
    all: { source: 'ar-iniciativas', field: 'IniDescTipo, IniNr, IniTitulo, IniEventos[], IniAutorGruposParlamentares, IniAutorOutros, IniAutorDeputados', rule: RULES.all },
    stage: STAGE_SRC
  },
  contested: activity.contested,
  governmentVotes: activity.governmentVotes,
  sources: [ini.receipt, base.receipt, orgaos.receipt],
  byParty: activity.byParty,
  themes: activity.themes,
  deputyNames: activity.deputyNames,
  initiatives: activity.initiatives
}, { compact: true });

/* ------------------------------------------------------------------ *
 * 4b. Percurso: every phase of every initiative, for its page and its vote's page
 *     e = [date, phase (official name), stage (index into its route; -1 = a name the rule does not know), votes]
 *     votes = [[vote id, result, positions (one letter per party, in `parties` order: F C A X M, "-" = not in the line), unanime 0/1]]
 *     e[4] (only when the phase has some) = committee votes: [[vote id, result, positions, unanime 0/1, committee name, official description, date]]
 *     rel (only when there are some) = rapporteurs: [[official deputy id, name, group, committee name]]
 *     j (only when there are some) = initiatives debated together: [id, author] when the id is an initiative published here
 *       (the page reads its type, number, title and stage from activity.json), else [id, author, type, number, title]
 * ------------------------------------------------------------------ */
// Final votes often give a number for every group ("86-PSD", "54-PS"): the vote-row rule reads "only with numbers" as
// "em mais de uma coluna". Here a group in exactly one column, with or without a number, is in that column (PERCURSO_LINE_RULE).
const PERCURSO_LINE_RULE = VOTE_LINE_RULE + ' Nas votações do percurso, uma sigla que aparece numa só coluna, mesmo só com número ' +
  '(ex.: "86-PSD" e nenhum outro "PSD" na linha), está nessa coluna: as votações finais dão muitas vezes um número para cada partido.';
const positionsCode = line => {
  if (!line) return null;
  const { positions, counts } = parseLine(line, parties);
  return parties.map(p => {
    const cols = Object.keys(counts[p] ?? {});
    return positions[p] === 'M' && cols.length === 1 ? cols[0] : positions[p] ?? '-';
  }).join('');
};
const publishedIds = new Set(initiatives.map(i => String(i.IniId)));
writeOut('percurso.json', {
  generatedAt: new Date().toISOString(),
  legislature: ini.legislature,
  parties,
  stages: STAGE_LABEL,
  routes: ROUTES,
  src: STAGE_SRC,
  voteSrc: { source: 'ar-iniciativas', field: 'IniEventos[].Votacao[]: id, resultado, detalhe, unanime', rule: PERCURSO_LINE_RULE },
  committeeVoteSrc: { source: 'ar-iniciativas', field: 'IniEventos[].Comissao[]: Nome · Votacao[]: id, data, resultado, descricao, detalhe, unanime', rule: `${COMMITTEE_VOTE_RULE} ${PERCURSO_LINE_RULE}` },
  rapporteurSrc: { source: 'ar-iniciativas', field: 'IniEventos[].Comissao[]: Nome · Relatores[]: id, nome, gp', rule: RAPPORTEUR_RULE },
  jointSrc: { source: 'ar-iniciativas', field: 'IniEventos[].IniciativasConjuntas[]: id, autor, descTipo, nr, leg, titulo', rule: JOINT_RULE },
  sources: [ini.receipt],
  initiatives: Object.fromEntries(initiatives.map(i => {
    const s = stageById.get(String(i.IniId));
    const rel = rapporteursOf(i).map(r => [r.id, r.name, r.party, r.committee]);
    const j = jointOf(i).map(o => publishedIds.has(o.id) ? [o.id, o.author] : [o.id, o.author, o.type, o.number, o.title]);
    return [String(i.IniId), {
      r: s.route,
      e: s.events.map(e => {
        const row = [e.date, e.fase, e.index, e.votes.map(v => [v.id, v.result, positionsCode(v.line), v.unanime ? 1 : 0])];
        if (e.committee.length) row.push(e.committee.map(v => [v.id, v.result, positionsCode(v.line), v.unanime ? 1 : 0, v.committee, v.description, v.date]));
        return row;
      }),
      ...(rel.length ? { rel } : {}),
      ...(j.length ? { j } : {})
    }];
  }))
}, { compact: true });

const laws = rows.filter(r => r.kind === 'lei');
const contested =laws.filter(r => !r.unanimous && r.vote.line && !r.duplicateOf);
console.log(`registos repetidos da mesma votação: ${rows.filter(r => r.duplicateOf).map(r => `${r.id}=${r.duplicateOf}`).join(', ') || 'nenhum'}`);
console.log(`unânimes com linha contraditória: ${rows.filter(r => r.conflict).map(r => r.id).join(', ') || 'nenhuma'}`);
console.log(`com descrição oficial: ${rows.filter(r => r.description).length} · com nota da fase: ${rows.filter(r => r.phaseNote).length}`);
console.log(`"em mais de uma coluna": ${rows.filter(r => Object.values(r.vote.positions ?? {}).includes('M')).map(r => r.id).join(', ') || 'nenhuma'}`);
console.log(`legislatura ${ini.legislature} · ${rows.length} votações na generalidade (${laws.length} leis, ${rows.length - laws.length} recomendações)`);
console.log(`leis contestadas: ${contested.length} · com tema: ${contested.filter(r => r.theme.id).length} · com nota técnica: ${contested.filter(r => r.links.notaTecnica).length}`);
console.log(`temas: ${themes.map(t => t.name).join(' | ')}`);
console.log(`linhas com tokens desconhecidos: ${problems.length}`);
{
  const committee = [...stageById.values()].flatMap(s => s.events.flatMap(e => e.committee));
  const rels = initiatives.map(i => rapporteursOf(i).length).filter(Boolean);
  const joint = initiatives.map(i => jointOf(i).length).filter(Boolean);
  const sum = a => a.reduce((t, n) => t + n, 0);
  console.log(`percurso: ${committee.length} votações na comissão (${committee.filter(v => v.line).length} com linha oficial) · ` +
    `${sum(rels)} relatores em ${rels.length} iniciativas · ${sum(joint)} iniciativas conjuntas em ${joint.length} iniciativas`);
}
if (problems.length) console.log(problems.slice(0, 5));
