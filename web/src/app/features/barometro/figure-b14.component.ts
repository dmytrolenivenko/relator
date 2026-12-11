import { Component, computed, input, signal } from '@angular/core';
import { BarometroFile } from '../../core/models/derived.models';
import { SwitchComponent } from '../../shared/switch.component';
import { PickOption } from '../../shared/pick.component';
import { BarListComponent, BarRow } from './bar-list.component';
import { FigureComponent } from './figure.component';
import { StatStripComponent } from '../../shared/ui/stat-strip.component';
import { eurM, nf, pct, receiptItems, share, yearLabel } from './barometro.util';
import { eurShort } from '../../core/format';

/**
 * B14: the price of the contracts already signed, by the year their planned end falls in. It is the total price of each contract,
 * never what will be spent in that year, and contracts get modified. The lines that are not a future end (already ended, no term,
 * a term beyond 30 years) are shown, so everything adds up.
 */
@Component({
  selector: 'vp-figure-b14',
  standalone: true,
  imports: [FigureComponent, StatStripComponent, SwitchComponent, BarListComponent],
  styleUrl: './figure.css',
  template: `
    @let it = file().items.B14!;
    <vp-figure fid="b14" heading="Contratos já assinados, por ano do fim previsto" [file]="file()" [rule]="it.closes ? it.rule + ' Fecho: ' + it.closes.rule : it.rule" [src]="it.src" [items]="receipts()" [showsCurrent]="!!closes()" [page]="page()">
      @if (all(); as a) {
        <vp-stat-strip [cells]="[
          { n: eurShort(a.future.euros), label: 'ainda por terminar', sub: nf(a.future.n) + ' contratos' },
          { n: eurShort(nextYear()?.euros ?? 0), label: 'com fim previsto em ' + (it.asOfYear + 1) }
        ]" />
        <p class="hint">É o <b>preço contratual total</b> de cada contrato, não o que será gasto nesse ano. Contratos celebrados desde {{ it.years[0] }}; os mais antigos não são lidos. Fim previsto = data de celebração + prazo de execução; os contratos podem ser modificados.</p>
        <div class="sub-head"><h3>Por ano do fim previsto</h3><small>todos os contratos; barra: preço total</small></div>
        <vp-bar-list [rows]="yearRows()" [sortable]="false" [fold]="12" label="Preço total dos contratos já assinados, por ano do fim previsto" />
        <p class="hint">À parte: {{ nf(a.ended.n) }} contratos ({{ eurM(a.ended.euros) }}) com fim previsto já passado; {{ nf(a.noTerm.n) }} ({{ eurM(a.noTerm.euros) }}) sem prazo de execução ou sem data de celebração; {{ nf(a.implausible.n) }} ({{ eurM(a.implausible.euros) }}) com prazo superior a {{ nf(it.termMaxDays) }} dias. Nada disto entra nas barras de cima.</p>
        @if (divisionRows().length) {
          <div class="sub-head"><h3>Por categoria</h3><small>barra: preço total dos contratos com fim previsto no ano escolhido; só categorias com pelo menos {{ it.minN }} contratos</small></div>
          <vp-switch [options]="yearOptions()" [value]="'' + endYear()" label="Fim previsto em" (pick)="picked.set(+$event)" />
          <vp-bar-list [rows]="divisionRows()" valueLabel="Preço total" [label]="'Preço total dos contratos com fim previsto em ' + endYear() + ', por divisão CPV'" />
        }
      }
      @if (closes(); as cl) {
        <div class="sub-head"><h3>Fim previsto e fecho indicado</h3><small>só os contratos que indicam a data de fecho</small></div>
        <div class="scroll" tabindex="0" role="region" aria-label="Data de fecho indicada face ao fim previsto, por ano do contrato">
          <table class="data">
            <caption>Contratos com fim previsto, por ano do contrato: quantos indicam a data de fecho, e quando fecharam face ao fim previsto</caption>
            <thead><tr><th class="name" scope="col">Ano</th><th scope="col">Indicam fecho</th><th scope="col">Antes do fim previsto</th><th scope="col">Até {{ cl.lateDays }} dias depois</th><th scope="col">Mais de {{ cl.lateDays }} dias depois</th><th scope="col">Mediana (dias)</th></tr></thead>
            <tbody>
              @for (v of cl.values; track v.year) {
                <tr>
                  <th scope="row">{{ yearLabel(v.year) }}</th>
                  <td>{{ pct(v.reported, v.withEnd) }} <small>de {{ nf(v.withEnd) }}</small></td>
                  <td>{{ pct(v.before, dated(v)) }}</td>
                  <td>{{ pct(v.within, dated(v)) }}</td>
                  <td>{{ pct(v.after, dated(v)) }}</td>
                  <td>{{ v.median === null ? '—' : signed(v.median) }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <p class="hint">A data de fecho só vem em parte dos contratos, e menos nos mais recentes: as percentagens são dos que a indicam. Fecho = data de fecho no Portal BASE; fim previsto = data de celebração + prazo de execução. Contratos recentes tiveram menos tempo para fechar: não se comparam anos entre si. Não diz porquê.</p>
      }
    </vp-figure>
  `
})
export class FigureB14Component {
  readonly file = input.required<BarometroFile>();
  readonly page = input(false);
  readonly nf = nf;
  readonly eurM = eurM;
  readonly eurShort = eurShort;
  readonly pct = pct;
  readonly yearLabel = yearLabel;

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

  /** The reported closes (absent in files built before 1 Nov 2026: the block is not drawn). */
  readonly closes = computed(() => { const c = this.file().items.B14!.closes; return c?.values.length ? c : null; });
  /** Closes compared with the planned end: the reported ones less those counted apart. */
  dated(v: { reported: number; apart: number }): number { return v.reported - v.apart; }
  /** −12 / +13 days: the sign says on which side of the planned end. */
  signed(n: number): string { return n > 0 ? `+${nf(n)}` : n < 0 ? `−${nf(-n)}` : '0'; }

  readonly receipts = computed(() => [
    ...receiptItems(this.file(), this.file().items.B14!.src,
      s => `Ficheiro de ${s.year}: preço e prazo`,
      () => { const a = this.all(); return a ? `${nf(a.future.n)} contratos com fim previsto depois da data dos dados, em todos os ficheiros lidos` : '—'; }),
    ...(this.closes() ? receiptItems(this.file(), this.closes()!.src,
      s => `Ficheiro de ${s.year}: data de fecho`,
      s => {
        const v = this.closes()!.values.find(x => x.year === s.year);
        return v ? `${nf(v.reported)} de ${nf(v.withEnd)} contratos com fim previsto indicam fecho; ${nf(v.after)} mais de ${this.closes()!.lateDays} dias depois, ${nf(v.before)} antes, ${nf(v.within)} até ${this.closes()!.lateDays} dias depois, ${nf(v.apart)} à parte` : '—';
      }) : [])
  ]);
}
