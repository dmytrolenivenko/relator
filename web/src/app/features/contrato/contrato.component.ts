import { SectionHeadComponent } from '../../shared/ui/section-head.component';
import { Component, computed, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { concat, filter, map, of, switchMap, take, defaultIfEmpty } from 'rxjs';
import { DerivedService } from '../../core/data/derived.service';
import { FollowService } from '../../core/reader/follow.service';
import { AgendaRow, AgendaShard } from '../../core/models/derived.models';
import { pageTitle } from '../../core/site/page-title';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { L3HeadComponent } from '../../shared/l3/l3-head.component';
import { StatCell, StatStripComponent } from '../../shared/ui/stat-strip.component';
import { L3PageComponent } from '../../shared/l3/l3-page.component';
import { L3Link, L3RelatedComponent } from '../../shared/l3/l3-related.component';
import { NotFoundComponent } from '../not-found/not-found.component';
import { nf, ptDate } from '../barometro/barometro.util';
import { BASE_URL, eurS } from '../financas/fin-format';
import { END_NOTE } from '../painel/agenda.rules';

/** The shards a contract with no district in the national list can be in (its place is not a district). */
const NO_PLACE = ['sem-local', 'portugal', 'distrito-nao-determinado'];
/** Rows per list on the page. */
const ROWS = 5;

import { RowListComponent } from '../../shared/list-row/row-list.component';
import { ListRow } from '../../shared/list-row/list-row';
import { erRow, nameFact } from '../financas/er-row';

/** A contract found, with the shard it was read from. */
interface Found { slug: string; shard: AgendaShard; row: AgendaRow }
/** One row of the page's lists. */
interface Line { id: string; what: string; who: string; whoNif: string; whoPage: boolean; end: string; euros: number; kind: number; renewed: string | null }

/**
 * /contrato/:id?d=<district> (level 3 of a Mercado row, docs/design.md §7.3): one contract that ends without a contract after it
 * registered, on its own page. The contract (what, value, end, how it was awarded, procedure, category, place), who buys and who
 * holds it (with what perfis.json says of each), then three short lists from the same district's file (agenda/<slug>.json): this
 * buyer's other contracts that are ending, every contract between this buyer and this holder, and similar ones (same CPV division)
 * of other buyers. ?d= names the file; without it (or when it misses) the id's lookup file names the district, and the files of contracts with no district are the last try. Nothing here is
 * scored: lists by date or amount only (R16).
 */
@Component({
  selector: 'vp-contrato',
  standalone: true,
  imports: [SectionHeadComponent, RowListComponent, RouterLink, NotFoundComponent, L3HeadComponent, StatStripComponent, L3PageComponent, L3RelatedComponent],
  template: `
    @if (found(); as f) {
      @let r = f.row;
      <vp-l3-page>
        <ng-container top>
          <vp-l3-head [trail]="{ label: 'Mercado', link: '/mercado', query: realDistrict() ? { d: realDistrict()! } : undefined }" [kind]="'Contrato ' + r[0]" [meta]="[districtLabel()]"
            [title]="r[11] === 0 ? 'Objeto omitido (pode conter dados pessoais)' : (r[11] || 'Sem objeto publicado')" [out]="[{ label: 'Ver no Portal BASE', href: base(r[0]) }]"
            [path]="'/contrato/' + r[0] + (f.slug ? '?d=' + f.slug : '')" [src]="receipts()" [srcTitle]="'Contrato ' + r[0]">
            <ng-container chips>
              <button type="button" class="follow" [class.on]="follow.isFollowing(r[1])" [attr.aria-pressed]="follow.isFollowing(r[1])" (click)="follow.toggle(r[1], name(r[1])[0])">{{ follow.isFollowing(r[1]) ? '♥ A seguir o comprador' : '♡ Seguir o comprador' }}</button>
            </ng-container>
          </vp-l3-head>
          <vp-stat-strip [cells]="facts()" />
          @if (r[10]; as next) { <p class="note">O comprador já assinou um contrato seguinte (o mesmo código CPV) em {{ date(next) }}.</p> }
          @else { <p class="note">Sem contrato seguinte registado no Portal BASE até {{ date(asOf()) }}: nenhum contrato posterior deste comprador com o mesmo código CPV. É o fim previsto, não um concurso aberto. {{ endNote }}</p> }
        </ng-container>

        <section aria-labelledby="c-who">
          <vp-section-head id="c-who" title="Quem" />
          <div class="od-who">
            @if (name(r[1])[1]) { <a class="od-card" [routerLink]="['/entidade', r[1]]"><small>Quem compra</small><b>{{ name(r[1])[0] }} ›</b>@if (buyerLine(); as l) { <span>{{ l }}</span> }</a> }
            @else { <span class="od-card"><small>Quem compra</small><b>{{ name(r[1])[0] }}</b>@if (buyerLine(); as l) { <span>{{ l }}</span> }</span> }
            @for (h of r[2]; track h) {
              @if (name(h)[1]) { <a class="od-card" [routerLink]="['/entidade', h]"><small>Quem tem o contrato</small><b>{{ name(h)[0] }} ›</b>@if (holderLine(h); as l) { <span>{{ l }}</span> }</a> }
              @else { <span class="od-card"><small>Quem tem o contrato</small><b>{{ name(h)[0] }}</b>@if (holderLine(h); as l) { <span>{{ l }}</span> }</span> }
            }
          </div>
        </section>

        @for (l of lists(); track l.key) {
          @if (l.rows.length) {
            <section [attr.aria-labelledby]="'c-' + l.key">
              <vp-section-head [id]="'c-' + l.key" [title]="l.title" [note]="l.note" />
              <vp-row-list [rows]="rowsOf(l.rows, f.slug)" [label]="l.title" />
            </section>
          }
        }

        <vp-l3-related [links]="related()" />
        <p class="note">Dados do Portal BASE (ficheiro de {{ date(asOf()) }}). Só observações: o que os ficheiros dizem, sem dizer porquê.</p>
      </vp-l3-page>
    } @else if (found() === null) {
      <vp-not-found />
      <p class="note center">Este contrato não está entre os que terminam sem contrato seguinte. <a [href]="base(id() ?? '')" target="_blank" rel="noopener">Procurá-lo no Portal BASE ↗</a></p>
    } @else {
      <p class="note" data-loading>A carregar…</p>
    }
  `,
  styles: `
    :host { display: grid; grid-template-columns: minmax(0, 1fr); gap: 28px; }
    .follow { display: inline-flex; align-items: center; min-height: 44px; padding: 0 16px; font: 600 14px var(--sans); color: var(--green); background: var(--surface);
      border: 1px solid var(--line-strong); border-radius: 6px; cursor: pointer; transition: border-color .15s, box-shadow .15s; }
    .follow:hover { border-color: var(--green); box-shadow: var(--hover-ring); }
    .follow.on { background: var(--green-soft); border-color: var(--green); }
    .kind-sq { display: inline-block; width: 9px; height: 9px; margin-right: 6px; border-radius: 2px; vertical-align: 1px; }
    .note { margin: 0; font-size: 14px; line-height: 1.45; color: var(--muted); max-width: 72ch; }
    .note.center { text-align: center; max-width: none; }
    .od-card span { font-size: 13px; color: var(--muted); }
    @media (max-width: 560px) { .follow { flex: 1 1 100%; justify-content: center; } }
  `
})
export class ContratoComponent {
  private readonly derived = inject(DerivedService);
  readonly follow = inject(FollowService);

  /** :id and ?d= (withComponentInputBinding). */
  readonly id = input<string>();
  readonly d = input<string>();

  private readonly index = toSignal(this.derived.agendaIndex$);
  private readonly profiles = toSignal(this.derived.agendaProfiles$);

  /** The contract: the named district's file, else the files of contracts with no district, in turn; null when no file has it. */
  readonly found = toSignal(toObservable(computed(() => ({ id: this.id() ?? '', d: this.d() ?? '' }))).pipe(
    switchMap(({ id, d }) => {
      if (!/^\d+$/.test(id)) return of(null);
      const hint = d && /^[a-z-]+$/.test(d) ? [d] : [];
      const walk = (slugs: string[]) => concat(...slugs.map(slug => this.derived.agendaShard$(slug).pipe(map(shard => {
        const row = shard?.rows.find(r => r[0] === id);
        return row && shard ? { slug, shard, row } as Found : null;
      })))).pipe(filter((x): x is Found => !!x), take(1), defaultIfEmpty(null));
      // The hint first; a miss (or none) asks the id's lookup file; the no-place files are the last resort (ng serve has no lookup).
      return walk(hint).pipe(switchMap(f => f ? of(f) : this.derived.agendaWhere$(id).pipe(
        switchMap(slug => walk(slug && !hint.includes(slug) ? [slug] : [])),
        switchMap(g => g ? of(g) : walk(NO_PLACE.filter(s => !hint.includes(s))))
      )));
    })
  ));

  /** Four facts: the value, when it ends, how it was awarded, the category (the place is in the head's trail). */
  readonly facts = computed((): StatCell[] => {
    const r = this.found()?.row;
    if (!r) return [];
    return [
      { label: 'Valor', n: this.eur(r[3]) },
      { label: 'Termina', n: this.date(r[4]) },
      { label: 'Como foi atribuído', n: this.kindName(r[5]), sub: this.procedure(), text: true },
      { label: 'Categoria', n: this.category(), sub: this.places() || null, text: true }
    ];
  });
  /** «Ligado a»: the buyer, the holder, the list this contract came from. */
  readonly related = computed((): L3Link[] => {
    const r = this.found()?.row;
    if (!r) return [];
    const out: L3Link[] = [];
    if (this.name(r[1])[1]) out.push({ kicker: 'Quem compra', title: this.name(r[1])[0], sub: this.buyerLine() || null, link: ['/entidade', r[1]] });
    const h = r[2][0];
    if (h && this.name(h)[1]) out.push({ kicker: 'Quem tem o contrato', title: this.name(h)[0], sub: this.holderLine(h) || null, link: ['/entidade', h] });
    out.push({ kicker: 'Mercado', title: 'Mais contratos a terminar' + (this.realDistrict() ? ' em ' + this.districtLabel() : ''), sub: 'Sem contrato seguinte registado', link: '/mercado', query: this.realDistrict() ? { d: this.realDistrict()! } : undefined });
    return out;
  });

  readonly eur = eurS;
  readonly date = ptDate;
  readonly base = BASE_URL;
  readonly endNote = END_NOTE;
  readonly asOf = computed(() => this.index()?.asOf ?? null);

  name(nif: string): [string, 0 | 1] { return this.found()?.shard.names[nif] ?? [nif, 0]; }
  /** A list of contracts as rows of the shared list (vp-list-row); each opens its own page, back to this one (?d=). */
  rowsOf(rows: Line[], slug: string): ListRow[] {
    return rows.map(x => erRow({
      key: x.id, title: x.what, link: ['/contrato', x.id], linkQuery: { d: slug }, date: x.end, id: this.kindName(x.kind),
      parts: [x.renewed ? 'seguinte assinado em ' + this.date(x.renewed) : 'termina ' + this.date(x.end)], sub: x.who, euros: x.euros, word: 'valor',
      facts: [nameFact('Com', x.who, x.whoPage ? x.whoNif : null)]
    }));
  }
  kindName(k: number): string { return this.index()?.procedureKinds[k] ?? '—'; }
  /** The district's label as BASE writes it; the no-place files say so. */
  readonly districtLabel = computed(() => {
    const s = this.found()?.slug;
    return s === 'sem-local' ? 'sem local indicado' : s === 'portugal' ? 'Portugal (todo o país)' : s === 'distrito-nao-determinado' ? 'distrito não determinado' : this.index()?.districts.find(x => x.slug === s)?.label ?? s ?? '';
  });
  /** The district to go back to on /mercado (none for the no-place files: the country's list). */
  readonly realDistrict = computed(() => { const s = this.found()?.slug; return s && !NO_PLACE.includes(s) ? s : null; });
  readonly procedure = computed(() => { const r = this.found()?.row; return r ? this.index()?.procedures[r[6]] ?? '' : ''; });
  /** The CPV group's official name (4 digits), else the division's. */
  readonly category = computed(() => {
    const r = this.found()?.row, c = this.index()?.cpv;
    if (!r || !c) return '—';
    return c.groups[r[7].slice(0, 4)] ?? c.divisions[r[7].slice(0, 2)] ?? (r[7] || '—');
  });
  /** «Loulé (Faro)», as the file names the concelhos. */
  readonly places = computed(() => {
    const r = this.found()?.row, p = this.index()?.places;
    if (!r || !p) return '';
    return r[9].map(i => p[i]).filter(Boolean).map(s => { const [d, c] = s.split('|'); return c ? `${c} (${d})` : d; }).join(', ');
  });

  /** What perfis.json says of the buyer: how many contracts and how it awards them (a share only from `min` contracts). */
  readonly buyerLine = computed(() => {
    const r = this.found()?.row, pf = this.profiles(), b = r && pf?.buyers[r[1]];
    if (!b || !pf) return '';
    const [type, n, tender, , direct] = b, years = `${pf.years[0]}–${String(pf.years.at(-1)).slice(2)}`;
    const t = type >= 0 ? pf.types[type]?.label + ' · ' : '';
    if (n < pf.min) return `${t}${nf(n)} ${n === 1 ? 'contrato' : 'contratos'} em ${years}`;
    return `${t}${nf(n)} contratos em ${years} · ${Math.round(100 * tender / n)}% por concurso, ${Math.round(100 * direct / n)}% ajuste direto`;
  });
  holderLine(nif: string): string {
    const pf = this.profiles(), h = pf?.holders[nif];
    return h && pf ? `${nf(h[0])} ${h[0] === 1 ? 'contrato público' : 'contratos públicos'} em ${pf.years[0]}–${String(pf.years.at(-1)).slice(2)} · ${eurS(h[1])}` : '';
  }

  /** The three lists, from the same district's file. */
  readonly lists = computed(() => {
    const f = this.found(), from = this.asOf() ?? '';
    if (!f) return [];
    const [id, buyer, holders, , , , , cpv8] = f.row, div = cpv8.slice(0, 2);
    const line = (x: AgendaRow, by: 'buyer' | 'holder'): Line => {
      const nif = by === 'buyer' ? x[1] : x[2][0] ?? '', n = this.name(nif);
      return { id: x[0], what: x[11] === 0 ? 'Objeto omitido (dados pessoais)' : x[11] || 'Sem objeto publicado', who: n[0] + (by === 'holder' && x[2].length > 1 ? ` e mais ${x[2].length - 1}` : ''),
        whoNif: nif, whoPage: n[1] === 1, end: x[4], euros: x[3], kind: x[5], renewed: x[10] };
    };
    const others = f.shard.rows.filter(x => x[0] !== id);
    const ending = (x: AgendaRow) => !x[10] && x[4] >= from;
    const byEnd = (a: AgendaRow, b: AgendaRow) => a[4].localeCompare(b[4]) || b[3] - a[3];
    const byEur = (a: AgendaRow, b: AgendaRow) => b[3] - a[3] || a[0].localeCompare(b[0]);
    const mine = others.filter(x => x[1] === buyer && ending(x)).sort(byEnd);
    const pair = others.filter(x => x[1] === buyer && x[2].some(h => holders.includes(h))).sort(byEur);
    const like = div ? others.filter(x => x[1] !== buyer && x[7].startsWith(div) && ending(x)).sort(byEur) : [];
    const more = (n: number) => n > ROWS ? `os ${ROWS} primeiros de ${nf(n)}` : '';
    return [
      { key: 'comprador', title: 'Este comprador: outros contratos a terminar', note: more(mine.length) || 'pelo fim', rows: mine.slice(0, ROWS).map(x => line(x, 'holder')) },
      { key: 'par', title: 'Este comprador com este fornecedor', note: more(pair.length) || 'por valor', rows: pair.slice(0, ROWS).map(x => line(x, 'holder')) },
      { key: 'parecidos', title: 'Parecidos: a mesma categoria, outros compradores', note: more(like.length) || 'por valor', rows: like.slice(0, ROWS).map(x => line(x, 'buyer')) }
    ];
  });

  /** The contract's facts come from the Portal BASE files of the index (the Agenda's own receipts). */
  readonly receipts = computed((): ReceiptItem[] => {
    const f = this.found(), i = this.index();
    if (!f || !i) return [];
    const r = f.row;
    return i.sources.filter(s => s.id.startsWith('base-')).map(s => ({
      label: `Contratos de ${s.id.replace(/^base-/, '').slice(0, 4)} (Portal BASE)`,
      value: `Contrato ${r[0]}: ${eurS(r[3])}, termina ${ptDate(r[4])}`,
      src: { source: s.id, field: 'idcontrato, precoContratual, dataCelebracaoContrato, prazoExecucao, tipoprocedimento, cpv, localExecucao, objectoContrato',
        rule: `${END_NOTE} Contrato seguinte: um contrato posterior do mesmo comprador com o mesmo código CPV de 8 dígitos (R12).` },
      verifyUrl: BASE_URL(r[0])
    }));
  });

  private readonly title = pageTitle(
    () => { const r = this.found()?.row; return r ? `Contrato ${r[0]}: ${this.name(r[1])[0]}` : 'Contrato'; },
    () => { const r = this.found()?.row; return r ? `${eurS(r[3])}, termina ${ptDate(r[4])}. ${typeof r[11] === 'string' ? r[11] : ''}`.trim() : ''; }
  );
}
