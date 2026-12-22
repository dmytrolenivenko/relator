import { SectionHeadComponent } from '../../shared/ui/section-head.component';
import { Component, computed, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { InfluenceService } from '../../core/data/influence.service';
import { noIndex, pageTitle } from '../../core/site/page-title';
import { orgDescription, orgName } from '../../core/site/seo-text';
import { OrgChipComponent } from '../../core/ui/org-chip.component';
import { CheckedTagComponent } from '../../core/provenance/checked-tag.component';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { L3HeadComponent, L3Out } from '../../shared/l3/l3-head.component';
import { StatCell, StatStripComponent } from '../../shared/ui/stat-strip.component';
import { L3PageComponent } from '../../shared/l3/l3-page.component';
import { L3Link, L3RelatedComponent } from '../../shared/l3/l3-related.component';
import { orgLink, orgSite } from './eu-row';
import { decUpTo as dec } from '../../core/format';
import { euPt, euUrl, moneyShort, moneyText, ptDate } from './influencia.util';

/** Key facts in the strip, at most (the same four as every L3); the rest of what it declares sits in «Também declarado». */
const STRIP = 4;

/**
 * One organisation of the EU Transparency Register on its own page (/organizacao/:id; L3, docs/design.md §7.9): the L3 head and
 * key facts, what it represents, its clients (a subject every client shares is said once), consultancies, EU grants, the other
 * numbers it declares, its areas of interest (each opens the register's list on it), and «Ligado a». The register's Portuguese for
 * the fixed vocabulary, word for word for what it writes itself. Self-declared by each organisation; the register's id is not a NIF,
 * so nothing here links to Finanças.
 */
@Component({
  selector: 'vp-eu-org',
  standalone: true,
  imports: [SectionHeadComponent, RouterLink, OrgChipComponent, CheckedTagComponent, L3HeadComponent, StatStripComponent, L3PageComponent, L3RelatedComponent],
  template: `
    @if (file(); as f) {
      @if (r(); as r) {
        <vp-l3-page>
          <ng-container top>
            <vp-l3-head [trail]="{ label: 'Registo UE', link: '/registo-ue' }" [kind]="'N.º ' + r.id" [meta]="[r.form]"
              [title]="r.name" [out]="out()" [path]="path()" [src]="headItems()" srcTitle="Registo de Transparência da UE">
              <ng-container chips>
                <vp-org-chip [category]="r.category" />
                @if (r.acronym && r.acronym !== r.name) { <span>{{ r.acronym }}</span> }
                @if (r.registered) { <span>Inscrita desde {{ r.registered.slice(0, 4) }}</span> }
              </ng-container>
            </vp-l3-head>
            <vp-stat-strip [cells]="facts().strip" />
          </ng-container>

          @if (r.represents) {
            <section aria-labelledby="h-rep">
              <vp-section-head id="h-rep" title="O que representa" />
              <p class="lead">{{ euPt(r.represents) }}</p>
            </section>
          }
          @if (r.clients.length) {
            <section aria-labelledby="h-cl">
              <vp-section-head id="h-cl" title="Clientes declarados" [note]="r.clients.length" />
              <ul class="list">
                @for (c of r.clients; track $index) {
                  <li><span class="n">{{ c.name }}</span>@if (money(c.revenue); as m) { <span class="m">{{ m }}</span> }@if (c.about && !sharedAbout()) { <span class="d">{{ c.about }}</span> }</li>
                }
              </ul>
              @if (sharedAbout(); as a) { <p class="note">{{ r.clients.length === 2 ? 'Os dois' : 'Todos os ' + r.clients.length }} com o mesmo assunto declarado: {{ a }}</p> }
            </section>
          }
          @if (r.intermediaries.length) {
            <section aria-labelledby="h-in">
              <vp-section-head id="h-in" title="Consultoras contratadas" [note]="r.intermediaries.length" />
              <ul class="list">@for (c of r.intermediaries; track $index) { <li><span class="n">{{ c.name }}</span>@if (money(c.cost); as m) { <span class="m">{{ m }}</span> }</li> }</ul>
            </section>
          }
          @if (r.grants.length) {
            <section aria-labelledby="h-gr">
              <vp-section-head id="h-gr" title="Financiamento da UE declarado" [note]="r.grants.length" />
              <ul class="list">@for (g of r.grants; track $index) { <li><span class="n">{{ g.from }}</span>@if (money(g.amount); as m) { <span class="m">{{ m }}</span> }</li> }</ul>
            </section>
          }
          @if (facts().rest.length) {
            <section aria-labelledby="h-num">
              <vp-section-head id="h-num" title="Também declarado" />
              <dl class="kv">@for (x of facts().rest; track x.label) { <div><dt>{{ x.label }}</dt><dd>{{ x.n }}@if (x.sub) { <small>{{ x.sub }}</small> }</dd></div> }</dl>
            </section>
          }
          @if (r.interests.length) {
            <section aria-labelledby="h-int">
              <vp-section-head id="h-int" title="Áreas de interesse" [note]="r.interests.length" />
              <p class="tags">@for (i of r.interests; track i) { <a routerLink="/registo-ue" [queryParams]="{ interesse: i }">{{ euPt(i) }}</a> }</p>
            </section>
          }
          <vp-l3-related [links]="related()" />
          <p class="note">Declarado por cada organização e publicado pela Comissão Europeia. Não é uma verificação do Relator.pt.</p>
          <vp-checked [files]="[f]" />
        </vp-l3-page>
      } @else {
        <h1>Organização não encontrada</h1>
        <p class="note">Não há nenhuma organização com este número no registo publicado. <a routerLink="/registo-ue">Ver o Registo UE</a></p>
      }
    } @else {
      <p class="note" data-loading>A carregar…</p>
    }
  `,
  styles: `
    :host { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; }
    h1 { margin: 0; font-size: clamp(28px, 4.6vw, 42px); line-height: 1.1; overflow-wrap: anywhere; }
    .lead { margin: 14px 0 0; font-size: 16px; line-height: 1.55; max-width: 75ch; }
    .list { list-style: none; margin: 10px 0 0; padding: 0; border-top: 1px solid var(--line); }
    .list li { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 14px; padding: 9px 0; border-bottom: 1px solid var(--line); overflow-wrap: anywhere; }
    .list .n { font-weight: 600; }
    .list .m { font-size: 14px; color: var(--muted); font-variant-numeric: tabular-nums; }
    .list .d { flex-basis: 100%; font-size: 14px; color: var(--muted); }
    .kv { margin: 10px 0 0; display: grid; border-top: 1px solid var(--line); }
    .kv > div { display: grid; grid-template-columns: minmax(0, 220px) minmax(0, 1fr); gap: 4px 16px; padding: 9px 0; border-bottom: 1px solid var(--line); }
    .kv dt { font-size: 14px; color: var(--muted); }
    .kv dd { margin: 0; font-weight: 600; overflow-wrap: anywhere; }
    .kv dd small { display: block; font-weight: 400; font-size: 13px; color: var(--muted); }
    @media (max-width: 560px) { .kv > div { grid-template-columns: minmax(0, 1fr); } }
    .tags { margin: 12px 0 0; display: flex; flex-wrap: wrap; gap: 6px; }
    .tags a { padding: 3px 9px; border: 1px solid var(--line-strong); border-radius: 5px; background: var(--surface); color: var(--ink); font-size: 13px; text-decoration: none; transition: border-color .15s, box-shadow .15s; }
    .tags a:hover, .tags a:focus-visible { border-color: var(--green); box-shadow: var(--hover-ring); }
    .note { margin: 8px 0 0; font-size: 13px; color: var(--muted); }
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

  /** The head's one «Fontes»: this organisation's entry in the register file. */
  readonly headItems = computed((): ReceiptItem[] => {
    const f = this.file(), r = this.r();
    return f && r ? [{ label: 'Organização no registo', value: `${r.name} (N.º ${r.id})`, src: f.src, verifyUrl: euUrl(this.id()) }] : [];
  });

  readonly out = computed((): L3Out[] => {
    const w = orgSite(this.r()?.web ?? null);
    return [{ label: 'Página no registo', href: euUrl(this.id()) }, ...(w ? [{ label: 'Sítio da organização', href: w, nofollow: true }] : [])];
  });

  /** The subject when every client declares the same one (said once under the list instead of on each line). */
  readonly sharedAbout = computed(() => {
    const cs = this.r()?.clients ?? [];
    const a = cs[0]?.about;
    return cs.length > 1 && a && cs.every(c => c.about === a) ? a : null;
  });

  /** What it declares, only the parts it states: the first four in the strip, the rest in a list. */
  readonly facts = computed((): { strip: StatCell[]; rest: StatCell[] } => {
    const r = this.r();
    if (!r) return { strip: [], rest: [] };
    const out: StatCell[] = [];
    const add = (label: string, value: string | null | undefined, sub: string | null = null) => { if (value) out.push({ label, n: value, sub, text: true }); };
    add('Custos de representação', moneyShort(r.costs), 'por ano');
    add('Receitas anuais', moneyShort(r.revenue));
    add('Orçamento total', moneyShort(r.budget));
    if (r.people != null) add('Pessoas envolvidas', dec(r.people), r.fte != null ? `${dec(r.fte)} a tempo inteiro` : null);
    if (r.ep) add('Acessos ao Parlamento Europeu', String(r.ep));
    if (r.year?.from && r.year?.to) add('Ano declarado', r.year.from.slice(0, 4) === r.year.to.slice(0, 4) ? r.year.from.slice(0, 4) : `${r.year.from.slice(0, 4)}–${r.year.to.slice(0, 4)}`, `${ptDate(r.year.from)} a ${ptDate(r.year.to)}`);
    add('Atualizada a', r.updated ? ptDate(r.updated) : null, r.registered ? `inscrita a ${ptDate(r.registered)}` : null);
    return { strip: out.slice(0, STRIP), rest: out.slice(STRIP) };
  });

  readonly related = computed((): L3Link[] => {
    const r = this.r();
    if (!r) return [];
    const n = (this.file()?.rows ?? []).filter(x => x.category === r.category && x.id !== r.id).length;
    return [
      ...(r.category && n ? [{ kicker: 'Registo UE', title: `${n} ${n === 1 ? 'outra' : 'outras'} da mesma categoria`, sub: euPt(r.category), link: '/registo-ue', query: { categoria: r.category } }] : []),
      { kicker: 'Lei do lobby', title: 'O que vem aí', sub: 'Como Portugal pode registar quem faz lobby', link: '/lei-do-lobby' }
    ];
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
