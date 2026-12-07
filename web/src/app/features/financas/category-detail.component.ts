import { Component, computed, input, signal } from '@angular/core';
import { vsMark } from '../../core/site/vs-mark';
import { RouterLink } from '@angular/router';
import { CategoriasFile, CategoryParty } from '../../core/models/derived.models';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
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
  imports: [RouterLink, SourceChipComponent],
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
            <!-- Names by amount, largest first (docs/design.md §7.3 .er): a name with a page of ours ends in ›, one without is plain text. -->
            <ol class="er-list">
              @for (p of side.list.slice(0, cap(side.key, side.list.length)); track p.nif) {
                <li class="er er-2">
                  <span class="er-what">
                    @if (p.linked) { <b class="out ours"><a class="er-go" [routerLink]="['/entidade', p.nif]">{{ p.name }}</a></b> } @else { <b>{{ p.name }}</b> }
                    <small>{{ nf(p.contracts ?? 0) }} {{ p.contracts === 1 ? 'contrato' : 'contratos' }}</small>
                  </span>
                  <span class="er-eur">{{ eur(p.euros ?? 0) }}</span>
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
        <!-- The biggest contracts (.er, as on Entidade): the object opens the contract on the Portal BASE (↗), the names open their pages (›). -->
        <ol class="er-list">
          @for (b of biggest(); track b.id) {
            <li class="er er-2">
              <span class="er-what">
                @if (b.objectOmitted) { <b class="omitted">Objeto omitido (dados pessoais)</b> } @else { <b class="out" [title]="b.object ?? ''"><a class="er-go" [href]="baseUrl(b.id)" target="_blank" rel="noopener">{{ b.object || 'Sem objeto publicado' }}<span class="sr-only"> (página oficial, abre noutro separador)</span></a></b> }
                <small>
                  @if (b.buyer.linked) { <a [routerLink]="['/entidade', b.buyer.nif]">{{ b.buyer.name }}</a> } @else { <span>{{ b.buyer.name }}</span> }
                  <span aria-hidden="true">→</span>
                  @for (h of b.holders; track h.nif; let last = $last) {
                    @if (h.linked) { <a [routerLink]="['/entidade', h.nif]">{{ h.name }}</a> } @else { <span>{{ h.name }}</span> }@if (!last) {<span>,</span>}
                  }
                  · {{ b.procedure }}@if (b.date) { · {{ date(b.date) }} }
                </small>
              </span>
              <span class="er-eur">{{ eur(b.euros) }}</span>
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
    .foot { margin: 0; font-size: 13px; color: var(--muted); }
    .years .hbar { grid-template-columns: minmax(0, 1.4fr) minmax(60px, 1fr) 7em; cursor: default; }
    .years .hbar-label small { font-size: 13px; color: var(--muted); }
    .years .hbar-n { font-variant-numeric: normal; }
    .item-line a { font-weight: 600; }
    @media (max-width: 720px) { .sides { grid-template-columns: minmax(0, 1fr); } }
    @media (max-width: 560px) {
      /* Phone: the year under its number, the bar under both. */
      .years .hbar { grid-template-columns: minmax(0, 1fr) auto; gap: 2px 12px; width: 100%; margin: 0; padding: 6px 0; }
      .years .hbar-label { font-weight: 600; }
      .years .hbar-label small { display: block; font-weight: 400; }
      .years .hbar-label .sep { display: none; }
      .years .hbar-track { grid-column: 1 / -1; height: 6px; margin-top: 4px; background: var(--line); }
    }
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
      return { key, title, list, foot };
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

  vsWord(v: 'acima' | 'abaixo' | 'perto'): string {
    return vsMark(v);
  }

  receipts(keys: Parameters<typeof categoryReceipts>[1], label: string, value: string) {
    return categoryReceipts(this.file(), keys, label, value);
  }
}
