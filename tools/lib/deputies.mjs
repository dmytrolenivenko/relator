/**
 * Deputies (F6.1, F6.2): every current deputy, joined to the official biography by cadastre id.
 *
 * Built in the same run as parties.json, from the same Informação Base download, so the
 * party page and the deputy pages never list different people.
 *
 * Only copying. No field is grouped, translated or summarised. Coded fields without a
 * legend in the file (HabTipoId, HabEstado) are left out rather than guessed.
 */

import { fact } from './official.mjs';

export const BIO_PAGE = 'https://www.parlamento.pt/DeputadoGP/Paginas/Biografia.aspx?BID=';

/** Trim and collapse the trailing spaces the file leaves on names; line breaks inside a text are kept. */
const clean = s => (typeof s === 'string' ? s.replace(/[ \t]+$/gm, '').trim() : s) || null;

/** The file's lists come with an order field; sort by it, then by id so equal orders stay stable. */
const ordered = (list, order, id) => [...(list || [])].sort((a, b) => (a[order] ?? 0) - (b[order] ?? 0) || a[id] - b[id]);

/** A list of texts, copied word for word; null when the source has none. */
function texts(list, field, src, rule) {
  const values = list.map(x => clean(x[field])).filter(Boolean);
  return values.length ? fact(values, 'ar-bio', src, rule) : null;
}

function committees(list, legislature) {
  return (list || [])
    .filter(c => c.legDes === legislature)
    .map(c => ({
      name: clean(c.orgDes),
      sigla: clean(c.orgSigla),
      membership: clean(c.timDes),
      roles: (c.cargoDes || []).map(r => clean(r.tiaDes)).filter(r => r && !NO_LEGEND_ROLES.has(r))
    }));
}

// Codes the file uses as a role with no legend of its own (rule 9: not shown until the source gives one).
const NO_LEGEND_ROLES = new Set(['CGP', 'Vice-CGP']);

function biography(b, legislature) {
  const roles = ordered(b.CadCargosFuncoes, 'FunOrdem', 'FunId');
  const act = b.CadActividadeOrgaos || {};
  const organs = (key, field) => {
    const list = committees(act[key], legislature);
    return list.length ? fact(list, 'ar-bio', `CadActividadeOrgaos.${key}[]`,
      `Órgãos da legislatura ${legislature} (legDes = "${legislature}"). Nome (${field}), tipo de membro (timDes) e cargo (cargoDes[].tiaDes) copiados sem alterações (só espaços no início e no fim retirados); os cargos com código sem legenda no ficheiro (CGP, Vice-CGP) não são mostrados.`) : null;
  };

  return {
    fullName: fact(clean(b.CadNomeCompleto), 'ar-bio', 'CadNomeCompleto'),
    birthDate: b.CadDtNascimento ? fact(b.CadDtNascimento, 'ar-bio', 'CadDtNascimento') : null,
    sex: b.CadSexo ? fact(b.CadSexo, 'ar-bio', 'CadSexo', 'Valor do ficheiro, sem alterações. A página oficial de biografia não mostra este campo.') : null,
    profession: clean(b.CadProfissao) ? fact(clean(b.CadProfissao), 'ar-bio', 'CadProfissao') : null,
    education: texts(b.CadHabilitacoes || [], 'HabDes', 'CadHabilitacoes[].HabDes',
      'Só o texto (HabDes). O nível (HabTipoId) e o estado (HabEstado) vêm em códigos sem legenda no ficheiro, por isso não são mostrados; a página oficial de biografia mostra-os por extenso.'),
    currentRoles: texts(roles.filter(r => r.FunAntiga === 'N'), 'FunDes', 'CadCargosFuncoes[].FunDes',
      'Entradas com FunAntiga = "N", pela ordem do ficheiro (FunOrdem). A página oficial de biografia mostra-as em "Cargos que desempenha".'),
    pastRoles: texts(roles.filter(r => r.FunAntiga === 'S'), 'FunDes', 'CadCargosFuncoes[].FunDes',
      'Entradas com FunAntiga = "S", pela ordem do ficheiro (FunOrdem). A página oficial de biografia mostra-as em "Cargos exercidos".'),
    titles: texts(ordered(b.CadTitulos, 'TitOrdem', 'TitId'), 'TitDes', 'CadTitulos[].TitDes', 'Pela ordem do ficheiro (TitOrdem).'),
    decorations: texts(ordered(b.CadCondecoracoes, 'CodOrdem', 'CodId'), 'CodDes', 'CadCondecoracoes[].CodDes', 'Pela ordem do ficheiro (CodOrdem).'),
    works: texts(ordered(b.CadObrasPublicadas, 'PubOrdem', 'PubId'), 'PubDes', 'CadObrasPublicadas[].PubDes', 'Pela ordem do ficheiro (PubOrdem).'),
    committees: organs('actividadeCom', 'orgDes'),
    subcommittees: organs('actividadeSCom', 'orgDes'),
    workingGroups: organs('actividadeGT', 'orgDes'),
    legislatures: (b.CadDeputadoLegis || []).length
      ? fact(b.CadDeputadoLegis.map(l => ({
          legislature: clean(l.LegDes), district: clean(l.CeDes),
          group: clean(l.GpSigla), party: clean(l.ParSigla), note: clean(l.IndDes)
        })), 'ar-bio', 'CadDeputadoLegis[]',
        'Uma linha por entrada do ficheiro, pela ordem do ficheiro: legislatura (LegDes), círculo (CeDes), sigla GP (GpSigla), partido (ParSigla) e nota (IndDes), sem alterações (só espaços no fim de cada linha retirados).')
      : null
  };
}

/**
 * @param deputies  current seat holders, as parties.mjs selected them ({ id, name, district, party, status })
 * @param bios      the Registo Biográfico file (an object keyed "0", "1", … or an array)
 */
export function buildDeputies({ deputies, bios, legislature }) {
  const byId = new Map(Object.values(bios).map(b => [String(b.CadId), b]));

  const out = deputies.map(d => {
    const b = byId.get(d.id);
    return {
      id: d.id,
      name: fact(d.name, 'ar-base', 'Deputados[].DepNomeParlamentar'),
      party: fact(d.party, 'ar-base', 'Deputados[].DepGP[].gpSigla', 'Última sigla da lista DepGP do deputado.'),
      district: fact(d.district, 'ar-base', 'Deputados[].DepCPDes'),
      status: fact(d.status, 'ar-base', 'Deputados[].DepSituacao[].sioDes', 'Situação em vigor na data de geração (a atual).'),
      bio: b ? biography(b, legislature) : null
    };
  });

  const missing = out.filter(d => !d.bio);
  // A few missing biographies can be a publishing delay; many means the join or the format changed.
  if (missing.length > deputies.length * 0.02) {
    throw new Error(`Registo Biográfico: ${missing.length} of ${deputies.length} deputies have no biography (CadId = DepCadId)`);
  }
  return { deputies: out, missing: missing.map(d => d.name.value) };
}
