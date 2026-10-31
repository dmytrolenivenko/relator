import { Component, computed, input, signal } from '@angular/core';
import { BarometroFile, B1Item } from '../../core/models/derived.models';
import { SwitchComponent } from '../../shared/switch.component';
import { PickOption } from '../../shared/pick.component';
import { BarGroup, BarSeries, ChartBarsComponent } from './chart-bars.component';
import { FigureComponent } from './figure.component';
import { eurN, nf, receiptItems, yearLabel } from './barometro.util';
import { WALL_LAW } from './barometro.figures';

/** "contratos por …": B1's direct family is every ajuste direto, frameworks included, so not the site's «sem concurso» (R9). */
const FAMILY_BY: Record<string, string> = { direct: 'ajuste direto', consulta: 'consulta prévia', concurso: 'concurso' };

/**
 * B1, A parede dos 20 mil: contracts just under and just over each round value, per procedure family and year.
 * An observation, never a cause: the sentence is the fixed one of §8 and nothing here says why.
 */
@Component({
  selector: 'vp-figure-b1',
  standalone: true,
  imports: [FigureComponent, ChartBarsComponent, SwitchComponent],
  styleUrl: './figure.css',
  template: `
    @let it = item();
    <vp-figure fid="b1" heading="A parede dos 20 mil" [file]="file()" [rule]="it.rule" [src]="it.src" [items]="receipts()"
               [showsCurrent]="true" [embeddable]="true" [embed]="embed()" [page]="page()" embedTitle="Barómetro: contratos logo abaixo e logo acima de cada valor">
      <div class="sw-row">
        <vp-switch [options]="familyOptions()" [value]="family()" label="Procedimento" phone="sheet" (pick)="pickedFamily.set($event)" />
        <vp-switch [options]="yearOptions()" [value]="'' + year()" label="Ano" phone="sheet" (pick)="pickedYear.set(+$event)" />
      </div>
      @if (sentence(); as s) {
        <p class="sentence">{{ s }}@if (stable()) { O mesmo padrão aparece em cada ano de 2022 a 2026. }</p>
      }
      <vp-chart-bars [groups]="groups()" [series]="series" [title]="chartTitle()" [height]="190" valueLabels="marked" />
      <p class="hint">{{ law }} O gráfico mostra onde os contratos se juntam, não diz porquê.</p>
      <p class="hint">Valor do contrato (preço contratual) em relação a cada valor L, de 5 mil a 150 mil euros. Contam todos os tipos de contrato e também os ajustes diretos ao abrigo de um acordo-quadro; por isso estes números não são o «sem concurso» do topo da página, que deixa os acordos-quadro de fora.</p>
    </vp-figure>
  `
})
export class FigureB1Component {
  readonly file = input.required<BarometroFile>();
  readonly embed = input(false);
  readonly page = input(false);
  /** ?ano= and ?familia= of the embed (the main page starts at the defaults). */
  readonly ano = input<number | null>(null);
  readonly familia = input<string | null>(null);

  readonly item = computed((): B1Item => this.file().items.B1);
  /** The legal values the wall sits at, said plainly. */
  readonly law = WALL_LAW;
  readonly series: BarSeries[] = [
    { name: '95%–100% de L (abaixo)', tone: 'warn' },
    { name: '100%–105% de L (acima)', tone: 'dark' }
  ];

  readonly pickedFamily = signal<string | null>(null);
  readonly pickedYear = signal<number | null>(null);

  readonly years = computed(() => this.file().years.display.filter(y => this.item().years.includes(y)));
  readonly family = computed(() => {
    const keys = this.item().families.map(f => f.key as string);
    const want = this.pickedFamily() ?? this.familia() ?? this.item().headline.family;
    return keys.includes(want) ? want : keys[0];
  });
  readonly year = computed(() => {
    const ys = this.years(), want = this.pickedYear() ?? this.ano();
    return want !== null && ys.includes(want) ? want : ys.includes(2025) ? 2025 : ys.at(-1) ?? 2025;
  });

  readonly familyOptions = computed((): PickOption[] => this.item().families.map(f => ({ key: f.key, label: f.label })));
  readonly yearOptions = computed((): PickOption[] => this.years().map(y => ({ key: '' + y, label: yearLabel(y) })));

  private cell(family: string, year: number, level: number) {
    return this.item().values.find(v => v.family === family && v.year === year && v.level === level);
  }

  readonly groups = computed((): BarGroup[] => {
    const it = this.item(), f = this.family(), y = this.year();
    return it.levels.map(l => {
      const c = this.cell(f, y, l);
      return {
        label: l >= 1000 ? `${l / 1000} mil` : '' + l, values: [c?.below ?? 0, c?.above ?? 0],
        texts: [nf(c?.below ?? 0), nf(c?.above ?? 0)], mark: l === it.headline.level
      };
    });
  });

  /** §8 B1, for the chosen family and year at the headline level. */
  readonly sentence = computed(() => {
    const it = this.item(), c = this.cell(this.family(), this.year(), it.headline.level);
    if (!c) return null;
    return `Em ${this.year()}, ${nf(c.below)} contratos por ${FAMILY_BY[this.family()]} tiveram valor entre 95% e 100% de ${eurN(it.headline.level)}; ${nf(c.above)} entre 100% e 105%.`;
  });
  /** The stability sentence belongs to the headline family only, and only when the file says it holds. */
  readonly stable = computed(() => this.item().headline.stable && this.family() === this.item().headline.family);

  readonly chartTitle = computed(() => `Contratos por ${FAMILY_BY[this.family()]} em ${this.year()}, com valor logo abaixo e logo acima de cada valor L`);

  readonly receipts = computed(() => {
    const f = this.family(), lvl = this.item().headline.level;
    return receiptItems(this.file(), this.item().src,
      s => `${yearLabel(s.year)}: contratos por ${FAMILY_BY[f]} perto de ${eurN(lvl)}`,
      s => { const c = this.cell(f, s.year, lvl); return c ? `${nf(c.below)} abaixo (95%–100%); ${nf(c.above)} acima (100%–105%)` : '—'; });
  });
}
