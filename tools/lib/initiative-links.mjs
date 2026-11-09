/**
 * initiative-links.mjs — relator.pt
 *
 * Two lists the Iniciativas file carries on each initiative and the site shows on its page, next to the Percurso:
 *   - its rapporteurs (IniEventos[].Comissao[].Relatores[]): the deputy each committee named to write its report;
 *   - the initiatives debated together with it (IniEventos[].IniciativasConjuntas[]).
 * Both are read as the file writes them, joined only by official ids: a rapporteur's `id` is the deputy's official id
 * (DepCadId, the id of the deputy pages), a joint initiative's `id` is its IniId. A name is never matched.
 */

const clean = s => String(s ?? '').replace(/\s+/g, ' ').trim();

/**
 * The rapporteurs of one initiative, in file order, once per deputy and committee.
 * @returns [{ id, name, party, committee }] — id: official deputy id (null when the file has none); committee: Comissao[].Nome.
 */
export function rapporteursOf(ini) {
  const seen = new Set();
  const out = [];
  for (const e of ini.IniEventos || []) for (const c of e.Comissao || []) for (const r of c.Relatores || []) {
    const name = clean(r.nome);
    if (!name) continue;
    const committee = clean(c.Nome) || null;
    const id = r.id == null || r.id === '' ? null : String(r.id);
    const key = JSON.stringify([id ?? name, committee]);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ id, name, party: clean(r.gp) || null, committee });
  }
  return out;
}

export const RAPPORTEUR_RULE =
  'Relator = cada deputado da lista Relatores de uma comissão da iniciativa (IniEventos[].Comissao[].Relatores[]: nome, gp), ' +
  'com o nome e o grupo parlamentar como o ficheiro os escreve, uma vez por deputado e comissão, pela ordem do ficheiro. ' +
  'O nome abre a página do deputado só quando o identificador oficial do ficheiro (Relatores[].id) é o de um deputado com página neste site; ' +
  'nunca pelo nome.';

/**
 * The initiatives debated together with one initiative, in official order (phases in file order, each phase's list in its
 * order), once per IniId; the initiative itself is never listed.
 * @returns [{ id, author, type, number, title }] — as the file writes them (autor, descTipo, nr/leg, titulo).
 */
export function jointOf(ini) {
  const self = String(ini.IniId);
  const seen = new Set();
  const out = [];
  for (const e of ini.IniEventos || []) for (const j of e.IniciativasConjuntas || []) {
    if (j.id == null || j.id === '') continue;
    const id = String(j.id);
    if (id === self || seen.has(id)) continue;
    seen.add(id);
    out.push({
      id, author: clean(j.autor) || null, type: clean(j.descTipo) || null,
      number: j.nr ? `${clean(j.nr)}${j.leg ? `/${clean(j.leg)}` : ''}` : null,
      title: String(j.titulo ?? '').trim() || null
    });
  }
  return out;
}

export const JOINT_RULE =
  'Discutida em conjunto com = as iniciativas da lista IniciativasConjuntas de cada fase da iniciativa (IniEventos[].IniciativasConjuntas[]), ' +
  'pela ordem do ficheiro (fases pela ordem do ficheiro, cada lista pela sua ordem), uma vez por identificador oficial (id). ' +
  'Autor (autor), tipo (descTipo), número (nr/leg) e título (titulo) como o ficheiro os escreve. ' +
  'Onde está cada uma: a etapa da sua própria página, pela regra do percurso; abre a página dela neste site quando o identificador oficial é o de uma iniciativa publicada aqui.';
