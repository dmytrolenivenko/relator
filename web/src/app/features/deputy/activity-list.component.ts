import { Component, computed, input, signal } from '@angular/core';
import { SourceRef } from '../../core/models/party.models';
import { Vote } from '../../core/models/vote.models';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { VoteSummaryComponent } from '../party/vote-summary.component';

const PAGE = 10;

/** One row of a deputy's activity, already in the words of the official file. */
export interface ActivityRow {
  key: string;
  title: string;
  url: string | null;
  meta: string;
  note?: string | null;
  badge?: { text: string; tone: 'ok' | 'no' | 'muted' } | null;
  vote?: Vote | null;
}

/** A deputy's activity of one kind: official text, dates, links, paginated. */
@Component({
  selector: 'vp-activity-list',
  standalone: true,
  imports: [SourceChipComponent, VoteSummaryComponent],
  template: `
    <div class="head">
      <span>{{ rows().length }} {{ rows().length === 1 ? one() : many() }}, {{ order() ?? 'mais recentes primeiro' }}</span>
      <vp-src [items]="receipt()" [title]="title()" />
    </div>
    <ol>
      @for (r of visible(); track r.key) {
        <li>
          @if (r.url) { <a [href]="r.url" target="_blank" rel="noopener">{{ r.title }}</a> } @else { <span class="t">{{ r.title }}</span> }
          <small>
            @if (r.badge; as b) { <span class="badge" [class]="'badge ' + b.tone">{{ b.text }}</span> }
            {{ r.meta }}
          </small>
          @if (r.note) { <p class="note">{{ r.note }}</p> }
          @if (r.vote; as v) { <vp-vote-summary [vote]="v" [parties]="parties()" [highlight]="highlight()" /> }
        </li>
      }
    </ol>
    @if (rows().length > limit()) {
      <button type="button" class="more" (click)="more()">Mostrar mais ({{ rows().length - limit() }})</button>
    }
  `,
  styles: `
    :host { display: grid; gap: 8px; }
    .head { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; font-size: 13px; color: var(--muted); }
    ol { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
    li { display: grid; gap: 3px; padding: 2px 0 2px 12px; border-left: 3px solid var(--line); }
    a, .t { color: var(--ink); font-size: 14px; line-height: 1.4; text-decoration-color: var(--line); text-underline-offset: 3px; overflow-wrap: anywhere; }
    a:hover { color: var(--green); text-decoration-color: var(--green); }
    small { font-size: 12.5px; color: var(--muted); }
    .note { margin: 0; font-size: 12.5px; color: var(--ink); white-space: pre-line; }
    .badge { display: inline-block; font-weight: 600; border-radius: 4px; padding: 0 8px; margin-right: 4px; }
    /* Neutral on purpose: whether a question was answered is the Government's doing, not a mark on the deputy. */
    .badge.ok, .badge.no { color: var(--ink); background: var(--band); border: 1px solid var(--line); }
    .badge.muted { color: var(--muted); background: var(--band); }
    .more { justify-self: start; min-height: 40px; font: 600 14px var(--sans); color: var(--ink); background: var(--surface); border: 1px solid var(--line-strong); border-radius: 6px; padding: 0 16px; cursor: pointer; }
    .more:hover { border-color: var(--green); }
  `
})
export class ActivityListComponent {
  readonly rows = input.required<ActivityRow[]>();
  readonly title = input.required<string>();
  readonly src = input.required<SourceRef>();
  readonly one = input('registo');
  readonly many = input('registos');
  readonly order = input<string | undefined>(undefined);
  readonly parties = input<string[]>([]);
  readonly highlight = input<string>();

  /** "Mostrar mais" belongs to the list it was pressed on: another list starts at one page again. */
  private readonly expanded = signal<{ rows: ActivityRow[]; limit: number } | null>(null);
  readonly limit = computed(() => this.expanded()?.rows === this.rows() ? this.expanded()!.limit : PAGE);
  readonly visible = computed(() => this.rows().slice(0, this.limit()));

  more(): void {
    this.expanded.set({ rows: this.rows(), limit: this.limit() + PAGE });
  }

  readonly receipt = computed((): ReceiptItem[] => [
    { label: this.title(), value: String(this.rows().length), src: this.src() },
    ...this.visible().map(r => ({ label: r.meta, value: r.title + (r.note ? '\n' + r.note : ''), src: this.src(), ...(r.url ? { verifyUrl: r.url } : {}) }))
  ]);
}
