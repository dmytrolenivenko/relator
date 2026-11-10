import { Vote } from '../../core/models/vote.models';
import { ListRow, kindId, listStage } from '../../shared/list-row/list-row';
import { shortNames } from '../party/initiative-authors';

/** One first-reading vote as a row of the lists (vp-list-row): the verdict is its number, where its initiative is now sits beside the id. */
export function voteRow(v: Vote): ListRow {
  const result = v.result.value;
  return {
    key: v.id, link: ['/votacao', v.id],
    official: v.links.official ? [{ href: v.links.official, label: 'Página oficial' }] : [],
    date: v.dates.generalidade,
    kicker: { ...kindId(v.type.value, v.number), parts: v.stage?.label ? [v.stage.label] : [], flag: null },
    title: v.title.value, more: 0, sub: null,
    label: { kind: 'theme', committee: v.theme.name, ended: !!v.stage?.end },
    num: { kind: 'vote', vote: v, tone: result === 'Aprovado' ? 'ok' : result === 'Rejeitado' ? 'no' : '', label: result ?? 'Sem resultado' },
    open: {
      kind: 'initiative', iniId: v.iniId, stage: listStage(v.stage), end: v.stage?.end ?? null,
      // The official notes, the dissent and any contradiction of the source stay on the vote's own page.
      fact: null,
      committee: v.theme.name, ended: !!v.stage?.end,
      authors: v.authors.names.length ? shortNames(v.authors.names) : null,
      lastDate: v.stage?.date ?? null, vote: v
    }
  };
}
