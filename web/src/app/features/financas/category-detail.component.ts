import { Component, computed, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CategoriasFile, CategoryParty } from '../../core/models/derived.models';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { ClampDirective } from '../../core/clamp.directive';
import { nf, ptDate, yearLabel } from '../barometro/barometro.util';
import { Market, Nation, answers, categoryReceipts } from './categoria.util';
import { BASE_URL, eurS } from './fin-format';

/**
 * One market (a CPV division), as answers first and lists second: what was spent and how it moved, who takes the money, whether
 * there was a tender and competition, whether the same pairs keep winning, the wall at 20 000 €, when it is bought. Each answer
 * sits beside its reference (all categories, or their median) as a .vs-bar, with the comparison in words. Then who sells and who
 * buys, by amount only (R16), and the biggest contracts. Inline wherever a category opens (`page` false: 5 + 5 + 3), whole in the Contratos list (`page` true: 10 + 10 + 5).
 */
@Component({
  selector: 'vp-category-detail',
  standalone: true,
  imports: [RouterLink, SourceChipComponent, ClampDirective],
  template: `
    @let m = market();
    <!-- Year by year: the money and how much of it was without a tender (was the category's own page, now here). -->
    <ul class="hbars years">
      @for (y of years(); track y.year) {
        <li class="hbar">
          <span class="hbar-label">{{ yearLabel(y.year) }}<small><span class="sep"> · </span>{{ nf(y.contracts) }} contratos · {{ nf(y.direct) }} sem concurso</small></span>
          <span class="hbar-track"><i data-grow="x" [style.width.%]="y.pct"></i></span>
          <span class="hbar-n">{{ eur(y.euros) }}</span>
        </li>
      }
    </ul>
    <ul class="answers">
      @for (a of qa(); track a.key) {
        <li>
          <div>
            <p class="answer-q">{{ a.q }}</p>
            <p class="answer-t">{{ a.text }}</p>
          </div>
          @if (a.bar; as b) {
            <div class="answer-v">
              <span class="answer-n"><b>{{ b.value }}</b>@if (a.vs) { <span class="vs-word">{{ vsWord(a.vs) }}</span> }</span>
              <span class="vs-bar" role="img" [attr.aria-label]="b.value + ' · ' + b.ref"><i class="fill" data-grow="x" [style.width.%]="b.pct"></i>@if (b.tick !== null) { <i class="tick" [style.left]="'calc(' + b.tick + '% - 1.5px)'"></i> }</span>
              <span class="answer-n">{{ b.ref }}</span>
            </div>
          }
        </li>
      }
    </ul>

    <div class="sides">
      @for (side of sides(); track side.key) {
        <section [attr.aria-labelledby]="'h-' + side.key + '-' + m.code">
          <div class="section-head sm">
            <h3 [id]="'h-' + side.key + '-' + m.code">{{ side.title }}</h3>
            <vp-src [items]="receipts(['top'], side.title, nf(side.list.length) + ' nomes')" [title]="side.title + ' em ' + m.name" />
          </div>
          @if (side.list.length) {
            <ol class="rank-list">
              @for (p of side.list.slice(0, cap(side.key, side.list.length)); track p.nif; let i = $index) {
                <li class="rank-row">
                  <span class="rank-pos">{{ i + 1 }}</span>
                  <span class="rank-who">
                    @if (p.linked) { <a class="rank-name" [routerLink]="['/entidade', p.nif]">{{ p.name }}</a> } @else { <span class="rank-name">{{ p.name }}</span> }
                    <span class="rank-meta">{{ nf(p.contracts ?? 0) }} {{ p.contracts === 1 ? 'contrato' : 'contratos' }}</span>
                  </span>
                  <span class="rank-bar"><i data-grow="x" [style.width.%]="100 * (p.euros ?? 0) / side.max"></i></span>
                  <span class="rank-value sm">{{ eur(p.euros ?? 0) }}</span>
                </li>
              }
            </ol>
            @if (cap(side.key, side.list.length) < side.list.length) { <button type="button" class="see-all" (click)="more.set(more().concat(side.key))">Ver mais</button> }
            <p class="foot">{{ side.foot }}</p>
          } @else {
            <p class="foot">Nenhuma empresa ou organismo com NIF a nomear.</p>
          }
        </section>
      }
    </div>

    @if (biggest().length) {
      <section [attr.aria-labelledby]="'h-big-' + m.code">
        <div class="section-head sm">
          <h3 [id]="'h-big-' + m.code">Maiores contratos</h3>
          <vp-src [items]="receipts(['biggest'], 'Maiores contratos', nf(biggest().length))" [title]="'Maiores contratos em ' + m.name" />
        </div>
        <!-- The biggest contracts as bars by amount: the object (one line, the whole text on tap) opens the contract on the Portal BASE, the names open their pages. -->
        <ol class="rank-list big">
          @for (b of biggest(); track b.id; let i = $index) {
            <li class="rank-row">
              <span class="rank-pos">{{ i + 1 }}</span>
              <span class="rank-who">
                <a class="rank-name obj" [class.clamp-3]="!unclamped().has(b.id)" [href]="baseUrl(b.id)" target="_blank" rel="noopener" [title]="b.object ?? ''" (vpClamp)="setOverflow(b.id, $event)">{{ b.object ?? (b.objectOmitted ? 'Objeto omitido: pode conter dados pessoais' : 'Sem objeto indicado') }} ↗</a>
                <span class="rank-meta">
                  @if (b.buyer.linked) { <a [routerLink]="['/entidade', b.buyer.nif]">{{ b.buyer.name }}</a> } @else { <span>{{ b.buyer.name }}</span> }
                  <span aria-hidden="true">→</span>
                  @for (h of b.holders; track h.nif; let last = $last) {
                    @if (h.linked) { <a [routerLink]="['/entidade', h.nif]">{{ h.name }}</a> } @else { <span>{{ h.name }}</span> }@if (!last) {<span>,</span>}
                  }
                  · {{ b.procedure }}@if (b.date) { · {{ date(b.date) }} }
                </span>
              </span>
              <span class="rank-bar"><i data-grow="x" [style.width.%]="100 * b.euros / bigMax()"></i></span>
              <span class="rank-value sm">{{ eur(b.euros) }}</span>
            </li>
          }
        </ol>
      </section>
    }
  `,
  styleUrls: ['./rows.phone.css', './answers.phone.css'],
  styles: `
    :host { display: grid; gap: 22px; min-width: 0; }
    .sides { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 22px 32px; }
    .sides > section { display: grid; gap: 8px; align-content: start; min-width: 0; }
    .section-head.sm h3 { margin: 0; font-size: 17px; font-weight: 600; }
    .section-head.sm h3 small { margin-left: 6px; font-size: 13px; font-weight: 400; color: var(--muted); }
    .rank-list .rank-row { grid-template-columns: 1.6em minmax(0, 1.5fr) minmax(40px, 1fr) auto; grid-template-areas: "pos who bar value"; padding: 8px 2px; }
    .rank-name { font-size: 14.5px; overflow-wrap: anywhere; }
    a.rank-name { color: var(--green); text-decoration: none; }
    a.rank-name:hover { text-decoration: underline; text-underline-offset: 3px; }
    .rank-bar i { background: var(--green-2); }
    .rank-value.sm { font-size: 15px; font-variant-numeric: normal; }
    .big .rank-row { grid-template-columns: 1.6em minmax(0, 2fr) minmax(40px, 1fr) auto; grid-template-areas: "pos who bar value"; align-items: start; padding: 9px 2px; }
    .big .rank-name.obj { font-size: 14px; font-weight: 500; color: var(--ink); text-decoration: none; -webkit-line-clamp: 2; overflow-wrap: anywhere; }
    .big .rank-name.obj:hover { color: var(--green); text-decoration: underline; text-underline-offset: 3px; }
    .big .rank-bar { margin-top: 7px; }
    .big .rank-meta a { color: var(--green); font-weight: 600; text-decoration: none; }
    .big .rank-meta a:hover { text-decoration: underline; text-underline-offset: 3px; }
    .foot { margin: 0; font-size: 12.5px; color: var(--muted); }
    .years .hbar { grid-template-columns: minmax(0, 1.4fr) minmax(60px, 1fr) 7em; cursor: default; }
    .years .hbar-label small { font-size: 12.5px; color: var(--muted); }
    .years .hbar-n { font-variant-numeric: normal; }
    .item-line a { font-weight: 600; }
    @media (max-width: 760px) { .sides { grid-template-columns: minmax(0, 1fr); } }
    @media (max-width: 560px) {
      /* Phone: the year under its number, the bar under both. */
      .years .hbar { grid-template-columns: minmax(0, 1fr) auto; gap: 2px 12px; width: 100%; margin: 0; padding: 6px 0; }
      .years .hbar-label { font-weight: 600; }
      .years .hbar-label small { display: block; font-weight: 400; }
      .years .hbar-label .sep { display: none; }
      .years .hbar-track { grid-column: 1 / -1; height: 6px; margin-top: 4px; background: var(--line); }
      /* Who sells, who buys: five names (Ver mais for the rest), name and amount on one line, the count under, no bars. */
      .sides .rank-list .rank-row { grid-template-areas: "who value"; align-items: baseline; padding: 11px 0; }
      .sides .rank-bar { display: none; }
      .rank-name { font-size: 15px; overflow-wrap: break-word; }
      /* The biggest contracts: the object (2 lines), its amount; who to whom in at most two muted lines; no bar. */
      .big .rank-row { align-items: baseline; padding: 12px 0; }
      .big .rank-bar { display: none; }
      .big .rank-meta { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; margin-top: 3px; font-size: 13px; }
    }
    @media (max-width: 560px) { .big .rank-row { grid-template-columns: minmax(0, 1fr) auto; grid-template-areas: "who value" "bar bar"; } .big .rank-pos { display: none; } .rank-list .rank-row { grid-template-columns: minmax(0, 1fr) auto; grid-template-areas: "who value" "bar bar"; } }
  `
})
export class CategoryDetailComponent {
  readonly market = input.required<Market>();
  readonly nation = input.required<Nation>();
  readonly file = input.required<CategoriasFile>();
  /** The category's own page: every listed name and contract; inline, the first few. */
  readonly page = input(false);

  readonly nf = nf;
  readonly eur = eurS;
  readonly date = ptDate;
  readonly baseUrl = BASE_URL;
  readonly yearLabel = yearLabel;
  /** The category's money year by year, as bars against its biggest year. */
  readonly years = computed(() => {
    const ys = this.market().c.years ?? [];
    const max = Math.max(1, ...ys.map(y => y.euros));
    return ys.map(y => ({ ...y, pct: 100 * y.euros / max }));
  });

  readonly qa = computed(() => answers(this.market(), this.nation()));
  readonly biggest = computed(() => this.market().c.biggest.slice(0, this.page() ? 5 : 3));
  readonly sides = computed(() => {
    const c = this.market().c, k = this.page() ? 10 : 5;
    const side = (key: string, title: string, all: CategoryParty[], foot: string) => {
      const list = all.slice(0, k);
      return { key, title, list, foot, max: Math.max(1, ...list.map(p => p.euros ?? 0)) };
    };
    return [
      // "restantes" is what the names SHOWN do not hold (the file's otherSuppliers is the rest after its top 10).
      side('sup', 'Quem vende', c.topSuppliers, `de ${nf(c.suppliers)} · restantes: ${eurS(c.otherSuppliers.euros + c.topSuppliers.slice(k).reduce((t, p) => t + (p.euros ?? 0), 0))}`),
      side('buy', 'Quem compra', c.topBuyers, `de ${nf(c.buyers)}`)
    ];
  });

  /** On a phone each side lists five names; "Ver mais" shows the rest of that side (sup, buy). */
  private readonly phone = typeof matchMedia === 'function' && matchMedia('(max-width: 560px)').matches;
  readonly more = signal<string[]>([]);
  cap(side: string, n: number): number { return this.phone && !this.more().includes(side) ? Math.min(5, n) : n; }

  readonly bigMax = computed(() => Math.max(1, ...this.biggest().map(b => b.euros)));
  readonly overflowing = signal(new Set<string>());
  readonly unclamped = signal(new Set<string>());
  setOverflow(id: string, on: boolean): void {
    const s = new Set(this.overflowing()); if (on) s.add(id); else s.delete(id); this.overflowing.set(s);
  }
  toggleClamp(id: string): void {
    const s = new Set(this.unclamped()); if (s.has(id)) s.delete(id); else s.add(id); this.unclamped.set(s);
  }

  vsWord(v: 'acima' | 'abaixo' | 'perto'): string {
    return v;
  }

  receipts(keys: Parameters<typeof categoryReceipts>[1], label: string, value: string) {
    return categoryReceipts(this.file(), keys, label, value);
  }
}
