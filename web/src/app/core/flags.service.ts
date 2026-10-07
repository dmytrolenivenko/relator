import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';

/** One flag, as tools/run.mjs gathers them into public/data/flags.json. */
export interface DataFlag {
  kind: 'seats-total' | 'party-seats' | 'register' | 'leaders' | 'bios' | 'glossary' | 'vote-gone' | 'vote-changed' | 'deputy';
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
}

/**
 * public/data/flags.json exists only when the last run published values that changed much more than usual
 * against the previous version of the official files. Absent (404) → nothing to say.
 */
@Injectable({ providedIn: 'root' })
export class FlagsService {
  readonly items = signal<DataFlag[]>([]);
  /** Everything except deputies, one line each. */
  readonly general = computed(() => this.items().filter(f => f.kind !== 'deputy'));
  /** Deputies with a flagged count, once each (a deputy can have two lists flagged). */
  readonly deputies = computed(() => {
    const seen = new Map<string, string>();
    for (const f of this.items()) if (f.kind === 'deputy' && f.id && !seen.has(f.id)) seen.set(f.id, f.name ?? f.id);
    return [...seen].map(([id, name]) => ({ id, name }));
  });

  constructor() {
    inject(HttpClient).get<{ items: DataFlag[] }>('data/flags.json').subscribe({
      next: f => this.items.set(f.items ?? []),
      error: () => undefined
    });
  }
}
