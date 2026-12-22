import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { CopyLinkComponent } from '../copy-link.component';

/** The trail back to the list the item belongs to. */
export interface L3Trail { label: string; link: string; query?: Record<string, string> }
/** An official page outside the site (opens in a new tab). */
export interface L3Out { label: string; href: string; nofollow?: boolean }

/**
 * The head of every L3 page (an item's own page: /votacao, /iniciativa, /audicao, /audiencia, /organizacao), the same on all of
 * them (docs/design.md §6.5, §7.9): the trail (list › kind · meta), the name as the h1 (a muted part after it, e.g. «e mais 2»),
 * one row of labels (projected `[chips]`: the theme or organisation chip, the result, who proposed it), then one row of actions:
 * the official pages ↗ (at most 2), «Copiar ligação», `[acts]` (at most one: «Seguir») and the page's one «Fontes» (a page header counts
 * as one card, §7.8; `src` is always given, `tools/standards/l3.mjs`). Also the head of the deputy and party pages.
 */
@Component({
  selector: 'vp-l3-head',
  standalone: true,
  imports: [RouterLink, SourceChipComponent, CopyLinkComponent],
  template: `
    <header class="l3h">
      <p class="kick"><a class="k-a" [routerLink]="trail().link" [queryParams]="trail().query ?? null">{{ trail().label }}</a><span aria-hidden="true">›</span><b>{{ kind() }}</b>@for (m of meta(); track $index) { @if (m) { <span aria-hidden="true">·</span><span class="nw">{{ m }}</span> } }</p>
      <h1><ng-content select="[mark]" />@if (official()) { <span class="plain" aria-label="Em palavras simples" title="Em palavras simples: explicado com IA a partir do texto oficial">✦</span> }{{ title() }}@if (more()) { <span class="tail"> {{ more() }}</span> }</h1>
      <!-- A law with a simple title (its explanation package): that is the h1, as on every list row, and the official title one quiet line under it. -->
      @if (official()) { <p class="off"><span>Título oficial:</span> {{ official() }}</p> }
      <div class="chips"><ng-content select="[chips]" /></div>
      <p class="acts">
        @for (o of out(); track o.href) {
          <a [href]="o.href" target="_blank" [attr.rel]="o.nofollow ? 'noopener nofollow' : 'noopener'">{{ o.label }} ↗<span class="sr-only"> (abre noutro separador)</span></a>
        }
        <vp-copy-link [path]="path()" />
        <ng-content select="[acts]" />
        @if (src().length) { <vp-src class="src" [items]="src()" [title]="srcTitle() || title()" /> }
      </p>
    </header>
  `,
  styles: `
    :host { display: block; min-width: 0; }
    .l3h { display: grid; grid-template-columns: minmax(0, 1fr); gap: 10px; }
    .kick { margin: 0; font-size: 13px; color: var(--muted); display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 6px; min-width: 0; }
    /* Every crumb stays whole; the kind (the middle one) is the one that gets an ellipsis if it alone is wider than the line, the last never splits. */
    .kick > * { white-space: nowrap; }
    .kick b { color: var(--ink); font-weight: 600; min-width: 0; max-width: 100%; overflow: hidden; text-overflow: ellipsis; }
    h1 { margin: 0; font-size: clamp(22px, 3vw, 30px); line-height: 1.2; text-wrap: balance; overflow-wrap: anywhere; }
    h1 .tail { font-weight: 400; color: var(--muted); }
    h1 .plain { color: var(--green); font-size: .7em; margin-right: 8px; vertical-align: .15em; }
    .off { margin: -4px 0 0; font-size: 14px; line-height: 1.45; color: var(--muted); overflow-wrap: anywhere; }
    .off span { font-weight: 600; }
    .chips { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; font-size: 14px; color: var(--muted); }
    .chips:not(:has(*)) { display: none; }
    .acts { margin: 2px 0 0; display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px 18px; font-size: 14px; font-weight: 600; }
    .acts .src { margin-left: auto; }
  `
})
export class L3HeadComponent {
  readonly trail = input.required<L3Trail>();
  /** The kind or number, in bold after the trail («Audição», «Proposta de Lei 110/XVII»). */
  readonly kind = input.required<string>();
  /** The rest of the trail line, each after a «·» (empty ones are skipped). */
  readonly meta = input<(string | null | undefined)[]>([]);
  readonly title = input.required<string>();
  /** Set when `title` is a law's simple title: the official title, shown in one muted line under the h1 (and ✦ before the h1). */
  readonly official = input<string | null>(null);
  /** A muted part after the name. */
  readonly more = input<string | null>(null);
  readonly out = input<L3Out[]>([]);
  /** The page's own path, for «Copiar ligação». */
  readonly path = input.required<string>();
  /** The receipt of what the head shows (one «Fonte» for the head). */
  readonly src = input<ReceiptItem[]>([]);
  readonly srcTitle = input<string>('');
}
