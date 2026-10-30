import { Component, computed, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { AmendmentsService } from '../../core/amendments.service';
import { AmendmentGroup, BudgetAmendments } from '../../core/models/amendments.models';
import { PartiesService } from '../../core/parties.service';
import { InfoComponent } from '../../core/info.component';
import { PARTY_COLOR_RULE, partyColor } from '../../core/party-colors';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { ptDate } from '../votes/vote-receipts';
import { LIST_PAGE } from '../../core/list-page';

/** "2 193": the site's grouping (pt-PT leaves four digits ungrouped). */
const nf = (n: number) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');

/**
 * D1.1, a section of /orcamento: the State Budget amendments each group proposed and what happened to them (counts only,
 * docs/produto.md §2 rule 5's exception). Seat order, never a ranking. No euros: Parliament's file has no amount field, so
 * each approved amendment links to its official PDF instead. Shown only for a budget year the file has.
 */
@Component({
  selector: 'vp-budget-amendments',
  standalone: true,
  imports: [RouterLink, SourceChipComponent, InfoComponent],
  template: `
    @if (b(); as b) {
      <section aria-labelledby="alteracoes">
        <div class="section-head">
          <h2 id="alteracoes">Propostas de alteração <small>{{ b.year }}</small></h2>
          <vp-src [items]="items(b)" [title]="'Propostas de alteração ao Orçamento de ' + b.year" />
        </div>
        <p class="section-note">O que cada partido propôs mudar no Orçamento, e o que foi aprovado. Pela ordem dos lugares no Parlamento: não é uma classificação.
          <vp-info label="Sobre as propostas">Cada proposta conta uma vez, pelo estado que o Parlamento lhe dá. Uma proposta conjunta conta na linha conjunta.
            O ficheiro do Parlamento não indica o valor em euros de cada proposta: está no texto de cada uma, no PDF oficial. {{ colorRule }}</vp-info></p>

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

        @if (b.approved.value.length) {
          <div>
            <button type="button" class="more" [attr.aria-expanded]="open()" (click)="open.set(!open())">
              {{ open() ? 'Fechar a lista' : 'Ver as ' + nf(b.approved.value.length) + ' aprovadas, no todo ou em parte' }}
            </button>
          </div>
          @if (open()) {
            <div class="panel">
              <label class="filter">Quem propôs
                <select [value]="who()" (change)="who.set($any($event.target).value); limit.set(PAGE)">
                  <option value="">Todos</option>
                  @for (g of withApproved(b); track g.key) { <option [value]="g.key">{{ label(g) }}</option> }
                </select>
              </label>
              <ul class="items">
                @for (a of shown().slice(0, limit()); track a.id) {
                  <li>
                    <span class="item-meta"><b>Proposta {{ a.number }}</b><span>{{ labelOf(a.proposer) }}</span>@if (a.date) { <span>{{ date(a.date) }}</span> }</span>
                    <span class="am-title">@if (a.about) { {{ a.about }}: } {{ a.title }}</span>
                    <span class="item-line"><span class="result ok">{{ a.state }}</span>
                      @if (a.pdf) { <a [href]="a.pdf" target="_blank" rel="noopener"><span class="pdf-l">Texto oficial (PDF) ↗</span><span class="pdf-s">PDF ↗</span><span class="sr-only"> (página oficial, abre noutro separador)</span></a> }</span>
                  </li>
                }
              </ul>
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
    .panel { display: grid; gap: 12px; }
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
      /* The approved list: flush in the fold (no card inside it), the filter full width. */
      .panel { padding: 0; border: 0; background: none; }
      .filter { max-width: none; }
    }
    .filter { display: grid; gap: 4px; max-width: 280px; font-size: 13px; color: var(--muted); }
    .pdf-s { display: none; }
    @media (max-width: 560px) {
      /* The four totals as one line of words: "2 193 propostas  150 aprovadas  20 aprovadas em parte  1 978 rejeitadas". */
      .strip { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 16px; padding: 10px 0; border-bottom: 0; }
      .strip > div { display: flex; flex-direction: row-reverse; align-items: baseline; gap: 5px; padding: 0; border: 0; }
      .strip .strip-n { font-size: 17px; }
      .strip .strip-l { font-size: 14px; text-transform: lowercase; }
      /* An approved amendment: one muted meta line, the title, then its state and the PDF on one row. */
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

  private readonly file = toSignal(inject(AmendmentsService).file$);
  private readonly parties = toSignal(inject(PartiesService).file$);
  readonly b = computed((): BudgetAmendments | null => this.file()?.budgets.find(x => x.year === this.year()) ?? null);

  readonly open = signal(false);
  readonly who = signal('');
  /** The approved proposals: PAGE at first, PAGE more at a time. */
  readonly PAGE = LIST_PAGE;
  readonly limit = signal(LIST_PAGE);
  readonly Math = Math;
  readonly shown = computed(() => {
    const list = this.b()?.approved.value ?? [], w = this.who();
    return w ? list.filter(a => a.proposer === w) : list;
  });

  readonly nf = nf;
  readonly date = (iso: string) => ptDate(iso);
  readonly color = partyColor;
  readonly colorRule = PARTY_COLOR_RULE;
  name(code: string): string { return this.file()?.names[code] ?? code; }
  slug(code: string): string | null { return this.parties()?.parties.find(p => p.code === code)?.slug ?? null; }
  label(g: AmendmentGroup): string { return g.kind === 'deputies' ? `Deputados do ${g.parties[0]}` : g.key; }
  labelOf(key: string): string { const g = this.b()?.groups.value.find(x => x.key === key); return g ? this.label(g) : key; }
  anyPending(b: BudgetAmendments): boolean { return b.total.value.pending > 0; }
  /** Everything with no vote: still to vote, withdrawn / not admitted, or a state the rules do not list yet. Rows add up to Propostas. */
  unvoted(c: { notVoted: number; pending: number; other?: number }): number { return c.notVoted + c.pending + (c.other ?? 0); }
  hasDeputies(b: BudgetAmendments): boolean { return b.groups.value.some(g => g.kind === 'deputies'); }
  withApproved(b: BudgetAmendments): AmendmentGroup[] { return b.groups.value.filter(g => g.counts.approved + g.counts.partial > 0); }

  items(b: BudgetAmendments): ReceiptItem[] {
    const t = b.total.value;
    return [
      { label: `Propostas de alteração, ${b.year}`, value: `${nf(t.proposed)} propostas: ${nf(t.approved)} aprovadas, ${nf(t.partial)} em parte, ${nf(t.rejected)} rejeitadas, ${nf(this.unvoted(t))} não votadas`, src: b.total.src },
      { label: `Por proponente, ${b.year}`, value: b.groups.value.map(g => `${this.label(g)}: ${nf(g.counts.proposed)} (${nf(g.counts.approved)} aprovadas, ${nf(g.counts.partial)} em parte)`).join('; '), src: b.groups.src },
      { label: `Propostas aprovadas, ${b.year}`, value: `${nf(b.approved.value.length)} propostas, cada uma com o seu PDF oficial`, src: b.approved.src }
    ];
  }
}
