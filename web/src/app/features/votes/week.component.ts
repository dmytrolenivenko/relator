import { Component, computed, input, output, signal } from '@angular/core';
import { SourceRef } from '../../core/models/party.models';
import { Vote, VotesFile } from '../../core/models/vote.models';
import { sourceKey } from '../../core/provenance/provenance.service';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { SwitchComponent } from '../../shared/switch.component';
import { RevealDirective } from '../../shared/reveal.directive';
import { NO_THEME } from './vote-receipts';

const WEEKS = 12;
const DAY = 864e5;
const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const LONG = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const short = (iso: string) => `${+iso.slice(8, 10)} ${MONTHS[+iso.slice(5, 7) - 1]}`;
const long = (iso: string) => `${+iso.slice(8, 10)} de ${LONG[+iso.slice(5, 7) - 1]}`;
/** A short date range: "30 set", "24–30 set", "28 ago – 3 set". */
const span = (a: string, b: string) => a === b ? short(a) : a.slice(0, 7) === b.slice(0, 7) ? `${+a.slice(8, 10)}–${short(b)}` : `${short(a)} – ${short(b)}`;
const shift = (iso: string, days: number) => new Date(Date.parse(iso) + days * DAY).toISOString().slice(0, 10);

/** What a click asks the list below to show (every value is one of the list's own filters). */
export interface WeekPick { from: string; to: string; result: 'all' | 'Aprovado' | 'Rejeitado'; kind?: 'lei' | 'recomendacao'; theme?: string }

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
 * /votacoes, under the title: the last 12 weeks with votes as vertical bars, the newest highlighted. A week = 7 days
 * ending on the newest vote in the file, then the 7 before, and so on; weeks with no vote (recesses) are skipped.
 * Two views (Resultado: aprovadas / rejeitadas; Tipo: laws / resolutions) and a theme to narrow to. Clicking a part
 * (or a week's date) sets the list's filters to exactly those votes and scrolls to it: the list shows the bar's number.
 */
@Component({
  selector: 'vp-week',
  standalone: true,
  imports: [SourceChipComponent, SwitchComponent, RevealDirective],
  template: `
    @if (weeks(); as ws) {
      @let last = ws[ws.length - 1];
      <section class="week" aria-labelledby="week-title">
        <div class="section-head">
          <h2 id="week-title">{{ recent() ? 'Esta semana no Parlamento' : 'A última semana de votações' }}</h2>
          <vp-src [src]="src()" label="Votações por semana" [value]="last.total" />
        </div>
        <!-- What the bars show (tabs; a dropdown on phones), and a theme to narrow them to. -->
        <div class="controls">
          <vp-switch class="views" label="Ver" [options]="views" [value]="view()" [tabsOnPhone]="true" (pick)="view.set($any($event))" />
          <label class="theme"><span class="sr-only">Tema</span>
            <select [value]="theme()" (change)="theme.set($any($event.target).value)">
              <option value="all">Todos os temas</option>
              @for (t of themes(); track t.id) { <option [value]="t.id" [selected]="t.id === theme()">{{ t.name }}</option> }
            </select>
          </label>
        </div>
        <!-- The total leads the date line (the newest date under the chart opens them all); each part opens the list (.wk-tile, styles.css). -->
        <div class="wk-sum">
          <p class="wk-when"><b>{{ last.total }}</b> {{ last.total === 1 ? 'votação' : 'votações' }} · {{ last.when }}@if (ago()) { · última {{ ago() }} }</p>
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
                      [title]="w.label + ': ' + w.n[i] + ' ' + (w.n[i] === 1 ? p.one : p.many) + '. Clica para ver a lista.'"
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
        <p class="hint">Cada barra é uma semana de votações@if (themeName()) { sobre o tema «{{ themeName() }}» }. Clica numa barra para ver essas votações na lista abaixo.</p>
      </section>
    }
  `,
  styles: `
    .week { display: grid; gap: 12px; }
    /* Tabs on the left, the theme on the right; on a phone each takes the whole width. */
    .controls { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 8px 16px; }
    .views { flex: 1 1 auto; }
    .theme { flex: 0 1 300px; min-width: 0; }
    .theme select { width: 100%; }
    @media (max-width: 560px) { .views, .theme { flex: 1 1 100%; } }
    .hint { margin: 0; font-size: 13px; color: var(--muted); }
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
  readonly pick = output<WeekPick>();

  readonly views = [{ key: 'result', label: 'Resultado' }, { key: 'kind', label: 'Tipo' }];
  readonly view = signal<View>('result');
  /** A theme id, 'none' (no committee named) or 'all'. */
  readonly theme = signal('all');
  readonly parts = computed(() => PARTS[this.view()]);

  /** The themes with at least one vote, in the file's order, then "no committee". */
  readonly themes = computed(() => {
    const used = new Set(this.file().votes.map(v => v.theme.id ?? 'none'));
    return [...this.file().themes.filter(t => used.has(t.id)), ...(used.has('none') ? [{ id: 'none', name: NO_THEME }] : [])];
  });
  readonly themeName = computed(() => this.themes().find(t => t.id === this.theme())?.name ?? '');

  readonly weeks = computed(() => {
    const dated = this.file().votes.filter(v => v.dates.generalidade);
    if (!dated.length) return null;
    // The weeks come from every vote (the axis stays the same whatever the theme); the counts from the chosen theme.
    const dates = dated.map(v => v.dates.generalidade!).sort();
    const newest = dates.at(-1)!, oldest = dates[0];
    const found: { from: string; to: string }[] = [];
    for (let to = newest; found.length < WEEKS && to >= oldest; to = shift(to, -7)) {
      const from = shift(to, -6);
      if (dates.some(d => d >= from && d <= to)) found.unshift({ from, to });
    }
    const th = this.theme(), parts = this.parts();
    return found.map(({ from, to }) => {
      const all = dated.filter(v => v.dates.generalidade! >= from && v.dates.generalidade! <= to);
      const votes = th === 'all' ? all : all.filter(v => (v.theme.id ?? 'none') === th);
      const days = [...new Set(all.map(v => v.dates.generalidade!))].sort();
      const on = days.length ? 'de ' + (days.length === 1 ? long(days[0]) : days.slice(0, -1).map(long).join(', ') + ' e ' + long(days.at(-1)!)) : '';
      return {
        from, to, short: short(days.at(-1) ?? to),
        label: on ? 'Votações ' + on : `Semana de ${long(from)} a ${long(to)}`,
        /** The summary line's dates, after the count ("67 votações · 24–30 set"). */
        when: days.length ? span(days[0], days.at(-1)!) : span(from, to),
        total: votes.length,
        n: parts.map(p => votes.filter(p.has).length)
      };
    });
  });

  /** A click: that week (every type unless a part says one), the theme, and the part's own filter. */
  go(w: { from: string; to: string }, p: Partial<WeekPick>): void {
    this.pick.emit({ from: w.from, to: w.to, result: 'all', ...(this.theme() !== 'all' ? { theme: this.theme() } : {}), ...p });
  }

  /** The middle column, whose date a phone keeps. */
  readonly half = (n: number) => Math.floor((n - 1) / 2);

  readonly max = computed(() => Math.max(1, ...(this.weeks() ?? []).map(w => w.total)));
  private readonly age = computed(() => {
    const w = this.weeks();
    return w ? Math.floor((Date.now() - Date.parse(w[w.length - 1].to)) / DAY) : 0;
  });
  readonly recent = computed(() => this.age() < 7);
  readonly ago = computed(() => this.age() <= 0 ? '' : this.age() === 1 ? 'há 1 dia' : `há ${this.age()} dias`);

  readonly src = computed<SourceRef>(() => ({
    source: sourceKey(this.file().sources, 'ar-iniciativas'),
    field: 'IniEventos[] (Fase "Votação na generalidade").Votacao[] (data, resultado), IniDescTipo, comissão competente',
    rule: `Votações na generalidade por semana: 7 dias até à votação mais recente do ficheiro, e as semanas anteriores, até ${WEEKS} semanas com votações (semanas sem votações não aparecem). ` +
      'Uma linha por votação registada (as mesmas linhas da lista de Votações). Resultado: aprovadas e rejeitadas pelo campo resultado. ' +
      'Tipo: projetos e propostas de lei, e projetos de resolução (IniDescTipo). Tema: a comissão competente, a mesma do filtro Tema da lista.'
  }));
}
