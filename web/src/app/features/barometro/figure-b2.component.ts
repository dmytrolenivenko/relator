import { Component, computed, input, signal } from '@angular/core';
import { BarometroFile } from '../../core/models/derived.models';
import { SwitchComponent } from '../../shared/switch.component';
import { PickOption } from '../../shared/pick.component';
import { BarGroup, BarSeries, ChartBarsComponent } from './chart-bars.component';
import { FigureComponent } from './figure.component';
import { nf, pct, receiptItems, share, yearLabel } from './barometro.util';

const lower = (s: string): string => s.charAt(0).toLowerCase() + s.slice(1);

/**
 * B2: direct awards, contracts against euros, per contract type and year, framework contracts left out of both
 * the numerator and the denominator (a call-off is not a fresh choice).
 */
@Component({
  selector: 'vp-figure-b2',
  standalone: true,
  imports: [FigureComponent, ChartBarsComponent, SwitchComponent],
  styleUrl: './figure.css',
  template: `
    @let it = file().items.B2;
    <vp-figure fid="b2" heading="Sem concurso: contratos e valor" [file]="file()" [rule]="it.rule" [src]="it.src" [items]="receipts()"
               [showsCurrent]="true" [embeddable]="true" [embed]="embed()" [page]="page()" embedTitle="Barómetro: sem concurso, contratos e valor por tipo de contrato">
      <vp-switch [options]="yearOptions()" [value]="'' + year()" label="Ano" [tabsOnPhone]="true" (pick)="picked.set(+$event)" />
      <vp-chart-bars orientation="horizontal" [groups]="groups()" [series]="series" [max]="100" [title]="chartTitle()" />
      <ul class="sentences">
        @for (r of rows(); track r.category) {
          <li>{{ r.sentence }} <span class="hint">({{ nf(r.n) }} contratos)</span></li>
        }
      </ul>
      <p class="hint">Sem contar contratos ao abrigo de acordo-quadro, nem no número de contratos nem no valor. Cada contrato conta em cada tipo que indica.</p>
      @if (services(); as s) {
        <p class="sentence">Contratos de serviços sem concurso, em número: {{ s.text }}. <b>Não é estável: varia de ano para ano.</b></p>
      }
    </vp-figure>
  `
})
export class FigureB2Component {
  readonly file = input.required<BarometroFile>();
  readonly embed = input(false);
  readonly page = input(false);
  readonly ano = input<number | null>(null);
  /** Accepted so every embed takes the same query; B2 has no family switch. */
  readonly familia = input<string | null>(null);
  readonly nf = nf;

  readonly picked = signal<number | null>(null);
  readonly series: BarSeries[] = [
    { name: '% dos contratos sem concurso', tone: 'warn' },
    { name: '% do valor (€) sem concurso', tone: 'warn-light' }
  ];

  readonly years = computed(() => this.file().years.display.filter(y => this.file().items.B2.years.includes(y)));
  readonly year = computed(() => {
    const ys = this.years(), want = this.picked() ?? this.ano();
    return want !== null && ys.includes(want) ? want : ys.includes(2025) ? 2025 : ys.at(-1) ?? 2025;
  });
  readonly yearOptions = computed((): PickOption[] => this.years().map(y => ({ key: '' + y, label: yearLabel(y) })));

  readonly rows = computed(() => this.file().items.B2.values.filter(v => v.year === this.year()).map(v => {
    const x = pct(v.direct, v.n), y = pct(v.directEuros, v.euros);
    const less = share(v.directEuros, v.euros) < share(v.direct, v.n);
    return {
      category: v.category, n: v.n, label: v.label, x, y,
      sentence: `${x} dos contratos de ${lower(v.label)} (sem contar acordos-quadro) foram sem concurso, ${less ? 'mas só' : 'e'} ${y} do valor.`
    };
  }));

  readonly groups = computed((): BarGroup[] => this.file().items.B2.values.filter(v => v.year === this.year()).map(v => ({
    label: v.label, values: [share(v.direct, v.n), share(v.directEuros, v.euros)], texts: [pct(v.direct, v.n), pct(v.directEuros, v.euros)]
  })));

  /** Services by count in each displayed year: a comparison, never a timeless claim. */
  readonly services = computed(() => {
    const vs = this.file().items.B2.values.filter(v => v.category === 'services').sort((a, b) => a.year - b.year);
    if (vs.length < 2) return null;
    return { text: vs.map(v => `${v.year}${v.year === 2026 ? ' (ano em curso)' : ''} ${pct(v.direct, v.n)}`).join(' → ') };
  });

  readonly chartTitle = computed(() => `Em ${this.year()}, por tipo de contrato: parte dos contratos e parte do valor que foi sem concurso, sem contar acordos-quadro`);

  readonly receipts = computed(() => receiptItems(this.file(), this.file().items.B2.src,
    s => `${yearLabel(s.year)}: sem concurso por tipo de contrato (sem acordos-quadro)`,
    s => this.file().items.B2.values.filter(v => v.year === s.year)
      .map(v => `${v.label}: ${pct(v.direct, v.n)} dos contratos (${nf(v.direct)} de ${nf(v.n)}), ${pct(v.directEuros, v.euros)} do valor`).join('; ')));
}
