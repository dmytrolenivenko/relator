import { Component, computed, input, signal } from '@angular/core';
import { BarometroFile } from '../../core/models/derived.models';
import { SwitchComponent } from '../../shared/switch.component';
import { PickOption } from '../../shared/pick.component';
import { BarGroup, BarSeries, ChartBarsComponent } from './chart-bars.component';
import { FigureComponent } from './figure.component';
import { eurN, nf, pct, receiptItems, share, yearLabel } from './barometro.util';

/** B3: the long tail (contracts under 5 000 €) and the giants (1 000 000 € or more), by count and by euros. */
@Component({
  selector: 'vp-figure-b3',
  standalone: true,
  imports: [FigureComponent, ChartBarsComponent, SwitchComponent],
  styleUrl: './figure.css',
  template: `
    @let it = file().items.B3;
    <vp-figure fid="b3" heading="Muitos contratos pequenos, poucos gigantes" [file]="file()" [rule]="it.rule" [src]="it.src" [items]="receipts()"
               [showsCurrent]="true" [embeddable]="true" [embed]="embed()" [page]="page()" embedTitle="Barómetro: contratos pequenos e contratos de 1 000 000 € ou mais">
      <vp-switch [options]="yearOptions()" [value]="'' + year()" label="Ano" [tabsOnPhone]="true" (pick)="picked.set(+$event)" />
      @if (v(); as x) {
        <vp-chart-bars orientation="horizontal" [groups]="groups()" [series]="series" [max]="100" [title]="chartTitle()" />
        <p class="sentence">Em {{ year() }}, <b>{{ pct(x.small, x.contracts) }}</b> dos contratos ({{ nf(x.small) }} de {{ nf(x.contracts) }}) tiveram valor abaixo de {{ eur(it.small) }} e somam <b>{{ pct(x.smallEuros, x.euros) }}</b> do valor de todos os contratos.</p>
        <p class="sentence">{{ nf(x.giant) }} contratos ({{ pct(x.giant, x.contracts) }}) tiveram valor de {{ eur(it.giant) }} ou mais e somam <b>{{ pct(x.giantEuros, x.euros) }}</b> do valor.</p>
      }
    </vp-figure>
  `
})
export class FigureB3Component {
  readonly file = input.required<BarometroFile>();
  readonly embed = input(false);
  readonly page = input(false);
  readonly ano = input<number | null>(null);
  readonly familia = input<string | null>(null);
  readonly nf = nf;
  readonly pct = pct;
  readonly eur = eurN;

  readonly picked = signal<number | null>(null);
  readonly series: BarSeries[] = [
    { name: '% dos contratos', tone: 'dark' },
    { name: '% do valor (€)', tone: 'green' }
  ];

  readonly years = computed(() => this.file().years.display.filter(y => this.file().items.B3.years.includes(y)));
  readonly year = computed(() => {
    const ys = this.years(), want = this.picked() ?? this.ano();
    return want !== null && ys.includes(want) ? want : ys.includes(2025) ? 2025 : ys.at(-1) ?? 2025;
  });
  readonly yearOptions = computed((): PickOption[] => this.years().map(y => ({ key: '' + y, label: yearLabel(y) })));
  readonly v = computed(() => this.file().items.B3.values.find(x => x.year === this.year()) ?? null);

  readonly groups = computed((): BarGroup[] => {
    const x = this.v(), it = this.file().items.B3;
    if (!x) return [];
    return [
      { label: `Abaixo de ${eurN(it.small)}`, values: [share(x.small, x.contracts), share(x.smallEuros, x.euros)], texts: [pct(x.small, x.contracts), pct(x.smallEuros, x.euros)] },
      { label: `${eurN(it.giant)} ou mais`, values: [share(x.giant, x.contracts), share(x.giantEuros, x.euros)], texts: [pct(x.giant, x.contracts), pct(x.giantEuros, x.euros)] }
    ];
  });

  readonly chartTitle = computed(() => `Em ${this.year()}: parte dos contratos e parte do valor dos contratos pequenos e dos de 1 000 000 € ou mais`);

  readonly receipts = computed(() => receiptItems(this.file(), this.file().items.B3.src,
    s => `${yearLabel(s.year)}: contratos pequenos e gigantes`,
    s => {
      const x = this.file().items.B3.values.find(y => y.year === s.year);
      return x ? `${nf(x.small)} de ${nf(x.contracts)} abaixo de ${eurN(this.file().items.B3.small)}; ${nf(x.giant)} de ${eurN(this.file().items.B3.giant)} ou mais` : '—';
    }));
}
