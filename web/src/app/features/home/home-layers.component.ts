import { Component, computed, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { BudgetService } from '../../core/data/budget.service';
import { IconComponent } from '../../core/ui/icon.component';
import { SECTIONS } from '../../core/site/sections';
import { InfluenceService } from '../../core/data/influence.service';
import { SummaryService } from '../../core/data/summary.service';
import { GovernoService } from '../../core/data/governo.service';
import { nf } from '../barometro/barometro.util';
import { AREA_SHORT } from '../financas/fin-format';
import { todayIso } from '../influencia/influencia.util';
import { MONTH_SHORT } from '../temas/tema-slice';

/** The budget's totals are in millions of euros: "104200" → "104,2 mil M€" (as the Orçamento and Finanças pages write it). */
const eurM = (m: number): string => Math.abs(m) >= 1000
  ? `${(m / 1000).toLocaleString('pt-PT', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} mil M€`
  : `${Math.round(m).toLocaleString('pt-PT')} M€`;

/**
 * The three questions the site answers, one card each, with one live number: who decides (Parlamento), who pays (Finanças) and
 * who influences (Influência). Each card leads to its tab. Every number is read from a file the tab itself already loads; a card
 * whose file is missing shows no number, never a placeholder. On the home (03-12-2026, plain on purpose): no repeated heading words,
 * no list of screens; the number, then one plain fact line (Quem decide: deputies and ministers, then the share without unanimity;
 * Quem paga: the biggest area; Quem influencia: when the next consultation closes).
 */
@Component({
  selector: 'vp-home-layers',
  standalone: true,
  imports: [RouterLink, IconComponent],
  template: `
    <section [attr.aria-labelledby]="hub() ? null : 'layers-title'" [attr.aria-label]="hub() ? 'Secções' : null">
      @if (!hub()) {
        <!-- The home's Acompanhar step (owner, 04-12-2026): named as the menu names it, for whoever wants to understand the country. -->
        <div class="acc-head">
          <div>
            <p class="kick">Acompanhar · para quem quer perceber o país</p>
            <h2 id="layers-title">Vê o país em pormenor</h2>
            <p class="lede">Quem decide, quem paga e quem influencia. Cada número com a fonte oficial.</p>
          </div>
          <a class="go-all" routerLink="/acompanhar">Acompanhar ›</a>
        </div>
      }
      <ul class="hub-cards" [class.tight]="hub()">
        <li><a class="hub-card" routerLink="/parlamento" [style.--sec]="hub() ? tint.parlamento : null" [style.--band]="hub() ? band.parlamento : null">
          <span class="hub-k">@if (hub()) { <vp-icon name="parlamento" /> }Quem decide</span>
          <p class="hub-ask">Que lei foi votada, quem a propôs e como votou cada partido?</p>
          <div class="hub-row">
            @if (hub()) {
              @if (votes(); as v) { <p class="hub-n"><b>{{ v }}</b> votações<span class="long"> na generalidade nesta legislatura</span></p> }
            } @else {
              @if (people(); as p) { <p class="hub-n"><b>{{ p.deputies }}</b> deputados@if (p.ministers) { <span class="sep">·</span><b>{{ p.ministers }}</b> ministros }</p> }
              @if (contested(); as c) { <p class="hub-fact"><b>{{ c }}%</b> das {{ nf(votes() ?? 0) }} votações sem unanimidade</p> }
            }
            @if (hub() && contested(); as c) {
              <span class="viz"><small><b>{{ c }}%</b> sem unanimidade</small><span class="trk" aria-hidden="true"><i [style.width.%]="c"></i></span></span>
            }
          </div>
          @if (hub()) { <p class="hub-use">Parlamento: partidos, deputados, votações, iniciativas e Governo.</p> }
        </a></li>
        <li><a class="hub-card" routerLink="/financas" [style.--sec]="hub() ? tint.financas : null" [style.--band]="hub() ? band.financas : null">
          <span class="hub-k">@if (hub()) { <vp-icon name="financas" /> }Quem paga</span>
          <p class="hub-ask">Para onde vai o meu dinheiro, e a quem?</p>
          <div class="hub-row">
            @if (money(); as m) { <p class="hub-n"><b>{{ m }}</b> <span>no Orçamento <span class="long">do Estado </span>de {{ year() }}</span></p> }
            @if (!hub() && topArea(); as a) { <p class="hub-fact">A maior parte: <b>{{ a.name }}</b>, {{ a.pct }}%</p> }
            @if (hub() && topArea(); as a) {
              <span class="viz"><small><b>{{ a.pct }}%</b> {{ a.name }}</small><span class="trk" aria-hidden="true"><i [style.width.%]="a.pct"></i></span></span>
            }
          </div>
          @if (hub()) { <p class="hub-use">Finanças: o Orçamento, os contratos, a concorrência e os contratos a terminar.</p> }
        </a></li>
        <li><a class="hub-card" routerLink="/influencia" [style.--sec]="hub() ? tint.influencia : null" [style.--band]="hub() ? band.influencia : null">
          <span class="hub-k">@if (hub()) { <vp-icon name="influencia" /> }Quem influencia</span>
          <p class="hub-ask">Quem foi ouvido sobre cada lei, e onde posso dar a minha opinião?</p>
          <div class="hub-row">
            @if (open(); as o) {
              @if (hub()) { <p class="hub-n"><b>{{ nf(o.open) }}</b> {{ o.open === 1 ? 'lei aberta' : 'leis abertas' }} <span class="long">a contributos </span>hoje<span class="and">; <b>{{ nf(o.laws) }}</b> com alguém ouvido</span></p> }
              @else {
                <p class="hub-n"><b>{{ nf(o.open) }}</b> {{ o.open === 1 ? 'lei aberta' : 'leis abertas' }} à tua opinião</p>
                @if (o.closes) { <p class="hub-fact">A próxima fecha a <b>{{ o.closes }}</b></p> }
              }
            }
            @if (hub() && open()?.closes; as d) {
              <span class="viz"><small>a próxima fecha a</small><b class="when">{{ d }}</b></span>
            }
          </div>
          @if (hub()) { <p class="hub-use">Influência: pareceres, audições, audiências e consultas públicas.</p> }
        </a></li>
      </ul>
    </section>
  `,
  styles: `
    :host { display: block; }
    /* No rule under this heading: it has no sources to sit beside, and the cards right under it are their own frame. */
    section { display: grid; gap: 14px; }
    /* The home's heading: the same head as the explainer and Vota tu bands beside it (kicker, title, line, a button on the right). */
    .acc-head { display: flex; flex-wrap: wrap; align-items: end; justify-content: space-between; gap: 14px 24px; margin-bottom: 10px; }
    .kick { margin: 0 0 4px; font-size: 12px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--green); }
    .acc-head h2 { margin: 0; font-size: clamp(24px, 3vw, 32px); line-height: 1.08; letter-spacing: -.02em; }
    .lede { margin: 8px 0 0; font-size: 15px; color: var(--muted); }
    .go-all { display: inline-flex; align-items: center; min-height: 46px; padding: 0 22px; border-radius: 999px; border: 1.5px solid var(--green); color: var(--green); font-weight: 700; text-decoration: none; }
    .go-all:hover { background: var(--green-soft); }
    .go-all:focus-visible { outline: 2px solid var(--green); outline-offset: 2px; }
    @media (max-width: 560px) { .go-all { width: 100%; justify-content: center; } }
    .hub-ask { margin: 0; font-size: 17px; font-weight: 600; line-height: 1.3; color: var(--ink); }
    .hub-use { margin: 0; font-size: 14.5px; line-height: 1.45; color: var(--muted); }
    .hub-row { display: contents; }
    .viz { display: none; }
    /* Home: one plain fact under the number (no bar: a bar would need a colour that means something). */
    .hub-fact { margin: 0; font-size: 14.5px; line-height: 1.4; color: var(--muted); }
    .hub-fact b { color: var(--ink); font-weight: 600; }
    .sep { margin: 0 2px; color: var(--muted); }
  `
})
export class HomeLayersComponent {
  /** On /acompanhar: no heading of its own (the page's h1 says it), and each card carries its section's symbol and tint, as the
   *  section landing pages do. The home page keeps its plain cards (docs/design.md §4.5). */
  readonly hub = input(false);
  readonly tint = { parlamento: SECTIONS.parlamento.tint, financas: SECTIONS.financas.tint, influencia: SECTIONS.influencia.tint };
  readonly band = { parlamento: SECTIONS.parlamento.band, financas: SECTIONS.financas.band, influencia: SECTIONS.influencia.band };
  readonly nf = nf;
  private readonly summary = toSignal(inject(SummaryService).file$);
  private readonly budget = toSignal(inject(BudgetService).file$);
  private readonly influence = toSignal(inject(InfluenceService).optional$);

  /** On /acompanhar each number gets one named fact beside it (a phone shows it; docs/design.md §6.1), never an unlabelled shape. */
  /** Share of the votes that were not unanimous, the same "contested" count as the party pages. */
  readonly contested = computed(() => {
    const n = this.summary()?.numbers;
    return n?.votes?.value ? Math.round(100 * n.contested.value / n.votes.value) : null;
  });
  /** The biggest area of the year's budget and its share of the total. */
  readonly topArea = computed(() => {
    const y = this.latest();
    if (!y || !y.plan.total) return null;
    const [code, m] = Object.entries(y.plan.byArea).sort((a, b) => b[1] - a[1])[0] ?? [];
    return code ? { name: AREA_SHORT[code] ?? code, pct: Math.round(100 * m / y.plan.total) } : null;
  });

  readonly votes = computed(() => this.summary()?.numbers?.votes?.value ?? null);

  private readonly governo = toSignal(inject(GovernoService).optional$);
  /** Quem decide, on the home: the seats (summary.json) and the ministries of the Government in office (governo.json; none: left out). */
  readonly people = computed(() => {
    const seats = this.summary()?.numbers?.seats?.value;
    return seats ? { deputies: seats, ministers: this.governo()?.ministries.length ?? null } : null;
  });

  private readonly latest = computed(() => this.budget()?.years.at(-1) ?? null);
  readonly year = computed(() => this.latest()?.year ?? null);
  readonly money = computed(() => { const y = this.latest(); return y ? eurM(y.plan.total) : null; });

  readonly open = computed(() => {
    const f = this.influence(), t = todayIso();
    if (!f) return null;
    const open = new Set(f.consultations.filter(c => c.from && c.to && c.from <= t && t <= c.to).map(c => c.ini));
    const touched = new Set([...f.opinions.map(o => o.ini), ...f.consultations.map(c => c.ini),
      ...[...f.audicoes, ...f.audiencias].flatMap(h => h.ini)]);
    const end = f.consultations.filter(c => c.from && c.to && c.from <= t && t <= c.to).map(c => c.to!).sort()[0];
    const closes = end ? `${+end.slice(8, 10)} ${MONTH_SHORT[+end.slice(5, 7) - 1]}` : null;
    return { open: open.size, laws: touched.size, closes };
  });
}
