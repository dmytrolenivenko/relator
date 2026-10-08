import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { FLAGS, FlagCode, FlagGroup } from './flags/flag-catalog';

/** One flag, as tools/run.mjs gathers them into public/data/flags.json. */
export interface DataFlag {
  kind: FlagCode;
  /** The previous value and the day of the official file version it came from. */
  was?: number;
  now?: number;
  wasDate?: string | null;
  party?: string;
  /** vote-gone, vote-changed */
  id?: string;
  vote?: string;
  date?: string | null;
  wasResult?: string | null;
  nowResult?: string | null;
  /** deputy */
  name?: string;
  list?: string;
  /** final-results-differ */
  initiative?: string;
  url?: string;
  law?: boolean;
  results?: string;
}

/** The deputy page tile names (features/deputy/deputy-activity.ts), for the notice. */
const LIST_LABEL: Record<string, string> = {
  initiatives: 'Autoria de iniciativas', speeches: 'Intervenções em plenário', questions: 'Perguntas e requerimentos',
  rapporteur: 'Relatórios', hearings: 'Audições e audiências', votos: 'Votos e outras atividades', trips: 'Deslocações'
};

/**
 * public/data/flags.json exists only when the last run published values that changed much more than usual
 * against the previous version of the official files. Absent (404) → nothing to say.
 */
@Injectable({ providedIn: 'root' })
export class FlagsService {
  readonly items = signal<DataFlag[]>([]);
  /** Everything except deputies, one line each, by notice group (catalogue order of the groups). */
  general(group: FlagGroup): DataFlag[] {
    return this.items().filter(f => f.kind !== 'deputy' && FLAGS[f.kind]?.group === group);
  }
  /** The notice groups that have something to say; deputies are in "changed". */
  readonly groups = computed(() => {
    const has = new Set(this.items().map(f => FLAGS[f.kind]?.group).filter(Boolean));
    return (['changed', 'contradicts'] as FlagGroup[]).filter(g => has.has(g));
  });
  /** Deputies with a flagged count, once each (a deputy can have two lists flagged). */
  readonly deputies = computed(() => {
    const seen = new Map<string, string>();
    for (const f of this.items()) if (f.kind === 'deputy' && f.id && !seen.has(f.id)) seen.set(f.id, f.name ?? f.id);
    return [...seen].map(([id, name]) => ({ id, name }));
  });

  /** Deputy flags by list: which activity lists dropped, and for how many deputies (labels as on the deputy page tiles). */
  readonly deputyLists = computed(() => {
    const by = new Map<string, Set<string>>();
    for (const f of this.items()) if (f.kind === 'deputy' && f.list && f.id) (by.get(f.list) ?? by.set(f.list, new Set()).get(f.list)!).add(f.id);
    return [...by].map(([list, ids]) => ({ label: LIST_LABEL[list] ?? list, n: ids.size }));
  });

  constructor() {
    inject(HttpClient).get<{ items: DataFlag[] }>('data/flags.json').subscribe({
      next: f => this.items.set(f.items ?? []),
      error: () => undefined
    });
  }
}
