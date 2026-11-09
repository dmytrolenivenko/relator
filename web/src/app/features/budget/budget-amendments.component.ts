import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { AmendmentsService } from '../../core/amendments.service';
import { AmendmentGroup, AmendmentRow, AmendmentVote, BudgetAmendments } from '../../core/models/amendments.models';
import { SourceRef } from '../../core/models/party.models';
import { PartiesService } from '../../core/parties.service';
import { InfoComponent } from '../../core/info.component';
import { TermComponent } from '../../core/glossary/term.component';
import { PARTY_COLOR_RULE, partyColor } from '../../core/party-colors';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { FilterSheetComponent } from '../../shared/filter-sheet.component';
import { ptDate } from '../votes/vote-receipts';
import { LIST_PAGE } from '../../core/list-page';

/** "2 193": the site's grouping (pt-PT leaves four digits ungrouped). */
const nf = (n: number) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
/** For the search: no case, no accents. */
const fold = (s: string | null | undefined) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** The columns of a vote, as on «Quem aprovou»: for, abstaining, against, then absent and unknown words only when they occur. */
const VOTE_COLS = [{ key: 'F', label: 'A favor' }, { key: 'A', label: 'Abstenção' }, { key: 'C', label: 'Contra' }, { key: 'X', label: 'Ausente' }, { key: '?', label: 'Outro' }];

/**
 * D1.1, a section of /orcamento: the State Budget amendments each group proposed and what happened to them (counts,
 * docs/produto.md §2 rule 5's exception), then every amendment one by one: approved, rejected or never voted, each with who
 * proposed it, its official type and state, and each group's vote, so a reader can see who voted a proposal down. Seat order,
 * never a ranking. No euros: Parliament's file has no amount field, so each amendment links to its official PDF instead.
 * The approved ones come with the page's file; the others (~2 000 a year) are loaded when the list opens. Files built before
 * 1 Nov 2026 have only the approved ones, and before 30 Oct 2026 no votes or themes: the list then shows what it always showed.
 */
@Component({
  selector: 'vp-budget-amendments',
  standalone: true,
  imports: [RouterLink, SourceChipComponent, InfoComponent, TermComponent, FilterSheetComponent],
  template: `
    @if (b(); as b) {
      <section aria-labelledby="alteracoes">
        <div class="section-head">
          <h2 id="alteracoes">Propostas de alteração <small>{{ b.year }}</small></h2>
          <vp-src [items]="items(b)" [title]="'Propostas de alteração ao Orçamento de ' + b.year" />
        </div>
        <p class="section-note">O que cada partido propôs mudar no Orçamento, e o que foi aprovado. Contagens, sem valores em euros: o valor está no PDF de cada proposta. Pela ordem dos lugares no Parlamento: não é uma classificação.
          <vp-info label="Sobre as propostas">Cada proposta conta uma vez, pelo estado que o Parlamento lhe dá. Uma proposta conjunta conta na linha conjunta.
            O ficheiro do Parlamento não indica o valor em euros de cada proposta: está no texto de cada uma, no PDF oficial.
            @if (hasVotes(b)) { Cada proposta abre-se para mostrar o voto de cada partido, votação a votação, como o Parlamento os publica: uma proposta votada por partes tem uma votação por parte. Uma proposta que nunca foi votada mostra o estado oficial, que diz porquê. }
            {{ colorRule }}</vp-info></p>

        <dl class="strip">
          <div><dt class="strip-l">Propostas</dt><dd class="strip-n">{{ nf(b.total.value.proposed) }}</dd></div>
          <div><dt class="strip-l">Aprovadas</dt><dd class="strip-n">{{ nf(b.total.value.approved) }}</dd></div>
          <div><dt class="strip-l">Aprovadas em parte</dt><dd class="strip-n">{{ nf(b.total.value.partial) }}</dd></div>
          <div><dt class="strip-l">Rejeitadas</dt><dd class="strip-n">{{ nf(b.total.value.rejected) }}</dd></div>
        </dl>

        <div class="am-scroll"><table class="am">
          <thead><tr>
            <th scope="col">Quem propôs</th><th scope="col">Propostas</th><th scope="col">Aprovadas</th><th scope="col">Em parte</th>
            <th scope="col">Rejeitadas</th><th scope="col">Não votadas</th>
          </tr></thead>
          <tbody>
            @for (g of b.groups.value; track g.key) {
              <tr>
                <th scope="row">
                  <span class="who">
                    @if (g.kind === 'deputies') { <span class="dep">Deputados do</span> }
                    @for (p of g.parties; track p) {
                      <a class="ptag" [routerLink]="slug(p) ? ['/partido', slug(p)] : null" [title]="name(p)"><i [style.background]="color(p)"></i>{{ p }}</a>
                    }
                  </span>
                </th>
                <td>{{ nf(g.counts.proposed) }}</td>
                <td>{{ nf(g.counts.approved) }}</td>
                <td>{{ nf(g.counts.partial) }}</td>
                <td>{{ nf(g.counts.rejected) }}</td>
                <td>{{ nf(unvoted(g.counts)) }}</td>
              </tr>
            }
          </tbody>
        </table></div>
        <!-- Phone: the six columns as one row per proposer, its proposals split into one bar (approved, in part, rejected, the rest). -->
        <ul class="am-list">
          @for (g of b.groups.value; track g.key) {
            <li>
              <span class="am-who who">
                @if (g.kind === 'deputies') { <span class="dep">Deputados do</span> }
                @for (p of g.parties; track p) {
                  <a class="ptag" [routerLink]="slug(p) ? ['/partido', slug(p)] : null" [title]="name(p)"><i [style.background]="color(p)"></i>{{ p }}</a>
                }
              </span>
              <b class="am-n">{{ nf(g.counts.proposed) }} <small>propostas</small></b>
              <span class="am-bar" aria-hidden="true">
                <i class="ok" [style.flex-grow]="g.counts.approved"></i><i class="part" [style.flex-grow]="g.counts.partial"></i><i class="no" [style.flex-grow]="g.counts.rejected"></i><i class="rest" [style.flex-grow]="unvoted(g.counts)"></i>
              </span>
              <span class="am-line"><b class="ok">{{ nf(g.counts.approved) }}</b> aprovadas · {{ nf(g.counts.partial) }} em parte · <b class="no">{{ nf(g.counts.rejected) }}</b> rejeitadas@if (unvoted(g.counts); as r) { · {{ nf(r) }} não votadas }</span>
            </li>
          }
        </ul>
        @if (hasDeputies(b)) { <p class="section-note">«Deputados do» = propostas assinadas por deputados em nome próprio, não pelo grupo parlamentar.</p> }

        @if (listCount(b); as n) {
          <div>
            <button type="button" class="more" [attr.aria-expanded]="open()" (click)="open.set(!open())">
              {{ open() ? 'Fechar a lista' : b.others ? 'Ver as ' + nf(n) + ' propostas, uma a uma' : 'Ver as ' + nf(n) + ' aprovadas, no todo ou em parte' }}
            </button>
          </div>
          @if (open()) {
            <div class="panel">
              @if (restState() === 'loading') { <p class="section-note" role="status">A carregar as propostas não aprovadas…</p> }
              @if (restState() === 'error') { <p class="section-note" role="status">As propostas não aprovadas não carregaram: a lista mostra só as aprovadas.</p> }
              <!-- The list's filters (docs/design.md §7.3): official words with their counts; on a phone, the Filtros sheet. -->
              <div class="filter-bar"><vp-filter-sheet>
                <label class="search"><span class="sr-only">Procurar proposta</span>
                  <input type="search" autocomplete="off" placeholder="Procurar número ou título" [value]="q()" (input)="q.set($any($event.target).value.trim()); reset()">
                </label>
                <label><span class="sr-only">Resultado</span>
                  <select (change)="state.set($any($event.target).value); reset()">
                    <option value="" [selected]="!state()">Todos os resultados</option>
                    @for (o of states(); track o.value) { <option [value]="o.value" [selected]="state() === o.value">{{ o.value }} ({{ nf(o.count) }})</option> }
                  </select>
                </label>
                <label><span class="sr-only">Quem propôs</span>
                  <select (change)="who.set($any($event.target).value); reset()">
                    <option value="" [selected]="!who()">Todos os proponentes</option>
                    @for (o of proposers(); track o.value) { <option [value]="o.value" [selected]="who() === o.value">{{ o.label }} ({{ nf(o.count) }})</option> }
                  </select>
                </label>
                @if (themes().length) {
                  <label><span class="sr-only">Tema (Parlamento)</span>
                    <select (change)="theme.set($any($event.target).value); reset()">
                      <option value="" [selected]="!theme()">Todos os temas (Parlamento)</option>
                      @for (o of themes(); track o.value) { <option [value]="o.value" [selected]="theme() === o.value">{{ o.value }} ({{ nf(o.count) }})</option> }
                    </select>
                  </label>
                }
                @if (filtered()) { <button type="button" class="reset" (click)="clear()">Limpar filtros</button> }
              </vp-filter-sheet></div>
              <p class="hits" role="status"><b>{{ nf(shown().length) }}</b> {{ shown().length === 1 ? 'proposta' : 'propostas' }}@if (filtered()) { de {{ nf(all().length) }} }</p>
              <ul class="items">
                @for (a of shown().slice(0, limit()); track a.id) {
                  <li [class.on]="voteOpen() === a.id">
                    <span class="item-meta"><b>Proposta {{ a.number }}</b><span>{{ labelOf(a.proposer) }}</span>@if (a.date) { <span>{{ date(a.date) }}</span> }@if (a.type) { <span>{{ a.type }}</span> }@if (a.requests?.length) { <span>Pedido de avocação</span> }</span>
                    <!-- A row with its votes opens in place (name + caret); a file without votes keeps the plain title. -->
                    @if (opens(a)) {
                      <button type="button" class="am-title am-hit" [attr.aria-expanded]="voteOpen() === a.id" [attr.aria-controls]="'votos-' + a.id" (click)="voteOpen.set(voteOpen() === a.id ? null : a.id)">@if (a.about) { {{ a.about }}: } {{ a.title }}<span class="caret" aria-hidden="true"></span></button>
                    } @else {
                      <span class="am-title">@if (a.about) { {{ a.about }}: } {{ a.title }}</span>
                    }
                    <span class="item-line"><span class="result" [class.ok]="tone(a.state) === 'ok'" [class.no]="tone(a.state) === 'no'">{{ a.state ?? 'Sem estado no ficheiro' }}</span>
                      @if (a.pdf) { <a [href]="a.pdf" target="_blank" rel="noopener"><span class="pdf-l">Texto oficial (PDF) ↗</span><span class="pdf-s">PDF ↗</span><span class="sr-only"> (página oficial, abre noutro separador)</span></a> }</span>
                    @if (voteOpen() === a.id && opens(a)) {
                      <div class="am-votes" [id]="'votos-' + a.id">
                        @for (v of a.votes ?? []; track $index) {
                          <div class="am-vote">
                            <p class="am-v-head">@if (a.votes!.length > 1) { <b>Votação {{ $index + 1 }} de {{ a.votes!.length }}</b> }@if (v.what) { <span>{{ v.what }}</span> }@if (v.date) { <span>{{ date(v.date) }}</span> }@if (v.result) { <span>{{ v.result }}</span> }</p>
                            @if (v.positions.length) {
                              <div class="am-cols">
                                @for (c of cols(v); track c.key) {
                                  <div class="am-col">
                                    <span class="am-k"><i [class]="'sw ' + c.key"></i>{{ c.label }}</span>
                                    <span class="who">
                                      @for (p of c.who; track $index) {
                                        @if (p.code) {
                                          <a class="ptag" [routerLink]="slug(p.code) ? ['/partido', slug(p.code)] : null" [title]="p.name ? p.name + ' (' + p.code + ')' : name(p.code)"><i [style.background]="color(p.code)"></i>{{ p.name ? p.name + ' (' + p.code + ')' : p.code }}</a>
                                        } @else { <span class="ptag">{{ p.name }}</span> }
                                        @if (p.text) { <small class="muted">«{{ p.text }}»</small> }
                                      }
                                    </span>
                                  </div>
                                }
                              </div>
                            } @else { <p class="section-note">Sem votos por partido nesta votação.</p> }
                          </div>
                        } @empty {
                          <p class="section-note">Sem votação no ficheiro oficial. Estado: {{ a.state ?? 'nenhum ainda' }}.</p>
                        }
                        @if (a.requests?.length) {
                          <div class="am-vote">
                            <p class="am-v-head"><b>Pedidos de <vp-term t="Avocação pelo Plenário">avocação</vp-term>: {{ a.requests!.length }}</b></p>
                            <ul class="am-reqs">
                              @for (r of a.requests!; track $index) {
                                <li><span>{{ r.title }}</span>@if (r.date) { <span class="muted"> · {{ date(r.date) }}</span> }@if (r.approved !== null) { <span class="muted"> · campo Aprovado: {{ r.approved ? 'sim' : 'não' }}</span> }
                                  @if (r.pdf) { · <a [href]="r.pdf" target="_blank" rel="noopener">PDF ↗<span class="sr-only"> (página oficial, abre noutro separador)</span></a> }
                                  @if (r.note) { <small class="muted am-note">«{{ r.note }}»</small> }</li>
                              }
                            </ul>
                          </div>
                        }
                        @if (a.themes?.length) { <p class="section-note">Tema (Parlamento): {{ a.themes!.join(' · ') }}</p> }
                      </div>
                    }
                  </li>
                }
              </ul>
              @if (!shown().length) { <p class="section-note">Nenhuma proposta com estes filtros.</p> }
              @if (shown().length > limit()) {
                <button type="button" class="more" (click)="limit.set(limit() + PAGE)">Ver mais {{ nf(Math.min(PAGE, shown().length - limit())) }}<span>faltam {{ nf(shown().length - limit()) }}</span></button>
              }
            </div>
          }
        }
      </section>
    }
  `,
  styles: `
    section { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--gap); align-content: start; min-width: 0; }
    /* Phone: six number columns do not fit a folded card; the table scrolls inside itself, not the page. */
    .am-scroll { overflow-x: auto; min-width: 0; scrollbar-width: thin; }
    @media (max-width: 520px) { .am th[scope="row"], .am thead th:first-child { position: sticky; left: 0; z-index: 1; background: var(--surface); box-shadow: 1px 0 0 var(--line); padding-right: 6px; } }
    .am { width: 100%; min-width: 320px; border-collapse: collapse; font-size: 15px; }
    .am th, .am td { padding: 8px 6px; border-bottom: 1px solid var(--line); text-align: right; }
    .am thead th { font-size: 12.5px; font-weight: 600; color: var(--muted); vertical-align: bottom; }
    .am th[scope="row"], .am thead th:first-child { text-align: left; padding-left: 0; }
    .who { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 4px; }
    .dep { font-size: 12.5px; font-weight: 400; color: var(--muted); }
    .panel { display: grid; gap: 12px; min-width: 0; }
    /* The list's filters sit inside the opened fold: not sticky (the fold is short-lived), on the panel's white. */
    .panel .filter-bar { position: static; padding: 0 0 12px; background: none; }
    .am-list { display: none; list-style: none; margin: 0; padding: 0; }
    @media (max-width: 560px) {
      .am-scroll { display: none; }
      .am-list { display: grid; border-top: 1px solid var(--line); }
      .am-list li { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 6px 12px; align-items: center; padding: 12px 0; border-bottom: 1px solid var(--line); }
      .am-n { font-size: 17px; font-weight: 600; white-space: nowrap; }
      .am-n small { font-size: 12.5px; font-weight: 400; color: var(--muted); }
      .am-bar { grid-column: 1 / -1; display: flex; gap: 2px; height: 8px; border-radius: 4px; overflow: hidden; background: var(--band); }
      .am-bar i { display: block; min-width: 0; }
      .am-bar .ok { background: var(--pos-f); } .am-bar .part { background: color-mix(in srgb, var(--pos-f) 45%, #fff); } .am-bar .no { background: var(--pos-c); } .am-bar .rest { background: var(--pos-a); }
      .am-line { grid-column: 1 / -1; font-size: 13px; color: var(--muted); }
      .am-line b { font-weight: 600; } .am-line b.ok { color: var(--pos-f); } .am-line b.no { color: var(--pos-c); }
      /* The list: flush in the fold (no card inside it). */
      .panel { padding: 0; border: 0; background: none; }
    }
    /* An amendment with its votes: the title opens them in place; each vote as «Quem aprovou» shows the Budget's, by column. */
    .am-hit { display: block; min-height: 40px; padding: 0; border: 0; background: none; font: inherit; color: var(--green); font-weight: 600; text-align: left; cursor: pointer; overflow-wrap: anywhere; }
    .am-hit:hover { text-decoration: underline; text-underline-offset: 3px; }
    .am-hit .caret { margin-left: 6px; vertical-align: middle; }
    .am-title { overflow-wrap: anywhere; }
    .am-votes { display: grid; gap: 14px; margin-top: 4px; padding: 12px 14px; border-radius: var(--radius); background: var(--band); }
    .am-vote { display: grid; gap: 8px; }
    .am-vote + .am-vote { padding-top: 12px; border-top: 1px solid var(--line); }
    .am-v-head { display: flex; flex-wrap: wrap; gap: 2px 10px; margin: 0; font-size: 13px; color: var(--muted); }
    .am-v-head b { color: var(--ink); font-weight: 600; }
    .am-v-head > * + *::before { content: '·'; margin-right: 10px; }
    .am-cols { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 8px 14px; }
    .am-col { display: grid; gap: 6px; align-content: start; min-width: 0; }
    .am-k { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; color: var(--muted); }
    .am-reqs { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; font-size: 13.5px; }
    .am-reqs li { overflow-wrap: anywhere; }
    .am-note { display: block; }
    .sw { display: inline-block; width: 10px; height: 10px; border-radius: 2px; flex: none; }
    .sw.F { background: var(--pos-f); } .sw.A { background: var(--pos-a); } .sw.C { background: var(--pos-c); } .sw.X, .sw\\? { background: var(--line-strong); }
    .who a.ptag { color: var(--ink); text-decoration: none; }
    .muted { color: var(--muted); }
    @media (max-width: 560px) {
      .am-votes { margin: 4px -16px 0; padding: 14px 16px; border-radius: 0; }
      .am-cols { grid-template-columns: auto minmax(0, 1fr); align-items: start; gap: 6px 10px; }
      .am-col { display: contents; }
      .am-k { min-height: 24px; }
    }
    .pdf-s { display: none; }
    @media (max-width: 560px) {
      /* The four totals as one line of words: "2 193 propostas  150 aprovadas  20 aprovadas em parte  1 978 rejeitadas". */
      .strip { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 16px; padding: 10px 0; border-bottom: 0; }
      .strip > div { display: flex; flex-direction: row-reverse; align-items: baseline; gap: 5px; padding: 0; border: 0; }
      .strip .strip-n { font-size: 17px; }
      .strip .strip-l { font-size: 14px; text-transform: lowercase; }
      /* An amendment: one muted meta line, the title, then its state and the PDF on one row. */
      .item-meta { font-size: 13px; }
      .item-meta b { font-weight: 500; color: var(--muted); }
      .item-meta > span::before { content: '·'; margin-right: 8px; }
      .item-meta { column-gap: 8px; }
      .am-title { font-size: 15px; line-height: 1.4; }
      .item-line { flex-wrap: nowrap; justify-content: space-between; gap: 12px; }
      .item-line .result { min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
      .item-line a { flex: none; display: inline-flex; align-items: center; min-height: 40px; padding: 0 14px; border: 1px solid var(--line-strong); border-radius: 20px; font-weight: 600; text-decoration: none; }
      .pdf-l { display: none; }
      .pdf-s { display: inline; }
    }
    @media (max-width: 520px) {
      .am { font-size: 13px; }
      .am th, .am td { padding: 7px 3px; }
      .am thead th { font-size: 11.5px; }
    }
  `
})
export class BudgetAmendmentsComponent {
  /** The budget year /orcamento shows. */
  readonly year = input.required<number>();

  private readonly service = inject(AmendmentsService);
  private readonly file = toSignal(this.service.file$);
  private readonly parties = toSignal(inject(PartiesService).file$);
  readonly b = computed((): BudgetAmendments | null => this.file()?.budgets.find(x => x.year === this.year()) ?? null);

  readonly open = signal(false);
  /* The list's filters: search, official state, proposer, official theme. */
  readonly q = signal('');
  readonly state = signal('');
  readonly who = signal('');
  readonly theme = signal('');
  /** The proposals shown: PAGE at first, PAGE more at a time. */
  readonly PAGE = LIST_PAGE;
  readonly limit = signal(LIST_PAGE);
  readonly Math = Math;
  reset(): void { this.limit.set(this.PAGE); this.voteOpen.set(null); }
  clear(): void { this.q.set(''); this.state.set(''); this.who.set(''); this.theme.set(''); this.reset(); }
  readonly filtered = computed(() => !!(this.q() || this.state() || this.who() || this.theme()));

  /* ---------- the amendments not approved: their own file, loaded the first time the list opens for that year */
  private readonly rest = signal<{ file: string; rows: AmendmentRow[]; src: SourceRef } | null>(null);
  readonly restState = signal<'idle' | 'loading' | 'ok' | 'error'>('idle');
  private readonly loadRest = effect(() => {
    const file = this.b()?.others?.file;
    if (!this.open() || !file || untracked(this.rest)?.file === file) return;
    untracked(() => this.restState.set('loading'));
    this.service.others(file).subscribe(f => {
      if (f?.others?.value && this.b()?.others?.file === file) { this.rest.set({ file, rows: f.others.value, src: f.others.src }); this.restState.set('ok'); }
      else if (this.b()?.others?.file === file) this.restState.set('error');
    });
  });
  /** The year's rows, if loaded for this year. */
  private readonly restRows = computed(() => { const r = this.rest(), f = this.b()?.others?.file; return r && r.file === f ? r : null; });

  /** Every amendment the list can show: the approved ones, and the others once loaded; in the file's order (proposers in seat order, then number). */
  readonly all = computed((): AmendmentRow[] => {
    const b = this.b();
    if (!b) return [];
    const rows = [...b.approved.value, ...(this.restRows()?.rows ?? [])];
    const at = new Map(b.groups.value.map((g, i) => [g.key, i]));
    const num = (id: string) => Number(id) || 0;
    return rows.sort((x, y) => (at.get(x.proposer) ?? 999) - (at.get(y.proposer) ?? 999) || num(x.id) - num(y.id) || x.id.localeCompare(y.id));
  });
  readonly shown = computed((): AmendmentRow[] => {
    const q = fold(this.q()), s = this.state(), w = this.who(), t = this.theme();
    return this.all().filter(a =>
      (!s || (a.state ?? '') === s) && (!w || a.proposer === w) && (!t || (a.themes ?? []).includes(t)) &&
      (!q || fold(`${a.number} ${a.about ?? ''} ${a.title ?? ''}`).includes(q)));
  });
  /** Filter options in the file's own words, with how many of the list each has (docs/design.md §7.3). */
  private count(values: string[]): { value: string; count: number }[] {
    const m = new Map<string, number>();
    for (const v of values) m.set(v, (m.get(v) ?? 0) + 1);
    return [...m].map(([value, count]) => ({ value, count })).sort((a, b) => a.value.localeCompare(b.value, 'pt'));
  }
  readonly states = computed(() => this.count(this.all().map(a => a.state ?? '').filter(Boolean)));
  readonly themes = computed(() => this.count(this.all().flatMap(a => a.themes ?? [])));
  /** Proposers in seat order (the table's order), only those with a row in the list. */
  readonly proposers = computed(() => {
    const n = new Map<string, number>();
    for (const a of this.all()) n.set(a.proposer, (n.get(a.proposer) ?? 0) + 1);
    return (this.b()?.groups.value ?? []).filter(g => n.has(g.key)).map(g => ({ value: g.key, label: this.label(g), count: n.get(g.key)! }));
  });

  /** The amendment whose votes are open (one at a time). */
  readonly voteOpen = signal<string | null>(null);
  /** A row opens when the file has its votes (also none, with its state) or its avocation requests. */
  opens(a: AmendmentRow): boolean { return a.votes !== undefined || !!a.requests?.length; }
  hasVotes(b: BudgetAmendments): boolean { return b.approved.value.some(a => a.votes?.length) || !!b.others; }
  /** How many the list holds: the approved ones, plus the others when the file points to them. */
  listCount(b: BudgetAmendments): number { return b.approved.value.length + (b.others?.count ?? 0); }
  /** The state's tone, as every result on the site: approved (in full or in part), rejected, or neither (not voted, still to vote). */
  tone(state: string | null): 'ok' | 'no' | null { return /^Aprovad/i.test(state ?? '') ? 'ok' : /^Rejeitad/i.test(state ?? '') ? 'no' : null; }
  /** A vote's columns, each with its voters in the file's (seat) order; an empty column is left out. */
  cols(v: AmendmentVote) {
    return VOTE_COLS.map(c => ({ ...c, who: v.positions.filter(p => p.vote === c.key) })).filter(c => c.who.length);
  }

  readonly nf = nf;
  readonly date = (iso: string) => ptDate(iso);
  readonly color = partyColor;
  readonly colorRule = PARTY_COLOR_RULE;
  name(code: string): string { return this.file()?.names[code] ?? code; }
  slug(code: string): string | null { return this.parties()?.parties.find(p => p.code === code)?.slug ?? null; }
  label(g: AmendmentGroup): string { return g.kind === 'deputies' ? `Deputados do ${g.parties[0]}` : g.key; }
  labelOf(key: string): string { const g = this.b()?.groups.value.find(x => x.key === key); return g ? this.label(g) : key; }
  /** Everything with no vote: still to vote, withdrawn / not admitted, or a state the rules do not list yet. Rows add up to Propostas. */
  unvoted(c: { notVoted: number; pending: number; other?: number }): number { return c.notVoted + c.pending + (c.other ?? 0); }
  hasDeputies(b: BudgetAmendments): boolean { return b.groups.value.some(g => g.kind === 'deputies'); }

  items(b: BudgetAmendments): ReceiptItem[] {
    const t = b.total.value, rest = this.restRows();
    return [
      { label: `Propostas de alteração, ${b.year}`, value: `${nf(t.proposed)} propostas: ${nf(t.approved)} aprovadas, ${nf(t.partial)} em parte, ${nf(t.rejected)} rejeitadas, ${nf(this.unvoted(t))} não votadas`, src: b.total.src },
      { label: `Por proponente, ${b.year}`, value: b.groups.value.map(g => `${this.label(g)}: ${nf(g.counts.proposed)} (${nf(g.counts.approved)} aprovadas, ${nf(g.counts.partial)} em parte)`).join('; '), src: b.groups.src },
      { label: `Propostas aprovadas, ${b.year}`, value: `${nf(b.approved.value.length)} propostas, cada uma com o seu PDF oficial`, src: b.approved.src },
      ...(rest ? [{ label: `Propostas não aprovadas, ${b.year}`, value: `${nf(rest.rows.length)} propostas (rejeitadas, não votadas ou por votar), cada uma com o seu PDF oficial e os votos publicados`, src: rest.src }] : [])
    ];
  }
}
