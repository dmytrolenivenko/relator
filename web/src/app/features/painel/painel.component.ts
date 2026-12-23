import { SectionHeadComponent } from '../../shared/ui/section-head.component';
import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { DerivedService } from '../../core/data/derived.service';
import { FollowService } from '../../core/reader/follow.service';
import { InfoComponent } from '../../core/ui/info.component';
import { SwitchComponent } from '../../shared/switch.component';
import { FLOW_REST, FlowComponent, FlowLink, FlowNode, FlowPick } from '../../shared/viz/flow.component';
import { MonthItem, MonthStackComponent } from '../../shared/viz/month-stack.component';
import { RankCardComponent, RankRow } from '../../shared/viz/rank-card.component';
import { TileItem, TileMapComponent } from '../../shared/viz/tile-map.component';
import { norm } from '../../shared/viz/viz.util';
import { nf } from '../barometro/barometro.util';
import { BASE_URL, catShort, eurS } from '../financas/fin-format';
import { fold } from '../../core/util/text';
import { AgendaShard } from '../../core/models/derived.models';
import { FinHeadComponent } from '../financas/fin-head.component';
import { FinNextComponent } from '../financas/fin-next.component';
import { StatCell, StatStripComponent } from '../../shared/ui/stat-strip.component';
import { AnalyticsService } from '../../core/site/analytics.service';
import { END_NOTE, ExportRow, downloadCalendar, downloadCsv } from './agenda.rules';
import { ConcursosService } from '../../core/data/concursos.service';
import { Tender } from '../../core/models/concursos.models';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { FiltersComponent } from '../../shared/filters/filters.component';
import { FilterChange, FilterDef, FilterOrder, FilterValues, keyToTheme, themeToKey } from '../../shared/filters/filters.model';
import { TENDER_NOTE, TENDER_ORDERS, TenderOrder, dateText, daysWord, sortTenders, stillOpen, timeLeft, todayIso } from './concursos.rules';
import { LIST_PAGE } from '../../core/site/list-page';
import { NO_THEME_FILTER, ThemeFilter, matchesMinistry, themeFilterLabel, themeFilterOn, themeOf } from '../../core/site/themes';
import { leaveTheme, themeFromRoute, themeQuery } from '../../core/site/theme-route';
import { OrowComponent, OrowNameComponent } from '../../shared/orow/orow.component';
import { MONTHS_SHORT, dateNum } from '../../core/format';
import { MoreComponent } from '../../shared/ui/more.component';

const monthLabel = (k: string): string => `${MONTHS_SHORT[Number(k.slice(5, 7)) - 1]} ${k.slice(2, 4)}`;
type Dim = 'd' | 'c' | 'k' | 'm';
const KIND_SHORT = ['concurso', 'consulta prévia', 'sem concurso', 'outro tipo'];
/** The key of the grey node that holds what the named buyers or holders do not: never picked, always last. */
const OTHER = '_outros';
/** One contract of the list, from the panel's biggest contracts or from a district's whole file. `endIso`: a month or a day. */
interface ContractRow {
  id: string; h: string; e: number; k: number; mo: number; endIso: string; end: string;
  buyer: string; buyerNif: string; buyerPage: boolean; holder: string; holderNif: string; holderPage: boolean; more: number;
  cat: string; code: string; cpv: string; slug: string; obj: string; where: string; place: string;
  /** The buyer's and holders' names, folded, for the search (national list only). */
  names?: string;
}

/**
 * O meu mercado, as one panel: the contracts that end in the next twelve months, drawn four ways that answer each other. A calendar
 * (when), a map of the districts (where), cards (what, how it was awarded) and ribbons from buyers to holders (who). Every chart is
 * also a filter: pick a month, a district, a category or a way of awarding and all the others redraw for it (each chart ignores its own
 * filter, so it still shows the others to pick). The picture is in the address (?d= ?c= ?k= ?m= ?lens= ?p=); the list of contracts is one button away.
 */
@Component({
  selector: 'vp-painel',
  standalone: true,
  imports: [SectionHeadComponent, MoreComponent, RouterLink, OrowComponent, OrowNameComponent, InfoComponent, SwitchComponent, FlowComponent, MonthStackComponent, RankCardComponent, TileMapComponent, FinHeadComponent, FinNextComponent, StatStripComponent, SourceChipComponent, FiltersComponent],
  template: `
    <div class="fin-page">
    <vp-fin-head screen="oportunidades" [files]="[file(), tenders()]">
      <ng-container top>
        @if (file(); as f) {
          <!-- What the charts chose, one chip each: a click on × lets it go (the charts set them, so the bar below has no selects for them). -->
          @if (chips().length) {
            <div class="active" role="group" aria-label="Filtros escolhidos nos gráficos">
              @for (x of chips(); track x.key) {
                <button type="button" class="chip" [attr.aria-label]="'Tirar filtro ' + x.label" (click)="drop(x.key)">{{ x.label }}<span aria-hidden="true">×</span></button>
              }
              @if (chips().length > 1) { <button type="button" class="link" (click)="clear()">ver todo o país</button> }
            </div>
          }
          <!-- Under a theme only the theme (docs/design.md §6.6): these market totals say no buyer, so they go. -->
          @if (!themeOn()) { <vp-stat-strip [cells]="plain()" /> }
        }
      </ng-container>
    </vp-fin-head>
    @if (file(); as f) {
      <!-- As "O que fez cada partido" on /partidos: what to see (one chart at a time), the count, tiles that narrow everything, the chart.
           Market-wide (no buyer behind the bars): not shown under a theme. -->
      @if (!themeOn()) {
      <section class="sec" aria-labelledby="h-ends">
        <vp-section-head id="h-ends" title="Contratos a terminar" [note]="'até ' + monthLabel(f.months[f.months.length - 1])">
          <vp-info label="Sobre estes contratos">Contratos de serviços e de locação de 5 000 € ou mais, de qualquer comprador público, com fim previsto até {{ monthLabel(f.months[f.months.length - 1]) }} e sem contrato seguinte registado. Cada gráfico é também um filtro: escolhe um mês, um distrito, uma categoria ou uma forma de atribuição, e o resto da página (a lista incluída) mostra só isso.</vp-info>
        </vp-section-head>
        <vp-switch label="Ver" [options]="views" [value]="view()" (pick)="set({ ver: $event === 'quando' ? null : $event })" />
        <div class="wk-sum">
          <p class="wk-when"><b>{{ nf(allN()) }}</b> contratos · parte do valor por forma de atribuição</p>
          <div class="wk-tiles" role="group" aria-label="Como foram atribuídos">
            @for (i of [0, 1, 2, 3]; track i) {
              <button type="button" class="wk-tile" [class.on]="k() === i" [attr.aria-pressed]="k() === i" (click)="set({ k: k() === i ? null : i })">
                <span><i [style.background]="'var(--kind-' + i + ')'"></i></span><b>{{ share(kindE()[i], allE()) }}</b><span>{{ kindName(i) }} · {{ eur(kindE()[i]) }}</span>
              </button>
            }
          </div>
        </div>
        @switch (view()) {
          @case ('quando') {
            <vp-month-stack [months]="months()" [only]="k() >= 0 ? k() : null" [selected]="m() || null" (pick)="pickTo({ m: m() === $event ? null : $event })" />
            <ul class="wk-legend">@for (i of [0, 1, 2, 3]; track i) { <li><i [style.background]="'var(--kind-' + i + ')'"></i>{{ kindLabel(i) }}</li> }</ul>
            <p class="hint how">Como ler <vp-info label="Como ler este gráfico">Cada coluna é um mês: o valor dos contratos que terminam nele, por forma de atribuição; {{ whenSay() }}. Clica num mês para ver só esses contratos.</vp-info></p>
          }
          @case ('onde') {
            <vp-switch label="Cor" [options]="lensOptions" [value]="lens()" (pick)="set({ lens: $event === 'e' ? null : $event })" />
            <vp-tile-map [items]="tiles()" [palette]="lens() === 'direto' ? 'warn' : 'green'" [selected]="d() || null" label="Distritos" (pick)="pickTo({ d: d() === $event ? null : $event })" />
            <p class="hint how">Como ler <vp-info label="Como ler este gráfico">Cada quadrado é um distrito, no seu lugar no mapa; {{ whereSay() }}. {{ islands() }} Clica num distrito para ver só os seus contratos.</vp-info></p>
          }
          @case ('o-que') {
            <vp-rank-card heading="O que abre" [rows]="categoryRows()" [selected]="c() || null" [fold]="10" (pick)="pickTo({ c: c() === $event ? null : $event })">{{ catSay() }}</vp-rank-card>
            <p class="hint how">Como ler <vp-info label="Como ler este gráfico">Cada linha é uma categoria, pelo valor dos contratos que terminam. Clica numa para ver só os seus contratos.</vp-info></p>
          }
          @case ('quem') {
            <vp-flow [left]="flow().left" [right]="flow().right" [links]="flow().links" [selected]="pick()" leftCaption="Quem compra" rightCaption="Quem tem o contrato hoje" [height]="520" label="Compradores e fornecedores dos maiores contratos a terminar" (pick)="setPick($event)" />
            <ol class="phone-list">
              @for (n of flow().left; track n.key) { @if (n.key !== other) { <li><button type="button" (click)="setPick({ side: 'l', key: n.key })"><b>{{ n.label }}</b><span>{{ n.text }} · {{ n.sub }}</span></button></li> } }
            </ol>
            @if (detail(); as x) {
              <div class="panel">
                <div class="panel-head">
                  <h3>@if (x.page) { <a [routerLink]="['/entidade', x.nif]">{{ x.name }}</a> } @else { {{ x.name }} }</h3>
                  <span class="acts">
                    @if (x.nif !== other) { <button type="button" class="follow" [attr.aria-pressed]="follow.isFollowing(x.nif)" (click)="follow.toggle(x.nif, x.name)">{{ follow.isFollowing(x.nif) ? 'A seguir' : 'Seguir' }}</button> }
                    <button type="button" class="x" (click)="set({ p: null })">Fechar</button>
                  </span>
                </div>
                <div class="mixbar" role="img" [attr.aria-label]="x.aria">@for (q of x.kinds; track q.i) { @if (q.n) { <i [style.flex-grow]="q.n" [style.background]="'var(--kind-' + q.i + ')'"></i> } }</div>
                <p class="hint">{{ eur(x.euros) }} em {{ nf(x.contracts) }} {{ x.contracts === 1 ? 'contrato' : 'contratos' }} · {{ x.side === 'l' ? 'a quem lhe fornece' : 'a quem lhe compra' }}</p>
                <vp-rank-card [heading]="x.nif === other ? (x.side === 'l' ? 'A quem fornecem, mais' : 'A quem compram, mais') : x.side === 'l' ? 'Quem lhe fornece' : 'Quem lhe compra'" [rows]="x.rows" [fold]="6"></vp-rank-card>
              </div>
            }
            <p class="hint how">Como ler <vp-info label="Como ler este gráfico">Cada fita liga um comprador público ao fornecedor que tem hoje o contrato, da largura do valor; só os {{ nf(bigCount()) }} maiores contratos. Clica num nome para o seguir.</vp-info></p>
          }
        }
      </section>
      }

      <!-- The charts above choose a slice; here the same slice as a list, narrowed further by name, value and order. -->
      <section class="sec" id="contratos" aria-label="Os contratos">
        <!-- The shared filter panel (Parlamento's look): name, value and order, each named. District, category, way of
             awarding and month come from the charts and show as chips above. -->
        <vp-filters [defs]="filterDefs()" [values]="filterValues()" [order]="filterOrder" (changed)="onFilter($event)" (cleared)="clearAll()">
          <p hits class="hits" role="status">@if (!full() && !d()) { @if (listRows().length === bigCount()) { Os <b>{{ nf(bigCount()) }}</b> maiores contratos } @else { <b>{{ nf(listRows().length) }}</b> dos {{ nf(bigCount()) }} maiores contratos } } @else { <b>{{ nf(listRows().length) }}</b> {{ listRows().length === 1 ? 'contrato' : 'contratos' }} }@if (listRows().length) { · {{ eur(listEuros()) }} } @if (dLabel()) { · {{ dLabel() }} }@if (cLabel()) { · {{ cLabel() }} }@if (k() >= 0) { · {{ kindName(k()) }} }@if (m()) { · termina em {{ monthLabel(m()) }} } @if (listRows().length) { · <button type="button" class="link" (click)="csv()">Folha de cálculo (CSV)</button>@if (full()) { · <button type="button" class="link" (click)="ics()">Calendário (.ics)</button> } }
          <vp-info label="Sobre esta lista">@if (full()) { Todos os contratos de {{ dLabel() }} com fim previsto até {{ monthLabel(f.months[f.months.length - 1]) }} e sem contrato seguinte registado. } @else { Os {{ nf(bigCount()) }} maiores contratos do país. Escolha um distrito para ver todos os seus contratos, com o objeto de cada um e o calendário. } {{ endNote }}</vp-info></p>
        </vp-filters>
        @if (shardLoading()) { <p class="hint" data-loading>A carregar os contratos de {{ dLabel() }}…</p> }
        @if (themeOn()) { <p class="hint th-note">Só os compradores dos ministérios deste tema, pelo NIF (SIOE). Os gráficos e os totais do mercado não dizem quem comprou, por isso não aparecem com um tema.</p> }
        <ol class="orows">
          @for (r of listRows().slice(0, limit()); track r.id + r.h) {
            <li vp-orow [open]="openId() === r.id + r.h" [key]="r.id + r.h" [label]="r.buyer" (toggle)="toggleOpen(r.id + r.h)">
              <div class="crow">
                <span class="who"><vp-orow-name>{{ r.buyer }}</vp-orow-name><small>tem hoje: {{ r.holder }}@if (r.more) { e mais {{ r.more }} }</small></span>
                <span class="cat">{{ r.cat }}</span>
                <span class="kind"><i [style.background]="'var(--kind-' + r.k + ')'"></i>{{ kindName(r.k) }}</span>
                <span class="end">{{ r.end }}</span>
                <span class="eur">{{ eur(r.e) }}</span>
                <span class="ph-meta"><i [style.background]="'var(--kind-' + r.k + ')'"></i>{{ r.cat }} · {{ kindName(r.k) }} · {{ r.end }}</span>
              </div>
              @if (openId() === r.id + r.h) {
                <!-- An opened contract (level 2), the same parts as every opened row (.od, styles.css): what it is, its facts, who, two
                     actions; the first leads to the contract's page (level 3, /contrato/:id, where Seguir o comprador now lives). -->
                <div orow-open class="od">
                  @if (r.obj) { <p class="od-what">{{ r.obj }}</p> }
                  <dl class="od-facts">
                    <div><dt>Valor</dt><dd>{{ eur(r.e) }}</dd></div>
                    <div><dt>Termina</dt><dd>{{ r.end }}</dd></div>
                    <div><dt>Como foi atribuído</dt><dd><i class="od-dot" [style.background]="'var(--kind-' + r.k + ')'"></i>{{ kindName(r.k) }}</dd></div>
                    <div><dt>Categoria</dt><dd>{{ r.cat }}</dd></div>
                    @if (r.place) { <div><dt>Distrito</dt><dd>{{ r.place }}</dd></div> }
                  </dl>
                  <div class="od-who">
                    @if (r.buyerPage) { <a class="od-card" [routerLink]="['/entidade', r.buyerNif]"><small>Quem compra</small><b>{{ r.buyer }} ›</b></a> } @else { <span class="od-card"><small>Quem compra</small><b>{{ r.buyer }}</b></span> }
                    @if (r.holderPage) { <a class="od-card" [routerLink]="['/entidade', r.holderNif]"><small>Quem tem o contrato hoje</small><b>{{ r.holder }}@if (r.more) { e mais {{ r.more }} } ›</b></a> } @else { <span class="od-card"><small>Quem tem o contrato hoje</small><b>{{ r.holder }}@if (r.more) { e mais {{ r.more }} }</b></span> }
                  </div>
                  <p class="od-acts">
                    <a class="lrow-go" [routerLink]="['/contrato', r.id]" [queryParams]="{ d: r.place ? r.slug : null }">Ver página completa ›</a>
                    <a class="lrow-alt" [href]="base(r.id)" target="_blank" rel="noopener">Portal BASE ↗</a>
                  </p>
                </div>
              }
            </li>
          } @empty { <li><p class="hint">Nenhum contrato com estes filtros. <button type="button" class="link" (click)="clearAll()">Limpar filtros</button></p></li> }
        </ol>
        @if (listRows().length > limit()) {
          <vp-more [shown]="limit()" [total]="listRows().length" [step]="listPage" (more)="limit.set(limit() + listPage)" />
        }
      </section>

      <!-- D8: what can be bid for now. The same rows as the contracts above (each opens in place); the category chosen in the charts
           narrows it too. The notices name no district, so a chosen district does not. -->
      @if (tenders(); as tf) {
      <section class="sec" id="concursos" aria-labelledby="h-abertos">
        <vp-section-head id="h-abertos" title="Concursos abertos agora" [note]="cLabel()" [src]="tenderReceipts()" srcTitle="Concursos abertos" />
        <!-- The list's own bar (docs/design.md §6.5): search, category, base price, procedure, time left, theme, order. Its keys start
             with t (?tq, ?tvalor, ?tmodelo, ?tprazo, ?tordem) so they never narrow the contracts above; category and theme are the page's. -->
        <vp-filters [defs]="tenderDefs()" [values]="tenderValues()" [order]="tenderOrder()" (changed)="onTender($event)" (cleared)="clearTenders()">
          <p hits class="hits" role="status"><b>{{ nf(openTenders().length) }}</b>@if (tenderFiltered()) { de {{ nf(allOpenTenders()) }} } {{ openTenders().length === 1 ? 'concurso aberto' : 'concursos abertos' }}@if (tenderEuros()) { · {{ eur(tenderEuros()) }} de preço base }@if (d()) { · de todo o país: os anúncios não dizem o distrito }
            <vp-info label="Sobre estes concursos">Concursos públicos anunciados no Diário da República (Portal BASE) com o prazo para propostas ainda a correr, de todos os compradores públicos. {{ tenderNote }} Anúncios publicados até {{ tf.newestNotice ? dateText(tf.newestNotice) : '—' }}.</vp-info></p>
        </vp-filters>
        <ol class="orows">
          @for (t of openTenders().slice(0, tLimit()); track t.id) {
            <li vp-orow [open]="openId() === 't:' + t.id" [key]="'t:' + t.id" [label]="t.name" (toggle)="toggleOpen('t:' + t.id)">
              <div class="crow">
                <span class="who"><vp-orow-name>{{ t.name }}</vp-orow-name><small class="t-what">{{ t.description }}</small></span>
                <span class="cat">{{ tenderCat(t) }}</span>
                <span class="kind">{{ t.urgent ? 'Urgente' : t.model }}</span>
                <span class="end">{{ timeLeft(t) }}@if (t.window != null) { <small>prazo de {{ daysWord(t.window) }}</small> }</span>
                <span class="eur">{{ t.price === null ? '—' : eur(t.price) }}</span>
                <span class="ph-meta">{{ tenderCat(t) }} · {{ t.urgent ? 'Urgente' : t.model }} · {{ timeLeft(t) }}@if (t.window != null) { (prazo de {{ daysWord(t.window) }}) }</span>
              </div>
              @if (openId() === 't:' + t.id) {
                <div orow-open class="od">
                  @if (t.description) { <p class="od-what">{{ t.description }}</p> }
                  <dl class="od-facts">
                    <div><dt>Preço base</dt><dd>{{ t.price === null ? 'sem preço base no anúncio' : eur(t.price) }}</dd></div>
                    <div><dt>Propostas até</dt><dd>{{ dateText(t.deadline) }} · {{ timeLeft(t) }}</dd></div>
                    <!-- T8: the days the notice gave, beside this buyer's median and the country's (facts beside a reference, no ranking). -->
                    @if (t.window != null) { <div><dt>Dias para propostas</dt><dd>{{ daysWord(t.window) }}</dd></div> }
                    @if (windowRef(t); as w) { <div><dt>Mediana do comprador</dt><dd>{{ w }}</dd></div> }
                    <div><dt>Procedimento</dt><dd>{{ t.model ?? '—' }}@if (t.urgent) { (urgente) }</dd></div>
                    @if (t.types.length) { <div><dt>Tipo de contrato</dt><dd>{{ t.types.join(', ') }}</dd></div> }
                    <div><dt>Categoria</dt><dd>{{ tenderCat(t) }}</dd></div>
                    <div><dt>Anunciado</dt><dd>{{ dateText(t.published) }}@if (t.changed) { · com alteração }</dd></div>
                    @if (t.lots) { <div><dt>Lotes</dt><dd>{{ t.lots }}</dd></div> }
                    @if (t.documents && t.dr) { <div><dt>Anúncio</dt><dd><a [href]="t.dr" target="_blank" rel="noopener">Diário da República ↗</a></dd></div> }
                  </dl>
                  <div class="od-who">
                    @if (t.page) { <a class="od-card" [routerLink]="['/entidade', t.nif]"><small>Quem compra</small><b>{{ t.name }} ›</b></a> } @else { <span class="od-card"><small>Quem compra</small><b>{{ t.name }}</b></span> }
                  </div>
                  <p class="od-acts">
                    <button type="button" class="od-btn" [attr.aria-pressed]="follow.isFollowing(t.nif)" (click)="follow.toggle(t.nif, t.name)">{{ follow.isFollowing(t.nif) ? '♥ A seguir o comprador' : '♡ Seguir o comprador' }}</button>
                    @if (t.documents) { <a class="lrow-alt" [href]="t.documents" target="_blank" rel="noopener">Peças do procedimento ↗</a> }
                    @else if (t.dr) { <a class="lrow-alt" [href]="t.dr" target="_blank" rel="noopener">Anúncio no Diário da República ↗</a> }
                  </p>
                </div>
              }
            </li>
          } @empty { <li><p class="hint">Nenhum concurso aberto @if (cLabel()) { em {{ cLabel() }} } neste momento.</p></li> }
        </ol>
        @if (openTenders().length > tLimit()) {
          <vp-more [shown]="tLimit()" [total]="openTenders().length" [step]="listPage" (more)="tLimit.set(tLimit() + listPage)" />
        }
      </section>
      }

      <vp-fin-next screen="oportunidades" [extra]="[{ label: 'Quem compra sem concurso, ministério a ministério', link: '/contratos' }]">Dados: Portal BASE, contratos de serviços e de locação de 5 000 € ou mais, publicados até {{ f.asOf }}, e anúncios de concursos.</vp-fin-next>
    } @else if (file() === null) {
      <p class="hint">Os contratos a terminar não estão disponíveis.</p>
    } @else {
      <p class="hint" data-loading>A carregar…</p>
    }
    </div>
  `,
  styles: `
    :host { display: block; min-width: 0; }
    .answer { margin: 0; font-size: 18px; line-height: 1.45; color: var(--muted); max-width: 70ch; }
    .answer b { color: var(--ink); font-size: 26px; font-weight: 600; margin-right: 2px; }
    .wk-tile.on { border-color: var(--green); background: var(--green-soft); }
    .wk-tile > span:first-child i { display: inline-block; width: 9px; height: 9px; border-radius: 2px; }
    .kinds { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); }
    .kinds > button { text-align: left; padding: 10px 16px; border: 0; border-left: 1px solid var(--line); background: none; font: inherit; color: var(--ink); cursor: pointer; transition: background .15s; }
    .kinds > button:first-child { border-left: 0; padding-left: 0; }
    .kinds > button:hover, .kinds > button.on { background: var(--green-soft); }
    .kinds > button.w.on, .kinds > button.w:hover { background: var(--warn-soft); }
    .kinds b { display: block; font-size: 28px; line-height: 1.15; font-weight: 600; font-variant-numeric: normal; }
    .kinds .w b { color: var(--warn); }
    .kinds span { font-size: 13px; color: var(--muted); }
    .th-note { margin: 0; }
    .active { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 0 0 4px; }
    .chip { display: inline-flex; align-items: center; gap: 8px; min-height: 40px; max-width: 100%; padding: 0 8px 0 14px; border: 1px solid var(--green); border-radius: 99px; background: var(--green-soft); color: var(--green); font: 600 14px var(--sans); cursor: pointer; text-align: left; }
    .chip span { display: inline-grid; place-items: center; width: 24px; height: 24px; border-radius: 50%; font-size: 18px; line-height: 1; }
    .chip:hover span, .chip:focus-visible span { background: var(--green); color: var(--game-ink); }
    .active .link { min-height: 40px; }
    .go { font-weight: 600; font-size: 14px; margin-left: 6px; }
    .legend { display: flex; flex-wrap: wrap; gap: 4px 12px; font-size: 13px; color: var(--muted); }
    .legend i { display: inline-block; width: 9px; height: 9px; margin-right: 5px; border-radius: 3px; }
    .duo { display: grid; grid-template-columns: minmax(0, 520px) minmax(0, 1fr); gap: 24px; align-items: start; }
    .panel { display: grid; gap: 12px; padding: 16px 18px; border: 1px solid var(--line); border-radius: 12px; background: var(--surface); animation: rv-fade .3s var(--ease-move) both; }
    .panel-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; gap: 8px; }
    .panel-head h3 { margin: 0; font-size: 20px; font-weight: 600; } .panel-head h3 a { color: var(--green); text-decoration: none; }
    .acts { display: inline-flex; gap: 8px; }
    .follow, .x { min-height: 36px; padding: 0 14px; border-radius: 6px; font: 600 13px var(--sans); cursor: pointer; }
    .follow { color: var(--green); background: var(--surface); border: 1px solid var(--line-strong); } .follow[aria-pressed="true"] { background: var(--green-soft); border-color: var(--green); }
    .x { border: 0; background: var(--band); } .x:hover { background: var(--green-soft); color: var(--green); }
    .mixbar { display: flex; height: 12px; gap: 2px; border-radius: 6px; overflow: hidden; } .mixbar i { display: block; min-width: 3px; }
    .crow { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 1.2fr) 130px 104px 90px; gap: 4px 14px; align-items: center; padding: 10px 6px; }
    .crow .who { display: grid; min-width: 0; } .crow small { font-size: 13px; color: var(--muted); }
    .crow .cat, .crow .end { font-size: 14px; color: var(--muted); }
    /* T8: under how long is left, the days the notice gave. */
    .crow .end small { display: block; font-size: 12px; }
    .crow .kind { font-size: 13px; } .crow .kind i { display: inline-block; width: 8px; height: 8px; margin-right: 6px; border-radius: 2px; }
    .crow .eur { text-align: right; font-weight: 600; font-variant-numeric: normal; }
    /* A tender's row names what is bought under the buyer: two lines at most, the whole text when it opens. */
    .crow .t-what { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
    @media (max-width: 720px) { .crow { grid-template-columns: minmax(0, 1fr) auto; } .crow .cat, .crow .kind, .crow .end { grid-column: 1; } .crow .eur { grid-row: 1; grid-column: 2; } }
    .phone-list { display: none; list-style: none; margin: 0; padding: 0; }
    .phone-list button { width: 100%; display: grid; gap: 2px; padding: 10px 4px; border: 0; border-bottom: 1px solid var(--line); background: none; font: inherit; text-align: left; cursor: pointer; }
    .phone-list b { color: var(--green); } .phone-list span { font-size: 13px; color: var(--muted); }
    @media (max-width: 900px) { .duo { grid-template-columns: minmax(0, 1fr); } }
    @media (max-width: 640px) { .phone-list { display: block; } .kinds b { font-size: 22px; } }
    @media (prefers-reduced-motion: reduce) { .panel { animation: none; } }
    .ph-meta { display: none; }
    /*
     * Phone: a contract or tender is three lines at most, edge to edge: the buyer and the amount, who has it now (or what is bought)
     * in one line, then category · way of awarding · when in one muted line; a chevron in its own column. The files are a desk thing.
     */
    @media (max-width: 560px) {
      .hits { display: block; }
      .crow { grid-template-columns: minmax(0, 1fr) auto; gap: 2px 12px; padding: 14px 0; }
      .crow .who { grid-area: 1 / 1; gap: 2px; }
      .crow .who vp-orow-name { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; font-size: 16px; line-height: 1.3; }
      .crow .who small, .crow .t-what { display: block; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; font-size: 13px; color: var(--ink); }
      .crow .eur { grid-area: 1 / 2; align-self: start; font-size: 16px; }
      .crow .cat, .crow .kind, .crow .end { display: none; }
      .crow .ph-meta { grid-area: 2 / 1 / 3 / 3; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; font-size: 13px; color: var(--muted); }
      .crow .ph-meta i { display: inline-block; width: 8px; height: 8px; margin-right: 6px; border-radius: 2px; }
      :host ::ng-deep .orow.open .crow .who vp-orow-name { -webkit-line-clamp: unset; }
      /* What it opens, flat on the band: facts as label / value rows, who as link rows, the actions as two pills. */
      .od-facts { grid-template-columns: minmax(0, 1fr); border: 0; border-radius: 0; background: none; }
      .od-facts > div { display: flex; justify-content: space-between; align-items: baseline; gap: 16px; padding: 9px 0; background: none; box-shadow: none; border-bottom: 1px solid var(--line); }
      .od-facts dt { flex: none; font-size: 13px; }
      .od-facts dd { font-size: 15px; text-align: right; }
      .od-who { gap: 0; }
      .od-card { padding: 10px 0; border: 0; border-bottom: 1px solid var(--line); border-radius: 0; background: none; }
      .od-card b { font-size: 15px; }
      .od-btn { flex: 1 1 150px; white-space: nowrap; justify-content: center; min-height: 44px; padding: 0 10px; border-radius: 22px; text-align: center; }
    }
  `
})
export class PainelComponent {
  private readonly derived = inject(DerivedService);
  private readonly router = inject(Router);
  private readonly analytics = inject(AnalyticsService);
  private readonly route = inject(ActivatedRoute);
  readonly follow = inject(FollowService);
  readonly nf = nf;
  readonly eur = eurS;
  readonly monthLabel = monthLabel;
  readonly catShort = catShort;

  readonly file = toSignal(this.derived.painel$);
  private readonly q = toSignal(this.route.queryParamMap.pipe(map(p => ({ d: p.get('d') ?? '', c: p.get('c') ?? '', k: p.get('k'), m: p.get('m') ?? '', lens: p.get('lens') ?? '', p: p.get('p') ?? '', ver: p.get('ver') ?? '', abrir: p.get('abrir') ?? '', q: p.get('q') ?? '', valor: p.get('valor') ?? '', ordem: p.get('ordem') ?? '', tordem: p.get('tordem') ?? '', tq: p.get('tq') ?? '', tvalor: p.get('tvalor') ?? '', tmodelo: p.get('tmodelo') ?? '', tprazo: p.get('tprazo') ?? '' }))), { initialValue: { d: '', c: '', k: null as string | null, m: '', lens: '', p: '', ver: '', abrir: '', q: '', valor: '', ordem: '', tordem: '', tq: '', tvalor: '', tmodelo: '', tprazo: '' } });
  readonly endNote = END_NOTE;

  /** The old O meu mercado's choice (?o= a CPV division or group, ?distrito=) is this panel's category and district. */
  private readonly legacy = (() => {
    const p = this.route.snapshot.queryParamMap, o = p.get('o'), dist = p.get('distrito');
    if (o || dist) queueMicrotask(() => this.set({ o: null, distrito: null, ver: null, c: o ? o.slice(0, 2) : null, d: dist || null }, true));
    return true;
  })();

  /** The chart shown (Partidos' "Ver"): one at a time. */
  readonly lensOptions = [{ key: 'e', label: 'Valor' }, { key: 'direto', label: 'Sem concurso' }];
  readonly views = [{ key: 'quando', label: 'Quando' }, { key: 'onde', label: 'Onde' }, { key: 'o-que', label: 'O que' }, { key: 'quem', label: 'Quem compra a quem' }];
  readonly view = computed(() => this.views.some(v => v.key === this.q().ver) ? this.q().ver : 'quando');
  /** The picture, in the address. */
  readonly d = computed(() => this.file()?.districts.some(x => x.slug === this.q().d) ? this.q().d : '');
  readonly c = computed(() => this.file()?.divisions.some(x => x.code === this.q().c) ? this.q().c : '');
  readonly k = computed(() => { const v = Number(this.q().k); return this.q().k !== null && v >= 0 && v < 4 ? v : -1; });
  readonly m = computed(() => this.file()?.months.includes(this.q().m) ? this.q().m : '');
  readonly lens = computed(() => this.q().lens === 'direto' ? 'direto' as const : 'e' as const);
  readonly pick = computed((): FlowPick | null => { const v = this.q().p; return v.length > 3 && (v[0] === 'b' || v[0] === 'h') && v[1] === ':' ? { side: v[0] === 'b' ? 'l' : 'r', key: v.slice(2) } : null; });
  readonly anyFilter = computed(() => !!(this.d() || this.c() || this.m()) || this.k() >= 0);

  /* ---------- the theme filter (docs/design.md §6.6): a contract or tender passes when its buyer's ministry (tutelas.json, SIOE) runs
     a budget area of the theme. The charts and key numbers are counts without the buyer, so they stay the whole market (said on screen). */
  private readonly tutelas = toSignal(this.derived.tutelas$);
  private readonly qpAll = toSignal(this.route.queryParamMap);
  private readonly pm = toSignal(this.route.paramMap);
  /** ?tema=social&sub=saude, or /tema/social/mercado (the theme fixed by the path: no control, and the ✕ leaves the theme). */
  private readonly rt = computed(() => { this.qpAll(); this.pm(); return themeFromRoute(this.route); });
  readonly themeF = computed(() => this.rt().filter);
  readonly themeFixed = computed(() => this.rt().fixed);
  readonly themeOn = computed(() => themeFilterOn(this.themeF()));
  /** Does a buyer pass the theme: by its NIF's ministry; a buyer outside SIOE (municipalities, companies) never passes a theme. */
  private readonly buyerPass = computed(() => {
    const f = this.themeF(), t = this.tutelas();
    if (!themeFilterOn(f)) return (_: string) => true;
    const pass = (t?.ministries ?? []).map(m => matchesMinistry(m.name, f));
    return (nif: string) => { const i = t?.buyers[nif]; return i !== undefined && !!pass[i]; };
  });
  setTheme(f: ThemeFilter): void { this.set(themeQuery(f, this.themeFixed())); }
  clearTheme(): void { if (this.themeFixed()) leaveTheme(this.router, this.route, 'mercado'); else this.setTheme(NO_THEME_FILTER); }

  /** Every choice is a step in the history (back undoes it), except typing and the old addresses, which replace the step. */
  set(p: Record<string, string | number | null>, replace = false): void {
    if (['d', 'c', 'k', 'm', 'q', 'valor', 'ordem', 'tema', 'sub'].some(x => x in p)) this.limit.set(LIST_PAGE);
    void this.router.navigate([], { queryParams: p, queryParamsHandling: 'merge', replaceUrl: replace });
  }
  /** A pick in the month, district or category chart filters as set() does and, unless it was the undo, scrolls to the list it filtered. */
  pickTo(p: Record<string, string | null>): void {
    // The list is already on the page: move at the click, not after the navigation (a pause, then a jump).
    if (Object.values(p).some(v => v !== null)) document.getElementById('contratos')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    this.set(p);
  }
  clear(): void { this.set({ d: null, c: null, k: null, m: null, p: null }); }
  /** The filters of the list (vp-filters): the page keeps the state (the address), the bar draws it. District, category, way of awarding and month are also chosen in the charts above. */
  readonly filterDefs = computed((): FilterDef[] => {
    const f = this.file(), g = 'O contrato';
    if (!f) return [];
    const defs: FilterDef[] = [
      { kind: 'search', key: 'q', label: 'Procurar quem compra ou quem tem o contrato', placeholder: 'Procurar quem compra ou quem tem o contrato', placeholderPhone: 'Comprador ou fornecedor' },
      { kind: 'select', key: 'valor', label: 'Valor', primary: true, group: g, options: [{ value: '', label: 'Todos os valores' }, ...this.bands.map(b => ({ value: b.key, label: b.label }))] },
      // Where, what, how awarded and when: the same four slices the charts above choose, now also here (same address keys).
      { kind: 'select', key: 'd', label: 'Distrito', primary: true, group: g, options: [{ value: '', label: 'Todos os distritos' }, ...f.districts.map(x => ({ value: x.slug, label: x.label }))] },
      { kind: 'select', key: 'c', label: 'O que se compra', group: g, options: [{ value: '', label: 'Todas as categorias' }, ...f.divisions.map(x => ({ value: x.code, label: catShort(x.code, x.name) }))] },
      { kind: 'select', key: 'k', label: 'Como foi adjudicado', group: g, options: [{ value: '', label: 'Todos os procedimentos' }, ...[0, 1, 2, 3].map(i => ({ value: String(i), label: this.kindLabel(i) }))] },
      { kind: 'select', key: 'm', label: 'Mês', group: g, options: [{ value: '', label: 'Todos os meses' }, ...f.months.map(x => ({ value: x, label: monthLabel(x) }))] }
    ];
    // The site's theme filter (docs/design.md §6.6): the buyer's NIF → its ministry (SIOE) → budget area → theme.
    if (this.themeFixed()) defs.push({ kind: 'tag', key: 'tema', label: 'Tema' });
    else defs.push({ kind: 'theme', key: 'tema', label: 'Tema', group: g });
    return defs;
  });
  readonly filterValues = computed((): FilterValues => ({
    q: this.lq(), valor: this.band(), d: this.d(), c: this.c(), k: this.k() >= 0 ? String(this.k()) : '', m: this.m(), ordem: this.order(),
    tema: this.themeFixed() ? (themeFilterLabel(this.themeF())?.label ?? '') : themeToKey(this.themeF())
  }));
  readonly filterOrder: FilterOrder = { kind: 'select', key: 'ordem', label: 'Ordenar por', default: 'valor', options: [{ value: 'valor', label: 'Maior valor' }, { value: 'valor-asc', label: 'Menor valor' }, { value: 'fim', label: 'Termina primeiro' }] };
  onFilter(c: FilterChange): void {
    switch (c.key) {
      case 'q': this.typed(c.value); break;
      case 'tema': this.setTheme(keyToTheme(c.value)); break;
      case 'ordem': this.set({ ordem: c.value === 'valor' ? null : c.value }); break;
      default: this.set({ [c.key]: c.value === '' ? null : c.value });
    }
  }
  clearAll(): void { this.lq.set(''); this.set({ d: null, c: null, k: null, m: null, p: null, q: null, valor: null, ordem: null, ...(this.themeFixed() ? {} : { tema: null, sub: null }) }); }
  drop(key: Dim): void { this.set({ [key]: null }); }
  readonly other = OTHER;
  /** "Todos os outros" opens like a name: the panel then says who is in it (the biggest of the rest). */
  setPick(p: FlowPick): void { const v = (p.side === 'l' ? 'b:' : 'h:') + p.key; this.set({ p: this.q().p === v ? null : v }); }

  private readonly di = computed(() => this.file()?.districts.findIndex(x => x.slug === this.d()) ?? -1);
  private readonly ci = computed(() => this.file()?.divisions.findIndex(x => x.code === this.c()) ?? -1);
  private readonly mi = computed(() => this.file()?.months.indexOf(this.m()) ?? -1);

  /** Cells under every filter but `skip`: a chart ignores its own filter, so it still shows the others to pick. Without a district the
   * national cells count each contract once. */
  private rows(skip: Dim | null): { d: number; c: number; k: number; m: number; n: number; e: number }[] {
    const f = this.file();
    if (!f) return [];
    const di = skip === 'd' ? -1 : this.di(), ci = skip === 'c' ? -1 : this.ci(), ki = skip === 'k' ? -1 : this.k(), mi = skip === 'm' ? -1 : this.mi();
    const ok = (c: number, k: number, m: number) => (ci < 0 || c === ci) && (ki < 0 || k === ki) && (mi < 0 || m === mi);
    if (di < 0 && skip !== 'd') return f.national.filter(x => ok(x[0], x[1], x[2])).map(x => ({ d: -1, c: x[0], k: x[1], m: x[2], n: x[3], e: x[4] }));
    return f.cells.filter(x => (di < 0 || x[0] === di) && ok(x[1], x[2], x[3])).map(x => ({ d: x[0], c: x[1], k: x[2], m: x[3], n: x[4], e: x[5] }));
  }

  readonly tot = computed(() => this.rows(null).reduce((t, r) => ({ n: t.n + r.n, e: t.e + r.e }), { n: 0, e: 0 }));
  private readonly byKind = computed(() => {
    const n = [0, 0, 0, 0], e = [0, 0, 0, 0];
    for (const r of this.rows('k')) { n[r.k] += r.n; e[r.k] += r.e; }
    return { n, e };
  });
  readonly kindN = computed(() => this.byKind().n);
  readonly kindE = computed(() => this.byKind().e);
  /** Every way of awarding together under the other filters: the denominator of the four numbers on top. */
  readonly allN = computed(() => this.kindN().reduce((t, v) => t + v, 0));
  readonly allE = computed(() => this.kindE().reduce((t, v) => t + v, 0));
  kindName(i: number): string { return KIND_SHORT[i]; }
  kindLabel(i: number): string { return KIND_SHORT[i][0].toUpperCase() + KIND_SHORT[i].slice(1); }
  /** The chips over the key numbers: what the charts chose, in a few words each. */
  readonly chips = computed((): { key: Dim; label: string }[] => [
    ...(this.d() ? [{ key: 'd' as Dim, label: this.dLabel() }] : []),
    ...(this.c() ? [{ key: 'c' as Dim, label: this.cLabel() }] : []),
    ...(this.k() >= 0 ? [{ key: 'k' as Dim, label: this.kindLabel(this.k()) }] : []),
    ...(this.m() ? [{ key: 'm' as Dim, label: monthLabel(this.m()) }] : [])
  ]);
  share(a: number, b: number): string { return b > 0 ? `${Math.round(100 * a / b)}%` : '—'; }

  readonly big = computed(() => eurS(this.tot().e));
  readonly dLabel = computed(() => this.file()?.districts.find(x => x.slug === this.d())?.label ?? '');
  readonly cLabel = computed(() => (x => x ? catShort(x.code, x.name) : '')(this.file()?.divisions.find(x => x.code === this.c())));
  readonly say = computed(() => {
    const t = this.tot(), kn = this.kindN(), ke = this.kindE();
    if (!t.n) return 'Nenhum contrato com estes filtros.';
    const where = this.dLabel() ? ` em ${this.dLabel()}` : '', what = this.cLabel() ? `, ${this.cLabel().toLowerCase()}` : '', when = this.m() ? ` em ${monthLabel(this.m())}` : '';
    const direct = this.k() < 0 ? ` ${this.share(kn[2], t.n)} sem concurso (${eurS(ke[2])}).` : '';
    return `em ${nf(t.n)} contratos terminam${when}${where}${what}, sem contrato seguinte registado.${direct}`;
  });

  /** The key numbers, as Deputados has them, for the slice the filters chose: how much ends, in how many contracts. */
  readonly plain = computed((): StatCell[] => {
    const f = this.file(), t = this.tot();
    if (!f) return [];
    return [
      { n: eurS(t.e), label: `A terminar até ${monthLabel(f.months[f.months.length - 1])}`, info: `Contratos de serviços e de locação de 5 000 € ou mais com fim previsto até ${monthLabel(f.months[f.months.length - 1])} e ainda sem contrato seguinte registado. ` + END_NOTE },
      { n: nf(t.n), label: 'Contratos' },
      ...(this.tenders() ? [{ n: nf(this.openTenders().length), label: 'Concursos abertos agora', info: 'Concursos com o prazo para propostas ainda a correr, na lista no fim da página. ' + TENDER_NOTE }] : [])
    ];
  });

  /* ---------- open tenders (D8): the notices whose deadline has not passed for the reader, under the category chosen in the charts */
  readonly tenders = toSignal(inject(ConcursosService).file$);
  /** #concursos (the Finanças landing card links there): the router does not scroll by itself, so once the section is drawn, go. */
  private readonly fragment = toSignal(this.route.fragment);
  private readonly jump = effect(() => {
    if (this.fragment() === 'concursos' && this.file() && this.tenders()) setTimeout(() => document.getElementById('concursos')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  });
  private readonly today = todayIso();
  /** «Menos dias para propostas» only when the file carries the days (T8). */
  readonly tenderOrders = computed(() => TENDER_ORDERS.filter(o => o.key !== 'dias' || !!this.tenders()?.windows));
  readonly daysWord = daysWord;
  readonly tenderNote = TENDER_NOTE;
  readonly dateText = dateText;
  readonly tOrder = computed((): TenderOrder => this.q().tordem === 'valor' ? 'valor' : this.q().tordem === 'dias' && !!this.tenders()?.windows ? 'dias' : 'prazo');
  readonly tLimit = signal(LIST_PAGE);
  readonly listPage = LIST_PAGE;
  private readonly tenderLimitReset = effect(() => { this.c(); this.tOrder(); untracked(() => this.tLimit.set(10)); }, { allowSignalWrites: true });
  /** Open, in the category and theme of the page: what the list's own filters narrow. */
  private readonly baseTenders = computed((): Tender[] => {
    const pass = this.buyerPass();
    return (this.tenders()?.rows ?? []).filter(t => stillOpen(t, this.today) && (!this.c() || t.division === this.c()) && pass(t.nif));
  });
  readonly allOpenTenders = computed(() => this.baseTenders().length);
  readonly openTenders = computed((): Tender[] => {
    const { tq, tvalor, tmodelo, tprazo } = this.q(), q = fold(tq).trim(), band = this.bands.find(b => b.key === tvalor);
    const until = tprazo ? new Date(Date.parse(this.today) + Number(tprazo) * 86_400_000).toISOString().slice(0, 10) : '';
    const rows = this.baseTenders().filter(t => (!q || fold(`${t.name} ${t.description} ${t.id}`).includes(q))
      && (!band || (t.price !== null && t.price >= band.min && t.price < band.max))
      && (!tmodelo || (tmodelo === 'urgente' ? t.urgent : t.model === tmodelo))
      && (!until || t.deadline <= until));
    return sortTenders(rows, this.tOrder());
  });
  readonly tenderFiltered = computed(() => { const x = this.q(); return !!(x.tq || x.tvalor || x.tmodelo || x.tprazo); });
  /** The procedures the open notices name, most common first, with their counts. */
  private readonly tenderModels = computed(() => {
    const n = new Map<string, number>();
    for (const t of this.baseTenders()) if (t.model) n.set(t.model, (n.get(t.model) ?? 0) + 1);
    return [...n].sort((a, b) => b[1] - a[1]);
  });
  readonly tenderDefs = computed((): FilterDef[] => {
    const f = this.file(), g = 'O concurso', urgent = this.baseTenders().filter(t => t.urgent).length;
    const defs: FilterDef[] = [
      { kind: 'search', key: 'tq', label: 'Procurar concurso', placeholder: 'Procurar quem compra ou o que compra', placeholderPhone: 'Comprador ou objeto' },
      { kind: 'select', key: 'c', label: 'O que se compra', primary: true, group: g, options: [{ value: '', label: 'Todas as categorias' }, ...(f?.divisions ?? []).map(x => ({ value: x.code, label: catShort(x.code, x.name) }))] },
      { kind: 'select', key: 'tvalor', label: 'Preço base', primary: true, group: g, options: [{ value: '', label: 'Todos os preços base' }, ...this.bands.map(b => ({ value: b.key, label: b.label }))] },
      { kind: 'select', key: 'tmodelo', label: 'Procedimento', group: g, options: [{ value: '', label: 'Todos os procedimentos' }, ...this.tenderModels().map(([m, n]) => ({ value: m, label: m, count: n })), ...(urgent ? [{ value: 'urgente', label: 'Urgente', count: urgent }] : [])] },
      { kind: 'select', key: 'tprazo', label: 'Prazo para propostas', group: g, options: [{ value: '', label: 'Qualquer prazo' }, { value: '7', label: 'Fecha nos próximos 7 dias' }, { value: '30', label: 'Fecha nos próximos 30 dias' }] }
    ];
    if (this.themeFixed()) defs.push({ kind: 'tag', key: 'tema', label: 'Tema' });
    else defs.push({ kind: 'theme', key: 'tema', label: 'Tema', group: g });
    return defs;
  });
  readonly tenderValues = computed((): FilterValues => {
    const x = this.q();
    return { tq: x.tq, c: this.c(), tvalor: x.tvalor, tmodelo: x.tmodelo, tprazo: x.tprazo, tordem: this.tOrder() === 'prazo' ? '' : this.tOrder(),
      tema: this.themeFixed() ? (themeFilterLabel(this.themeF())?.label ?? '') : themeToKey(this.themeF()) };
  });
  readonly tenderOrder = computed((): FilterOrder => ({ kind: 'select', key: 'tordem', label: 'Ordenar por', default: '', options: this.tenderOrders().map(o => ({ value: o.key === 'prazo' ? '' : o.key, label: o.label })) }));
  onTender(c: FilterChange): void {
    if (c.key === 'tema') this.setTheme(keyToTheme(c.value));
    else this.set({ [c.key]: c.value || null }, c.key === 'tq');
    this.tLimit.set(LIST_PAGE);
  }
  clearTenders(): void { this.set({ tq: null, tvalor: null, tmodelo: null, tprazo: null, c: null, ...(this.themeFixed() ? {} : { tema: null, sub: null }) }); }
  readonly tenderEuros = computed(() => this.openTenders().reduce((s, t) => s + (t.price ?? 0), 0));
  timeLeft(t: Tender): string { return timeLeft(t, this.today); }
  tenderCat(t: Tender): string {
    const d = t.division ? this.file()?.divisions.find(x => x.code === t.division) : null;
    return t.division ? catShort(t.division, d?.name ?? t.division) : '—';
  }
  /** T8: this buyer's median days for proposals (over its procedures of the files read), with the country's beside it; none under the minimum. */
  windowRef(t: Tender): string | null {
    const w = this.tenders()?.windows, b = w?.buyers[t.nif];
    if (!w || !b) return null;
    return `${daysWord(b[0])} em ${nf(b[1])} anúncios${w.national.median !== null ? ` · país: ${daysWord(w.national.median)}` : ''}`;
  }
  readonly tenderReceipts = computed((): ReceiptItem[] => {
    const f = this.tenders();
    if (!f) return [];
    const items: ReceiptItem[] = f.srcs.map((src, i) => ({ label: `Anúncios de procedimentos de ${f.years[i]} (Portal BASE)`, value: `${nf(this.openTenders().length)} concursos abertos`, src: { ...src, rule: f.rules['open'] } }));
    const w = f.windows;
    if (w && f.rules['window'] && w.national.median !== null) items.push(...f.srcs.map((src, i) => ({ label: `Dias para propostas, mediana do país (${f.years[i]})`, value: `${daysWord(w.national.median!)} em ${nf(w.national.n)} anúncios`, src: { ...src, field: 'nifEntidade, tipoActo, PrazoPropostas', rule: f.rules['window'] } })));
    return items;
  });

  /* ---------- when */
  readonly months = computed((): MonthItem[] => {
    const f = this.file();
    if (!f) return [];
    const by = f.months.map(() => [0, 0, 0, 0]);
    for (const r of this.rows('m')) by[r.m][r.k] += r.e;
    return f.months.map((m, i) => ({ key: m, label: monthLabel(m), values: by[i], text: eurS(by[i].reduce((t, v) => t + v, 0)) }));
  });
  readonly whenSay = computed(() => {
    const ms = this.months().map(m => ({ k: m.key, e: m.values.reduce((t, v) => t + v, 0) })).sort((a, b) => b.e - a.e);
    return ms[0]?.e ? `o pico é em ${monthLabel(ms[0].k)}: ${eurS(ms[0].e)}` : '';
  });

  /* ---------- where */
  private readonly byDistrict = computed(() => {
    const f = this.file();
    if (!f) return [];
    const a = f.districts.map(() => ({ n: 0, e: 0, dn: 0 }));
    for (const r of this.rows('d')) { if (r.d < 0) continue; a[r.d].n += r.n; a[r.d].e += r.e; if (r.k === 2) a[r.d].dn += r.n; }
    return a;
  });
  readonly tiles = computed((): TileItem[] => {
    const f = this.file(), by = this.byDistrict(), l = this.lens();
    if (!f) return [];
    const val = (i: number) => l === 'e' ? by[i].e : by[i].n >= 30 ? by[i].dn / by[i].n : null;
    const vs = by.map((_, i) => val(i)).filter((v): v is number => v !== null);
    const hi = Math.max(1e-9, ...vs), lo = l === 'e' ? 0 : Math.min(...vs, 1);
    return f.districts.map((x, i): TileItem => {
      const v = val(i);
      return { slug: x.slug, label: x.label, tone: v === null ? null : norm(v, lo, hi), text: l === 'e' ? eurS(by[i].e) : v === null ? 'poucos' : `${Math.round(100 * v)}%` };
    }).filter((_, i) => by[i].n > 0 || true);
  });
  readonly islands = computed(() => {
    const f = this.file();
    return f && f.districts.some(x => x.slug.includes('regiao-autonoma')) ? 'As regiões autónomas aparecem na caixa de distrito.' : '';
  });
  /** The country's money under the filters other than the district, each contract once (painel.json `national`). */
  private readonly nationalE = computed(() => {
    const f = this.file();
    if (!f) return 0;
    const ci = this.ci(), ki = this.k(), mi = this.mi();
    return f.national.filter(x => (ci < 0 || x[0] === ci) && (ki < 0 || x[1] === ki) && (mi < 0 || x[2] === mi)).reduce((t, x) => t + x[4], 0);
  });
  readonly whereSay = computed(() => {
    const f = this.file(), by = this.byDistrict();
    if (!f) return '';
    const tot = this.nationalE() || 1;
    const top = by.map((x, i) => ({ i, e: x.e })).sort((a, b) => b.e - a.e)[0];
    return top && top.e ? `${f.districts[top.i].label} tem ${Math.round(100 * top.e / tot)}% do dinheiro` : '';
  });

  /* ---------- what */
  readonly categoryRows = computed((): RankRow[] => {
    const f = this.file();
    if (!f) return [];
    const a = f.divisions.map(() => ({ n: 0, e: 0, dn: 0 }));
    for (const r of this.rows('c')) { a[r.c].n += r.n; a[r.c].e += r.e; if (r.k === 2) a[r.c].dn += r.n; }
    const rows = f.divisions.map((x, i) => ({ x, ...a[i] })).filter(r => r.e > 0).sort((a2, b2) => b2.e - a2.e);
    const max = Math.max(1, rows[0]?.e ?? 1);
    return rows.map(r => ({ key: r.x.code, label: catShort(r.x.code, r.x.name), sub: `${nf(r.n)} contratos${r.n >= 30 ? ` · ${Math.round(100 * r.dn / r.n)}% sem concurso` : ''}`, pct: 100 * r.e / max, text: eurS(r.e), warn: this.lens() === 'direto' && r.n >= 30 && r.dn / r.n > .5 }));
  });
  readonly catSay = computed(() => {
    const r = this.categoryRows();
    if (!r.length) return '';
    const tot = this.rows('c').reduce((t, x) => t + x.e, 0) || 1;
    return `${r[0].label} é a maior, com ${eurS(this.rowEuros(r[0]))}${r[1] ? `; com ${r[1].label} são ${Math.round(100 * (this.rowEuros(r[0]) + this.rowEuros(r[1])) / tot)}% do valor` : ''}.`;
  });
  private rowEuros(r: RankRow): number {
    const f = this.file();
    return f ? this.rows('c').filter(x => f.divisions[x.c].code === r.key).reduce((t, x) => t + x.e, 0) : 0;
  }

  /* ---------- who: buyers and holders of the biggest contracts, under the same filters */
  private readonly pairs = computed(() => {
    const f = this.file();
    if (!f) return [];
    const di = this.di(), ci = this.ci(), ki = this.k(), mi = this.mi();
    const m = new Map<string, { b: number; h: number; e: number; n: number; k: number[] }>();
    for (const [, b, h, e, d, c, k, mo] of f.contracts) {
      if ((di >= 0 && d !== di) || (ci >= 0 && c !== ci) || (ki >= 0 && k !== ki) || (mi >= 0 && mo !== mi)) continue;
      const key = b + '>' + h, p = m.get(key) ?? { b, h, e: 0, n: 0, k: [0, 0, 0, 0] };
      p.e += e; p.n++; p.k[k]++; m.set(key, p);
    }
    return [...m.values()].sort((x, y) => y.e - x.e || x.b - y.b || x.h - y.h);
  });
  /** The eight named buyers and the eight named holders of the slice; everyone else is the grey «Todos os outros» of their side. */
  private readonly named = computed(() => {
    const pairs = this.pairs();
    const sum = (key: 'b' | 'h') => { const m = new Map<number, { i: number; e: number; n: number }>(); for (const p of pairs) { const x = m.get(p[key]) ?? { i: p[key], e: 0, n: 0 }; x.e += p.e; x.n += p.n; m.set(x.i, x); } return [...m.values()].sort((a, b) => b.e - a.e).slice(0, 8); };
    const B = sum('b'), H = sum('h');
    return { B, H, bs: new Set(B.map(x => x.i)), hs: new Set(H.map(x => x.i)) };
  });
  readonly flow = computed((): { left: FlowNode[]; right: FlowNode[]; links: FlowLink[] } => {
    const f = this.file(), pairs = this.pairs();
    if (!f || !pairs.length) return { left: [], right: [], links: [] };
    const { B, H, bs, hs } = this.named();
    const node = (x: { i: number; e: number; n: number }): FlowNode => ({ key: f.parties[x.i][0], label: f.parties[x.i][1], value: x.e, text: eurS(x.e), sub: `${nf(x.n)} ${x.n === 1 ? 'contrato' : 'contratos'}` });
    // Each side is a whole total (R29): what the eight named do not hold is one grey "Todos os outros", last, never ranked or picked.
    const key = (i: number, named: Set<number>) => named.has(i) ? f.parties[i][0] : OTHER;
    const name = (k: string) => k === OTHER ? 'todos os outros' : f.parties.find(x => x[0] === k)?.[1] ?? k;
    const agg = new Map<string, FlowLink>();
    for (const p of pairs) {
      const l = key(p.b, bs), r = key(p.h, hs), id = l + '>' + r, x = agg.get(id) ?? { l, r, value: 0, tone: 0, title: '' };
      x.value += p.e; if (l === OTHER || r === OTHER) x.color = FLOW_REST; agg.set(id, x);
    }
    const links = [...agg.values()].map(x => ({ ...x, title: `${name(x.l)} → ${name(x.r)}: ${eurS(x.value)}` }));
    const rest = (side: 'l' | 'r', named: unknown[]): FlowNode[] => {
      const set = side === 'l' ? bs : hs;
      const e = links.filter(x => x[side] === OTHER).reduce((t, x) => t + x.value, 0), n = pairs.filter(p => !set.has(side === 'l' ? p.b : p.h)).reduce((t, p) => t + p.n, 0);
      return e > 0 && named.length ? [{ key: OTHER, label: 'Todos os outros', value: e, text: eurS(e), sub: `${nf(n)} ${n === 1 ? 'contrato' : 'contratos'}`, color: FLOW_REST }] : [];
    };
    // Named pairs are never coloured by a rate: ribbons are plain, ordered by amount only.
    return { left: [...B.map(node), ...rest('l', B)], right: [...H.map(node), ...rest('r', H)], links };
  });
  /* ---------- a district chosen: all its contracts (the Agenda's shard), not only the biggest of the country */
  private readonly shard = signal<{ slug: string; file: AgendaShard | null } | null>(null);
  private readonly loadShard = effect(() => {
    const slug = this.d();
    if (!slug || this.shard()?.slug === slug) return;
    this.derived.agendaShard$(slug).subscribe(file => this.shard.set({ slug, file }));
  });
  /** The list is the district's whole file (true) or the country's biggest contracts (false). */
  readonly full = computed(() => !!this.d() && this.shard()?.slug === this.d() && !!this.shard()?.file);
  readonly shardLoading = computed(() => !!this.d() && this.shard()?.slug !== this.d());

  /* ---------- the list: the slice the charts chose, narrowed by name, value and order */
  /** The search box answers at once; the address follows a moment later (one history step per pause, not per letter). */
  /** A phone gets a shorter search placeholder (the long one is cut mid-word). */
  readonly phone = typeof matchMedia === 'function' && matchMedia('(max-width: 560px)').matches;
  readonly lq = signal(this.route.snapshot.queryParamMap.get('q') ?? '');
  private typing: ReturnType<typeof setTimeout> | null = null;
  typed(v: string): void {
    this.lq.set(v);
    if (this.typing) clearTimeout(this.typing);
    this.typing = setTimeout(() => { this.typing = null; this.set({ q: v.trim() || null }, true); }, 350);
  }
  /** Back, forward or a pasted address puts its words back in the box. */
  private readonly fromUrl = effect(() => { const q = this.q().q; untracked(() => { if (!this.typing && q.trim() !== this.lq().trim()) this.lq.set(q); }); }, { allowSignalWrites: true });
  readonly band = computed(() => this.bands.some(b => b.key === this.q().valor) ? this.q().valor : '');
  readonly order = computed((): 'valor' | 'valor-asc' | 'fim' => this.q().ordem === 'valor-asc' || this.q().ordem === 'fim' ? this.q().ordem as 'valor-asc' | 'fim' : 'valor');
  readonly limit = signal(LIST_PAGE);
  /** How many contracts the national list holds (the file has one row per holder: 4 095 rows for 4 000 contracts). */
  readonly bigCount = computed(() => new Set((this.file()?.contracts ?? []).map(r => r[0])).size);
  /** The opened contract (?abrir=<id>), so it can be shared and survives a reload. */
  readonly openId = computed(() => this.q().abrir);
  toggleOpen(key: string): void { this.set({ abrir: this.openId() === key ? null : key }); }
  readonly bands = [{ key: 'a', label: 'até 150 mil €', min: 0, max: 150_000 }, { key: 'b', label: '150 mil a 1 M€', min: 150_000, max: 1_000_000 }, { key: 'c', label: '1 a 5 M€', min: 1_000_000, max: 5_000_000 }, { key: 'd', label: 'mais de 5 M€', min: 5_000_000, max: Infinity }];
  readonly orders = [{ key: 'valor', label: 'Maior valor' }, { key: 'valor-asc', label: 'Menor valor' }, { key: 'fim', label: 'Termina primeiro' }];
  readonly listFiltered = computed(() => !!(this.lq().trim() || this.band() || this.order() !== 'valor'));
  base = BASE_URL;
  readonly listRows = computed((): ContractRow[] => {
    const f = this.file();
    if (!f) return [];
    if (this.full()) return this.shardRows();
    if (this.d()) return [];
    const di = this.di(), ci = this.ci(), ki = this.k(), mi = this.mi(), words = fold(this.lq()).split(' ').filter(Boolean), band = this.bands.find(b => b.key === this.band());
    // The file holds one row per holder at an equal share of the price: put each contract back together (its full price, the
    // first holder named and "e mais N"), so the list counts contracts and shows what each one is worth.
    const byId = new Map<string, ContractRow>();
    for (const [id, b, h, e, d, c, k, mo] of f.contracts) {
      if ((di >= 0 && d !== di) || (ci >= 0 && c !== ci) || (ki >= 0 && k !== ki) || (mi >= 0 && mo !== mi)) continue;
      const seen = byId.get(id);
      if (seen) { seen.e += e; seen.more++; seen.names += ' ' + fold(f.parties[h][1]); continue; }
      const slug = f.districts[d]?.slug ?? 'portugal';
      byId.set(id, {
        id, h: String(h), e, k, mo, endIso: f.months[mo], buyer: f.parties[b][1], buyerNif: f.parties[b][0], buyerPage: f.parties[b][2] === 1,
        holder: f.parties[h][1], holderNif: f.parties[h][0], holderPage: f.parties[h][2] === 1, more: 0,
        cat: catShort(f.divisions[c].code, f.divisions[c].name), code: f.divisions[c].code, cpv: f.divisions[c].code, slug, end: monthLabel(f.months[mo]), obj: '',
        where: f.districts[d] ? 'Local: ' + f.districts[d].label + '.' : '', place: f.districts[d]?.label ?? '',
        names: fold(f.parties[b][1] + ' ' + f.parties[h][1])
      });
    }
    const pass = this.buyerPass();
    const out = [...byId.values()].filter(r => (!band || (r.e >= band.min && r.e < band.max)) && words.every(w => r.names!.includes(w)) && pass(r.buyerNif));
    return this.sorted(out);
  });
  private sorted(rows: ContractRow[]): ContractRow[] {
    const o = this.order();
    return rows.sort((x, y) => (o === 'fim' ? x.endIso.localeCompare(y.endIso) || y.e - x.e : o === 'valor-asc' ? x.e - y.e : y.e - x.e) || x.id.localeCompare(y.id));
  }
  /** The district's file under the same filters: not renewed, ending in the panel's months, every holder named. */
  private readonly shardRows = computed((): ContractRow[] => {
    const f = this.file(), sh = this.shard()?.file;
    if (!f || !sh) return [];
    const ci = this.ci(), code = ci >= 0 ? f.divisions[ci].code : '', ki = this.k(), m = this.m(), first = f.months[0], last = f.months[f.months.length - 1];
    const words = fold(this.lq()).split(' ').filter(Boolean), band = this.bands.find(b => b.key === this.band());
    const name = (nif: string) => sh.names[nif] ?? [nif, 0], pass = this.buyerPass();
    const out: ContractRow[] = [];
    for (const r of sh.rows) {
      const [id, buyer, holders, e, end, k, , cpv8, , , renewed, obj] = r;
      const mon = end.slice(0, 7);
      if (renewed || mon < first || mon > last || end < f.from || end > f.to) continue;
      if ((code && !cpv8.startsWith(code)) || (ki >= 0 && k !== ki) || (m && mon !== m)) continue;
      if ((band && (e < band.min || e >= band.max)) || !pass(buyer)) continue;
      const b = name(buyer), h = name(holders[0] ?? '');
      if (words.length && !words.every(w => fold(b[0] + ' ' + holders.map(x => name(x)[0]).join(' ')).includes(w))) continue;
      const div = f.divisions.find(x => x.code === cpv8.slice(0, 2));
      out.push({
        id, h: '', e, k, mo: f.months.indexOf(mon), endIso: end, buyer: b[0], buyerNif: buyer, buyerPage: b[1] === 1,
        holder: h[0], holderNif: holders[0] ?? '', holderPage: h[1] === 1, more: Math.max(0, holders.length - 1),
        cat: div ? catShort(div.code, div.name) : cpv8, code: cpv8.slice(0, 2), cpv: cpv8, slug: this.d(), end: dateNum(end),
        obj: obj === 0 ? 'Objeto omitido (pode conter dados pessoais). Ver no Portal BASE.' : obj ?? '', where: '', place: this.dLabel()
      });
    }
    return this.sorted(out);
  });

  /** The list as it is now, to take away. */
  private exportRows(): ExportRow[] {
    return this.listRows().map(r => ({ id: r.id, end: r.endIso, euros: r.e, buyer: r.buyer, buyerNif: r.buyerNif, holders: r.holder + (r.more ? ` e mais ${r.more}` : ''),
      cpv: r.cpv, category: r.cat, kind: this.file()?.kinds[r.k] ?? '', object: r.obj, url: BASE_URL(r.id) }));
  }
  /** What the list is narrowed by, in words, for the file's header lines. */
  private csvFilters(): string[] {
    const t = this.themeF();
    return [this.dLabel() && `Distrito: ${this.dLabel()}`, this.cLabel() && `Categoria: ${this.cLabel()}`, this.k() >= 0 && `Atribuição: ${this.kindName(this.k())}`, this.m() && `Termina em ${monthLabel(this.m())}`, themeFilterOn(t) && `Tema: ${themeOf(t.theme!).label}`, this.q().q.trim() && `Pesquisa: ${this.q().q.trim()}`].filter((x): x is string => !!x);
  }
  private stem(): string { return [this.d() || 'portugal', this.c()].filter(Boolean).join('-'); }
  csv(): void {
    downloadCsv(this.exportRows(), { url: this.router.url, filters: this.csvFilters(), sources: this.file()?.sources ?? [] });
    this.analytics.event('download', { path: '/mercado' });
  }
  ics(): void { downloadCalendar(this.exportRows(), this.stem(), eurS); }
  readonly listEuros = computed(() => this.listRows().reduce((t, r) => t + r.e, 0));

  /** The panel of «Todos os outros» on one side: every buyer (or holder) outside the eight, and whom they deal with, biggest first. */
  private restDetail(f: NonNullable<ReturnType<typeof this.file>>, sel: FlowPick) {
    const { bs, hs } = this.named(), set = sel.side === 'l' ? bs : hs;
    const mine = this.pairs().filter(p => !set.has(sel.side === 'l' ? p.b : p.h));
    if (!mine.length) return null;
    const kinds = [0, 0, 0, 0]; mine.forEach(p => p.k.forEach((v, i) => kinds[i] += v));
    const by = new Map<number, { e: number; n: number }>();
    for (const p of mine) { const o = sel.side === 'l' ? p.h : p.b, x = by.get(o) ?? { e: 0, n: 0 }; x.e += p.e; x.n += p.n; by.set(o, x); }
    const top = [...by].sort((a, b) => b[1].e - a[1].e), max = Math.max(1, top[0][1].e);
    const who = new Set(mine.map(p => sel.side === 'l' ? p.b : p.h)).size;
    return {
      side: sel.side, nif: OTHER, name: `Todos os outros (${nf(who)} ${sel.side === 'l' ? 'compradores' : 'fornecedores'})`, page: false,
      euros: mine.reduce((t, p) => t + p.e, 0), contracts: kinds.reduce((t, v) => t + v, 0),
      kinds: kinds.map((n, i) => ({ i, n })), aria: kinds.map((n, i) => `${KIND_SHORT[i]}: ${n}`).join(', '),
      rows: top.slice(0, 12).map(([o, x]): RankRow => ({ key: f.parties[o][0], label: f.parties[o][1], sub: `${nf(x.n)} ${x.n === 1 ? 'contrato' : 'contratos'}`, pct: 100 * x.e / max, text: eurS(x.e) }))
    };
  }

  readonly detail = computed(() => {
    const f = this.file(), sel = this.pick();
    if (!f || !sel) return null;
    if (sel.key === OTHER) return this.restDetail(f, sel);
    const idx = f.parties.findIndex(x => x[0] === sel.key);
    if (idx < 0) return null;
    const mine = this.pairs().filter(p => (sel.side === 'l' ? p.b : p.h) === idx);
    if (!mine.length) return null;
    const kinds = [0, 0, 0, 0]; mine.forEach(p => p.k.forEach((v, i) => kinds[i] += v));
    const max = Math.max(1, ...mine.map(p => p.e));
    return {
      side: sel.side, nif: sel.key, name: f.parties[idx][1], page: f.parties[idx][2] === 1,
      euros: mine.reduce((t, p) => t + p.e, 0), contracts: kinds.reduce((t, v) => t + v, 0),
      kinds: kinds.map((n, i) => ({ i, n })), aria: kinds.map((n, i) => `${KIND_SHORT[i]}: ${n}`).join(', '),
      rows: mine.slice(0, 12).map((p): RankRow => { const o = f.parties[sel.side === 'l' ? p.h : p.b]; return { key: o[0], label: o[1], sub: `${nf(p.n)} ${p.n === 1 ? 'contrato' : 'contratos'}`, pct: 100 * p.e / max, text: eurS(p.e) }; })
    };
  });
}
