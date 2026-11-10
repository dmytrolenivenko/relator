import { Initiative } from '../../core/models/activity.models';
import { authorShort } from '../party/initiative-authors';
import { ptDateIn } from '../votes/vote-receipts';
import { ListRow, kindId, listStage } from '../../shared/list-row/list-row';

/** One initiative as a row of the lists (vp-list-row). `committee`: its competent committee's name (the file carries only the id). */
export function initiativeRow(i: Initiative, committee: string | null): ListRow {
  const state = i.stage?.label ?? (i.status ? i.status.replace(/\s*\(\d{4}-\d{2}-\d{2}\)$/, '') : 'Sem fase');
  return {
    key: i.iniId, link: ['/iniciativa', i.iniId],
    official: i.url ? [{ href: i.url, label: 'Página oficial' }] : [],
    date: i.stage?.date ?? i.entrada,
    kicker: { ...kindId(i.type, i.number), parts: [state], flag: null },
    title: i.title, more: 0, sub: null,
    label: { kind: 'theme', committee, ended: !!i.stage?.end },
    num: { kind: 'step', stage: listStage(i.stage) },
    open: {
      kind: 'initiative', iniId: i.iniId, stage: listStage(i.stage), end: i.stage?.end ?? null,
      fact: i.status ? `Última fase: ${ptDateIn(i.status)}` : null,
      committee, ended: !!i.stage?.end,
      authors: i.authors.groups.length || i.authors.other || i.authors.committee || i.authors.deputies.length ? authorShort(i.authors) : null,
      lastDate: i.stage?.date ?? null, vote: null
    }
  };
}
