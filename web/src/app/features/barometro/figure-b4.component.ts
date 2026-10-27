import { Component, computed, input } from '@angular/core';
import { BarometroFile } from '../../core/models/derived.models';
import { BarGroup, BarSeries, ChartBarsComponent } from './chart-bars.component';
import { FigureComponent } from './figure.component';
import { MONTHS, byCode, dec, nf, pct, receiptItems, share } from './barometro.util';

/**
 * B4: months in which a category signs far more than an average month, in at least 3 of the 4 full years.
 * The builder applies one rule (shown below the heading); nothing here is picked by hand.
 * The file holds, per category and month, the contracts of that month and of the whole year: so each chart
 * shows that one month's share in each year, against an average month, not the twelve months.
 */
@Component({
  selector: 'vp-figure-b4',
  standalone: true,
  imports: [FigureComponent, ChartBarsComponent],
  styleUrl: './figure.css',
  template: `
    @let it = file().items.B4;
    <vp-figure fid="b4" heading="Sazonalidade por categoria" [file]="file()" [rule]="it.rule" [src]="it.src" [items]="receipts()"
               [embeddable]="true" [embed]="embed()" [page]="page()" embedTitle="Barómetro: meses em que uma categoria assina muito mais do que um mês médio">
      <p class="sentence">Categorias CPV com pelo menos 1 000 contratos num ano, e o mês em que assinam pelo menos {{ ratio }} vezes um mês médio ({{ threshold }}% do ano) em pelo menos 3 dos 4 anos completos de 2022 a 2025. Ordenadas pelo código CPV.</p>
      <p class="hint">Cada barra: parte dos contratos da categoria nesse ano que foram assinados nesse mês. Linha tracejada: um mês médio ({{ mean }}%).</p>
      @for (d of divisions(); track d.division) {
        <div class="div">
          <div class="sub-head"><h3>{{ d.division }} · {{ d.name }}</h3></div>
          <p class="hint">{{ d.perYear }}</p>
          <div class="minis">
            @for (m of d.months; track m.month) {
              <div class="mini">
                <h4>{{ m.label }}</h4>
                <vp-chart-bars [groups]="m.groups" [series]="series" [width]="260" [height]="64" [max]="maxShare()" [refValue]="meanShare" [legend]="false" [title]="m.title" />
              </div>
            }
          </div>
        </div>
      }
    </vp-figure>
  `,
  styles: `.div { display: grid; gap: 10px; min-width: 0; }`
})
export class FigureB4Component {
  readonly file = input.required<BarometroFile>();
  readonly embed = input(false);
  readonly page = input(false);
  readonly ano = input<number | null>(null);
  readonly familia = input<string | null>(null);

  readonly series: BarSeries[] = [{ name: 'Parte dos contratos do ano', tone: 'green' }];
  readonly meanShare = 100 / 12;
  readonly mean = dec(100 / 12);
  readonly threshold = dec(150 / 12);
  readonly ratio = '1,5';

  /** One scale for every small chart, so two of them can be compared by eye. */
  readonly maxShare = computed(() => Math.max(1, ...this.file().items.B4.rows.flatMap(r => r.years.filter(y => y.counted).map(y => share(y.monthN, y.n)))));

  /** Divisions by code; inside one, its months in calendar order. */
  readonly divisions = computed(() => {
    const rows = this.file().items.B4.rows, codes = [...new Set(rows.map(r => r.division))].sort();
    return codes.map(code => {
      const mine = rows.filter(r => r.division === code).sort((a, b) => a.month - b.month);
      const counted = mine[0].years.filter(y => y.counted);
      return {
        division: code, name: mine[0].name,
        perYear: `Contratos por ano: ${counted.map(y => `${y.year}: ${nf(y.n)}`).join(' · ')}.`,
        months: mine.map(r => {
          const ys = r.years.filter(y => y.counted), label = MONTHS[r.month - 1].replace(/^./, c => c.toUpperCase());
          const groups: BarGroup[] = ys.map(y => ({ label: '' + y.year, values: [share(y.monthN, y.n)], texts: [pct(y.monthN, y.n)] }));
          return {
            month: r.month, label, groups,
            title: `${label}, categoria ${code} ${r.name}: ${ys.map(y => `${y.year} ${pct(y.monthN, y.n)}`).join(', ')} dos contratos do ano`
          };
        })
      };
    });
  });

  readonly receipts = computed(() => receiptItems(this.file(), this.file().items.B4.src,
    s => `${s.year}: contratos por mês de celebração, por categoria CPV`,
    s => `${this.file().items.B4.rows.length} categorias e meses mostrados; ${nf(this.file().items.B4.rows.filter(r => r.years.some(y => y.year === s.year && y.counted)).length)} com o ano contado`));
}
