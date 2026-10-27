import { Component, computed, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { DerivedService } from '../../core/derived.service';
import { CategoryDetailComponent } from './category-detail.component';
import { marketsOf } from './categoria.util';

/**
 * One category opened in place wherever a CPV division is named (a row of a Barómetro figure): the same answers and lists as in
 * Contratos › Categorias, read from the same files, and a link to the category in that list. The reader never leaves the page to see it.
 */
@Component({
  selector: 'vp-category-inline',
  standalone: true,
  imports: [RouterLink, CategoryDetailComponent],
  template: `
    @if (data(); as d) {
      @if (market(); as m) {
        <vp-category-detail [market]="m" [nation]="d.nation" [file]="file()!" />
        <a class="strip-go" routerLink="/contratos" [queryParams]="{ lista: 'categorias', abrir: m.code }" fragment="lista">{{ m.name }} ao lado das outras categorias ›</a>
      } @else {
        <p class="hint">Sem contratos desta categoria em {{ d.nation.year }}.</p>
      }
    } @else if (file() === null) {
      <p class="hint">As categorias de contratos não estão disponíveis.</p>
    } @else {
      <p class="hint" data-loading>A carregar…</p>
    }
  `,
  styles: `
    :host { display: grid; gap: 16px; min-width: 0; }
    .hint { margin: 0; font-size: 13px; color: var(--muted); }
  `
})
export class CategoryInlineComponent {
  /** The 2-digit CPV division. */
  readonly code = input.required<string>();
  private readonly derived = inject(DerivedService);
  readonly file = toSignal(this.derived.categorias$);
  private readonly barometro = toSignal(this.derived.barometro$);
  readonly data = computed(() => { const f = this.file(); return f ? marketsOf(f, this.barometro()) : null; });
  readonly market = computed(() => this.data()?.markets.find(m => m.code === this.code()) ?? null);
}
