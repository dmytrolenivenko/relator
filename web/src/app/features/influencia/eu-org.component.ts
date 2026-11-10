import { Component, computed, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { InfluenceService } from '../../core/influence.service';
import { noIndex, pageTitle } from '../../core/page-title';
import { orgDescription, orgName } from '../../core/seo-text';
import { OrgChipComponent } from '../../core/org-chip.component';
import { CheckedTagComponent } from '../../core/provenance/checked-tag.component';
import { CopyLinkComponent } from '../../shared/copy-link.component';
import { orgLink, orgSite } from './eu-row';
import { euPt, euUrl, moneyText, ptDate } from './influencia.util';

/** "0.75" → "0,75". */
const dec = (n: number): string => n.toLocaleString('pt-PT', { maximumFractionDigits: 2 });

/**
 * One organisation of the EU Transparency Register on its own page (/organizacao/:id): everything it declares, as the register publishes
 * it, in the register's Portuguese for the fixed vocabulary and word for word for what it writes itself. Self-declared by each
 * organisation; the register's id is not a NIF, so nothing here links to Dinheiro.
 */
@Component({
  selector: 'vp-eu-org',
  standalone: true,
  imports: [RouterLink, OrgChipComponent, CheckedTagComponent, CopyLinkComponent],
  template: `
    @if (file(); as f) {
      @if (r(); as r) {
        <header>
          <p class="kick"><a routerLink="/registo-ue">Registo UE</a> › <b>N.º {{ r.id }}</b>@if (r.form) { · {{ r.form }} }</p>
          <h1>{{ r.name }}</h1>
          <p class="chips"><vp-org-chip [category]="r.category" />@if (r.acronym && r.acronym !== r.name) { <span class="acr">{{ r.acronym }}</span> }</p>
        </header>
        @if (r.represents) { <p class="lead">{{ euPt(r.represents) }}</p> }
        @if (facts().length) {
          <dl class="facts">@for (x of facts(); track x.label) { <div><dt>{{ x.label }}</dt><dd>{{ x.value }}</dd></div> }</dl>
        }
        @if (r.interests.length) {
          <section aria-labelledby="h-int">
            <h2 id="h-int">Áreas de interesse <small>{{ r.interests.length }}</small></h2>
            <p class="tags">@for (i of r.interests; track i) { <span>{{ euPt(i) }}</span> }</p>
          </section>
        }
        @if (r.clients.length) {
          <section aria-labelledby="h-cl">
            <h2 id="h-cl">Clientes declarados <small>{{ r.clients.length }}</small></h2>
            <ul class="list">@for (c of r.clients; track $index) { <li>{{ c.name }}@if (money(c.revenue); as m) { <span class="d"> · {{ m }}</span> }@if (c.about) { <span class="d"> · {{ c.about }}</span> }</li> }</ul>
          </section>
        }
        @if (r.intermediaries.length) {
          <section aria-labelledby="h-in">
            <h2 id="h-in">Consultoras contratadas <small>{{ r.intermediaries.length }}</small></h2>
            <ul class="list">@for (c of r.intermediaries; track $index) { <li>{{ c.name }}@if (money(c.cost); as m) { <span class="d"> · {{ m }}</span> }</li> }</ul>
          </section>
        }
        @if (r.grants.length) {
          <section aria-labelledby="h-gr">
            <h2 id="h-gr">Financiamento da UE declarado <small>{{ r.grants.length }}</small></h2>
            <ul class="list">@for (g of r.grants; track $index) { <li>{{ g.from }}@if (money(g.amount); as m) { <span class="d"> · {{ m }}</span> }</li> }</ul>
          </section>
        }
        <p class="acts">
          <a [href]="official()" target="_blank" rel="noopener">Página no registo ↗<span class="sr-only"> (abre noutro separador)</span></a>
          @if (site(); as w) { <a [href]="w" target="_blank" rel="noopener nofollow">Sítio da organização ↗<span class="sr-only"> (abre noutro separador)</span></a> }
          <vp-copy-link [path]="path()" />
        </p>
        <p class="note">Declarado por cada organização e publicado pela Comissão Europeia. Não é uma verificação do Relator.pt.</p>
        <vp-checked [files]="[f]" />
      } @else {
        <h1>Organização não encontrada</h1>
        <p class="note">Não há nenhuma organização com este número no registo publicado. <a routerLink="/registo-ue">Ver o Registo UE</a></p>
      }
    } @else {
      <p class="note" data-loading>A carregar…</p>
    }
  `,
  styles: `
    :host { display: grid; grid-template-columns: minmax(0, 1fr); gap: 22px; }
    h1 { margin: 0; font-size: clamp(28px, 4.6vw, 42px); line-height: 1.1; text-wrap: balance; overflow-wrap: anywhere; }
    h2 { margin: 0 0 8px; font-size: 20px; }
    h2 small { font-size: 14px; font-weight: 500; color: var(--muted); }
    .kick { margin: 0 0 6px; font-size: 13px; color: var(--muted); overflow-wrap: anywhere; }
    .kick b { color: var(--ink); }
    .chips { margin: 10px 0 0; display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; }
    .acr { font-size: 13px; color: var(--muted); }
    .lead { margin: 0; font-size: 16px; line-height: 1.55; max-width: 75ch; }
    .facts { margin: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 12px 24px; padding: 16px; background: var(--band); border-radius: 10px; }
    .facts dt { font-size: 11px; text-transform: uppercase; letter-spacing: .04em; color: var(--muted); }
    .facts dd { margin: 0; font-size: 15px; font-weight: 600; line-height: 1.3; overflow-wrap: anywhere; }
    .tags { margin: 0; display: flex; flex-wrap: wrap; gap: 6px; }
    .tags span { padding: 2px 8px; border-radius: 5px; background: var(--band-2); color: var(--muted); font-size: 13px; }
    .list { list-style: none; margin: 0; padding: 0; }
    .list li { padding: 8px 0; border-bottom: 1px solid var(--line); overflow-wrap: anywhere; }
    .list .d { color: var(--muted); font-size: 13.5px; }
    .acts { margin: 0; display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px 18px; font-size: 14px; font-weight: 600; }
    .note { margin: 0; font-size: 13px; color: var(--muted); }
  `
})
export class EuOrgComponent {
  /** Route param (the register's own id), bound by withComponentInputBinding. */
  readonly id = input.required<string>();

  readonly file = toSignal(inject(InfluenceService).eu$);
  readonly r = computed(() => this.file()?.rows.find(x => x.id === this.id()) ?? null);
  readonly euPt = euPt;
  readonly money = moneyText;
  readonly path = computed(() => orgLink(this.id()).join('/'));
  readonly official = computed(() => euUrl(this.id()));
  readonly site = computed(() => orgSite(this.r()?.web ?? null));

  /** What it declares, only the parts it states. */
  readonly facts = computed(() => {
    const r = this.r();
    if (!r) return [];
    const out: { label: string; value: string }[] = [];
    const add = (label: string, value: string | null | undefined) => { if (value) out.push({ label, value }); };
    add('Custos de representação', moneyText(r.costs));
    add('Receitas anuais', moneyText(r.revenue));
    add('Orçamento total', moneyText(r.budget));
    if (r.people != null) add('Pessoas envolvidas', `${dec(r.people)}${r.fte != null ? ` (equivalente a ${dec(r.fte)} a tempo inteiro)` : ''}`);
    if (r.ep) add('Acessos ao Parlamento Europeu', String(r.ep));
    if (r.year?.from && r.year?.to) add('Ano declarado', `${ptDate(r.year.from)} a ${ptDate(r.year.to)}`);
    add('Inscrita a', r.registered ? ptDate(r.registered) : null);
    add('Atualizada a', r.updated ? ptDate(r.updated) : null);
    return out;
  });

  private readonly title = pageTitle(
    () => this.file() ? (this.r() ? orgName(this.r()!.name) : 'Organização não encontrada') : null,
    () => {
      const r = this.r();
      return r ? orgDescription(r.name) : null;
    }
  );
  private readonly notFound = noIndex(() => !!this.file() && !this.r());
}
