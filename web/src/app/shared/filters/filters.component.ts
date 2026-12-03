import { Component, DestroyRef, ElementRef, HostListener, NgZone, ViewEncapsulation, computed, inject, input, output, signal } from '@angular/core';
import { NavigationEnd, NavigationSkipped, Router } from '@angular/router';
import { NgTemplateOutlet } from '@angular/common';
import { filter, take } from 'rxjs';
import { ThemePickComponent } from '../theme-pick.component';
import { themeFilterLabel } from '../../core/site/themes';
import { FilterChange, FilterDef, FilterOption, FilterOrder, FilterValues, keyToTheme, themeToKey } from './filters.model';

type SearchDef = Extract<FilterDef, { kind: 'search' }>;
type ChipsDef = Extract<FilterDef, { kind: 'chips' }>;
type ThemeDef = Extract<FilterDef, { kind: 'theme' }>;
type TagDef = Extract<FilterDef, { kind: 'tag' }>;
type Field = Exclude<FilterDef, SearchDef | ChipsDef | TagDef>;
type Tag = { key: string; name: string; text: string };

let nextId = 0;

/**
 * The one filter bar of the site (docs/ToDo/plano-filtros.md, docs/design.md «Filtros»). A page says WHICH filters it has (`defs`) and
 * their current `values`; this draws them the same way everywhere and reports `{ key, value }` back (`changed`). It never touches the URL.
 *   <vp-filters [defs]="defs()" [values]="values()" [order]="order" (changed)="onFilter($event)" (cleared)="clear()">
 *     <p hits class="hits" role="status"> … the page's own count line … </p>
 *   </vp-filters>
 * Computer: a compact toolbar (search, at most two primary filters, «Mais filtros», the order), the chips of what is on, then the hits.
 * «Mais filtros» is a popover with the other filters, each named. Phone (≤ 560 px): search + «Filtros (n)» and a sheet from the bottom with
 * every control, full width. The sheet is a modal dialog: focus stays in it (Tab cycles), and it closes with Feito, a tap on the dimmed page,
 * Escape, a swipe down on its head, or the phone's Back (it adds one step to the history while open, and takes it away again).
 */
@Component({
  selector: 'vp-filters',
  standalone: true,
  imports: [NgTemplateOutlet, ThemePickComponent],
  encapsulation: ViewEncapsulation.None,
  host: { '[class.fx-open]': 'open()', '[class.fx-nomore]': '!hasMore()', '(document:click)': 'outside($event)' },
  template: `
    <ng-template #chipsT let-labelled="labelled">
      @for (d of chipDefs(); track d.key) {
        <div class="choice fx-chips" role="group" [attr.aria-label]="d.label">
          @if (labelled) { <span class="choice-label">{{ d.label }}</span> }
          @for (o of d.options; track o.value) {
            <button type="button" [class.on]="val(d.key) === o.value" [attr.aria-pressed]="val(d.key) === o.value" (click)="emit(d.key, o.value)">
              @if (o.color) { <i [style.background]="o.color"></i> }{{ o.label }}@if (o.count != null) { <b>{{ num(o.count) }}</b> }
            </button>
          }
        </div>
      }
    </ng-template>

    <ng-template #optT let-d let-o="o">
      <option [value]="o.value" [selected]="val(d.key) === o.value" [disabled]="o.disabled && val(d.key) !== o.value">{{ o.label }}@if (o.count != null) { ({{ num(o.count) }}) }</option>
    </ng-template>

    <ng-template #fieldT let-d let-where="where">
      @switch (d.kind) {
        @case ('select') {
          <label class="fx-f" [class.fx-p]="isInline(d.key)">
            <span class="fx-lab" [class.sr-only]="where === 'bar'">{{ d.label }}</span>
            <select [disabled]="d.off" (change)="emit(d.key, $any($event.target).value)">
              @for (grp of optGroups(d.options); track $index) {
                @if (grp.label) { <optgroup [label]="grp.label">@for (o of grp.items; track o.value) { <ng-container *ngTemplateOutlet="optT; context: { $implicit: d, o: o }" /> }</optgroup> }
                @else { @for (o of grp.items; track o.value) { <ng-container *ngTemplateOutlet="optT; context: { $implicit: d, o: o }" /> } }
              }
            </select>
            @if (d.off && d.offText) { <span class="fx-off">{{ d.offText }}</span> }
          </label>
        }
        @case ('theme') {
          <div class="fx-f" [class.fx-p]="isInline(d.key)">
            <span class="fx-lab" [class.sr-only]="where === 'bar'">{{ d.label }}</span>
            <vp-theme-pick [value]="themeOf(d)" [extraValue]="extraOf(d)" [extras]="d.extras ?? []" [counts]="d.counts ?? null" [off]="!!d.off" [offText]="d.offText ?? ''"
                           (themeChange)="emit(d.key, themeKey($event))" (extra)="emit(d.key, $event)" />
          </div>
        }
        @case ('toggle') {
          <label class="fx-f fx-tog" [class.fx-p]="isInline(d.key)">
            <input type="checkbox" [checked]="val(d.key) !== ''" (change)="emit(d.key, $any($event.target).checked ? 'on' : '')"><span>{{ d.label }}</span>
          </label>
        }
      }
    </ng-template>

    <ng-template #orderT let-where="where">
      @let o = order();
      @if (o) {
        @if (o.kind === 'toggle') {
          <button type="button" class="fx-order" [class.fx-ord-bar]="where === 'bar'" [class.fx-ord-panel]="where === 'panel'" (click)="emit(o.key, val(o.key) ? '' : (o.onValue ?? '1'))">{{ val(o.key) ? o.on : o.off }}</button>
        } @else {
          <label class="fx-f fx-order-sel" [class.fx-ord-bar]="where === 'bar'" [class.fx-ord-panel]="where === 'panel'">
            <span class="fx-lab" [class.sr-only]="where === 'bar'">{{ o.label }}</span>
            <select (change)="emit(o.key, $any($event.target).value)">
              @for (x of o.options; track x.value) { <option [value]="x.value" [selected]="val(o.key) === x.value">{{ where === 'bar' ? 'Ordenar: ' : '' }}{{ x.label }}</option> }
            </select>
          </label>
        }
      }
    </ng-template>

    @if (chipDefs().length) { <div class="fx-chips-pc"><ng-container *ngTemplateOutlet="chipsT; context: { labelled: false }" /></div> }

    <div class="fx-bar" [class.fx-bar-open]="open()">
      @if (searchDef(); as s) {
        <label class="fx-search search"><span class="sr-only">{{ s.label }}</span>
          <input type="search" autocomplete="off" [value]="val(s.key)" [placeholder]="phone() ? (s.placeholderPhone ?? s.placeholder) : s.placeholder"
                 (input)="emit(s.key, $any($event.target).value)">
        </label>
      }
      @for (d of inlineDefs(); track d.key) { <ng-container *ngTemplateOutlet="fieldT; context: { $implicit: d, where: 'bar' }" /> }
      <button type="button" class="fx-btn" aria-haspopup="dialog" [attr.aria-expanded]="open()" [attr.aria-controls]="id + '-panel'" (click)="toggle(!open())">
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"/><circle cx="16" cy="7" r="2.2" stroke="currentColor" stroke-width="2" fill="none"/><circle cx="10" cy="17" r="2.2" stroke="currentColor" stroke-width="2" fill="none"/></svg>
        <span class="fx-t-more">Mais filtros</span><span class="fx-t-all">Filtros</span>
        @if (hiddenOn()) { <b class="fx-n fx-n-hid">{{ hiddenOn() }}</b> }
        @if (fieldsOn()) { <b class="fx-n fx-n-all">{{ fieldsOn() }}</b> }
      </button>
      <ng-container *ngTemplateOutlet="orderT; context: { where: 'bar' }" />
      <div class="fx-back" (click)="toggle(false)"></div>
      <div class="fx-panel" [id]="id + '-panel'" [attr.role]="open() ? 'dialog' : 'group'" [attr.aria-modal]="open() && phone() ? true : null" aria-label="Filtros" (keydown)="trap($event)">
        <div class="fx-head" (pointerdown)="dragStart($event)"><b>Filtros</b><button type="button" class="fx-done" (click)="toggle(false)">Feito</button></div>
        <div class="fx-chips-sh"><ng-container *ngTemplateOutlet="chipsT; context: { labelled: true }" /></div>
        @for (it of panelItems(); track it.def.key) {
          @if (it.heading) { <p class="fx-group" [class.fx-p]="it.allInline">{{ it.heading }}</p> }
          <ng-container *ngTemplateOutlet="fieldT; context: { $implicit: it.def, where: 'panel' }" />
        }
        <ng-container *ngTemplateOutlet="orderT; context: { where: 'panel' }" />
        <ng-content select="[extra]" />
        <div class="fx-foot">
          @if (anyOn()) { <button type="button" class="fx-clear" (click)="cleared.emit()">Limpar filtros</button> }
          <button type="button" class="fx-done fx-done-ft" (click)="toggle(false)">Feito</button>
        </div>
      </div>
    </div>

    @if (tags().length) {
      <div class="fx-active" role="group" aria-label="Filtros ligados">
        @for (t of tags(); track t.key) {
          <button type="button" class="fx-tag" (click)="emit(t.key, clearTo(t.key))" [attr.aria-label]="'Tirar o filtro ' + t.name + ': ' + t.text">{{ t.name }}: <b>{{ t.text }}</b><span aria-hidden="true">×</span></button>
        }
        <button type="button" class="fx-clear" (click)="cleared.emit()">Limpar filtros</button>
      </div>
    }
    <ng-content select="[hits]" />
  `,
  styles: `
    /* The host takes no box: the toolbar is sticky in the page's own column, not in this element's. */
    vp-filters { display: contents; }
    .fx-chips-pc { padding: 12px 0 0; }
    .fx-chips-pc .choice { margin: 0; }
    .fx-chips i { width: 8px; height: 8px; border-radius: 50%; flex: none; display: inline-block; }
    .fx-bar { position: sticky; top: var(--header-h, 0px); z-index: 2; display: flex; align-items: center; gap: 10px; padding: 10px 0;
      background: var(--bg, #fff); border-bottom: 1px solid var(--line); }
    .fx-search { flex: 1 1 240px; min-width: 180px; }
    .fx-search input { width: 100%; min-height: 40px; }
    .fx-f { display: grid; gap: 4px; min-width: 0; font-size: 13px; font-weight: 600; color: var(--muted); }
    .fx-bar > .fx-f { flex: 0 1 auto; min-width: 160px; max-width: 260px; }
    .fx-bar select { width: 100%; min-height: 40px; }
    .fx-bar .drop-btn { min-height: 40px; }
    .fx-off { font-size: 12.5px; font-weight: 400; color: var(--muted); }
    .fx-tog { display: flex; align-items: center; gap: 8px; color: var(--ink); font-weight: 400; font-size: 14px; }
    .fx-btn, .fx-order { display: inline-flex; align-items: center; gap: 6px; flex: none; min-height: 40px; padding: 0 14px; font: 600 14px var(--sans); color: var(--green);
      background: var(--surface); border: 1px solid var(--line-strong); border-radius: 6px; cursor: pointer; white-space: nowrap; }
    .fx-btn:hover, .fx-order:hover, .fx-btn[aria-expanded="true"] { border-color: var(--green); box-shadow: var(--hover-ring); }
    .fx-bar > .fx-ord-bar { margin-left: auto; }
    .fx-bar > .fx-order-sel { flex: 0 1 auto; min-width: 160px; max-width: 260px; }
    .fx-n { min-width: 20px; height: 20px; padding: 0 6px; border-radius: 10px; background: var(--green); color: #fff; font-size: 12px; line-height: 20px; text-align: center; }
    .fx-t-all, .fx-n-all, .fx-back, .fx-head, .fx-chips-sh { display: none; }
    .fx-lab { font-size: 13px; font-weight: 600; color: var(--muted); }
    .fx-group { grid-column: 1 / -1; margin: 4px 0 -4px; font: 700 12px var(--sans); letter-spacing: .06em; text-transform: uppercase; color: var(--muted); }
    .fx-group:first-child { margin-top: 0; }
    /* The popover (a computer): under the bar, at its right edge; every field shows its name. */
    .fx-panel { display: none; position: absolute; top: calc(100% + 6px); right: 0; z-index: 3; width: min(640px, calc(100vw - 32px)); padding: 16px;
      grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px 14px; align-items: start; background: var(--surface); border: 1px solid var(--line-strong);
      border-radius: var(--radius); box-shadow: 0 12px 32px rgba(16, 24, 20, .14); }
    .fx-bar-open > .fx-panel { display: grid; }
    .fx-panel select { width: 100%; min-height: 40px; }
    .fx-panel .fx-order { justify-self: start; grid-column: 1 / -1; }
    .fx-foot { grid-column: 1 / -1; display: flex; align-items: center; justify-content: flex-end; gap: 14px; padding-top: 12px; border-top: 1px solid var(--line); }
    .fx-clear { margin-right: auto; min-height: 30px; padding: 0; font: 600 14px var(--sans); color: var(--green); background: none; border: 0; cursor: pointer; text-decoration: underline; text-underline-offset: 3px; }
    .fx-clear:hover { color: var(--ink); }
    .fx-active .fx-clear { margin: 0 0 0 4px; }
    .fx-done { min-height: 40px; padding: 0 18px; font: 600 14px var(--sans); color: #fff; background: var(--green); border: 0; border-radius: 6px; cursor: pointer; }
    .fx-active { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; padding: 10px 0 0; }
    .fx-tag { display: inline-flex; align-items: center; gap: 6px; min-height: 30px; padding: 2px 8px 2px 10px; font: 13px var(--sans); color: var(--green);
      background: var(--green-soft); border: 1px solid var(--green); border-radius: 6px; cursor: pointer; }
    .fx-tag b { font-weight: 600; }
    .fx-tag:hover { box-shadow: var(--hover-ring); }
    .fx-tag span { font-size: 16px; line-height: 1; }
    vp-filters > .hits { margin: 10px 0 12px; }
    /* A computer: the two primary filters are in the bar, so the popover holds the others only; with nothing else to hold, no button. */
    @media (min-width: 861px) {
      .fx-panel .fx-p, .fx-panel .fx-ord-panel { display: none; }
      .fx-nomore .fx-btn { display: none; }
      .fx-nomore .fx-panel { display: none !important; }
    }
    /* A tablet: the bar holds search, the button and the order; every filter is in the panel. */
    @media (max-width: 860px) {
      .fx-bar > .fx-p { display: none; }
      .fx-n-hid { display: none; }
      .fx-n-all { display: inline-block; }
    }
    @media (min-width: 561px) { .fx-panel .fx-ord-panel { display: none; } }
    @media (max-width: 560px) {
      .fx-bar { flex-wrap: nowrap; gap: 8px; }
      .fx-bar-open { z-index: 1000; } /* the sticky bar is a stacking context: while its sheet is open it rises above the site header */
      .fx-chips-pc, .fx-bar > .fx-ord-bar { display: none; }
      .fx-search { min-width: 0; }
      .fx-t-more { display: none; } .fx-t-all { display: inline; }
      .fx-btn { order: 2; min-height: 44px; border-radius: 10px; font-size: 15px; }
      .fx-active { padding-top: 8px; }
      .fx-bar-open > .fx-back { display: block; position: fixed; inset: 0; z-index: 1000; background: rgba(16, 24, 20, .38); animation: fx-fade .2s ease both; }
      .fx-panel { position: fixed; top: auto; left: 0; right: 0; bottom: 0; z-index: 1001; width: auto; max-height: 82dvh; overflow-y: auto; overscroll-behavior: contain;
        grid-template-columns: 1fr; align-content: start; gap: 12px; padding: 0 16px calc(20px + env(safe-area-inset-bottom)); border: 0; border-radius: 18px 18px 0 0;
        box-shadow: 0 -8px 30px rgba(0, 0, 0, .16); }
      .fx-bar-open > .fx-panel { display: grid; animation: fx-up .28s var(--ease-move) both; }
      .fx-panel:has(.drop) { min-height: 72dvh; }
      .fx-panel.fx-moved { animation: none !important; }
      .fx-panel.fx-settle { transition: transform .2s var(--ease-move); }
      .fx-panel .fx-p, .fx-panel .fx-ord-panel { display: grid; }
      .fx-panel .fx-order.fx-ord-panel { display: inline-flex; }
      .fx-panel .fx-tog.fx-p { display: flex; }
      .fx-head { display: flex; align-items: center; justify-content: space-between; position: sticky; top: 0; z-index: 1; margin: 0 -16px; padding: 18px 16px 12px;
        background: var(--surface); border-bottom: 1px solid var(--line); touch-action: none; }
      .fx-head::before { content: ''; position: absolute; top: 7px; left: 50%; width: 38px; height: 4px; margin-left: -19px; border-radius: 2px; background: var(--line-strong); }
      .fx-head > b { font-size: 18px; }
      .fx-done-ft { display: none; }
      .fx-foot { padding-top: 0; border-top: 0; }
      .fx-clear { min-height: 44px; }
      .fx-chips-sh { display: block; }
      .fx-chips-sh .choice { margin-bottom: 4px; flex-wrap: wrap; }
      .fx-chips-sh .choice-label { flex-basis: 100%; margin-bottom: 2px; font-weight: 600; color: var(--ink); }
      .fx-chips-sh .choice button { min-height: 48px; }
      .fx-panel select, .fx-panel input { width: 100%; min-height: 48px; font-size: 16px; }
      .fx-panel .fx-tog input { width: 20px; min-height: 0; }
      .fx-panel .drop-btn { min-height: 48px; }
    }
    @keyframes fx-up { from { transform: translateY(100%); } }
    @keyframes fx-fade { from { opacity: 0; } }
    @media (prefers-reduced-motion: reduce) { .fx-bar-open > .fx-panel, .fx-bar-open > .fx-back { animation: none !important; } }
  `
})
export class FiltersComponent {
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly router = inject(Router);
  private readonly zone = inject(NgZone);
  readonly id = 'fx' + nextId++;

  readonly defs = input.required<FilterDef[]>();
  readonly values = input.required<FilterValues>();
  readonly order = input<FilterOrder | null>(null);
  /** The page puts something in the «extra» slot: «Mais filtros» exists even when every filter is in the bar. */
  readonly hasExtra = input(false);
  readonly changed = output<FilterChange>();
  readonly cleared = output<void>();

  readonly open = signal(false);
  readonly phone = signal(matchMedia('(max-width: 560px)').matches);
  readonly themeKey = themeToKey;

  readonly searchDef = computed(() => this.defs().find((d): d is SearchDef => d.kind === 'search') ?? null);
  readonly chipDefs = computed(() => this.defs().filter((d): d is ChipsDef => d.kind === 'chips'));
  readonly fields = computed(() => this.defs().filter((d): d is Field => d.kind !== 'search' && d.kind !== 'chips' && d.kind !== 'tag'));
  /** The filters drawn in the bar on a computer: the two marked primary, or all of them when the page has three or fewer. A switched-off one never is. */
  private readonly inlineKeys = computed(() => {
    const live = this.fields().filter(d => !d.off);
    const all = this.fields().length <= 3;
    return new Set((all ? live : live.filter(d => d.primary).slice(0, 2)).map(d => d.key));
  });
  readonly inlineDefs = computed(() => this.fields().filter(d => this.inlineKeys().has(d.key)));
  readonly panelItems = computed(() => {
    let last: string | undefined;
    return this.fields().map(def => {
      const g = def.group;
      const heading = g && g !== last ? g : undefined;
      if (g) last = g;
      // A heading whose fields are all in the bar (a computer) is not drawn in the popover.
      const allInline = !!heading && this.fields().filter(f => f.group === g).every(f => this.inlineKeys().has(f.key));
      return { def, heading, allInline };
    });
  });
  readonly hasMore = computed(() => this.hasExtra() || this.fields().some(d => !this.inlineKeys().has(d.key)));

  /** A count as the site writes it: thousands apart by a no-break space. */
  num(n: number): string { return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }
  optGroups(options: FilterOption[]): { label: string | undefined; items: FilterOption[] }[] {
    const out: { label: string | undefined; items: FilterOption[] }[] = [];
    for (const o of options) { const last = out[out.length - 1]; if (last && last.label === o.group) last.items.push(o); else out.push({ label: o.group, items: [o] }); }
    return out;
  }
  val(key: string): string { return this.values()[key] ?? ''; }
  isInline(key: string): boolean { return this.inlineKeys().has(key); }
  /** How many filters are on (search and order not counted: they are in the bar, not behind the button). */
  /** A filter is on when its value is not its default ('' unless a select says its own: a list that opens on one group). */
  private isOn(d: FilterDef): boolean { return this.val(d.key) !== (d.kind === 'select' ? d.default ?? '' : ''); }
  readonly fieldsOn = computed(() => this.fields().filter(d => !d.off && this.isOn(d)).length + this.chipDefs().filter(d => this.val(d.key) !== '').length);
  /** …and how many of them are behind «Mais filtros» on a computer. */
  readonly hiddenOn = computed(() => this.fields().filter(d => !this.inlineKeys().has(d.key) && !d.off && this.isOn(d)).length);
  private readonly orderOn = computed(() => {
    const o = this.order();
    return !!o && this.val(o.key) !== (o.kind === 'select' ? o.default ?? '' : '');
  });
  readonly anyOn = computed(() => this.tags().length > 0);

  readonly tags = computed((): Tag[] => {
    const out: Tag[] = [];
    for (const d of this.defs()) {
      const v = this.val(d.key);
      if (!this.isOn(d) || ((d.kind === 'select' || d.kind === 'theme') && d.off)) continue;
      if (d.kind === 'search') { if (v.trim()) out.push({ key: d.key, name: d.label, text: v.trim() }); }
      else if (d.kind === 'tag') out.push({ key: d.key, name: d.label, text: v });
      else if (d.kind === 'toggle') out.push({ key: d.key, name: d.label, text: 'sim' });
      else if (d.kind === 'theme') {
        const x = d.extras?.find(e => e.key === v);
        out.push({ key: d.key, name: d.label, text: x ? x.label : themeFilterLabel(keyToTheme(v))?.label ?? v });
      } else {
        const o = d.options.find(x => x.value === v);
        if (o) out.push({ key: d.key, name: d.label, text: o.label });
      }
    }
    const o = this.order();
    if (o && this.orderOn()) out.push({ key: o.key, name: 'Ordem', text: o.kind === 'toggle' ? o.on : o.options.find(x => x.value === this.val(o.key))?.label ?? '' });
    return out;
  });
  /** What the × of a tag sends: the order goes back to its default, everything else to ''. */
  clearTo(key: string): string {
    const o = this.order(), d = this.defs().find(x => x.key === key);
    return o?.kind === 'select' && o.key === key ? o.default ?? '' : d?.kind === 'select' ? d.default ?? '' : '';
  }

  themeOf(d: ThemeDef) { const v = this.val(d.key); return d.extras?.some(e => e.key === v) ? keyToTheme('') : keyToTheme(v); }
  extraOf(d: ThemeDef): string | null { const v = this.val(d.key); return d.extras?.some(e => e.key === v) ? v : null; }
  emit(key: string, value: string): void { this.changed.emit({ key, value }); }

  /* ---------- the phone's sheet (moved from the old vp-filter-sheet) ---------- */
  /** The history step the open sheet added (so Back closes it), and the address when it opened. */
  private stepped = false;
  private urlAtOpen = '';
  private readonly onPop = () => this.popped();

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      removeEventListener('popstate', this.onPop);
      if (this.open() && this.phone()) document.documentElement.style.overflow = '';
    });
  }

  toggle(on: boolean): void {
    if (on === this.open()) return;
    this.phone.set(matchMedia('(max-width: 560px)').matches);
    if (!this.phone()) { this.open.set(on); if (!on) this.focusButton(); return; }
    this.show(on);
    if (on) {
      // One step in the history, at the same address: the phone's Back closes the sheet instead of leaving the page.
      this.urlAtOpen = this.router.url;
      history.pushState({ ...history.state, vpSheet: true }, '');
      this.stepped = true;
      addEventListener('popstate', this.onPop);
    } else if (this.stepped) {
      history.back(); // takes the step away again; popped() does the rest
    }
  }

  private show(on: boolean): void {
    this.open.set(on);
    document.documentElement.style.overflow = on ? 'hidden' : '';
    const body = this.panel();
    if (body && !on) { body.style.transform = ''; body.classList.remove('fx-moved'); }
    const root = this.el.nativeElement;
    // After the sheet is drawn: a microtask ran before the class that shows it, and focus went nowhere.
    if (on) setTimeout(() => root.querySelector<HTMLElement>('.fx-panel .fx-head .fx-done')?.focus());
    else this.focusButton();
  }

  private focusButton(): void {
    const root = this.el.nativeElement;
    if (root.contains(document.activeElement)) setTimeout(() => root.querySelector<HTMLElement>('.fx-btn')?.focus({ preventScroll: true }));
  }

  /**
   * The sheet's history step is gone (Back, or toggle(false)). A filter chosen in the sheet replaced that step's address, so the
   * step under it still holds the old one: once the router has gone there, it comes back to the filters chosen, in place.
   */
  private popped(): void {
    if (!this.stepped) return;
    this.stepped = false;
    removeEventListener('popstate', this.onPop);
    if (this.open()) this.show(false);
    const now = this.router.url;
    if (now === this.urlAtOpen) return;
    this.router.events.pipe(filter(e => e instanceof NavigationEnd || e instanceof NavigationSkipped), take(1))
      .subscribe(() => { if (this.router.url !== now) void this.router.navigateByUrl(now, { replaceUrl: true }); });
  }

  /** Tab and Shift+Tab stay inside the open sheet (a phone only; the popover on a computer lets Tab through). */
  trap(e: KeyboardEvent): void {
    if (!this.open() || !this.phone() || e.key !== 'Tab') return;
    const items = Array.from(this.panel()?.querySelectorAll<HTMLElement>('button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])') ?? [])
      .filter(x => !x.hasAttribute('disabled') && x.getClientRects().length > 0);
    if (!items.length) return;
    const first = items[0], last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  /** A swipe down on the head drags the sheet with the finger; let go past a quarter of its height (or after a flick) and it closes. */
  dragStart(e: PointerEvent): void {
    const body = this.panel();
    if (!this.open() || !this.phone() || !body || e.button !== 0) return;
    const y0 = e.clientY, t0 = performance.now();
    let dy = 0;
    this.zone.runOutsideAngular(() => {
      const move = (m: PointerEvent) => {
        dy = Math.max(0, m.clientY - y0);
        if (dy > 4) { body.classList.add('fx-moved'); body.style.transform = `translateY(${dy}px)`; }
      };
      const end = () => {
        removeEventListener('pointermove', move);
        removeEventListener('pointerup', end);
        removeEventListener('pointercancel', end);
        const flick = dy > 40 && dy / (performance.now() - t0) > .5;
        if (dy > body.offsetHeight / 4 || flick) { this.zone.run(() => this.toggle(false)); return; }
        if (dy <= 4) return;
        body.classList.add('fx-settle');
        body.style.transform = '';
        setTimeout(() => body.classList.remove('fx-settle'), 220);
      };
      addEventListener('pointermove', move);
      addEventListener('pointerup', end);
      addEventListener('pointercancel', end);
    });
  }

  private panel(): HTMLElement | null { return this.el.nativeElement.querySelector<HTMLElement>('.fx-panel'); }

  /** A click outside the popover closes it (the sheet has its own dimmed page). */
  outside(e: Event): void {
    if (!this.open() || this.phone()) return;
    const t = e.target as Node;
    if (!t.isConnected) return; // a menu inside the popover that closed itself on this very click
    const bar = this.el.nativeElement.querySelector('.fx-bar');
    if (bar && !bar.contains(t)) this.toggle(false);
  }

  @HostListener('document:keydown.escape') onEscape(): void { if (this.open()) this.toggle(false); }
}
