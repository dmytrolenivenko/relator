import { Component, computed, input } from '@angular/core';
import { TabsComponent, VpTab } from '../../shared/ui';
import { CheckedTagComponent } from '../../core/provenance/checked-tag.component';
import { SECTIONS, SectionKey } from '../../core/site/sections';
import { Source } from '../../core/models/party.models';

/**
 * A list inside a screen (Contratos): its key in the address (?lista=), its tab label and a short note. A tab with a `link` is its
 * own address instead (Influência's Audições · Audiências): same look, a route rather than a query.
 */
export interface FinTab { key: string; label: string; note?: string; link?: string }

/** Contratos' three lists, in one place: who spends, on what, and each câmara (companies and bodies are their own screen, Entidades). The first is the default (no ?lista=). */
export const CONTRATOS_TABS: FinTab[] = [
  { key: 'ministerios', label: 'Ministérios', note: 'quem gasta' },
  { key: 'categorias', label: 'Categorias', note: 'em quê' },
  { key: 'municipios', label: 'Municípios', note: 'cada câmara' }
];

/**
 * The head of every Finanças screen, the same on all four (Orçamento's head, the template): the screen's name, its question
 * (`ask` in core/site/sections.ts), the answer in one line (projected `[lede]`), the checked tag; then the screen's lists as `vp-tabs`
 * (the site's one tabs), when it has more than one (Contratos), each in the address (?lista=); then the scope buttons and the key numbers
 * (projected `[top]`: `.choice` + `dl.strip.facts`). A reader always finds the same four things in the same place.
 */
@Component({
  selector: 'vp-fin-head',
  standalone: true,
  imports: [TabsComponent, CheckedTagComponent],
  template: `
    <header class="head">
      <h1>{{ heading() }}</h1>
      <p class="question">{{ ask() }}</p>
      <p class="lede"><ng-content select="[lede]" /></p>
      @if (checked().length) { <vp-checked [files]="checked()" /> }
    </header>
    @if (tabs().length) {
      <vp-tabs [tabs]="tabItems()" [active]="active()" [label]="'Ver ' + heading()" merge="" />
    }
    <div class="fin-top"><ng-content select="[top]" /></div>
  `,
  styles: `
    :host { display: grid; gap: 14px; min-width: 0; }
    .head { display: grid; gap: 8px; padding-top: 8px; }
    h1 { margin: 0; font-size: clamp(30px, 5vw, 48px); font-weight: 600; line-height: 1.05; letter-spacing: -.02em; text-wrap: balance; }
    .question { margin: 0; font-size: 19px; font-weight: 600; color: var(--ink); }
    .lede { margin: 0; max-width: 64ch; font-size: 17px; line-height: 1.5; color: var(--muted); }
    .lede:empty, .lede:has(> [lede]:empty) { display: none; }
    .fin-top { display: grid; gap: 12px; }
    .fin-top:empty { display: none; }
    /* Phones: the strip above already names the screen (its chosen symbol carries the name), so the title and the question would
       repeat it: they stay for screen readers only, and the page starts with what it says. Up to 720px, as the strip's symbol row. */
    @media (max-width: 720px) {
      h1, .question { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
      .head { padding-top: 0; }
    }
  `
})
export class FinHeadComponent {
  /** The section the screen belongs to: Finanças, or Influência (same skeleton). */
  readonly section = input<SectionKey>('financas');
  /** The screen's key in core/site/sections.ts (orcamento | contratos | …, or leis | audicoes | …). */
  readonly screen = input.required<string>();
  /** The heading, when it says more than the card's label (Orçamento do Estado). */
  readonly title = input<string>('');
  /** The files the screen reads, for the checked tag. */
  readonly files = input<({ sources?: Source[] } | null | undefined)[]>([]);
  /** Only files that name their sources go to the checked tag. */
  readonly checked = computed(() => this.files().filter((f): f is { sources: Source[] } => !!f?.sources));
  readonly tabs = input<FinTab[]>([]);
  readonly active = input<string>('');
  /** The tabs as the shared component draws them: an address each (?lista=, or the screen's own route); the first list is the default. */
  readonly tabItems = computed<VpTab[]>(() => this.tabs().map((t, i) => ({ key: t.key, label: t.label, note: t.note, link: t.link, query: t.link ? undefined : { lista: i === 0 ? null : t.key } })));
  private readonly def = computed(() => SECTIONS[this.section()].screens.find(s => s.key === this.screen()));
  readonly heading = computed(() => this.title() || this.def()?.label || '');
  readonly ask = computed(() => this.def()?.ask ?? '');
}
