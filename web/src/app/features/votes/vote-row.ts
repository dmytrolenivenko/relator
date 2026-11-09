import { Vote } from '../../core/models/vote.models';
import { ListRow, listStage } from '../../shared/list-row/list-row';
import { shortNames } from '../party/initiative-authors';

/** One first-reading vote as a row of the lists (vp-list-row): the verdict is its state, where its initiative is now sits beside the id. */
export function voteRow(v: Vote): ListRow {
  const result = v.result.value;
  return {
    key: v.id, link: ['/votacao', v.id], official: v.links.official,
    type: v.type.value, number: v.number, idExtra: null, title: v.title.value,
    committee: v.theme.name, ended: !!v.stage?.end,
    end: v.stage?.end ?? null, stage: listStage(v.stage), state: { label: result ?? 'Sem resultado', tone: result === 'Aprovado' ? 'ok' : result === 'Rejeitado' ? 'no' : '' },
    stageNote: v.stage?.label ?? null, date: v.dates.generalidade, flag: null,
    num: { kind: 'vote', vote: v }, iniId: v.iniId,
    // The official notes, the dissent and any contradiction of the source stay on the vote's own page.
    fact: null, authors: v.authors.names.length ? shortNames(v.authors.names) : null,
    lastDate: v.stage?.date ?? null, vote: v
  };
}
