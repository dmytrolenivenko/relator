import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { BudgetService } from '../../core/budget.service';
import { InfluenceService } from '../../core/influence.service';
import { SummaryService } from '../../core/summary.service';
import { nf } from '../barometro/barometro.util';
import { todayIso } from '../influencia/influencia.util';

/** The budget's totals are in millions of euros: "104200" → "104,2 mil M€" (as the Orçamento and Finanças pages write it). */
const eurM = (m: number): string => Math.abs(m) >= 1000
  ? `${(m / 1000).toLocaleString('pt-PT', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} mil M€`
  : `${Math.round(m).toLocaleString('pt-PT')} M€`;

/**
 * The three questions the site answers, one card each, with one live number: who decides (Parlamento), who pays (Finanças) and
 * who influences (Influência). Each card leads to its tab. Every number is read from a file the tab itself already loads; a card
 * whose file is missing shows no number, never a placeholder.
 */
@Component({
  selector: 'vp-home-layers',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section aria-labelledby="layers-title">
      <div class="section-head"><h2 id="layers-title">Quem decide, quem paga, quem influencia</h2></div>
      <ul class="hub-cards">
        <li><a class="hub-card" routerLink="/parlamento">
          <span class="hub-k">Quem decide</span>
          <p class="hub-ask">Que lei foi votada, quem a propôs e como votou cada partido?</p>
          @if (votes(); as v) { <p class="hub-n"><b>{{ v }}</b> votações na generalidade nesta legislatura</p> }
          <p class="hub-use">Parlamento: partidos, deputados, votações e iniciativas.</p>
        </a></li>
        <li><a class="hub-card" routerLink="/financas">
          <span class="hub-k">Quem paga</span>
          <p class="hub-ask">Para onde vai o dinheiro público e a quem?</p>
          @if (money(); as m) { <p class="hub-n"><b>{{ m }}</b> no Orçamento do Estado de {{ year() }}</p> }
          <p class="hub-use">Finanças: o Orçamento, os contratos, a concorrência e os contratos a terminar.</p>
        </a></li>
        <li><a class="hub-card" routerLink="/influencia">
          <span class="hub-k">Quem influencia</span>
          <p class="hub-ask">Quem foi ouvido sobre cada lei, e onde posso dar a minha opinião?</p>
          @if (open(); as o) { <p class="hub-n"><b>{{ nf(o.open) }}</b> {{ o.open === 1 ? 'lei aberta' : 'leis abertas' }} a contributos hoje; <b>{{ nf(o.laws) }}</b> com alguém ouvido</p> }
          <p class="hub-use">Influência: pareceres, audições, audiências e consultas públicas.</p>
        </a></li>
      </ul>
    </section>
  `,
  styles: `
    :host { display: block; }
    /* No rule under this heading: it has no sources to sit beside, and the cards right under it are their own frame. */
    section { display: grid; gap: 14px; }
    .section-head { padding-bottom: 0; border-bottom: 0; }
    .hub-ask { margin: 0; font-size: 17px; font-weight: 600; line-height: 1.3; color: var(--ink); }
    .hub-use { margin: 0; font-size: 14.5px; line-height: 1.45; color: var(--muted); }
  `
})
export class HomeLayersComponent {
  readonly nf = nf;
  private readonly summary = toSignal(inject(SummaryService).file$);
  private readonly budget = toSignal(inject(BudgetService).file$);
  private readonly influence = toSignal(inject(InfluenceService).optional$);

  readonly votes = computed(() => this.summary()?.numbers?.votes?.value ?? null);

  private readonly latest = computed(() => this.budget()?.years.at(-1) ?? null);
  readonly year = computed(() => this.latest()?.year ?? null);
  readonly money = computed(() => { const y = this.latest(); return y ? eurM(y.plan.total) : null; });

  readonly open = computed(() => {
    const f = this.influence(), t = todayIso();
    if (!f) return null;
    const open = new Set(f.consultations.filter(c => c.from && c.to && c.from <= t && t <= c.to).map(c => c.ini));
    const touched = new Set([...f.opinions.map(o => o.ini), ...f.consultations.map(c => c.ini),
      ...[...f.audicoes, ...f.audiencias].flatMap(h => h.ini)]);
    return { open: open.size, laws: touched.size };
  });
}
