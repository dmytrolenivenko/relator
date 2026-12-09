import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { ExplicacaoItem } from '../../core/models/explicacoes.models';
import { naPraticaLines } from './na-pratica';

/** "10 000" never breaks across two lines: a no-break space between digit groups. */
const keep = (t: string): string => t.replace(/(\d) (?=\d{3}(?!\d))/g, '$1 ');

/**
 * The one «Ler mais» of a law's explanation (owner, 07-12-2026, for the whole app): the simple title and the card text are what a
 * law shows everywhere; this button opens the six sections, in this order: Hoje · O que mudaria · Quem seria afetado · Porquê ·
 * Quando · Na prática. The law's page and the opened list row both use it, so the two never differ again. Only the new package
 * format; a law without one keeps its summary as before.
 */
@Component({
  selector: 'vp-expl-more',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <details class="fold em">
      <summary>Ler mais</summary>
      <div class="fold-body em-b">
        <div><h3>Hoje</h3><p>{{ k(x().hoje) }}</p></div>
        <div><h3>O que mudaria</h3>
          @if (x().oQueMudaria.length > 1) { <ul>@for (m of x().oQueMudaria; track $index) { <li>{{ k(m) }}</li> }</ul> }
          @else { <p>{{ k(x().oQueMudaria[0]) }}</p> }
        </div>
        <div><h3>Quem seria afetado</h3><p>{{ k(x().quemSeriaAfetado) }}</p></div>
        <div><h3>Porquê, segundo quem propõe</h3><p>{{ k(x().porque) }}</p></div>
        <div><h3>Quando</h3><p>{{ k(x().quando) }}</p></div>
        @if (practice().length) {
          <div><h3>Na prática</h3>
            @for (l of practice(); track $index) { <p [class.dif]="l.label === 'Diferença'">@if (l.label) { <span class="kk">{{ l.label }}:</span> }{{ k(l.text) }}</p> }
          </div>
        }
      </div>
    </details>
  `,
  styles: `
    :host { display: block; }
    details.fold.em { background: var(--surface); border-color: var(--green-line); }
    details.fold.em > summary { font-size: 15px; padding: 10px 14px; }
    .em-b h3 { margin: 0 0 2px; font-size: 14px; font-weight: 700; }
    .em-b p { margin: 0; font-size: 16px; line-height: 1.55; }
    .em-b ul { margin: 0; padding-left: 20px; display: grid; gap: 6px; font-size: 16px; line-height: 1.55; }
    .kk { color: var(--muted); margin-right: 4px; }
    .dif { font-weight: 600; }
  `
})
export class ExplMoreComponent {
  readonly x = input.required<ExplicacaoItem>();
  readonly practice = computed(() => naPraticaLines(this.x().naPratica));
  k = keep;
}
