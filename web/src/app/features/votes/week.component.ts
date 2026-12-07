import { SectionHeadComponent } from '../../shared/ui/section-head.component';
import { Component, computed, input, output, signal } from '@angular/core';
import { SourceRef } from '../../core/models/party.models';
import { Vote, VotesFile } from '../../core/models/vote.models';
import { ReceiptItem, sourceKey } from '../../core/provenance/provenance.service';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { SwitchComponent } from '../../shared/switch.component';
import { RevealDirective } from '../../shared/reveal.directive';
import { NO_THEME } from './vote-receipts';
import { NO_THEME_FILTER, ThemeFilter, matchesCommitteeName, themeFilterLabel } from '../../core/site/themes';
import { dateLong, dateShort } from '../../core/format';

const WEEKS = 12;
const DAY = 864e5;
const short = (iso: string) => dateShort(iso, { year: 'never' });
const long = (iso: string) => dateLong(iso, { year: false });
/** A short date range: "30 set", "24–30 set", "28 ago – 3 set". */
const span = (a: string, b: string) => a === b ? short(a) : a.slice(0, 7) === b.slice(0, 7) ? `${+a.slice(8, 10)}–${short(b)}` : `${short(a)} – ${short(b)}`;
const shift = (iso: string, days: number) => new Date(Date.parse(iso) + days * DAY).toISOString().slice(0, 10);
/** The Monday of a date's calendar week (weeks run Monday to Sunday, so two days of one week never land in two bars). */
const monday = (iso: string) => shift(iso, -((new Date(iso + 'T00:00:00Z').getUTCDay() + 6) % 7));

/** What a click asks the list below to show (every value is one of the list's own filters; the theme is the page's, kept as it is). */
export interface WeekPick { from: string; to: string; result: 'all' | 'Aprovado' | 'Rejeitado'; kind?: 'lei' | 'recomendacao' }

type View = 'result' | 'kind';

/** A part of a bar: which votes it counts, its colour (.wk-seg class), its words and the list filter a click sets. */
interface Part { key: string; cls: string; one: string; many: string; has: (v: Vote) => boolean; pick: Partial<WeekPick> }

const PARTS: Record<View, Part[]> = {
  result: [
    { key: 'approved', cls: 'approved', one: 'aprovada', many: 'aprovadas', has: v => v.result.value === 'Aprovado', pick: { result: 'Aprovado' } },
    { key: 'rejected', cls: 'rejected', one: 'rejeitada', many: 'rejeitadas', has: v => v.result.value === 'Rejeitado', pick: { result: 'Rejeitado' } }
  ],
  kind: [
    { key: 'lei', cls: 'ok', one: 'de projeto ou proposta de lei', many: 'de projetos e propostas de lei', has: v => v.kind === 'lei', pick: { kind: 'lei' } },
    { key: 'recomendacao', cls: 'no', one: 'de projeto de resolução', many: 'de projetos de resolução', has: v => v.kind === 'recomendacao', pick: { kind: 'recomendacao' } }
  ]
};

/**
 * /votacoes, under the title: the last 12 weeks with votes as vertical bars, the newest highlighted. A week = a calendar
 * week, Monday to Sunday; weeks with no vote (recesses) are skipped. Each bar is labelled with its days of votes ("24–25 jun").
 * Two views (Resultado: aprovadas / rejeitadas; Tipo: laws / resolutions). The theme is the page's own filter (docs/design.md
 * §6.6), not a control of its own: the bars count what the list's Tema keeps. Clicking a part (or a week's date) sets the list's
 * other filters to exactly those votes and scrolls to it: the list shows the bar's number.
 */
@Component({
  selector: 'vp-week',
  standalone: true,
  imports: [SectionHeadComponent, SourceChipComponent, SwitchComponent, RevealDirective],
  template: `
    @if (weeks(); as ws) {
      @let last = ws[ws.length - 1];
      <section class="week" aria-labelledby="week-title">
        <vp-section-head id="week-title" title="Votações por semana" [note]="'últimas ' + ws.length + ' semanas com votações'" [src]="receipts(last.total)" srcTitle="Votações por semana" />
        <!-- What the bars show (tabs; a dropdown on phones). The theme is the page's filter, under the list's Tema. -->
        <div class="controls">
          <vp-switch class="views" label="Ver" [options]="views" [value]="view()" (pick)="view.set($any($event))" />
        </div>
        <!-- The total leads the date line (the newest date under the chart opens them all); each part opens the list (.wk-tile, styles.css). -->
        <div class="wk-sum">
          <p class="wk-when">{{ recent() ? 'Esta semana' : 'Última semana com votações' }}: <b>{{ last.total }}</b> {{ last.total === 1 ? 'votação' : 'votações' }} · {{ last.when }}@if (ago()) { · última {{ ago() }} }</p>
          <div class="wk-tiles">
            @for (p of parts(); track p.key; let i = $index) {
              <button type="button" class="wk-tile" (click)="go(last, p.pick)"><b [class.zero]="!last.n[i]">{{ last.n[i] }}</b><span><i [class]="p.cls"></i>{{ last.n[i] === 1 ? p.one : p.many }}</span></button>
            }
          </div>
        </div>

        <!-- The site's weekly chart (.wk-*, styles.css): the first part at the base. -->
        <div class="wk-chart dates" vpReveal role="group" [attr.aria-label]="'Votações por semana, últimas ' + ws.length + ' semanas com votações'">
          @for (w of ws; track w.from; let isLast = $last; let i = $index) {
            <div class="wk-col" [class.now]="isLast" [class.mid]="i === half(ws.length)">
              <span class="wk-n">{{ w.total || '' }}</span>
              <div class="wk-stack grow-y" [style.height.%]="(100 * w.total) / max()" [style.--i]="i">
                @for (p of parts(); track p.key; let i = $index) {
                  @if (w.n[i]) {
                    <button type="button" [class]="'wk-seg ' + p.cls" [style.flex-grow]="w.n[i]"
                      [title]="w.label + ': ' + w.n[i] + ' ' + (w.n[i] === 1 ? p.one : p.many) + '. Ver na lista.'"
                      [attr.aria-label]="w.label + ': ' + w.n[i] + ' ' + (w.n[i] === 1 ? p.one : p.many)"
                      (click)="go(w, p.pick)"></button>
                  }
                }
              </div>
              <button type="button" class="wk-day" [disabled]="!w.total" [title]="w.label" (click)="go(w, {})">{{ w.short }}</button>
            </div>
          }
        </div>
        <ul class="wk-legend">
          @if (view() === 'result') { <li><i class="approved"></i>Aprovadas</li><li><i class="rejected"></i>Rejeitadas</li> }
          @else { <li><i class="ok"></i>Projetos e propostas de lei</li><li><i class="no"></i>Projetos de resolução</li> }
        </ul>
      </section>
    }
  `,
  styles: `
    .week { display: grid; gap: 12px; }
    .controls { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 8px 16px; }
    .views { flex: 1 1 auto; }
    .hint { margin: 0; font-size: 13px; color: var(--muted); }
    h2 small { font-size: 14px; font-weight: 400; color: var(--muted); }
    /* A bar's label is its days ("24–25 jun"): it may take two lines under a narrow bar, never runs into its neighbour. */
    .wk-day { white-space: normal; text-wrap: balance; line-height: 1.2; }
    /* Phones: one number (the newest bar's) and three dates (first, middle, newest); the bars say the rest, a tap opens the list. */
    @media (max-width: 560px) {
      .hint { display: none; }
      .wk-col:not(.now) .wk-n { visibility: hidden; }
      .wk-chart.dates .wk-col .wk-day { visibility: hidden; }
      .wk-chart.dates .wk-col:is(:first-child, :last-child, .mid) .wk-day { visibility: visible; }
    }
  `
})
export class WeekComponent {
  readonly file = input.required<VotesFile>();
  /** The page's theme filter (Votações' Tema), and its own extra "no committee named". */
  readonly filter = input<ThemeFilter>(NO_THEME_FILTER);
  readonly noCommittee = input(false);
  /** Receipts of the page's headline count, merged into this section's one «Fontes» (one chip per section, docs/design.md §7.8). */
  readonly extraSrc = input<ReceiptItem[]>([]);
  readonly pick = output<WeekPick>();

  readonly views = [{ key: 'result', label: 'Resultado' }, { key: 'kind', label: 'Tipo' }];
  readonly view = signal<View>('result');
  readonly parts = computed(() => PARTS[this.view()]);

  readonly themeName = computed(() => this.noCommittee() ? NO_THEME : themeFilterLabel(this.filter())?.label ?? '');
  readonly weeks = computed(() => {
    const dated = this.file().votes.filter(v => v.dates.generalidade);
    if (!dated.length) return null;
    // The weeks come from every vote (the axis stays the same whatever the theme); the counts from the chosen theme.
    const dates = dated.map(v => v.dates.generalidade!).sort();
    const newest = dates.at(-1)!, oldest = monday(dates[0]);
    const found: { from: string; to: string }[] = [];
    for (let from = monday(newest); found.length < WEEKS && from >= oldest; from = shift(from, -7)) {
      const to = shift(from, 6);
      if (dates.some(d => d >= from && d <= to)) found.unshift({ from, to });
    }
    const parts = this.parts(), tf = this.filter(), none = this.noCommittee();
    return found.map(({ from, to }) => {
      const all = dated.filter(v => v.dates.generalidade! >= from && v.dates.generalidade! <= to);
      const votes = all.filter(v => none ? !v.theme.id : matchesCommitteeName(v.theme.name, tf));
      const days = [...new Set(all.map(v => v.dates.generalidade!))].sort();
      const on = days.length ? 'de ' + (days.length === 1 ? long(days[0]) : days.slice(0, -1).map(long).join(', ') + ' e ' + long(days.at(-1)!)) : '';
      return {
        // The bar's label: its days of votes, so two bars never carry what reads as one week ("24–25 jun").
        from, to, short: days.length ? span(days[0], days.at(-1)!) : span(from, to), lastDay: days.at(-1) ?? to,
        label: on ? 'Votações ' + on : `Semana de ${long(from)} a ${long(to)}`,
        /** The summary line's dates, after the count ("67 votações · 24–30 set"). */
        when: days.length ? span(days[0], days.at(-1)!) : span(from, to),
        total: votes.length,
        n: parts.map(p => votes.filter(p.has).length)
      };
    });
  });

  /** A click: that week (every type unless a part says one) and the part's own filter; the page keeps its theme. */
  go(w: { from: string; to: string }, p: Partial<WeekPick>): void {
    this.pick.emit({ from: w.from, to: w.to, result: 'all', ...p });
  }

  /** The middle column, whose date a phone keeps. */
  readonly half = (n: number) => Math.floor((n - 1) / 2);

  readonly max = computed(() => Math.max(1, ...(this.weeks() ?? []).map(w => w.total)));
  private readonly age = computed(() => {
    const w = this.weeks();
    // From the newest vote, not the week's Sunday (which may still be ahead).
    return w ? Math.floor((Date.now() - Date.parse(w[w.length - 1].lastDay)) / DAY) : 0;
  });
  /** The newest bar is this calendar week. */
  readonly recent = computed(() => { const w = this.weeks()?.at(-1), today = new Date().toISOString().slice(0, 10); return !!w && w.from <= today && today <= w.to; });
  readonly ago = computed(() => this.age() <= 0 ? '' : this.age() === 1 ? 'há 1 dia' : `há ${this.age()} dias`);

  /** The section's one «Fontes»: the page's headline count plus this week's bars. */
  receipts(total: number): ReceiptItem[] { return [...this.extraSrc(), { label: 'Votações por semana', value: '' + total, src: this.src() }]; }

  readonly src = computed<SourceRef>(() => ({
    source: sourceKey(this.file().sources, 'ar-iniciativas'),
    field: 'IniEventos[] (Fase "Votação na generalidade").Votacao[] (data, resultado), IniDescTipo, comissão competente',
    rule: `Votações na generalidade por semana de calendário (de segunda a domingo), as últimas ${WEEKS} semanas com votações (semanas sem votações não aparecem); cada barra tem as datas das suas votações. ` +
      'Uma linha por votação registada (as mesmas linhas da lista de Votações). Resultado: aprovadas e rejeitadas pelo campo resultado. ' +
      'Tipo: projetos e propostas de lei, e projetos de resolução (IniDescTipo). Tema: a comissão competente, a mesma do filtro Tema da lista.'
  }));
}
