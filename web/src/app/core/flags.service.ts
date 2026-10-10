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
  /** unreadable: the record as the reader knows it, and why it is left out */
  what?: string;
  reason?: string;
}

/** The deputy page tile names (features/deputy/deputy-activity.ts), for the notice. */
const LIST_LABEL: Record<string, string> = {
  initiatives: 'Iniciativas', speeches: 'Intervenções em plenário', questions: 'Perguntas e requerimentos',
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
    return (['changed', 'contradicts', 'unreadable'] as FlagGroup[]).filter(g => has.has(g));
  });
  /** Deputy flags by activity list: how many counts went down, how many up, and whose (labels as on the deputy page tiles). */
  readonly deputyLists = computed(() => {
    const by = new Map<string, { list: string; label: string; down: number; up: number; deputies: { id: string; name: string }[] }>();
    for (const f of this.items()) {
      if (f.kind !== 'deputy' || !f.list || !f.id || f.was === undefined || f.now === undefined) continue;
      const l = by.get(f.list) ?? by.set(f.list, { list: f.list, label: LIST_LABEL[f.list] ?? f.list, down: 0, up: 0, deputies: [] }).get(f.list)!;
      if (f.now < f.was) l.down++; else l.up++;
      l.deputies.push({ id: f.id, name: f.name ?? f.id });
    }
    return [...by.values()].map(l => ({ ...l, hasDown: l.down > 0, hasUp: l.up > 0, both: l.down > 0 && l.up > 0 }));
  });

  constructor() {
    inject(HttpClient).get<{ items: DataFlag[] }>('data/flags.json').subscribe({
      next: f => this.items.set(f.items ?? []),
      error: () => undefined
    });
  }
}
