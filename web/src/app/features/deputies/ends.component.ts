import { RevealDirective } from '../../shared/reveal.directive';
import { Component, DestroyRef, ElementRef, computed, effect, inject, input, output, signal, untracked, viewChild } from '@angular/core';
import { CountedList, DeputyCounts, ExtraValue, ListedValue } from '../../core/models/deputy-activity.models';
import { DeputyProfile } from '../../core/models/deputy.models';
import { partyColor } from '../../core/site/party-colors';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';

/** A count of the activity file, or a profile value from the biography (deputy page only). */
type Metric = CountedList | ExtraValue | 'terms' | 'committees' | 'age';
const LONG = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const long = (iso: string) => `${+iso.slice(8, 10)} de ${LONG[+iso.slice(5, 7) - 1]}`;

/** What a click on "com atividade" / "com zero" / "Os 10 mais ativos" asks the list below to show. */
export interface EndsPick { label: string; ids: Set<string>; metric: ListedValue }

/** A metric's label inside a sentence: lower case, except a proper name (Parlamento dos Jovens). */
export const lowerLabel = (label: string): string => label === 'Parlamento dos Jovens' ? label : label.toLowerCase();

/**
 * /deputados: every full-term deputy ("Efetivo") as one thin bar over the whole legislature (the name card adds
 * the date of their latest entry in that count), from most to least active in one count, in the
 * party's colour (deputies with zero are not drawn: the "com zero" count opens them). The summary line counts those with activity, those with
 * zero and the 10 most active.
 * Temporary substitutes are left out: they may have sat for weeks. Same head and summary line as the bars on
 * /votacoes and /iniciativas; the two counts open those deputies in the list below.
 */

import { SwitchComponent } from '../../shared/switch.component';
@Component({
  selector: 'vp-ends',
  standalone: true,
  imports: [SourceChipComponent, RevealDirective, SwitchComponent],
  // Phones: a tap outside the tabs, or Escape, closes the open menu.
  host: { '(document:click)': 'outside($event)', '(document:keydown.escape)': 'menu.set(null)' },
  template: `
    @if (view(); as v) {
      <section class="ends" [class.focus]="!!focus()" aria-labelledby="ends-title">
        <div class="section-head">
          <h2 id="ends-title">{{ focus() ? 'Em comparação com os outros deputados' : 'Os mais ativos' }}</h2>
          <vp-src [src]="src()" [label]="label()" [value]="v.total" />
        </div>
        <!-- A tab per group; only the chosen group's buttons show. Phones: a tab opens its choices in a menu under it. -->
        <div class="tabs" role="group" aria-label="Grupo">
          @for (g of groups(); track g.name; let i = $index) {
            <span class="tab-wrap" [class.end]="i >= 2">
              <button type="button" class="tab" [class.on]="g.name === group().name" [attr.aria-pressed]="g.name === group().name" [attr.aria-expanded]="phone() ? menu() === g.name : null"
                (click)="pickGroup(g)">{{ g.name }}</button>
              @if (menu() === g.name) {
                <span class="menu" role="menu" [attr.aria-label]="g.name">
                  @for (m of g.metrics; track m.key) {
                    <button type="button" role="menuitemradio" [class.on]="metric() === m.key" [attr.aria-checked]="metric() === m.key" (click)="metric.set(m.key); menu.set(null)">{{ m.label }}</button>
                  }
                </span>
              }
            </span>
          }
        </div>
        <!-- Phones: the group and its choice as two pickers on one row (vp-switch, docs/design.md §7.2); the tabs and chips are PC's. -->
        @if (group(); as g) {
          <div class="sw-row ph-sw">
            <vp-switch label="Grupo" phone="sheet" [options]="groupOptions()" [value]="g.name" (pick)="pickGroupNamed($event)" />
            @if (g.metrics.length > 1) { <vp-switch label="Medir" phone="sheet" [options]="metricOptions()" [value]="metric()" (pick)="metric.set($any($event))" /> }
          </div>
        }
        @if (group(); as g) {
          <div class="choice" role="group" [attr.aria-label]="g.name">
            @for (m of g.metrics; track m.key) {
              <button type="button" [class.on]="metric() === m.key" [attr.aria-pressed]="metric() === m.key" (click)="metric.set(m.key)">{{ m.label }}</button>
            }
          </div>
        }
        <!-- A deputy's page has no summary line: their value and place are in the card over their column, the average is a line. -->
        @if (!focus()) {
        <!-- The site's chart summary (.wk-sum, styles.css): the total as text, then a tile per list it opens. -->
        <div class="wk-sum">
          @if (!shared.includes(metric())) { <p class="wk-when"><b>{{ v.total }}</b> {{ lower(label()) }} no total</p> }
          <!-- Most active first, then those with none. -->
          @if (v.top.length || v.zero) {
            <div class="wk-tiles">
              @if (v.top.length) {
                <button type="button" class="wk-tile" (click)="emit(v.topIds, 'os ' + v.top.length + ' com mais ' + word().unit)"><b>{{ v.top.length }}</b><span>com mais {{ word().unit }}</span></button>
              }
              @if (v.zero) {
                <button type="button" class="wk-tile" (click)="emit(v.zeroIds, 'os ' + v.zero + ' deputados com 0 ' + word().unit)"><b>{{ v.zero }}</b><span>deputados com 0 {{ word().unit }}</span></button>
              }
            </div>
          }
        </div>
        }

        <!-- Phones: the chart is wider than the screen and scrolls sideways, so each column can be tapped. -->
        <div #scroller class="scroll" [style.--n]="v.active.length">
        <!-- The pointer's horizontal position picks the column: its whole strip counts, even the empty space above it. -->
        @for (m of [metric()]; track m) {
        <div #sky class="sky" vpReveal [style.max-width.px]="v.active.length * maxBar" [class.spot]="hover() !== null || selectedShown()" role="group" [attr.aria-label]="'Deputados efetivos, de ' + word().hi + ' a ' + word().lo + ', ' + lower(label())"
          (pointermove)="track($event)" (pointerleave)="hover.set(null)" (click)="clickAt($event)" (keydown)="keyMove($event)">
          <!-- The chart block is rebuilt per list (the @for over [metric()] above), so every list plays the rise. -->
          @for (r of v.active; track r.d.id) {
            <button type="button" class="bar" [attr.tabindex]="$first ? 0 : -1" [class.hl]="hover() === r.d.id || (touch() && selected() === r.d.id)" [class.on]="lit() === r.d.id" [style.height.%]="r.h" [style.background]="color(r.d.party.value)"
              [style.--gw]="hover() === r.d.id || lit() === r.d.id ? grow(r.h).w + 'px' : null" [style.--gh]="hover() === r.d.id || lit() === r.d.id ? grow(r.h).h + 'px' : null"
              [attr.aria-label]="r.d.name.value + ', ' + r.d.party.value + ', ' + r.n"
              (focus)="hover.set(r.d.id)" (blur)="hover.set(null)"></button>
          }
          <!-- The name card, with an arrow down to the column. -->
          <!-- The deputy's page: the average of everyone, as a dashed line across the chart. -->
          @if (focus()) {
            <div class="mean" [style.bottom.%]="v.meanH"></div>
          }
          @if (tip(); as t) {
            <div class="tip" [class.l]="t.edge === 'l'" [class.r]="t.edge === 'r'" [class.tap]="touch()" (click)="$event.stopPropagation(); touch() && chooseDeputy.emit(t.id)" [style.left.%]="t.x" [style.bottom]="'calc(' + t.h + '% + ' + (t.up + 14) + 'px)'" [attr.aria-hidden]="touch() ? null : true">
              <!-- Touch: a tap only shows this card; a tap on the card opens the deputy (on /deputados: their row in the list). -->
              <span class="t"><i [style.background]="color(t.party)"></i>@if (touch()) { <button type="button" class="who">{{ t.name }} ›</button> } @else { <b>{{ t.name }}</b> }<span class="p">{{ t.party }}</span></span>
              <span class="n"><b>{{ t.n }}</b> {{ t.n === 1 ? word().one : word().unit }}@if (metric() !== 'age') { · {{ t.rank }}.º de {{ t.of }} }</span>
              @if (t.last) { <span class="n">Última a {{ t.last }}</span> }
            </div>
          }
        </div>
        }
        <div class="axis" [style.max-width.px]="v.active.length * maxBar">
          <span>{{ word().hi }}</span><span>{{ word().lo }}</span>
        </div>
        </div>
        <!-- Phones on /deputados: the ten at the top as a ranked list (192 one-pixel columns say nothing on a phone). -->
        @if (!focus()) {
          <ol class="top10" [attr.aria-label]="'Os 10 com mais ' + word().unit">
            @for (r of v.active.slice(0, 10); track r.d.id; let i = $index) {
              <li><button type="button" (click)="chooseDeputy.emit(r.d.id)">
                <span class="pos">{{ i + 1 }}</span>
                <span class="nm"><i [style.background]="color(r.d.party.value)"></i><span>{{ r.d.name.value }}</span><small>{{ r.d.party.value }}</small></span>
                <b>{{ r.n }}</b>
                <span class="tr"><i [style.width.%]="r.h" [style.background]="color(r.d.party.value)"></i></span>
              </button></li>
            }
          </ol>
        }
        <ul class="legend">
          @if (focus()) {
            <li class="mean-key"><i></i>média <b>{{ v.mean }}</b></li>
          }
          @for (p of v.parties; track p) { <li><i [style.background]="color(p)"></i>{{ p }}</li> }
        </ul>
        @if (focus()) {
          <p class="note">Cada barra é um deputado efetivo, na cor do partido, nesta legislatura; a de {{ focusName() }} fica acesa. @if (touch()) { Desliza para ver os outros; toca numa barra para ver o deputado e no nome para abrir a página dele. } @else { Passa o rato para ver os outros; clica numa barra para abrir a página desse deputado. }</p>
        } @else {
        <p class="note">Cada barra é um deputado, na cor do partido, com tudo o que fez nesta legislatura; @if (touch()) { ao tocar numa barra, } @else { ao passar o rato, } a data da atividade mais recente. Só deputados efetivos: os temporários podem ter estado poucas semanas. @if (touch()) { Desliza para ver todos; toca no nome para encontrar o deputado na lista abaixo, ou num número acima para ver esses deputados. } @else { Clica numa barra para encontrar o deputado na lista abaixo, ou num número acima para ver esses deputados. }</p>
        }
      </section>
    }
  `,
  styles: `
    /* Same head and summary line as "Esta semana" on /votacoes and the bars on /iniciativas. */
    .ends { display: grid; gap: 12px; }
    /* Group tabs: underlined text, the chosen one green. */
    .tabs { display: flex; flex-wrap: wrap; border-bottom: 1px solid var(--line); }
    .tab-wrap { position: relative; display: flex; }
    /* Phones: the menu under a tab; the chosen choice on a light green band. */
    /* Five rows and a half at most (the cut row says "scroll"). */
    .menu { position: absolute; top: calc(100% + 6px); left: 0; z-index: 15; min-width: 220px; max-width: calc(100vw - 32px); display: grid; padding: 6px; max-height: 254px; overflow-y: auto; overscroll-behavior: contain;
      background: var(--surface); border: 1px solid var(--line); border-radius: 12px; box-shadow: 0 12px 32px rgba(28, 38, 33, .16), 0 2px 6px rgba(28, 38, 33, .06);
      animation: menu-in .14s ease-out; }
    .tab-wrap.end .menu { left: auto; right: 0; }
    .menu button { min-height: 44px; padding: 0 12px; border-radius: 8px; text-align: left; font: 15px var(--sans); color: var(--ink); background: none; border: 0; cursor: pointer; }
    .menu button:hover { background: var(--band); }
    .menu button.on { background: var(--green-soft); font-weight: 600; }
    @keyframes menu-in { from { opacity: 0; transform: translateY(-4px); } }
    .tab { padding: 8px 14px; font: 600 14px var(--sans); color: var(--muted); background: none; border: 0; border-bottom: 3px solid transparent; margin-bottom: -1px; cursor: pointer; }
    .tab:hover { color: var(--green); }
    .tab.on { color: var(--green); border-bottom-color: var(--green); }
    /* The average: a dashed line; its value is the first item of the legend (always on screen, even scrolled). */
    .mean { position: absolute; left: 0; right: 0; z-index: 3; height: 1px; opacity: .45; pointer-events: none; }
    .mean, .legend .mean-key i { background: repeating-linear-gradient(90deg, var(--ink) 0 6px, transparent 6px 9px); }
    .legend .mean-key { color: var(--ink); }
    .legend .mean-key i { width: 24px; height: 1px; border-radius: 0; opacity: .6; }
    /* One bar per deputy, most active first. */
    /* No flex gap: with fractional bar widths, a 1px gap rounds to 0 or 1px at random. A 1px border is always snapped to a whole pixel. */
    /* The whole strip above a column picks it (track()), so the whole chart shows the hand. */
    .sky { position: relative; display: flex; align-items: flex-end; height: 200px; cursor: pointer; }
    /* The chart rises as one piece from its base (not 230 bars each scaling on its own: the tiny ones popped in last and the 1px separators blurred while a transform was still on). Backwards fill: nothing is left on the chart once it has risen. */
    .sky.rv-pre { transform: scaleY(0); }
    .sky { transform-origin: 50% 100%; }
    .sky.rv-in { animation: sky-rise var(--rv-dur) var(--ease-move) backwards; }
    @keyframes sky-rise { from { transform: scaleY(0); } }
    .bar { position: relative; flex: 1 1 0; min-width: 1px; min-height: 2px; border: 0; border-right: 1px solid var(--surface); background-clip: padding-box; padding: 0; border-radius: 2px 2px 0 0; cursor: pointer;
      /* Grow from the middle of the coloured part (the box minus its 1px right border). */
      transition: opacity .22s ease; }
    /* Spotlight: while a column is pointed at, or one is selected, the others fade; with nothing selected they come back as soon as the pointer leaves. */
    .sky.spot .bar { opacity: .32; }
    /* The pointed column is at full colour at once: no fade-in, so it never lags behind the pointer. */
    .sky.spot .bar.hl, .sky.spot .bar.on { opacity: 1; transition: none; }
    /* The pointed (or selected) column grows thicker and taller, over its neighbours; nothing else moves. */
    /* The pointed (or selected) column grows, at once, from its base: the smaller it is, the more (an almost empty one to
       about 32 × 12px, a tall one by 8px). Drawn at its real size in pixels (--gw / --gh from grow()), never stretched, so the
       corners stay crisp; same colour, no fade, right over the column. */
    .bar.hl, .bar.on, .bar:focus-visible { z-index: 2; outline: none; }
    .bar.hl::before, .bar.on::before, .bar:focus-visible::before { content: ""; position: absolute; left: 50%; bottom: 0; width: var(--gw, calc(100% + 6px)); height: var(--gh, calc(100% + 8px));
      transform: translateX(-50%); background: inherit; background-clip: border-box; border-radius: 3px 3px 0 0; pointer-events: none; }
    /* The name card: white, small shadow, an arrow down to the column; near the edges it shifts inward, the arrow stays on the column. */
    .tip { position: absolute; z-index: 5; display: grid; gap: 2px; padding: 8px 12px; background: var(--surface); border: 1px solid var(--line); border-radius: 8px;
      box-shadow: 0 6px 18px rgba(28, 38, 33, .16); font-size: 13px; color: var(--ink); white-space: nowrap; pointer-events: none;
      transform: translateX(-50%); transition: left .08s linear, bottom .08s linear; animation: tip-in .12s ease-out; }
    .tip::after { content: ""; position: absolute; left: 50%; bottom: -6px; width: 10px; height: 10px; background: var(--surface);
      border-right: 1px solid var(--line); border-bottom: 1px solid var(--line); transform: translateX(-50%) rotate(45deg); }
    .tip.l { transform: translateX(-16px); } .tip.l::after { left: 16px; }
    .tip.r { transform: translateX(calc(-100% + 16px)); } .tip.r::after { left: calc(100% - 16px); }
    .tip .t { display: flex; align-items: center; gap: 7px; }
    .tip i { width: 10px; height: 10px; border-radius: 2px; flex: none; }
    .tip b { font-weight: 600; }
    .tip .p { color: var(--muted); }
    .tip .n { color: var(--muted); font-size: 12.5px; } .tip .n b { color: var(--ink); }
    @keyframes tip-in { from { opacity: 0; } to { opacity: 1; } }
    .axis { display: flex; justify-content: space-between; font-size: 12px; color: var(--muted); }
    .legend { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 4px 14px; font-size: 13px; color: var(--muted); }
    .legend li { display: inline-flex; align-items: center; gap: 6px; }
    .legend i { width: 10px; height: 10px; border-radius: 2px; }
    .note { margin: 0; font-size: 13px; color: var(--muted); }
    /* Touch: the card takes taps (its name is a button). */
    .tip.tap { pointer-events: auto; cursor: pointer; }
    .tip .who { font: 600 13px var(--sans); color: var(--green); background: none; border: 0; padding: 0; cursor: pointer; text-decoration: underline; text-underline-offset: 3px; }
    .top10 { display: none; }
    .ph-sw { display: none; }
    /* Phones: 8px per column, scrolled sideways; room on top for the card. */
    @media (max-width: 560px) {
      /* The tabs and chips give way to the two pickers (.ph-sw). */
      .tabs, .choice { display: none; }
      .ph-sw { display: grid; }
      .tabs { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; }
      .tabs::-webkit-scrollbar { display: none; }
      .tab { min-height: 44px; padding: 0 12px; font-size: 14px; white-space: nowrap; }
      .tab-wrap:first-child .tab { padding-left: 0; }
      .choice { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; margin: 0 -16px; padding: 0 16px; }
      .choice::-webkit-scrollbar { display: none; }
      .choice button { flex: none; min-height: 40px; white-space: nowrap; border-radius: 999px; padding: 0 14px; }
      /* /deputados: the ranked ten instead of the chart and its long note. */
      .ends:not(.focus) :is(.scroll, .legend, .note) { display: none; }
      .top10 { display: grid; list-style: none; margin: 0; padding: 0; border-top: 1px solid var(--line); }
      .top10 button { display: grid; grid-template-columns: 22px minmax(0, 1fr) auto; grid-template-areas: "pos nm n" "pos tr tr"; align-items: center; gap: 4px 10px;
        width: 100%; min-height: 52px; padding: 8px 0; font: inherit; text-align: left; color: var(--ink); background: none; border: 0; border-bottom: 1px solid var(--line); cursor: pointer; }
      .top10 .pos { grid-area: pos; font-size: 13px; font-weight: 600; color: var(--muted); text-align: right; }
      .top10 .nm { grid-area: nm; display: flex; align-items: center; gap: 6px; min-width: 0; font-size: 15px; font-weight: 600; }
      .top10 .nm > span { min-width: 0; }
      .top10 .nm i { width: 8px; height: 8px; border-radius: 50%; flex: none; }
      .top10 .nm small { flex: none; font-size: 13px; font-weight: 400; color: var(--muted); }
      .top10 b { grid-area: n; font-size: 16px; font-weight: 600; }
      .top10 .tr { grid-area: tr; height: 6px; border-radius: 3px; background: var(--band); overflow: hidden; }
      .top10 .tr i { display: block; height: 100%; min-width: 2px; border-radius: 3px; }
      .scroll { overflow-x: auto; overscroll-behavior-x: contain; padding-top: 8px; }
      /* The card sits at the top of the chart (over the empty space, arrow down to its column), so no room is kept above the chart. */
      .tip { top: 0; bottom: auto !important; }
      /* Narrow enough to fit beside any column of a 390px screen; long names wrap. */
      .tip { white-space: normal; width: max-content; max-width: 220px; }
      .scroll .sky, .scroll .axis { min-width: calc(var(--n) * 8px); }
      .sky { height: 160px; }
    }
  `
})
export class EndsComponent {
  readonly deputies = input.required<DeputyProfile[]>();
  readonly counts = input.required<DeputyCounts>();
  /** The list's search box: a click on a column fills it with that name; once it says anything else, the selection resets. */
  readonly search = input('');
  readonly pick = output<EndsPick>();
  readonly color = partyColor;
  /** Widest a column gets (px): with few deputies the chart stays narrow instead of a few slabs. */
  readonly maxBar = 28;

  /**
   * The deputy page: this deputy's column stays lit, the summary line gives their value, the chart a line at the average,
   * zeros are drawn too (so their column is always there), and age is one more choice. A click opens that deputy's page.
   */
  readonly focus = input<string | null>(null);
  readonly focusName = computed(() => this.deputies().find(d => d.id === this.focus())?.name.value ?? '');

  /**
   * Every choice: label, the word after a value ("12 deslocações"), the two ends of the axis, and its group.
   * /deputados shows only the first four (its list ranks by them); the deputy page shows all.
   */
  readonly metrics: { key: Metric; label: string; unit: string; one: string; none: string; hi: string; lo: string; group: 'Atividade' | 'Fora do plenário' | 'Resultados' | 'Perfil' }[] = [
    { key: 'speeches', label: 'Intervenções em plenário', unit: 'intervenções', one: 'intervenção', none: 'nenhuma', hi: 'mais ativo', lo: 'menos ativo', group: 'Atividade' },
    { key: 'speakingDays', label: 'Dias em que falou no plenário', unit: 'dias em que falou no plenário', one: 'dia em que falou no plenário', none: 'nenhum dia', hi: 'mais dias', lo: 'menos dias', group: 'Atividade' },
    { key: 'questions', label: 'Perguntas e requerimentos', unit: 'perguntas e requerimentos', one: 'pergunta ou requerimento', none: 'nenhuma', hi: 'mais ativo', lo: 'menos ativo', group: 'Atividade' },
    { key: 'initiatives', label: 'Iniciativas', unit: 'iniciativas', one: 'iniciativa', none: 'nenhuma', hi: 'mais ativo', lo: 'menos ativo', group: 'Atividade' },
    { key: 'rapporteur', label: 'Relatórios', unit: 'relatórios', one: 'relatório', none: 'nenhum', hi: 'mais ativo', lo: 'menos ativo', group: 'Atividade' },
    { key: 'votos', label: 'Votos e outras atividades', unit: 'votos e outras atividades', one: 'voto ou outra atividade', none: 'nenhum', hi: 'mais', lo: 'menos', group: 'Atividade' },
    { key: 'dissent', label: 'Votos diferentes do partido', unit: 'votos diferentes do partido', one: 'voto diferente do partido', none: 'nenhum', hi: 'mais', lo: 'menos', group: 'Atividade' },
    { key: 'hearings', label: 'Audições e audiências', unit: 'audições e audiências', one: 'audição ou audiência', none: 'nenhuma', hi: 'mais', lo: 'menos', group: 'Fora do plenário' },
    { key: 'trips', label: 'Deslocações', unit: 'deslocações', one: 'deslocação', none: 'nenhuma', hi: 'mais', lo: 'menos', group: 'Fora do plenário' },
    { key: 'tripDays', label: 'Dias em deslocação', unit: 'dias em deslocação', one: 'dia em deslocação', none: 'nenhum dia', hi: 'mais dias', lo: 'menos dias', group: 'Fora do plenário' },
    { key: 'youth', label: 'Parlamento dos Jovens', unit: 'sessões do Parlamento dos Jovens', one: 'sessão do Parlamento dos Jovens', none: 'nenhuma sessão', hi: 'mais sessões', lo: 'menos sessões', group: 'Fora do plenário' },
    { key: 'approved', label: 'Iniciativas aprovadas', unit: 'iniciativas aprovadas', one: 'iniciativa aprovada', none: 'nenhuma', hi: 'mais aprovadas', lo: 'menos aprovadas', group: 'Resultados' },
    { key: 'answerDays', label: 'Dias à espera de resposta', unit: 'dias à espera de resposta (mediana)', one: 'dia à espera de resposta (mediana)', none: '', hi: 'espera mais', lo: 'espera menos', group: 'Resultados' },
    { key: 'terms', label: 'Legislaturas', unit: 'legislaturas', one: 'legislatura', none: '', hi: 'mais legislaturas', lo: 'menos legislaturas', group: 'Perfil' },
    { key: 'committees', label: 'Comissões', unit: 'comissões (efetivo)', one: 'comissão (efetivo)', none: '', hi: 'mais comissões', lo: 'menos comissões', group: 'Perfil' },
    { key: 'age', label: 'Idade', unit: 'anos', one: 'ano', none: '', hi: 'mais velho', lo: 'mais novo', group: 'Perfil' }
  ];
  /** /deputados: the activity values (not the profile, nor the answer wait, which measures the recipient). */
  // In this order; near-duplicates (days spoken, days away) and condolence votes stay on the deputy page only.
  private readonly listed: Metric[] = ['speeches', 'questions', 'initiatives', 'approved', 'rapporteur', 'dissent', 'hearings', 'trips', 'youth'];
  /** Lists with several authors per entry: a sum over deputies counts one entry many times, so no total is shown. */
  readonly shared: Metric[] = ['questions', 'initiatives', 'approved', 'votos', 'hearings', 'trips', 'tripDays', 'youth', 'speakingDays', 'dissent'];
  /** The choice rows: one on /deputados; on a deputy's page, one per group. */
  readonly groups = computed(() => {
    // A value the loaded counts.json does not have (a file built before it was added) is not offered: it would empty the chart.
    // On /deputados, approved initiatives join Atividade: a tab with one button is not worth it.
    const ms = (this.focus() ? this.metrics : this.listed.map(k => this.metrics.find(m => m.key === k)!).map(m => m.key === 'approved' ? { ...m, group: 'Atividade' as const } : m))
      .filter(m => this.isExtra(m.key) ? !!this.counts().extraSrc?.[m.key] : !this.isCount(m.key) || !!this.counts().src[m.key]);
    return (['Atividade', 'Fora do plenário', 'Resultados', 'Perfil'] as const).map(name => ({ name, metrics: ms.filter(m => m.group === name) })).filter(g => g.metrics.length);
  });
  readonly metric = signal<Metric>('questions');
  /** Phones: the group whose menu is open. */
  readonly menu = signal<string | null>(null);
  readonly phone = signal(typeof matchMedia === 'function' && matchMedia('(max-width: 560px)').matches);
  outside(e: Event): void {
    if (this.menu() && !(e.target as Element | null)?.closest?.('.tabs')) this.menu.set(null);
  }
  /** A tab picks the group's first choice (the group's other choices are the buttons, or the chip row on a phone). */
  pickGroup(g: { name: string; metrics: { key: Metric }[] }): void {
    // Phones too now pick the group's first choice: its other choices are the chip row under the tabs (no menu).
    this.metric.set(g.metrics[0].key);
  }
  /** The group whose buttons show: the one holding the chosen value. */
  readonly group = computed(() => this.groups().find(g => g.metrics.some(m => m.key === this.metric())) ?? this.groups()[0] ?? null);
  readonly groupOptions = computed(() => this.groups().map(g => ({ key: g.name, label: g.name })));
  readonly metricOptions = computed(() => (this.group()?.metrics ?? []).map(m => ({ key: m.key, label: m.label })));
  pickGroupNamed(name: string): void { const g = this.groups().find(x => x.name === name); if (g) this.pickGroup(g); }
  readonly word = computed(() => this.metrics.find(m => m.key === this.metric())!);
  readonly label = computed(() => this.word().label);
  /** A label inside a sentence: lower case, except a proper name (Parlamento dos Jovens). */
  readonly lower = lowerLabel;

  private readonly extras: Metric[] = ['approved', 'speakingDays', 'answerDays', 'tripDays', 'youth'];
  isExtra(k: Metric): k is ExtraValue {
    return this.extras.includes(k);
  }
  isCount(k: Metric): k is CountedList {
    return !this.isExtra(k) && k !== 'terms' && k !== 'committees' && k !== 'age';
  }

  readonly src = computed(() => {
    const k = this.metric(), bio = this.deputies().map(d => d.bio).find(b => !!b);
    if (k === 'age') {
      const s = this.deputies().find(d => d.bio?.birthDate)?.bio?.birthDate?.src;
      return s ? { ...s, rule: s.rule + ' Idade: anos completos hoje, calculados a partir desta data.' } : undefined;
    }
    if (k === 'terms') {
      const s = bio?.legislatures?.src;
      return s ? { ...s, rule: s.rule + ' Contagem: legislaturas em que o deputado consta, incluindo a atual.' } : undefined;
    }
    if (k === 'committees') {
      const s = bio?.committees?.src;
      return s ? { ...s, rule: s.rule + ' Contagem: comissões em que o deputado é membro efetivo (suplências não contam).' } : undefined;
    }
    if (this.isExtra(k)) return this.counts().extraSrc?.[k];
    const s = this.counts().src[k], l = this.counts().lastSrc;
    return l && s ? { ...s, rule: s.rule + ' ' + l } : s;
  });

  /** A deputy's value: a count, the number of legislatures or full-member committees, or their age (null: not in the file). */
  private valueOf(d: DeputyProfile, k: Metric): number | null {
    if (this.isCount(k)) return this.counts().counts[d.id]?.[k] ?? null;
    if (this.isExtra(k)) return this.counts().extra?.[d.id]?.[k] ?? null;
    if (k === 'terms') return d.bio?.legislatures?.value.length ?? null;
    if (k === 'committees') return d.bio?.committees ? d.bio.committees.value.filter(o => o.membership === 'Efetivo').length : null;
    const iso = d.bio?.birthDate?.value;
    if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return null;
    const now = new Date(), [y, m, day] = iso.slice(0, 10).split('-').map(Number);
    return now.getFullYear() - y - (now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < day) ? 1 : 0);
  }

  readonly view = computed(() => {
    const k = this.metric(), c = this.counts().counts, focus = this.focus();
    // Full-term deputies only (a substitute may have sat a few weeks); on their own page, a substitute is shown too.
    const rows = this.deputies().filter(d => (d.status?.value === 'Efetivo' || d.id === focus) && c[d.id])
      .map(d => ({ d, n: this.valueOf(d, k) }))
      .filter((r): r is { d: DeputyProfile; n: number } => r.n !== null)
      .sort((a, b) => b.n - a.n || a.d.name.value.localeCompare(b.d.name.value, 'pt'));
    if (!rows.length) return null;
    // The average and each place count full-term deputies only, as the note says; a substitute's own bar is drawn beside them.
    const full = rows.filter(r => r.d.status?.value === 'Efetivo');
    const total = full.reduce((s, r) => s + r.n, 0);
    // Linear scale: the top value fills the height. Only deputies with activity are drawn, so they share the whole width;
    // the ones with zero are counted in the summary line ("com 0 …"), which opens them in the list.
    // On a deputy's page zeros are drawn too, so that deputy always has a column.
    const active = focus ? rows : rows.filter(r => r.n > 0);
    // On a deputy's page the tallest column stops at 85%: its card then fits under the buttons above the chart.
    const max = Math.max(1, active[0]?.n ?? 1) / (focus ? 0.85 : 1);
    // The top 10 with activity; a tie at the 10th place brings everyone tied (the button says how many).
    const tenth = active[Math.min(9, active.length - 1)]?.n ?? 0;
    const top = active.filter(r => r.n >= tenth);
    const zeros = rows.filter(r => r.n === 0);
    const byParty = new Map<string, number>();
    for (const r of rows) byParty.set(r.d.party.value, (byParty.get(r.d.party.value) ?? 0) + 1);
    return {
      total, zero: zeros.length, top,
      rows, full,
      active: active.map(r => ({ ...r, h: (100 * r.n) / max })),
      // Average per deputy (each deputy's own count, so shared lists are not double counted here), one decimal.
      mean: (Math.round((10 * total) / Math.max(1, full.length)) / 10).toLocaleString('pt-PT'),
      meanH: (100 * total) / Math.max(1, full.length) / max,
      topIds: new Set(top.map(r => r.d.id)),
      zeroIds: new Set(zeros.map(r => r.d.id)),
      parties: [...byParty.keys()].sort((a, b) => byParty.get(b)! - byParty.get(a)!)
    };
  });

  /** The column clicked last: it stays enlarged; the list below is searched for that name. */
  readonly selected = signal<string | null>(null);
  /** Another choice: the deputy picked on the chart is dropped (the page's own deputy is lit again). */
  private readonly resetOnMetric = effect(() => { this.metric(); untracked(() => this.selected.set(null)); }, { allowSignalWrites: true });
  private readonly resetOnSearch = effect(() => {
    const q = this.search().trim();
    untracked(() => {
      const id = this.selected();
      if (!id) return;
      const name = this.deputies().find(d => d.id === id)?.name.value;
      if (q !== name) this.selected.set(null);
    });
  });

  /** The column that stays enlarged: the page's deputy, or the one clicked last. */
  readonly lit = computed(() => this.focus() ?? this.selected());
  /** The lit deputy has a column in this view (with zero in this count, there is none to light). */
  readonly selectedShown = computed(() => !!this.view()?.active.some(r => r.d.id === this.lit()));
  /** The column under the pointer (or focused): spotlight and name card. */
  readonly hover = signal<string | null>(null);
  /** Touch screens have no hover: there the card follows the tapped column instead. */
  // Live: follows the device (and DevTools' phone mode); a finger tap also counts.
  private readonly noHover = typeof matchMedia === 'function' ? matchMedia('(hover: none)') : null;
  readonly touch = signal(this.noHover?.matches ?? false);
  private readonly onDevice = (e: MediaQueryListEvent): void => this.touch.set(e.matches);
  private readonly followDevice = (() => {
    this.noHover?.addEventListener('change', this.onDevice);
    inject(DestroyRef).onDestroy(() => this.noHover?.removeEventListener('change', this.onDevice));
  })();

  /** The chart's size in pixels (kept up to date), for growth in pixels rather than percent. */
  private readonly sky = viewChild<ElementRef<HTMLElement>>('sky');
  private readonly box = signal({ w: 0, h: 0 });

  /** Phones: the wide chart starts scrolled to the page's deputy. */
  private readonly scroller = viewChild<ElementRef<HTMLElement>>('scroller');
  private readonly toFocus = effect(() => {
    const id = this.focus();
    if (this.scroller() && this.view() && id) setTimeout(() => this.center(id, 'instant')); // after the render: the new columns have their width
  });
  /** Scrolls the wide chart so this deputy's column (and its card) is in the middle. */
  private center(id: string, behavior: ScrollBehavior): void {
    const el = this.scroller()?.nativeElement, v = this.view(), i = v?.active.findIndex(r => r.d.id === id) ?? -1;
    if (el && v && i >= 0) el.scrollTo({ left: (el.scrollWidth * (i + 0.5)) / v.active.length - el.clientWidth / 2, behavior });
  }

  /** Watches the chart whenever it is on screen (it appears once the data is in). */
  private readonly measure = effect(onCleanup => {
    const el = this.sky()?.nativeElement;
    if (!el || typeof ResizeObserver !== 'function') return;
    const ro = new ResizeObserver(() => this.box.set({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    onCleanup(() => ro.disconnect());
  });

  /**
   * The grown column's size in pixels, from its height in % of the chart: the smaller it is, the more it grows.
   * Height: + (30px − a fifth of its height), at least +8px. Width: to at least 12px, at least +6px.
   */
  grow(hPct: number): { w: number; h: number; up: number } {
    const { w, h } = this.box(), n = this.view()?.active.length ?? 1;
    const barW = Math.max(1, (w || 600) / n - 1), barH = Math.max(2, (hPct / 100) * (h || 200));
    const up = Math.max(8, 30 - barH / 5);
    return { w: Math.round(Math.max(barW + 6, 12)), h: Math.round(barH + up), up: Math.round(up) };
  }

  readonly tip = computed(() => {
    // On a deputy's page their card shows until the pointer is on another column.
    // On touch the tapped column wins over the page's deputy.
    const v = this.view(), id = this.hover() ?? (this.touch() ? this.selected() : null) ?? this.focus();
    if (!v || !id) return null;
    const i = v.active.findIndex(r => r.d.id === id);
    if (i < 0) return null;
    const k = this.metric(), r = v.active[i], last = this.isCount(k) ? this.counts().last?.[r.d.id]?.[k] : undefined;
    return {
      last: last ? long(last) + (last.slice(0, 4) !== new Date().toISOString().slice(0, 4) ? ' de ' + last.slice(0, 4) : '') : '',
      id: r.d.id, name: r.d.name.value, party: r.d.party.value, n: r.n,
      rank: v.full.filter(x => x.n > r.n).length + 1, of: v.full.length,
      h: r.h, up: this.grow(r.h).up, x: (100 * (i + 0.5)) / v.active.length, edge: this.edgeOf(i, v.active.length)
    };
  });
  readonly chooseDeputy = output<string>();

  /**
   * Which side the card leans to near an edge. A chart that scrolls (phones) is measured where the column will be on
   * screen once centred (center(): the first and last columns cannot reach the middle), not across the whole chart.
   */
  private edgeOf(i: number, n: number): 'l' | 'r' | null {
    const el = this.scroller()?.nativeElement;
    if (!el || el.scrollWidth <= el.clientWidth + 1) { const x = (100 * (i + 0.5)) / n; return x < 12 ? 'l' : x > 88 ? 'r' : null; }
    const abs = (el.scrollWidth * (i + 0.5)) / n;
    const left = Math.min(Math.max(abs - el.clientWidth / 2, 0), el.scrollWidth - el.clientWidth);
    const px = abs - left;
    return px < 120 ? 'l' : px > el.clientWidth - 120 ? 'r' : null;
  }

  /** Keyboard: the chart is one Tab stop (its first bar); the arrows, Home and End move between the bars, Enter opens one. */
  keyMove(e: KeyboardEvent): void {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    const bars = Array.from((e.currentTarget as HTMLElement).querySelectorAll<HTMLButtonElement>('.bar'));
    const i = bars.indexOf(document.activeElement as HTMLButtonElement);
    if (i < 0) return;
    e.preventDefault();
    const j = e.key === 'Home' ? 0 : e.key === 'End' ? bars.length - 1 : Math.min(bars.length - 1, Math.max(0, i + (e.key === 'ArrowRight' ? 1 : -1)));
    bars[j].focus();
    bars[j].scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  /** The column under the pointer, from its horizontal position over the chart. */
  track(e: PointerEvent): void {
    if (e.pointerType === 'touch') return;
    const id = this.columnAt(e);
    if (id && this.hover() !== id) this.hover.set(id);
  }

  /** A click anywhere over the chart picks the column under it. Touch: only its card shows; the name in it goes on. */
  clickAt(e: MouseEvent): void {
    if ((e as PointerEvent).pointerType === 'touch') this.touch.set(true);
    else if ((e as PointerEvent).pointerType === 'mouse' && !this.noHover?.matches) this.touch.set(false);
    const id = this.touch() ? this.columnAt(e) : this.hover();
    if (!id) return;
    this.selected.set(id);
    if (this.touch()) this.center(id, 'smooth'); else this.chooseDeputy.emit(id);
  }

  private columnAt(e: MouseEvent): string | null {
    const v = this.view();
    if (!v?.active.length) return null;
    const box = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const i = Math.min(v.active.length - 1, Math.max(0, Math.floor(((e.clientX - box.left) / box.width) * v.active.length)));
    return v.active[i].d.id;
  }

  emit(ids: Set<string>, label: string): void {
    // Picks exist only on /deputados, where age is not a choice.
    this.pick.emit({ label, ids, metric: this.metric() as ListedValue });
  }
}
