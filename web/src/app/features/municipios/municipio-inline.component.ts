import { Component, computed, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { switchMap } from 'rxjs';
import { RouterLink } from '@angular/router';
import { DerivedService } from '../../core/derived.service';
import { Municipio, MunicipioMetric } from '../../core/models/derived.models';
import { ReceiptItem, sourceKey } from '../../core/provenance/provenance.service';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { InfoComponent } from '../../core/info.component';
import { dec, nf } from '../barometro/barometro.util';
import { CategoryInlineComponent } from '../financas/category-inline.component';
import { eurS } from '../financas/fin-format';

/** §8 MUN, word for word: with every município. */
const MUN = 'Este quadro só inclui contratos celebrados pelo próprio município (o NIF do município no Portal BASE). Não inclui empresas municipais, serviços municipalizados, associações de municípios nem freguesias, que são entidades separadas. Em 2025–2026 os municípios somam 76% do valor dos contratos do subsetor da administração local (SIOE).';

/** The field of each metric's receipt lines in `Municipio.src`. */
const FIELD = { contracts: 'adjudicante', categories: 'cpv, precoContratual' } as const;

/**
 * One município opened in place in Contratos › Municípios (was its own page, /municipio/:nif, which now opens this row): each rate
 * beside the median município (the tick, never a rank), then where its money went, each category opening in place too. The câmara's
 * contracts and suppliers are on its entity page, the one Finanças detail page.
 */
@Component({
  selector: 'vp-municipio-inline',
  standalone: true,
  imports: [RouterLink, SourceChipComponent, InfoComponent, CategoryInlineComponent],
  template: `
    @if (m(); as m) {
      @if (!m.few) {
        <ul class="answers">
          @for (l of lines(m); track l.q) {
            <li>
              <div><p class="answer-q">{{ l.q }}</p><p class="answer-t">{{ l.note }}</p></div>
              <div class="answer-v">
                <span class="answer-n"><b>{{ l.value }}</b><span class="vs-word">{{ l.vs }}</span></span>
                <span class="vs-bar"><i class="fill" data-grow="x" [style.width.%]="l.pct"></i><i class="tick" [style.left]="'calc(' + l.tick + '% - 1.5px)'"></i></span>
                <span class="answer-n">{{ l.ref }}</span>
              </div>
            </li>
          }
        </ul>
      } @else {
        <p class="hint">Poucos contratos ({{ nf(m.contracts) }}) para comparar com os outros municípios.</p>
      }

      @if (m.topCategories.length) {
        <section class="cats-sec" [attr.aria-label]="'Em que contratou ' + m.name">
          <div class="section-head sm">
            <h3>Em que contratou <vp-info label="Só a câmara">{{ mun }}</vp-info></h3>
            <vp-src [items]="items(m, 'categories', 'Valor por divisão CPV', nf(m.topCategories.length) + ' divisões')" title="Categorias do município" />
          </div>
          <ol class="rank-list">
            @for (c of m.topCategories; track c.division) {
              <li>
                <button type="button" class="rank-row" [attr.aria-expanded]="open() === c.division" (click)="open.set(open() === c.division ? null : c.division)">
                  <span class="rank-who"><span class="rank-name">{{ c.name }}<span class="caret" aria-hidden="true"></span></span></span>
                  <span class="vs-bar" aria-hidden="true"><i class="fill" data-grow="x" [style.width.%]="100 * c.euros / m.topCategories[0].euros"></i></span>
                  <span class="rank-value">{{ eur(c.euros) }}</span>
                </button>
                @if (open() === c.division) { <div class="panel inner"><p class="country">{{ c.name }} em todo o país</p><vp-category-inline [code]="c.division" /></div> }
              </li>
            }
          </ol>
        </section>
      }
      <!-- Who the câmara contracted with, in place (its entity page's own list, the same file): the five biggest, each opening its page. -->
      @if (sup(); as s) {
        <section class="cats-sec" [attr.aria-label]="'Com quem contratou ' + m.name">
          <div class="section-head sm"><h3>Com quem contratou <small>{{ s.count }} fornecedores · {{ s.period }}</small></h3></div>
          <ol class="hbars money">
            @for (c of s.rows; track $index) {
              <li class="hbar">
                <span class="hbar-label">@if (c.linked && c.nif && !c.removed) { <a [routerLink]="['/entidade', c.nif]">{{ c.name }}</a> } @else { <span>{{ c.removed ? 'entidade removida a pedido' : c.name }}</span> }<small>{{ nf(c.contracts) }} {{ c.contracts === 1 ? 'contrato' : 'contratos' }}</small></span>
                <span class="hbar-track"><i [style.width.%]="100 * c.euros / s.max"></i></span>
                <span class="hbar-n">{{ eur(c.euros) }}</span>
              </li>
            }
          </ol>
        </section>
      }
      <!-- F8: the PRR money of the beneficiaries whose head office is in this concelho (all of them, not only the câmara). -->
      @if (m.prr; as p) {
        <section class="cats-sec" [attr.aria-label]="'PRR, beneficiários com sede em ' + p.sede">
          <div class="section-head sm">
            <h3>PRR, sede no concelho <small>{{ nf(p.recipients) }} {{ p.recipients === 1 ? 'beneficiário' : 'beneficiários' }}</small></h3>
            <vp-src [items]="prrItems(p)" [title]="'PRR, sede em ' + p.sede" />
          </div>
          <p class="prr-n"><b>{{ eur(p.paid) }}</b> pagos de {{ eur(p.contracted) }} contratados</p>
          <p class="hint">Sede do beneficiário, não o local do investimento.</p>
        </section>
      }
      <a class="strip-go" [routerLink]="['/entidade', m.nif]">Todos os contratos e fornecedores da câmara ›</a>
    }
  `,
  styleUrl: '../financas/answers.phone.css',
  styles: `
    :host { display: grid; gap: 16px; min-width: 0; }
    .hint { margin: 0; font-size: 13px; color: var(--muted); }
    .cats-sec { display: grid; gap: 8px; }
    .section-head.sm h3 { margin: 0; font-size: 17px; font-weight: 600; }
    .rank-list > li { display: grid; }
    .section-head.sm h3 small { margin-left: 6px; font-size: 13px; font-weight: 400; color: var(--muted); }
    .hbars.money .hbar { grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr) 7em; }
    .hbars.money .hbar-label { display: grid; gap: 1px; font-size: 14.5px; font-weight: 600; }
    .hbars.money .hbar-label a { color: var(--green); text-decoration: none; } .hbars.money .hbar-label a:hover { text-decoration: underline; text-underline-offset: 3px; }
    .hbars.money .hbar-label small { font-size: 12.5px; font-weight: 400; color: var(--muted); }
    .hbars.money .hbar-n { font-variant-numeric: normal; }
    .strip-go { justify-self: start; font-weight: 600; }
    .prr-n { margin: 0; font-size: 15px; } .prr-n b { font-size: 20px; font-weight: 600; }
    .rank-list .rank-row { grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr) 7em; grid-template-areas: "who bar value"; padding: 9px 6px; }
    .rank-list .rank-row > .vs-bar { grid-area: bar; }
    .rank-list .rank-name { font-size: 14.5px; color: var(--green); }
    .rank-list .rank-value { font-size: 16px; font-variant-numeric: normal; }
    .inner { display: grid; gap: 14px; margin: 6px 0 12px; }
    .country { margin: 0; font-size: 13px; font-weight: 600; letter-spacing: .06em; text-transform: uppercase; color: var(--muted); }
    @media (max-width: 560px) {
      .hbars.money .hbar { grid-template-columns: minmax(0, 1fr) auto; }
      .rank-list .rank-row { grid-template-columns: minmax(0, 1fr) auto; grid-template-areas: "who value" "bar bar"; }
      /* In the opened band: each category a row (name and amount, a thin bar), the row is the button, no pill after the name. */
      .rank-list .rank-row { gap: 6px 12px; padding: 12px 0; }
      .rank-list .rank-row[aria-expanded="true"] { margin: 0 -16px; padding: 12px 16px; width: calc(100% + 32px); }
      .rank-list .rank-name { font-size: 15px; line-height: 1.35; }
      .rank-list .rank-name .caret { display: none; }
      .rank-list .rank-row > .vs-bar { height: 6px; background: var(--line); }
      /* The way on: a pill button, not a small underlined link. */
      .strip-go { justify-self: start; display: inline-flex; align-items: center; min-height: 44px; padding: 0 16px; border: 1px solid var(--line-strong); border-radius: 22px; background: var(--surface); font-size: 14px; text-decoration: none; }
      .inner { margin: 0 0 8px; padding: 14px 0 0; border: 0; border-radius: 0; background: none; }
    }
  `
})
export class MunicipioInlineComponent {
  /** The município's NIF. */
  readonly nif = input.required<string>();
  private readonly derived = inject(DerivedService);
  readonly file = toSignal(this.derived.municipios$);
  readonly m = computed((): Municipio | null => this.file()?.municipios.find(x => x.nif === this.nif()) ?? null);
  /** The câmara's own entity record (its shard, loaded when the row opens): its suppliers and the money share without a tender. */
  private readonly entity = toSignal(toObservable(this.nif).pipe(switchMap(n => this.derived.entity$(n))));
  /** The five suppliers it contracted most with, by value (never ranked by a rate); the rest is on its page. */
  readonly sup = computed(() => {
    const v = this.entity()?.buyer;
    const rows = (v?.counterparts ?? []).filter(c => c.euros > 0).slice(0, 5);
    if (!v || !rows.length) return null;
    const ys = v.perYear.map(p => p.year).sort((a, b) => a - b);
    return { rows, count: nf(v.counterpartsCount), max: Math.max(1, rows[0].euros), period: ys.length > 1 ? `${ys[0]}–${String(ys.at(-1)).slice(2)}` : String(ys[0] ?? '') };
  });
  readonly open = signal<string | null>(null);
  readonly mun = MUN;
  readonly nf = nf;
  readonly eur = eurS;

  private pct = (v: number | null): string => v === null ? '—' : `${dec(v)}%`;
  private days = (v: number | null): string => v === null ? '—' : `${dec(v, Number.isInteger(v) ? 0 : 1)} ${v === 1 ? 'dia' : 'dias'}`;

  /** «Sem concurso» is the count share; the money share comes from the câmara's entity record, said beside it (R9: never the count alone). */
  private directNote(): string {
    const d = this.entity()?.buyer?.directAward;
    return d && d.ofEuros > 0 ? `dos contratos; ${dec(100 * d.euros / d.ofEuros, 0)}% do dinheiro` : 'dos contratos; depende do que compra';
  }
  /** Each rate beside the median município (the tick), with p10–p90 in the line under it. Never a rank. */
  lines(m: Municipio) {
    const line = (q: string, x: MunicipioMetric, fmt: (v: number | null) => string, note: string) => {
      const v = x.value ?? 0, r = x.p50 ?? 0, max = Math.max(v, x.p90 ?? 0, r) * 1.1 || 1;
      const vs = x.value === null || x.p50 === null ? '' : v > r * 7 / 6 ? 'acima' : v < r * 5 / 6 ? 'abaixo' : 'perto';
      return { q, note, value: fmt(x.value), pct: 100 * v / max, tick: 100 * r / max, vs, ref: `Mediana: ${fmt(x.p50)} · 8 em 10 entre ${fmt(x.p10)} e ${fmt(x.p90)}` };
    };
    return [
      line('Sem concurso', m.directShare, this.pct, this.directNote()),
      line('Abaixo de 5 000 €', m.smallShare, this.pct, 'Contratos pequenos'),
      line('Dias até publicar', m.publishDays, this.days, 'Mediana')
    ];
  }

  /** F8: the receipt of the head-office line (PRR entity list, localizacao_sede). */
  prrItems(p: NonNullable<Municipio['prr']>): ReceiptItem[] {
    return [
      { label: 'PRR contratado, sede no concelho', value: eurS(p.contracted), src: p.src },
      { label: 'PRR pago, sede no concelho', value: eurS(p.paid), src: p.src },
      { label: 'Beneficiários (NIF) com sede no concelho', value: nf(p.recipients), src: p.src }
    ];
  }

  /** One receipt line per file read for the metric, saying what it contributed. */
  items(m: Municipio, metric: keyof typeof FIELD, label: string, value: string): ReceiptItem[] {
    const sources = this.file()?.sources;
    return m.src.filter(s => s.field === FIELD[metric]).map(s => ({
      label: `${label} (ficheiro de ${s.year ?? s.source.slice(5)})`,
      value,
      src: { source: sourceKey(sources, s.source), field: s.field, rule: s.rule }
    }));
  }
}
