import { Component, computed, input, signal } from '@angular/core';
import { BarometroFile } from '../../core/models/derived.models';
import { SwitchComponent } from '../../shared/switch.component';
import { PickOption } from '../../shared/pick.component';
import { BarListComponent, BarRow } from './bar-list.component';
import { FigureComponent } from './figure.component';
import { StatCell, StatStripComponent } from '../../shared/ui/stat-strip.component';
import { byCode, eurM, nf, pct, receiptItems, share, yearLabel } from './barometro.util';

/**
 * B11: when contracts reach the Portal BASE. How many arrive only after the year they were signed in has closed, how many after their
 * planned end, and the days between signing and publication. Contracts never published are not in the file: said on the figure.
 * By category, rows by code, never by the share.
 */
@Component({
  selector: 'vp-figure-b11',
  standalone: true,
  imports: [FigureComponent, StatStripComponent, SwitchComponent, BarListComponent],
  styleUrl: './figure.css',
  template: `
    @let it = file().items.B11!;
    <vp-figure fid="b11" heading="Quando os contratos chegam ao Portal BASE" [file]="file()" [rule]="it.rule" [src]="it.src" [items]="receipts()" [showsCurrent]="true" [page]="page()">
      <vp-switch [options]="yearOptions()" [value]="'' + year()" label="Ano" (pick)="picked.set(+$event)" />
      @if (v(); as x) {
        <vp-stat-strip [cells]="stripCells()" />
        <ul class="sentences">
          @if (!x.partYear) {
            <li>{{ nf(x.afterYear.n) }} contratos de {{ x.year }} ({{ pct(x.afterYear.n, x.contracts) }}), no valor de {{ eurM(x.afterYear.euros) }}, foram publicados só depois do fim desse ano; entre os {{ nf(x.contracts) }} contratos do ficheiro.</li>
          }
          <li>Em metade dos contratos a publicação demorou até {{ x.lag.median ?? '—' }} dias depois da assinatura; em três quartos até {{ x.lag.p75 ?? '—' }}; em nove em cada dez até {{ x.lag.p90 ?? '—' }}.</li>
          <li>{{ nf(x.afterEnd.n) }} contratos ({{ pct(x.afterEnd.n, x.afterEnd.of) }} dos {{ nf(x.afterEnd.of) }} com fim previsto), no valor de {{ eurM(x.afterEnd.euros) }}, foram publicados depois da data de fim prevista.</li>
        </ul>
        <p class="hint">Contratos que nunca foram publicados não constam do ficheiro e não entram nestas contas. @if (x.negative) { {{ nf(x.negative) }} contratos têm data de publicação anterior à de celebração e ficam fora das contas de dias. } O fim previsto é a data de celebração mais o prazo de execução: pode não coincidir com o fim real.</p>
        @if (x.divisions.length) {
          <div class="sub-head"><h3>Por categoria</h3><small>barra: contratos publicados só depois do fim de {{ x.year }}</small></div>
          <vp-bar-list [rows]="rows()" valueLabel="Percentagem" [label]="'Contratos de ' + x.year + ' publicados depois do fim do ano, por divisão CPV'" />
        }
      }
    </vp-figure>
  `
})
export class FigureB11Component {
  readonly file = input.required<BarometroFile>();
  readonly page = input(false);
  readonly ano = input<number | null>(null);
  readonly nf = nf;
  readonly pct = pct;
  readonly eurM = eurM;

  readonly picked = signal<number | null>(null);
  readonly years = computed(() => this.file().years.display.filter(y => this.file().items.B11!.years.includes(y)));
  /** The last full year unless asked otherwise: the year in progress cannot say how many arrive after it closes. */
  readonly year = computed(() => {
    const ys = this.years(), want = this.picked() ?? this.ano();
    return want !== null && ys.includes(want) ? want : ys.includes(2025) ? 2025 : ys.at(-1) ?? 2025;
  });
  readonly yearOptions = computed((): PickOption[] => this.years().map(y => ({ key: '' + y, label: yearLabel(y) })));
  readonly v = computed(() => this.file().items.B11!.values.find(x => x.year === this.year()) ?? null);
  /** The key numbers of the chosen year (the share published after the year's end only for a closed year). */
  readonly stripCells = computed((): StatCell[] => {
    const x = this.v(), lagDays = this.file().items.B11!.lagDays;
    if (!x) return [];
    return [
      ...(x.partYear ? [] : [{ n: pct(x.afterYear.n, x.contracts), label: 'publicados depois do fim do ano' }]),
      { n: (x.lag.median ?? '—') + ' dias', label: 'mediana até publicar' },
      { n: pct(x.lag.over, x.lag.n), label: 'mais de ' + lagDays + ' dias até publicar' }
    ];
  });

  readonly rows = computed((): BarRow[] => byCode((this.v()?.divisions ?? [])).map(d => ({
    key: d.division, code: d.division, label: d.name, pct: share(d.late, d.contracts), text: pct(d.late, d.contracts), meta: `${nf(d.late)} de ${nf(d.contracts)} contratos`
  })));

  readonly receipts = computed(() => receiptItems(this.file(), this.file().items.B11!.src,
    s => `${yearLabel(s.year)}: datas de publicação`,
    s => {
      const x = this.file().items.B11!.values.find(y => y.year === s.year);
      return x ? `${nf(x.contracts)} contratos com data de publicação; mediana ${x.lag.median ?? '—'} dias${x.partYear ? '' : `; ${nf(x.afterYear.n)} publicados depois do fim do ano`}` : '—';
    }));
}
