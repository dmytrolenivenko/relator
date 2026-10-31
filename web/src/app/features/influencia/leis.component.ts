import { Component, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { InfluenceService } from '../../core/influence.service';
import { InfoComponent } from '../../core/info.component';
import { pageTitle } from '../../core/page-title';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { fold } from '../../core/text';
import { FilterSheetComponent } from '../../shared/filter-sheet.component';
import { RevealDirective } from '../../shared/reveal.directive';
import { FinCount, FinCountsComponent } from '../financas/fin-counts.component';
import { FinHeadComponent } from '../financas/fin-head.component';
import { FinNextComponent } from '../financas/fin-next.component';
import { ConsultCalendarComponent } from './consult-calendar.component';
import { LawFootprintComponent } from './law-footprint.component';
import { ResumoComponent } from '../initiatives/resumo.component';
import { Law, diplomaWords, diplomasOf, inForce, lawPath, lawsOf } from './laws';
import { ThemeChipComponent } from '../../core/theme-chip.component';
import { counted, cutWords, dayMonth, nf, phoneSignal, ptDate, todayIso } from './influencia.util';
import { LIST_PAGE } from '../../core/list-page';
import { NO_THEME_FILTER, THEMES, THEME_GREY, THEME_RULE, ThemeFilter, ThemeKey, committeeCode, committeeColorByName, committeeThemeByName, matchesCommitteeName, readThemeFilter, subColor, subOfCommittee, subsOf, themeFilterOn, themeFilterParams, themeKey } from '../../core/themes';
import { leaveTheme, themeQuery } from '../../core/theme-route';
import { ThemeActiveComponent, ThemePickComponent } from '../../shared/theme-pick.component';

/** Leis: the laws published. Em discussão: the ones still on their way (and, one click away, the ones that stopped). */
type Mode = 'vigor' | 'discussao';
type Scope = '' | 'consulta' | 'pareceres' | 'audicoes' | 'mudancas' | 'paradas';
interface ScopeDef { key: Scope; label: string; test: (l: Law) => boolean }

const heardOn = (l: Law) => l.hearings + l.audiences > 0;
const onItsWay = (l: Law) => !l.stage?.end;
/** Amendments or a substitute text were filed in committee (CHANGE_RULE): proposals, not proof that the text changed. */
const changed = (l: Law) => l.amendments > 0;

const MODES: Record<Mode, {
  screen: string; base: (l: Law) => boolean; scopes: ScopeDef[]; lede: string; chart: string; one: string; many: string;
  title: string; description: string;
}> = {
  vigor: {
    screen: 'leis', base: inForce,
    scopes: [
      { key: '', label: 'Todas', test: () => true },
      { key: 'pareceres', label: 'Com pareceres', test: l => l.got > 0 },
      { key: 'audicoes', label: 'Com audições', test: heardOn },
      { key: 'mudancas', label: 'Com propostas de alteração', test: changed }
    ],
    lede: 'As leis publicadas com registo de quem foi ouvido antes de serem aprovadas.',
    chart: 'Quem foi ouvido, por tema', one: 'iniciativa publicada', many: 'iniciativas publicadas',
    title: 'Leis publicadas: quem foi ouvido',
    description: 'As leis aprovadas e publicadas nesta legislatura, com quem foi ouvido antes da votação: pareceres, audições, audiências e consulta pública, por data e com a fonte.'
  },
  discussao: {
    screen: 'em-discussao', base: l => !inForce(l),
    scopes: [
      { key: '', label: 'A caminho', test: onItsWay },
      { key: 'consulta', label: 'Consulta aberta', test: l => onItsWay(l) && (l.consultation?.state === 'Aberta' || l.consultation?.state === 'A abrir') },
      { key: 'pareceres', label: 'Com pareceres', test: l => onItsWay(l) && l.got > 0 },
      { key: 'audicoes', label: 'Com audições', test: l => onItsWay(l) && heardOn(l) },
      { key: 'mudancas', label: 'Com propostas de alteração', test: l => onItsWay(l) && changed(l) },
      { key: 'paradas', label: 'Já não avançam', test: l => !onItsWay(l) }
    ],
    lede: 'As leis que o Parlamento ainda discute e quem está a ser ouvido sobre elas.',
    chart: 'Quem está a ser ouvido, por tema', one: 'lei', many: 'leis',
    title: 'Leis em discussão: quem está a ser ouvido',
    description: 'As leis em discussão no Parlamento com quem está a ser ouvido: pareceres pedidos e recebidos, audições, audiências e as consultas públicas abertas, por data e com a fonte.'
  }
};
const FIRST = LIST_PAGE, PAGE = LIST_PAGE;
/** The theme pick's own last option (?tema=outras): the laws heard by a committee with no theme (inquiries, CTED, working groups). */
const OTHER = 'outras';

/**
 * Leis (/leis) and Em discussão (/em-discussao): one component, two cards (route data `mode`). Each law with its footprint
 * (law-footprint.component) opened in place: the lobbying law's "pegada legislativa", as far as Parliament's files already carry
 * it. Leis holds the laws in force (published, STAGE_RULE), Em discussão the ones still on their way, the stopped ones one click
 * away. Under "Consulta aberta" the chart is the consultations' calendar (the old /consultas). Same skeleton as Finanças (rule 28).
 * Every choice is in the address (?ver= ?q= ?tema= ?sub= ?fase= ?ordem= ?abrir=); a law asked for on the wrong card is sent to its own.
 * The theme (docs/design.md §6.6) keeps a law when any of its committees is in it, and narrows the whole card: counts, chart,
 * calendar and list. At /tema/:key/leis it is fixed by the path; an old ?comissao=<name or code> is read as its sub-theme.
 * Laws are ordered by date only: neither the laws nor anybody heard is ranked by how often (produto.md §2 rule 9). The chart is the
 * card's laws by theme (each law in every theme of its committees, as the theme pick counts them); a bar filters the list.
 * Published initiatives are counted as the diplomas they became (laws.ts diplomasOf): several initiatives can make one law.
 */
import { SwitchComponent } from '../../shared/switch.component';
@Component({
  selector: 'vp-leis',
  standalone: true,
  imports: [RouterLink, ThemeChipComponent, SourceChipComponent, InfoComponent, RevealDirective, ConsultCalendarComponent, FinHeadComponent, FinCountsComponent, FinNextComponent, LawFootprintComponent, ResumoComponent, FilterSheetComponent, ThemePickComponent, ThemeActiveComponent, SwitchComponent],
  template: `
    <div class="fin-page">
      <vp-fin-head section="influencia" [screen]="m().screen" [files]="[file()]">
        <span lede>{{ m().lede }}</span>
        <ng-container top>@if (counts(); as c) { <vp-fin-counts [items]="c" /> }</ng-container>
      </vp-fin-head>

      @if (file(); as f) {
        <section class="sec" aria-labelledby="h-leis">
          <div class="section-head">
            <h2 id="h-leis">{{ m().chart }} <small>legislatura {{ f.legislature }}</small></h2>
            <vp-src [items]="receipts()" [title]="m().title" />
          </div>
          <vp-switch label="Que leis" wide="chips" [options]="scopeOptions()" [value]="scope()" (pick)="go({ ver: $event || null, fase: null, abrir: null })" />
          @if (scope() === 'consulta') {
            <div class="wk-sum"><p class="wk-when"><b>{{ nf(scoped().length) }}</b> {{ scoped().length === 1 ? 'lei aberta' : 'leis abertas' }} à opinião de qualquer pessoa · cada uma até ao fim da sua barra</p></div>
            <vp-consult-calendar [laws]="laws()" [committees]="consultCommittees()" (pick)="peekLaw($event)" />
            <p class="hint how">Como ler <vp-info label="Como ler este calendário">Cada barra é uma consulta pública (apreciação pública), do primeiro ao último dia; a linha vertical é hoje. A verde as abertas, a cinzento as que terminaram nos últimos 45 dias. Durante esse período qualquer pessoa ou organização pode enviar ao Parlamento a sua opinião: a forma de participar está na página oficial da lei. Clica numa barra para abrir essa lei.</vp-info></p>
          } @else {
            <div class="wk-sum">
              <p class="wk-when"><b>{{ nf(scoped().length) }}</b> {{ scoped().length === 1 ? m().one : m().many }}@if (became(); as b) {, que deram {{ b }}} · <b>{{ nf(heardIn()) }}</b> pareceres, contributos, audições e audiências</p>
            </div>
            @if (themeBars().length) {
              <ol class="hbars th-bars" vpReveal role="group" [attr.aria-label]="m().chart">
                @for (r of themeBars(); track r.key) {
                  <li><button type="button" class="hbar" [class.on]="r.on" [attr.aria-pressed]="r.on" [style.--bar]="r.color" (click)="pickBar(r.key)">
                    <span class="hbar-label">{{ r.label }}</span>
                    <span class="hbar-track"><i [style.width.%]="r.w"></i></span>
                    <span class="hbar-n">{{ nf(r.n) }}</span>
                  </button></li>
                }
              </ol>
            } @else { <p class="hint">Nenhuma lei com esta escolha.</p> }
            <p class="hint how">Como ler <vp-info label="Como ler este gráfico">Cada barra é um tema (ou, dentro de um tema, cada subtema): quantas destas leis passaram por uma comissão desse tema. Uma lei tratada por comissões de temas diferentes conta em cada um, por isso a soma pode passar o total. Clica numa barra para filtrar a lista; outra vez, para largar. {{ themeRule }}</vp-info></p>
          }
          @if (peeked(); as p) {
            <div class="panel open peek" role="region" [attr.aria-label]="p.title">
              <div class="peek-head">
                <div>
                  <p class="peek-meta">{{ p.kind }} · {{ mode() === 'vigor' ? 'publicada a ' + ptDate(p.diploma?.date ?? p.stage?.date) : 'último registo ' + ptDate(p.last) }} · <b>{{ nf(p.heard) }}</b> {{ p.heard === 1 ? 'ouvido' : 'ouvidos' }}</p>
                  <h3>{{ p.title }}</h3>
                </div>
                <button type="button" class="link" (click)="peek.set(null)">Fechar</button>
              </div>
              <!-- E3: what the law would change, in plain words, before who was heard (AI, labelled; nothing when there is no checked summary). -->
              <vp-resumo [iniId]="p.id" />
              <vp-law-footprint [iniId]="p.id" [bare]="true" />
              <button type="button" class="link" (click)="open(p.id)">Ver na lista ›</button>
            </div>
          }
        </section>

        <span id="lista" class="anchor"></span>
        <div class="filter-bar"><vp-filter-sheet>
          <label class="search"><span class="sr-only">Procurar lei ou entidade</span>
            <input type="search" autocomplete="off" [placeholder]="phone() ? 'Procurar lei ou entidade' : 'Procurar lei ou entidade ouvida — ex.: habitação, Ordem dos Advogados'" [value]="q()" (input)="go({ q: $any($event.target).value.trim() || null, abrir: null })">
          </label>
          @if (mode() === 'discussao') {
            <label><span class="sr-only">Fase</span>
              <select (change)="go({ fase: $any($event.target).value || null, abrir: null })">
                <option value="" [selected]="!phase()">Todas as fases</option>
                @for (p of phases(); track p.value) { <option [value]="p.value" [selected]="phase() === p.value">{{ p.value }} ({{ p.count }})</option> }
              </select>
            </label>
          }
          @if (!themeFixed()) {
            <div class="theme-field"><span class="theme-label sr-only">Tema</span>
              <vp-theme-pick [value]="themeF()" [counts]="themeCounts()" [extras]="themeExtras()" [extraValue]="otherOnly() ? OTHER : null"
                             (themeChange)="setTheme($event)" (extra)="setOther()" />
            </div>
          }
          @if (filtered()) { <button type="button" class="reset" (click)="clear()">Limpar filtros</button> }
        </vp-filter-sheet></div>

        <section class="sec" aria-label="Lista das leis">
          <p class="hits" role="status"><b>{{ nf(listed().length) }}</b> {{ listed().length === 1 ? m().one : m().many }}@if (filtered()) { de {{ nf(total()) }} } <vp-theme-active [value]="themeF()" [extraLabel]="otherOnly() ? 'outras comissões' : null" (clear)="clearTheme()" /> · {{ orderLabel().toLowerCase() }}@if (other(); as o) { · <a [routerLink]="o.link" [queryParams]="otherQuery()">+{{ nf(o.n) }} em {{ o.label }} ›</a> }</p>
          @if (listKey().length) {
            <p class="th-key">@for (k of listKey(); track k.label) { <span><i [style.background]="k.color"></i>{{ k.label }}</span> }<vp-info label="Sobre as cores">O ponto de cada lei é o tema da primeira comissão que a tratou. {{ themeRule }}</vp-info></p>
          }
          <ol class="rank-list laws">
            @for (l of listed().slice(0, limit()); track l.id) {
              <li>
                <button type="button" class="rank-row" [attr.aria-expanded]="opened() === l.id" (click)="open(l.id)">
                  <span class="rank-who">
                    <span class="rank-meta pc">@if (l.diploma; as d) { <b>{{ d.type }} n.º {{ d.number }}</b><span>{{ l.kind }}</span> } @else { <b>{{ l.kind }}</b> }
                      @if (mode() === 'vigor') { <span>publicada a {{ ptDate(l.diploma?.date ?? l.stage?.date) }}</span> }
                      @else {
                        @if (l.consultation; as c) { @if (c.state !== 'Terminada' && !l.stage?.end) { <span class="state open">{{ c.state === 'Aberta' ? 'Consulta aberta até ' + ptDate(c.to) : 'Consulta a abrir' }}</span> } }
                        @if (l.stage; as s) { <span class="state" [class.stop]="s.end">{{ s.label }}</span> }
                        <span>último registo {{ ptDate(l.last) }}</span>
                      }
                      <!-- The row is itself a button: the label is not a link here. -->
                      <vp-theme-chip [committee]="l.committees[0]" [link]="false" [ended]="!!l.stage?.end" />
                    </span>
                    <!-- A phone: one quiet line (the law and its date, or where it is); the initiative's id only in the opened part. -->
                    <span class="rank-meta ph">
                      @if (mode() === 'vigor') { <span>{{ lawName(l) }}</span><span>{{ dayMonth(l.diploma?.date ?? l.stage?.date) }}</span> }
                      @else {
                        @if (l.consultation; as c) { @if (c.state !== 'Terminada' && !l.stage?.end) { <span class="cons">{{ c.state === 'Aberta' ? 'Consulta até ' + dayMonth(c.to) : 'Consulta a abrir' }}</span> } }
                        @if (l.stage; as s) { <span>{{ s.label }}</span> }
                      }
                      <span><vp-theme-chip [committee]="l.committees[0]" [link]="false" [showCommittee]="false" [ended]="!!l.stage?.end" /></span>
                    </span>
                    <span class="rank-name"><span class="t pc">{{ l.title }}</span><span class="t ph">{{ cutWords(l.title, 96) }}</span><span class="caret" aria-hidden="true"></span></span>
                    <span class="rank-meta pc">{{ parts(l) }}</span>
                  </span>
                  <span class="vs-bar" aria-hidden="true"><i class="fill" data-grow="x" [style.width.%]="100 * l.heard / maxHeard()"></i></span>
                  <span class="rank-value" [class.zero]="!l.heard">{{ nf(l.heard) }}<small>{{ l.heard === 1 ? 'ouvido' : 'ouvidos' }}</small></span>
                </button>
                @if (opened() === l.id) {
                  <div class="panel open">
                    <p class="ph-id">{{ l.kind }} · {{ mode() === 'vigor' ? 'publicada a ' + ptDate(l.diploma?.date ?? l.stage?.date) : 'último registo ' + ptDate(l.last) }}</p>
                    <vp-resumo [iniId]="l.id" />
                    <vp-law-footprint [iniId]="l.id" [bare]="true" />
                  </div>
                }
              </li>
            }
            @empty { <li><p class="hint">Nenhuma lei com estes filtros. <button type="button" class="link" (click)="clear()">Limpar filtros</button></p></li> }
          </ol>
          @if (listed().length > limit()) {
            <button type="button" class="more" (click)="limit.set(limit() + PAGE)">Ver mais {{ nf(min(PAGE, listed().length - limit())) }}<span>faltam {{ nf(listed().length - limit()) }}</span></button>
          }
        </section>

        <vp-fin-next section="influencia" [screen]="m().screen">Fonte: Assembleia da República, ficheiros Iniciativas e Atividades. Cada lei liga-se a um registo só pelo identificador oficial; a fase de cada lei, pela regra do percurso.</vp-fin-next>
      } @else {
        <p class="hint" data-loading>A carregar…</p>
      }
    </div>
  `,
  styles: `
    :host { display: block; }
    .choice b { margin-left: 2px; font-weight: 600; }
    .laws .rank-row { grid-template-columns: minmax(0, 1fr) minmax(80px, 160px) 5.5em; grid-template-areas: "who bar value"; gap: 4px 18px; padding: 12px 6px; align-items: center; }
    .laws .rank-who { grid-area: who; display: grid; gap: 3px; min-width: 0; }
    .laws .rank-name { display: flex; align-items: flex-start; font-size: 16px; font-weight: 600; line-height: 1.35; color: var(--ink); }
    .laws .rank-name .t { display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: anywhere; }
    .laws [aria-expanded="true"] .rank-name .t { -webkit-line-clamp: unset; }
    .laws .rank-meta { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 6px; font-size: 13px; color: var(--muted); }
    .laws .rank-meta b { color: var(--ink); font-weight: 600; }
    .laws .vs-bar { grid-area: bar; }
    .laws .rank-value { grid-area: value; display: grid; justify-items: end; font-size: 18px; font-weight: 600; color: var(--ink); }
    .laws .rank-value.zero { color: var(--muted); font-weight: 400; }
    .laws .rank-value small { font-size: 12px; font-weight: 400; color: var(--muted); }
    .peek { display: grid; gap: 14px; margin-top: 14px; }
    .peek-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }
    .peek-head h3 { margin: 2px 0 0; font-size: 17px; line-height: 1.35; color: var(--ink); }
    .peek-meta { margin: 0; font-size: 13px; color: var(--muted); }
    .peek-meta b { color: var(--ink); font-weight: 600; }
    .peek .link { align-self: start; white-space: nowrap; }
    .state { padding: 1px 7px; border-radius: 4px; background: var(--band); color: var(--ink); font-size: 12.5px; font-weight: 600; }
    .state.open { background: var(--green); color: #fff; }
    .state.stop { color: var(--muted); }
    .filter-bar .theme-field { flex: 0 1 300px; }
    .th-bars { margin-top: 12px; }
    .th-bars .hbar.on .hbar-label { color: var(--green); font-weight: 600; }
    .link { font: 600 13px var(--sans); color: var(--green); background: none; border: 0; padding: 0; cursor: pointer; text-decoration: underline; }
    .laws .rank-meta.ph, .laws .rank-name .t.ph, .laws .ph-id { display: none; }
    /* The theme of each law's first committee (core/themes.ts): a dot before its title, named in the key over the list. */
    .th-key { margin: 4px 0 10px; display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; font-size: 11.5px; color: var(--muted); }
    .th-key span { display: inline-flex; align-items: center; gap: 5px; }
    .th-key i { width: 8px; height: 8px; border-radius: 2px; flex: none; }
    @media (max-width: 560px) {
      /* Rows edge to edge between hairlines: one quiet line, a short title, then a thin bar with its count. */
      .laws { margin-inline: -16px; }
      .laws .rank-row { grid-template-columns: minmax(0, 1fr) auto; grid-template-areas: "who who" "bar value"; gap: 10px 12px; padding: 14px 16px; }
      .laws .rank-row:hover { background: none; }
      .laws .rank-row[aria-expanded="true"] { background: var(--band); border-bottom-color: transparent; }
      .laws .rank-who { gap: 4px; }
      .laws .pc { display: none; }
      .laws .rank-meta.ph { display: flex; order: -1; gap: 0; }
      .laws .rank-meta.ph > span + span::before { content: '·'; padding-inline: 6px; color: var(--muted); font-weight: 400; }
      .laws .cons { display: inline-flex; align-items: center; gap: 6px; color: var(--green); font-weight: 600; }
      .laws .cons::before { content: ''; width: 7px; height: 7px; border-radius: 50%; background: var(--green); }
      .laws .rank-name .t.pc { display: none; }
      .laws .rank-name .t.ph { display: block; overflow-wrap: normal; }
      /* Opened: the whole title in place of the short one. */
      .laws [aria-expanded="true"] .rank-name .t.ph { display: none; }
      .laws [aria-expanded="true"] .rank-name .t.pc { display: block; }
      .laws .caret { width: 18px; height: 22px; margin-left: 8px; background: none; border: 0; color: var(--muted); }
      .laws .vs-bar { height: 6px; align-self: center; }
      .laws .rank-value { display: flex; align-items: baseline; gap: 4px; font-size: 15px; }
      .laws .rank-value small { font-size: 13px; }
      /* What it opens carries on the row's tint: one section, no rule between them. */
      .laws .panel.open { margin: 0; padding: 0 16px 20px; box-shadow: none; border-bottom: 1px solid var(--line); gap: 12px; }
      .laws .ph-id { display: block; margin: 0; font-size: 13px; color: var(--muted); }
    }
  `
})
export class LeisComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly file = toSignal(inject(InfluenceService).file$);
  readonly mode = signal<Mode>(this.route.snapshot.data['mode'] === 'discussao' ? 'discussao' : 'vigor');
  readonly m = computed(() => MODES[this.mode()]);
  readonly nf = nf;
  readonly ptDate = ptDate;
  readonly min = Math.min;
  readonly PAGE = PAGE;
  readonly limit = signal(FIRST);
  readonly phone = phoneSignal();
  readonly dayMonth = dayMonth;
  readonly cutWords = cutWords;

  private readonly params = toSignal(this.route.queryParamMap.pipe(map(p => ({
    ver: (p.get('ver') ?? '') as Scope, q: p.get('q') ?? '', comissao: p.get('comissao') ?? '', fase: p.get('fase') ?? '',
    ordem: p.get('ordem') ?? '', abrir: p.get('abrir'), tema: p.get('tema') ?? '', sub: p.get('sub')
  }))), { requireSync: true });
  /** /tema/:key/leis: the theme's key from the path (null anywhere else). */
  private readonly pathKey = toSignal(this.route.paramMap.pipe(map(p => p.get('key'))), { requireSync: true });
  readonly scope = computed(() => this.m().scopes.some(s => s.key === this.params().ver) ? this.params().ver : '');
  readonly q = computed(() => this.params().q);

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
  private inTheme(l: Law): boolean {
    if (this.otherOnly()) return l.committees.some(c => !committeeCode(c));
    const f = this.themeF();
    return !themeFilterOn(f) || l.committees.some(c => matchesCommitteeName(c, f));
  }
  readonly phase = computed(() => this.params().fase);
  readonly opened = computed(() => this.params().abrir);

  /** Every law of the file; this card's laws; the chosen button's laws. */
  private readonly all = computed(() => { const f = this.file(); return f ? lawsOf(f, todayIso()) : []; });
  private readonly cardLaws = computed(() => this.all().filter(this.m().base));
  readonly laws = computed(() => this.cardLaws().filter(l => this.inTheme(l)));
  readonly scopes = computed(() => this.m().scopes.map(s => ({ ...s, n: this.laws().filter(s.test).length })));
  readonly scopeOptions = computed(() => this.scopes().map(s => ({ key: s.key, label: s.label, count: nf(s.n) })));
  readonly scoped = computed(() => { const t = this.m().scopes.find(s => s.key === this.scope())!.test; return this.laws().filter(t); });
  readonly heardIn = computed(() => this.scoped().reduce((s, l) => s + l.heard, 0));
  readonly maxHeard = computed(() => Math.max(1, ...this.laws().map(l => l.heard)));

  readonly phases = computed(() => counted(this.scoped().map(l => l.stage?.label)));
  /** The card's laws under the chosen button, per theme and sub-theme: each law once, however many of its committees match. */
  readonly themeCounts = computed(() => {
    const n = new Map<string, number>(), add = (k: string) => n.set(k, (n.get(k) ?? 0) + 1);
    const test = this.m().scopes.find(s => s.key === this.scope())!.test;
    for (const l of this.cardLaws().filter(test)) {
      const keys = new Set<string>();
      for (const c of l.committees) { const s = subOfCommittee(committeeCode(c)); if (s) keys.add(s.theme).add(`${s.theme}:${s.key}`); else keys.add(OTHER); }
      keys.forEach(add);
    }
    return n;
  });
  readonly themeExtras = computed(() => [{ key: OTHER, label: 'Outras comissões', count: this.themeCounts().get(OTHER) ?? 0 }]);
  /** Out of how many: the card's laws, or the theme's when the path fixes it (then the theme is not a filter to clear). */
  readonly total = computed(() => this.themeFixed() ? this.laws().length : this.cardLaws().length);
  readonly filtered = computed(() => !!(this.q() || this.phase() || this.scope()
    || (!this.themeFixed() && (themeFilterOn(this.themeF()) || this.otherOnly()))));
  readonly orderLabel = computed(() => this.mode() === 'vigor' ? 'Publicadas mais recentes' : this.scope() === 'consulta' ? 'A fechar primeiro' : 'Registo mais recente');
  readonly listed = computed(() => {
    const q = fold(this.q()), p = this.phase();
    const rows = this.scoped().filter(l => (!q || l.hay.includes(q)) && (!p || l.stage?.label === p));
    if (this.mode() === 'vigor') return [...rows].sort((a, b) => (b.stage?.date ?? '').localeCompare(a.stage?.date ?? '') || a.id.localeCompare(b.id));
    // Open to everyone: the one closing first leads.
    if (this.scope() === 'consulta') return [...rows].sort((a, b) => (a.consultation?.to ?? '').localeCompare(b.consultation?.to ?? ''));
    return rows;
  });

  /** A search that also matches laws of the other card: how many, and the way there. */
  readonly other = computed(() => {
    const q = fold(this.q());
    if (!q) return null;
    const n = this.all().filter(l => !this.m().base(l) && l.hay.includes(q)).length;
    return n ? (this.mode() === 'vigor' ? { n, label: 'Em discussão', link: '/em-discussao' } : { n, label: 'Leis publicadas', link: '/leis' }) : null;
  });
  /** The other card keeps the search and the theme. */
  readonly otherQuery = computed(() => ({ q: this.q(), ...(this.otherOnly() ? { tema: OTHER, sub: null } : themeFilterParams(this.themeF())) }));

  /** Published initiatives, as what they became: "68 leis e 1 resolução" (each diploma once); nothing on Em discussão. */
  readonly became = computed(() => this.mode() === 'vigor' && this.scoped().length ? diplomaWords(diplomasOf(this.scoped()), nf) : null);

  /**
   * The chart: the chosen button's laws per theme (themeCounts, the theme pick's own numbers, so a bar and the list it filters
   * agree), or per sub-theme once a theme is chosen; "Outras comissões" last. The longest bar is the most laws, nothing more.
   */
  readonly themeBars = computed(() => {
    const n = this.themeCounts(), f = this.themeF(), other = this.otherOnly();
    const rows = f.theme && !other
      ? subsOf(f.theme).map(s => ({ key: `${s.theme}:${s.key}`, label: s.label, color: subColor(s), on: f.sub === s.key, n: n.get(`${s.theme}:${s.key}`) ?? 0 }))
      : [...THEMES.map(t => ({ key: t.key as string, label: t.label, color: t.color, on: false, n: n.get(t.key) ?? 0 })),
         { key: OTHER, label: 'Outras comissões', color: THEME_GREY, on: other, n: n.get(OTHER) ?? 0 }];
    const last = (k: string) => k === OTHER ? 1 : 0;
    const shown = rows.filter(r => r.n).sort((a, b) => last(a.key) - last(b.key) || b.n - a.n), max = Math.max(1, ...shown.map(r => r.n));
    return shown.map(r => ({ ...r, w: 100 * r.n / max }));
  });
  /** A bar filters the list by its theme or sub-theme; the chosen sub-theme, again, goes back to its theme. */
  pickBar(key: string): void {
    if (key === OTHER) { if (this.otherOnly()) this.clearTheme(); else this.setOther(); return; }
    const [theme, sub] = key.split(':') as [ThemeKey, string | undefined];
    this.setTheme(sub && this.themeF().sub === sub ? { theme, sub: null } : { theme, sub: sub ?? null });
  }

  /** A law picked on the consultations' calendar is shown right under it (no scrolling away); the list's own opening is separate. */
  readonly peek = signal<string | null>(null);
  readonly peeked = computed(() => { const id = this.peek(); return id ? this.all().find(l => l.id === id) ?? null : null; });

  readonly counts = computed((): FinCount[] | null => {
    if (!this.file()) return null;
    const l = this.laws(), going = l.filter(onItsWay);
    const asked = l.reduce((s, x) => s + x.asked, 0), got = l.reduce((s, x) => s + x.got, 0);
    const d = diplomasOf(l), dc = diplomasOf(l.filter(changed));
    const c = this.file()!.counts;
    return this.mode() === 'vigor' ? [
      { n: c ? `${nf(d.laws)} de ${nf(c.laws)}` : nf(d.laws),
        label: c ? 'leis publicadas com alguém ouvido' : d.resolutions ? `leis publicadas · ${nf(d.resolutions)} ${d.resolutions === 1 ? 'resolução' : 'resoluções'}` : 'leis publicadas',
        info: `Das ${c ? nf(c.laws) : 'leis'} leis publicadas nesta legislatura, estas ${nf(d.laws)} têm registo de quem foi ouvido (pareceres, contributos, audições, audiências ou consulta pública), cada lei uma vez: ${nf(l.length)} iniciativas deram ${diplomaWords(d, nf)}, porque várias iniciativas podem dar a mesma lei. ${c ? 'As outras ficam fora desta lista: não têm nenhum desses registos nos ficheiros do Parlamento, o que não quer dizer que ninguém tenha sido ouvido, só que não ficou registado. ' : ''}As resoluções da Assembleia são recomendações e contam à parte${c ? ` (${nf(c.resolutions)} publicadas)` : ''}. Publicada não quer dizer já em vigor: cada lei diz quando começa.` },
      { n: nf(got), label: 'pareceres recebidos', info: `De ${nf(asked)} pedidos, antes de cada lei ser aprovada. Um pedido sem parecer na lista quer dizer só que o ficheiro de Iniciativas não regista um parecer recebido.` },
      { n: nf(dc.laws + dc.resolutions), label: 'com propostas de alteração', info: 'Leis com propostas de alteração ou um texto de substituição registados pela comissão antes da votação, cada um com o documento oficial e o partido que o assina. Uma proposta não quer dizer que o texto mudou: abre a lei para ver o quadro comparativo e como votou cada grupo.' }
    ] : [
      { n: c ? `${nf(going.length)} de ${nf(c.onItsWay)}` : nf(going.length), label: c ? 'a caminho com alguém ouvido' : 'leis a caminho',
        info: `Iniciativas ainda sem fim no percurso: na comissão, na generalidade, na especialidade, na votação final ou no Presidente da República.${c ? ` Das ${nf(c.onItsWay)} que o Parlamento tem a caminho, só estas têm registo de quem foi ouvido; nas outras ainda não há parecer, audição, audiência nem consulta pública.` : ''}` },
      { n: nf(going.filter(x => x.consultation?.state === 'Aberta').length), label: 'abertas à opinião hoje', info: 'Em apreciação pública na data de hoje do teu dispositivo: qualquer pessoa ou organização pode enviar a sua opinião ao Parlamento.' },
      { n: nf(going.reduce((s, x) => s + x.heard, 0)), label: 'pareceres e audições', info: 'Pareceres, contributos, audições e audiências registados até agora, somados em todas as leis a caminho.' }
    ];
  });

  readonly receipts = computed((): ReceiptItem[] => {
    const f = this.file();
    if (!f) return [];
    const l = this.scoped();
    return [
      { label: 'Leis listadas', value: nf(l.length), src: f.src.initiatives },
      { label: 'Fase de cada lei', value: nf(l.filter(x => x.stage).length), src: f.src.stages ?? f.src.initiatives },
      { label: 'Pareceres pedidos e recebidos', value: nf(l.reduce((s, x) => s + x.asked + x.got, 0)), src: f.src.opinions },
      { label: 'Audições que citam uma lei', value: nf(l.reduce((s, x) => s + x.hearings, 0)), src: f.src.audicoes },
      { label: 'Audiências que citam uma lei', value: nf(l.reduce((s, x) => s + x.audiences, 0)), src: f.src.audiencias },
      { label: 'Apreciações públicas', value: nf(l.filter(x => x.consultation).length), src: f.src.consultations },
      { label: 'Contributos escritos', value: nf(l.reduce((s, x) => s + x.contributions, 0)), src: f.src.contributions },
      { label: 'Propostas de alteração e textos de substituição', value: nf(l.reduce((s, x) => s + x.amendments, 0)), src: f.src.changes },
      { label: 'Diplomas publicados', value: nf(l.filter(x => x.diploma).length), src: f.src.diplomas }
    ];
  });

  /* ---------- themes: a law's dot is its first committee's theme (Law.committees carries names); the key, the themes listed. */
  readonly themeRule = THEME_RULE;
  readonly listKey = computed(() => themeKey(this.listed().map(l => committeeThemeByName(l.committees[0]))));
  lawColor(l: Law): string { return committeeColorByName(l.committees[0]); }
  lawTheme(l: Law): string { return committeeThemeByName(l.committees[0])?.label ?? 'Sem tema'; }
  /** The committee of each law's public consultation (from the file), for the calendar's dots. */
  readonly consultCommittees = computed(() => new Map((this.file()?.consultations ?? []).map(c => [c.ini, c.committee])));

  /** "Lei 63/2026", "Resolução da AR 264/2026": the law a row became, short, for a phone; without one, the kind of initiative. */
  lawName(l: Law): string {
    const d = l.diploma;
    return d ? `${d.type.replace(' da Assembleia da República', ' da AR')} ${d.number}` : l.kind.replace(/\s+\S+$/, '');
  }

  parts(l: Law): string {
    const p: string[] = [];
    if (l.asked) p.push(l.got ? `${nf(l.got)} de ${nf(l.asked)} pareceres` : `${nf(l.asked)} ${l.asked === 1 ? 'pedido' : 'pedidos'}, nenhum parecer registado`);
    if (l.hearings) p.push(`${nf(l.hearings)} ${l.hearings === 1 ? 'audição' : 'audições'}`);
    if (l.audiences) p.push(`${nf(l.audiences)} ${l.audiences === 1 ? 'audiência' : 'audiências'}`);
    if (l.contributions) p.push(`${nf(l.contributions)} ${l.contributions === 1 ? 'contributo' : 'contributos'}`);
    if (l.amendments) p.push(`${nf(l.amendments)} ${l.amendments === 1 ? 'proposta de alteração' : 'propostas de alteração'}`);
    if (l.consultation && !p.length) p.push('consulta pública');
    return p.join(' · ');
  }

  /** A bar of the chart: the law opens under the chart, where the eye already is; a law of the other card is opened there. */
  peekLaw(id: string): void {
    const law = this.all().find(l => l.id === id);
    if (law && !this.m().base(law)) { this.open(id); return; }
    this.peek.set(this.peek() === id ? null : id);
  }

  /** Opens a law in place (a row, or "Ver na lista"); a law of the other card is opened there. */
  open(id: string): void {
    if (this.opened() === id) { this.go({ abrir: null }); return; }
    const law = this.all().find(l => l.id === id);
    if (law && !this.m().base(law)) {
      void this.router.navigate([lawPath(law.stage)], { queryParams: { abrir: id } });
      return;
    }
    const inScope = this.listed().findIndex(l => l.id === id);
    if (inScope < 0) {
      const scope = law && !this.m().scopes.find(s => s.key === this.scope())!.test(law) ? null : this.scope() || null;
      const leave: Record<string, null> = law && !this.inTheme(law) && !this.themeFixed() ? { tema: null, sub: null, comissao: null } : {};
      this.go({ q: null, fase: null, ver: scope, abrir: id, ...leave });
    } else this.go({ abrir: id });
    const i = inScope < 0 ? 0 : inScope;
    if (i >= this.limit()) this.limit.set(i + 1);
    setTimeout(() => {
      const at = this.listed().findIndex(l => l.id === id);
      if (at >= this.limit()) this.limit.set(at + 1);
      setTimeout(() => document.querySelector('.laws .panel.open')?.closest('li')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
    }, 60);
  }

  /**
   * ?abrir= on arrival (a link from Audições, Procurar, a footprint): once the list is there, show the opened row and scroll to it.
   * Only the first time: opening a row on the page scrolls by itself (open()). The signal write waits for a task (no write in an effect).
   */
  private arrived = false;
  private readonly arrive = effect(() => {
    const id = this.opened(), rows = this.listed();
    if (this.arrived || !this.file()) return;
    this.arrived = true;
    const at = id ? rows.findIndex(l => l.id === id) : -1;
    if (at < 0) return;
    setTimeout(() => {
      if (at >= this.limit()) this.limit.set(at + 1);
      setTimeout(() => document.querySelector('.laws .panel.open')?.closest('li')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120);
    });
  });

  go(q: Record<string, string | null>): void {
    if ('q' in q || 'tema' in q || 'sub' in q || 'ver' in q || 'fase' in q) this.limit.set(FIRST);
    if ('ver' in q) this.peek.set(null);
    void this.router.navigate([], { relativeTo: this.route, queryParams: q, queryParamsHandling: 'merge', replaceUrl: true });
  }
  clear(): void { this.go({ ver: null, q: null, tema: null, sub: null, comissao: null, fase: null, ordem: null, abrir: null }); }

  setTheme(f: ThemeFilter): void { this.go({ ...themeQuery(f, this.themeFixed()), comissao: null, abrir: null }); }
  setOther(): void { this.go({ tema: OTHER, sub: null, comissao: null, abrir: null }); }
  /** The ✕ on the chip: leave the theme, keep the screen and its other filters (inside a theme page, the same screen outside it). */
  clearTheme(): void {
    if (this.themeFixed()) leaveTheme(this.router, this.route, this.m().screen);
    else this.go({ tema: null, sub: null, comissao: null, abrir: null });
  }

  private readonly title = pageTitle(() => this.m().title, () => this.m().description);
}
