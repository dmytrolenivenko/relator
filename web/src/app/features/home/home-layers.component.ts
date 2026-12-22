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
import { eurMillions as eurM } from '../../core/format';
import { AREA_SHORT } from '../financas/fin-format';
import { todayIso } from '../influencia/influencia.util';
import { MONTH_SHORT } from '../temas/tema-slice';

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
    <section [class.ask]="!hub()" [attr.aria-labelledby]="hub() ? null : 'layers-title'" [attr.aria-label]="hub() ? 'Secções' : null">
      @if (!hub()) {
        <!-- The home's Acompanhar step (owner, 04-12-2026): named as the menu names it, for whoever wants to understand the country. -->
        <div class="acc-head">
          <div>
            <h2 id="layers-title">Vê o país em pormenor</h2>
          </div>
        </div>
      }
      <ul class="hub-cards" [class.tight]="hub()">
        <li><a class="hub-card" routerLink="/parlamento" [style.--sec]="tint.parlamento" [style.--band]="band.parlamento">
          <span class="hub-k"><vp-icon name="parlamento" />Quem decide</span>
          <div class="hub-row">
            @if (hub()) {
              @if (votes(); as v) { <p class="hub-n"><b>{{ nf(v) }}</b> <span>votações<span class="long"> na generalidade nesta legislatura</span></span></p> }
            } @else {
              @if (people(); as p) { <p class="hub-n"><b>{{ p.deputies }}</b> deputados@if (p.ministers) { <span class="sep">·</span><b>{{ p.ministers }}</b> ministros }</p> }
              @if (contested(); as c) { <p class="hub-fact"><b>{{ c }}%</b> das {{ nf(votes() ?? 0) }} votações sem unanimidade</p> }
            }
            @if (hub() && contested(); as c) {
              <span class="viz"><small><b>{{ c }}%</b> sem unanimidade</small><span class="bar-track" aria-hidden="true"><i [style.width.%]="c"></i></span></span>
            }
          </div>
        </a></li>
        <li><a class="hub-card" routerLink="/financas" [style.--sec]="tint.financas" [style.--band]="band.financas">
          <span class="hub-k"><vp-icon name="financas" />Quem paga</span>
          <div class="hub-row">
            @if (money(); as m) { <p class="hub-n"><b>{{ m }}</b> <span>no Orçamento <span class="long">do Estado </span>de {{ year() }}</span></p> }
            @if (!hub() && topArea(); as a) { <p class="hub-fact">A maior parte: <b>{{ a.name }}</b>, {{ a.pct }}%</p> }
            @if (hub() && topArea(); as a) {
              <span class="viz"><small><b>{{ a.pct }}%</b> {{ a.name }}</small><span class="bar-track" aria-hidden="true"><i [style.width.%]="a.pct"></i></span></span>
            }
          </div>
        </a></li>
        <li><a class="hub-card" routerLink="/influencia" [style.--sec]="tint.influencia" [style.--band]="band.influencia">
          <span class="hub-k"><vp-icon name="influencia" />Quem influencia</span>
          <div class="hub-row">
            @if (open(); as o) {
              @if (hub()) { <p class="hub-n"><b>{{ nf(o.open) }}</b> <span>{{ o.open === 1 ? 'lei aberta' : 'leis abertas' }} <span class="long">a contributos </span>hoje</span></p><p class="hub-fact and"><b>{{ nf(o.laws) }}</b> com alguém ouvido</p> }
              @else {
                <p class="hub-n"><b>{{ nf(o.open) }}</b> {{ o.open === 1 ? 'lei aberta' : 'leis abertas' }} à tua opinião</p>
                @if (o.closes) { <p class="hub-fact">A próxima fecha a <b>{{ o.closes }}</b></p> }
              }
            }
            @if (hub() && open()?.closes; as d) {
              <span class="viz"><small>a próxima fecha a</small><b class="when">{{ d }}</b></span>
            }
          </div>
        </a></li>
      </ul>
      @if (!hub()) { <a class="go-all" routerLink="/acompanhar">Acompanhar ›</a> }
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
    .go-all { display: inline-flex; justify-self: start; margin-top: 6px; align-items: center; justify-content: center; min-height: 48px; padding: 0 26px; border-radius: 10px; border: 2px solid var(--game); background: #fff; color: var(--green); font-weight: 700; font-size: 17px; text-decoration: none; }
    .go-all:hover { background: var(--green-soft); }
    .go-all:focus-visible { outline: 2px solid var(--green); outline-offset: 2px; }
    @media (max-width: 560px) { .go-all { width: 100%; justify-content: center; } }
    .hub-ask { margin: 0; font-size: 17px; font-weight: 600; line-height: 1.3; color: var(--ink); }
    .hub-use { margin: 0; font-size: 14px; line-height: 1.45; color: var(--muted); }
    .hub-row { display: contents; }
    .viz { display: none; }
    /* Home: one plain fact under the number (no bar: a bar would need a colour that means something). */
    .hub-fact { margin: 0; font-size: 14px; line-height: 1.4; color: var(--muted); }
    .hub-fact b { color: var(--ink); font-weight: 600; }
    .sep { margin: 0 2px; color: var(--muted); }
    /* The home's cards (07-12-2026, owner picked option A of docs/prototipos/home-pormenor-2026-12-07.html): each in its section's soft colour,
       its symbol in a filled circle, a bigger number. /acompanhar (hub) keeps its own cards. */
    .ask .hub-card { gap: 6px; padding: 18px 20px; border-radius: 16px; background: var(--band); border-color: color-mix(in srgb, var(--sec) 22%, #fff); box-shadow: none; }
    .ask .hub-card:hover { border-color: var(--sec); box-shadow: 0 0 0 1px var(--sec); transform: none; }
    .ask .hub-k { font-size: 18px; font-weight: 700; justify-content: flex-start; align-items: center; gap: 10px; }
    .ask .hub-k vp-icon { display: grid; place-items: center; width: 36px; height: 36px; border-radius: 50%; background: var(--sec); color: #fff; font-size: 20px; }
    .ask .hub-n { margin-top: 6px; }
    .ask .hub-n b { font-size: 38px; font-weight: 700; }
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
