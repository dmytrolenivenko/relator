import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { InfoComponent } from '../../core/info.component';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DeputiesService } from '../../core/deputies.service';
import { TermComponent } from '../../core/glossary/term.component';
import { DeputyProfile } from '../../core/models/deputy.models';
import { PartiesFile } from '../../core/models/party.models';
import { PartiesService } from '../../core/parties.service';
import { partyColor } from '../../core/party-colors';
import { BIO_URL, DEPUTIES_LIST_URL } from '../../core/provenance/party-receipts';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { fold } from '../../core/text';
import { ptDate } from '../votes/vote-receipts';
import { CheckedTagComponent } from '../../core/provenance/checked-tag.component';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';

type Uncounted = NonNullable<PartiesFile['noCurrentStatus']>['deputies'][number];

/**
 * Every current deputy in one alphabetical list, narrowed live by name, party and district (no accordions:
 * everyone is one filter away). The deputies the file gives no current situation for are listed too, marked.
 */
@Component({
  selector: 'vp-deputies',
  standalone: true,
  imports: [InfoComponent, RouterLink, SourceChipComponent, TermComponent, CheckedTagComponent],
  template: `
    <section class="intro">
      <h1>Deputados</h1>
      @if (file(); as f) {
        <p class="lede"><strong>{{ f.deputies.length }}</strong>{{ " " }}<vp-term t="Deputado">deputados</vp-term> na legislatura {{ f.legislature }}
          <vp-info label="Sobre esta lista">Os deputados com situação atual "Efetivo…" no ficheiro oficial.
            Procura pelo nome ou filtra por partido e círculo eleitoral; cada nome abre a página do deputado.</vp-info></p>
        <vp-checked [files]="checkedFiles()" />
      }
    </section>

    @if (groups().length) {
      <!-- Pinned under the site header while the list scrolls. -->
      <div class="filters">
        <div class="row">
          <label class="search"><span class="sr-only">Procurar deputado</span>
            <input type="search" [value]="query()" (input)="query.set($any($event.target).value)" placeholder="Procurar pelo nome" autocomplete="off">
          </label>
          <label class="district"><span class="sr-only">Círculo eleitoral</span>
            <select [value]="district()" (change)="district.set($any($event.target).value)">
              <option value="">Todos os círculos</option>
              @for (c of districts(); track c) { <option [value]="c">{{ c }}</option> }
            </select>
          </label>
        </div>
        <div class="chips" role="group" aria-label="Partido">
          <button type="button" [class.on]="!party()" [attr.aria-pressed]="!party()" (click)="party.set('')">Todos</button>
          @for (g of groups(); track g.code) {
            <button type="button" [class.on]="party() === g.code" [attr.aria-pressed]="party() === g.code" (click)="party.set(party() === g.code ? '' : g.code)" [title]="g.name">
              <i [style.background]="color(g.code)"></i>{{ g.code }} <b>{{ g.deputies.length }}</b>
            </button>
          }
        </div>
      </div>

      <p class="hits" role="status">
        <b>{{ list().length }}</b> {{ list().length === 1 ? 'deputado' : 'deputados' }}@if (uncountedList().length) {, mais {{ uncountedList().length }} não {{ uncountedList().length === 1 ? 'contado' : 'contados' }}}
        @if (partyGroup(); as g) {
          <vp-src [src]="g.seatsSrc" [label]="'Deputados de ' + g.code" [value]="g.deputies.length" [verifyUrl]="deputiesListUrl" />
          · <a [routerLink]="['/partido', g.slug]">Página do partido ({{ g.code }}) ›</a>
        }
        @if (filtered()) { · <button type="button" class="clear" (click)="clear()">Limpar filtros</button> }
      </p>

      @if (list().length || uncountedList().length) {
        <ul class="people">
          @for (d of list(); track d.id) {
            <li>
              <a [routerLink]="['/deputado', d.id]">
                <i [style.background]="color(d.party.value)"></i>
                <span class="name">{{ d.name.value }}@if (leaders().has(d.id)) { <span class="tag" title="Líder parlamentar do {{ d.party.value }}, segundo a Composição de Órgãos">Líder parlamentar</span> }</span>
                <span class="meta">{{ d.party.value }} · {{ d.district.value }}@if (d.status.value !== 'Efetivo') { · {{ d.status.value }} }</span>
              </a>
            </li>
          }
          @for (x of uncountedList(); track x.id) {
            <li class="uncounted">
              <a [href]="bioUrl + x.id" target="_blank" rel="noopener">
                <i [style.background]="color(x.party ?? '')"></i>
                <span class="name">{{ x.name }} ↗</span>
                <span class="meta">{{ x.party ?? 'sem partido no ficheiro' }} · {{ x.district }} · não contado</span>
              </a>
            </li>
          }
        </ul>
        @if (uncountedList().length) {
          <p class="note">Não contados: o ficheiro oficial não indica a situação atual destes deputados.
            <vp-src [items]="uncountedItems(uncountedList())" title="Lugares não contados" /></p>
        }
      } @else {
        <p class="note">Nenhum deputado com estes filtros.</p>
      }
    } @else {
      <p class="note" data-loading>A carregar…</p>
    }
  `,
  styles: `
    :host { display: grid; gap: 20px; }
    h1 { margin: 0 0 8px; font-size: clamp(30px, 5vw, 48px); font-weight: 600; letter-spacing: -.02em; }
    .intro { display: grid; gap: 10px; }
    .intro h1 { margin: 0; }
    .lede { margin: 0; font-size: 17px; color: var(--muted); max-width: 64ch; }
    .lede strong { color: var(--ink); }
    .note { margin: 0; font-size: 13px; color: var(--muted); }
    /* The filter bar stays under the site header while the list scrolls. */
    .filters { position: sticky; top: var(--header-h, 0px); z-index: 2; display: grid; gap: 10px; padding: 12px 0; background: var(--bg, #fff); border-bottom: 1px solid var(--line); }
    .row { display: flex; flex-wrap: wrap; gap: 8px; }
    .search { flex: 1 1 260px; max-width: 480px; }
    .district { flex: 0 1 240px; }
    input, select { width: 100%; }
    .chips { display: flex; flex-wrap: wrap; gap: 6px; }
    .chips button { display: inline-flex; align-items: center; gap: 6px; min-height: 34px; font: 600 13px var(--sans); padding: 4px 11px; border: 1px solid var(--line-strong); border-radius: 6px; background: var(--surface); color: var(--ink); cursor: pointer; }
    .chips button:hover { border-color: var(--green); box-shadow: var(--hover-ring); }
    .chips button.on { background: var(--green-soft); border-color: var(--green); color: var(--green); }
    .chips i, .people i { width: 8px; height: 8px; border-radius: 50%; flex: none; display: inline-block; }
    .chips b { font-weight: 400; color: var(--muted); font-variant-numeric: tabular-nums; }
    /* Same count line as /iniciativas and /votacoes. */
    .hits { margin: 0; display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 8px; font-size: 14px; color: var(--muted); }
    .hits b { color: var(--ink); font-size: 18px; font-weight: 600; }
    .clear { font: inherit; color: var(--green); background: none; border: 0; padding: 0; text-decoration: underline; cursor: pointer; }
    /* Everyone, compact rows: dot, name, party · district. */
    .people { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(min(260px, 100%), 1fr)); gap: 0 24px; }
    .people a { display: grid; grid-template-columns: auto 1fr; align-items: center; column-gap: 10px; padding: 9px 4px; border-bottom: 1px solid var(--line); color: var(--ink); text-decoration: none; }
    .people a:hover .name { color: var(--green); text-decoration: underline; }
    .people i { grid-row: span 2; }
    .name { font-weight: 600; font-size: 14px; }
    .meta { grid-column: 2; font-size: 12.5px; color: var(--muted); }
    .uncounted .name { color: var(--muted); }
    /* The group leaders: a small label, the same one on every leader's row. */
    .tag { margin-left: 6px; padding: 1px 6px; border: 1px solid var(--line-strong); border-radius: 4px; font-size: 11px; font-weight: 600; color: var(--muted); text-transform: uppercase; letter-spacing: .04em; vertical-align: 1px; white-space: nowrap; }
  `
})
export class DeputiesComponent {
  readonly file = toSignal(inject(DeputiesService).file$);
  private readonly parties = toSignal(inject(PartiesService).file$);

  readonly deputiesListUrl = DEPUTIES_LIST_URL;
  readonly bioUrl = BIO_URL;
  readonly color = partyColor;
  readonly checkedFiles = computed(() => [this.file(), this.parties()]);

  /** Parties in the home page's order (parties.json), each with its deputies (deputies.json) and the ones not counted. */
  readonly groups = computed(() => {
    const deputies = this.file()?.deputies ?? [];
    const parties = this.parties()?.parties ?? [];
    if (!deputies.length || !parties.length) return [];
    const byParty = new Map<string, DeputyProfile[]>();
    for (const d of deputies) byParty.set(d.party.value, [...(byParty.get(d.party.value) ?? []), d]);
    const uncounted = new Map<string, Uncounted[]>();
    for (const x of this.parties()?.noCurrentStatus?.deputies ?? []) {
      if (x.party) uncounted.set(x.party, [...(uncounted.get(x.party) ?? []), x]);
    }
    return parties.filter(p => byParty.has(p.code) || uncounted.has(p.code)).map(p => ({
      code: p.code, slug: p.slug, name: p.name.value, seatsSrc: p.seats.src,
      deputies: byParty.get(p.code) ?? [], uncounted: uncounted.get(p.code) ?? []
    }));
  });

  /** The parliamentary leaders' ids (parties.json leaderId: the leader of each group, from Composição de Órgãos). */
  readonly leaders = computed(() => new Set((this.parties()?.parties ?? []).map(p => p.leaderId).filter((id): id is string => !!id)));

  /** The three filters; empty = everyone. */
  readonly query = signal('');
  readonly party = signal('');
  readonly district = signal('');
  readonly filtered = computed(() => !!(this.query().trim() || this.party() || this.district()));
  readonly partyGroup = computed(() => this.groups().find(g => g.code === this.party()) ?? null);

  /** Every district in the file, alphabetical. */
  readonly districts = computed(() => [...new Set((this.file()?.deputies ?? []).map(d => d.district.value))].sort((a, b) => a.localeCompare(b, 'pt')));

  private matches(name: string, party: string | null, district: string): boolean {
    const q = fold(this.query().trim());
    return (!q || fold(name).includes(q) || fold(district).includes(q))
      && (!this.party() || party === this.party())
      && (!this.district() || district === this.district());
  }

  readonly list = computed(() => (this.file()?.deputies ?? [])
    .filter(d => this.matches(d.name.value, d.party.value, d.district.value))
    .sort((a, b) => a.name.value.localeCompare(b.name.value, 'pt')));
  readonly uncountedList = computed(() => (this.parties()?.noCurrentStatus?.deputies ?? [])
    .filter(x => this.matches(x.name, x.party, x.district))
    .sort((a, b) => a.name.localeCompare(b.name, 'pt')));

  clear(): void {
    this.query.set('');
    this.party.set('');
    this.district.set('');
  }

  /** Each deputy not counted, as the file has them. */
  uncountedItems(list: Uncounted[]): ReceiptItem[] {
    const src = this.parties()?.noCurrentStatus?.src;
    return src ? list.map(x => ({
      label: `Não contado: ${x.name}`,
      value: `${x.party ?? 'sem partido no ficheiro'} · ${x.district}\nÚltima situação registada: ${x.lastStatus ?? 'a fonte não indica'}, até ${ptDate(x.lastEnd)}`,
      src, verifyUrl: BIO_URL + x.id
    })) : [];
  }

  /** /deputados#ps (a link from the party page): the list filtered to that party. */
  private readonly fragment = toSignal(inject(ActivatedRoute).fragment);
  private handledFragment: string | null = null;

  constructor() {
    effect(() => {
      const slug = this.fragment();
      const g = this.groups().find(x => x.slug === slug);
      if (!slug || slug === this.handledFragment || !g) return;
      this.handledFragment = slug;
      untracked(() => this.party.set(g.code));
    }, { allowSignalWrites: true });
  }
}
