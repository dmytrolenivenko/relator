import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BarometroFile, B6Cell } from '../../core/models/derived.models';
import { BarListComponent, BarRow } from './bar-list.component';
import { FigureComponent } from './figure.component';
import { nf, pct, ptDate, receiptItems, share } from './barometro.util';

/**
 * B6: services contracts that ended more than a year ago, and whether the same buyer signed another contract of the same
 * code afterwards. Categories (CPV divisions, then 8-digit codes) by code, never by a figure. No "probabilidade".
 * The other three numbers of each category sit under its name; the bar is the one the sentence is about.
 */
@Component({
  selector: 'vp-figure-b6',
  standalone: true,
  imports: [FigureComponent, BarListComponent, RouterLink],
  styleUrl: './figure.css',
  template: `
    @let it = file().items.B6;
    <vp-figure fid="b6" heading="Contratos de serviços que terminaram: o que veio depois" [file]="file()" [rule]="it.rule" [src]="it.src" [items]="receipts()" [page]="page()">
      <p class="hint">O novo contrato conta se foi assinado pelo mesmo comprador, com o mesmo código CPV, depois do fim previsto e até um ano depois, noutro procedimento. Por baixo de cada categoria: quantos terminaram, quantos dos novos foram para o mesmo fornecedor, e quantos dos primeiros foram por consulta prévia ou sem concurso. Só categorias com pelo menos 30 contratos terminados. Dados até {{ date(it.asOf) }}.</p>
      <div class="strip">
        <div><span class="strip-n">{{ pct(it.total.withSuccessor, it.total.leads) }}</span><span class="strip-l">com novo contrato</span></div>
        <div><span class="strip-n">{{ pct(it.total.sameSupplier, it.total.withSuccessor) }}</span><span class="strip-l">desses, mesmo fornecedor</span></div>
        <div><span class="strip-n">{{ nf(it.total.leads) }}</span><span class="strip-l">contratos de serviços terminados</span></div>
      </div>
      <div class="sub-head"><h3>Por categoria</h3><small>barra: com novo contrato do mesmo comprador e código</small></div>
      <vp-bar-list [rows]="divisions()" valueLabel="Percentagem" label="Contratos de serviços terminados com novo contrato, por divisão CPV" />
      @if (codes().length) {
        <details>
          <summary>Por código CPV de 8 dígitos ({{ codes().length }} códigos com pelo menos 30 contratos)</summary>
          <vp-bar-list [rows]="codes()" valueLabel="Percentagem" label="Contratos de serviços terminados com novo contrato, por código CPV de 8 dígitos" />
        </details>
      }
      @if (!embed()) {
        <p class="go"><a routerLink="/mercado" fragment="contratos">Os contratos de serviços que terminam nos próximos meses estão em Oportunidades ›</a></p>
      }
    </vp-figure>
  `
})
export class FigureB6Component {
  readonly file = input.required<BarometroFile>();
  readonly page = input(false);
  readonly embed = input(false);
  readonly nf = nf;
  readonly pct = pct;
  readonly date = ptDate;

  private row(c: B6Cell): BarRow {
    return {
      key: c.key, code: c.key, label: c.name,
      pct: share(c.withSuccessor, c.leads), text: pct(c.withSuccessor, c.leads),
      meta: `${nf(c.leads)} terminados · ${pct(c.sameSupplier, c.withSuccessor)} dos novos com o mesmo fornecedor · ${pct(c.firstOpenless, c.leads)} dos primeiros sem concurso`
    };
  }

  private static readonly sorted = (rows: B6Cell[]): B6Cell[] => [...rows].sort((a, b) => a.key.localeCompare(b.key));
  readonly divisions = computed((): BarRow[] => FigureB6Component.sorted(this.file().items.B6.divisions).map(c => this.row(c)));
  readonly codes = computed((): BarRow[] => FigureB6Component.sorted(this.file().items.B6.codes).map(c => this.row(c)));

  readonly receipts = computed(() => receiptItems(this.file(), this.file().items.B6.src,
    s => `Ficheiro de ${s.year}: lido para os contratos de serviços terminados (total de todos os anos)`,
    () => `${nf(this.file().items.B6.total.leads)} contratos terminados; ${nf(this.file().items.B6.total.withSuccessor)} com novo contrato do mesmo comprador e código`));
}
