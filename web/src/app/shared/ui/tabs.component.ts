import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { IconComponent } from '../../core/ui/icon.component';

/**
 * One tab: its `key`, the `label`, an optional few-word `note` under it, a `count` after it, a colour `square` (and `icon` inside it).
 * With `link` / `query` / `fragment` it is an address (an `a`, the choice lives in the URL); with none of them it is a button
 * and `<vp-tabs (picked)>` says which was pressed.
 */
export interface VpTab {
  key: string; label: string; note?: string; count?: number | string; square?: string; icon?: string;
  link?: string | unknown[]; query?: Record<string, string | null>; fragment?: string;
}

/**
 * «Ministérios · Categorias · Municípios» — the ONE underline tabs of the site (docs/design.md §7.0, §7.2). Tabs switch WHICH
 * dataset or page-section the screen shows (each has its own content). A choice that only changes how the SAME data is drawn
 * (a measure, a sort, Resultado / Tipo) is `vp-switch`, never this. The look is `.vp-tabs` in styles.css; the chosen one is green,
 * underlined and `aria-current` (address tabs) or `aria-pressed` (button tabs), so colour is never the only sign.
 */
@Component({
  selector: 'vp-tabs',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, RouterLink, IconComponent],
  host: { style: 'display: block; min-width: 0' },
  template: `
    <nav class="vp-tabs" [attr.aria-label]="label()">
      @for (t of tabs(); track t.key) {
        @if (t.link !== undefined || t.query || t.fragment !== undefined) {
          <a [routerLink]="t.link ?? []" [queryParams]="t.query ?? null" [queryParamsHandling]="t.query ? merge() : ''" [fragment]="t.fragment || undefined"
             [class.on]="t.key === active()" [attr.aria-current]="t.key === active() ? 'page' : null"><ng-container *ngTemplateOutlet="body; context: { $implicit: t }" /></a>
        } @else {
          <button type="button" [class.on]="t.key === active()" [attr.aria-pressed]="t.key === active()" (click)="picked.emit(t.key)"><ng-container *ngTemplateOutlet="body; context: { $implicit: t }" /></button>
        }
      }
    </nav>
    <ng-template #body let-t>
      @if (t.square) { <i class="vt-sq" [style.background]="t.square" aria-hidden="true">@if (t.icon) { <vp-icon [name]="t.icon" /> }</i> }
      <span class="vt-l">{{ t.label }}@if (t.count !== undefined) { <b>{{ t.count }}</b> }</span>
      @if (t.note) { <small>{{ t.note }}</small> }
    </ng-template>`,
})
export class TabsComponent {
  readonly tabs = input.required<VpTab[]>();
  /** The `key` of the chosen tab. */
  readonly active = input<string>('');
  /** What the tabs choose, for screen readers («Ver Contratos», «Subtemas»). */
  readonly label = input<string>('');
  /** Address tabs with a `query`: keep the other query parameters (default) or replace them. */
  readonly merge = input<'merge' | ''>('merge');
  readonly picked = output<string>();
}
