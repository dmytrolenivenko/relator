import { Component, computed, input, signal } from '@angular/core';
import { BarometroFile } from '../../core/models/derived.models';
import { SwitchComponent } from '../../shared/switch.component';
import { PickOption } from '../../shared/pick.component';
import { FigureComponent } from './figure.component';
import { nf, pct, receiptItems, yearLabel } from './barometro.util';

/**
 * B12: when a contract is first modified and whether its term changed, by procedure family and kind of contract side by side.
 * B10 says why; this says when. Two rows next to each other, never a sentence that links a family to an outcome.
 */
@Component({
  selector: 'vp-figure-b12',
  standalone: true,
  imports: [FigureComponent, SwitchComponent],
  styleUrl: './figure.css',
  template: `
    @let it = file().items.B12!;
    <vp-figure fid="b12" heading="Quando os contratos são modificados" [file]="file()" [rule]="it.rule" [src]="it.src" [items]="receipts()" [showsCurrent]="true" [page]="page()">
      <vp-switch [options]="yearOptions()" [value]="'' + year()" label="Ano do contrato" (pick)="picked.set(+$event)" />
      @if (all(); as a) {
        <div class="strip">
          <div><span class="strip-n">{{ a.median ?? '—' }} dias</span><span class="strip-l">mediana até à 1.ª modificação</span></div>
          <div><span class="strip-n">{{ pct(a.within, a.timed) }}</span><span class="strip-l">1.ª modificação até {{ it.within }} dias</span></div>
          <div><span class="strip-n">{{ pct(a.termLonger, a.termWith) }}</span><span class="strip-l">com prazo mais longo</span></div>
        </div>
        <ul class="sentences">
          <li>{{ nf(a.contracts) }} contratos de {{ year() }} com pelo menos uma modificação publicada. Em metade a primeira veio até {{ a.median ?? '—' }} dias depois da assinatura; em três quartos até {{ a.p75 ?? '—' }}.</li>
          <li>{{ nf(a.termLonger) }} dos {{ nf(a.termWith) }} contratos com prazo comparável ficaram, após a última modificação publicada, com um prazo de execução superior ao inicial; em {{ nf(a.termDouble) }} é mais do dobro.</li>
        </ul>
        <div class="scroll" tabindex="0" role="region" [attr.aria-label]="'Modificações de contratos de ' + year() + ', por procedimento e por tipo de contrato'">
          <table class="data">
            <caption>Contratos de {{ year() }} com modificação publicada, por procedimento e por tipo de contrato (só com pelo menos {{ it.minN }} contratos)</caption>
            <thead><tr><th class="name" scope="col">Corte</th><th scope="col">Contratos</th><th scope="col">Mediana até à 1.ª modificação (dias)</th><th scope="col">Até {{ it.within }} dias</th><th scope="col">Prazo superior ao inicial</th><th scope="col">Prazo mais do dobro</th></tr></thead>
            <tbody>
              @for (c of cells(); track c.key) {
                <tr [class.all]="c.key === '*'">
                  <th scope="row">{{ c.label }}</th>
                  <td>{{ nf(c.contracts) }}</td>
                  <td>{{ c.median ?? '—' }}</td>
                  <td>{{ pct(c.within, c.timed) }}</td>
                  <td>{{ pct(c.termLonger, c.termWith) }}</td>
                  <td>{{ pct(c.termDouble, c.termWith) }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <p class="hint">Um contrato com várias modificações conta uma vez: a data é a da primeira, o prazo o da última. O prazo comparado é o prazo total indicado no Portal BASE, só em contratos com prazo inicial positivo. Um contrato de {{ year() }} pode ainda vir a ser modificado. Contratos recentes tiveram menos tempo para serem modificados: não se comparam anos entre si.</p>
      }
    </vp-figure>
  `
})
export class FigureB12Component {
  readonly file = input.required<BarometroFile>();
  readonly page = input(false);
  readonly ano = input<number | null>(null);
  readonly nf = nf;
  readonly pct = pct;

  readonly picked = signal<number | null>(null);
  // Every contract year the item reads (2022–26 since 1 Nov 2026), not only the display years.
  readonly years = computed(() => [...this.file().items.B12!.years].sort((a, b) => a - b));
  readonly year = computed(() => {
    const ys = this.years(), want = this.picked() ?? this.ano();
    return want !== null && ys.includes(want) ? want : ys.includes(2025) ? 2025 : ys.at(-1) ?? 2025;
  });
  readonly yearOptions = computed((): PickOption[] => this.years().map(y => ({ key: '' + y, label: yearLabel(y) })));
  readonly v = computed(() => this.file().items.B12!.values.find(x => x.year === this.year()) ?? null);
  readonly cells = computed(() => this.v()?.cells ?? []);
  readonly all = computed(() => this.cells().find(c => c.key === '*') ?? null);

  readonly receipts = computed(() => receiptItems(this.file(), this.file().items.B12!.src,
    s => `${yearLabel(s.year)}: modificações ao longo do tempo`,
    s => { const x = this.file().items.B12!.values.find(y => y.year === s.year); return x ? `${nf(x.withMod)} contratos com modificação publicada` : '—'; }));
}
