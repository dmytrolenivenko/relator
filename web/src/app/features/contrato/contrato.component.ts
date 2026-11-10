import { Component, computed, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { concat, filter, map, of, switchMap, take, defaultIfEmpty } from 'rxjs';
import { DerivedService } from '../../core/derived.service';
import { FollowService } from '../../core/follow.service';
import { AgendaRow, AgendaShard } from '../../core/models/derived.models';
import { pageTitle } from '../../core/page-title';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { NotFoundComponent } from '../not-found/not-found.component';
import { nf, ptDate } from '../barometro/barometro.util';
import { BASE_URL, eurS } from '../financas/fin-format';
import { END_NOTE } from '../painel/agenda.rules';

/** The shards a contract with no district in the national list can be in (its place is not a district). */
const NO_PLACE = ['sem-local', 'portugal', 'distrito-nao-determinado'];
/** Rows per list on the page. */
const ROWS = 5;

/** A contract found, with the shard it was read from. */
interface Found { slug: string; shard: AgendaShard; row: AgendaRow }
/** One row of the page's lists. */
interface Line { id: string; what: string; who: string; whoNif: string; whoPage: boolean; end: string; euros: number; kind: number; renewed: string | null }

/**
 * /contrato/:id?d=<district> (level 3 of a Mercado row, docs/design.md §7.3): one contract that ends without a contract after it
 * registered, on its own page. The contract (what, value, end, how it was awarded, procedure, category, place), who buys and who
 * holds it (with what perfis.json says of each), then three short lists from the same district's file (agenda/<slug>.json): this
 * buyer's other contracts that are ending, every contract between this buyer and this holder, and similar ones (same CPV division)
 * of other buyers. ?d= names the file; without it, the files of contracts with no district are tried in turn. Nothing here is
 * scored: lists by date or amount only (R16).
 */
@Component({
  selector: 'vp-contrato',
  standalone: true,
  imports: [RouterLink, SourceChipComponent, NotFoundComponent],
  template: `
    @if (found(); as f) {
      @let r = f.row;
      <header class="head">
        <div class="who">
          <p class="kicker">Contrato {{ r[0] }} · {{ districtLabel() }}</p>
          <h1>@if (r[11] === 0) { Objeto omitido (pode conter dados pessoais) } @else { {{ r[11] || 'Sem objeto publicado' }} }</h1>
        </div>
        <button type="button" class="follow" [class.on]="follow.isFollowing(r[1])" [attr.aria-pressed]="follow.isFollowing(r[1])" (click)="follow.toggle(r[1], name(r[1])[0])">{{ follow.isFollowing(r[1]) ? '♥ A seguir o comprador' : '♡ Seguir o comprador' }}</button>
      </header>

      <section aria-labelledby="c-facts">
        <div class="section-head">
          <h2 id="c-facts">O contrato</h2>
          <vp-src [items]="receipts()" [title]="'Contrato ' + r[0]" />
        </div>
        <dl class="strip facts">
          <div><dt class="strip-l">Valor</dt><dd class="strip-n">{{ eur(r[3]) }}</dd></div>
          <div><dt class="strip-l">Termina</dt><dd class="strip-n">{{ date(r[4]) }}</dd></div>
          <div><dt class="strip-l">Como foi atribuído</dt><dd class="strip-n"><i class="kind-sq" aria-hidden="true" [style.background]="'var(--kind-' + r[5] + ')'"></i>{{ kindName(r[5]) }}</dd><dd class="strip-l">{{ procedure() }}</dd></div>
          <div><dt class="strip-l">Categoria</dt><dd class="strip-n sm">{{ category() }}</dd></div>
          @if (places()) { <div><dt class="strip-l">Local</dt><dd class="strip-n sm">{{ places() }}</dd></div> }
        </dl>
        @if (r[10]; as next) { <p class="note">O comprador já assinou um contrato seguinte (o mesmo código CPV) em {{ date(next) }}.</p> }
        @else { <p class="note">Sem contrato seguinte registado no Portal BASE até {{ date(asOf()) }}: nenhum contrato posterior deste comprador com o mesmo código CPV. É o fim previsto, não um concurso aberto. {{ endNote }}</p> }
      </section>

      <section aria-labelledby="c-who">
        <h2 id="c-who" class="sub">Quem</h2>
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
            <h2 [id]="'c-' + l.key" class="sub">{{ l.title }} <small>{{ l.note }}</small></h2>
            <ol class="cl">
              @for (x of l.rows; track x.id) {
                <li>
                  <span class="cl-what">
                    <a [routerLink]="['/contrato', x.id]" [queryParams]="{ d: f.slug }">{{ x.what }}</a>
                    <small>@if (x.whoPage) { <a [routerLink]="['/entidade', x.whoNif]">{{ x.who }}</a> } @else { {{ x.who }} } · <i class="kind-sq" aria-hidden="true" [style.background]="'var(--kind-' + x.kind + ')'"></i>{{ kindName(x.kind) }} · {{ x.renewed ? 'seguinte assinado em ' + date(x.renewed) : 'termina ' + date(x.end) }}</small>
                  </span>
                  <span class="cl-eur">{{ eur(x.euros) }}</span>
                </li>
              }
            </ol>
          </section>
        }
      }

      <p class="acts">
        <a class="lrow-go" [href]="base(r[0])" target="_blank" rel="noopener">Ver no Portal BASE ↗<span class="sr-only"> (página oficial, abre noutro separador)</span></a>
        <a class="lrow-alt" routerLink="/mercado" [queryParams]="{ d: realDistrict() }" fragment="contratos">Mais contratos a terminar{{ realDistrict() ? ' em ' + districtLabel() : '' }} ›</a>
      </p>
      <p class="note">Dados do Portal BASE (ficheiro de {{ date(asOf()) }}). Só observações: o que os ficheiros dizem, sem dizer porquê.</p>
    } @else if (found() === null) {
      <vp-not-found />
      <p class="note center">Este contrato não está entre os que terminam sem contrato seguinte. <a [href]="base(id() ?? '')" target="_blank" rel="noopener">Procurá-lo no Portal BASE ↗</a></p>
    } @else {
      <p class="note" data-loading>A carregar…</p>
    }
  `,
  styles: `
    :host { display: grid; grid-template-columns: minmax(0, 1fr); gap: 28px; }
    section { display: grid; gap: 10px; min-width: 0; }
    .head { display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between; gap: 12px 20px; padding-top: 8px; }
    .who { display: grid; gap: 6px; min-width: 0; flex: 1 1 280px; }
    .kicker { margin: 0; font-size: 14px; color: var(--muted); }
    h1 { margin: 0; font-size: clamp(24px, 3.6vw, 36px); font-weight: 600; line-height: 1.15; letter-spacing: -.015em; text-wrap: balance; overflow-wrap: anywhere; }
    .follow { display: inline-flex; align-items: center; min-height: 44px; padding: 0 16px; font: 600 14px var(--sans); color: var(--green); background: var(--surface);
      border: 1px solid var(--line-strong); border-radius: 6px; cursor: pointer; transition: border-color .15s, box-shadow .15s; }
    .follow:hover { border-color: var(--green); box-shadow: var(--hover-ring); }
    .follow.on { background: var(--green-soft); border-color: var(--green); }
    .strip-n.sm { font-size: 16px; line-height: 1.3; }
    .kind-sq { display: inline-block; width: 9px; height: 9px; margin-right: 6px; border-radius: 2px; vertical-align: 1px; }
    .note { margin: 0; font-size: 13.5px; line-height: 1.45; color: var(--muted); max-width: 72ch; }
    .note.center { text-align: center; max-width: none; }
    h2.sub { margin: 0; font-size: 19px; font-weight: 600; }
    h2.sub small { font-size: 13.5px; font-weight: 400; color: var(--muted); }
    .od-card span { font-size: 13px; color: var(--muted); }
    .cl { list-style: none; margin: 0; padding: 0; border-top: 1px solid var(--line); }
    .cl li { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 4px 16px; align-items: center; padding: 10px 2px; border-bottom: 1px solid var(--line); }
    .cl-what { display: grid; gap: 2px; min-width: 0; }
    .cl-what > a { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; font-size: 15px; font-weight: 600; line-height: 1.35; color: var(--ink); text-decoration: none; }
    .cl-what > a:hover { color: var(--green); text-decoration: underline; text-underline-offset: 3px; }
    .cl-what small { font-size: 13px; color: var(--muted); }
    .cl-what small a { font-weight: 600; }
    .cl-eur { font-weight: 600; white-space: nowrap; }
    .acts { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 20px; margin: 0; }
    @media (max-width: 560px) {
      .cl { margin: 0 -16px; }
      .cl li { padding: 12px 16px; }
      .acts .lrow-go { flex: 1 1 100%; justify-content: center; }
      .follow { flex: 1 1 100%; justify-content: center; }
    }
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
      const slugs = d && /^[a-z-]+$/.test(d) ? [d, ...NO_PLACE.filter(s => s !== d)] : NO_PLACE;
      return concat(...slugs.map(slug => this.derived.agendaShard$(slug).pipe(map(shard => {
        const row = shard?.rows.find(r => r[0] === id);
        return row && shard ? { slug, shard, row } as Found : null;
      })))).pipe(filter((x): x is Found => !!x), take(1), defaultIfEmpty(null));
    })
  ));

  readonly eur = eurS;
  readonly date = ptDate;
  readonly base = BASE_URL;
  readonly endNote = END_NOTE;
  readonly asOf = computed(() => this.index()?.asOf ?? null);

  name(nif: string): [string, 0 | 1] { return this.found()?.shard.names[nif] ?? [nif, 0]; }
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
