import { Component, DestroyRef, HostListener, computed, effect, inject, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ParliamentTabsComponent } from '../parliament/parliament-tabs.component';
import { InfoComponent } from '../../core/ui/info.component';
import { Location } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DeputiesService } from '../../core/data/deputies.service';
import { DeputyActivityService } from '../../core/data/deputy-activity.service';
import { ExtraValue, ListedValue } from '../../core/models/deputy-activity.models';
import { rank } from '../../core/util/rank';
import { EndsComponent, EndsPick, lowerLabel } from './ends.component';
import { DeputyCardComponent } from './deputy-card.component';
import { AnswersComponent } from './answers.component';
import { TermComponent } from '../../core/glossary/term.component';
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
import { PickComponent, PickOption } from '../../shared/pick.component';
import { ThemePickComponent } from '../../shared/theme-pick.component';
import { LIST_PAGE } from '../../core/site/list-page';

type Uncounted = NonNullable<PartiesFile['noCurrentStatus']>['deputies'][number];

/**
 * Every current deputy in one alphabetical list, narrowed live by name, party and district (no accordions:
 * everyone is one filter away). The deputies the file gives no current situation for are listed too, marked.
 */
@Component({
  selector: 'vp-deputies',
  standalone: true,
  imports: [ParliamentTabsComponent, InfoComponent, RouterLink, SourceChipComponent, TermComponent, CheckedTagComponent, EndsComponent, DeputyCardComponent, PickComponent, ThemePickComponent, AnswersComponent],
  template: `
    <section class="intro">
      <vp-parliament-tabs tab="deputados" />
      @if (file(); as f) {
        <!-- The key numbers (.strip, styles.css). -->
        <ul class="strip counts">
          <li>
            <span class="strip-n">{{ f.deputies.length }}
              <vp-info label="Sobre esta lista">Os deputados com situação atual "Efetivo…" no ficheiro oficial.
                Procura pelo nome ou filtra por partido e círculo eleitoral; cada nome abre a página do deputado.</vp-info></span>
            <span class="strip-l"><vp-term t="Deputado">Deputados</vp-term> na legislatura {{ f.legislature }}</span>
          </li>
          <li>
            <span class="strip-n">{{ efetivos() }}
              <vp-info label="Sobre os efetivos">Os deputados com situação "Efetivo" no ficheiro oficial. Os outros {{ f.deputies.length - efetivos() }} são "Efetivo Temporário" ou "Efetivo Definitivo": substituem outro deputado. "Os mais ativos" conta só os efetivos, porque um substituto pode ter estado poucas semanas.</vp-info></span>
            <span class="strip-l">Deputados efetivos</span>
          </li>
        </ul>
        <vp-checked [files]="checkedFiles()" />
      }
    </section>

    @if (file(); as f) { @if (counts(); as c) { <vp-ends [deputies]="f.deputies" [counts]="c" [search]="query()" (pick)="pickSubset($event)" (chooseDeputy)="openCard($event)" />
    } }

    @if (groups().length) {
      <!-- Where a click on "Os mais ativos" lands: the filter bar and the list. -->
      <span id="lista" class="anchor"></span>
      <!-- Pinned under the site header while the list scrolls. -->
      <div class="filters" [class.open]="sheetOpen()">
        <div class="choice parties" role="group" aria-label="Partido">
          <button type="button" [class.on]="!party()" [attr.aria-pressed]="!party()" (click)="party.set('')">Todos</button>
          @for (g of groups(); track g.code) {
            <button type="button" [class.on]="party() === g.code" [attr.aria-pressed]="party() === g.code" (click)="party.set(party() === g.code ? '' : g.code)" [title]="g.name">
              <i [style.background]="color(g.code)"></i>{{ g.code }} <b>{{ g.deputies.length }}</b>
            </button>
          }
          <!-- Right after the last party, where the eye already is. -->
          @if (filtered() || sort() !== 'name') { <button type="button" class="reset" (click)="clear()">Limpar filtros</button> }
        </div>
        <label class="search"><span class="sr-only">Procurar deputado</span>
          <input type="search" [value]="query()" (input)="query.set($any($event.target).value)" placeholder="Procurar pelo nome" autocomplete="off">
        </label>
        <!-- Phones: the search and one "Filtros" button; the button opens a sheet from the bottom (as vp-filter-sheet) with the rest. -->
        <button type="button" class="sheet-btn" [attr.aria-expanded]="sheetOpen()" (click)="setSheet(true)">
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"/><circle cx="16" cy="7" r="2.2" stroke="currentColor" stroke-width="2" fill="none"/><circle cx="10" cy="17" r="2.2" stroke="currentColor" stroke-width="2" fill="none"/></svg>
          Filtros@if (sheetCount()) { <b>{{ sheetCount() }}</b> }
        </button>
        <div class="sheet-back" (click)="setSheet(false)"></div>
        <div class="sheet" role="group" aria-label="Filtros">
        <div class="sheet-head"><b>Filtros</b><button type="button" class="done" (click)="setSheet(false)">Feito</button></div>
        <!-- PC: a button per party (above); phones: the same in a dropdown. -->
        <vp-pick class="party-pick" label="Partido" [options]="partyOptions()" [value]="party()" (pick)="party.set($event)" />
        <label><span class="sr-only">Círculo eleitoral</span>
          <select [value]="district()" (change)="district.set($any($event.target).value)">
            <option value="">Todos os círculos</option>
            @for (c of districts(); track c) { <option [value]="c">{{ c }}</option> }
          </select>
        </label>
        <!-- The site's theme filter, switched off: nothing official links a deputy to a subject (docs/design.md §6.6). -->
        <div class="theme-field"><span class="theme-label">Tema</span><vp-theme-pick [off]="true" /></div>
        <!-- Same choice as the column titles of the table: either one sorts it. -->
        <label><span class="sr-only">Ordenar por</span>
          <select [value]="sort()" (change)="sort.set($any($event.target).value)">
            @for (s of sorts; track s.key) { <option [value]="s.key">Ordenar por {{ lower(s.label) }}</option> }
          </select>
        </label>
        @if (filtered() || sort() !== 'name') { <button type="button" class="reset-phone" (click)="clear(); setSheet(false)">Limpar filtros</button> }
        </div>
      </div>

      <p class="hits" role="status" [hidden]="!filtered() && sort() === 'name'">
        <b>{{ list().length }}</b> {{ list().length === 1 ? 'deputado' : 'deputados' }}@if (uncountedList().length) {, mais {{ uncountedList().length }} não {{ uncountedList().length === 1 ? 'contado' : 'contados' }}}
        @if (partyGroup(); as g) {
          · <a [routerLink]="['/partido', g.slug]">Página do partido ({{ g.code }}) ›</a>
        }
        @if (subset(); as sub) { · {{ sub.label }} }
        @if (hitItems().length) { <vp-src [items]="hitItems()" title="Deputados com estes filtros" /> }
      </p>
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
          <ul>
            @for (r of rows().slice(0, limit()); track r.item.id) {
              <li [class.open]="rowOpen(r.item.id)">
                <!-- The name opens the deputy's page; anywhere else on the row (or "Mais") opens the card under it. -->
                <div class="stats-row" (click)="toggleRow(r.item.id)">
                  <span class="who">
                    @if (sort() !== 'name') { <span class="pos">{{ r.pos ?? '—' }}</span> }
                    <i class="dot" [style.background]="color(r.item.party.value)"></i>
                    <span>
                      <span><a class="name" [routerLink]="['/deputado', r.item.id]" (click)="$event.stopPropagation()">{{ r.item.name.value }}</a>@if (leaders().has(r.item.id)) { <span class="tag" title="Líder parlamentar do {{ r.item.party.value }}, segundo a Composição de Órgãos">Líder parlamentar</span> }<button type="button" class="toggle" [attr.aria-expanded]="rowOpen(r.item.id)" [attr.aria-label]="(rowOpen(r.item.id) ? 'Mostrar menos sobre ' : 'Mostrar mais sobre ') + r.item.name.value"
                        (click)="$event.stopPropagation(); toggleRow(r.item.id)"></button></span>
                      <span class="meta">{{ r.item.party.value }} · {{ r.item.district.value }}@if (r.item.status.value !== 'Efetivo') { · {{ r.item.status.value }} }</span>
                    </span>
                  </span>
                  @for (m of cols(); track m.key) {
                    <span class="v" [class.on]="sort() === m.key" [class.zero]="value(r.item.id, m.key) === 0" [attr.data-label]="m.short"><span class="sr-only">{{ m.label }}: </span>{{ value(r.item.id, m.key) ?? '—' }}</span>
                  }
                </div>
                @if (rowOpen(r.item.id)) { <div class="inline"><vp-deputy-card [deputy]="r.item" [counts]="counts()!" (close)="toggleRow(r.item.id)" /></div> }
              </li>
            }
          </ul>
        </div>
      }
      @if (moreLeft() > 0) {
        <button type="button" class="more" (click)="limit.set(limit() + page)">Ver mais {{ moreLeft() < page ? moreLeft() : page }}<span>faltam {{ moreLeft() }}</span></button>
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
        <p class="note">Não contados: o ficheiro oficial não indica a situação atual destes deputados.
          <vp-src [items]="uncountedItems(uncountedList())" title="Lugares não contados" /></p>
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
    /* The two key numbers, smaller than other strips; on a phone one per line, the number beside its label. */
    .counts { max-width: 480px; }
    .counts > li { padding-top: 8px; padding-bottom: 8px; }
    .counts .strip-n { font-size: 24px; }
    @media (max-width: 560px) {
      .counts { grid-template-columns: 1fr; }
      .counts > li { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 10px; padding: 8px 0; border-left: 0; }
      .counts > li + li { border-top: 1px solid var(--line); }
      .counts .strip-n { font-size: 22px; }
    }
    .note { margin: 0; font-size: 13px; color: var(--muted); }
    /* The filter bar stays under the site header while the list scrolls. */
    .anchor { display: block; scroll-margin-top: calc(var(--header-h, 0px) + 8px); }
    .filters { position: sticky; top: var(--header-h, 0px); z-index: 2; display: flex; flex-wrap: wrap; gap: 8px; padding: 12px 0; background: var(--bg, #fff); border-bottom: 1px solid var(--line); }
    .filters .choice { flex-basis: 100%; }
    .party-pick, .reset-phone { display: none; }
    .reset-phone { flex: none; font: 600 14px var(--sans); color: var(--green); background: none; border: 0; padding: 0 4px; cursor: pointer; text-decoration: underline; text-underline-offset: 3px; }
    .filters label { flex: 0 1 220px; }
    .filters .search { flex: 1 1 240px; }
    .filters .theme-field { flex: 0 1 260px; }
    /* PC: this bar names its fields inside them (no label above), so "Tema" is read out but not shown; the phone sheet shows it. */
    @media (min-width: 561px) {
      .filters .theme-label { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
    }
    input, select { width: 100%; }
    /* PC: the sheet is not there; its controls sit in the bar as before. */
    .sheet { display: contents; }
    .sheet-btn, .sheet-back, .sheet-head { display: none; }
    /* Phones: the search and a "Filtros" button in one line; the button opens a sheet from the bottom of the screen (the look of
       vp-filter-sheet) with the party, the district, the order and "Limpar filtros". */
    @media (max-width: 560px) {
      .filters { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; padding: 10px 0; }
      /* The bar is sticky (a stacking context): open, it rises above the site header, or the header covers the dimmed page. */
      .filters.open { z-index: 1000; }
      .filters .search input { min-height: 44px; }
      .sheet-btn { display: inline-flex; align-items: center; gap: 6px; min-height: 44px; padding: 0 14px; font: 600 15px var(--sans); color: var(--green);
        background: var(--surface); border: 1px solid var(--line-strong); border-radius: 10px; cursor: pointer; }
      .sheet-btn b { min-width: 20px; height: 20px; padding: 0 6px; border-radius: 10px; background: var(--green); color: #fff; font-size: 12px; line-height: 20px; text-align: center; }
      .sheet { display: none; }
      .filters.open .sheet-back { display: block; position: fixed; inset: 0; z-index: 1000; background: rgba(16, 24, 20, .38); animation: sh-fade .2s ease both; }
      .filters.open .sheet { display: grid; gap: 12px; align-content: start; position: fixed; left: 0; right: 0; bottom: 0; z-index: 1001;
        max-height: 82dvh; overflow-y: auto; overscroll-behavior: contain; padding: 0 16px calc(20px + env(safe-area-inset-bottom));
        background: var(--surface); border-radius: 18px 18px 0 0; box-shadow: 0 -8px 30px rgba(0, 0, 0, .16); animation: sh-up .28s var(--ease-move) both; }
      .sheet-head { display: flex; align-items: center; justify-content: space-between; position: sticky; top: 0; z-index: 1;
        margin: 0 -16px; padding: 18px 16px 12px; background: var(--surface); border-bottom: 1px solid var(--line); }
      .sheet-head::before { content: ''; position: absolute; top: 7px; left: 50%; width: 38px; height: 4px; margin-left: -19px; border-radius: 2px; background: var(--line-strong); }
      .sheet-head > b { font-size: 18px; color: var(--ink); }
      .done { min-height: 40px; padding: 0 16px; font: 600 15px var(--sans); color: #fff; background: var(--green); border: 0; border-radius: 10px; cursor: pointer; }
      .sheet select { min-height: 48px; font-size: 16px; }
      /* The party menu drops inside the sheet: the sheet grows to hold it rather than hide it below its edge. */
      .filters.open .sheet:has(.drop) { min-height: 72dvh; }
      .filters .choice.parties { display: none; }
      .party-pick { display: block; min-width: 0; }
      /* One line each, so the four boxes stay the same height. */
      .filters select { position: relative; padding-right: 34px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      /* The arrow on its own white patch, drawn by the label (above the select), so cut-off text ends under it, never through it. */
      .filters label:has(select) { position: relative; }
      .filters label:has(select)::after { content: ''; position: absolute; top: 1px; right: 1px; bottom: 1px; width: 34px; border-radius: 0 5px 5px 0; pointer-events: none;
        background: var(--surface) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 8'%3E%3Cpath d='M1 1.5l5 5 5-5' fill='none' stroke='%23046A38' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") center / 12px 8px no-repeat; }
      .filters select::picker-icon { visibility: hidden; }
      .party-pick ::ng-deep .drop-v { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .party-pick ::ng-deep .drop-btn b { flex: none; }
      .reset-phone { display: block; min-height: 44px; justify-self: start; }
    }
    @keyframes sh-up { from { transform: translateY(100%); } }
    @keyframes sh-fade { from { opacity: 0; } }
    @media (prefers-reduced-motion: reduce) { .sheet, .sheet-back { animation: none !important; } }
    .people i, .dot { width: 8px; height: 8px; border-radius: 50%; flex: none; display: inline-block; }
    /* Same count line as /iniciativas and /votacoes. */
    .hits { margin: 0; display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 8px; font-size: 14px; color: var(--muted); }
    .hits b { color: var(--ink); font-size: 18px; font-weight: 600; }
    .hits[hidden] { display: none; }
    /* The party mix of a group picked in "Os mais ativos". */
    .mix { display: grid; gap: 8px; margin: 4px 0 8px; }
    .all-mix { display: flex; gap: 2px; height: 10px; }
    .all-mix i { display: block; min-width: 3px; border-radius: 2px; }
    .all-legend { display: flex; flex-wrap: wrap; gap: 4px 14px; font-size: 13px; color: var(--muted); }
    .all-legend span { display: inline-flex; align-items: center; gap: 5px; }
    .all-legend i { width: 8px; height: 8px; border-radius: 2px; }
    .all-legend b { color: var(--ink); font-weight: 600; }
    /* Limpar filtros: a solid green button at the end of the party row, so it reads as an action, not a party. */
    .choice button.reset { background: var(--green); border-color: var(--green); color: #fff; }
    .choice button.reset:hover { filter: brightness(1.1); }
    /* A to Z with every count: name, then one narrow column per count; the column titles rank by that count. */
    /* Five equal count columns, numbers and titles both right-aligned on the same edge. */
    /* px, not em: the header and the rows have different font sizes, and em would give them different widths. */
    .stats { --cols: minmax(0, 1fr) repeat(var(--n, 6), 96px); }
    .stats ul { list-style: none; margin: 0; padding: 0; }
    .stats-head, .stats-row { display: grid; grid-template-columns: var(--cols); align-items: center; column-gap: 8px; }
    .stats-head { padding: 0 8px 8px; border-bottom: 1px solid var(--line-strong); font-size: 12px; color: var(--muted); align-items: end; }
    /* Column titles: quiet labels that rank the list on click (green + underline on hover, like every clickable). */
    .stats-head button { width: 100%; font: 600 12px/1.3 var(--sans); color: var(--muted); background: none; border: 0; padding: 4px 0; text-align: right; cursor: pointer; }
    .stats-head button:hover { color: var(--green); text-decoration: underline; text-underline-offset: 3px; }
    .stats-head button.first { text-align: left; }
    /* The column the list is ranked by: green title, numbers in ink. */
    .stats-head button.on { color: var(--green); text-decoration: underline; text-decoration-thickness: 2px; text-underline-offset: 4px; }
    .v.on { font-weight: 700; color: var(--ink); }
    .pos { min-width: 2ch; text-align: right; font-weight: 600; color: var(--muted); }
    /* The whole row opens the card; the name is a link to the deputy's page. */
    .stats-row { padding: 10px 8px; color: var(--ink); border-bottom: 1px solid var(--line); cursor: pointer; }
    .stats-row:hover { background: var(--green-soft); }
    .stats-row .name { white-space: nowrap; color: var(--ink); font-weight: 600; text-decoration: underline; text-decoration-color: var(--line-strong); text-underline-offset: 3px; }
    .stats-row .name:hover { color: var(--green); text-decoration-color: var(--green); }
    /* Open / close: a light green button with a chevron, right of the name (the label is for screen readers). */
    .toggle { display: inline-flex; align-items: center; justify-content: center; width: 30px; height: 26px; margin-left: 14px; vertical-align: middle; padding: 0; background: var(--green-soft); border: 1px solid transparent; border-radius: 6px; color: var(--green); cursor: pointer; }
    .toggle::after { content: ''; width: 6px; height: 6px; border: solid currentColor; border-width: 0 2px 2px 0; transform: translateY(-2px) rotate(45deg); transition: transform .15s; }
    .toggle[aria-expanded="true"]::after { transform: translateY(1px) rotate(-135deg); }
    .toggle:hover { border-color: var(--green); box-shadow: var(--hover-ring); }
    /* Open: a thin frame drawn inside (a shadow, not a border), so nothing moves when it opens. */
    li.open { box-shadow: inset 0 0 0 1px var(--line-strong); border-radius: 6px; }
    li.open .stats-row:hover { background: none; }
    .inline { padding: 4px 8px 8px; animation: fade .2s ease-out; }
    @keyframes fade { from { opacity: 0; } }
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
      .stats ul { border-top: 1px solid var(--line-strong); }
      .stats-row { grid-template-columns: repeat(3, minmax(0, 1fr)); row-gap: 8px; }
      .who { grid-column: 1 / -1; }
      .v { text-align: left; font-size: 14px; }
      .v::before { content: attr(data-label); display: block; font-size: 11px; font-weight: 400; color: var(--muted); }
    }
    /* Phones: just the name, party · district and the open button; ranked by a count, only that count, on the right. */
    @media (max-width: 560px) {
      .stats-row { grid-template-columns: minmax(0, 1fr) auto; }
      .who { grid-column: auto; }
      .stats-row .v:not(.on) { display: none; }
      .stats-row .v.on { text-align: right; }
      /* The open button at the right edge, centred on the row, the same place on every row. */
      .stats-row { position: relative; padding-right: 52px; }
      /* The leader tag drops under the name when there is no room, instead of running into the number. */
      .who .tag { display: inline-block; margin: 2px 0 0 6px; }
      .stats-row { column-gap: 12px; }
      .stats-row .toggle { position: absolute; right: 8px; top: 50%; transform: translateY(-50%); margin-left: 0; width: 36px; height: 32px; }
      .stats-row .v.on::before { display: none; } /* "Ordenar por" above already says which count it is */
      .who .pos { display: none; }
      /* The row is the button: a plain chevron at the edge (no box), the opened card a light band under the row (no frame). */
      .stats-row { padding: 12px 44px 12px 0; }
      .stats-row:hover { background: none; }
      .stats-row .name { font-size: 16px; text-decoration: none; }
      .stats-row .toggle { right: 0; width: 44px; height: 44px; background: none; border: 0; color: var(--muted); }
      li.open { margin: 0 -16px; padding: 0 16px; box-shadow: none; border-radius: 0; background: var(--band); }
      li.open .stats-row { border-bottom: 0; }
      .inline { padding: 0 0 12px; border-bottom: 1px solid var(--line); }
    }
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
  readonly lower = lowerLabel;
  /** Deputies with status exactly "Efetivo": the ones "Os mais ativos" counts. */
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

  /** Phones: the party buttons as one dropdown ("Todos" first). */
  readonly partyOptions = computed<PickOption[]>(() => [
    { key: '', label: 'Todos os partidos', count: this.file()?.deputies.length ?? null },
    ...this.groups().map(g => ({ key: g.code, label: g.code, count: g.deputies.length, color: partyColor(g.code) }))
  ]);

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

  /** Phones: the filters' sheet; the page behind it stays still while it is open. */
  readonly sheetOpen = signal(false);
  readonly sheetCount = computed(() => [this.party(), this.district(), this.sort() !== 'name'].filter(Boolean).length);
  setSheet(on: boolean): void {
    this.sheetOpen.set(on);
    document.documentElement.style.overflow = on ? 'hidden' : '';
  }
  @HostListener('document:keydown.escape') onEscape(): void { if (this.sheetOpen()) this.setSheet(false); }
  private readonly unlock = inject(DestroyRef).onDestroy(() => document.documentElement.style.overflow = '');
  /** A set of deputies chosen in "Os mais ativos" (e.g. the ones with zero): no control of its own, cleared by Limpar filtros. */
  readonly subset = signal<{ label: string; ids: Set<string> } | null>(null);
  readonly filtered = computed(() => !!(this.query().trim() || this.party() || this.district() || this.subset()));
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
    .filter(d => this.matches(d.name.value, d.party.value, d.district.value) && (!this.subset() || this.subset()!.ids.has(d.id)))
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
    .filter(x => !this.subset() && this.matches(x.name, x.party, x.district))
    .sort((a, b) => a.name.localeCompare(b.name, 'pt')));

  clear(): void {
    this.query.set('');
    this.party.set('');
    this.district.set('');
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
