import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, booleanAttribute, input } from '@angular/core';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';

/**
 * «Quem contrata com quem 2025 ⓘ …… [tools] Fontes» — the ONE heading of a section (docs/design.md §7.1, §7.0), the same on every screen.
 * Fixed slots, left to right: the title (`title`, never with the year in it) · a small muted qualifier (`note`: a year, a scope, a count) ·
 * the (i) (project one `<vp-info>`) | on the right: the section's own chooser (project `[tools]`, e.g. a `vp-switch`) and «Fontes»
 * (`src`, the section's receipt: ONE chip per section, merged items). On a phone a heading with tools drops them under the title.
 * The id is what the detail page's index reads (`section .section-head h2[id]`), so the rendered markup is the plain `.section-head`.
 * `level="3"` is the same heading one step down (a sub-section inside a card).
 */
@Component({
  selector: 'vp-section-head',
  // The id goes on the h2/h3 only: as a plain attribute it also stayed on this tag, so every heading's id was on the page twice.
  host: { '[attr.id]': 'null' },
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, SourceChipComponent],
  template: `
    <!-- One body for both levels: an <ng-content> repeated in two branches would project into the last one only. -->
    <ng-template #body><ng-content select="vp-icon" />{{ title() ?? '' }}@if (note() !== null && note() !== '') {<small class="sh-note">{{ note() }}</small>}<ng-content select="vp-info,[info]" /></ng-template>
    <div class="section-head" [class.sm]="level() === 3">
      @if (level() === 3) {
        <h3 [attr.id]="id() || null" [attr.tabindex]="focusable() ? -1 : null"><ng-container *ngTemplateOutlet="body" /></h3>
      } @else {
        <h2 [attr.id]="id() || null" [attr.tabindex]="focusable() ? -1 : null"><ng-container *ngTemplateOutlet="body" /></h2>
      }
      <div class="sh-tools"><ng-content select="[tools]" />@if (src()?.length) {<vp-src [items]="src()!" [title]="srcTitle() || title() || ''" />}</div>
    </div>`,
  styles: `:host { display: contents; }`,
})
export class SectionHeadComponent {
  /** The title. The year or scope goes in `note`, never here. */
  readonly title = input.required<string | null>();
  /** The h id (the detail page's index reads it). Left out for a heading the index does not list. */
  readonly id = input<string | null>(null);
  readonly level = input<2 | 3, 2 | 3 | '2' | '3'>(2, { transform: v => (+v === 3 ? 3 : 2) });
  /** The muted qualifier after the title: «2025», «2025 e 2026, só a câmara», a count. */
  readonly note = input<string | number | null>(null);
  /** The section's receipt: one «Fontes» chip, all the values together. */
  readonly src = input<ReceiptItem[] | null>(null);
  /** What the receipt is called (defaults to the title). */
  readonly srcTitle = input<string>('');
  /** The heading can take focus from a «jump to» link (tabindex -1). */
  readonly focusable = input(false, { transform: booleanAttribute });
}
