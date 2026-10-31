/**
 * What happened to each law (Influência's outcome corner), and the watch on Parliament's open-data catalogue. Read by
 * tools/influence.mjs; pure functions, covered by tools/test/law-outcome.test.mjs.
 *
 * Every join is an official id: a document, a vote and a diploma belong to an initiative through its IniId. Names in document
 * titles are shown as the file writes them and never matched to anything; the only thing read from a title is a party code from
 * the official list of parliamentary groups.
 */

/* ------------------------------------------------------------------ *
 * Rules, word for word in the receipts
 * ------------------------------------------------------------------ */
export const CHANGE_RULE =
  'Documentos das comissões no ficheiro de Iniciativas (IniEventos[].Comissao[].Documentos[]), pelo tipo oficial (TipoDocumento): ' +
  '"Proposta de alteração", "Texto de Substituição", "Quadro comparativo", "Texto final" e "Redação final", com o título, a data e o documento oficial. ' +
  'O partido de uma proposta de alteração é a sigla de um grupo parlamentar escrita no título do documento (lista oficial de siglas); sem sigla, "autor não indicado no título". ' +
  'Um documento repetido em várias fases (o mesmo endereço) conta uma vez.';
export const CONTRIBUTION_RULE =
  'Contributos escritos: documentos das comissões cujo título começa por "Contributo", com o título como o ficheiro o escreve, a data e o documento oficial. ' +
  '"Espontâneo" quando o título o diz. O nome de quem escreveu é o do título: não se liga a nenhuma outra página.';
export const LAW_VOTE_RULE =
  'Votações em plenário de cada iniciativa (IniEventos[].Votacao[]) nas fases "Votação na generalidade", "Votação na especialidade", "Votação final global", ' +
  '"Votação global" e "Votação final", com a posição de cada grupo lida da linha oficial (detalhe) pela mesma regra das Votações.';
export const DIPLOMA_RULE =
  'Diplomas aprovados (ficheiro Diplomas Aprovados): o tipo, o número ("Numero", "-Numero2", "/AnoCivil") e a primeira publicação no Diário da República, I série, ' +
  'com a data e o endereço do Diário. Liga-se a uma iniciativa só pelo identificador da iniciativa que o diploma cita (Iniciativas[].IniId). ' +
  'Quando vários diplomas citam a mesma iniciativa (o decreto enviado ao Presidente e a lei publicada), mostra-se o publicado na I série do Diário da República; ' +
  'entre esses, pela ordem Lei Orgânica, Lei, Resolução da Assembleia da República, Resolução, Deliberação, e só depois os outros tipos.';
export const CATALOGUE_RULE =
  'A cada atualização lê-se a página Dados Abertos da Assembleia da República e comparam-se os conjuntos de dados (páginas DA…) com os já conhecidos. ' +
  'Um conjunto novo (por exemplo o Registo de Transparência ou as reuniões das comissões) fica listado como "por ler" até ter a sua regra.';

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const text = v => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '');
const iso = v => (ISO.test(text(v)) ? text(v) : null);

/** The document types that show how a text changed, in the order of the process. */
export const CHANGE_TYPES = {
  'Proposta de alteração': 'alteracao', 'Texto de Substituição': 'substituicao', 'Quadro comparativo': 'comparativo',
  'Texto final': 'final', 'Redação final': 'redacao'
};
const CONTRIBUTION = /^Contributo(\s|$)/i;
const SPONTANEOUS = /espont[âa]ne/i;
export const VOTE_PHASES = ['Votação na generalidade', 'Votação na especialidade', 'Votação final global', 'Votação global', 'Votação final'];

const escapeRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** The official party codes written in a document title ("Proposta de Alteração PPL 14_XVII - GP (PCP)" → ["PCP"]). Never PS inside PSD. */
export function partiesInTitle(title, codes) {
  const t = text(title);
  return codes.filter(c => new RegExp(`(^|[^A-Za-zÀ-ÿ-])${escapeRe(c)}(?=$|[^A-Za-zÀ-ÿ-])`).test(t));
}

/**
 * From the Iniciativas file: for each initiative, the documents that show how its text changed (CHANGE_RULE) and the written
 * contributions its committees received (CONTRIBUTION_RULE). A file in which "Texto final" or "Proposta de alteração" never
 * appears has changed shape: stop.
 */
export function lawDocuments(initiatives, codes) {
  const changes = new Map(), contributions = new Map(), seen = new Set(), typesSeen = new Set();
  const push = (map, id, v) => { if (!map.has(id)) map.set(id, []); map.get(id).push(v); };
  for (const i of initiatives ?? []) {
    const id = String(i.IniId);
    for (const e of i.IniEventos ?? []) for (const c of e.Comissao ?? []) for (const d of c.Documentos ?? []) {
      const url = text(d.URL), title = text(d.TituloDocumento), kind = CHANGE_TYPES[text(d.TipoDocumento)];
      if (kind) typesSeen.add(kind);
      if (!url || (!kind && !CONTRIBUTION.test(title))) continue;
      const key = `${id}|${url}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const date = iso(d.DataDocumento);
      if (kind) push(changes, id, { kind, title, date, url, ...(kind === 'alteracao' ? { parties: partiesInTitle(title, codes) } : {}) });
      else push(contributions, id, { title, date, url, ...(SPONTANEOUS.test(title) ? { spontaneous: true } : {}) });
    }
  }
  if (!typesSeen.has('final') || !typesSeen.has('alteracao')) {
    throw new Error('Iniciativas: no "Texto final" or "Proposta de alteração" document at all — the format may have changed.');
  }
  const byDate = list => list.sort((a, b) => (a.date ?? '').localeCompare(b.date ?? '') || a.title.localeCompare(b.title, 'pt'));
  for (const m of [changes, contributions]) for (const list of m.values()) byDate(list);
  return { changes, contributions };
}

/**
 * The plenary votes of each initiative in the deciding phases (LAW_VOTE_RULE), read by `parseLine` (vote-line.mjs). A line with a
 * token the rule cannot read is left out and listed in `unreadable`, never guessed.
 */
export function lawVotes(initiatives, codes, parseLine) {
  const votes = new Map(), unreadable = [], phases = new Set(VOTE_PHASES);
  for (const i of initiatives ?? []) {
    const id = String(i.IniId), list = [];
    for (const e of i.IniEventos ?? []) {
      const phase = text(e.Fase);
      if (!phases.has(phase)) continue;
      for (const v of e.Votacao ?? []) {
        const vid = String(v.id ?? '').trim(), unanimous = text(v.unanime).toLowerCase() === 'unanime';
        let positions = null;
        if (v.detalhe) {
          const p = parseLine(v.detalhe, codes);
          if (p.unknown.length) { unreadable.push({ kind: 'votacao', id: vid || null, why: `siglas não lidas: ${p.unknown.join(', ')}` }); continue; }
          positions = Object.fromEntries(Object.entries(p.positions).filter(([, x]) => x !== null));
        }
        if (!positions && !unanimous) continue; // no line and not unanimous: nothing to show
        list.push({ id: vid, phase, date: iso(v.data) ?? iso(e.DataFase), result: text(v.resultado) || null,
          ...(unanimous ? { unanimous: true } : {}), ...(positions ? { positions } : {}) });
      }
    }
    if (list.length) votes.set(id, list.sort((a, b) => (a.date ?? '').localeCompare(b.date ?? '')));
  }
  return { votes, unreadable };
}

/** The order in which a diploma stands for its initiative when several cite it (DIPLOMA_RULE). */
const DIPLOMA_ORDER = ['Lei Orgânica', 'Lei', 'Resolução da Assembleia da República', 'Resolução', 'Deliberação'];
const diplomaRank = e => (e.date ? 0 : 100) + (DIPLOMA_ORDER.includes(e.type) ? DIPLOMA_ORDER.indexOf(e.type) : DIPLOMA_ORDER.length);

/** Diplomas aprovados → IniId → { type, number, date, url } (DIPLOMA_RULE). An empty file has changed shape: stop. */
export function diplomasByInitiative(list) {
  if (!Array.isArray(list) || !list.length) throw new Error('Diplomas Aprovados is empty — the format may have changed.');
  const out = new Map();
  for (const d of list) {
    const type = text(d.Tipo), n = text(String(d.Numero ?? '')), n2 = text(String(d.Numero2 ?? '')), year = text(String(d.AnoCivil ?? ''));
    if (!type || !n) continue;
    const pub = (d.Publicacao ?? []).find(p => /^DR I/i.test(text(p.pubTipo)) && iso(p.pubdt));
    const entry = { type, number: `${n}${n2 ? `-${n2}` : ''}${year ? `/${year}` : ''}`, ...(pub ? { date: iso(pub.pubdt), url: text(pub.URLDiario) || null } : {}) };
    for (const ini of d.Iniciativas ?? []) {
      const id = String(ini.IniId ?? '').trim();
      if (id && (!out.has(id) || diplomaRank(entry) < diplomaRank(out.get(id)))) out.set(id, entry);
    }
  }
  return out;
}

/**
 * Where every initiative of the legislature stands, hearing record or not: the denominator of the Leis and Em discussão tiles
 * (those screens list only initiatives with a record of who was heard, so on their own they read as "all of them").
 * Published ones are counted as the diplomas they became, each once, laws apart from the Assembly's resolutions (as diplomasOf
 * does on the screen); an initiative with no diploma yet counts as itself. `onItsWay` = no end yet.
 * @param stage stageOf from stages.mjs
 * @param diplomas the map diplomasByInitiative returned
 */
export function standingCounts(initiatives, legislature, stage, diplomas) {
  const diploma = new Set(), resolution = new Set();
  let onItsWay = 0, total = 0;
  for (const i of initiatives) {
    if (legislature && text(i.IniLeg) !== legislature) continue;
    total++;
    const end = stage(i).end;
    if (!end) onItsWay++;
    if (end !== 'publicada') continue;
    const id = String(i.IniId), d = diplomas.get(id);
    const key = d ? `${d.type} ${d.number}` : `ini:${id}`;
    diploma.add(key);
    if (d ? /^Resolu/.test(d.type) : /Resolu/.test(text(i.IniDescTipo))) resolution.add(key);
  }
  return { initiatives: total, laws: diploma.size - resolution.size, resolutions: resolution.size, onItsWay };
}

/** The open-data pages of Parliament's catalogue on 27 Oct 2026. Anything else is new. */
export const KNOWN_AR_DATASETS = [
  'DABoletimInformativo', 'DAatividades', 'DAatividadeDeputado', 'DAComposicaoOrgaos', 'DACooperacaoParlamentar', 'DADelegacoesEventuais',
  'DADelegacoesPermanentes', 'DAdar', 'DADiplomasAprovados', 'DAGPA', 'DAInformacaoBase', 'DAIniciativas', 'DAIntervencoes', 'DAOE',
  'DAPeticoes', 'DAPerguntasRequerimentos', 'DARegistoBiografico', 'DAReunioesVisitas'
];
/** The catalogue page → { pages, unknown }. Fewer than 10 datasets listed means the page is not the catalogue any more: stop. */
export function catalogueCheck(html, known = KNOWN_AR_DATASETS) {
  const pages = [...new Set([...String(html).matchAll(/\/Cidadania\/Paginas\/(DA[A-Za-z0-9]+)\.aspx/g)].map(m => m[1]))];
  if (pages.length < 10) throw new Error(`Dados Abertos: only ${pages.length} datasets listed — the page may have changed.`);
  const lower = new Set(known.map(k => k.toLowerCase()));
  return { pages: pages.sort(), unknown: pages.filter(p => !lower.has(p.toLowerCase())).sort() };
}
