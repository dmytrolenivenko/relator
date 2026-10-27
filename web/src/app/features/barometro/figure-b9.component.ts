import { Component, computed, input, signal } from '@angular/core';
import { BarometroFile } from '../../core/models/derived.models';
import { PickOption } from '../../shared/pick.component';
import { SwitchComponent } from '../../shared/switch.component';
import { BarListComponent, BarRow } from './bar-list.component';
import { FigureComponent } from './figure.component';
import { byCode, isAll, nf, pct, receiptItems, share, yearLabel } from './barometro.util';

type Part = 'framework' | 'centralised' | 'eco';
const PARTS: PickOption[] = [
  { key: 'framework', label: 'Acordo-quadro' },
  { key: 'centralised', label: 'Procedimento centralizado' },
  { key: 'eco', label: 'Critérios ecológicos' }
];

/**
 * B9: the share of contracts under a framework agreement, from a centralised procedure, and with ecological
 * criteria, overall and by CPV division, 2025 and 2026 pooled. One share at a time (the switch), rows by division code.
 */
@Component({
  selector: 'vp-figure-b9',
  standalone: true,
  imports: [FigureComponent, SwitchComponent, BarListComponent],
  styleUrl: './figure.css',
  template: `
    @let it = file().items.B9;
    <vp-figure fid="b9" heading="Acordos-quadro, compras centralizadas e critérios ecológicos" [file]="file()" [rule]="it.rule" [src]="it.src" [items]="receipts()" [showsCurrent]="true" [page]="page()">
      @if (all(); as a) {
        <div class="strip">
          <div><span class="strip-n">{{ pct(a.framework, a.n) }}</span><span class="strip-l">ao abrigo de acordo-quadro</span></div>
          <div><span class="strip-n">{{ pct(a.centralised, a.n) }}</span><span class="strip-l">de procedimento centralizado</span></div>
          <div><span class="strip-n">{{ pct(a.eco, a.n) }}</span><span class="strip-l">com critérios ecológicos</span></div>
        </div>
      }
      <div class="sub-head"><h3>Por categoria</h3></div>
      <vp-switch [options]="parts" [value]="part()" label="Parte dos contratos" (pick)="part.set($any($event))" />
      <p class="hint">{{ label }}. Só categorias com pelo menos {{ it.minN }} contratos.</p>
      <vp-bar-list [rows]="rows()" valueLabel="Percentagem" [label]="'Parte dos contratos com ' + partLabel() + ', por divisão CPV'" />
    </vp-figure>
  `
})
export class FigureB9Component {
  readonly file = input.required<BarometroFile>();
  readonly page = input(false);
  readonly nf = nf;
  readonly pct = pct;
  readonly label = '2025 e 2026 (ano em curso)';
  readonly parts = PARTS;
  readonly part = signal<Part>('framework');
  readonly partLabel = computed(() => PARTS.find(p => p.key === this.part())!.label.toLowerCase());

  readonly all = computed(() => this.file().items.B9.values.find(v => isAll(v.division)) ?? null);
  readonly rows = computed((): BarRow[] => {
    const p = this.part(), min = this.file().items.B9.minN;
    const list = byCode(this.file().items.B9.values.filter(v => !isAll(v.division) && v.n >= min));
    return [...list.map(r => ({ key: r.division, code: r.division, label: r.name, pct: share(r[p], r.n), text: pct(r[p], r.n), meta: `${nf(r.n)} contratos` }))];
  });

  readonly receipts = computed(() => receiptItems(this.file(), this.file().items.B9.src,
    s => `${yearLabel(s.year)}: acordo-quadro, centralizado, critérios ecológicos`,
    () => { const a = this.all(); return a ? `${nf(a.n)} contratos (2025 e 2026 juntos): ${pct(a.framework, a.n)} acordo-quadro, ${pct(a.centralised, a.n)} centralizado, ${pct(a.eco, a.n)} critérios ecológicos` : '—'; }));
}
