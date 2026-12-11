import { Component, computed, inject, input } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { PartiesService } from '../../core/data/parties.service';
import { partyColor } from '../../core/site/party-colors';
import { Position, Vote, VoteSummaryData } from '../../core/models/vote.models';
import { POSITION_LABEL } from './vote-receipts';

type Column = Position | 'none';

/** For on the left, abstention in the middle, against on the right (as the charts); then what is not one of the three. */
const ORDER: Column[] = ['F', 'A', 'C', 'X', 'M', 'none'];
const LABEL: Record<Column, string> = { ...POSITION_LABEL, none: 'Não consta da linha oficial' };
/** The three always shown, with 0 when empty; the others only when the line has them. */
const MAIN: Column[] = ['F', 'A', 'C'];
/** A column's count in words, after the number: "91 a favor", "1 abstenção", "58 abstenções". */
const WORD: Record<Column, [string, string]> = {
  F: ['a favor', 'a favor'], A: ['abstenção', 'abstenções'], C: ['contra', 'contra'], X: ['ausente', 'ausentes'],
  M: ['em mais de uma coluna', 'em mais de uma coluna'], none: ['fora da linha oficial', 'fora da linha oficial']
};

/**
 * Each group's position in one vote, counted in deputies, as /orcamento's "Quem aprovou": a thin bar (one part per column,
 * its length the seats of the groups in it), then the columns, each with its deputies and its groups (a tag that opens the
 * party's page). The seats are each group's seats today (parties.json), or on the day of the vote when given (`seats`), by the group's official position; dissenters and
 * absences are not taken off (the vote's page lists them). Wide: the columns side by side. Narrow (its own width, not the
 * screen's): the counts in one line and the groups behind "Partidos".
 */
@Component({
  selector: 'vp-vote-bar',
  standalone: true,
  imports: [RouterLink, NgTemplateOutlet],
  host: { '[class.grp]': 'groups()', '[class.pv]': "variant() === 'parties'" },
  template: `
    <!-- groups: a committee vote. A committee's seats are not the plenary's: no bar and no deputy counts, only the groups. -->
    @if (!groups() && variant() !== 'line') {
      <div class="vb" role="img" [attr.aria-label]="summary()" [title]="summary()">
        @for (c of columns(); track c.key) {
          @if (c.parties.length) { <span [class]="'seg ' + c.key" [style.flex-grow]="c.n ?? c.parties.length"></span> }
        }
      </div>
    }
    <!-- A list row's opened part (variant line): the parties of each position, no deputy counts (those are on the vote's page). -->
    @if (variant() === 'line' || variant() === 'parties') {
      <dl class="line">
        @for (c of columns(); track c.key) {
          @if (c.parties.length) {
            <div><dt><i [class]="'pos ' + c.key" aria-hidden="true"></i><b>{{ c.label }}</b></dt>
              <dd>@for (p of c.parties; track p) { <ng-container *ngTemplateOutlet="tag; context: { $implicit: p }" /> }</dd></div>
          }
        }
      </dl>
    }
    @if (variant() === 'full') {
    <!-- Wide: the deputies of each column first, its groups under them. -->
    <dl class="cols">
      @for (c of columns(); track c.key) {
        <div class="col">
          <dt><i [class]="'pos ' + c.key" aria-hidden="true"></i>@if (groups()) { <b>{{ c.label }}</b> } @else { <b>{{ c.n ?? '…' }}</b> {{ c.word }} }</dt>
          <dd>
            @for (p of c.parties; track p) {
              <ng-container *ngTemplateOutlet="tag; context: { $implicit: p }" />
            } @empty { <span class="none">—</span> }
          </dd>
        </div>
      }
    </dl>
    <!-- Narrow -->
    <details class="pfold">
      <summary><span class="counts">@if (groups()) { {{ summary() }} } @else { @for (c of columns(); track c.key) { @if (c.n !== null && (c.parties.length || c.n)) { <span><i [class]="'pos ' + c.key" aria-hidden="true"></i><b>{{ c.n }}</b> {{ c.word }}</span> } } }</span><span class="open">Partidos</span></summary>
      <dl class="rows">
        @for (c of columns(); track c.key) {
          @if (c.parties.length) {
            <div class="row">
              <dt><i [class]="'pos ' + c.key" aria-hidden="true"></i>@if (groups()) { <b>{{ c.label }}</b> } @else { <b>{{ c.n ?? '…' }}</b> {{ c.word }} }</dt>
              <dd>@for (p of c.parties; track p) { <ng-container *ngTemplateOutlet="tag; context: { $implicit: p }" /> }</dd>
            </div>
          }
        }
      </dl>
    </details>
    }
    <!-- A group: a tag that opens its page (a plain tag for a group with no page). -->
    <ng-template #tag let-p>
      @if (slug(p); as s) {
        <a class="ptag" [class.me]="p === highlight()" [routerLink]="['/partido', s]" [title]="p + ': ' + seatsText(p)"><i [style.background]="color(p)"></i>{{ p }}</a>
      } @else {
        <span class="ptag" [class.me]="p === highlight()"><i [style.background]="color(p)"></i>{{ p }}</span>
      }
    </ng-template>
  `,
  styles: `
    :host { display: grid; gap: 8px; container-type: inline-size; }
    :host(.pv) { --vb-h: 8px; }
    .vb { display: flex; gap: 2px; height: var(--vb-h, 10px); border-radius: 4px; overflow: hidden; }
    .seg.F { background: var(--pos-f); }
    .seg.A { background: var(--pos-a); }
    .seg.C { background: var(--pos-c); }
    .seg.X, .seg.M, .seg.none { background: repeating-linear-gradient(135deg, var(--pos-a) 0 3px, var(--surface) 3px 6px); }
    dl { margin: 0; }
    dd { margin: 0; display: flex; flex-wrap: wrap; gap: 4px; }
    dt { display: inline-flex; align-items: center; gap: 6px; color: var(--muted); }
    dt b { color: var(--ink); font-weight: 600; }
    .cols { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 8px 16px; font-size: 13px; }
    .col { display: grid; gap: 4px; align-content: start; min-width: 0; }
    .none { color: var(--muted); }
    a.ptag { text-decoration: none; color: var(--ink); }
    .pos { display: inline-block; width: 10px; height: 10px; border-radius: 2px; flex: none; }
    .pos.F { background: var(--pos-f); }
    .pos.C { background: var(--pos-c); }
    .pos.A { background: var(--pos-a); }
    .pos.M { background: repeating-linear-gradient(135deg, var(--pos-f) 0 3px, var(--pos-c) 3px 6px); }
    .pos.X { background: var(--surface); border: 1.5px solid var(--muted); }
    .pos.none { background: var(--surface); border: 1.5px dashed var(--line-strong); }
    .line { display: flex; flex-wrap: wrap; gap: 6px 20px; font-size: 13px; }
    .line > div { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; }
    .line dt { margin-right: 2px; }
    .pfold { display: none; font-size: 13px; }
    .pfold .counts { display: inline-flex; flex-wrap: wrap; gap: 2px 14px; color: var(--ink); }
    .pfold .counts span { display: inline-flex; align-items: center; gap: 6px; }
    /* The fold row is a tap target on a phone: 44px tall. */
    .pfold summary { list-style: none; cursor: pointer; display: flex; justify-content: space-between; align-items: center; gap: 10px; color: var(--muted); min-height: 44px; }
    .pfold summary::-webkit-details-marker { display: none; }
    .pfold .open { font-weight: 600; color: var(--green); white-space: nowrap; }
    .pfold .open::after { content: ' ▾'; }
    .pfold[open] .open::after { content: ' ▴'; }
    .rows { display: grid; gap: 6px; margin-top: 6px; }
    .row { display: flex; gap: 8px; align-items: baseline; }
    .row dt { width: 150px; flex: none; }
    /* Narrow card: counts in one line, the groups one tap away. */
    @container (max-width: 480px) {
      .cols { display: none; }
      .pfold { display: block; }
      /* A committee vote has no counts to fold behind: its columns of groups stay, one under another. */
      :host(.grp) .cols { display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); }
      :host(.grp) .pfold { display: none; }
    }
  `
})
export class VoteBarComponent {
  /** A vote row (votes.json); or, for a vote with no row of its own (e.g. a final vote on the Percurso), `positions`. */
  readonly vote = input<Vote | VoteSummaryData>();
  readonly positions = input<Record<string, Position | null> | null>(null);
  /** Party codes in the official order; each column lists them in this order. */
  readonly parties = input.required<string[]>();
  /** The group whose page this is: its tag is outlined. */
  readonly highlight = input<string>();
  /**
   * A committee vote: each column named in words with its groups, no bar and no deputies (the groups' plenary seats would
   * claim a count the committee vote does not have).
   */
  readonly groups = input(false);
  /**
   * parties: the bar, then each position with its parties, no deputy counts: the one way a vote is drawn everywhere (owner, 09-12-2026)
   * except where the vote is the page's subject. full: bar and columns with deputy counts, only there (/votacao/:id, /orcamento's vote).
   * bar: only the bar (a list row's number). line: only the parties by position.
   */
  readonly variant = input<'full' | 'bar' | 'line' | 'parties'>('full');
  /** Each group's seats on the day of the vote (a Budget of a past legislature, budget.json); without it, today's seats. */
  readonly seats = input<Record<string, number> | null>(null);

  readonly color = partyColor;

  /** Seats and page of each group today (parties.json): the deputies behind a position, and the tag's link. */
  private readonly partiesFile = toSignal(inject(PartiesService).file$);
  private readonly byCode = computed(() => new Map((this.partiesFile()?.parties ?? []).map(p => [p.code, p])));
  slug(code: string): string | null { return this.byCode().get(code)?.slug ?? null; }
  seatsText(code: string): string {
    const then = this.seats();
    if (then) { const t = then[code]; return t == null ? 'lugares que a fonte não indica' : `${t} ${t === 1 ? 'deputado' : 'deputados'} à data da votação`; }
    const n = this.byCode().get(code)?.seats.value;
    return n == null ? 'lugares que a fonte não indica' : `${n} ${n === 1 ? 'deputado' : 'deputados'} hoje`;
  }

  readonly columns = computed(() => {
    const positions = this.positions() ?? this.vote()?.vote.positions ?? {};
    const then = this.seats(), loaded = !!then || !!this.partiesFile(), by = this.byCode();
    return ORDER
      .map(key => {
        const parties = this.parties().filter(p => (positions[p] ?? 'none') === key);
        // Null until parties.json is in: the bar then has one part per group, the numbers "…".
        const n = loaded ? parties.reduce((t, p) => t + ((then ? then[p] : by.get(p)?.seats.value) ?? 0), 0) : null;
        return { key, label: LABEL[key], parties, n, word: WORD[key][n === 1 ? 0 : 1] };
      })
      .filter(c => c.parties.length || MAIN.includes(c.key));
  });

  /** "91 deputados a favor · 58 abstenções · 81 contra" (+ the other columns when there are any); empty until the seats are in. */
  readonly summary = computed(() => {
    const cs = this.columns();
    // A committee vote: "A favor: PS · Contra: PSD · Abstenção: CH".
    if (this.groups()) return cs.filter(c => c.parties.length).map(c => `${c.label}: ${c.parties.join(', ')}`).join(' · ');
    if (cs.some(c => c.n === null)) return '';
    return cs.map((c, i) => `${c.n} ${i === 0 ? (c.n === 1 ? 'deputado ' : 'deputados ') : ''}${c.word}`).join(' · ');
  });
}
