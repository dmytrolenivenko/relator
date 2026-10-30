import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Vote } from '../../core/models/vote.models';

/** How many of the newest votes run along the line. */
const SHOWN = 8;
/** Seconds each item takes to pass: the line's speed does not change with how many there are. */
const SECONDS_PER_ITEM = 16;

/**
 * The running line at the top of the home page (PC and tablet; hidden on phones): the newest first-reading votes
 * (summary.json) with their result, each one a link to its vote. Same rows as "Últimas votações" below, so nothing here
 * needs its own source. Pauses on hover or focus; with reduced motion it stops and scrolls by hand instead.
 */
@Component({
  selector: 'vp-home-ticker',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="ticker" role="region" aria-label="Últimas votações">
      <span class="lab"><i aria-hidden="true"></i>Últimas votações</span>
      <div class="view">
        <div class="run" [style.--dur.s]="items().length * secondsPerItem">
          @for (copy of copies; track copy) {
            <div class="set" [attr.aria-hidden]="copy ? 'true' : null">
              @for (v of items(); track v.id) {
                <a [routerLink]="['/votacao', v.id]" [attr.tabindex]="copy ? -1 : null">
                  @if (v.result.value; as r) { <em [class.ok]="r.startsWith('Aprov')" [class.no]="r.startsWith('Rejeit')">{{ r }}</em> }
                  <span>{{ v.title.value.trim() }}</span>
                </a>
              }
            </div>
          }
        </div>
      </div>
    </div>
  `,
  styles: `
    :host { display: block; min-width: 0; }
    .ticker { display: flex; align-items: stretch; overflow: hidden; border: 1px solid var(--line); border-radius: 10px; background: var(--band); font-size: 13.5px; }
    /* The label sits above the line, so items slide under it and never over it. */
    .lab { position: relative; z-index: 1; flex: none; display: flex; align-items: center; gap: 8px; padding: 0 16px; background: var(--green); color: #fff; font-size: 12px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; white-space: nowrap; }
    .lab i { width: 7px; height: 7px; border-radius: 50%; background: #fff; animation: pulse 1.6s ease-in-out infinite; }
    @keyframes pulse { 50% { opacity: .25; } }
    .view { flex: 1; min-width: 0; overflow: hidden; -webkit-mask-image: linear-gradient(90deg, transparent, #000 28px); mask-image: linear-gradient(90deg, transparent, #000 28px); }
    .run { display: flex; width: max-content; animation: run var(--dur, 128s) linear infinite; }
    .ticker:hover .run, .ticker:focus-within .run { animation-play-state: paused; }
    @keyframes run { to { transform: translateX(-50%); } }
    .set { display: flex; gap: 34px; padding: 9px 34px 9px 24px; white-space: nowrap; }
    a { display: inline-flex; align-items: center; gap: 8px; color: var(--ink); text-decoration: none; }
    a:hover span { text-decoration: underline; text-underline-offset: 3px; }
    em { font-style: normal; padding: 1px 7px; border-radius: 5px; font-size: 11.5px; font-weight: 700; background: var(--band-2); color: var(--muted); }
    em.ok { background: var(--tint-ok); color: var(--pos-f); }
    em.no { background: var(--tint-no); color: var(--pos-c); }
    @media (prefers-reduced-motion: reduce) {
      .run { animation: none; }
      .view { overflow-x: auto; }
      .set[aria-hidden] { display: none; }
    }
    /* Phones: no running line; the first screen is the headline, the seats and the vote. */
    @media (max-width: 560px) { :host { display: none; } }
  `
})
export class HomeTickerComponent {
  /** The newest votes (summary.json), newest first. */
  readonly votes = input.required<Vote[]>();
  /** Votes recorded twice (duplicateOf) are left out. */
  readonly items = computed(() => this.votes().filter(v => !v.duplicateOf).slice(0, SHOWN));
  readonly secondsPerItem = SECONDS_PER_ITEM;
  /** Two identical sets side by side: the line moves by one set's width and starts over without a jump. */
  readonly copies = [0, 1];
}
