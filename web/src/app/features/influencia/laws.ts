import { InfluenceFile, InitiativeStage, LawDiploma } from '../../core/models/influence.models';
import { fold } from '../../core/util/text';

export type ConsultationState = 'Aberta' | 'A abrir' | 'Terminada';

/** One law with what the committees asked and heard on it: the row of /leis and the head of its footprint. */
export interface Law {
  id: string;
  /** "Projeto de Lei 709/XVII". */
  kind: string;
  title: string;
  /** The official page of the initiative. */
  url: string;
  /** Who proposed it (the file's groups, else the other author); empty in files made before it was kept. */
  authors: string[];
  asked: number;
  got: number;
  hearings: number;
  audiences: number;
  /** Written contributions received by its committees (CONTRIBUTION_RULE). */
  contributions: number;
  /** Amendments and substitute texts filed in committee (CHANGE_RULE): proposals to change it, not proof that it changed. */
  amendments: number;
  /** The law it became (DIPLOMA_RULE). */
  diploma: LawDiploma | null;
  /** Everyone heard: opinions received + written contributions + hearings + audiences. The bar of /leis. */
  heard: number;
  consultation: { state: ConsultationState; from: string | null; to: string | null } | null;
  committees: string[];
  /** Where it is: published, still on its way, or stopped (STAGE_RULE). */
  stage: InitiativeStage | null;
  /** The newest date among its records: the default order. */
  last: string;
  /** Title, number and every name in its records, folded once, for the search. */
  hay: string;
}

/**
 * Published in the Diário da República (or the Assembly's, for a resolution). Published is not the same as in force (a law may
 * start later), so the screens say "publicada", never "em vigor"; the name is historic.
 */
export const inForce = (l: { stage: InitiativeStage | null }): boolean => l.stage?.end === 'publicada';

/** The diploma a published initiative became, as one key: several initiatives can become the same law ("Lei 62/2026"). */
export const diplomaKey = (l: Pick<Law, 'id' | 'diploma'>): string => l.diploma ? `${l.diploma.type} ${l.diploma.number}` : `ini:${l.id}`;
/** A resolution of the Assembly (a recommendation, not a law): by its diploma, else by the kind of initiative. */
export const isResolution = (l: Pick<Law, 'kind' | 'diploma'>): boolean => l.diploma ? /^Resolu/.test(l.diploma.type) : /Resolu/.test(l.kind);
/**
 * Published initiatives counted as the diplomas they became, each once: laws (Lei, Lei Orgânica) apart from the Assembly's
 * resolutions. `first` holds each diploma's first initiative in the order given, so a theme count takes its committee once.
 */
export function diplomasOf(laws: Law[]): { laws: number; resolutions: number; first: Law[] } {
  const seen = new Map<string, Law>();
  for (const l of laws) if (inForce(l) && !seen.has(diplomaKey(l))) seen.set(diplomaKey(l), l);
  const first = [...seen.values()], resolutions = first.filter(isResolution).length;
  return { laws: first.length - resolutions, resolutions, first };
}
/** "68 leis e 1 resolução": what a set of published initiatives became, in words (no resolution, no second part). */
export function diplomaWords(d: { laws: number; resolutions: number }, nf: (n: number) => string): string {
  const laws = `${nf(d.laws)} ${d.laws === 1 ? 'lei' : 'leis'}`;
  return d.resolutions ? `${laws} e ${nf(d.resolutions)} ${d.resolutions === 1 ? 'resolução' : 'resoluções'}` : laws;
}
/** The card a law belongs to: Leis once it is published, Em discussão otherwise. */
export const lawPath = (stage: InitiativeStage | null | undefined): string => stage?.end === 'publicada' ? '/leis' : '/em-discussao';

/** Open, about to open or closed, by the viewer's own date (CONSULTATION_RULE). */
export const consultationState = (from: string | null, to: string | null, today: string): ConsultationState =>
  from && today < from ? 'A abrir' : to && today > to ? 'Terminada' : 'Aberta';

/**
 * The laws of the Influência file, turned round from its five lists: for each initiative, the opinions its committees asked
 * for and received, the hearings and audiences whose record cites it (by id), and its public consultation. Joins are the
 * file's own ids, never names. An initiative with no dated record does not appear.
 */
export function lawsOf(f: InfluenceFile, today: string): Law[] {
  const by = new Map<string, Law & { names: string[] }>();
  const law = (id: string) => {
    const ini = f.initiatives[id];
    if (!ini) return null;
    let l = by.get(id);
    if (!l) by.set(id, l = { id, kind: `${ini.type} ${ini.number}`, title: ini.title, url: ini.url, authors: ini.authors ?? [], asked: 0, got: 0, hearings: 0, audiences: 0, heard: 0,
      consultation: null, committees: [], last: '', hay: '', names: [], stage: ini.stage ?? null,
      contributions: 0, amendments: 0, diploma: f.outcome?.[id]?.diploma ?? null });
    return l;
  };
  const seen = (l: Law, d: string | null | undefined) => { if (d && d > l.last) l.last = d; };
  const committee = (l: Law, c: string | null) => { if (c && !l.committees.includes(c)) l.committees.push(c); };

  for (const o of f.opinions) {
    const l = law(o.ini); if (!l) continue;
    l.asked += o.asked.length; l.got += o.got.length;
    committee(l, o.committee);
    for (const e of [...o.asked, ...o.got]) { seen(l, e.date); l.names.push(e.who); }
  }
  for (const [rows, key] of [[f.audicoes, 'hearings'], [f.audiencias, 'audiences']] as const) {
    for (const r of rows) for (const id of r.ini) {
      const l = law(id); if (!l) continue;
      l[key]++; seen(l, r.date); l.names.push(...r.who);
      committee(l, r.c ? f.committees[r.c] ?? null : null);
    }
  }
  for (const c of f.consultations) {
    const l = law(c.ini); if (!l) continue;
    l.consultation = { state: consultationState(c.from, c.to, today), from: c.from, to: c.to };
    committee(l, c.committee);
    seen(l, c.from);
  }
  for (const [id, o] of Object.entries(f.outcome ?? {})) {
    if (!o.contributions?.length && !o.changes?.length) continue;
    const l = by.get(id) ?? (o.contributions?.length ? law(id) : null);
    if (!l) continue;
    l.contributions = o.contributions?.length ?? 0;
    l.amendments = (o.changes ?? []).filter(c => c.kind === 'alteracao' || c.kind === 'substituicao').length;
    for (const c of o.contributions ?? []) { seen(l, c.date); l.names.push(c.title); }
  }
  return [...by.values()].filter(l => l.last).map(({ names, ...l }) => ({
    ...l, heard: l.got + l.contributions + l.hearings + l.audiences, hay: fold(`${l.kind} ${l.diploma ? `${l.diploma.type} ${l.diploma.number}` : ''} ${l.title} ${names.join(' ')}`)
  })).sort((a, b) => b.last.localeCompare(a.last) || a.id.localeCompare(b.id));
}
