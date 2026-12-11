import { Component, computed, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { PartiesService } from '../../core/data/parties.service';
import { partyColor } from '../../core/site/party-colors';

/**
 * «Proposto por» in the head of an L3 page (owner, 09-12-2026): the proposing parliamentary groups as the site's party tags (colour dot,
 * code, a link to the party's page, as in every vote line), then any other author in words (Governo, a committee, deputies).
 */
@Component({
  selector: 'vp-l3-authors',
  standalone: true,
  imports: [RouterLink],
  host: { class: 'l3-authors' },
  template: `
    <span class="lbl">Proposto por</span>
    @for (p of groups(); track p) {
      @if (slug(p); as s) { <a class="ptag" [routerLink]="['/partido', s]"><i [style.background]="color(p)"></i>{{ p }}</a> }
      @else { <span class="ptag"><i [style.background]="color(p)"></i>{{ p }}</span> }
    }
    @if (text()) { <span>{{ text() }}</span> }
  `,
  styles: `
    :host { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 4px 6px; }
    a.ptag { text-decoration: none; color: var(--ink); }
  `
})
export class L3AuthorsComponent {
  /** Party codes of the proposing groups. */
  readonly groups = input<string[]>([]);
  /** Every other author, in words; null when there is none. */
  readonly text = input<string | null>(null);

  readonly color = partyColor;
  private readonly parties = toSignal(inject(PartiesService).file$);
  private readonly slugs = computed(() => new Map((this.parties()?.parties ?? []).map(p => [p.code, p.slug])));
  slug(code: string): string | null { return this.slugs().get(code) ?? null; }
}
