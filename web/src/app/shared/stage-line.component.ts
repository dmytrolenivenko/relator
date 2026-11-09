import { Component, computed, input } from '@angular/core';
import { Stage } from '../core/models/activity.models';
import { ptDate, sinceText } from '../features/votes/vote-receipts';

/**
 * Where an initiative is on its route, in one line (tools/lib/stages.mjs): one block per stage of its route, the
 * stage's words, and when. On its way: "etapa 4 de 7 · último passo há 472 dias". Ended: the day it ended.
 * The same line in every list that shows an initiative or its vote (vote and initiative rows); the whole route is on
 * the initiative's page (vp-percurso).
 * `variant="rail"`: only the small rail (one block per stage), for vp-list-row, which writes the words and the date itself.
 */
@Component({
  selector: 'vp-stage-line',
  standalone: true,
  host: { '[class.rail]': 'variant() === "rail"' },
  template: `
    @let s = stage();
    @if (variant() === 'rail') {
      <span class="segs" role="img" [attr.aria-label]="'Etapa ' + (s.i + 1) + ' de ' + s.n + ': ' + s.label">
        @for (k of steps(); track $index) { <i [class]="k"></i> }
      </span>
    } @else {
      <div class="sl" [attr.aria-label]="'Percurso: ' + s.label + ', ' + when()">
        <span class="segs" aria-hidden="true">
          @for (k of steps(); track $index) { <i [class]="k"></i> }
        </span>
        <b [class.ok]="s.end === 'publicada'" [class.no]="s.end === 'rejeitada'">{{ s.label }}</b>
        <span class="when">{{ when() }}</span>
      </div>
    }
  `,
  styles: `
    :host { display: block; min-width: 0; }
    .sl { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; font-size: 13px; color: var(--muted); }
    .sl b { font-weight: 600; color: var(--ink); }
    .sl b.ok { color: var(--pos-f); }
    .sl b.no { color: var(--pos-c); }
    .segs { display: inline-flex; gap: 3px; width: 84px; flex: none; }
    .segs i { flex: 1; height: 6px; border-radius: 2px; background: var(--line); }
    /* The rail of a list row: thinner and shorter, a block per stage whatever the route's length. */
    :host(.rail) { display: inline-block; }
    :host(.rail) .segs { width: auto; gap: 3px; }
    :host(.rail) .segs i { flex: none; width: 14px; height: 5px; border-radius: 3px; }
    .segs i.done { background: var(--green-2); }
    .segs i.now { background: var(--green); }
    .segs i.ok { background: var(--pos-f); }
    .segs i.no { background: var(--pos-c); }
    .segs i.stop { background: var(--muted); }
  `
})
export class StageLineComponent {
  readonly stage = input.required<Stage>();
  readonly variant = input<'line' | 'rail'>('line');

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
    return `etapa ${s.i + 1} de ${s.n} · último passo ${sinceText(s.date)}`;
  });
}
