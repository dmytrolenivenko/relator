import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { GovernoService } from '../../core/data/governo.service';
import { Ministry } from '../../core/models/governo.models';
import { CheckedTagComponent } from '../../core/provenance/checked-tag.component';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { pageTitle } from '../../core/site/page-title';
import { InfoComponent } from '../../core/ui/info.component';
import { ParliamentTabsComponent } from '../parliament/parliament-tabs.component';
import { ptDate } from '../votes/vote-receipts';

const nf = (n: number) => n.toLocaleString('pt-PT').replace(/[  ]/g, ' ');
/** Hearings listed in an opened row. */
const HEARINGS_OPEN = 3;
type SortKey = 'area' | 'due' | 'answered' | 'open' | 'median' | 'hearings';

/**
 * Governo (/governo, 03-12-2026): who holds each ministry of the Government in office and what the Parliament's files say about the
 * post, built as Deputados is (docs/design.md §6.5, «A Parlamento list screen»): the title, the key numbers, then one row per ministry
 * that opens in place, its name a link to the minister's page (/ministro/:slug). Alphabetical and never ranked, like «Respostas às
 * perguntas» on /deputados: the same counts, by the same rule. Reads governo.json (tools/governo.mjs).
 */
@Component({
  selector: 'vp-governo',
  standalone: true,
  imports: [RouterLink, ParliamentTabsComponent, CheckedTagComponent, SourceChipComponent, InfoComponent],
  template: `
    <section class="intro">
      <vp-parliament-tabs tab="governo" />
      @if (file(); as f) {
        <ul class="strip counts">
          <li>
            <span class="strip-n">{{ f.ministries.length }}
              <vp-info label="Sobre esta lista">As áreas de governo do Portal do Governo ({{ f.government.name }}, desde {{ date(f.government.since) }}). Cada nome abre a página do ministro ou da ministra.</vp-info></span>
            <span class="strip-l">Ministérios</span>
          </li>
          <li>
            <span class="strip-n">{{ pct(total().answered, total().due) }}
              <vp-info label="Sobre as respostas">Perguntas e requerimentos dos deputados ao Governo (Primeiro-Ministro e ministérios) cujo prazo de resposta já terminou: {{ nf(total().answered) }} de {{ nf(total().due) }} têm resposta no ficheiro oficial.</vp-info></span>
            <span class="strip-l">Perguntas dos deputados respondidas</span>
          </li>
          <li>
            <span class="strip-n">{{ f.bills.voted }}
              <vp-info label="Sobre as propostas">Propostas de lei do Governo com votação no ficheiro do Parlamento. {{ f.bills.approvedFinal }} aprovadas na votação final global, {{ f.bills.rejected }} rejeitadas.</vp-info></span>
            <span class="strip-l">Propostas de lei votadas, {{ f.bills.approvedFinal }} aprovadas</span>
          </li>
          <li class="src-cell"><vp-src [items]="stripItems()" title="Governo em números" /></li>
        </ul>
        <vp-checked [files]="[f]" />
      }
    </section>

    @if (file(); as f) {

      <div class="stats" style="--n: 5">
        <div class="stats-head">
          @for (c of cols; track c.key) {
            <span [class.first]="c.key === 'area'" [attr.aria-sort]="ariaSort(c.key)">
              <button type="button" class="sort" [class.on]="sortKey() === c.key" (click)="sortBy(c.key)">{{ c.label }}<i aria-hidden="true">{{ arrow(c.key) }}</i></button>
            </span>
          }
        </div>
        <ul>
            <li class="pm-row">
              <div class="stats-row">
                <span class="who"><span><span><a class="name" [href]="f.primeMinister.page" target="_blank" rel="noopener">{{ f.primeMinister.name }} ↗</a><vp-info label="O que querem dizer as contagens">Perguntas e requerimentos que os deputados enviaram a cada ministério e cujo prazo de resposta já terminou. Respondida: tem resposta no ficheiro do Parlamento, mesmo que tenha chegado depois do prazo. Metade em: metade das respostas chegou nesse número de dias ou menos, desde o envio.</vp-info></span>
                  <span class="meta">Primeiro-Ministro</span></span></span>
                @if (f.primeMinister.answers; as a) {
                  <span class="v" data-label="Perguntas"><span class="sr-only">Perguntas com o prazo terminado: </span>{{ a.due }}</span>
                  <span class="v" data-label="Respondidas"><span class="sr-only">Respondidas: </span>{{ a.answered }} <small>{{ pct(a.answered, a.due) }}</small></span>
                  <span class="v main" [class.zero]="!a.open" data-label="sem resposta"><span class="sr-only">Sem resposta: </span>{{ a.open }}</span>
                  <span class="v" data-label="Metade em" [class.zero]="a.median == null"><span class="sr-only">Metade respondida em: </span>{{ a.median != null ? a.median + ' dias' : '—' }}</span>
                  <span class="v zero" data-label="Audições">—</span>
                }
              </div>
            </li>
          @for (m of rows(); track m.slug) {
            <li [class.open]="opened() === m.slug">
              <div class="stats-row" (click)="toggle(m.slug)">
                <span class="who">
                  <span>
                    <span><a class="name" [routerLink]="['/ministro', m.slug]" (click)="$event.stopPropagation()">{{ m.name }}</a><button type="button" class="toggle" [attr.aria-expanded]="opened() === m.slug"
                      [attr.aria-label]="(opened() === m.slug ? 'Mostrar menos sobre ' : 'Mostrar mais sobre ') + m.name" (click)="$event.stopPropagation(); toggle(m.slug)"></button></span>
                    <span class="meta">{{ m.area }} · desde {{ date(m.since) }}@if (m.before.at(-1); as b) { · antes: {{ b.name }} }</span>
                  </span>
                </span>
                <span class="v" data-label="Perguntas" [class.zero]="!m.answers?.due"><span class="sr-only">Perguntas com o prazo terminado: </span>{{ m.answers?.due ?? 'nenhuma' }}</span>
                <span class="v" data-label="Respondidas"><span class="sr-only">Respondidas: </span>@if (m.answers; as a) { {{ a.answered }} <small>{{ pct(a.answered, a.due) }}</small> } @else { — }</span>
                <span class="v main" data-label="sem resposta" [class.zero]="!m.answers?.open"><span class="sr-only">Sem resposta: </span>{{ m.answers?.open ?? '—' }}</span>
                <span class="v" data-label="Metade em" [class.zero]="m.answers?.median == null"><span class="sr-only">Metade respondida em: </span>{{ m.answers?.median != null ? m.answers!.median + ' dias' : '—' }}</span>
                <span class="v" data-label="Audições" [class.zero]="!m.hearings.n"><span class="sr-only">Audições em comissão: </span>{{ m.hearings.n }}</span>
              </div>
              @if (opened() === m.slug) {
                <div class="inline od">
                  <p class="od-what">{{ m.post }}, {{ f.government.name }}.@if (m.before.length) { Antes: @for (b of m.before; track b.name; let last = $last) { {{ b.name }} ({{ date(b.since) }} a {{ date(b.until) }}){{ last ? '.' : ', ' }} } }</p>
                  @if (m.answers; as a) {
                    <p class="line">{{ a.answered }} de {{ a.due }} perguntas dos deputados respondidas;@if (a.open) { <b>{{ a.open }} sem resposta</b> com o prazo terminado; } @if (a.median != null) { metade respondida em {{ a.median }} dias. }</p>
                  }
                  @if (m.hearings.last.length) {
                    <ul class="go-rows">
                      @for (h of m.hearings.last.slice(0, hearingsOpen); track h.id) {
                        <li><a class="go-row" [routerLink]="['/audicao', h.id]"><small>Audição · {{ date(h.date) }}</small><span class="go-t">{{ h.subject }}<span class="go" aria-hidden="true"> ›</span></span></a></li>
                      }
                    </ul>
                  }
                  <p class="od-acts">
                    <a class="lrow-go" [routerLink]="['/ministro', m.slug]">Ver página completa ›</a>
                    <a [href]="m.page" target="_blank" rel="noopener">Portal do Governo ↗</a>
                  </p>
                </div>
              }
            </li>
          }
        </ul>
      </div>

      <p class="hub-also">
        <a routerLink="/contratos" [queryParams]="{ lista: 'ministerios' }">Contratos por ministério ›</a>
        <a routerLink="/deputados" fragment="respostas">Respostas às perguntas dos deputados ›</a>
      </p>
      <p class="updated">Fontes: Portal do Governo (quem tem cada ministério e desde quando) e Assembleia da República (perguntas e requerimentos, audições, iniciativas).</p>
    } @else {
      <p class="note" data-loading>A carregar…</p>
    }
  `,
  styles: `
    :host { display: grid; grid-template-columns: minmax(0, 1fr); gap: 18px; }
    .intro { display: grid; gap: 14px; }
    .src-cell { display: flex; align-items: center; justify-content: flex-end; }
    /* Phones: the sources chip takes its own row instead of an empty half-cell beside the third number. */
    @media (max-width: 560px) { .strip > .src-cell { grid-column: 1 / -1; justify-content: flex-start; padding-left: 0; border-left: 0; } }
    .pm { margin: 0; font-size: 15px; }
    .note { margin: 0; color: var(--muted); }
    /* The Deputados table (deputies.component.ts), the same columns rule: name, then the counts right-aligned. */
    .stats { --cols: minmax(0, 1fr) repeat(var(--n, 5), 100px); }
    .stats ul { list-style: none; margin: 0; padding: 0; }
    .stats-head, .stats-row { display: grid; grid-template-columns: var(--cols); align-items: center; column-gap: 8px; }
    .stats-head { padding: 0 8px 8px; border-bottom: 1px solid var(--line-strong); font: 600 12px/1.3 var(--sans); color: var(--muted); align-items: end; }
    .stats-head span { text-align: right; } .stats-head .first { text-align: left; }
    .sort { display: inline-flex; align-items: baseline; gap: 4px; padding: 2px 0; background: none; border: 0; font: inherit; color: inherit; cursor: pointer; }
    .sort:hover, .sort.on { color: var(--green); }
    .sort i { font-style: normal; display: inline-block; min-width: 10px; font-size: 12px; }
    .stats-row { padding: 10px 8px; color: var(--ink); border-bottom: 1px solid var(--line); cursor: pointer; }
    .stats-row:hover { background: var(--green-soft); }
    li.open .stats-row { border-bottom: 0; background: var(--band); }
    .stats-row .name { color: var(--ink); font-weight: 600; text-decoration: underline; text-decoration-color: var(--line-strong); text-underline-offset: 3px; }
    .stats-row .name:hover { color: var(--green); text-decoration-color: var(--green); }
    .toggle { display: inline-flex; align-items: center; justify-content: center; width: 30px; height: 26px; margin-left: 14px; vertical-align: middle; padding: 0; background: var(--green-soft); border: 1px solid transparent; border-radius: 6px; color: var(--green); cursor: pointer; }
    .toggle::after { content: ''; width: 6px; height: 6px; border: solid currentColor; border-width: 0 2px 2px 0; transform: translateY(-2px) rotate(45deg); transition: transform .15s; }
    .toggle[aria-expanded="true"]::after { transform: translateY(1px) rotate(-135deg); }
    .toggle:hover { border-color: var(--green); box-shadow: var(--hover-ring); }
    .who { display: flex; align-items: center; gap: 10px; min-width: 0; }
    .who > span { display: grid; gap: 1px; min-width: 0; }
    .who .meta { grid-column: auto; font-size: 13px; color: var(--muted); }
    .v { text-align: right; font-size: 15px; font-weight: 500; }
    .v.zero { color: var(--muted); font-weight: 400; }
    .v small { margin-left: 4px; font-size: 13px; font-weight: 400; color: var(--muted); }
    .section-note { margin: 0; max-width: 90ch; font-size: 14px; color: var(--muted); }
    .inline { display: grid; gap: 10px; padding: 4px 8px 16px; background: var(--band); border-bottom: 1px solid var(--line); }
    .inline p { margin: 0; font-size: 14px; line-height: 1.5; }
    .inline .go-rows { margin: 0; }
    .od-acts { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 18px; }
    @media (max-width: 1023px) {
      .stats-head { display: none; }
      .stats ul { border-top: 1px solid var(--line-strong); }
      .stats-row { grid-template-columns: repeat(5, minmax(0, 1fr)); row-gap: 8px; }
      .who { grid-column: 1 / -1; }
      .v { text-align: left; font-size: 14px; }
      .v::before { content: attr(data-label); display: block; font-size: 12px; font-weight: 400; color: var(--muted); }
    }
    @media (max-width: 560px) {
      /* The same phone row as the deputies' list: the name, and one number on the right (here the unanswered, the page's point); the rest is in the opened row. */
      .stats-row { grid-template-columns: minmax(0, 1fr) auto; position: relative; padding: 12px 44px 12px 0; }
      .who { grid-column: auto; }
      .stats-row .v { display: none; }
      .stats-row .v.main { display: block; text-align: right; font-size: 15px; font-weight: 500; }
      .stats-row .v.main::before { display: none; }
      .stats-row .v.main::after { content: ' ' attr(data-label); font-size: 12px; font-weight: 400; color: var(--muted); }
      .stats-row:hover { background: none; }
      .stats-row .toggle { position: absolute; right: 0; top: 12px; margin-left: 0; width: 36px; height: 32px; }
      .inline { padding: 4px 0 16px; margin: 0 -16px; padding-inline: 16px; }
    }
  `
})
export class GovernoComponent {
  readonly file = toSignal(inject(GovernoService).file$);
  readonly nf = nf;
  readonly hearingsOpen = HEARINGS_OPEN;
  readonly date = (iso: string | null | undefined) => iso ? ptDate(iso) : '—';
  readonly pct = (a: number, b: number) => b ? Math.round(100 * a / b) + '%' : '—';

  readonly cols: { key: SortKey; label: string }[] = [
    { key: 'area', label: 'Ministério' }, { key: 'due', label: 'Perguntas' }, { key: 'answered', label: 'Respondidas' },
    { key: 'open', label: 'Sem resposta' }, { key: 'median', label: 'Metade em' }, { key: 'hearings', label: 'Audições' }
  ];
  /** Opens A to Z by ministry; a click on a header sorts by it, a second click reverses (the owner asked for it, 04-12-2026). */
  readonly sortKey = signal<SortKey>('area');
  readonly sortDir = signal<1 | -1>(1);
  sortBy(k: SortKey): void {
    if (this.sortKey() === k) this.sortDir.set(this.sortDir() === 1 ? -1 : 1);
    else { this.sortKey.set(k); this.sortDir.set(k === 'area' ? 1 : -1); }
  }
  arrow(k: SortKey): string { return this.sortKey() !== k ? '' : this.sortDir() === 1 ? '▲' : '▼'; }
  ariaSort(k: SortKey): string { return this.sortKey() !== k ? 'none' : this.sortDir() === 1 ? 'ascending' : 'descending'; }

  readonly rows = computed<Ministry[]>(() => {
    const k = this.sortKey(), dir = this.sortDir();
    const val = (m: Ministry): number | null => k === 'due' ? (m.answers?.due ?? 0) : k === 'answered' ? (m.answers?.answered ?? 0)
      : k === 'open' ? (m.answers?.open ?? 0) : k === 'median' ? (m.answers?.median ?? null) : k === 'hearings' ? m.hearings.n : null;
    return [...(this.file()?.ministries ?? [])].sort((a, b) => {
      if (k === 'area') return dir * a.area.localeCompare(b.area, 'pt');
      const x = val(a), y = val(b);
      if (x == null || y == null) return x == null ? (y == null ? 0 : 1) : -1; // no value: always last
      return dir * (x - y) || a.area.localeCompare(b.area, 'pt');
    });
  });
  readonly opened = signal<string | null>(null);
  toggle(slug: string): void { this.opened.set(this.opened() === slug ? null : slug); }

  /** The whole Government's answers: the ministries and the Prime Minister. */
  readonly total = computed(() => {
    const f = this.file();
    const all = [...(f?.ministries.map(m => m.answers) ?? []), f?.primeMinister.answers].filter(a => !!a);
    return { due: all.reduce((n, a) => n + a!.due, 0), answered: all.reduce((n, a) => n + a!.answered, 0) };
  });

  readonly stripItems = computed<ReceiptItem[]>(() => {
    const f = this.file();
    if (!f) return [];
    return [
      { label: 'Ministérios', value: String(f.ministries.length), src: f.src.ministries },
      { label: 'Perguntas respondidas', value: `${this.total().answered} de ${this.total().due}`, src: f.src.answers },
      { label: 'Propostas de lei do Governo votadas', value: `${f.bills.voted} (${f.bills.approvedFinal} aprovadas)`, src: f.src.bills }
    ];
  });

  private readonly title = pageTitle(() => 'Governo', () => this.file() ? `${this.file()!.government.name}: quem tem cada ministério, desde quando, e se responde às perguntas dos deputados.` : null);
}
