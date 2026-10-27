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

        <table class="am">
          <thead><tr>
            <th scope="col">Quem propôs</th><th scope="col">Propostas</th><th scope="col">Aprovadas</th><th scope="col">Em parte</th>
            <th scope="col">Rejeitadas</th><th scope="col">{{ anyPending(b) ? 'Por votar' : 'Não votadas' }}</th>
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
                <td>{{ nf(anyPending(b) ? g.counts.pending : g.counts.notVoted) }}</td>
              </tr>
            }
          </tbody>
        </table>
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
                <select [value]="who()" (change)="who.set($any($event.target).value)">
                  <option value="">Todos</option>
                  @for (g of withApproved(b); track g.key) { <option [value]="g.key">{{ label(g) }}</option> }
                </select>
              </label>
              <ul class="items">
                @for (a of shown(); track a.id) {
                  <li>
                    <span class="item-meta"><b>Proposta {{ a.number }}</b><span>{{ labelOf(a.proposer) }}</span>@if (a.date) { <span>{{ date(a.date) }}</span> }</span>
                    <span>@if (a.about) { {{ a.about }}: } {{ a.title }}</span>
                    <span class="item-line"><span class="result ok">{{ a.state }}</span>
                      @if (a.pdf) { <a [href]="a.pdf" target="_blank" rel="noopener">Texto oficial (PDF) ↗<span class="sr-only"> (página oficial, abre noutro separador)</span></a> }</span>
                  </li>
                }
              </ul>
            </div>
          }
        }
      </section>
    }
  `,
  styles: `
    section { display: grid; gap: var(--gap); align-content: start; min-width: 0; }
    .am { width: 100%; border-collapse: collapse; font-size: 15px; }
    .am th, .am td { padding: 8px 6px; border-bottom: 1px solid var(--line); text-align: right; }
    .am thead th { font-size: 12.5px; font-weight: 600; color: var(--muted); vertical-align: bottom; }
    .am th[scope="row"], .am thead th:first-child { text-align: left; padding-left: 0; }
    .who { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 4px; }
    .dep { font-size: 12.5px; font-weight: 400; color: var(--muted); }
    .panel { display: grid; gap: 12px; }
    .filter { display: grid; gap: 4px; max-width: 280px; font-size: 13px; color: var(--muted); }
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
  hasDeputies(b: BudgetAmendments): boolean { return b.groups.value.some(g => g.kind === 'deputies'); }
  withApproved(b: BudgetAmendments): AmendmentGroup[] { return b.groups.value.filter(g => g.counts.approved + g.counts.partial > 0); }

  items(b: BudgetAmendments): ReceiptItem[] {
    const t = b.total.value;
    return [
      { label: `Propostas de alteração, ${b.year}`, value: `${nf(t.proposed)} propostas: ${nf(t.approved)} aprovadas, ${nf(t.partial)} em parte, ${nf(t.rejected)} rejeitadas, ${nf(t.notVoted)} não votadas${t.pending ? `, ${nf(t.pending)} por votar` : ''}`, src: b.total.src },
      { label: `Por proponente, ${b.year}`, value: b.groups.value.map(g => `${this.label(g)}: ${nf(g.counts.proposed)} (${nf(g.counts.approved)} aprovadas, ${nf(g.counts.partial)} em parte)`).join('; '), src: b.groups.src },
      { label: `Propostas aprovadas, ${b.year}`, value: `${nf(b.approved.value.length)} propostas, cada uma com o seu PDF oficial`, src: b.approved.src }
    ];
  }
}
