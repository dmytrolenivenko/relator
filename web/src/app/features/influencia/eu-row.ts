import { EuRegistrant } from '../../core/models/influence.models';
import { ListRow, ListRowFact } from '../../shared/list-row/list-row';
import { cutWords, euPt, euUrl, moneyShort, moneyText, ptDate } from './influencia.util';

/** The address of one organisation's own page. */
export const orgLink = (id: string): string[] => ['/organizacao', id];

/** "0.75" → "0,75". */
const dec = (n: number): string => n.toLocaleString('pt-PT', { maximumFractionDigits: 2 });

/** The organisation's own site, only when the register gives a full web address (never completed by us). */
export const orgSite = (web: string | null): string | null => web && /^https?:\/\//i.test(web) ? web : null;

/** "2025-01-01 a 2025-12-31" as the register states the financial year, in day-month-year. */
const yearText = (r: EuRegistrant): string | null => r.year?.from && r.year?.to ? `${ptDate(r.year.from)} a ${ptDate(r.year.to)}` : null;

/**
 * One organisation of the EU Transparency Register as a row of Registo UE (vp-list-row). The number is the costs the organisation
 * declares, else its budget, its revenue, or its people: whatever it states first, never a rate (R16). What it writes itself stays word
 * for word; the register's fixed vocabulary is shown in the register's Portuguese (euPt).
 */
export function euRow(r: EuRegistrant): ListRow {
  const site = orgSite(r.web);
  const costs = moneyShort(r.costs), budget = moneyShort(r.budget), revenue = moneyShort(r.revenue);
  const people = (): string | null => r.people != null ? `${dec(r.people)}${r.fte != null ? ` (${dec(r.fte)} a tempo inteiro)` : ''}` : null;
  const facts: ListRowFact[] = [
    ...(moneyText(r.costs) ? [{ label: 'Custos de representação', value: moneyText(r.costs)! }] : []),
    ...(moneyText(r.revenue) ? [{ label: 'Receitas anuais', value: moneyText(r.revenue)! }] : []),
    ...(moneyText(r.budget) ? [{ label: 'Orçamento total', value: moneyText(r.budget)! }] : []),
    ...(people() ? [{ label: 'Pessoas envolvidas', value: people()! }] : []),
    ...(r.ep ? [{ label: 'Acessos ao Parlamento Europeu', value: String(r.ep) }] : []),
    ...(yearText(r) ? [{ label: 'Ano declarado', value: yearText(r)! }] : []),
    ...(r.updated ? [{ label: 'Atualizada a', value: ptDate(r.updated) }] : [])
  ].slice(0, 6);
  return {
    key: r.id, link: orgLink(r.id),
    official: [{ href: euUrl(r.id), label: 'Página no registo' }, ...(site ? [{ href: site, label: 'Sítio da organização' }] : [])],
    date: r.registered,
    kicker: { id: `N.º ${r.id}`, idTitle: null, parts: r.form ? [cutWords(r.form, 60)] : [], flag: null },
    title: r.name, more: 0,
    sub: r.acronym && r.acronym !== r.name ? r.acronym : null,
    label: { kind: 'org', category: r.category },
    num: costs ? { kind: 'money', text: costs, label: 'custos de representação' }
      : budget ? { kind: 'money', text: budget, label: 'orçamento total' }
      : revenue ? { kind: 'money', text: revenue, label: 'receitas anuais' }
      : r.people != null ? { kind: 'people', n: r.people, fte: r.fte }
      : { kind: 'money', text: '—', label: 'sem valores declarados' },
    open: { kind: 'org', text: r.represents ? euPt(r.represents) : null, tags: r.interests.map(euPt), facts }
  };
}
