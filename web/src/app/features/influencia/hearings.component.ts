import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { ClampDirective } from '../../core/clamp.directive';
import { InfluenceService } from '../../core/influence.service';
import { InfoComponent } from '../../core/info.component';
import { Hearing, HearingGroup } from '../../core/models/influence.models';
import { pageTitle } from '../../core/page-title';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { fold } from '../../core/text';
import { FilterSheetComponent } from '../../shared/filter-sheet.component';
import { RevealDirective } from '../../shared/reveal.directive';
import { FinCount, FinCountsComponent } from '../financas/fin-counts.component';
import { FinHeadComponent, FinTab } from '../financas/fin-head.component';
import { FinNextComponent } from '../financas/fin-next.component';
import { LobbyNoteComponent } from './lobby-note.component';
import { lawPath } from './laws';
import { NO_THEME_FILTER, THEMES, THEME_GREY, THEME_RULE, ThemeFilter, committeeCode, committeeColor, committeeTheme, matchesCommittee, readThemeFilter, subOfCommittee, themeFilterOn } from '../../core/themes';
import { leaveTheme, themeQuery } from '../../core/theme-route';
import { ThemeActiveComponent, ThemePickComponent, themePickCounts } from '../../shared/theme-pick.component';

/** ?quem=todos: every group (the Audições list opens on "Organizações e pessoas"). */
const ALL = 'todos';
/** The theme pick's own last option (?tema=outras): the committees with no theme (inquiries, CTED, working groups, subcommittees). */
const OTHER = 'outras';

/** "Comissão de Saúde" → "Saúde"; "Comissão Parlamentar de Inquérito ao …" → "Inquérito ao …": the bar's label, the full name stays in the filter. */
const committeeShort = (name: string): string => {
  const s = name.replace(/^Comissão (Parlamentar |Eventual )?(de |da |do |dos |das |para a |para o )?/, '');
  return s.charAt(0).toUpperCase() + s.slice(1);
};
import { ThemeChipComponent } from '../../core/theme-chip.component';
import { GROUPS, PAGE, counted, cutWords, hearingUrl, joined, monthLong, monthShort, nf, ownTap, phoneSignal, ptDate } from './influencia.util';

type Kind = 'audiencia' | 'audicao';

/** The screen's two lists, each its own address: who the committees called, and who asked to be received. */
const TABS: FinTab[] = [
  { key: 'audicao', label: 'Audições', note: 'a comissão chamou', link: '/audicoes' },
  { key: 'audiencia', label: 'Audiências', note: 'pediram para ser recebidos', link: '/audiencias' }
];

const TEXT: Record<Kind, { one: string; many: string; lede: string; info: string; title: string; description: string }> = {
  audicao: {
    one: 'audição', many: 'audições',
    lede: 'Quem cada comissão chamou para ouvir, com a data, o assunto e a lei a que se liga.',
    info: 'Uma audição é marcada pela comissão, que chama quem quer ouvir: membros do Governo, reguladores, associações, especialistas. Cada linha é um registo do ficheiro Atividades da Assembleia da República, com as entidades e o assunto como o ficheiro os escreve.',
    title: 'Audições das comissões',
    description: 'Quem as comissões parlamentares chamaram para ouvir: Governo, reguladores, associações e sindicatos, com a data, a comissão, o assunto e a lei, do ficheiro oficial da Assembleia da República.'
  },
  audiencia: {
    one: 'audiência', many: 'audiências',
    lede: 'Quem pediu para ser recebido por uma comissão, com a data, o assunto e o estado do pedido.',
    info: 'Uma audiência é pedida por quem quer ser ouvido: uma empresa, uma associação, um sindicato, uma embaixada, um grupo de cidadãos. É o mais perto do que a lei do lobby vai obrigar a publicar. Cada linha é um registo do ficheiro Atividades, com as entidades e o assunto como o ficheiro os escreve.',
    title: 'Audiências das comissões',
    description: 'Quem pediu para ser recebido pelas comissões parlamentares: empresas, associações, sindicatos e embaixadas, com a data, a comissão e o assunto, do ficheiro oficial da Assembleia da República.'
  }
};

/** Months drawn in the chart, the newest last. */
const MONTHS_SHOWN = 16;

/**
 * Audições (/audicoes) and Audiências (/audiencias): one screen, two tabs, from the Atividades file (tools/influence.mjs). Same
 * skeleton as Finanças (rule 28): head with the two lists as tabs, key numbers, one chart (each month split by who spoke, by the
 * fixed GROUP_RULE; a part filters the list), the filter bar, the rows. Everything stays listed: the groups only filter, they
 * never hide (the user, 26 Oct 2026). Every filter is in the address (?quem= ?q= ?tema= ?sub= ?mes= ?estado= ?lei=).
 * The Audições list opens on "Organizações e pessoas" (QA 30-10: a Government member questioned by a committee is scrutiny, not
 * influence); the Government, petitioners and foreign visits are one tap away, and ?quem=todos shows every group. A link from a
 * law (?ini=) and the Audiências tab open on every group.
 * The theme (docs/design.md §6.6) narrows the whole screen, chart and Por comissão included; at /tema/:key/audicoes it is fixed by
 * the path, and an old ?comissao=<code> is read as its sub-theme (a committee with no theme as "Outras comissões").
 */
import { SwitchComponent } from '../../shared/switch.component';
@Component({
  selector: 'vp-hearings',
  standalone: true,
  imports: [RouterLink, ThemeChipComponent, ClampDirective, InfoComponent, SourceChipComponent, RevealDirective, FinHeadComponent, FinCountsComponent, FinNextComponent, LobbyNoteComponent, FilterSheetComponent, ThemePickComponent, ThemeActiveComponent, SwitchComponent],
  template: `
    <div class="fin-page">
      <vp-fin-head section="influencia" screen="audicoes" [tabs]="tabs" [active]="kind()" [files]="[file()]">
        <span lede>{{ t().lede }}</span>
        <ng-container top>@if (counts(); as c) { <vp-fin-counts [items]="c" /> }</ng-container>
      </vp-fin-head>

      @if (file(); as f) {
        <section class="sec" aria-labelledby="h-who">
          <div class="section-head">
            <h2 id="h-who">Quem falou, mês a mês <small>legislatura {{ f.legislature }}</small></h2>
            <vp-src [items]="groupItems()" [title]="label() + ' por grupo'" />
          </div>
          <div class="wk-sum">
            <p class="wk-when"><b>{{ nf(base().length) }}</b> {{ t().many }}@if (months().length) { · {{ monthLong(months()[0].key) }} a {{ monthLong(months()[months().length - 1].key) }} }</p>
            <div class="wk-tiles">
              @for (g of groups(); track g.key) {
                <button type="button" class="wk-tile" [class.on]="group() === g.key" [attr.aria-pressed]="group() === g.key" (click)="pickGroup(g.key)">
                  <b [class.zero]="!g.n">{{ nf(g.n) }}</b><span><i [class]="g.cls"></i>{{ g.label }}</span>
                </button>
              }
            </div>
          </div>
          <div class="wk-chart dates" vpReveal role="group" [attr.aria-label]="label() + ' por mês e por grupo'">
            @for (c of chart(); track c.key; let i = $index; let last = $last) {
              <div class="wk-col" [class.now]="last">
                <span class="wk-n">{{ c.total }}</span>
                <div class="wk-stack grow-y" [style.height.%]="c.h" [style.--i]="i">
                  @for (s of c.segs; track s.key) {
                    @if (s.n) {
                      <button type="button" [class]="'wk-seg ' + s.cls" [class.dim]="!!group() && group() !== s.key" [style.flex-grow]="s.n" (click)="go({ mes: c.key, quem: groupParam(s.key) }, true)"
                        [title]="monthLong(c.key) + ' · ' + s.label + ': ' + s.n + '. Clica para ver a lista.'" [attr.aria-label]="monthLong(c.key) + ', ' + s.label + ': ' + s.n"></button>
                    }
                  }
                </div>
                <button type="button" class="wk-day" [class.on]="month() === c.key" (click)="go({ mes: month() === c.key ? null : c.key }, month() !== c.key)">{{ monthShort(c.key) }}</button>
              </div>
            }
          </div>
          <ul class="wk-legend">@for (g of groups(); track g.key) { <li><i [class]="g.cls"></i>{{ g.label }}</li> }</ul>
          <p class="hint how">Como ler <vp-info label="Como ler este gráfico">Cada coluna é um mês; as partes dizem quem falou, por uma regra fixa sobre o texto do registo: Governo (ministros e secretários de Estado), peticionários, parlamentos e embaixadas de outros países, e todas as outras organizações e pessoas. Clica numa parte ou num número acima para filtrar a lista. Nada é escondido: os grupos só filtram.</vp-info></p>
        </section>

        <!-- By committee, with the two colour systems of Parlamento (docs/design.md §3): "Quantas" — the bar is the committee's
             theme (core/themes.ts); "Quem falou" — the theme stays on the dot and the bar is split by who spoke (the chart's groups). -->
        <section class="sec" aria-labelledby="h-com">
          <div class="section-head">
            <h2 id="h-com">Por comissão <small>{{ nf(byCommittee().length) }} comissões</small></h2>
            <vp-info label="Sobre as cores">{{ themeRule }}</vp-info>
          </div>
          <vp-switch label="Ver" caption="Ver" wide="chips" [options]="whoOptions" [value]="byWho() ? 'quem' : ''" (pick)="go({ ver: $event || null })" />
          <ol class="hbars cm" vpReveal>
            @for (c of shownCommittees(); track c.code) {
              <li>
                <button type="button" class="hbar" [class.on]="committeeOn(c.code)" [attr.aria-pressed]="committeeOn(c.code)" [style.--bar]="c.color"
                  (click)="pickCommittee(c.code)">
                  <span class="hbar-label"><i class="cm-dot" [style.background]="c.color"></i><span>{{ c.name }} <small>{{ c.theme }}</small></span></span>
                  <span class="hbar-track">
                    @if (byWho()) {
                      <i class="cm-stack" [style.width.%]="c.w">
                        @for (s of c.segs; track s.key) { @if (s.n) { <span [class]="'cm-seg ' + s.cls" [style.flex-grow]="s.n" [title]="s.label + ': ' + s.n"></span> } }
                      </i>
                    } @else {
                      <i [style.width.%]="c.w"></i>
                    }
                  </span>
                  <span class="hbar-n">{{ nf(c.n) }}</span>
                </button>
              </li>
            }
          </ol>
          @if (byCommittee().length > COMMITTEES_SHOWN) {
            <button type="button" class="link cm-all" (click)="allCommittees.set(!allCommittees())">{{ allCommittees() ? 'Ver menos' : 'Ver as ' + byCommittee().length + ' comissões' }}</button>
          }
          @if (byWho()) {
            <ul class="wk-legend">@for (g of groups(); track g.key) { <li><i [class]="g.cls"></i>{{ g.label }}</li> }<li class="cm-note">o ponto é o tema</li></ul>
          } @else {
            <ul class="wk-legend">@for (th of themes; track th.key) { <li><i [style.background]="th.color"></i>{{ th.label }}</li> }<li><i [style.background]="themeGrey"></i>Sem tema</li></ul>
          }
        </section>

        <span id="lista" class="anchor"></span>
        <div class="filter-bar"><vp-filter-sheet>
          <label class="search"><span class="sr-only">Procurar entidade ou assunto</span>
            <input type="search" autocomplete="off" [placeholder]="phone() ? 'Procurar entidade ou assunto' : 'Procurar entidade ou assunto — ex.: Ordem dos Médicos, habitação'" [value]="q()" (input)="go({ q: $any($event.target).value.trim() || null })">
          </label>
          <label><span class="sr-only">Quem falou</span>
            <select (change)="go({ quem: groupParam($any($event.target).value) })">
              <option value="" [selected]="!group()">Todos os grupos</option>
              @for (g of groups(); track g.key) { <option [value]="g.key" [selected]="group() === g.key">{{ g.label }} ({{ g.n }})</option> }
            </select>
          </label>
          @if (!themeFixed()) {
            <div class="theme-field"><span class="theme-label sr-only">Tema</span>
              <vp-theme-pick [value]="themeF()" [counts]="themeCounts()" [extras]="themeExtras()" [extraValue]="otherOnly() ? OTHER : null"
                             (themeChange)="setTheme($event)" (extra)="go({ tema: OTHER, sub: null, comissao: null })" />
            </div>
          }
          <label><span class="sr-only">Mês</span>
            <select (change)="go({ mes: $any($event.target).value || null })">
              <option value="" [selected]="!month()">Todos os meses</option>
              @for (m of monthOptions(); track m.value) { <option [value]="m.value" [selected]="month() === m.value">{{ monthLong(m.value) }} ({{ m.count }})</option> }
            </select>
          </label>
          @if (kind() === 'audiencia') {
            <label><span class="sr-only">Estado do pedido</span>
              <select (change)="go({ estado: $any($event.target).value || null })">
                <option value="" [selected]="!status()">Todos os estados</option>
                @for (s of statuses(); track s.value) { <option [value]="s.value" [selected]="status() === s.value">{{ s.value }} ({{ s.count }})</option> }
              </select>
            </label>
          }
          <label><span class="sr-only">Ligadas a uma lei</span>
            <select (change)="go({ lei: $any($event.target).value || null })">
              <option value="" [selected]="!withLaw()">Com ou sem lei</option>
              <option value="1" [selected]="withLaw()">Só ligadas a uma lei ({{ nf(linked()) }})</option>
            </select>
          </label>
          @if (active()) { <button type="button" class="reset" (click)="clear()">Limpar filtros</button> }
        </vp-filter-sheet></div>

        <section class="sec" aria-label="Lista">
          <p class="hits" role="status"><b>{{ nf(filtered().length) }}</b> {{ filtered().length === 1 ? t().one : t().many }}@if (active() || group()) { de {{ nf(total()) }} } <vp-theme-active [value]="themeF()" [extraLabel]="otherOnly() ? 'outras comissões' : null" (clear)="clearTheme()" />@if (group(); as g) { · {{ groupLabel(g) }} }@if (month(); as m) { · {{ monthLong(m) }} }@if (law(); as i) { @if (f.initiatives[i]; as ini) { · sobre <a [routerLink]="lawPath(ini.stage)" [queryParams]="{ abrir: i }">{{ ini.type }} {{ ini.number }}</a> } }
            <vp-src [items]="shownItems()" [title]="label() + ' com estes filtros'" />
            <vp-info label="Sobre esta lista">{{ t().info }} Não se liga nenhuma organização a outras páginas pelo nome.</vp-info></p>
          <vp-lobby-note>Só o que passa pelas comissões do Parlamento. Com a lei do lobby, cada entidade pública publica as reuniões que concede.</vp-lobby-note>
          <ul class="items">
            @for (h of filtered().slice(0, limit()); track h.id) {
              <!-- On a phone the item is three short lines and opens in place on a tap: the whole subject, the committee, the links. -->
              @let shut = phone() && !open().has(h.id);
              <li [class.tap]="phone()" [class.on]="phone() && open().has(h.id)" [attr.tabindex]="phone() ? 0 : null" [attr.aria-expanded]="phone() ? open().has(h.id) : null"
                (click)="phone() && ownTap($event) && toggle(h.id)" (keydown.enter)="phone() && ownTap($event) && toggle(h.id)">
                <p class="item-meta">
                  <b>{{ ptDate(h.date) }}</b>
                  @if (h.c) { <vp-theme-chip class="com" [committee]="f.committees[h.c]" [code]="h.c" /> }
                  <span class="grp"><i [class]="groupCls(h.g)"></i>{{ groupLabel(h.g) }}</span>
                  @if (h.status && h.status !== 'Concedida') { <span class="status">{{ h.status }}</span> }
                </p>
                @if (shut) { <p class="who">{{ cutWords(joined(h.who), 64) }}</p> }
                @else { <p class="who">@for (w of h.who; track $index; let last = $last) {<span>{{ w }}</span>@if (!last) {<span class="sep" aria-hidden="true">·</span>}}</p> }
                @if (h.subject) {
                  <p class="subject" [class.clamp-3]="!open().has(h.id)" (vpClamp)="hidden(h.id, $event)">{{ shut ? cutWords(h.subject, 84) : h.subject }}</p>
                  @if (cut().has(h.id) || open().has(h.id)) {
                    <button type="button" class="clamp-toggle" (click)="toggle(h.id)">{{ open().has(h.id) ? 'Mostrar menos' : 'Mostrar tudo' }}</button>
                  }
                }
                @if (h.c) { <p class="ph-com">{{ f.committees[h.c] }}</p> }
                <p class="item-links">
                  @for (i of h.ini; track i) {
                    @if (f.initiatives[i]; as ini) { <a [routerLink]="lawPath(ini.stage)" [queryParams]="{ abrir: i }">{{ ini.type }} {{ ini.number }}@if (ini.stage) { <span class="fase">· {{ ini.stage.label }}</span> } ›</a> }
                  }
                  <a [href]="url(h.id)" target="_blank" rel="noopener">Página oficial ↗<span class="sr-only"> (página oficial, abre noutro separador)</span></a>
                  <span class="n">{{ h.n }}</span>
                </p>
              </li>
            } @empty {
              <li><p class="hint">Nenhum registo com estes filtros. <button type="button" class="link" (click)="clear()">Limpar filtros</button></p></li>
            }
          </ul>
          @if (filtered().length > limit()) {
            <button type="button" class="more" (click)="limit.set(limit() + page)">Ver mais {{ nf(min(page, filtered().length - limit())) }}<span>faltam {{ nf(filtered().length - limit()) }}</span></button>
          }
        </section>

        <vp-fin-next section="influencia" screen="audicoes">Fonte: Assembleia da República, ficheiro Atividades (audições e audiências) e Atividade dos Deputados (nomes das comissões).</vp-fin-next>
      } @else {
        <p class="hint" data-loading>A carregar…</p>
      }
    </div>
  `,
  styleUrls: ['./influencia-list.css'],
  styles: `
    .grp { display: inline-flex; align-items: center; gap: 5px; }
    .grp i { width: 8px; height: 8px; border-radius: 2px; }
    .fase { font-weight: 400; color: var(--muted); }
    .item-links .n { margin-left: auto; font-size: 12.5px; color: var(--muted); }
    .wk-tile.on { border-color: var(--green); background: var(--green-soft); }
    /* The group tiles filter the list; the chart keeps every group but shows which one the list is on. */
    .wk-seg.dim { opacity: .25; }
    .wk-day.on { color: var(--green); font-weight: 600; text-decoration: underline; }
    .ph-com { display: none; }
    /* Each row's theme label is the site's one (vp-theme-chip): the theme, then its committee. */
    /* Por comissão: the dot is the theme; in "Quem falou" the bar is split by the chart's groups, in the chart's colours. */
    .cm { margin-top: 12px; }
    .cm .hbar-label { display: flex; align-items: center; gap: 8px; }
    .cm .hbar-label small { font-size: 12px; font-weight: 400; color: var(--muted); }
    .cm-dot { width: 9px; height: 9px; border-radius: 2px; flex: none; }
    .hbar-track > i.cm-stack { display: flex; background: none; overflow: hidden; }
    .cm-seg { display: block; height: 100%; min-width: 2px; }
    .cm-seg.ok { background: var(--amount); }
    .cm-seg.no { background: var(--pos-a); }
    .cm-seg.wait { background: repeating-linear-gradient(135deg, var(--rest) 0 2px, var(--surface) 2px 4px); }
    .cm-seg.ext { background: var(--ext); }
    .cm-all { margin-top: 8px; }
    .cm-note { color: var(--muted); }
    .filter-bar .theme-field { flex: 0 1 300px; }
    @media (max-width: 560px) {
      .items > li.tap .clamp-toggle, .item-links .n { display: none; }
      /* The theme stays on the closed row; its committee is the line that opens with the row (.ph-com). */
      .items > li.tap .item-meta .com { --tc-com-display: none; --tc-duo: 0; }
      .items > li.tap .who { font-size: 16px; }
      .items > li.tap .subject.clamp-3 { -webkit-line-clamp: 2; color: var(--muted); }
      .items > li.on .ph-com { display: block; margin: 0; font-size: 13px; color: var(--muted); }
      .items .item-meta { margin: 0; }
      /* Line 1 is the date and who spoke: the group's colour, as in the chart's legend. */
      .grp i.ok { background: var(--amount); }
      .grp i.no { background: var(--rest); }
      .grp i.wait { background: repeating-linear-gradient(135deg, var(--rest) 0 2px, var(--surface) 2px 4px); outline: 1px solid var(--line-strong); }
      .item-links .fase { margin-inline: 4px; }
    }
  `
})
export class HearingsComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly file = toSignal(inject(InfluenceService).file$);
  readonly kind = signal<Kind>(this.route.snapshot.data['kind'] === 'audiencia' ? 'audiencia' : 'audicao');
  readonly t = computed(() => TEXT[this.kind()]);
  readonly label = computed(() => this.kind() === 'audiencia' ? 'Audiências' : 'Audições');
  readonly tabs = TABS;
  readonly nf = nf;
  readonly ptDate = ptDate;
  readonly monthLong = monthLong;
  readonly monthShort = monthShort;
  readonly min = Math.min;
  readonly page = PAGE;
  readonly lawPath = lawPath;
  readonly limit = signal(PAGE);
  readonly phone = phoneSignal();
  readonly ownTap = ownTap;
  readonly cutWords = cutWords;
  readonly joined = joined;

  private readonly params = toSignal(this.route.queryParamMap.pipe(map(p => ({
    quem: p.get('quem') ?? '', q: p.get('q') ?? '', comissao: p.get('comissao') ?? '', mes: p.get('mes') ?? '',
    estado: p.get('estado') ?? '', ini: p.get('ini') ?? '', lei: p.get('lei') === '1' || p.get('iniciativa') === '1',
    ver: p.get('ver') ?? '', tema: p.get('tema') ?? '', sub: p.get('sub')
  }))), { requireSync: true });
  /** /tema/:key/audicoes: the theme's key from the path (null anywhere else). */
  private readonly pathKey = toSignal(this.route.paramMap.pipe(map(p => p.get('key'))), { requireSync: true });
  /** Where the list opens with no ?quem=: Audições on organisations and people, Audiências and a law's hearings on every group. */
  readonly defaultGroup = computed((): HearingGroup | '' => this.kind() === 'audicao' && !this.params().ini ? 'outros' : '');
  readonly group = computed((): HearingGroup | '' => {
    const q = this.params().quem;
    return q === ALL ? '' : GROUPS.some(g => g.key === q) ? q as HearingGroup : this.defaultGroup();
  });
  /** A group (or '' for every group) as the address writes it: nothing for the default, ?quem=todos for every group. */
  groupParam(g: string): string | null { return g === this.defaultGroup() ? null : g || ALL; }
  /** A tile picks its group; the chosen one, again, shows every group. */
  pickGroup(g: HearingGroup): void { this.go({ quem: this.groupParam(this.group() === g ? '' : g) }); }
  readonly q = computed(() => this.params().q);
  readonly month = computed(() => this.params().mes);
  readonly status = computed(() => this.params().estado);
  readonly withLaw = computed(() => this.params().lei);
  /** One law: the hearings its record cites (from its footprint on Em discussão or Leis). */
  readonly law = computed(() => this.params().ini);

  readonly all = computed((): Hearing[] => { const f = this.file(); return f ? (this.kind() === 'audiencia' ? f.audiencias : f.audicoes) : []; });
  private readonly haystack = computed(() => new Map(this.all().map(h => [h.id, fold(`${joined(h.who)} ${h.subject} ${h.n}`)])));

  /* ---------- the theme filter (docs/design.md §6.6): ?tema=&sub=, or fixed by /tema/:key/…; an old ?comissao= is its sub-theme. */
  readonly OTHER = OTHER;
  readonly themeFixed = computed(() => !!readThemeFilter(this.pathKey()).theme);
  readonly themeF = computed((): ThemeFilter => {
    const p = this.params(), key = this.pathKey();
    if (key) return readThemeFilter(key, p.sub);
    if (p.tema === OTHER) return NO_THEME_FILTER;
    return readThemeFilter(p.tema, p.sub, p.comissao ? committeeCode(p.comissao) ?? p.comissao : null);
  });
  /** "Outras comissões": ?tema=outras, or an old ?comissao= naming a committee with no theme. */
  readonly otherOnly = computed(() => !this.themeFixed() && (this.params().tema === OTHER || (!!this.params().comissao && !themeFilterOn(this.themeF()))));
  private inTheme(h: Hearing): boolean {
    return this.otherOnly() ? !!h.c && !subOfCommittee(h.c) : matchesCommittee(h.c, this.themeF());
  }
  /** The list under the theme: the chart, the tiles, Por comissão and the list all count from it. */
  readonly base = computed(() => this.all().filter(h => this.inTheme(h)));
  readonly total = computed(() => this.themeFixed() ? this.base().length : this.all().length);
  readonly themeCounts = computed(() => {
    const n = themePickCounts(this.all().map(h => h.c));
    n.set(OTHER, this.all().filter(h => h.c && !subOfCommittee(h.c)).length);
    return n;
  });
  readonly themeExtras = computed(() => [{ key: OTHER, label: 'Outras comissões', count: this.themeCounts().get(OTHER) ?? 0 }]);
  setTheme(f: ThemeFilter): void { this.go({ ...themeQuery(f, this.themeFixed()), comissao: null }); }
  /** The ✕ on the chip: leave the theme, keep the screen and its other filters (inside a theme page, the same screen outside it). */
  clearTheme(): void {
    if (this.themeFixed()) leaveTheme(this.router, this.route, this.kind() === 'audiencia' ? 'audiencias' : 'audicoes');
    else this.go({ tema: null, sub: null, comissao: null });
  }
  /** A bar of Por comissão is on when the filter is its sub-theme (or "Outras comissões", for a committee with no theme). */
  committeeOn(code: string): boolean {
    const s = subOfCommittee(code);
    return s ? this.themeF().sub === s.key : this.otherOnly();
  }
  /** A bar picks its committee's sub-theme (a committee with no theme picks "Outras comissões"); again, it lets go. */
  pickCommittee(code: string): void {
    const s = subOfCommittee(code), on = this.committeeOn(code);
    if (!s) { if (on) this.clearTheme(); else this.go({ tema: OTHER, sub: null, comissao: null }, true); return; }
    this.go({ ...themeQuery(on ? (this.themeFixed() ? { theme: s.theme, sub: null } : NO_THEME_FILTER) : { theme: s.theme, sub: s.key }, this.themeFixed()), comissao: null }, !on);
  }

  readonly monthOptions = computed(() => counted(this.base().map(h => h.date?.slice(0, 7))).sort((a, b) => b.value.localeCompare(a.value)));
  readonly statuses = computed(() => counted(this.base().map(h => h.status)));
  readonly linked = computed(() => this.base().filter(h => h.ini.length).length);
  readonly groups = computed(() => GROUPS.map(g => ({ ...g, n: this.base().filter(h => h.g === g.key).length })));

  readonly active = computed(() => [this.group() !== this.defaultGroup(), this.q(), !this.themeFixed() && (themeFilterOn(this.themeF()) || this.otherOnly()), this.month(), this.status(), this.withLaw(), this.law()].filter(Boolean).length);
  readonly filtered = computed(() => {
    const q = fold(this.q()), hay = this.haystack();
    return this.base().filter(h =>
      (!this.group() || h.g === this.group()) &&
      (!q || hay.get(h.id)!.includes(q)) &&
      (!this.month() || (h.date ?? '').startsWith(this.month())) &&
      (!this.status() || h.status === this.status()) &&
      (!this.withLaw() || h.ini.length > 0) &&
      (!this.law() || h.ini.includes(this.law())));
  });

  /** The newest months, each split by group; the chart is the whole list under the theme, not the filtered one (it is the way in). */
  readonly months = computed(() => {
    const by = new Map<string, Record<HearingGroup, number>>();
    for (const h of this.base()) {
      const m = h.date?.slice(0, 7);
      if (!m) continue;
      if (!by.has(m)) by.set(m, { outros: 0, governo: 0, peticao: 0, externo: 0 });
      by.get(m)![h.g]++;
    }
    return [...by].sort(([a], [b]) => a.localeCompare(b)).slice(-MONTHS_SHOWN).map(([key, n]) => ({ key, n }));
  });
  readonly chart = computed(() => {
    const ms = this.months(), top = Math.max(1, ...ms.map(m => Object.values(m.n).reduce((s, x) => s + x, 0)));
    return ms.map(m => {
      const total = Object.values(m.n).reduce((s, x) => s + x, 0);
      return { key: m.key, total, h: 100 * total / top, segs: GROUPS.map(g => ({ key: g.key, label: g.label, cls: g.cls, n: m.n[g.key] })) };
    });
  });

  /* ---------- Por comissão: every committee with its count, its theme (core/themes.ts) and its split by who spoke. */
  readonly COMMITTEES_SHOWN = 8;
  readonly themes = THEMES;
  readonly themeGrey = THEME_GREY;
  readonly themeRule = THEME_RULE;
  readonly allCommittees = signal(false);
  readonly committeeColor = committeeColor;
  /** A row's dot: its committee's theme, or "Sem tema". */
  themeLabel(code: string): string { return committeeTheme(code)?.label ?? 'Sem tema'; }
  /** ?ver=quem: the bars split by who spoke; otherwise the bars are the committee's theme. */
  readonly byWho = computed(() => this.params().ver === 'quem');
  readonly whoOptions = [{ key: '', label: 'Quantas' }, { key: 'quem', label: 'Quem falou' }];
  readonly byCommittee = computed(() => {
    const f = this.file();
    if (!f) return [];
    const by = new Map<string, Record<HearingGroup, number>>();
    for (const h of this.base()) {
      if (!h.c) continue;
      if (!by.has(h.c)) by.set(h.c, { outros: 0, governo: 0, peticao: 0, externo: 0 });
      by.get(h.c)![h.g]++;
    }
    const rows = [...by].map(([code, g]) => ({ code, g, n: Object.values(g).reduce((s, x) => s + x, 0) })).sort((a, b) => b.n - a.n);
    const top = Math.max(1, ...rows.map(r => r.n));
    return rows.map(r => ({
      code: r.code, n: r.n, w: 100 * r.n / top,
      name: committeeShort(f.committees[r.code] ?? r.code),
      color: committeeColor(r.code), theme: committeeTheme(r.code)?.label ?? 'Sem tema',
      segs: GROUPS.map(g => ({ key: g.key, label: g.label, cls: g.cls, n: r.g[g.key] }))
    }));
  });
  /** The biggest first; the rest behind "Ver as N comissões" (and always the one chosen in the filter). */
  readonly shownCommittees = computed(() => this.allCommittees() ? this.byCommittee()
    : this.byCommittee().filter((c, i) => i < this.COMMITTEES_SHOWN || this.committeeOn(c.code)));

  readonly counts = computed((): FinCount[] | null => {
    const f = this.file();
    if (!f) return null;
    const outros = this.base().filter(h => h.g === 'outros').length;
    return [
      { n: nf(this.base().length), label: `${this.t().many} na legislatura ${f.legislature}`, info: this.t().info },
      { n: nf(outros), label: 'com organizações e pessoas', info: 'Sem o Governo, os peticionários e as visitas de parlamentos e embaixadas de outros países: o que mais se aproxima de quem procura influenciar uma lei. A regra é fixa e está nas fontes; todos os registos continuam na lista.' },
      { n: nf(this.linked()), label: 'ligadas a uma lei', info: 'Só quando o registo da lei, no ficheiro de Iniciativas, cita o identificador desta audição ou audiência. Cada uma abre a pegada dessa lei em Leis.' }
    ];
  });

  readonly groupItems = computed((): ReceiptItem[] => {
    const f = this.file();
    if (!f) return [];
    const src = this.kind() === 'audiencia' ? f.src.audiencias : f.src.audicoes;
    return [
      { label: `${this.label()} na legislatura`, value: nf(this.base().length), src },
      ...this.groups().map(g => ({ label: g.label, value: nf(g.n), src: f.src.groups })),
      { label: 'Nome de cada comissão', value: `${Object.keys(f.committees).length} comissões e grupos de trabalho`, src: f.src.committees }
    ];
  });
  readonly shownItems = computed((): ReceiptItem[] => {
    const f = this.file();
    if (!f) return [];
    return [{ label: `${this.label()} com estes filtros`, value: nf(this.filtered().length), src: this.kind() === 'audiencia' ? f.src.audiencias : f.src.audicoes }];
  });

  groupLabel(g: string): string { return GROUPS.find(x => x.key === g)?.label ?? g; }
  groupCls(g: string): string { return GROUPS.find(x => x.key === g)?.cls ?? ''; }

  /* ---------- long subjects: 3 lines, then "Mostrar tudo" */
  readonly open = signal(new Set<string>());
  readonly cut = signal(new Set<string>());
  hidden(id: string, on: boolean): void { const s = new Set(this.cut()); on ? s.add(id) : s.delete(id); this.cut.set(s); }
  toggle(id: string): void { const s = new Set(this.open()); s.has(id) ? s.delete(id) : s.add(id); this.open.set(s); }

  url(id: string): string { return hearingUrl(this.kind(), id); }

  /** `toList`: a pick in the chart (not its undo) also takes the reader down to the list it filtered, like the other pages. */
  go(q: Record<string, string | null>, toList = false): void {
    this.limit.set(PAGE);
    // The list's anchor is already on the page: move at the click, not after the navigation (a pause, then a jump).
    if (toList) document.getElementById('lista')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    void this.router.navigate([], { relativeTo: this.route, queryParams: { ...q, iniciativa: null }, queryParamsHandling: 'merge', replaceUrl: true });
  }
  clear(): void { this.go({ quem: null, q: null, tema: null, sub: null, comissao: null, mes: null, estado: null, lei: null, ini: null }); }

  private readonly title = pageTitle(() => this.t().title, () => this.t().description);
}
