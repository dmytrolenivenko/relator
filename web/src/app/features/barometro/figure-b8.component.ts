import { Component, computed, input, signal } from '@angular/core';
import { BarometroFile, Spread } from '../../core/models/derived.models';
import { PickOption } from '../../shared/pick.component';
import { SwitchComponent } from '../../shared/switch.component';
import { BarListComponent, BarRow } from './bar-list.component';
import { FigureComponent } from './figure.component';
import { byCode, isAll, nf, receiptItems, yearLabel } from './barometro.util';

const days = (n: number): string => `${nf(n)} ${n === 1 ? 'dia' : 'dias'}`;

type Gap = 'publish' | 'decide';
const GAPS: PickOption[] = [{ key: 'publish', label: 'Celebração → publicação' }, { key: 'decide', label: 'Decisão → celebração' }];

/**
 * B8: days from the award decision to signing, and from signing to publication in the Portal BASE, by CPV division,
 * 2025 and 2026 pooled. A cell under `minN` contracts is not shown. Rows by division code. Each row: the median as the bar,
 * and how far the slowest tenth goes (the 90th percentile) as a lighter bar behind it, on one scale for the whole list.
 */
@Component({
  selector: 'vp-figure-b8',
  standalone: true,
  imports: [FigureComponent, SwitchComponent, BarListComponent],
  styleUrl: './figure.css',
  template: `
    @let it = file().items.B8;
    <vp-figure fid="b8" heading="Quanto tempo até assinar e até publicar" [file]="file()" [rule]="it.rule" [src]="it.src" [items]="receipts()" [showsCurrent]="true" [page]="page()">
      <vp-switch [options]="gaps" [value]="gap()" label="Intervalo" (pick)="gap.set($any($event))" />
      @if (all(); as a) {
        @if (shown(a[gap()]); as s) {
          <div class="strip">
            <div><span class="strip-n">{{ days(s.median) }}</span><span class="strip-l">mediana, {{ gapLabel() }}</span></div>
            <div><span class="strip-n">{{ days(s.p90) }}</span><span class="strip-l">percentil 90: nove em cada dez, até aqui</span></div>
            <div><span class="strip-n">{{ nf(a[gap()].n) }}</span><span class="strip-l">contratos com as duas datas</span></div>
          </div>
        }
      }
      <div class="sub-head"><h3>Por categoria</h3><small class="key"><i></i>barra: mediana <i class="tick"></i>traço: percentil 90</small></div>
      <p class="hint">Metade dos contratos fica abaixo da mediana; nove em cada dez, abaixo do percentil 90. {{ label }}. Só categorias com pelo menos {{ it.minN }} contratos.</p>
      <vp-bar-list [rows]="rows()" valueLabel="Dias" [label]="'Dias, ' + gapLabel() + ', por divisão CPV'" />
    </vp-figure>
  `
})
export class FigureB8Component {
  readonly file = input.required<BarometroFile>();
  readonly page = input(false);
  readonly nf = nf;
  readonly days = days;
  readonly label = '2025 e 2026 (ano em curso)';
  readonly gaps = GAPS;
  readonly gap = signal<Gap>('publish');
  readonly gapLabel = computed(() => GAPS.find(g => g.key === this.gap())!.label.toLowerCase());

  /** The numbers of a cell, or null when it is under the minimum or has no value. */
  shown(s: Spread): { median: number; p90: number } | null {
    return s.n >= this.file().items.B8.minN && s.median !== null && s.p90 !== null ? { median: s.median, p90: s.p90 } : null;
  }

  readonly all = computed(() => this.file().items.B8.values.find(v => isAll(v.division)) ?? null);
  readonly rows = computed((): BarRow[] => {
    const g = this.gap(), a = this.all();
    const list = byCode(this.file().items.B8.values.filter(v => !isAll(v.division))).filter(r => this.shown(r[g]));
    void a;
    const max = Math.max(1, ...list.map(r => this.shown(r[g])!.p90));
    return list.map(r => {
      const s = this.shown(r[g])!;
      return {
        key: r.division, code: r.division, label: r.name,
        pct: 100 * s.median / max, tick: 100 * s.p90 / max, text: days(s.median),
        meta: `percentil 90: ${days(s.p90)} · ${nf(r[g].n)} contratos`
      };
    });
  });

  readonly receipts = computed(() => receiptItems(this.file(), this.file().items.B8.src,
    s => `${yearLabel(s.year)}: dias até assinar e até publicar`,
    () => { const a = this.all(); return a ? `${nf(a.decide.n)} contratos com decisão e celebração; ${nf(a.publish.n)} com celebração e publicação (2025 e 2026 juntos)` : '—'; }));
}
