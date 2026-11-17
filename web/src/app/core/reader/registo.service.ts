import { Injectable, computed, signal } from '@angular/core';
import type { Law } from '../../features/vota-tu/vota-tu-data';
import type { Answered } from '../../features/vota-tu/vota-tu-types';
import { REGISTO_KEY, Registo, RegistoAns, RegistoItem, RegistoVote, RegistoVia, emptyRegisto, merge, parseRegisto, toAnswered } from './registo-rules';

/**
 * The voting record: every answer the reader gives in Vota tu, kept in this browser's localStorage and nowhere else. It is
 * written only when an answer is given (never at load, never logged, never sent) and removed when empty. Rules and tests:
 * registo-rules.ts, tools/test/registo.test.mjs. Same shape as FollowService.
 */
@Injectable({ providedIn: 'root' })
export class RegistoService {
  private readonly state = signal<Registo>(this.read());

  /** The record: vote id → the reader's answer. */
  readonly votes = computed<Record<string, RegistoVote>>(() => this.state().votes);
  readonly count = computed(() => Object.keys(this.state().votes).length);

  record(id: string, a: RegistoAns, via: RegistoVia): void { this.recordMany([{ id, a }], via); }

  recordMany(items: RegistoItem[], via: string): void {
    // On top of what is stored now (another tab may have answered since this one loaded), not on what this tab read at start.
    this.write(merge(this.fresh(), items, via, this.today()));
  }

  /** The reader's own request: forget everything. */
  clear(): void { this.write(emptyRegisto()); }

  /** The record joined to the pool: every stored vote whose law is in `laws`, as answers for scoring.ts. Never throws. */
  answered(laws: Law[]): Answered[] { return toAnswered(this.state(), laws); }

  private today(): string {
    const n = new Date();
    return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`;
  }

  private persisted = true;
  private fresh(): Registo {
    if (!this.persisted) return this.state();
    return this.read();
  }

  private read(): Registo {
    try { return parseRegisto(localStorage.getItem(REGISTO_KEY)); } catch { return emptyRegisto(); }
  }

  private write(next: Registo): void {
    this.state.set(next);
    try {
      if (Object.keys(next.votes).length) localStorage.setItem(REGISTO_KEY, JSON.stringify(next));
      else localStorage.removeItem(REGISTO_KEY);
    } catch { this.persisted = false; /* blocked storage: the record lives for this visit only */ }
  }
}
