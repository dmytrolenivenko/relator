import { ListRow, kindId, listStage } from '../../shared/list-row/list-row';
import { Law } from './laws';
import { dayMonth, nf, todayIso } from './influencia.util';
import { shortNames } from '../party/initiative-authors';

/** What was heard on a law, counted, in one line (the fact line of its row when there is no AI summary). */
export function lawParts(l: Law): string {
  const p: string[] = [];
  if (l.asked) p.push(l.got ? `${nf(l.got)} de ${nf(l.asked)} pareceres` : `${nf(l.asked)} ${l.asked === 1 ? 'pedido' : 'pedidos'}, nenhum parecer registado`);
  if (l.hearings) p.push(`${nf(l.hearings)} ${l.hearings === 1 ? 'audição' : 'audições'}`);
  if (l.audiences) p.push(`${nf(l.audiences)} ${l.audiences === 1 ? 'audiência' : 'audiências'}`);
  if (l.contributions) p.push(`${nf(l.contributions)} ${l.contributions === 1 ? 'contributo' : 'contributos'}`);
  if (l.amendments) p.push(`${nf(l.amendments)} ${l.amendments === 1 ? 'proposta de alteração' : 'propostas de alteração'}`);
  if (l.consultation && !p.length) p.push('consulta pública');
  return p.join(' · ');
}

/** Whole days from today to an ISO day (0 = today or past). */
function daysUntil(iso: string): number {
  const ms = Date.parse(iso.slice(0, 10) + 'T00:00:00Z') - Date.parse(todayIso() + 'T00:00:00Z');
  return Math.max(0, Math.round(ms / 86_400_000));
}

/**
 * One law as a row of Leis / Em discussão (vp-list-row): published ones say when, the others say where they are. While a consultation
 * is open the number is the days left to take part (Em discussão); otherwise it is how many were heard.
 */
export function lawRow(l: Law, published: boolean): ListRow {
  const kind = /^(.*) (\S+)$/.exec(l.kind);
  const c = l.consultation, open = !published && !!c && c.state !== 'Terminada' && !l.stage?.end;
  const d = l.diploma;
  const idExtra = d ? `${d.type.replace(' da Assembleia da República', ' da AR')} ${d.number}` : null;
  const flag = open ? (c!.state === 'Aberta' && c!.to ? `Consulta até ${dayMonth(c!.to)}` : c!.state === 'Aberta' ? 'Consulta aberta' : 'Consulta a abrir') : null;
  const stage = listStage(l.stage);
  return {
    key: l.id, link: ['/iniciativa', l.id],
    official: l.url ? [{ href: l.url, label: 'Página oficial' }] : [],
    date: published ? d?.date ?? l.stage?.date ?? null : l.stage?.date ?? l.last,
    kicker: { ...kindId(kind?.[1] ?? l.kind, kind?.[2] ?? ''), parts: [idExtra, published ? null : l.stage?.label].filter((x): x is string => !!x), flag },
    title: l.title, more: 0, sub: null,
    label: { kind: 'theme', committee: l.committees[0] ?? null, ended: !!l.stage?.end },
    num: open && c!.state === 'Aberta' && c!.to ? { kind: 'days', n: daysUntil(c!.to) } : { kind: 'count', n: l.heard, one: 'ouvido', many: 'ouvidos' },
    open: {
      kind: 'initiative', iniId: l.id, stage, end: l.stage?.end ?? null,
      fact: lawParts(l) || null,
      committee: l.committees[0] ?? null, ended: !!l.stage?.end,
      authors: l.authors.length ? shortNames(l.authors) : null,
      lastDate: l.stage?.date ?? l.last ?? null, vote: null
    }
  };
}
