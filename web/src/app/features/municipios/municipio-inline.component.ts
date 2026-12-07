import { Component, computed, inject, input } from '@angular/core';
import { vsMark } from '../../core/site/vs-mark';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { switchMap } from 'rxjs';
import { RouterLink } from '@angular/router';
import { DerivedService } from '../../core/data/derived.service';
import { FollowService } from '../../core/reader/follow.service';
import { Municipio, MunicipioMetric } from '../../core/models/derived.models';
import { ReceiptItem, sourceKey } from '../../core/provenance/provenance.service';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { InfoComponent } from '../../core/ui/info.component';
import { dec, nf } from '../barometro/barometro.util';
import { eurS } from '../financas/fin-format';

/** §8 MUN, word for word: with every município. */
const MUN = 'Este quadro só inclui contratos celebrados pelo próprio município (o NIF do município no Portal BASE). Não inclui empresas municipais, serviços municipalizados, associações de municípios nem freguesias, que são entidades separadas. Em 2025–2026 os municípios somam 76% do valor dos contratos do subsetor da administração local (SIOE).';

/** The field of each metric's receipt lines in `Municipio.src`. */
const FIELD = { contracts: 'adjudicante', categories: 'cpv, precoContratual' } as const;

/**
 * One município opened in place in Contratos › Municípios (was its own page, /municipio/:nif, which now opens this row), as an `.od`
 * (docs/design.md §7.3): what it is (with the one source chip) → each rate beside the median município (the tick, never a rank) as tiles →
 * the suppliers it contracted most with, as cards → where its money went (a small chart, each name a link to its Categorias row) →
 * «Ver página completa ›» (the câmara's entity page: its contracts and suppliers, the one Finanças detail page) and Seguir.
 */
@Component({
  selector: 'vp-municipio-inline',
  standalone: true,
  imports: [RouterLink, SourceChipComponent, InfoComponent],
  host: { class: 'od' },
  template: `
    @if (m(); as m) {
      <p class="od-what">Câmara municipal · {{ nf(m.contracts) }} {{ m.contracts === 1 ? 'contrato' : 'contratos' }} · {{ eur(m.euros) }}</p>
      <p class="strip-src"><vp-src [items]="receipts(m)" title="Município" /></p>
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
      <!-- F8: the PRR money of the beneficiaries whose head office is in this concelho (all of them, not only the câmara). -->
      @if (m.prr; as p) {
        <dl class="od-facts">
          <div><dt>PRR, sede no concelho</dt><dd>{{ eur(p.paid) }}<small>pagos de {{ eur(p.contracted) }} contratados · {{ nf(p.recipients) }} {{ p.recipients === 1 ? 'beneficiário' : 'beneficiários' }} · sede, não o local do investimento</small></dd></div>
        </dl>
      }
      <!-- Who the câmara contracted with (its entity page's own list, the same file): the three biggest, each opening its page. -->
      @if (sup(); as s) {
        <div class="od-who">
          @for (c of s; track $index) {
            @if (c.linked && c.nif && !c.removed) { <a class="od-card" [routerLink]="['/entidade', c.nif]"><small>Fornecedor · {{ eur(c.euros) }} · {{ nf(c.contracts) }} {{ c.contracts === 1 ? "contrato" : "contratos" }}</small><b>{{ c.name }} ›</b></a> }
            @else { <span class="od-card"><small>Fornecedor · {{ eur(c.euros) }} · {{ nf(c.contracts) }} {{ c.contracts === 1 ? "contrato" : "contratos" }}</small><b>{{ c.removed ? 'entidade removida a pedido' : c.name }}</b></span> }
          }
        </div>
      }
      @if (m.topCategories.length) {
        <section class="od-chart" [attr.aria-label]="'Em que contratou ' + m.name">
          <h4>Em que contratou <vp-info label="Só a câmara">{{ mun }}</vp-info></h4>
          <ol class="hbars">
            @for (c of m.topCategories.slice(0, 5); track c.division) {
              <li class="hbar">
                <span class="hbar-label"><a routerLink="/contratos" [queryParams]="{ lista: 'categorias', abrir: c.division }" fragment="lista">{{ c.name }} ›</a></span>
                <span class="bar-track"><i data-grow="x" [style.width.%]="100 * c.euros / m.topCategories[0].euros"></i></span>
                <span class="hbar-n">{{ eur(c.euros) }}</span>
              </li>
            }
          </ol>
        </section>
      }
      <p class="od-acts">
        <a class="lrow-go" [routerLink]="['/entidade', m.nif]">Ver página completa ›</a>
        <button type="button" class="od-btn" [attr.aria-pressed]="follow.isFollowing(m.nif)" (click)="follow.toggle(m.nif, m.name)">{{ follow.isFollowing(m.nif) ? '♥ A seguir' : '♡ Seguir' }}</button>
      </p>
    }
  `,
  styleUrl: '../financas/answers.phone.css',
  styles: `
    :host { display: grid; min-width: 0; }
    .hint { margin: 0; font-size: 13px; color: var(--muted); }
    .od-facts dd small { display: block; margin-top: 1px; font-size: 13px; font-weight: 400; color: var(--muted); }
    .od-chart { display: grid; gap: 4px; }
    .od-chart h4 { margin: 0; font-size: 13px; font-weight: 600; color: var(--muted); }
    .od-chart .hbar { grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr) 7em; cursor: default; }
    .od-chart .hbar-n { font-variant-numeric: normal; }
    .od-chart .hbar-label a { font-weight: 600; color: var(--green); text-decoration: none; }
    .od-chart .hbar-label a:hover { text-decoration: underline; text-underline-offset: 3px; }
    @media (max-width: 560px) {
      .od-chart .hbar { grid-template-columns: minmax(0, 1fr) auto; }
      .lrow-go { flex: 1 1 150px; justify-content: center; }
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
  /** The three suppliers it contracted most with, by value (never ranked by a rate); the rest is on its page. */
  readonly sup = computed(() => {
    const rows = (this.entity()?.buyer?.counterparts ?? []).filter(c => c.euros > 0).slice(0, 3);
    return rows.length ? rows : null;
  });
  readonly follow = inject(FollowService);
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
      const vs = x.value === null || x.p50 === null ? '' : vsMark(v > r * 7 / 6 ? 'acima' : v < r * 5 / 6 ? 'abaixo' : 'perto');
      return { q, note, value: fmt(x.value), pct: 100 * v / max, tick: 100 * r / max, vs, ref: `Mediana: ${fmt(x.p50)} · 8 em 10 entre ${fmt(x.p10)} e ${fmt(x.p90)}` };
    };
    return [
      line('Sem concurso', m.directShare, this.pct, this.directNote()),
      line('Abaixo de 5 000 €', m.smallShare, this.pct, 'Contratos pequenos'),
      line('Dias até publicar', m.publishDays, this.days, 'Mediana')
    ];
  }

  /** The one source chip of the opened row: the money by category, and the PRR line when there is one. */
  receipts(m: Municipio): ReceiptItem[] {
    return [...this.items(m, 'categories', 'Valor por divisão CPV', nf(m.topCategories.length) + ' divisões'), ...(m.prr ? this.prrItems(m.prr) : [])];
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
