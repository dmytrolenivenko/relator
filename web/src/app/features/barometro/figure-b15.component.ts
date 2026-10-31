import { Component, computed, input, signal } from '@angular/core';
import { BarometroFile } from '../../core/models/derived.models';
import { SwitchComponent } from '../../shared/switch.component';
import { PickOption } from '../../shared/pick.component';
import { FigureComponent } from './figure.component';
import { eurM, nf, pct, ptDate, receiptItems } from './barometro.util';
import { electionGrowth, growth } from './barometro.figures';

/**
 * B15: the contracts the municípios signed in the 90 days before a general local election, beside the same calendar days of the
 * two years before. One election is covered (the files start in 2022). An aggregate over every município: never one município, never
 * an order, and no word about why. The date is the CNE's; the other ballots of those days are listed.
 */
@Component({
  selector: 'vp-figure-b15',
  standalone: true,
  imports: [FigureComponent, SwitchComponent],
  styleUrl: './figure.css',
  template: `
    @let it = file().items.B15!;
    <vp-figure fid="b15" heading="Os municípios nos dias antes das eleições autárquicas" [file]="file()" [rule]="it.rule" [src]="it.src" [items]="receipts()" [showsCurrent]="true" [page]="page()">
      @if (elections().length > 1) { <vp-switch [options]="options()" [value]="e()!.date" label="Eleição" (pick)="picked.set('' + $event)" /> }
      @if (e(); as x) {
        @if (x.windows[0]; as w) {
          <p class="sentence">Nos {{ it.windowDays }} dias anteriores a <b>{{ date(x.date) }}</b> (eleições autárquicas), os {{ nf(it.municipalities) }} municípios celebraram <b>{{ nf(w.contracts) }}</b> contratos, no valor de {{ eurM(w.euros) }}; {{ pct(w.direct, w.nonFramework) }} desses contratos (em número, não em dinheiro) foram sem concurso, sem contar contratos ao abrigo de acordo-quadro.</p>
          @if (rise(x.windows); as g) {
            <p class="sentence">Face aos mesmos dias de {{ x.year - 1 }}: <b>{{ g.now }}</b>. Um ano antes, de {{ x.year - 2 }} para {{ x.year - 1 }}, sem eleições autárquicas, a subida já foi de {{ g.before }}: a comparar as duas, não o número sozinho.</p>
          }
        }
        <div class="scroll" tabindex="0" role="region" aria-label="Contratos dos municípios nos dias antes da eleição e nos mesmos dias dos dois anos anteriores">
          <table class="data">
            <caption>Contratos celebrados pelos municípios, soma de todos</caption>
            <thead><tr><th class="name" scope="col">Dias</th><th scope="col">Contratos</th><th scope="col">Face ao ano antes</th><th scope="col">Valor</th><th scope="col">Sem concurso (em número)</th><th scope="col">Abaixo de 5 000 € (em número)</th></tr></thead>
            <tbody>
              @for (w of x.windows; track w.back) {
                <tr [class.all]="w.election">
                  <th scope="row">{{ date(w.from) }} a {{ lastDay(w.to) }}@if (w.election) { <small> (antes da eleição)</small> }</th>
                  <td>{{ nf(w.contracts) }}</td>
                  <td>{{ yearBefore(x.windows, w) }}</td>
                  <td>{{ eurM(w.euros) }}</td>
                  <td>{{ pct(w.direct, w.nonFramework) }}</td>
                  <td>{{ pct(w.small, w.contracts) }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        @if (x.context.length) {
          <p class="hint">Nestes períodos realizaram-se também: @for (c of x.context; track $index) { @if ($index) { <span>; </span> }{{ c.title }} ({{ date(c.date) }})}.</p>
        }
        <p class="hint">Só está coberta uma eleição autárquica: os ficheiros do Portal BASE usados começam em 2022. A data da eleição é a da <a [href]="x.url" target="_blank" rel="noopener">Comissão Nacional de Eleições</a>. Só contratos dos próprios municípios, não das empresas municipais nem das freguesias. Contratos publicados com atraso ainda não entram nestas contas.</p>
      }
    </vp-figure>
  `
})
export class FigureB15Component {
  readonly file = input.required<BarometroFile>();
  readonly page = input(false);
  readonly nf = nf;
  readonly pct = pct;
  readonly eurM = eurM;
  readonly date = ptDate;

  readonly picked = signal<string | null>(null);
  readonly elections = computed(() => this.file().items.B15!.elections);
  readonly options = computed((): PickOption[] => this.elections().map(x => ({ key: x.date, label: String(x.year) })));
  readonly e = computed(() => this.elections().find(x => x.date === this.picked()) ?? this.elections().at(-1) ?? null);
  /** The baseline: the election window against a year earlier, beside that year against the one before (no election). */
  readonly rise = electionGrowth;
  /** A window's change against the same days a year earlier ("—" for the oldest). */
  yearBefore(ws: { back: number; contracts: number }[], w: { back: number; contracts: number }): string {
    const prev = ws.find(x => x.back === w.back + 1);
    return prev ? growth(w.contracts, prev.contracts) : '—';
  }
  /** The window ends the day before the election (the end is exclusive). */
  lastDay(to: string): string {
    const d = new Date(to + 'T00:00:00Z');
    d.setUTCDate(d.getUTCDate() - 1);
    return ptDate(d.toISOString().slice(0, 10));
  }

  readonly receipts = computed(() => receiptItems(this.file(), this.file().items.B15!.src,
    s => s.source.startsWith('base-') ? `Ficheiro de ${s.year}: contratos dos municípios` : s.source === 'sioe' ? 'SIOE: quais são os municípios' : `CNE: data da eleição${s.year ? ' de ' + s.year : ''}`,
    s => s.source.startsWith('base-') ? 'contratos com data de celebração nos períodos comparados' : s.source === 'sioe' ? `${nf(this.file().items.B15!.municipalities)} municípios` : '—'));
}
