import { Component, computed, input, signal } from '@angular/core';
import { BarometroFile } from '../../core/models/derived.models';
import { SwitchComponent } from '../../shared/switch.component';
import { PickOption } from '../../shared/pick.component';
import { BarGroup, BarSeries, ChartBarsComponent } from './chart-bars.component';
import { BarListComponent, BarRow } from './bar-list.component';
import { FigureComponent } from './figure.component';
import { CURRENT_YEAR, eurM, nf, receiptItems, yearLabel } from './barometro.util';

/** How many grounds show before «Ver todos»: the file lists them by number of rows, so these are the most frequent. */
const SHOWN = 8;

/**
 * B10: modifications of contracts published in the Portal BASE, per contract year. Counts and the grounds exactly as
 * the Portal writes them; no percentage next to a ground, no cause, no judgement of a price that went up.
 */
@Component({
  selector: 'vp-figure-b10',
  standalone: true,
  imports: [FigureComponent, ChartBarsComponent, SwitchComponent, BarListComponent],
  styleUrl: './figure.css',
  template: `
    @let it = file().items.B10;
    <vp-figure fid="b10" heading="Modificações de contratos" [file]="file()" [rule]="it.rule" [src]="it.src" [items]="receipts()"
               [showsCurrent]="true" [embeddable]="true" [embed]="embed()" [page]="page()" embedTitle="Barómetro: contratos com modificações publicadas">
      <vp-switch [options]="yearOptions()" [value]="'' + year()" label="Ano do contrato" (pick)="picked.set(+$event)" />
      @if (v(); as x) {
        <ul class="sentences">
          <li><b>{{ nf(x.withMod) }}</b> contratos com pelo menos uma modificação publicada.</li>
          <li>Em {{ nf(x.exceeds) }} deles, o preço após a última modificação publicada é superior ao preço contratual inicial (soma das diferenças: {{ eurM(x.exceedsEuros) }}).</li>
          <li>{{ nf(x.above50) }} contratos com preço após a última modificação acima de +50% do preço inicial; {{ nf(x.exactly50) }} exatamente +50,0%.</li>
        </ul>
        <vp-chart-bars orientation="horizontal" [groups]="groups()" [series]="series" [title]="chartTitle()" [legend]="false" />
        <p class="hint">Contratos de {{ year() }} com preço inicial positivo no ficheiro de contratos. Um contrato com várias modificações conta uma vez; o preço comparado é o da última.@if (year() >= recentFrom) { Um contrato de {{ year() }} ainda pode vir a ser modificado. }</p>
      }
      @if (!embed() && grounds(); as g) {
        <div class="sub-head"><h3>Fundamentos indicados</h3><small>{{ nf(g.lines) }} linhas de modificação de contratos de {{ year() }}, pelo texto exato do Portal BASE, da mais frequente para a menos</small></div>
        <vp-bar-list [rows]="g.rows" [sortable]="false" [fold]="shownGrounds" [label]="'Fundamentos das modificações de contratos de ' + year() + ', em linhas'" />
      }
    </vp-figure>
  `
})
export class FigureB10Component {
  readonly file = input.required<BarometroFile>();
  readonly embed = input(false);
  readonly page = input(false);
  readonly ano = input<number | null>(null);
  readonly familia = input<string | null>(null);
  readonly nf = nf;
  readonly eurM = eurM;
  readonly shownGrounds = SHOWN;
  /** From this contract year on, the hint says a contract may still be modified (the last full year and the current one). */
  readonly recentFrom = CURRENT_YEAR - 1;

  readonly picked = signal<number | null>(null);
  readonly series: BarSeries[] = [{ name: 'Contratos', tone: 'green' }];

  // Every contract year the item reads (2022–26 since 1 Nov 2026: older, mostly finished contracts too), not only the display years.
  readonly years = computed(() => [...this.file().items.B10.years].sort((a, b) => a - b));
  readonly year = computed(() => {
    const ys = this.years(), want = this.picked() ?? this.ano();
    return want !== null && ys.includes(want) ? want : ys.includes(2025) ? 2025 : ys.at(-1) ?? 2025;
  });
  readonly yearOptions = computed((): PickOption[] => this.years().map(y => ({ key: '' + y, label: yearLabel(y) })));
  readonly v = computed(() => this.file().items.B10.values.find(x => x.year === this.year()) ?? null);

  readonly groups = computed((): BarGroup[] => {
    const x = this.v();
    if (!x) return [];
    const g = (label: string, n: number): BarGroup => ({ label, values: [n], texts: [nf(n)] });
    return [
      g('Com pelo menos uma modificação publicada', x.withMod),
      g('Preço final acima do inicial', x.exceeds),
      g('Preço final acima de +50% do inicial', x.above50),
      g('Preço final exatamente +50,0% do inicial', x.exactly50)
    ];
  });

  readonly grounds = computed(() => {
    const g = this.file().items.B10.grounds.find(x => x.year === this.year());
    if (!g || !g.grounds.length) return null;
    // One scale for both lists: the most frequent ground is the full bar.
    const max = Math.max(1, ...g.grounds.map(x => x.rows));
    const rows = g.grounds.map((x, i): BarRow => ({ key: i + ':' + x.text, label: x.text, pct: 100 * x.rows / max, text: nf(x.rows) }));
    return { lines: g.rows, rows };
  });

  readonly chartTitle = computed(() => `Contratos de ${this.year()} com modificações publicadas, e quantos têm o preço final acima do inicial, acima de +50% e exatamente +50,0%`);

  readonly receipts = computed(() => receiptItems(this.file(), this.file().items.B10.src,
    s => `${yearLabel(s.year)}: modificações de contratos`,
    s => {
      const x = this.file().items.B10.values.find(y => y.year === s.year);
      return x ? `${nf(x.withMod)} contratos com modificação publicada; ${nf(x.exceeds)} acima do preço inicial; ${nf(x.above50)} acima de +50%; ${nf(x.exactly50)} exatamente +50,0%` : '—';
    }));
}
