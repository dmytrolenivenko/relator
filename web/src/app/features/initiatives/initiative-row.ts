import { Initiative } from '../../core/models/activity.models';
import { authorShort } from '../party/initiative-authors';
import { ptDateIn } from '../votes/vote-receipts';
import { ListRow, listStage, stageTone } from '../../shared/list-row/list-row';

/** One initiative as a row of the lists (vp-list-row). `committee`: its competent committee's name (the file carries only the id). */
export function initiativeRow(i: Initiative, committee: string | null): ListRow {
  return {
    key: i.iniId, link: ['/iniciativa', i.iniId], official: i.url,
    type: i.type, number: i.number, idExtra: null, title: i.title,
    committee, ended: !!i.stage?.end,
    end: i.stage?.end ?? null, stage: listStage(i.stage), state: { label: i.stage?.label ?? (i.status ? i.status.replace(/\s*\(\d{4}-\d{2}-\d{2}\)$/, '') : 'Sem fase'), tone: stageTone(i.stage?.end) },
    stageNote: null, date: i.stage?.date ?? i.entrada, flag: null,
    num: { kind: 'step', stage: listStage(i.stage) }, iniId: i.iniId,
    fact: i.status ? `Última fase: ${ptDateIn(i.status)}` : null,
    authors: i.authors.groups.length || i.authors.other || i.authors.committee || i.authors.deputies.length ? authorShort(i.authors) : null,
    lastDate: i.stage?.date ?? null, vote: null
  };
}
