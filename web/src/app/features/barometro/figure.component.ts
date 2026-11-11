import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import { Component, OnDestroy, OnInit, computed, inject, input, signal } from '@angular/core';
import { BarometroFile, BarometroSrc } from '../../core/models/derived.models';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { FIGURES } from './barometro.figures';
import { FigureHost } from './figure-host';
import { FRESH, dataDay, ptDate } from './barometro.util';

/** Height of the iframe each embeddable figure asks for (the mini charts of B4 need more room than a bar chart). */
const EMBED_HEIGHT: Record<string, number> = { b1: 460, b2: 460, b3: 440, b4: 720, b10: 560 };

/**
 * The frame every Barómetro figure shares: heading (the #b1… anchor), the figure itself, the freshness line wherever 2026
 * appears, the rule in a quiet «Como se calcula», the data day (R18) and the «Fonte» chip. On the main page the
 * embeddable ones also get «Incorporar»; in an embed that is replaced by the link back.
 */
@Component({
  selector: 'vp-figure',
  standalone: true,
  imports: [SourceChipComponent, NgTemplateOutlet],
  host: { '[class.pg]': 'page()' },
  template: `
    <ng-template #body><div class="fig-body"><ng-content /></div></ng-template>
    @if (page()) {
      <!-- Its own page (L3, docs/design.md §7.9): the head and key facts are the page's; here the sections, with the index on their left. -->
      <section class="fig" [id]="fid()" [attr.aria-labelledby]="fid() + '-h'">
        <div class="section-head">
          <h2 [id]="fid() + '-h'">O gráfico</h2>
          @if (embeddable()) {
            <span class="tools">
              <button type="button" class="embed-btn" [attr.aria-label]="'Copiar o código para incorporar este gráfico no seu site'" (click)="copy()">{{ copied() ? 'Copiado' : 'Copiar código' }}</button>
              <span class="sr-only" role="status">{{ copied() ? 'Código copiado' : '' }}</span>
            </span>
          }
        </div>
        @if (about(); as a) { <p class="section-note">{{ a }}</p> }
        <ng-container *ngTemplateOutlet="body" />
        @if (showsCurrent()) { <p class="hint fresh">{{ fresh }}</p> }
      </section>
      <section class="fig" [attr.aria-labelledby]="fid() + '-rule'">
        <div class="section-head"><h2 [id]="fid() + '-rule'">Como se calcula</h2></div>
        @if (day(); as d) { <p class="section-note">Dados do Portal BASE publicados em {{ date(d) }}.</p> }
        <p class="rule">{{ rule() }}</p>
      </section>
    } @else {
      <section class="fig" [id]="fid()" [attr.aria-labelledby]="fid() + '-h'">
        <div class="section-head">
          <h2 [id]="fid() + '-h'">{{ heading() }}</h2>
          @if (!embed()) {
            <span class="tools">
              <vp-src [items]="items()" [title]="heading()" />
              @if (embeddable()) {
                <button type="button" class="embed-btn" [attr.aria-label]="'Incorporar este gráfico: copia o código para o seu site'" (click)="copy()">{{ copied() ? 'Copiado' : 'Incorporar' }}</button>
                <span class="sr-only" role="status">{{ copied() ? 'Código copiado' : '' }}</span>
              }
            </span>
          }
        </div>
        <ng-container *ngTemplateOutlet="body" />
        @if (showsCurrent()) { <p class="hint fresh">{{ fresh }}</p> }
        <details class="how" [open]="embed()">
          <summary>Como se calcula</summary>
          <p class="hint">{{ rule() }}</p>
        </details>
        @if (day(); as d) { <p class="hint day">Dados do Portal BASE publicados em {{ date(d) }}.</p> }
        @if (embed()) { <a class="back" [href]="'/concorrencia/' + fid()" target="_blank" rel="noopener">Ver no Relator.pt</a> }
      </section>
    }
  `,
  styles: `
    :host { display: block; min-width: 0; }
    :host(.pg) { display: grid; gap: 40px; }
    .fig { display: grid; gap: 12px; align-content: start; min-width: 0; }
    .fig-body { display: grid; gap: 12px; min-width: 0; }
    .rule { margin: 0; font-size: 15px; line-height: 1.5; max-width: 70ch; text-wrap: pretty; }
    .tools { margin-left: auto; display: inline-flex; align-items: baseline; gap: 14px; }
    .embed-btn { padding: 2px 0; border: 0; background: none; font: 600 13px/1.2 var(--sans); color: var(--green); cursor: pointer; text-decoration: underline; text-decoration-color: var(--line-strong); text-underline-offset: 3px; }
    .embed-btn:hover { text-decoration-color: var(--green); }
    .embed-btn:focus-visible { outline: 2px solid var(--green); outline-offset: 3px; border-radius: 2px; }
    .hint { margin: 0; font-size: 13px; line-height: 1.45; color: var(--muted); max-width: 70ch; }
    details > summary { cursor: pointer; display: inline-block; padding: 4px 0; font-weight: 600; font-size: 13px; color: var(--green); text-decoration: underline; text-decoration-color: var(--line-strong); text-underline-offset: 3px; }
    details > summary:focus-visible { outline: 2px solid var(--green); outline-offset: 3px; border-radius: 2px; }
    details > p { margin-top: 6px; }
    .back { justify-self: start; font-size: 14px; font-weight: 600; }
  `
})
export class FigureComponent implements OnInit, OnDestroy {
  private readonly host = inject(FigureHost, { optional: true });
  private readonly doc = inject(DOCUMENT);

  /** Anchor: b1, b2… (the figure's own id in lower case). */
  readonly fid = input.required<string>();
  readonly heading = input.required<string>();
  readonly file = input.required<BarometroFile>();
  readonly rule = input.required<string>();
  readonly src = input.required<BarometroSrc[]>();
  /** The receipt lines the «Fonte» chip opens: one per file read, with the value this file gave. */
  readonly items = input<ReceiptItem[]>([]);
  /** True wherever 2026 appears on screen: the freshness line follows it. */
  readonly showsCurrent = input(false);
  readonly embeddable = input(false);
  readonly embed = input(false);
  /** On the figure's own page (/concorrencia/b1): the page draws the head, the sections are here. */
  readonly page = input(false);
  /** The text of the figure for the iframe's title attribute. */
  readonly embedTitle = input('');

  /** One line on what the figure measures (the list's own words). */
  readonly about = computed(() => FIGURES.find(f => f.slug === this.fid())?.about ?? null);

  ngOnInit(): void {
    if (this.page()) this.host?.shown.set({ heading: this.heading, items: this.items });
  }
  ngOnDestroy(): void { if (this.page()) this.host?.shown.set(null); }

  readonly fresh = FRESH;
  readonly date = ptDate;
  readonly day = computed(() => dataDay(this.file(), this.src()));
  readonly copied = signal(false);

  /** The one line a site owner pastes. No script, no tracking: an iframe on this site's own embed route. */
  readonly code = computed(() => {
    const id = this.fid(), t = (this.embedTitle() || this.heading()).replace(/"/g, '&quot;');
    return `<iframe src="https://relator.pt/barometro/embed/${id}" width="100%" height="${EMBED_HEIGHT[id] ?? 460}" style="border:0" title="${t}"></iframe>`;
  });

  copy(): void {
    const text = this.code();
    const done = () => { this.copied.set(true); setTimeout(() => this.copied.set(false), 2500); };
    const nav = this.doc.defaultView?.navigator;
    if (nav?.clipboard?.writeText) nav.clipboard.writeText(text).then(done, () => this.fallback(text, done));
    else this.fallback(text, done);
  }

  /** No clipboard API (an old browser, an insecure page): select a hidden textarea and copy. */
  private fallback(text: string, done: () => void): void {
    const ta = this.doc.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
    this.doc.body.appendChild(ta);
    ta.select();
    try { if (this.doc.execCommand('copy')) done(); } finally { ta.remove(); }
  }
}
