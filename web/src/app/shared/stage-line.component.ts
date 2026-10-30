import { Component, computed, input } from '@angular/core';
import { Stage } from '../core/models/activity.models';
import { ptDate } from '../features/votes/vote-receipts';

const DAY = 864e5;

/**
 * Where an initiative is on its route, in one line (tools/lib/stages.mjs): one block per stage of its route, the
 * stage's words, and when. On its way: "etapa 4 de 7 · último passo há 472 dias". Ended: the day it ended.
 * The same line in every list that shows an initiative or its vote (vote and initiative rows); the whole route is on
 * the initiative's page (vp-percurso).
 */
@Component({
  selector: 'vp-stage-line',
  standalone: true,
  template: `
    @let s = stage();
    <div class="sl" [attr.aria-label]="'Percurso: ' + s.label + ', ' + when()">
      <span class="segs" aria-hidden="true">
        @for (k of steps(); track $index) { <i [class]="k"></i> }
      </span>
      <b [class.ok]="s.end === 'publicada'" [class.no]="s.end === 'rejeitada'">{{ s.label }}</b>
      <span class="when">{{ when() }}</span>
    </div>
  `,
  styles: `
    :host { display: block; min-width: 0; }
    .sl { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; font-size: 13px; color: var(--muted); }
    .sl b { font-weight: 600; color: var(--ink); }
    .sl b.ok { color: var(--pos-f); }
    .sl b.no { color: var(--pos-c); }
    .segs { display: inline-flex; gap: 3px; width: 84px; flex: none; }
    .segs i { flex: 1; height: 6px; border-radius: 2px; background: var(--line); }
    .segs i.done { background: var(--green-2); }
    .segs i.now { background: var(--green); }
    .segs i.ok { background: var(--pos-f); }
    .segs i.no { background: var(--pos-c); }
    .segs i.stop { background: var(--muted); }
  `
})
export class StageLineComponent {
  readonly stage = input.required<Stage>();

  /** One class per stage of the route: done, the current one (now, or how it ended), then empty. */
  readonly steps = computed(() => {
    const s = this.stage();
    const last = s.end === 'publicada' ? 'ok' : s.end === 'rejeitada' || s.end === 'nao-admitida' ? 'no' : s.end ? 'stop' : 'now';
    return Array.from({ length: s.n }, (_, k) => (k < s.i ? 'done' : k === s.i ? last : ''));
  });

  readonly when = computed(() => {
    const s = this.stage();
    if (!s.date) return '';
    if (s.end) return ptDate(s.date);
    const days = Math.max(0, Math.floor((Date.now() - Date.parse(s.date)) / DAY));
    return `etapa ${s.i + 1} de ${s.n} · último passo ${days === 0 ? 'hoje' : `há ${days} ${days === 1 ? 'dia' : 'dias'}`}`;
  });
}
