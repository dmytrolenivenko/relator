import { Component, computed, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { of, switchMap } from 'rxjs';
import { Router, RouterLink } from '@angular/router';
import { DerivedService } from '../../core/derived.service';
import { InfoComponent } from '../../core/info.component';
import { RevealDirective } from '../../shared/reveal.directive';
import { FLOW_REST, FlowComponent, FlowLink, FlowNode, FlowPick } from '../../shared/viz/flow.component';
import { nf } from '../barometro/barometro.util';
import { eurS, shortName } from './fin-format';
import { NO_THEME_FILTER, ThemeFilter, matchesMinistry, themeFilterOn } from '../../core/themes';

/** How many of a buyer's sellers are drawn; the rest of its money goes to one grey node. */
const SELLERS_SHOWN = 2;

/**
 * Quem compra e a quem paga (top of Contratos): the year's biggest buyers as one card, each with the sellers it paid most. Only the
 * named buyers are drawn and the total at the left is theirs (the card says how much of all contracts that is): the thousands of
 * small buyers would be a grey block three quarters of the chart. A buyer's own rest, and the sellers it does not show, stay
 * whole as a grey node. Ordered by amount only (R16). On a phone the diagram is hidden and the same answer is a list.
 */
@Component({
  selector: 'vp-contracts-flow',
  standalone: true,
  imports: [RouterLink, FlowComponent, InfoComponent, RevealDirective],
  template: `
    @if (d(); as d) {
      <section class="sec" aria-labelledby="h-flow">
        <div class="section-head">
          <h2 id="h-flow">Quem compra e a quem paga <small>{{ d.year }}</small></h2>
          <vp-info label="Sobre este desenho">Os {{ d.n }} organismos que mais assinaram em {{ d.year }} e, de cada um, os {{ d.sellersShown }} fornecedores que mais receberam dele. Somam {{ d.held }}, {{ d.share }}% dos {{ d.all }} de todos os contratos públicos; os outros {{ d.otherBuyers }} compradores ficam fora do desenho para não o esmagarem. O cinzento é o resto de cada comprador. Clica num nome para abrir a sua página.</vp-info>
        </div>
        <vp-flow [left]="d.left" [middle]="d.middle" [right]="d.right" [links]="d.links" [leftRoom]="170" [inline]="true" [height]="d.height"
                 leftCaption="" middleCaption="Quem compra" rightCaption="A quem paga" [label]="'Os ' + d.n + ' maiores compradores de ' + d.year + ' e a quem pagaram'" (pick)="open($event)" />
        <p class="flow-note">Os {{ d.n }} maiores compradores somam <b>{{ d.held }}</b>, {{ d.share }}% dos {{ d.all }} assinados em {{ d.year }}.</p>
        <!-- Phone: the buyers as rows, a buyer's biggest seller under it. -->
        <ul class="fl-list" [class.all]="all()" vpReveal>
          @for (r of d.rows; track r.key) {
            <li>
              @if (r.link) { <a [routerLink]="r.link"><span>{{ r.label }}</span><b>{{ r.text }}</b></a> } @else { <span class="row"><span>{{ r.label }}</span><b>{{ r.text }}</b></span> }
              @if (r.sub) { <span class="sub">→ {{ r.sub }}</span> }
            </li>
          }
        </ul>
        @if (d.rows.length > 5) { <button type="button" class="fl-more" [attr.aria-expanded]="all()" (click)="all.set(!all())">{{ all() ? 'Ver menos' : 'Ver os ' + d.rows.length }}</button> }
      </section>
    }
  `,
  styles: `
    :host { display: block; }
    .flow-note { margin: 8px 0 0; color: var(--muted); font-size: 13px; } .flow-note b { color: var(--ink); font-weight: 600; }
    .fl-list { display: none; list-style: none; margin: 0; padding: 0; }
    @media (max-width: 640px) {
      .fl-list { display: block; }
      .flow-note { display: none; }
      .fl-list li { border-bottom: 1px solid var(--line); }
      .fl-list a, .fl-list .row { display: flex; justify-content: space-between; gap: 12px; min-height: 44px; align-items: center; font-size: 15px; color: var(--ink); text-decoration: none; }
      .fl-list a span { color: var(--green); min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .fl-list b { font-weight: 600; white-space: nowrap; }
      .fl-list .sub { display: block; padding: 0 0 8px 14px; color: var(--muted); font-size: 13.5px; }
    }
    .fl-more { display: none; }
    /* Phone: five buyers (the rest behind one button), each name on two lines at most rather than cut, its biggest seller one muted line. */
    @media (max-width: 560px) {
      .fl-list:not(.all) li:nth-child(n + 6) { display: none; }
      .fl-list a, .fl-list .row { align-items: flex-start; min-height: 0; padding: 12px 0 2px; font-size: 16px; }
      .fl-list a span, .fl-list .row span { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; white-space: normal; line-height: 1.3; font-weight: 600; }
      .fl-list .sub { padding: 0 0 12px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; font-size: 13px; }
      .fl-more { display: block; justify-self: start; min-height: 44px; text-align: left; padding: 0; font: 600 14px var(--sans); color: var(--green); background: none; border: 0; cursor: pointer; }
    }
  `
})
export class ContractsFlowComponent {
  private readonly router = inject(Router);
  /** Phone: the whole list of buyers, not only the first five. */
  readonly all = signal(false);
  private readonly derived = inject(DerivedService);
  private readonly file = toSignal(this.derived.categorias$);
  /**
   * The page's theme filter (docs/design.md §6.6), passed by Ministérios: only the buyers in it are drawn, as on Orçamento. A
   * buyer passes through its NIF's ministry (tutelas.json, SIOE), loaded only under a theme.
   */
  readonly theme = input<ThemeFilter>(NO_THEME_FILTER);
  private readonly tutelas = toSignal(toObservable(computed(() => themeFilterOn(this.theme()))).pipe(switchMap(on => on ? this.derived.tutelas$ : of(null))));
  private readonly passes = computed(() => {
    const f = this.theme(), t = this.tutelas();
    if (!themeFilterOn(f)) return (_: string) => true;
    const ok = (t?.ministries ?? []).map(m => matchesMinistry(m.name, f));
    return (nif: string) => { const i = t?.buyers[nif]; return i !== undefined && !!ok[i]; };
  });

  readonly d = computed(() => {
    const flow = this.file()?.flow;
    if (!flow?.buyers.length || !(flow.euros > 0)) return null;
    const mid: FlowNode[] = [], right = new Map<string, FlowNode>(), links: FlowLink[] = [], rows: { key: string; label: string; text: string; sub: string; link?: unknown[] }[] = [];
    let held = 0, otherSellers = 0;
    // Under a theme only its buyers, and the sellers they paid.
    const pass = this.passes(), buyers = flow.buyers.filter(b => pass(b.nif));
    if (!buyers.length) return null;
    for (const b of buyers) {
      const key = 'b' + b.nif, name = shortName(b.name);
      held += b.euros;
      mid.push({ key, label: name, value: b.euros, text: eurS(b.euros) });
      links.push({ l: 'total', r: key, value: b.euros, title: `${name}: ${eurS(b.euros)}` });
      const sellers = b.sellers.slice(0, SELLERS_SHOWN), restV = b.euros - sellers.reduce((t, s) => t + s.euros, 0);
      for (const s of sellers) {
        const k = 's' + s.nif, n = right.get(k);
        if (n) { n.value += s.euros; n.text = eurS(n.value); }
        else right.set(k, { key: k, label: shortName(s.name), value: s.euros, text: eurS(s.euros) });
        links.push({ l: key, r: k, value: s.euros, title: `${name} → ${shortName(s.name)}: ${eurS(s.euros)}` });
      }
      if (restV > 0) { links.push({ l: key, r: '#rest', value: restV, color: 'rgb(185,192,187)' }); otherSellers += restV; }
      rows.push({ key, label: name, text: eurS(b.euros), link: b.linked ? ['/entidade', b.nif] : undefined,
        sub: sellers[0] ? `${shortName(sellers[0].name)} ${eurS(sellers[0].euros)}` : '' });
    }
    const sellers = [...right.values()].sort((a, b) => b.value - a.value);
    if (otherSellers > 0) sellers.push({ key: '#rest', label: 'Outros fornecedores', value: otherSellers, text: eurS(otherSellers), color: FLOW_REST });
    const n = buyers.length;
    return {
      year: flow.year, n, sellersShown: SELLERS_SHOWN, held: eurS(held), all: eurS(flow.euros), share: Math.round(100 * held / flow.euros),
      otherBuyers: nf(flow.others.count),
      left: [{ key: 'total', label: `Os ${n} maiores`, value: held, text: eurS(held) }] as FlowNode[], middle: mid, right: sellers, links, rows,
      height: Math.max(360, 46 * Math.max(n, sellers.length))
    };
  });

  /** A buyer or a seller opens its page when it has one; the total opens nothing. */
  open(p: FlowPick): void {
    if (p.key === 'total') return;
    // The grey rest is every other seller of these buyers: the list of all of them is Entidades.
    if (p.key === '#rest') { void this.router.navigate(['/entidades']); return; }
    const nif = p.key.slice(1), flow = this.file()?.flow;
    const party = flow?.buyers.find(b => b.nif === nif) ?? flow?.buyers.flatMap(b => b.sellers).find(s => s.nif === nif);
    if (party?.linked) void this.router.navigate(['/entidade', nif]);
  }
}
