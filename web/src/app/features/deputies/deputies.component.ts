import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ParliamentTabsComponent } from '../parliament/parliament-tabs.component';
import { StatCell, StatStripComponent } from '../../shared/ui/stat-strip.component';
import { Location } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DeputiesService } from '../../core/data/deputies.service';
import { DeputyActivityService } from '../../core/data/deputy-activity.service';
import { ExtraValue, ListedValue } from '../../core/models/deputy-activity.models';
import { rank } from '../../core/util/rank';
import { EndsComponent, EndsPick, lowerLabel } from './ends.component';
import { DeputyCardComponent } from './deputy-card.component';
import { AnswersComponent } from './answers.component';
import { DeputyProfile } from '../../core/models/deputy.models';
import { PartiesFile } from '../../core/models/party.models';
import { PartiesService } from '../../core/data/parties.service';
import { partyColor } from '../../core/site/party-colors';
import { BIO_URL, DEPUTIES_LIST_URL } from '../../core/provenance/party-receipts';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { fold } from '../../core/util/text';
import { ptDate } from '../votes/vote-receipts';
import { CheckedTagComponent } from '../../core/provenance/checked-tag.component';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { FiltersComponent } from '../../shared/filters/filters.component';
import { FilterChange, FilterDef, FilterOrder, FilterValues } from '../../shared/filters/filters.model';
import { LIST_PAGE } from '../../core/site/list-page';
import { MoreComponent } from '../../shared/ui/more.component';
import { OrowComponent, OrowNameComponent } from '../../shared/orow/orow.component';

type Uncounted = NonNullable<PartiesFile['noCurrentStatus']>['deputies'][number];

/**
 * Every current deputy in one alphabetical list, narrowed live by name, party and district (no accordions:
 * everyone is one filter away). The deputies the file gives no current situation for are listed too, marked.
 */
@Component({
  selector: 'vp-deputies',
  standalone: true,
  imports: [MoreComponent, OrowComponent, OrowNameComponent, StatStripComponent, ParliamentTabsComponent, RouterLink, SourceChipComponent, CheckedTagComponent, EndsComponent, DeputyCardComponent, AnswersComponent, FiltersComponent],
  template: `
    <section class="intro">
      <vp-parliament-tabs tab="deputados" />
      @if (file(); as f) {
        <vp-stat-strip [cells]="stripCells()" />
        <vp-checked [files]="checkedFiles()" />
      }
    </section>

    @if (file(); as f) { @if (counts(); as c) { <vp-ends [deputies]="f.deputies" [counts]="c" [search]="query()" (pick)="pickSubset($event)" (chooseDeputy)="openCard($event)" />
    } }

    @if (groups().length) {
      <!-- Where a click on "Os mais ativos" lands: the filter bar and the list. -->
      <span id="lista" class="anchor"></span>
      <!-- The standard filter bar (vp-filters): search, party chips, narrowing, the order, the active filters, the count. -->
      <vp-filters [defs]="filterDefs()" [values]="filterValues()" [order]="filterOrder()" (changed)="onFilter($event)" (cleared)="clear()">
        <p hits class="hits" role="status">
          <b>{{ list().length }}</b> {{ list().length === 1 ? 'deputado' : 'deputados' }}@if (uncountedList().length) {, mais {{ uncountedList().length }} não {{ uncountedList().length === 1 ? 'contado' : 'contados' }}}
          @if (partyGroup(); as g) {
            · <a [routerLink]="['/partido', g.slug]">Página do partido ({{ g.code }}) ›</a>
          }
          @if (subset(); as sub) { · {{ sub.label }} }
        </p>
      </vp-filters>
      @if (hitItems().length) { <p class="strip-src"><vp-src [items]="hitItems()" title="Deputados com estes filtros" /></p> }

      @if (subsetMix().length) {
        <!-- The chosen group by party. -->
        <div class="mix" role="img" [attr.aria-label]="'Por partido: ' + mixLabel()">
          <span class="all-mix">
            @for (m of subsetMix(); track m.code) { <i [style.flex-grow]="m.n" [style.background]="color(m.code)"></i> }
          </span>
          <span class="all-legend">
            @for (m of subsetMix(); track m.code) { <span><i [style.background]="color(m.code)"></i>{{ m.code }} <b>{{ m.n }}</b></span> }
          </span>
        </div>
      }
      <!-- One table: A to Z, or ranked by the count whose title was clicked (or picked in "Os mais ativos"). -->
      @if (list().length) {
        <div class="stats" [style.--n]="cols().length">
          <div class="stats-head">
            <button type="button" class="first" [class.on]="sort() === 'name'" [attr.aria-pressed]="sort() === 'name'" (click)="sort.set('name')">Deputado, de A a Z</button>
            @for (m of cols(); track m.key) {
              <button type="button" [class.on]="sort() === m.key" [attr.aria-pressed]="sort() === m.key" (click)="sort.set(m.key)" [attr.aria-label]="'Ordenar por ' + lower(m.label)">{{ m.short }}</button>
            }
          </div>
          <ol class="orows">
            @for (r of rows().slice(0, limit()); track r.item.id) {
              <!-- The name opens the deputy's page; anywhere else on the row (or its chevron) opens the card under it. -->
              <li vp-orow [open]="rowOpen(r.item.id)" [key]="r.item.id" [label]="r.item.name.value" (toggle)="toggleRow(r.item.id)">
                <div class="grow">
                  <span class="who">
                    @if (sort() !== 'name') { <span class="pos">{{ r.pos ?? '—' }}</span> }
                    <i class="dot" [style.background]="color(r.item.party.value)"></i>
                    <span>
                      <span><vp-orow-name [link]="['/deputado', r.item.id]">{{ r.item.name.value }}</vp-orow-name>@if (leaders().has(r.item.id)) { <span class="tag" title="Líder parlamentar do {{ r.item.party.value }}, segundo a Composição de Órgãos">Líder parlamentar</span> }</span>
                      <span class="meta">{{ r.item.party.value }} · {{ r.item.district.value }}@if (r.item.status.value !== 'Efetivo') { · {{ r.item.status.value }} }</span>
                    </span>
                  </span>
                  @for (m of cols(); track m.key) {
                    <span class="v" [class.on]="sort() === m.key" [class.zero]="value(r.item.id, m.key) === 0" [attr.data-label]="m.short"><span class="sr-only">{{ m.label }}: </span>{{ value(r.item.id, m.key) ?? '—' }}</span>
                  }
                </div>
                @if (rowOpen(r.item.id)) { <div orow-open class="od"><vp-deputy-card [deputy]="r.item" [counts]="counts()!" (close)="toggleRow(r.item.id)" /></div> }
              </li>
            }
          </ol>
        </div>
      }
      @if (moreLeft() > 0) {
        <vp-more [shown]="limit()" [total]="limit() + moreLeft()" [step]="page" (more)="limit.set(limit() + page)" />
      }
      @if (!list().length && !uncountedList().length) {
        <p class="note">Nenhum deputado com estes filtros.</p>
      } @else if (moreLeft() <= 0 && uncountedList().length) {
        <ul class="people">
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
        <p class="note">Não contados: o ficheiro oficial não indica a situação atual destes deputados.</p>
        <p class="strip-src"><vp-src [items]="uncountedItems(uncountedList())" title="Lugares não contados" /></p>
      }
    } @else {
      <p class="note" data-loading>A carregar…</p>
    }

    <!-- Folded, after the list: how each recipient (minister, Câmara…) answered the deputies' questions. Not about the deputies. -->
    <vp-answers />
  `,
  styles: `
    :host { display: grid; gap: 20px; }
    h1 { margin: 0 0 8px; font-size: clamp(30px, 5vw, 48px); font-weight: 600; letter-spacing: -.02em; }
    .intro { display: grid; gap: 10px; }
    .intro h1 { margin: 0; }
    .lede { margin: 0; font-size: 17px; color: var(--muted); max-width: 64ch; }
    .lede strong { color: var(--ink); }
    .note { margin: 0; font-size: 13px; color: var(--muted); }
    .anchor { display: block; scroll-margin-top: calc(var(--header-h, 0px) + 8px); }
    .people i, .dot { width: 8px; height: 8px; border-radius: 50%; flex: none; display: inline-block; }
    /* The party mix of a group picked in "Os mais ativos". */
    .mix { display: grid; gap: 8px; margin: 4px 0 8px; }
    .all-mix { display: flex; gap: 2px; height: 10px; }
    .all-mix i { display: block; min-width: 3px; border-radius: 2px; }
    .all-legend { display: flex; flex-wrap: wrap; gap: 4px 14px; font-size: 13px; color: var(--muted); }
    .all-legend span { display: inline-flex; align-items: center; gap: 5px; }
    .all-legend i { width: 8px; height: 8px; border-radius: 2px; }
    .all-legend b { color: var(--ink); font-weight: 600; }
    /* A to Z with every count: name, then one narrow column per count; the column titles rank by that count. */
    /* Five equal count columns, numbers and titles both right-aligned on the same edge. */
    /* px, not em: the header and the rows have different font sizes, and em would give them different widths. */
    .stats { --cols: minmax(0, 1fr) repeat(var(--n, 6), 96px); }
    .stats-head, .grow { display: grid; grid-template-columns: var(--cols); align-items: center; column-gap: 8px; }
    .stats-head { padding: 0 calc(8px + var(--orow-gutter)) 8px 8px; border-bottom: 1px solid var(--line-strong); font-size: 12px; color: var(--muted); align-items: end; }
    /* Column titles: quiet labels that rank the list on click (green + underline on hover, like every clickable). */
    .stats-head button { width: 100%; font: 600 12px/1.3 var(--sans); color: var(--muted); background: none; border: 0; padding: 4px 0; text-align: right; cursor: pointer; }
    .stats-head button:hover { color: var(--green); text-decoration: underline; text-underline-offset: 3px; }
    .stats-head button.first { text-align: left; }
    /* The column the list is ranked by: green title, numbers in ink. */
    .stats-head button.on { color: var(--green); text-decoration: underline; text-decoration-thickness: 2px; text-underline-offset: 4px; }
    .v.on { font-weight: 700; color: var(--ink); }
    .pos { min-width: 2ch; text-align: right; font-weight: 600; color: var(--muted); }
    /* The row is the shared shell (vp-orow): the whole row opens the card, the name is a link to the deputy's page, the chevron is the shell's. */
    .stats .orows { border-top: 0; }
    .grow { padding: 10px 8px; color: var(--ink); }
    .grow .orow-n { white-space: nowrap; }
    .who { display: flex; align-items: center; gap: 10px; min-width: 0; }
    /* Name over party · district (not the global .meta column). */
    .who > span { display: grid; gap: 1px; min-width: 0; }
    .who .meta { grid-column: auto; }
    .v { text-align: right; font-size: 15px; font-weight: 500; }
    /* Zeros fade, so the counts that exist stand out. */
    .v.zero { color: var(--muted); font-weight: 400; }
    /* Phones: the counts go under the name, each with its title. */
    @media (max-width: 1023px) {
      /* Phones: no row of column titles (each count has its title under the name; "Ordenar por" sorts). */
      .stats-head { display: none; }
      .stats .orows { border-top: 1px solid var(--line-strong); }
      .grow { grid-template-columns: repeat(3, minmax(0, 1fr)); row-gap: 8px; }
      .who { grid-column: 1 / -1; }
      .v { text-align: left; font-size: 14px; }
      .v::before { content: attr(data-label); display: block; font-size: 12px; font-weight: 400; color: var(--muted); }
    }
    /* Phones: just the name, party · district and the chevron (the shell's); ranked by a count, only that count, on the right. */
    @media (max-width: 560px) {
      .stats .orows { border-top: 0; }
      .grow { grid-template-columns: minmax(0, 1fr) auto; column-gap: 12px; padding: 12px 0; }
      .who { grid-column: auto; }
      .grow .v:not(.on) { display: none; }
      .grow .v.on { text-align: right; }
      .grow .v.on::before { display: none; } /* "Ordenar por" above already says which count it is */
      .who .pos { display: none; }
      /* The leader tag drops under the name when there is no room, instead of running into the number. */
      .who .tag { display: inline-block; margin: 2px 0 0 6px; }
      .grow .orow-n { font-size: 16px; }
    }
    /* Everyone, compact rows: dot, name, party · district. */
    .people { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(min(260px, 100%), 1fr)); gap: 0 24px; }
    .people a { display: grid; grid-template-columns: auto 1fr; align-items: center; column-gap: 10px; padding: 9px 4px; border-bottom: 1px solid var(--line); color: var(--ink); text-decoration: none; }
    .people a:hover .name { color: var(--green); text-decoration: underline; }
    .people i { grid-row: span 2; }
    .name { font-weight: 600; font-size: 14px; }
    .meta { grid-column: 2; font-size: 13px; color: var(--muted); }
    .uncounted .name { color: var(--muted); }
    /* The group leaders: a small label, the same one on every leader's row. */
    .tag { margin-left: 6px; padding: 1px 6px; border: 1px solid var(--line-strong); border-radius: 4px; font-size: 12px; font-weight: 600; color: var(--muted); text-transform: uppercase; letter-spacing: .04em; vertical-align: 1px; white-space: nowrap; }
  `
})
export class DeputiesComponent {
  readonly file = toSignal(inject(DeputiesService).file$);
  private readonly parties = toSignal(inject(PartiesService).file$);

  readonly deputiesListUrl = DEPUTIES_LIST_URL;
  readonly bioUrl = BIO_URL;
  readonly color = partyColor;
  readonly lower = lowerLabel;
  /** Deputies with status exactly "Efetivo": the ones "Os mais ativos" counts. */
  /** The two key numbers under the title. */
  readonly stripCells = computed((): StatCell[] => {
    const f = this.file();
    if (!f) return [];
    const ef = this.efetivos();
    return [
      { n: String(f.deputies.length), label: `Deputados na legislatura ${f.legislature}`, term: { t: 'Deputado', word: 'Deputados' },
        info: 'Os deputados com situação atual "Efetivo…" no ficheiro oficial. Procura pelo nome ou filtra por partido e círculo eleitoral; cada nome abre a página do deputado.' },
      { n: String(ef), label: 'Deputados efetivos',
        info: `Os deputados com situação "Efetivo" no ficheiro oficial. Os outros ${f.deputies.length - ef} são "Efetivo Temporário" ou "Efetivo Definitivo": substituem outro deputado. "Os mais ativos" conta só os efetivos, porque um substituto pode ter estado poucas semanas.` }
    ];
  });
  readonly efetivos = computed(() => (this.file()?.deputies ?? []).filter(d => d.status.value === 'Efetivo').length);
  readonly checkedFiles = computed(() => [this.file(), this.parties(), this.counts()]);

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

  /** "Ordenar por": by name (the default), or ranked by one count of each deputy's activity (deputados/counts.json). */
  readonly counts = toSignal(inject(DeputyActivityService).counts$);
  readonly sorts: { key: 'name' | ListedValue; label: string }[] = [
    { key: 'name', label: 'Nome' },
    { key: 'speeches', label: 'Intervenções em plenário' },
    { key: 'questions', label: 'Perguntas e requerimentos' },
    { key: 'initiatives', label: 'Iniciativas' },
    { key: 'approved', label: 'Iniciativas aprovadas' },
    { key: 'rapporteur', label: 'Relatórios' },
    { key: 'dissent', label: 'Votos diferentes do partido' },
    { key: 'hearings', label: 'Audições e audiências' },
    { key: 'trips', label: 'Deslocações' },
    { key: 'youth', label: 'Parlamento dos Jovens' }
  ];
  readonly sort = signal<'name' | ListedValue>('name');
  readonly sortLabel = computed(() => this.sorts.find(s => s.key === this.sort())!.label);
  readonly sortSrc = computed(() => { const k = this.sort(); return k === 'name' ? null : (this.isExtra(k) ? this.counts()?.extraSrc?.[k] : this.counts()?.src[k]) ?? null; });
  /** One receipt for the count line (docs/design.md §7.8): the party's seats and the chosen order. */
  readonly hitItems = computed((): ReceiptItem[] => {
    const g = this.partyGroup(), s = this.sortSrc(), items: ReceiptItem[] = [];
    if (g) items.push({ label: `Deputados de ${g.code}`, value: String(g.deputies.length), src: g.seatsSrc, verifyUrl: this.deputiesListUrl });
    if (s) items.push({ label: `Ordenado por: ${this.sortLabel()}`, value: '—', src: s });
    return items;
  });

  /** A deputy's value in one column: a count, or initiatives approved (counts.json extra). */
  value(id: string, k: ListedValue): number | null {
    const c = this.counts();
    return (this.isExtra(k) ? c?.extra?.[id]?.[k] : c?.counts?.[id]?.[k]) ?? null;
  }
  private isExtra(k: ListedValue): k is ExtraValue {
    return ['approved', 'speakingDays', 'answerDays', 'tripDays', 'youth'].includes(k);
  }

  /** The table's columns: the fixed ones, plus the ranked value when it is not one of them (so it is always visible). */
  readonly cols = computed(() => {
    const k = this.sort();
    if (k === 'name' || this.statCols.some(c => c.key === k)) return this.statCols;
    const label = this.sortLabel();
    return [...this.statCols, { key: k, label, short: label }];
  });

  /** The filtered list, highest count first; ties keep alphabetical order. A deputy missing from the file: "—", last. */
  readonly ranked = computed(() => {
    const k = this.sort();
    if (k === 'name' || !this.counts()) return [];
    const rows = rank(this.list(), d => this.value(d.id, k));
    return rows;
  });

  /** The three filters; empty = everyone. */
  readonly query = signal('');
  readonly party = signal('');
  readonly district = signal('');
  /** More filters: the deputy's situation (effective, replacing…) and having at least one of an activity (from counts.json). */
  readonly status = signal('');
  readonly active = signal<'' | ListedValue>('');
  readonly statuses = computed(() => [...new Set((this.file()?.deputies ?? []).map(d => d.status.value))].sort((a, b) => a.localeCompare(b, 'pt')));

  /** A set of deputies chosen in "Os mais ativos" (e.g. the ones with zero): no control of its own, cleared by Limpar filtros. */
  readonly subset = signal<{ label: string; ids: Set<string> } | null>(null);
  readonly filtered = computed(() => !!(this.query().trim() || this.party() || this.district() || this.status() || this.active() || this.subset()));
  readonly partyGroup = computed(() => this.groups().find(g => g.code === this.party()) ?? null);
  /** Rows shown: the site's list size (5 on a phone, 10 on a PC), as many more per "Ver mais"; back to it whenever the list changes. */
  readonly page = LIST_PAGE;
  readonly limit = signal(this.page);
  private readonly resetLimit = effect(() => {
    this.list();
    this.sort();
    untracked(() => this.limit.set(this.page));
  });
  /** The table's rows: A to Z (no position), or ranked by the chosen count (ties share a position). */
  readonly rows = computed(() => this.sort() === 'name' ? this.list().map(item => ({ item, pos: null as number | null })) : this.ranked());
  readonly moreLeft = computed(() => this.rows().length - this.limit());

  /** The columns of the A-to-Z list: every count, short titles. */
  readonly statCols: { key: ListedValue; label: string; short: string }[] = [
    { key: 'speeches', label: 'Intervenções em plenário', short: 'Intervenções em plenário' },
    { key: 'questions', label: 'Perguntas e requerimentos', short: 'Perguntas e requerimentos' },
    { key: 'initiatives', label: 'Iniciativas', short: 'Iniciativas' },
    { key: 'approved', label: 'Iniciativas aprovadas', short: 'Iniciativas aprovadas' },
    { key: 'rapporteur', label: 'Relatórios', short: 'Relatórios' },
    { key: 'dissent', label: 'Votos diferentes do partido', short: 'Votos diferentes do partido' }
  ];

  /** Every district in the file, alphabetical. */
  readonly districts = computed(() => [...new Set((this.file()?.deputies ?? []).map(d => d.district.value))].sort((a, b) => a.localeCompare(b, 'pt')));

  private matches(name: string, party: string | null, district: string): boolean {
    const q = fold(this.query().trim());
    return (!q || fold(name).includes(q) || fold(district).includes(q))
      && (!this.party() || party === this.party())
      && (!this.district() || district === this.district());
  }

  readonly list = computed(() => (this.file()?.deputies ?? [])
    .filter(d => this.matches(d.name.value, d.party.value, d.district.value) && (!this.status() || d.status.value === this.status()) && (!this.active() || (this.value(d.id, this.active() as ListedValue) ?? 0) > 0) && (!this.subset() || this.subset()!.ids.has(d.id)))
    .sort((a, b) => a.name.value.localeCompare(b.name.value, 'pt')));
  /** The deputies picked in "Os mais ativos", counted by party, most first. */
  readonly subsetMix = computed(() => {
    if (!this.subset()) return [];
    const by = new Map<string, number>();
    for (const d of this.list()) by.set(d.party.value, (by.get(d.party.value) ?? 0) + 1);
    return [...by].map(([code, n]) => ({ code, n })).sort((a, b) => b.n - a.n || a.code.localeCompare(b.code, 'pt'));
  });
  readonly mixLabel = computed(() => this.subsetMix().map(m => `${m.code} ${m.n}`).join(', '));
  readonly uncountedList = computed(() => (this.parties()?.noCurrentStatus?.deputies ?? [])
    .filter(x => !this.subset() && !this.status() && !this.active() && this.matches(x.name, x.party, x.district))
    .sort((a, b) => a.name.localeCompare(b.name, 'pt')));

  /** The filters of the list (vp-filters): the page keeps the state, the bar draws it. Parties: a chip each, with the party's colour. */
  readonly filterDefs = computed((): FilterDef[] => {
    const g = 'O deputado';
    const defs: FilterDef[] = [
      { kind: 'search', key: 'query', label: 'Procurar deputado', placeholder: 'Procurar pelo nome' },
      { kind: 'chips', key: 'party', label: 'Partido', options: [{ value: '', label: 'Todos' }, ...this.groups().map(x => ({ value: x.code, label: x.code, count: x.deputies.length, color: partyColor(x.code) }))] },
      { kind: 'select', key: 'district', label: 'Círculo eleitoral', primary: true, group: g, options: [{ value: '', label: 'Todos os círculos' }, ...this.districts().map(c => ({ value: c, label: c }))] },
      { kind: 'select', key: 'status', label: 'Situação', primary: true, group: g, options: [{ value: '', label: 'Todas as situações' }, ...this.statuses().map(x => ({ value: x, label: x }))] }
    ];
    if (this.counts()) defs.push({ kind: 'select', key: 'active', label: 'Atividade', group: g, options: [{ value: '', label: 'Qualquer atividade' }, ...this.statCols.map(c => ({ value: c.key, label: 'Com ' + c.label.toLowerCase() }))] });
    // The site's theme filter, switched off: nothing official links a deputy to a subject (docs/design.md §6.6).
    defs.push({ kind: 'theme', key: 'tema', label: 'Tema', off: true, group: g }, { kind: 'tag', key: 'subset', label: 'Conjunto' });
    return defs;
  });
  readonly filterValues = computed((): FilterValues => ({
    query: this.query(), party: this.party(), district: this.district(), status: this.status(), active: this.active(), sort: this.sort(), subset: this.subset()?.label ?? ''
  }));
  readonly filterOrder = computed((): FilterOrder => ({ kind: 'select', key: 'sort', label: 'Ordenar por', default: 'name', options: this.sorts.map(s => ({ value: s.key, label: s.label })) }));
  onFilter(c: FilterChange): void {
    switch (c.key) {
      case 'query': this.query.set(c.value); break;
      case 'party': this.party.set(c.value === this.party() ? '' : c.value); break; // the chosen party's chip again shows every party
      case 'district': this.district.set(c.value); break;
      case 'status': this.status.set(c.value); break;
      case 'active': this.active.set(c.value as '' | ListedValue); break;
      case 'sort': this.sort.set(c.value as 'name' | ListedValue); break;
      case 'subset': this.subset.set(null); break;
    }
  }
  clear(): void {
    this.query.set('');
    this.party.set('');
    this.district.set('');
    this.status.set('');
    this.active.set('');
    this.sort.set('name');
    this.subset.set(null);
  }

  /** The open card, under its row in the list (an accordion: one at a time); ?deputado=<id>, so the link can be shared. */
  // Kept here, not in the router: a navigation scrolls to the top (scrollPositionRestoration), so the URL is only rewritten.
  private readonly location = inject(Location);
  private readonly cardId = signal<string | null>(inject(ActivatedRoute).snapshot.queryParamMap.get('deputado'));
  readonly card = computed(() => {
    const id = this.cardId();
    return id ? this.file()?.deputies.find(d => d.id === id) ?? null : null;
  });
  rowOpen(id: string): boolean {
    return this.card()?.id === id;
  }

  /** A click on a row: its card opens under it (closing any other); a second click closes it. */
  toggleRow(id: string): void {
    this.setCard(this.rowOpen(id) ? null : id);
  }

  /** A click on one bar (or a shared link): the list is searched for that deputy and their row opens. */
  openCard(id: string): void {
    const d = this.file()?.deputies.find(x => x.id === id);
    if (!d) return;
    this.clear();
    this.query.set(d.name.value);
    this.setCard(id);
    this.scrollToList();
  }

  private setCard(id: string | null): void {
    this.cardId.set(id);
    const [path, hash] = this.location.path(true).split('#');
    const url = new URL(path, 'http://x');
    if (id) url.searchParams.set('deputado', id); else url.searchParams.delete('deputado');
    this.location.replaceState(url.pathname + url.search + (hash ? '#' + hash : ''));
  }

  /** A shared ?deputado= link: search for that deputy once the file is in, so the open row is on screen. */
  // Only a link that came with the page: a card opened later by a click must not filter the list.
  private handledLink = !this.cardId();
  private readonly openLink = effect(() => {
    const d = this.card();
    if (!d || this.handledLink) return;
    this.handledLink = true;
    untracked(() => { this.clear(); this.query.set(d.name.value); });
    this.scrollToList();
  });

  /** The open card follows the list: a filter that hides its deputy (or an unknown id) closes it and clears the address. */
  private readonly dropCard = effect(() => {
    const id = this.cardId();
    if (!id || !this.file()) return;
    if (!this.list().some(d => d.id === id)) untracked(() => this.setCard(null));
  }, { allowSignalWrites: true });

  pickSubset(p: EndsPick): void {
    this.clear();
    this.subset.set({ label: p.label, ids: p.ids });
    this.sort.set(p.metric);
    this.scrollToList();
  }

  private scrollToList(): void {
    setTimeout(() => document.getElementById('lista')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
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
      untracked(() => { this.party.set(g.code); this.scrollToList(); });
    }, { allowSignalWrites: true });
  }
}
