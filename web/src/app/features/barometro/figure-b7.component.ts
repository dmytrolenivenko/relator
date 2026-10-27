import { Component, computed, input, signal } from '@angular/core';
import { BarometroFile } from '../../core/models/derived.models';
import { SwitchComponent } from '../../shared/switch.component';
import { PickOption } from '../../shared/pick.component';
import { BarListComponent, BarRow } from './bar-list.component';
import { FigureComponent } from './figure.component';
import { byCode, isAll, nf, pct, receiptItems, share, yearLabel } from './barometro.util';

/**
 * B7: procedures with exactly one bidder, by CPV division. A percentage only from `minProcedures` procedures;
 * under that the row says how few there are. Rows by division code, never by the share.
 */
@Component({
  selector: 'vp-figure-b7',
  standalone: true,
  imports: [FigureComponent, SwitchComponent, BarListComponent],
  styleUrl: './figure.css',
  template: `
    @let it = file().items.B7;
    <vp-figure fid="b7" heading="Procedimentos com um só concorrente" [file]="file()" [rule]="it.rule" [src]="it.src" [items]="receipts()" [showsCurrent]="true" [page]="page()">
      <vp-switch [options]="yearOptions()" [value]="'' + year()" label="Ano" [tabsOnPhone]="true" (pick)="picked.set(+$event)" />
      <p class="hint">Um procedimento conta aqui se o Portal BASE indica pelo menos um concorrente com NIF; os contratos sem concurso não entram. Percentagem só com pelo menos {{ it.minProcedures }} procedimentos.</p>
      @if (all(); as a) {
        <div class="strip">
          <div><span class="strip-n">{{ pct(a.single, a.procedures) }}</span><span class="strip-l">com um só concorrente em {{ year() }}</span></div>
          <div><span class="strip-n">{{ nf(a.single) }}</span><span class="strip-l">procedimentos com um só concorrente</span></div>
          <div><span class="strip-n">{{ nf(a.procedures) }}</span><span class="strip-l">procedimentos contados</span></div>
        </div>
      }
      <div class="sub-head"><h3>Por categoria</h3><small>barra: parte com um só concorrente</small></div>
      <vp-bar-list [rows]="rows()" valueLabel="Percentagem" [label]="'Procedimentos com um só concorrente em ' + year() + ', por divisão CPV'" />
    </vp-figure>
  `
})
export class FigureB7Component {
  readonly file = input.required<BarometroFile>();
  readonly page = input(false);
  readonly ano = input<number | null>(null);
  readonly nf = nf;
  readonly pct = pct;

  readonly picked = signal<number | null>(null);
  readonly years = computed(() => this.file().years.display.filter(y => this.file().items.B7.years.includes(y)));
  readonly year = computed(() => {
    const ys = this.years(), want = this.picked() ?? this.ano();
    return want !== null && ys.includes(want) ? want : ys.includes(2025) ? 2025 : ys.at(-1) ?? 2025;
  });
  readonly yearOptions = computed((): PickOption[] => this.years().map(y => ({ key: '' + y, label: yearLabel(y) })));

  private readonly ofYear = computed(() => this.file().items.B7.values.filter(v => v.year === this.year()));
  readonly all = computed(() => this.ofYear().find(v => isAll(v.division)) ?? null);
  readonly rows = computed((): BarRow[] => {
    const min = this.file().items.B7.minProcedures;
    return [...byCode(this.ofYear().filter(v => !isAll(v.division))).map(r => ({
      key: r.division, code: r.division, label: r.name,
      pct: share(r.single, r.procedures), text: pct(r.single, r.procedures),
      meta: r.procedures >= min ? `${nf(r.single)} de ${nf(r.procedures)} procedimentos` : undefined,
      few: r.procedures >= min ? undefined : `poucos procedimentos (${nf(r.procedures)})`
    }))];
  });

  readonly receipts = computed(() => receiptItems(this.file(), this.file().items.B7.src,
    s => `${yearLabel(s.year)}: procedimentos com um só concorrente`,
    s => { const a = this.file().items.B7.values.find(v => v.year === s.year && isAll(v.division)); return a ? `${nf(a.single)} de ${nf(a.procedures)} procedimentos (${pct(a.single, a.procedures)})` : '—'; }));
}
