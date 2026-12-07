import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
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
 * (`ask` in core/site/sections.ts), the answer in one line (projected `[lede]`), the checked tag; then the screen's lists as underline
 * tabs, when it has more than one (Contratos), each in the address (?lista=); then the scope buttons and the key numbers
 * (projected `[top]`: `.choice` + `dl.strip.facts`). A reader always finds the same four things in the same place.
 */
@Component({
  selector: 'vp-fin-head',
  standalone: true,
  imports: [RouterLink, CheckedTagComponent],
  template: `
    <header class="head">
      <h1>{{ heading() }}</h1>
      <p class="question">{{ ask() }}</p>
      <p class="lede"><ng-content select="[lede]" /></p>
      @if (checked().length) { <vp-checked [files]="checked()" /> }
    </header>
    @if (tabs().length) {
      <nav class="fin-tabs" [attr.aria-label]="'Ver ' + heading()">
        @for (t of tabs(); track t.key; let first = $first) {
          <a [routerLink]="t.link ?? []" [queryParams]="t.link ? null : { lista: first ? null : t.key }" queryParamsHandling="" [class.on]="t.key === active()" [attr.aria-current]="t.key === active() ? 'page' : null">{{ t.label }}@if (t.note) { <small>{{ t.note }}</small> }</a>
        }
      </nav>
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
    /* Contratos' lists: the site's underline tabs (.view-tabs), larger, each with its few-word note under the name. */
    .fin-tabs { display: flex; gap: 4px 28px; min-width: 0; overflow-x: auto; scrollbar-width: none; border-bottom: 1px solid var(--line); }
    .fin-tabs::-webkit-scrollbar { display: none; }
    .fin-tabs a { display: grid; gap: 1px; padding: 10px 2px 9px; margin-bottom: -1px; border-bottom: 3px solid transparent; font-size: 18px; font-weight: 600; line-height: 1.2; color: var(--ink); text-decoration: none; white-space: nowrap; transition: color .15s, border-color .15s; }
    .fin-tabs a small { font-size: 13px; font-weight: 400; color: var(--muted); }
    .fin-tabs a:hover { color: var(--green); }
    .fin-tabs a.on { color: var(--green); border-bottom-color: var(--green); }
    .fin-top { display: grid; gap: 12px; }
    .fin-top:empty { display: none; }
    @media (max-width: 560px) { .fin-tabs { gap: 4px 18px; } .fin-tabs a { font-size: 16px; } }
    /* Narrow phones: the grey line under each tab is the part that gets cut mid-word; the tab names alone fit. */
    @media (max-width: 360px) { .fin-tabs a small { display: none; } }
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
  private readonly def = computed(() => SECTIONS[this.section()].screens.find(s => s.key === this.screen()));
  readonly heading = computed(() => this.title() || this.def()?.label || '');
  readonly ask = computed(() => this.def()?.ask ?? '');
}
