import { Component, computed, input, signal } from '@angular/core';
import { BarometroFile } from '../../core/models/derived.models';
import { SwitchComponent } from '../../shared/switch.component';
import { PickOption } from '../../shared/pick.component';
import { BarListComponent, BarRow } from './bar-list.component';
import { FigureComponent } from './figure.component';
import { byCode, dec, nf, pct, receiptItems, share, yearLabel } from './barometro.util';

/** 0.0307 → "3,1%". */
const pc = (f: number | null): string => (f === null ? '—' : `${dec(100 * f)}%`);

/**
 * B13: how far below its base price a tender's contract came out, by the number of bidders the Portal BASE lists. Only tenders with
 * a single contract (the base price is the whole procedure's). The four rows sit side by side; the page never says that one thing
 * leads to the other. By category, the median for one bidder and for five or more, never a ranking.
 */
@Component({
  selector: 'vp-figure-b13',
  standalone: true,
  imports: [FigureComponent, SwitchComponent, BarListComponent],
  styleUrl: './figure.css',
  template: `
    @let it = file().items.B13!;
    <vp-figure fid="b13" heading="O preço contratado face ao preço base" [file]="file()" [rule]="it.rule" [src]="it.src" [items]="receipts()" [showsCurrent]="true" [page]="page()">
      <vp-switch [options]="yearOptions()" [value]="'' + year()" label="Ano" (pick)="picked.set(+$event)" />
      <p class="hint">Procedimentos com um só contrato, feitos com concorrência (não sem concurso) e fora de acordos-quadro, com preço base e pelo menos um concorrente com NIF indicado no Portal BASE. Desconto = quanto o preço contratual ficou abaixo do preço base.</p>
      <div class="scroll" tabindex="0" role="region" [attr.aria-label]="'Desconto face ao preço base em ' + year() + ', por número de concorrentes indicados'">
        <table class="data">
          <caption>{{ year() }}: procedimentos por número de concorrentes indicados</caption>
          <thead><tr><th class="name" scope="col">Concorrentes indicados</th><th scope="col">Procedimentos</th><th scope="col">Desconto mediano</th><th scope="col">Metade central</th><th scope="col">Pelo preço base</th><th scope="col">Acima do preço base</th></tr></thead>
          <tbody>
            @for (r of table(); track r.key) {
              <tr>
                <th scope="row">{{ r.label }}</th>
                <td>{{ nf(r.n) }}</td>
                <td>{{ pc(r.median) }}</td>
                <td>{{ pc(r.p25) }} a {{ pc(r.p75) }}</td>
                <td>{{ pct(r.atBase, r.n) }}</td>
                <td>{{ nf(r.above) }}</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
      @if (zeroOne(); as z) { <p class="hint">Com 1 concorrente, o desconto mediano é 0,0% porque {{ z }} assinaram exatamente pelo preço base: mais de metade. Não é um erro de conta.</p> }
      <p class="hint">«Metade central» = do percentil 25 ao 75. «Pelo preço base» = preço contratual igual ao preço base. Contratos com preço acima do preço base contam à parte e não entram no desconto. @if (pop(); as p) { {{ nf(p.used) }} dos {{ nf(p.singleProcedures) }} procedimentos de {{ year() }} com um só contrato têm os dados todos para esta comparação. }</p>
      @if (rows().length) {
        <div class="sub-head"><h3>Por categoria</h3><small>barra: desconto mediano com {{ labelOf(bucket()) }}; só categorias com pelo menos {{ it.minN }} procedimentos nesse grupo</small></div>
        <vp-switch [options]="bucketOptions()" [value]="bucket()" label="Concorrentes indicados" (pick)="bucketPicked.set('' + $event)" />
        <vp-bar-list [rows]="rows()" valueLabel="Desconto" [label]="'Desconto mediano face ao preço base em ' + year() + ', por divisão CPV'" />
      }
    </vp-figure>
  `
})
export class FigureB13Component {
  readonly file = input.required<BarometroFile>();
  readonly page = input(false);
  readonly ano = input<number | null>(null);
  readonly nf = nf;
  readonly pct = pct;
  readonly pc = pc;

  readonly picked = signal<number | null>(null);
  readonly bucketPicked = signal<string | null>(null);
  readonly years = computed(() => this.file().years.display.filter(y => this.file().items.B13!.years.includes(y)));
  readonly year = computed(() => {
    const ys = this.years(), want = this.picked() ?? this.ano();
    return want !== null && ys.includes(want) ? want : ys.includes(2025) ? 2025 : ys.at(-1) ?? 2025;
  });
  readonly yearOptions = computed((): PickOption[] => this.years().map(y => ({ key: '' + y, label: yearLabel(y) })));
  readonly bucketOptions = computed((): PickOption[] => this.file().items.B13!.buckets.map(b => ({ key: b.key, label: b.key })));
  readonly bucket = computed(() => this.bucketPicked() ?? this.file().items.B13!.buckets[0].key);
  labelOf = (key: string): string => this.file().items.B13!.buckets.find(b => b.key === key)?.label ?? key;
  readonly pop = computed(() => this.file().items.B13!.population.find(p => p.year === this.year()) ?? null);

  /** The four buckets of the whole market, in order of the number of bidders. */
  readonly table = computed(() => this.file().items.B13!.buckets.map(b => {
    const c = this.file().items.B13!.values.find(v => v.year === this.year() && v.division === '*' && v.bucket === b.key);
    return { key: b.key, label: b.label, n: c?.n ?? 0, median: c?.median ?? null, p25: c?.p25 ?? null, p75: c?.p75 ?? null, atBase: c?.atBase ?? 0, above: c?.above ?? 0 };
  }));

  /** A median of 0,0% with one bidder: more than half signed at the base price itself (the share, for the line under the table). */
  readonly zeroOne = computed(() => { const r = this.table().find(x => x.key === '1'); return r && r.median === 0 && 2 * r.atBase > r.n ? `${nf(r.atBase)} de ${nf(r.n)} (${pct(r.atBase, r.n)})` : null; });

  /** Median discount per division for the chosen bucket; rows by code. Bars scale to the largest median shown. */
  readonly rows = computed((): BarRow[] => {
    const it = this.file().items.B13!;
    const cells = it.values.filter(v => v.year === this.year() && v.division !== '*' && v.bucket === this.bucket());
    const max = Math.max(0.0001, ...cells.map(c => c.median ?? 0));
    return byCode(cells.map(c => ({ ...c, code: c.division }))).map(c => ({
      key: c.division, code: c.division, label: it.divisions[c.division] ?? `Divisão CPV ${c.division}`,
      pct: share(c.median ?? 0, max), text: pc(c.median), meta: `${nf(c.n)} procedimentos`
    }));
  });

  readonly receipts = computed(() => receiptItems(this.file(), this.file().items.B13!.src,
    s => `${yearLabel(s.year)}: preço contratual e preço base`,
    s => { const p = this.file().items.B13!.population.find(y => y.year === s.year); return p ? `${nf(p.used)} procedimentos comparados, de ${nf(p.singleProcedures)} com um só contrato` : '—'; }));
}
