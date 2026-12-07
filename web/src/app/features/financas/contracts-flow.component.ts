import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { DerivedService } from '../../core/data/derived.service';
import { InfoComponent } from '../../core/ui/info.component';
import { RevealDirective } from '../../shared/reveal.directive';
import { FLOW_REST, FlowComponent, FlowLink, FlowNode, FlowPick } from '../../shared/viz/flow.component';
import { eurS, shortName } from './fin-format';
import { CategoryFlow, CategoryFlowBuyer } from '../../core/models/derived.models';
import { NO_THEME_FILTER, ThemeFilter, matchesMinistry, themeFilterOn } from '../../core/site/themes';
import { Ministry } from '../../core/models/derived.models';

/** A phone row: a buyer, its money, and its biggest seller as a share of it. */
interface BuyerRow { key: string; name: string; link: unknown[] | null; text: string; pct: number; top: number; meta: string }
/** A share as a whole percent, "<1%" rather than a "0%" that reads as none. */
const pct = (a: number, b: number): string => { const p = 100 * a / b; return p > 0 && p < 1 ? '<1%' : `${Math.round(p)}%`; };

/** The phone's rows: each buyer with its money and its biggest seller as a share of it (a split bar), by amount only (R16). */
function buyerRows(buyers: CategoryFlowBuyer[]): BuyerRow[] {
  const max = Math.max(1, ...buyers.map(b => b.euros));
  return buyers.map(b => {
    const top = b.sellers[0];
    return { key: b.nif, name: flowName(b.name), link: b.linked ? ['/entidade', b.nif] : null, text: eurS(b.euros), pct: 100 * b.euros / max,
      top: top && b.euros > 0 ? Math.min(100, 100 * top.euros / b.euros) : 0, meta: top && b.euros > 0 ? `${pct(top.euros, b.euros)} para ${shortName(top.name)}` : '' };
  });
}

/**
 * The diagram's three stages: how many buyers are drawn, and how many sellers of each; «Mostrar mais» goes one stage on, the last
 * one offers «Mostrar menos». A buyer's money to the sellers not drawn goes to one grey node. The file holds enough buyers and
 * sellers for the last stage (FLOW_BUYERS, FLOW_SELLERS in tools/lib/categorias.mjs).
 */
const STAGES = [{ buyers: 10, sellers: 2 }, { buyers: 20, sellers: 3 }, { buyers: 30, sellers: 3 }];

/** A buyer label the flow would cut at 32 characters ("…"): the names that run longer, said the way the body itself says them. */
const FLOW_SHORT: [RegExp, string][] = [[/^Instituto Português de Oncologia d[aeo]s? /i, 'IPO '], [/^Centro Hospitalar /i, 'CH '], [/^Administração Regional de Saúde /i, 'ARS ']];
const flowName = (n: string): string => {
  let t = shortName(n);
  for (const [re, by] of FLOW_SHORT) t = t.replace(re, by);
  // "Instituto Português de Oncologia do Porto Francisco Gentil" → "IPO Porto Francisco Gentil"; a dash's acronym ("EEM - Empresa…") alone.
  if (t.length > 32) { const head = n.split(/ [–-] /)[0]; if (/^[A-Z0-9]{2,6}$/.test(head)) t = head; }
  return t;
};

/**
 * Quem contrata com quem (top of Contratos › Ministérios): the year's biggest buyers OF THE MINISTRIES (the tile above them) as one
 * card, each with the sellers it contracted most with. Only buyers whose NIF depends on a ministry of the chosen government (SIOE,
 * tutelas.json) are drawn, and their share is of the tile's own total, so the chart and the tile speak of the same money (QA audit
 * 30-10: it used to be a share of every buyer's contracts, a different total). The small buyers would be a grey block three
 * quarters of the chart. A buyer's own rest, and the sellers it does not show, stay
 * whole as a grey node. Two columns, buyers → sellers (user, 10 Nov 2026: a total column in front put the buyer names over the
 * crossing ribbons; the total is the note under the chart). «Mostrar mais» opens the next of three stages (STAGES): more buyers,
 * and more sellers of each; the last stage turns it into «Mostrar menos». Ordered by amount only (R16). On a phone the diagram is hidden: what it shows that no list on the page
 * does is said as up to three facts (`facts`), each worked out from the same file, each opening the body it names.
 */
@Component({
  selector: 'vp-contracts-flow',
  standalone: true,
  imports: [RouterLink, FlowComponent, InfoComponent, RevealDirective],
  template: `
    @if (d(); as d) {
      <section class="sec" aria-labelledby="h-flow">
        <div class="section-head">
          <h2 id="h-flow">Quem contrata com quem <small>{{ d.year }}</small><vp-info label="Sobre este desenho">Os {{ d.n }} organismos {{ scope() }} que mais assinaram em {{ d.year }}, entre os maiores compradores do país, e, de cada um, os {{ d.sellersShown }} fornecedores com quem mais contratou. Somam {{ d.held }}, {{ d.share }}% dos {{ d.all }} {{ scope() }}. O cinzento é o resto de cada comprador. «Mostrar mais» junta mais compradores e mais fornecedores de cada um. Valores ao assinar o contrato, não pagamentos. Clica num nome para abrir a sua página.</vp-info></h2>
        </div>
        <vp-flow [left]="d.left" [right]="d.right" [links]="d.links" [leftRoom]="170" [inline]="true" [height]="d.height"
                 leftCaption="Quem compra" rightCaption="Com quem contrata" [label]="'Os ' + d.n + ' maiores compradores ' + scope() + ' em ' + d.year + ' e com quem contrataram'" (pick)="open($event)" />
        <div class="fl-foot">
          <p class="flow-note">{{ d.n }} compradores: <b>{{ d.held }}</b>, {{ d.share }}% do total</p>
          @if (d.next; as nx) {
            <button type="button" class="more" (click)="stage.set(stage() + 1)">Mostrar mais<span>{{ nx.buyers }} compradores, {{ nx.sellers }} fornecedores de cada</span></button>
          } @else if (stage() > 0) {
            <button type="button" class="more" (click)="stage.set(0)">Mostrar menos</button>
          }
        </div>
        <!-- Phone: the diagram as the site's ranked rows (docs/design.md §7.3): buyer, its money, a bar split into its biggest seller and the rest, that seller's share as the one meta fact. -->
        <div class="fl-phone">
          <ul class="wk-legend"><li><i></i>Maior fornecedor</li><li><i class="no"></i>Os outros</li></ul>
          <ol class="fl-rows" vpReveal>
            @for (r of (rowsAll() ? d.rows : d.rows.slice(0, 5)); track r.key) {
              <li class="mrow">
                <span class="rank-who">
                  @if (r.link) { <a class="name" [routerLink]="r.link">{{ r.name }}</a> } @else { <b class="name">{{ r.name }}</b> }
                  <span class="rank-meta">{{ r.meta }}</span>
                </span>
                <span class="vs-bar" aria-hidden="true"><i class="split" [style.width.%]="r.pct"><b class="ok" [style.width.%]="r.top"></b><b class="no" [style.width.%]="100 - r.top"></b></i></span>
                <span class="rank-value">{{ r.text }}</span>
              </li>
            }
          </ol>
          @if (d.rows.length > 5) { <button type="button" class="fl-more" (click)="rowsAll.set(!rowsAll())">{{ rowsAll() ? 'Mostrar só 5' : 'Ver os ' + d.rows.length }}</button> }
        </div>
        <a class="fl-all" routerLink="/entidades">Todos os compradores e fornecedores<span aria-hidden="true">›</span></a>
      </section>
    }
  `,
  styles: `
    :host { display: block; }
    .fl-foot { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 10px 20px; margin-top: 8px; }
    .flow-note { margin: 0; color: var(--muted); font-size: 13px; } .flow-note b { color: var(--ink); font-weight: 600; }
    .fl-phone, .fl-all { display: none; }
    /* Phone: the same row as Contratos › Ministérios: name and its one meta fact, the bar, the value. */
    @media (max-width: 640px) {
      .fl-foot { margin-top: 12px; }
      .fl-foot .more { display: none; }
      .fl-phone { display: grid; gap: 10px; }
      .fl-rows { list-style: none; margin: 0; padding: 0; border-top: 1px solid var(--line-strong); }
      .mrow { display: grid; grid-template-columns: minmax(0, 1fr) auto; grid-template-areas: "who value" "bar bar"; gap: 4px 14px; align-items: center; padding: 12px 0; border-bottom: 1px solid var(--line); font-size: 15px; }
      .mrow .rank-who { display: block; }
      .mrow .rank-meta { display: block; margin-top: 1px; }
      .mrow .rank-value { font-size: 17px; align-self: start; }
      .mrow > .vs-bar { grid-area: bar; height: 6px; background: none; }
      .name { font-weight: 600; color: var(--ink); text-decoration: none; }
      a.name { color: var(--green); }
      .split { position: absolute; inset: 0 auto 0 0; display: flex; overflow: hidden; border-radius: 3px; background: var(--none); }
      .split > b { display: block; height: 100%; flex: none; }
      .split > b.ok { background: var(--amount); }
      .split > b.no { background: var(--none); }
      .fl-more { justify-self: start; padding: 4px 0; border: 0; background: none; font: 600 14px var(--sans); color: var(--green); text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
      .fl-all { display: flex; justify-content: space-between; align-items: center; min-height: 48px; font: 600 15px var(--sans); color: var(--green); text-decoration: none; }
    }
  `
})
export class ContractsFlowComponent {
  private readonly router = inject(Router);
  private readonly derived = inject(DerivedService);
  private readonly file = toSignal(this.derived.categorias$);
  /** The stage drawn (STAGES), one more per «Mostrar mais». */
  readonly stage = signal(0);
  /** Phone: the first five buyers, or all of the first stage. */
  readonly rowsAll = signal(false);
  /** Another government or theme draws other buyers: back to the first stage. */
  private readonly resetOnScope = effect(() => { this.passes(); untracked(() => this.stage.set(0)); });
  /**
   * The page's theme filter (docs/design.md §6.6), passed by Ministérios: only the buyers in it are drawn, as on Orçamento. A
   * buyer passes through its NIF's ministry (tutelas.json, SIOE), loaded only under a theme.
   */
  readonly theme = input<ThemeFilter>(NO_THEME_FILTER);
  /** The government the tile counts (Ministérios' ?governo=), its total (the tile's number) and its words ("dos ministérios"). */
  readonly region = input<Ministry['region']>('republica');
  readonly total = input(0);
  /** The year of that total: the flow comes from another file, and a share of one year's money over another's is no share. 0 = not checked. */
  readonly year = input(0);
  readonly scope = input('dos ministérios');
  private readonly tutelas = toSignal(this.derived.tutelas$);
  /** A buyer passes when its NIF depends on a ministry of the chosen government (SIOE) and, under a theme, of the theme. */
  private readonly passes = computed(() => {
    const f = this.theme(), t = this.tutelas(), r = this.region();
    const ok = (t?.ministries ?? []).map(m => m.region === r && (!themeFilterOn(f) || matchesMinistry(m.name, f)));
    return (nif: string) => { const i = t?.buyers[nif]; return i !== undefined && !!ok[i]; };
  });

  readonly d = computed(() => {
    const flow = this.file()?.flow, total = this.total();
    if (!flow?.buyers.length || !(total > 0) || !this.tutelas()) return null;
    if (this.year() && flow.year !== this.year()) return null;
    const left: FlowNode[] = [], right = new Map<string, FlowNode>(), links: FlowLink[] = [];
    let held = 0, otherSellers = 0;
    // Under a theme only its buyers, and the sellers they paid.
    const pass = this.passes(), all = flow.buyers.filter(b => pass(b.nif));
    if (!all.length) return null;
    // Buyers can never hold more than the tile's total; if they do, the two files disagree and a share would be nonsense.
    if (all.reduce((t, b) => t + b.euros, 0) > total * 1.001) return null;
    // A stage that would add nothing (a theme with few buyers, a file with few sellers) is not offered.
    const most = Math.max(0, ...all.map(b => b.sellers.length));
    const adds = (a: typeof STAGES[number], b: typeof STAGES[number]) =>
      Math.min(b.buyers, all.length) > Math.min(a.buyers, all.length) || Math.min(b.sellers, most) > Math.min(a.sellers, most);
    const st = STAGES[Math.min(this.stage(), STAGES.length - 1)], nx = STAGES[this.stage() + 1];
    const buyers = all.slice(0, st.buyers);
    for (const b of buyers) {
      const key = 'b' + b.nif, name = flowName(b.name);
      held += b.euros;
      left.push({ key, label: name, value: b.euros, text: eurS(b.euros) });
      const sellers = b.sellers.slice(0, st.sellers), restV = b.euros - sellers.reduce((t, s) => t + s.euros, 0);
      for (const s of sellers) {
        const k = 's' + s.nif, n = right.get(k);
        if (n) { n.value += s.euros; n.text = eurS(n.value); }
        else right.set(k, { key: k, label: shortName(s.name), value: s.euros, text: eurS(s.euros) });
        links.push({ l: key, r: k, value: s.euros, title: `${name} → ${shortName(s.name)}: ${eurS(s.euros)}` });
      }
      if (restV > 0) { links.push({ l: key, r: '#rest', value: restV, color: FLOW_REST }); otherSellers += restV; }
    }
    const sellers = [...right.values()].sort((a, b) => b.value - a.value);
    if (otherSellers > 0) sellers.push({ key: '#rest', label: 'Outros fornecedores', value: otherSellers, text: eurS(otherSellers), color: FLOW_REST });
    const n = buyers.length;
    return {
      year: flow.year, n, sellersShown: st.sellers, held: eurS(held), all: eurS(total), share: Math.round(100 * held / total),
      next: nx && adds(st, nx) ? { buyers: Math.min(nx.buyers, all.length), sellers: nx.sellers } : null,
      left, right: sellers, links,
      // The phone draws the first stage's buyers as ranked rows (no diagram, no stage button).
      rows: buyerRows(all.slice(0, STAGES[0].buyers)),
      height: Math.max(360, 46 * Math.max(n, sellers.length))
    };
  });

  /** A buyer or a seller opens its page when it has one. */
  open(p: FlowPick): void {
    // The grey rest is every other seller of these buyers: the list of all of them is Entidades.
    if (p.key === '#rest') { void this.router.navigate(['/entidades']); return; }
    const nif = p.key.slice(1), flow = this.file()?.flow;
    const party = flow?.buyers.find(b => b.nif === nif) ?? flow?.buyers.flatMap(b => b.sellers).find(s => s.nif === nif);
    if (party?.linked) void this.router.navigate(['/entidade', nif]);
  }
}
