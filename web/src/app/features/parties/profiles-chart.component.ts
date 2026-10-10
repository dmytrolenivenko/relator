import { Component, computed, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { ActivityFile } from '../../core/models/activity.models';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { Vote } from '../../core/models/vote.models';
import { VotesService } from '../../core/votes.service';
import { VoteListComponent } from '../party/vote-list.component';
import { partyColor } from '../../core/party-colors';

/** Rows shown in place before "Ver todas", as on every list. */
const SHOWN = 5;

/** The diverging order: for on the left, abstention as the neutral middle, against on the right. */
const SEGMENTS = [
  { key: 'F', label: 'A favor' },
  { key: 'A', label: 'Abstenção' },
  { key: 'C', label: 'Contra' },
  { key: 'other', label: 'Sem posição única' }
] as const;

/**
 * "Como vota cada partido": every party's share of for / abstention / against, one bar each, so the shapes compare.
 * The numbers are activity.json's profile.all, the same ones each party page shows.
 */
@Component({
  selector: 'vp-profiles-chart',
  standalone: true,
  imports: [RouterLink, SourceChipComponent, VoteListComponent],
  template: `
    @let f = file();
    <div class="legend">
      @for (s of segments; track s.key) {
        <span><i [class]="'sw ' + s.key"></i>{{ s.label }}</span>
      }
      <vp-src [src]="f.src.profile" label="Como vota cada partido" />
    </div>
    <ul class="rows">
      @for (r of rows(); track r.code) {
        <li>
          <a class="ptag code" [routerLink]="['/partido', r.slug]" [fragment]="'como-vota'" [title]="r.name"><i [style.background]="color(r.code)"></i>{{ r.code }}</a>
          <span class="bar" role="group" [attr.aria-label]="r.code + ': ' + r.text">
            @for (s of r.parts; track s.key) {
              <button type="button" [class]="'seg ' + s.key" [class.on]="open() === r.code + ':' + s.key" [style.flex-grow]="s.n"
                 [attr.aria-expanded]="open() === r.code + ':' + s.key" (click)="toggle(r.code + ':' + s.key)"
                 [title]="r.code + ' · ' + s.label + ': ' + s.n + (s.n === 1 ? ' votação (' : ' votações (') + s.pct + '%). Clica para ver a lista.'"
                 [attr.aria-label]="r.code + ', ' + s.label + ': ' + s.n + (s.n === 1 ? ' votação' : ' votações') + ', ver a lista'"></button>
            }
          </span>
          <span class="nums"><b class="f">{{ r.pct.F }}%</b> · {{ r.pct.A }}% · <b class="c">{{ r.pct.C }}%</b></span>
          @for (s of r.parts; track s.key) {
            @if (open() === r.code + ':' + s.key) {
              <vp-vote-list class="open-list" [votes]="votesAt(r.code, s.key)" [initial]="shown" [moreLink]="{ partido: r.code, posicao: s.key }"
                [title]="r.code + ' · ' + s.label" [src]="f.src.profile" [parties]="voteParties()" [highlight]="r.code" />
            }
          }
        </li>
      }
    </ul>
    <p class="note">Votações na generalidade não marcadas como unânimes no ficheiro oficial. Clica numa cor para ver essas votações.</p>
  `,
  styles: `
    /* On the page, no box: thin bars, square vote swatches, each party as its tag (colour dot + code), a hint line. */
    :host { display: grid; gap: 14px; }
    .legend { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 16px; font-size: 13px; color: var(--muted); }
    .legend span { display: inline-flex; align-items: center; gap: 6px; }
    .sw { width: 10px; height: 10px; border-radius: 2px; display: inline-block; }
    .rows { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
    li { display: grid; grid-template-columns: 84px 1fr auto; align-items: center; gap: 6px 12px; }
    .code { justify-self: start; }
    /* Thin bar, 2px surface gaps between segments, 4px rounded ends. */
    .bar { display: flex; gap: 2px; height: 10px; border-radius: 4px; overflow: hidden; }
    .seg { min-width: 2px; transition: filter .15s; border: 0; padding: 0; cursor: pointer; }
    .seg.on { outline: 2px solid var(--ink); outline-offset: -2px; }
    .open-list { grid-column: 1 / -1; }
    .seg:hover, .seg:focus-visible { filter: brightness(.85); outline: 2px solid var(--ink); outline-offset: -2px; }
    .seg.F, .sw.F { background: var(--pos-f); }
    .seg.A, .sw.A { background: var(--pos-a); }
    .seg.C, .sw.C { background: var(--pos-c); }
    .nums { font-size: 13px; color: var(--muted); font-variant-numeric: tabular-nums; white-space: nowrap; }
    .nums b { color: var(--ink); font-weight: 600; }
    .note { margin: 0; font-size: 13px; color: var(--muted); }
    .seg.other, .sw.other { background: repeating-linear-gradient(135deg, var(--pos-a) 0 3px, var(--surface) 3px 6px); }
    /* Phones: the party and its numbers on one line, the bar under them. */
    @media (max-width: 560px) {
      li { grid-template-columns: minmax(0, 1fr) auto; row-gap: 4px; }
      .bar { grid-column: 1 / -1; grid-row: 2; }
      .nums { grid-row: 1; grid-column: 2; }
    }
  `
})
export class ProfilesChartComponent {
  readonly file = input.required<ActivityFile>();
  /** Parties in Parliament, in the page's order (by seats), with their slugs for links. */
  readonly parties = input.required<{ code: string; slug: string; name: { value: string } }[]>();

  readonly segments = SEGMENTS;
  readonly color = partyColor;
  readonly shown = SHOWN;

  /** Which party · position is open ("CH:F"); one at a time. */
  readonly open = signal<string | null>(null);
  toggle(key: string): void {
    this.open.set(this.open() === key ? null : key);
  }

  private readonly votesFile = toSignal(inject(VotesService).file$);
  readonly voteParties = computed(() => this.votesFile()?.parties ?? []);

  /** Same rule as the counts (and as the party page): not marked unanimous, counted once, a line with positions. */
  votesAt(code: string, pos: string): Vote[] {
    return (this.votesFile()?.votes ?? []).filter(v => {
      if (v.unanimous || v.duplicateOf || !v.vote.positions) return false;
      const x = v.vote.positions[code];
      const single = x === 'F' || x === 'A' || x === 'C';
      return pos === 'other' ? !single : x === pos;
    });
  }

  readonly rows = computed(() => this.parties().flatMap(p => {
    const prof = this.file().byParty[p.code]?.profile.all;
    if (!prof?.total) return [];
    // Percentages as the file gives them (the party page shows the same); widths from the counts.
    const parts = SEGMENTS.map(s => ({ key: s.key, label: s.label, n: prof[s.key], pct: prof.pct[s.key] ?? 0 })).filter(s => s.n > 0);
    return [{
      code: p.code, slug: p.slug, name: p.name.value, parts,
      pct: { F: prof.pct.F ?? 0, A: prof.pct.A ?? 0, C: prof.pct.C ?? 0 },
      text: parts.map(s => `${s.label} ${s.pct}%`).join(', ')
    }];
  }));
}
