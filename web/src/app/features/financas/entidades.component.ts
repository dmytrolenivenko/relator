import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { filter, switchMap, take } from 'rxjs';
import { ActivatedRoute, Router } from '@angular/router';
import { OrowComponent, OrowNameComponent } from '../../shared/orow/orow.component';
import { DerivedService } from '../../core/data/derived.service';
import { EntidadeRow, EntidadesTop } from '../../core/models/derived.models';
import { pageTitle } from '../../core/site/page-title';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { ReceiptItem, sourceKey } from '../../core/provenance/provenance.service';
import { InfoComponent } from '../../core/ui/info.component';
import { BarItem, BarsComponent } from '../../shared/viz/bars.component';
import { norm } from '../../shared/viz/viz.util';
import { fold } from '../../core/util/text';
import { AnalyticsService } from '../../core/site/analytics.service';
import { downloadCsv } from '../../core/util/csv';
import { dec, nf, ptDate } from '../barometro/barometro.util';
import { eurS } from './fin-format';
import { FinHeadComponent } from './fin-head.component';
import { FinCount, FinCountsComponent } from './fin-counts.component';
import { FinNextComponent } from './fin-next.component';
import { FilterSheetComponent } from '../../shared/filter-sheet.component';
import { LIST_PAGE } from '../../core/site/list-page';
import { ORG_TYPE_RULE, orgColor, orgTypeKey, sioeType } from '../../core/site/org-types';
import { NO_THEME_FILTER, THEME_SUBS, ThemeFilter, filterAreas, matchesMinistry, ministryArea, themeFilterLabel, themeFilterOn } from '../../core/site/themes';
import { leaveTheme, themeFromRoute, themeQuery } from '../../core/site/theme-route';
import { ThemeActiveComponent, ThemePickComponent } from '../../shared/theme-pick.component';

/** Positions in a row (EntidadesLista). */
const NIF = 0, NAME = 1, BC = 2, BE = 3, SC = 4, SE = 5, BD = 6, TYPE = 8, MIN = 9, UNIT = 10, FP = 11, FC = 12;
/** Rows per screenful. */
const FIRST = LIST_PAGE, PAGE = LIST_PAGE;
/** The value and the contracts of a row under a role, as plain functions: computed once per choice and called in the sort, which
 *  compares 60 000 rows ~1 M times (a signal read per comparison froze a phone for over 3 s). */
const valueFn = (p: string): ((r: EntidadeRow) => number) =>
  p === 'compra' ? r => r[BE] : p === 'vende' ? r => r[SE] : p === 'fundos' ? r => r[FP] ?? 0 : r => r[BE] + r[SE];
const contractsFn = (p: string): ((r: EntidadeRow) => number) => p === 'compra' ? r => r[BC] : p === 'vende' ? r => r[SC] : r => r[BC] + r[SC];
/** A name's search text: lower case without accents (core/util/text fold), skipping the Unicode pass for plain ASCII names. */
const searchKey = (name: string): string => /[^\x00-\x7f]/.test(name) ? fold(name) : name.toLowerCase();
/** Rows folded per idle slice once the full list is in, so the first search finds the keys ready. */
const KEY_SLICE = 4000;
/** Rows shown under each group heading; the rest is one click (the group becomes a filter). */
const GROUP_ROWS = 5;
/** By amount or count only: a named company or body is never ranked by a rate (rule 27). */
const ORDERS = [{ key: 'valor', label: 'Maior valor' }, { key: 'contratos', label: 'Mais contratos' }];
const FUNDS_RULE = 'Fundos europeus pagos = PRR pago (beneficiário final ou direto) + PT2030 fundo pago, pelo NIF; ao lado, o contratado (PRR) mais o aprovado (PT2030). Só as entidades com página (3 contratos ou mais, ou 1 M€ ou mais).';
const RULE = 'Contratos de 2025 e 2026 por NIF, como nas páginas de cada empresa ou organismo: compra = como adjudicante, vende = como adjudicatário (com vários adjudicatários, o preço reparte-se por igual). Ajuste direto: sem contar contratos ao abrigo de acordo-quadro; a percentagem só se mostra com pelo menos 30 contratos. Ministério e tipo de unidade: como o SIOE (DGAEP) os escreve, pelo NIPC igual ao NIF; sem correspondência: «Fora do SIOE».';

/**
 * Entidades (/entidades): every company and public body that has a page, in one list the reader filters and sorts: by what they do
 * (buy, sell), by ministry and kind of unit (SIOE: Direção-geral, Instituto Público, Tribunal, Estabelecimento de ensino…), by value
 * or contracts. A row opens in place (?abrir=NIF: its facts, who it deals with most, its biggest contracts) and its name leads to
 * the entity page. Every choice is in the address (?q= ?papel= ?ministerio= ?unidade= ?agrupar= ?ordem= ?subset= ?abrir=). Ordered by amount or count only (R16, then the NIF); nothing here scores or labels a name.
 */
import { SwitchComponent } from '../../shared/switch.component';
import { EntidadeFact, EntidadeOpenComponent } from './entidade-open.component';
@Component({
  selector: 'vp-entidades',
  standalone: true,
  imports: [NgTemplateOutlet, OrowComponent, OrowNameComponent, SourceChipComponent, InfoComponent, BarsComponent, FinHeadComponent, FinCountsComponent, FinNextComponent, FilterSheetComponent, ThemePickComponent, ThemeActiveComponent, SwitchComponent, EntidadeOpenComponent],
  template: `
    <div class="fin-page">
      <vp-fin-head screen="entidades" [files]="[data()]">
        <ng-container top>
          @if (data(); as d) {
            <vp-fin-counts [items]="plain()" />
          }
        </ng-container>
      </vp-fin-head>

      @if (data(); as d) {
        <!-- As "Os mais ativos" on /deputados: tabs (what they do), a button per number, the count and the tiles that open a set in the list, one bar per name. -->
        <section class="sec" aria-labelledby="h-top">
          <div class="section-head">
            <h2 id="h-top">{{ papelSel() === 'fundos' ? 'Quem mais recebe fundos europeus' : 'Quem mais compra e vende' }} <small>{{ papelSel() === 'fundos' ? 'PRR e Portugal 2030, desde o início' : d.years.join(' e ') }}</small></h2>
            <vp-src [items]="receipts()" title="Entidades" />
          </div>
          <!-- Who (all, buyers, sellers) and by what, on one row. -->
          <div class="choice-row">
          <vp-switch label="O que fazem" wide="chips" phone="sheet" [options]="papelOptions()" [value]="papelSel()" (pick)="set({ papel: $event || null, subset: null })" />
          <vp-switch label="Medir por" wide="chips" phone="sheet" [options]="orderOptions()" [value]="order()" (pick)="set({ ordem: $event === 'valor' ? null : $event })" />
          </div>
          <div class="wk-sum">
            <!-- «Todos»: who buys, who sells and who is listed for EU funds alone, never «compram ou vendem» for all (most only receive funds). -->
            @if (!papelSel() && !subsetN()) {
              <p class="wk-when"><b>{{ nf(chartTotal()) }}</b> com página: <b>{{ nf(facets().papel[1]) }}</b> compram, <b>{{ nf(facets().papel[2]) }}</b> vendem@if (d.withFunds) {@if (facets().papel[4] >= 0) {, <b>{{ nf(facets().papel[4]) }}</b> só têm fundos europeus} @else {, as restantes só têm fundos europeus}}</p>
            } @else {
              <p class="wk-when"><b>{{ nf(chartTotal()) }}</b> {{ papelSel() === 'compra' ? 'compram' : papelSel() === 'vende' ? 'vendem' : papelSel() === 'fundos' ? 'receberam fundos europeus' : 'compram ou vendem' }}@if (concentration(); as c) { · os 10 maiores têm <b>{{ c }}%</b> do valor }</p>
            }
            <div class="wk-tiles">
              <button type="button" class="wk-tile" (click)="pickTop(10)"><b>Os 10</b><span>{{ topWords() }}</span></button>
              <button type="button" class="wk-tile" (click)="pickTop(100)"><b>Os 100</b><span>{{ topWords() }}</span></button>
            </div>
          </div>
          <vp-bars [items]="barItems()" [key]="order() + papelSel()" [selected]="picked()" [label]="'As ' + barItems().length + ' maiores empresas e organismos por ' + orderLabel()" [hi]="axisHi()" [lo]="axisLo()" (pick)="findEntity($event)" />
          <p class="hint how">Como ler <vp-info label="Como ler este gráfico">Cada barra é uma empresa ou organismo, das {{ nf(barItems().length) }} maiores por {{ orderLabel() }}. Clica numa barra para encontrar o nome na lista abaixo, ou num número acima para ver esses nomes.</vp-info></p>
        </section>

        <span id="lista" class="anchor"></span>
        <!-- The same bar on every Finanças list: search, narrowing, Limpar; pinned while the list scrolls. -->
        <div class="filter-bar"><vp-filter-sheet>
          <label class="search"><span class="sr-only">Procurar por nome ou NIF</span>
            <input type="search" autocomplete="off" placeholder="Procurar por nome ou NIF" [value]="q() ?? ''" (input)="set({ q: $any($event.target).value.trim() || null })">
          </label>
          <p class="group-label">O organismo</p>
          @if (d.withTypes) {
            <label><span class="sr-only">Ministério</span>
              <select (change)="set({ ministerio: $any($event.target).value || null })">
                <option value="" [selected]="minSel() < 0">Todos os ministérios</option>
                @for (m of d.ministries; track $index; let i = $index) {
                  <option [value]="i" [selected]="minSel() === i" [disabled]="!facets().min[i] && minSel() !== i">{{ m }} ({{ nf(facets().min[i]) }})</option>
                }
              </select>
            </label>
            <label><span class="sr-only">Tipo de unidade</span>
              <select (change)="set({ unidade: $any($event.target).value || null })">
                <option value="" [selected]="unitSel() === -1">Todos os tipos de unidade</option>
                <option value="fora" [selected]="unitSel() === -2">Fora do SIOE ({{ nf(facets().fora) }})</option>
                @for (u of d.units; track $index; let i = $index) {
                  <option [value]="i" [selected]="unitSel() === i" [disabled]="!facets().unit[i] && unitSel() !== i">{{ u }} ({{ nf(facets().unit[i]) }})</option>
                }
              </select>
            </label>
          }
          @if (d.withTypes) {
            <label><span class="sr-only">Tipo de organismo</span>
              <select (change)="set({ tipo: $any($event.target).value || null })">
                <option value="" [selected]="tipoSel() < 0">Todos os tipos de organismo</option>
                @for (t of d.types; track $index; let i = $index) { <option [value]="i" [selected]="tipoSel() === i">{{ t.label }}</option> }
              </select>
            </label>
          }
          <label><span class="sr-only">Valor dos contratos</span>
            <select (change)="set({ valor: $any($event.target).value || null })">
              @for (b of bands; track b.key) { <option [value]="b.key" [selected]="valorSel() === b.key">{{ b.label }}</option> }
            </select>
          </label>
          <label><span class="sr-only">Quantos contratos</span>
            <select (change)="set({ contratos: $any($event.target).value || null })">
              <option value="" [selected]="!contratosMin()">Qualquer número de contratos</option>
              @for (n of [10, 100, 1000]; track n) { <option [value]="n" [selected]="contratosMin() === n">{{ nf(n) }} ou mais contratos</option> }
            </select>
          </label>
          <label><span class="sr-only">Sem concurso</span>
            <select (change)="set({ direto: $any($event.target).value || null })">
              <option value="" [selected]="!diretoMin()">Qualquer parte sem concurso</option>
              @for (n of [25, 50, 75]; track n) { <option [value]="n" [selected]="diretoMin() === n">{{ n }}% ou mais dos contratos sem concurso</option> }
            </select>
          </label>
          <!-- The site's theme filter (docs/design.md §6.6): a public buyer through its ministry (SIOE) → budget area → theme. -->
          @if (!themeFixed()) {
            <div class="theme-field"><span class="sr-only">Tema</span>
              <vp-theme-pick [value]="themeF()" [counts]="themeCounts()" [off]="!d.withTypes" (themeChange)="setTheme($event)" />
            </div>
          }
          <div class="fb-foot">
            @if (anyFilter()) { <button type="button" class="reset" (click)="clear()">Limpar filtros</button> }
            @if (d.withTypes) {
              <label><span class="sr-only">Agrupar por</span>
                <select (change)="set({ agrupar: $any($event.target).value || null })">
                  <option value="" [selected]="!group()">Sem grupos</option>
                  <option value="ministerio" [selected]="group() === 'ministerio'">Ministério</option>
                  <option value="unidade" [selected]="group() === 'unidade'">Tipo de unidade</option>
                </select>
              </label>
            }
          </div>
        </vp-filter-sheet>
          @if (needsFull()) {
            <p class="hits" role="status" data-loading>A carregar a lista completa…</p>
          } @else {
          <p class="hits" role="status"><b>{{ nf(total()) }}</b> {{ total() === 1 ? 'empresa ou organismo' : 'empresas e organismos' }}@if (anyFilter()) { de {{ nf(allCount()) }} } · por {{ orderLabel() }}@if (subsetN()) { · os {{ subsetN() }} {{ topWords() }} }@if (minSel() >= 0) { · {{ d.ministries[minSel()] }} } <vp-theme-active [value]="themeF()" (clear)="clearTheme()" />@if (total()) { · <button type="button" class="link" [disabled]="csvPending()" (click)="csv()">{{ csvPending() ? 'A preparar…' : 'Folha de cálculo (CSV)' }}</button> }
            <vp-info label="Sobre esta lista">Contratos de {{ d.years.join(' e ') }} por NIF. Só aparecem empresas e organismos com pelo menos 3 contratos ou 1 M€ em contratos@if (d.withFunds) { ou com fundos europeus }; quem tem menos não tem página. A barra mede a ordem escolhida; cada linha abre-se aqui e o nome leva à página da empresa ou do organismo. Ajuste direto: sem acordos-quadro, só com 30 contratos ou mais.@if (papelSel() === 'fundos') { Fundos europeus: o que o PRR (como beneficiário final ou direto) e o Portugal 2030 já pagaram a esse NIF, e ao lado o contratado ou aprovado. }</vp-info></p>
          }
        </div>
        <!-- A <select> cannot colour its options: the type colours are named here, under the filters, once. -->
        @if (typesKey().length) {
          <p class="ty-key">@for (k of typesKey(); track k.label) { <span><i [style.background]="k.color"></i>{{ k.label }}</span> }<vp-info label="Sobre as cores">{{ orgTypeRule }}</vp-info></p>
        }

        <section class="sec" aria-label="Lista">
          @if (themeOn()) { <p class="hint th-note">Só organismos públicos: um fornecedor não tem ministério nos ficheiros oficiais, e é o ministério (SIOE) que dá o tema.</p> }
          <!-- Three levels (docs/design.md §7.3): the row → opened in place (vp-entidade-open, ?abrir=NIF) → the entity's page (the name's link). -->
          <ng-template #row let-r>
            <li vp-orow [open]="abrir() === r[0]" [key]="r[0]" [label]="r[1]" (toggle)="toggleRow(r[0])">
              <div class="emp">
                <span class="emp-main">
                  <vp-orow-name [link]="['/entidade', r[0]]">@if (typeOf(r); as t) { <i class="emp-type" role="img" [style.background]="t.color" [title]="t.label" [attr.aria-label]="t.label"></i> }{{ r[1] }}</vp-orow-name>
                  @if (unitLine(r); as u) { <span class="emp-meta">{{ u }}</span> }
                  <!-- Phone: the total beside the name and one muted line; the buy / sell split is in the opened row. -->
                  <b class="emp-ph-n">{{ phoneTotal(r) }}</b>
                  <span class="emp-ph-m">{{ phoneMeta(r) }}</span>
                  <span class="emp-bar" aria-hidden="true"><i data-grow="x" [style.width.%]="pct(r)"></i></span>
                </span>
                <span class="emp-side">
                  @if (showBuy(r)) { <span class="emp-col"><i>Compra</i><b>{{ eur(r[3]) }}</b><small>{{ sub(r[2], r[6]) }}</small></span> }
                  @if (showSell(r)) { <span class="emp-col"><i>Vende</i><b>{{ eur(r[5]) }}</b><small>{{ sub(r[4], r[7]) }}</small></span> }
                  @if (papelSel() === 'fundos') { <span class="emp-col"><i>Fundos europeus</i><b>{{ eur(r[11] ?? 0) }}</b><small>pagos de {{ eur(r[12] ?? 0) }}</small></span> }
                </span>
              </div>
              @if (abrir() === r[0]) {
                <vp-entidade-open orow-open [nif]="r[0]" [name]="r[1]" [what]="unitLine(r)" [facts]="openFacts(r)" [side]="openSide(r)" />
              }
            </li>
          </ng-template>

          @if (needsFull()) {
            <p class="hint" data-loading>Procurar e filtrar por ministério usa a lista completa, que ainda está a chegar.</p>
          } @else if (group()) {
            @for (g of shownGroups(); track g.key) {
              <section class="grp" [attr.aria-label]="g.name">
                <header class="grp-head">
                  @if (g.index >= 0) { <button type="button" class="grp-open" (click)="open(g)"><h3>{{ g.name }}</h3></button> } @else { <h3>{{ g.name }}</h3> }
                  <span class="grp-n">{{ nf(g.rows.length) }} {{ g.rows.length === 1 ? 'entidade' : 'entidades' }} · {{ eur(g.euros) }}</span>
                  <span class="emp-bar grp-bar" aria-hidden="true"><i data-grow="x" [style.width.%]="100 * g.euros / groups()[0].euros"></i></span>
                </header>
                <ol class="orows">
                  @for (r of g.rows.slice(0, GROUP_ROWS); track r[0]) { <ng-container [ngTemplateOutlet]="row" [ngTemplateOutletContext]="{ $implicit: r }" /> }
                </ol>
                @if (g.rows.length > GROUP_ROWS && g.index >= 0) {
                  <button type="button" class="more" (click)="open(g)">Ver as {{ nf(g.rows.length) }}</button>
                }
              </section>
            }
            @if (groups().length > shownGroups().length) {
              <button type="button" class="more" (click)="count.set(count() + 8)">Ver mais {{ nf(min(8, groups().length - shownGroups().length)) }} grupos<span>faltam {{ nf(groups().length - shownGroups().length) }}</span></button>
            }
          } @else {
            <ol class="orows">
              @for (r of shown(); track r[0]) { <ng-container [ngTemplateOutlet]="row" [ngTemplateOutletContext]="{ $implicit: r }" /> }
              @empty {
                <li><p class="hint">@if (noArea()) { Nenhum organismo: o Orçamento não separa este assunto, por isso nenhum ministério o tem. } @else { Nenhuma com estes filtros. } <button type="button" class="link" (click)="clear()">Limpar filtros</button></p></li>
              }
            </ol>
            @if (total() > shown().length) {
              <button type="button" class="more" (click)="count.set(count() + PAGE)">Ver mais {{ nf(min(PAGE, total() - shown().length)) }}<span>faltam {{ nf(total() - shown().length) }}</span></button>
            }
          }
        </section>

        <vp-fin-next screen="entidades">Fontes: Portal BASE (contratos por NIF) e SIOE (ministério e tipo de unidade). Cada linha abre-se aqui; o nome leva à página da empresa ou do organismo.</vp-fin-next>
      } @else if (data() === null) {
        <p class="hint">A lista de empresas e organismos não está disponível.</p>
      } @else {
        <p class="hint" data-loading>A carregar…</p>
      }
    </div>
  `,
  styleUrl: './rows.phone.css',
  styles: `
    :host { display: block; }
    .choice-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 10px; }
    .filter-bar .theme-field { flex: 0 1 260px; min-width: 0; }
    .th-note { margin: 0 0 4px; }
    .choice-row > vp-switch + vp-switch { padding-left: 10px; border-left: 1px solid var(--line-strong); }
    /* Phone: the two switches as two half-width pickers on one row (vp-switch, docs/design.md §7.2). */
    @media (max-width: 560px) {
      .choice-row { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
      .choice-row > vp-switch + vp-switch { padding-left: 0; border-left: 0; }
    }
    .emp { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 6px 24px; align-items: start; padding: 12px 2px; border-bottom: 1px solid var(--line); }
    .emp-main { display: grid; gap: 3px; min-width: 0; }
    .emp-bar { display: block; height: 6px; margin-top: 3px; border-radius: 3px; background: var(--band); overflow: hidden; max-width: 520px; }
    .emp-bar > i { display: block; height: 100%; min-width: 2px; border-radius: 3px; background: var(--amount); transition: width var(--move), background .15s; }
    .orow-h:hover .emp-bar > i { background: var(--amount-strong); }
    /* The shell (vp-orow) opens the row in place (level 2); the name is the link to the page (level 3), the chevron right after it. */
    .grp-head { position: relative; }
    .grp-bar { flex: 1 1 100%; max-width: none; }
    .grp-open { padding: 0; border: 0; background: none; color: var(--ink); text-align: left; cursor: pointer; }
    .grp-open:hover h3 { color: var(--green); text-decoration: underline; text-underline-offset: 4px; }
    .emp-main vp-orow-name { font-size: 16px; padding: 2px 0; }
    .emp-meta { font-size: 13px; color: var(--muted); }
    /* A buyer's type (org-types.ts, from SIOE): a small square before the name, over the row's link so its title shows. */
    .emp-type { position: relative; z-index: 1; display: inline-block; width: 9px; height: 9px; margin-right: 7px; border-radius: 2px; vertical-align: 1px; }
    /* The types' key, as .mv-key: each type of the file once. */
    .ty-key { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 10px; margin: 8px 0 0; font-size: 11.5px; line-height: 1.3; color: var(--muted); }
    .ty-key > span { display: inline-flex; align-items: center; gap: 4px; white-space: nowrap; }
    .ty-key i { width: 8px; height: 8px; border-radius: 2px; flex: none; }
    /* What they buy and what they sell: two aligned columns, the amount first. */
    .emp-side { display: flex; gap: 8px 28px; }
    .emp-col { display: grid; gap: 1px; width: 200px; text-align: right; }
    .emp-col small { white-space: nowrap; }
    .emp-col i { font: 600 11px var(--sans); font-style: normal; letter-spacing: .06em; text-transform: uppercase; color: var(--muted); }
    .emp-col b { font-size: 17px; font-weight: 600; white-space: nowrap; }
    .emp-col small { font-size: 12.5px; color: var(--muted); }
    .grp { display: grid; gap: 4px; margin-top: 10px; }
    .grp-head { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 14px; padding-bottom: 6px; border-bottom: 2px solid var(--ink); }
    .grp-head h3 { margin: 0; font-size: 19px; font-weight: 600; }
    .grp-n { font-size: 13.5px; color: var(--muted); }
    @media (max-width: 720px) {
      .emp { grid-template-columns: minmax(0, 1fr); }
      .emp-side { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); justify-content: stretch; align-items: start; }
      .emp-col { text-align: left; width: auto; min-width: 0; align-content: start; }
      .emp-col small { white-space: normal; }
      .choice button { min-height: 44px; }
    }
    .emp-ph-n, .emp-ph-m { display: none; }
    @media (max-width: 560px) {
      .wk-tiles { flex-direction: row; }
      .wk-tiles > .wk-tile { flex: 1 1 0; }
      /* 40 bars of a long tail are a smear on a phone; the tiles above and the list below say the same. */
      vp-bars, .how { display: none; }
      /* A row: the name (two lines at most) and its total, one muted line under, the chevron; the whole row opens in place. */
      .emp { grid-template-columns: minmax(0, 1fr) auto; gap: 3px 8px; padding: 14px 0; }
      .emp-main { display: contents; }
      .emp-main vp-orow-name { grid-area: 1 / 1; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; padding: 0; line-height: 1.3; }
      .emp-ph-n { grid-area: 1 / 2; display: block; font-size: 17px; font-weight: 600; white-space: nowrap; }
      :host ::ng-deep .orow.open .emp-main vp-orow-name { -webkit-line-clamp: unset; }
      .emp-ph-m { grid-area: 2 / 1 / 3 / 3; display: block; font-size: 13px; color: var(--muted); }
      .emp-meta, .emp-bar:not(.grp-bar), .emp-side { display: none; }
      .grp .orows { margin-top: 0; }
      .grp-head { padding-top: 6px; }
    }
  `
})
export class EntidadesComponent {
  private readonly derived = inject(DerivedService);
  private readonly router = inject(Router);

  private readonly route = inject(ActivatedRoute);
  private readonly qp = toSignal(this.route.queryParamMap, { initialValue: null });
  private param(k: string): string | undefined { return this.qp()?.get(k) ?? undefined; }
  readonly q = computed(() => this.param('q'));
  readonly papel = computed(() => this.param('papel'));
  readonly ministerio = computed(() => this.param('ministerio'));
  readonly unidade = computed(() => this.param('unidade'));
  readonly ordem = computed(() => this.param('ordem'));
  readonly agrupar = computed(() => this.param('agrupar'));
  /** ?tipo= index into types, ?valor= a band of the number the list is ordered by, ?direto= the buyer's least direct-award % (never ranks by it). */
  readonly tipo = computed(() => this.param('tipo'));
  readonly tipoSel = computed(() => { const i = Number(this.tipo()); return this.tipo() !== undefined && this.tipo() !== '' && i >= 0 && i < (this.data()?.types.length ?? 0) ? i : -1; });
  readonly bands = [{ key: '', label: 'Todos os valores', min: 0, max: Infinity }, { key: 'a', label: 'Até 100 mil €', min: 0, max: 1e5 }, { key: 'b', label: '100 mil a 1 M€', min: 1e5, max: 1e6 }, { key: 'c', label: '1 a 10 M€', min: 1e6, max: 1e7 }, { key: 'd', label: '10 M€ ou mais', min: 1e7, max: Infinity }];
  readonly valorSel = computed(() => this.bands.some(b => b.key && b.key === this.param('valor')) ? this.param('valor')! : '');
  readonly contratosMin = computed(() => { const n = Number(this.param('contratos')); return [10, 100, 1000].includes(n) ? n : 0; });
  readonly diretoMin = computed(() => { const n = Number(this.param('direto')); return [25, 50, 75].includes(n) ? n : 0; });
  /** ?subset=10: only the N biggest by the chosen order (a tile above the chart). */
  readonly subset = computed(() => this.param('subset'));
  readonly subsetN = computed(() => { const n = Number(this.subset()); return n > 0 ? n : 0; });
  /** ?abrir=NIF: the row opened in place, one at a time. */
  readonly abrir = computed(() => this.param('abrir') ?? null);

  /* ---------- the theme filter (docs/design.md §6.6): a public buyer passes through its ministry (SIOE, the row's own column) and
     the budget area that ministry runs (AREA_MINISTRIES). A supplier has no ministry, so under a theme only public bodies are listed. */
  private readonly pm = toSignal(this.route.paramMap);
  /** ?tema=social&sub=saude, or /tema/social/entidades (the theme fixed by the path: no control, and the ✕ leaves the theme). */
  private readonly rt = computed(() => { this.qp(); this.pm(); return themeFromRoute(this.route); });
  readonly themeF = computed(() => this.rt().filter);
  readonly themeFixed = computed(() => this.rt().fixed);
  readonly themeOn = computed(() => themeFilterOn(this.themeF()));
  /** A sub-theme with no budget area (Agricultura, Assuntos externos, Reforma do Estado) has no ministry, so no body. */
  readonly noArea = computed(() => this.themeOn() && filterAreas(this.themeF())!.size === 0);
  /** Per ministry of the file (by position): does it pass the theme. */
  private readonly minPass = computed(() => (this.data()?.ministries ?? []).map(n => matchesMinistry(n, this.themeF())));
  setTheme(f: ThemeFilter): void { this.set(themeQuery(f, this.themeFixed())); }
  clearTheme(): void { if (this.themeFixed()) leaveTheme(this.router, this.route, 'entidades'); else this.setTheme(NO_THEME_FILTER); }
  /** Bodies per theme and sub-theme under the other filters: from the head's counts per ministry while only the head is loaded. */
  readonly themeCounts = computed(() => {
    const d = this.data(), h = this.head(), m = new Map<string, number>();
    if (!d) return m;
    const per = h ? h.by[this.papelSel()].min : d.ministries.map(() => 0);
    if (!h) for (const r of this.matching('theme')) if (r[MIN] >= 0) per[r[MIN]]++;
    d.ministries.forEach((name, i) => {
      const a = ministryArea(name), s = a ? THEME_SUBS.find(t => t.area === a) : undefined;
      if (!s || !per[i]) return;
      m.set(s.theme, (m.get(s.theme) ?? 0) + per[i]);
      m.set(s.theme + ':' + s.key, (m.get(s.theme + ':' + s.key) ?? 0) + per[i]);
    });
    return m;
  });

  /** First the head (~30 kB: the biggest names of every role and the counts of all), so the page paints at once; the full list follows behind it. */
  private readonly topFile = toSignal(this.derived.entidadesTop$);
  /** D4: the country's EU funds (fundos.json), for «Recebem fundos»'s key numbers. */
  private readonly fundos = toSignal(this.derived.fundos$);
  /** The full list (~5 MB) is fetched only when something needs it: a search or filter (needsFull), «Ver mais» past the head's rows, or the CSV (WP12 sets this). */
  readonly wantFull = signal(false);
  private readonly analytics = inject(AnalyticsService);
  /** The CSV was asked for while only the head is loaded: it goes out when the full list arrives. */
  readonly csvPending = signal(false);
  csv(): void { this.csvPending.set(true); this.wantFull.set(true); }
  private readonly csvEffect = effect(() => {
    if (!this.csvPending() || this.head() || this.needsFull() || !this.fullFile()) return;
    untracked(() => { this.csvPending.set(false); this.writeCsv(); });
  });
  /** Every name as filtered (not only the rows shown), with the filters and the sources in the file's header. */
  private writeCsv(): void {
    const d = this.data(), ro = this.orderLabel();
    if (!d) return;
    const n = (v: number | undefined): string | number => v === undefined || v < 0 ? '' : v;
    const papel = this.papeis.find(p => p.key === this.papelSel())!.label;
    const th = this.themeOn() ? themeFilterLabel(this.themeF()) : null;
    downloadCsv({
      screen: 'Entidades', url: this.router.url, sources: d.sources,
      filters: [`Mostrar: ${papel}`, this.q() && `Pesquisa: ${this.q()}`, this.minSel() >= 0 && `Ministério: ${d.ministries[this.minSel()]}`, this.unitSel() === -2 ? 'Tipo de unidade: fora do SIOE' : this.unitSel() >= 0 && `Tipo de unidade: ${d.units[this.unitSel()]}`, th && `Tema: ${th}`, this.subsetN() && `Os ${this.subsetN()} maiores`, `Ordem: por ${ro}`].filter((x): x is string => !!x),
      head: ['NIF', 'Nome', 'Tipo de unidade', 'Ministério', 'Contratos como comprador', 'Valor comprado (€)', 'Contratos como vendedor', 'Valor vendido (€)', 'Comprador: sem concurso (%)', 'Vendedor: sem concurso (%)', 'Fundos europeus pagos (€)', 'Fundos europeus comprometidos (€)'],
      rows: this.listed().map(r => [r[0], r[1], r[10] >= 0 ? d.units[r[10]] : '', r[9] >= 0 ? d.ministries[r[9]] : '', r[2], r[3], r[4], r[5], n(r[6]), n(r[7]), r[11] ?? 0, r[12] ?? 0])
    });
    this.analytics.event('download', { path: '/entidades' });
  }
  private readonly fullFile = toSignal(toObservable(this.wantFull).pipe(
    filter(Boolean), take(1), switchMap(() => this.derived.entidadesLista$)));
  private readonly wantFullEffect = effect(() => {
    if (this.needsFull() || (this.head() && this.count() > this.chartRows().length && this.total() > this.chartRows().length)) this.wantFull.set(true);
  });
  readonly data = computed(() => this.fullFile() ?? this.topFile() ?? (this.fullFile() === undefined ? undefined : null));
  /** The head, while it is all there is. */
  private readonly head = computed((): EntidadesTop | null => this.fullFile() ? null : this.topFile() ?? null);
  /** A search, a ministry, a kind of unit or a grouping needs every row: the head cannot answer it. */
  readonly needsFull = computed(() => !!this.head() && (!!this.q() || this.minSel() >= 0 || this.unitSel() !== -1 || this.extraOn() || !!this.group() || this.themeOn()));
  /** Names in the list as filtered: counted from all rows even while only the head is loaded. */
  readonly total = computed(() => { const h = this.head(); return h && !this.needsFull() && !this.subsetN() ? h.by[this.papelSel()].n : this.listed().length; });
  readonly allCount = computed(() => this.head()?.total ?? this.data()?.rows.length ?? 0);
  readonly nf = nf;
  readonly eur = eurS;
  readonly min = Math.min;
  readonly PAGE = PAGE;
  readonly GROUP_ROWS = GROUP_ROWS;
  readonly orgTypeRule = ORG_TYPE_RULE;
  /** A buyer's type: the colour of its org type, named by SIOE's own label. None for a supplier or a build without SIOE: never guessed. */
  typeOf(r: EntidadeRow): { label: string; color: string } | null {
    const d = this.data(), t = d?.withTypes && r[TYPE] >= 0 ? d.types[r[TYPE]] : null;
    return t ? { label: t.label, color: orgColor(sioeType(t.key)) } : null;
  }
  /** The key under the filters: every type of the file, by its org type (two SIOE types can share one colour). */
  readonly typesKey = computed(() => { const d = this.data(); return d?.withTypes ? orgTypeKey(d.types.map(t => sioeType(t.key))) : []; });
  readonly orders = ORDERS;
  readonly papeis = [{ key: '', label: 'Todos', idx: 0 }, { key: 'compra', label: 'Compram', idx: 1 }, { key: 'vende', label: 'Vendem', idx: 2 }, { key: 'fundos', label: 'Recebem fundos', idx: 3 }];
  readonly count = signal(FIRST);

  private readonly title = pageTitle(
    () => 'Entidades: empresas e organismos',
    () => 'Todas as empresas e organismos públicos com contratos no Portal BASE, por ministério, tipo de unidade e valor: o que compram e o que vendem ao Estado.'
  );

  /** D4 «Recebem fundos» only when the build filled the fund columns (withFunds). */
  readonly papelSel = computed(() => this.papel() === 'compra' || this.papel() === 'vende' || (this.papel() === 'fundos' && !!this.data()?.withFunds) ? this.papel()! : '');
  readonly minSel = computed(() => { const i = Number(this.ministerio()); return this.ministerio() !== undefined && this.ministerio() !== '' && i >= 0 && i < (this.data()?.ministries.length ?? 0) ? i : -1; });
  /** -1 all, -2 outside SIOE, else the position in `units`. */
  readonly unitSel = computed(() => {
    if (this.unidade() === 'fora') return -2;
    const i = Number(this.unidade());
    return this.unidade() !== undefined && this.unidade() !== '' && i >= 0 && i < (this.data()?.units.length ?? 0) ? i : -1;
  });
  /** EU funds are money, not contracts: under «Recebem fundos» the list is by the funds paid only. */
  readonly orderOptions = computed(() => this.papelSel() === 'fundos' ? [{ key: 'valor', label: 'Mais recebido' }] : ORDERS);
  readonly order = computed(() => this.orderOptions().some(o => o.key === this.ordem()) ? this.ordem()! : 'valor');
  readonly orderLabel = computed(() => this.orderOptions().find(o => o.key === this.order())!.label.toLowerCase());
  /** Grouping needs the SIOE columns; grouping by what is already filtered would be one group, so it is not applied. */
  readonly group = computed((): 'ministerio' | 'unidade' | '' => {
    const g = this.agrupar();
    return this.data()?.withTypes && ((g === 'ministerio' && this.minSel() < 0) || (g === 'unidade' && this.unitSel() === -1)) ? g : '';
  });
  readonly extraOn = computed(() => this.tipoSel() >= 0 || !!this.valorSel() || !!this.diretoMin() || !!this.contratosMin());
  readonly anyFilter = computed(() => !!this.q() || this.minSel() >= 0 || this.unitSel() !== -1 || this.extraOn() || !!this.subsetN() || this.themeOn());
  private readonly words = computed(() => fold(this.q() ?? '').split(/\s+/).filter(w => w.length >= 2));
  /** Search text per row: filled in idle slices once the full list is in, or on the first search (never 60 000 in one block). */
  private readonly keyOf = new Map<EntidadeRow, string>();
  private key(r: EntidadeRow): string {
    let k = this.keyOf.get(r);
    if (k === undefined) this.keyOf.set(r, k = searchKey(r[NAME]));
    return k;
  }
  private warmKeys(rows: EntidadeRow[], from = 0): void {
    const idle = (globalThis as { requestIdleCallback?: (f: () => void) => number }).requestIdleCallback ?? ((f: () => void) => setTimeout(f, 50));
    idle(() => {
      if (this.fullFile()?.rows !== rows) return;
      const end = Math.min(rows.length, from + KEY_SLICE);
      for (let i = from; i < end; i++) this.key(rows[i]);
      if (end < rows.length) this.warmKeys(rows, end);
    });
  }
  private readonly warm = effect(() => { const f = this.fullFile(); if (f) untracked(() => this.warmKeys(f.rows)); });
  /** The search as one test (null without a search): a NIF prefix for digits, else every word in the folded name. */
  private readonly qTest = computed((): ((r: EntidadeRow) => boolean) | null => {
    const q = (this.q() ?? '').trim(), words = this.words();
    if (!q) return null;
    if (/^\d{3,9}$/.test(q)) return r => r[NIF].startsWith(q);
    return r => { const k = this.key(r); return words.every(w => k.includes(w)); };
  });
  private readonly outIdx = computed(() => this.data()?.types.findIndex(t => t.key === 'out') ?? -1);

  /** The rows left by every filter but `skip` (the counts on a chip or an option are what it would show with the others kept). */
  private matching(skip: 'papel' | 'min' | 'unit' | 'theme' | null, ignoreQ = false): EntidadeRow[] {
    const d = this.data();
    if (!d) return [];
    const qt = ignoreQ ? null : this.qTest();
    const p = this.papelSel(), m = this.minSel(), u = this.unitSel(), out = this.outIdx(), th = skip !== 'theme' && this.themeOn(), pass = this.minPass();
    const ti = this.tipoSel(), band = this.bands.find(b => b.key === this.valorSel())!, dm = this.diretoMin(), vf = this.valueF();
    return d.rows.filter(r =>
      (!qt || qt(r)) &&
      (ti < 0 || r[TYPE] === ti) && (!band.key || (vf(r) >= band.min && vf(r) < band.max)) && (!dm || r[BD] >= dm) && (!this.contratosMin() || this.contractsF()(r) >= this.contratosMin()) &&
      (skip === 'papel' || !p || (p === 'compra' ? r[BC] > 0 : p === 'vende' ? r[SC] > 0 : (r[FP] ?? 0) > 0)) &&
      (skip === 'min' || m < 0 || r[MIN] === m) &&
      (skip === 'unit' || u === -1 || (u === -2 ? r[TYPE] === out : r[UNIT] === u)) &&
      (!th || (r[MIN] >= 0 && pass[r[MIN]])));
  }
  readonly facets = computed(() => {
    const h = this.head();
    if (h) {
      // fundsOnly: written by tools/lib/entidades-top.mjs since 30 Oct 2026; -1 (not known) in an older head, until the full list is in.
      const b = h.by[this.papelSel()], only = (h.by[''] as { fundsOnly?: number }).fundsOnly ?? -1;
      return { papel: [h.by[''].n, h.by['compra'].n, h.by['vende'].n, h.by['fundos'].n, only], min: b.min, unit: b.unit, fora: b.fora };
    }
    const d = this.data();
    // papel[4]: neither buys nor sells in these years: listed for its EU funds alone (paid, or only approved).
    const papel = [0, 0, 0, 0, 0], min = (d?.ministries ?? []).map(() => 0), unit = (d?.units ?? []).map(() => 0);
    let fora = 0;
    for (const r of this.matching('papel')) { papel[0]++; if (r[BC] > 0) papel[1]++; if (r[SC] > 0) papel[2]++; if ((r[FP] ?? 0) > 0) papel[3]++; if (!r[BC] && !r[SC]) papel[4]++; }
    for (const r of this.matching('min')) if (r[MIN] >= 0) min[r[MIN]]++;
    for (const r of this.matching('unit')) { if (r[UNIT] >= 0) unit[r[UNIT]]++; if (r[TYPE] === this.outIdx() && this.outIdx() >= 0) fora++; }
    return { papel, min, unit, fora };
  });

  /** The number the list is ordered by, for one row: contracts or value, as buyer, seller or both. */
  private readonly valueF = computed(() => valueFn(this.papelSel()));
  private readonly contractsF = computed(() => contractsFn(this.papelSel()));
  private readonly metricF = computed(() => this.order() === 'contratos' ? this.contractsF() : this.valueF());
  private metric(r: EntidadeRow): number { return this.metricF()(r); }

  /** The row's bar: the number the list is ordered by, against the biggest of the list. */
  pct(r: EntidadeRow): number {
    const top = this.chartRows()[0];
    return top ? 100 * Math.max(0, this.metric(r)) / Math.max(1, this.metric(top)) : 0;
  }
  /** The biggest 40 of the list as filtered now (more becomes a smear of slivers): one bar each, by the number the list is ordered by (never a score). */
  readonly barItems = computed((): BarItem[] => {
    const byCount = this.order() === 'contratos';
    return this.chartRows().slice(0, 40).map(r => ({ key: r[NIF], label: r[NAME], value: this.metric(r), text: byCount ? nf(this.metric(r)) + ' contratos' : eurS(this.metric(r)), sub: this.unitLine(r) || undefined }));
  });
  /** The bar of the name the list is searched for by NIF (after a click on a bar): the chart keeps every bar and only lights that one. */
  readonly picked = computed(() => this.q() && this.barItems().find(b => b.key === this.q())?.key || null);
  /** A bar: the list is searched for that NIF, so its row is the one shown. */
  findEntity(nif: string): void {
    this.set({ q: nif, subset: null });
    setTimeout(() => document.getElementById('lista')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
  }
  /** The key numbers, as Deputados has them: how many names, how many buy, how many sell. */
  readonly plain = computed((): FinCount[] => {
    const d = this.data();
    if (!d) return [];
    // Under a theme: the public bodies of its ministries (the list's own count), named; buyers and sellers among them.
    const th = this.themeOn() && !this.head() ? themeFilterLabel(this.themeF()) : null;
    // «Recebem fundos»: the dates of the PRR's projects and the PT2030's execution, the whole country (F5, F7); without them, the usual three.
    const fu = this.fundos(), t = fu?.prr.timing;
    if (this.papelSel() === 'fundos' && !th && t) {
      const when = t.asOf ? ' (lista de ' + ptDate(t.asOf) + ')' : '';
      const out: FinCount[] = [
        { n: nf(t.overdue), label: 'PRR: prazo passado, sem data de conclusão na lista', info: `Projetos do PRR sem data de conclusão na lista de projetos e com a data prevista de conclusão já passada, de ${nf(t.open)} sem data de conclusão e ${nf(t.projects)} na lista${when}. São as datas da lista, não a razão.` },
        { n: nf(t.late), label: 'PRR: concluídos depois do previsto', info: `Projetos do PRR concluídos depois da data prevista, de ${nf(t.finished)} concluídos${when}. ${nf(t.loans)} dos ${nf(t.projects)} projetos são empréstimos (${eurS(t.loanEuros)}); os outros são subvenções.` }
      ];
      const pt = fu!.pt2030;
      if (pt.execution != null && pt.costApproved != null && pt.costExecuted != null) out.push({ n: (pt.execution > 0 && pt.execution < 10 ? dec(pt.execution) : nf(Math.round(pt.execution))) + '%', label: 'PT2030: custo executado', info: `Custo total elegível executado (${eurS(pt.costExecuted)}) sobre o aprovado (${eurS(pt.costApproved)}), em todas as operações do Portugal 2030${pt.asOf ? ' (lista de ' + ptDate(pt.asOf) + ')' : ''}. Por operação pode passar de 100%, como a lista o indica.` });
      return out;
    }
    if (th) return [
      { n: nf(this.matching('papel').length), label: 'Organismos, ' + th.label, info: 'Organismos públicos cujo ministério (SIOE) tutela uma área do Orçamento deste tema. Os fornecedores não têm ministério e não entram.' },
      { n: nf(this.facets().papel[1]), label: 'Compram' },
      { n: nf(this.facets().papel[2]), label: 'Vendem' }
    ];
    return [
      { n: nf(this.allCount()), label: 'Entidades', info: 'Com pelo menos 3 contratos públicos (ou 1 M€ em contratos) em ' + d.years.join(' e ') + (d.withFunds ? ', ou que receberam fundos europeus (PRR, Portugal 2030)' : '') + ': cada uma tem a sua página.' },
      { n: nf(this.facets().papel[1]), label: 'Compram', info: 'Entidades que compraram como adjudicantes no Portal BASE: organismos públicos e também misericórdias, escolas privadas e empresas que contratam por concurso público.' },
      { n: nf(this.facets().papel[2]), label: 'Vendem', info: 'Empresas e organismos que venderam em contratos públicos (como adjudicatários). Uma entidade pode comprar e vender.' }
    ];
  });

  /**
   * "os 10 maiores têm X% do valor": only for buyers or sellers ordered by value over the whole list. With "Todos" a contract
   * between two listed entities would count twice (bought and sold), and under another order "maiores" would not mean money.
   */
  readonly concentration = computed(() => {
    if (!this.papelSel() || this.order() !== 'valor' || this.subsetN()) return null;
    const h = this.head();
    if (h) return h.conc[this.papelSel()] ?? null;
    const l = this.chartRows(), v = this.valueF();
    const total = l.reduce((t, r) => t + v(r), 0);
    return total > 0 && l.length > 20 ? Math.round(100 * l.slice(0, 10).reduce((t, r) => t + v(r), 0) / total) : null;
  });

  valueOf(r: EntidadeRow): number { return this.valueF()(r); }
  private contractsOf(r: EntidadeRow): number { return this.contractsF()(r); }
  /** Every row the filters leave but the search, in the chosen order; ties always fall to the NIF (R16). Sorted once: the list
   *  below is this order with the search applied (a filter keeps the order), so a keystroke never sorts 60 000 rows again. */
  private readonly ranked = computed(() => {
    if (this.head() && (this.minSel() >= 0 || this.unitSel() !== -1 || this.group() || this.themeOn())) return [];
    const f = this.metricF();
    return this.matching(null, true).sort((a, b) => f(b) - f(a) || (a[NIF] < b[NIF] ? -1 : 1));
  });
  private cut(rows: EntidadeRow[]): EntidadeRow[] { return this.subsetN() ? rows.slice(0, this.subsetN()) : rows; }
  readonly listed = computed(() => {
    if (this.needsFull()) return [];
    const qt = this.qTest();
    return qt ? this.cut(this.ranked().filter(qt)) : this.chartRows();
  });
  /** The chart's names: the same list without the search, so a click on a bar (which searches its NIF) leaves the chart whole. */
  readonly chartRows = computed(() => this.cut(this.ranked()));
  readonly chartTotal = computed(() => { const h = this.head(); return h && !this.subsetN() && this.chartRows().length ? h.by[this.papelSel()].n : this.chartRows().length; });
  readonly shown = computed(() => this.listed().slice(0, this.count()));

  /** The listed rows cut by ministry or kind of unit, the biggest group (by what its rows add up to) first; rows keep the chosen order inside. */
  readonly groups = computed(() => {
    const g = this.group(), d = this.data(), v = this.valueF();
    if (!g || !d) return [];
    const by = new Map<number, EntidadeRow[]>();
    for (const r of this.listed()) { const k = g === 'ministerio' ? r[MIN] : r[UNIT]; (by.get(k) ?? by.set(k, []).get(k)!).push(r); }
    const none = g === 'ministerio' ? 'Sem ministério' : 'Sem tipo de unidade';
    return [...by].map(([index, rows]) => ({
      key: index, index, rows, name: index >= 0 ? (g === 'ministerio' ? d.ministries[index] : d.units[index]) : none,
      euros: rows.reduce((s, r) => s + v(r), 0)
    })).sort((a, b) => b.euros - a.euros || (a.name < b.name ? -1 : 1));
  });
  readonly shownGroups = computed(() => this.groups().slice(0, Math.max(8, this.count() - FIRST + 8)));
  /** A group's heading becomes the filter, so the whole group is one list. */
  open(g: { index: number }): void {
    this.set(this.group() === 'ministerio' ? { ministerio: g.index, agrupar: null } : { unidade: g.index, agrupar: null });
  }
  sub(contracts: number, direct: number): string {
    return `${nf(contracts)} ${contracts === 1 ? 'contrato' : 'contratos'}${direct >= 0 ? ` · ${direct}% sem concurso` : ''}`;
  }
  /** Phone row: the number the list is ordered by, beside the name. */
  phoneTotal(r: EntidadeRow): string {
    return this.order() === 'contratos' && this.papelSel() !== 'fundos' ? nf(this.contractsOf(r)) + ' contratos' : eurS(this.valueOf(r));
  }
  /** Phone row's one muted line: the ministry (else the kind of unit; the unit when the ministry is already the group or the filter), then the other number. */
  phoneMeta(r: EntidadeRow): string {
    const d = this.data()!, n = this.contractsOf(r);
    const unit = r[UNIT] >= 0 ? d.units[r[UNIT]] : '', byMin = this.group() === 'ministerio' || this.minSel() >= 0;
    const who = !byMin && r[MIN] >= 0 ? d.ministries[r[MIN]] : unit;
    const other = this.papelSel() === 'fundos' ? 'pagos de ' + eurS(r[FC] ?? 0)
      : this.order() === 'contratos' ? eurS(this.valueOf(r)) : `${nf(n)} ${n === 1 ? 'contrato' : 'contratos'}`;
    return who ? who + ' · ' + other : other;
  }
  showBuy(r: EntidadeRow): boolean { return r[BC] > 0 && this.papelSel() !== 'vende' && this.papelSel() !== 'fundos'; }
  showSell(r: EntidadeRow): boolean { return r[SC] > 0 && this.papelSel() !== 'compra' && this.papelSel() !== 'fundos'; }
  /** "Instituto Público · Ministério da Saúde" (SIOE's words), or the bucket when SIOE has no unit. */
  unitLine(r: EntidadeRow): string {
    const d = this.data()!;
    const parts = [r[UNIT] >= 0 ? d.units[r[UNIT]] : '', r[MIN] >= 0 ? d.ministries[r[MIN]] : ''].filter(Boolean);
    return parts.length ? parts.join(' · ') : r[TYPE] === this.outIdx() && r[BC] > 0 ? 'Fora do SIOE' : '';
  }

  readonly receipts = computed(() => {
    const d = this.data();
    if (!d) return [];
    // The receipts are keyed ("sioe:3f2a…"): read by their base id.
    const FUNDS: Record<string, [string, string]> = {
      'prr-entidades': ['Fundos europeus: PRR, por entidade', 'nif_entidade, papel_entidade, valor_contratado, valor_pago'],
      'prr-projetos': ['Fundos europeus: PRR, projetos', 'cd_projeto, ds_projeto'],
      'pt2030-operacoes': ['Fundos europeus: PT2030, operações', 'Nif Beneficiário, Fundo Aprovado, Fundo Pago']
    };
    // D4 «Recebem fundos»: the key numbers' receipts (fundos.json), before the files of the list.
    const fu = this.fundos(), t = fu?.prr.timing, extra: ReceiptItem[] = [];
    if (this.papelSel() === 'fundos' && t) {
      extra.push({ label: 'PRR: sem data de conclusão na lista, com o prazo previsto passado', value: `${nf(t.overdue)} de ${nf(t.open)}`, src: { ...t.src, source: sourceKey(fu!.sources, t.src.source) } });
      extra.push({ label: 'PRR: concluídos depois do previsto', value: `${nf(t.late)} de ${nf(t.finished)}`, src: { ...t.src, source: sourceKey(fu!.sources, t.src.source) } });
      const pt = fu!.pt2030;
      if (pt.exec && pt.costApproved != null && pt.costExecuted != null) extra.push({ label: 'PT2030: custo elegível executado, de aprovado', value: `${eurS(pt.costExecuted)} de ${eurS(pt.costApproved)}`, src: { ...pt.exec, source: sourceKey(fu!.sources, pt.exec.source) } });
    }
    return [...extra, ...d.sources.map(s => {
      const id = s.id.split(':')[0], fund = FUNDS[id];
      return {
        label: id === 'sioe' ? 'SIOE (ministério e tipo de unidade)' : fund ? fund[0] : `Contratos de ${id.replace(/^base-/, '').slice(0, 4)}`,
        value: `${nf(this.allCount())} empresas e organismos`,
        src: { source: s.id, field: id === 'sioe' ? 'Ministério/Secretaria Regional, Tipo de Entidade' : fund ? fund[1] : 'adjudicante, adjudicatarios, precoContratual, tipoprocedimento', rule: fund ? FUNDS_RULE : RULE }
      };
    })];
  });

  /** Opening a row keeps the list as it is (no reset of «Ver mais»). */
  toggleRow(nif: string): void {
    void this.router.navigate([], { queryParams: { abrir: this.abrir() === nif ? null : nif }, queryParamsHandling: 'merge', replaceUrl: true });
  }
  /** The opened row's tiles, from the list's own row: what it buys and sells (the direct-award share only from 30 contracts), its EU funds. */
  openFacts(r: EntidadeRow): EntidadeFact[] {
    const out: EntidadeFact[] = [], n = (c: number) => `${nf(c)} ${c === 1 ? 'contrato' : 'contratos'}`;
    if (r[BC] > 0) out.push({ label: 'Compra', value: eurS(r[BE]), sub: n(r[BC]) });
    if (r[BC] > 0 && r[6] >= 0) out.push({ label: 'Compra sem concurso', value: r[6] + '%', sub: 'dos contratos' });
    if (r[SC] > 0) out.push({ label: 'Vende', value: eurS(r[SE]), sub: n(r[SC]) });
    if (r[SC] > 0 && r[7] >= 0) out.push({ label: 'Vende sem concurso', value: r[7] + '%', sub: 'dos contratos' });
    if ((r[FP] ?? 0) > 0 || (r[FC] ?? 0) > 0) out.push({ label: 'Fundos europeus', value: eurS(r[FP] ?? 0), sub: 'pagos de ' + eurS(r[FC] ?? 0) });
    return out;
  }
  /** The side the opened row shows: the list's filter, else the bigger in euros. */
  openSide(r: EntidadeRow): 'buyer' | 'supplier' {
    const p = this.papelSel();
    return p === 'compra' ? 'buyer' : p === 'vende' ? 'supplier' : r[BE] >= r[SE] ? 'buyer' : 'supplier';
  }

  set(q: Record<string, string | number | null>): void {
    this.count.set(FIRST);
    void this.router.navigate([], { queryParams: q, queryParamsHandling: 'merge', replaceUrl: true });
  }
  /** Limpar: every filter of the bar, the theme too (inside a theme page the theme stays: the ✕ on its chip leaves it). */
  clear(): void { this.set({ q: null, ministerio: null, unidade: null, tipo: null, valor: null, direto: null, contratos: null, subset: null, ...(this.themeFixed() ? {} : { tema: null, sub: null }) }); }
  /** A tile: the list narrows to the N biggest by the chosen number. */
  pickTop(n: number): void {
    this.set({ q: null, subset: n });
    setTimeout(() => document.getElementById('lista')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  }
  readonly papelOptions = computed(() => this.papeis.filter(p => p.key !== 'fundos' || this.data()?.withFunds).map(p => ({ key: p.key, label: p.label + ' · ' + nf(this.facets().papel[p.idx]) })));
  /** What a tile's «Os 10» are: «maiores, por valor», «com mais contratos», «que mais receberam». */
  readonly topWords = computed(() => this.papelSel() === 'fundos' ? 'que mais receberam' : this.order() === 'contratos' ? 'com mais contratos' : 'maiores, por valor');
  /** The chart's two ends named, so 40 bars read as a ranking of names: «1.º Nome · 1,2 mil M€» … «40.º · 9 M€». */
  readonly axisHi = computed(() => { const b = this.barItems()[0]; return b ? `1.º ${b.label} · ${b.text}` : 'maior'; });
  readonly axisLo = computed(() => { const l = this.barItems(); return l.length > 1 ? `${l.length}.º · ${l[l.length - 1].text}` : ''; });
}
