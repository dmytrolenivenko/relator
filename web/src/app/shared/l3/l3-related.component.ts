import { SectionHeadComponent } from '../ui/section-head.component';
import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

/** One page this item leads to: what kind of page (kicker), its name, a muted line. */
export interface L3Link { kicker: string; title: string; sub?: string | null; link: string | (string | number)[]; query?: Record<string, string> }

/**
 * «Ligado a»: the last section of every L3 page, the other pages of the same thing (vote ↔ initiative ↔ hearings ↔ audiences,
 * an organisation ↔ its category). Every page leads on (docs/design.md §6.5). Cards that are links (the clickable rule, §3).
 * Nothing when there is no link.
 */
@Component({
  selector: 'vp-l3-related',
  standalone: true,
  imports: [SectionHeadComponent, RouterLink],
  template: `
    @if (links().length) {
      <section aria-labelledby="l3-rel">
        <vp-section-head id="l3-rel" title="Ligado a" />
        <ul class="rel">
          @for (l of links(); track $index) {
            <li><a [routerLink]="l.link" [queryParams]="l.query ?? null"><small>{{ l.kicker }}</small><b>{{ l.title }} ›</b>@if (l.sub) { <span>{{ l.sub }}</span> }</a></li>
          }
        </ul>
      </section>
    }
  `,
  styles: `
    :host { display: block; min-width: 0; }
    .rel { list-style: none; margin: 12px 0 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 230px), 1fr)); gap: 10px; }
    .rel a { display: grid; gap: 2px; height: 100%; padding: 10px 14px; border: 1px solid var(--line-strong); border-radius: var(--radius);
      background: var(--surface); color: var(--ink); text-decoration: none; transition: border-color .15s, box-shadow .15s; }
    .rel a:hover, .rel a:focus-visible { border-color: var(--green); box-shadow: var(--hover-ring); }
    .rel small { font-size: 12px; letter-spacing: .04em; text-transform: uppercase; color: var(--muted); }
    .rel b { font-size: 15px; font-weight: 600; overflow-wrap: anywhere; }
    .rel span { font-size: 13px; color: var(--muted); overflow-wrap: anywhere; }
  `
})
export class L3RelatedComponent {
  readonly links = input.required<L3Link[]>();
}
