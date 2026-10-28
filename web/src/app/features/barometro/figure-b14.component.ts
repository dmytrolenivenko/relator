import { Component, computed, input, signal } from '@angular/core';
import { BarometroFile } from '../../core/models/derived.models';
import { SwitchComponent } from '../../shared/switch.component';
import { PickOption } from '../../shared/pick.component';
import { BarListComponent, BarRow } from './bar-list.component';
import { FigureComponent } from './figure.component';
import { eurM, nf, receiptItems, share } from './barometro.util';

/**
 * B14: the price of the contracts already signed, by the year their planned end falls in. It is the total price of each contract,
 * never what will be spent in that year, and contracts get modified. The lines that are not a future end (already ended, no term,
 * a term beyond 30 years) are shown, so everything adds up.
 */
@Component({
  selector: 'vp-figure-b14',
  standalone: true,
  imports: [FigureComponent, SwitchComponent, BarListComponent],
  styleUrl: './figure.css',
  template: `
    @let it = file().items.B14!;
    <vp-figure fid="b14" heading="Contratos já assinados, por ano do fim previsto" [file]="file()" [rule]="it.rule" [src]="it.src" [items]="receipts()" [page]="page()">
      @if (all(); as a) {
        <div class="strip">
          <div><span class="strip-n">{{ eurM(a.future.euros) }}</span><span class="strip-l">preço total de {{ nf(a.future.n) }} contratos com fim previsto depois de hoje</span></div>
          <div><span class="strip-n">{{ eurM(nextYear()?.euros ?? 0) }}</span><span class="strip-l">com fim previsto em {{ it.asOfYear + 1 }}</span></div>
        </div>
        <p class="hint">É o <b>preço contratual total</b> de cada contrato, não o que será gasto nesse ano. Contratos celebrados desde {{ it.years[0] }}; os mais antigos não são lidos. Fim previsto = data de celebração + prazo de execução; os contratos podem ser modificados.</p>
        <div class="sub-head"><h3>Por ano do fim previsto</h3><small>todos os contratos; barra: preço total</small></div>
        <vp-bar-list [rows]="yearRows()" [sortable]="false" [fold]="12" label="Preço total dos contratos já assinados, por ano do fim previsto" />
        <p class="hint">À parte: {{ nf(a.ended.n) }} contratos ({{ eurM(a.ended.euros) }}) com fim previsto já passado; {{ nf(a.noTerm.n) }} ({{ eurM(a.noTerm.euros) }}) sem prazo de execução ou sem data de celebração; {{ nf(a.implausible.n) }} ({{ eurM(a.implausible.euros) }}) com prazo superior a {{ nf(it.termMaxDays) }} dias. Nada disto entra nas barras de cima.</p>
        @if (divisionRows().length) {
          <div class="sub-head"><h3>Por categoria</h3><small>barra: preço total dos contratos com fim previsto no ano escolhido; só categorias com pelo menos {{ it.minN }} contratos</small></div>
          <vp-switch [options]="yearOptions()" [value]="'' + endYear()" label="Fim previsto em" [tabsOnPhone]="true" (pick)="picked.set(+$event)" />
          <vp-bar-list [rows]="divisionRows()" valueLabel="Preço total" [label]="'Preço total dos contratos com fim previsto em ' + endYear() + ', por divisão CPV'" />
        }
      }
    </vp-figure>
  `
})
export class FigureB14Component {
  readonly file = input.required<BarometroFile>();
  readonly page = input(false);
  readonly nf = nf;
  readonly eurM = eurM;

  readonly picked = signal<number | null>(null);
  readonly all = computed(() => this.file().items.B14!.cells.find(c => c.key === '*') ?? null);
  readonly nextYear = computed(() => this.all()?.byYear.find(y => y.year === this.file().items.B14!.asOfYear + 1) ?? null);

  /** The first few end years, as a choice for the category list. */
  readonly yearOptions = computed((): PickOption[] => (this.all()?.byYear ?? []).slice(0, 4).map(y => ({ key: '' + y.year, label: '' + y.year })));
  readonly endYear = computed(() => { const o = this.yearOptions(); const w = this.picked(); return w !== null && o.some(x => x.key === '' + w) ? w : Number(o[1]?.key ?? o[0]?.key); });

  readonly yearRows = computed((): BarRow[] => {
    const a = this.all();
    if (!a) return [];
    const max = Math.max(1, ...a.byYear.map(y => y.euros), a.later.euros);
    return [
      ...a.byYear.map(y => ({ key: '' + y.year, label: `${y.year}${y.year === this.file().items.B14!.asOfYear ? ' (resto do ano)' : ''}`, pct: share(y.euros, max), text: eurM(y.euros), meta: `${nf(y.n)} contratos` })),
      { key: 'later', label: `Depois de ${a.byYear.at(-1)!.year}`, pct: share(a.later.euros, max), text: eurM(a.later.euros), meta: `${nf(a.later.n)} contratos` }
    ];
  });

  readonly divisionRows = computed((): BarRow[] => {
    const y = this.endYear();
    const cells = this.file().items.B14!.cells.filter(c => c.key.startsWith('div:')).map(c => ({ c, v: c.byYear.find(b => b.year === y) ?? { n: 0, euros: 0, year: y } }));
    const max = Math.max(1, ...cells.map(x => x.v.euros));
    return cells.map(({ c, v }) => ({ key: c.key, code: c.key.slice(4), label: c.label, pct: share(v.euros, max), text: eurM(v.euros), meta: `${nf(v.n)} contratos` }))
      .sort((a, b) => a.code!.localeCompare(b.code!));
  });

  readonly receipts = computed(() => receiptItems(this.file(), this.file().items.B14!.src,
    s => `Ficheiro de ${s.year}: preço e prazo`,
    () => { const a = this.all(); return a ? `${nf(a.future.n)} contratos com fim previsto depois da data dos dados, em todos os ficheiros lidos` : '—'; }));
}
