import { Component, computed, input, signal } from '@angular/core';
import { B16Item, BarometroFile } from '../../core/models/derived.models';
import { SwitchComponent } from '../../shared/switch.component';
import { PickOption } from '../../shared/pick.component';
import { BarListComponent, BarRow } from './bar-list.component';
import { FigureComponent } from './figure.component';
import { byCode, eurM, isAll, nf, pct, receiptItems, share, yearLabel } from './barometro.util';

type Cell = B16Item['values'][number];
/** Contracts or euros that name a criterion: the base of every share (the ones without one are said apart). */
const named = (c: Cell, k: 'n' | 'euros') => c.price[k] + c.multi[k];
/** Contracts counted but not in either line: no criterion given, or lots that disagree (absent in files built before 8 Nov 2026). */
const apart = (c: Cell) => c.none.n + (c.mixed?.n ?? 0);
const apartEuros = (c: Cell) => c.none.euros + (c.mixed?.euros ?? 0);

/**
 * B16: how the winner of a contract with competition was chosen, by the award criterion the Portal BASE gives (TipoCriterioAdjudicacao):
 * price alone or several factors, in contracts and in euros. Rows by division code, never by the share; no sentence on why.
 */
@Component({
  selector: 'vp-figure-b16',
  standalone: true,
  imports: [FigureComponent, SwitchComponent, BarListComponent],
  styleUrl: './figure.css',
  template: `
    @let it = file().items.B16!;
    <vp-figure fid="b16" heading="Como se escolhe o vencedor" [file]="file()" [rule]="it.rule" [src]="it.src" [items]="receipts()" [showsCurrent]="true" [page]="page()">
      <vp-switch [options]="yearOptions()" [value]="'' + year()" label="Ano" (pick)="picked.set(+$event)" />
      @if (all(); as a) {
        <div class="strip">
          <div><span class="strip-n">{{ pct(a.multi.euros, named(a, 'euros')) }}</span><span class="strip-l">do valor por vários fatores em {{ year() }}</span></div>
          <div><span class="strip-n">{{ pct(a.multi.n, named(a, 'n')) }}</span><span class="strip-l">dos contratos por vários fatores</span></div>
          <div><span class="strip-n">{{ nf(named(a, 'n')) }}</span><span class="strip-l">contratos com critério indicado</span></div>
        </div>
        <ul class="sentences">
          <li>Só pelo preço ou custo (monofator): {{ nf(a.price.n) }} contratos, {{ eurM(a.price.euros) }}.</li>
          <li>Por vários fatores, como qualidade e preço (multifator): {{ nf(a.multi.n) }} contratos, {{ eurM(a.multi.euros) }}.</li>
        </ul>
        <p class="hint">Contratos adjudicados em concurso: sem ajuste direto, sem acordo-quadro e sem «contratação excluída» nem isenção dos setores especiais. À parte: {{ nf(apart(a)) }} contratos ({{ eurM(apartEuros(a)) }}) sem critério indicado ou com lotes de critérios diferentes.</p>
      }
      <div class="sub-head"><h3>Por categoria</h3><small>barra: parte do valor por vários fatores; só categorias com pelo menos {{ it.minN }} contratos</small></div>
      <vp-bar-list [rows]="rows()" valueLabel="Percentagem" [label]="'Valor dos contratos de ' + year() + ' escolhidos por vários fatores, por divisão CPV'" />
    </vp-figure>
  `
})
export class FigureB16Component {
  readonly file = input.required<BarometroFile>();
  readonly page = input(false);
  readonly ano = input<number | null>(null);
  readonly nf = nf;
  readonly pct = pct;
  readonly eurM = eurM;
  readonly named = named;
  readonly apart = apart;
  readonly apartEuros = apartEuros;

  readonly picked = signal<number | null>(null);
  readonly years = computed(() => this.file().years.display.filter(y => this.file().items.B16!.years.includes(y)));
  readonly year = computed(() => {
    const ys = this.years(), want = this.picked() ?? this.ano();
    return want !== null && ys.includes(want) ? want : ys.includes(2025) ? 2025 : ys.at(-1) ?? 2025;
  });
  readonly yearOptions = computed((): PickOption[] => this.years().map(y => ({ key: '' + y, label: yearLabel(y) })));

  private readonly ofYear = computed(() => this.file().items.B16!.values.filter(v => v.year === this.year()));
  readonly all = computed(() => this.ofYear().find(v => isAll(v.division)) ?? null);
  readonly rows = computed((): BarRow[] => byCode(this.ofYear().filter(v => !isAll(v.division))).map(r => ({
    key: r.division, code: r.division, label: r.name,
    pct: share(r.multi.euros, named(r, 'euros')), text: pct(r.multi.euros, named(r, 'euros')),
    meta: `${nf(r.multi.n)} de ${nf(named(r, 'n'))} contratos`
  })));

  readonly receipts = computed(() => receiptItems(this.file(), this.file().items.B16!.src,
    s => `${yearLabel(s.year)}: critério de adjudicação`,
    s => {
      const a = this.file().items.B16!.values.find(v => v.year === s.year && isAll(v.division));
      return a ? `${nf(a.price.n)} contratos só pelo preço (${eurM(a.price.euros)}); ${nf(a.multi.n)} por vários fatores (${eurM(a.multi.euros)}); ${nf(apart(a))} à parte (sem critério indicado ou lotes de critérios diferentes)` : '—';
    }));
}
