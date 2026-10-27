import { Component, computed, input, output, signal } from '@angular/core';
import { ActivityFile, Initiative } from '../../core/models/activity.models';
import { SourceRef } from '../../core/models/party.models';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { SwitchComponent } from '../../shared/switch.component';
import { NO_THEME } from '../votes/vote-receipts';

const DAY = 864e5;
const WEEKS = 12;
const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const LONG = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const isLaw = (i: Initiative) => i.type === 'Projeto de Lei' || i.type === 'Proposta de Lei';
const shift = (iso: string, days: number) => new Date(Date.parse(iso) + days * DAY).toISOString().slice(0, 10);
const day = (iso: string) => `${+iso.slice(8, 10)} de ${LONG[+iso.slice(5, 7) - 1]}`;
const dayShort = (iso: string) => `${+iso.slice(8, 10)} ${MONTHS[+iso.slice(5, 7) - 1]}`;
/** A short date range: "8 out", "2–8 out", "28 set – 4 out". */
const span = (a: string, b: string) => a === b ? dayShort(a) : a.slice(0, 7) === b.slice(0, 7) ? `${+a.slice(8, 10)}–${dayShort(b)}` : `${dayShort(a)} – ${dayShort(b)}`;
type Gen = 'aprovado' | 'rejeitado' | 'sem';
type Mode = 'week' | 'month';

/** What a click asks the list below to show: laws entered that month (or those days), with that first-reading result. */
export interface MonthPick { month?: string | null; from?: string; to?: string; gen: Gen | 'all'; theme?: string }

interface Col { key: string; short: string; long: string; total: number; segs: { gen: Gen; label: string; n: number }[]; pick: Omit<MonthPick, 'gen'> }

/**
 * /iniciativas, under the title: the laws (projetos and propostas de lei) entered each week (default: the last 12 weeks
 * with entries, a week = the 7 days ending on the newest entry, as "Esta semana" on /votacoes) or each month, and what
 * happened to them at the first-reading vote so far: aprovadas, rejeitadas, sem votação. Counts are the list's own
 * filters (type "Projetos e propostas de lei" + entry month or date range + first-reading result), so a click shows
 * exactly the bar's number.
 */
@Component({
  selector: 'vp-ini-months',
  standalone: true,
  imports: [SourceChipComponent, SwitchComponent],
  template: `
    @if (cols(); as cs) {
      <section class="months" aria-labelledby="months-title">
        <div class="section-head">
          <h2 id="months-title">O que acontece às leis propostas</h2>
          <vp-src [src]="src()" [label]="mode() === 'week' ? 'Leis por semana de entrada' : 'Leis por mês de entrada'" [value]="sum().total" />
        </div>
        <!-- How the bars group (tabs), and a theme to narrow them to. -->
        <div class="controls">
          <vp-switch class="views" label="Agrupar" [options]="modes" [value]="mode()" [tabsOnPhone]="true" (pick)="mode.set($any($event))" />
          <label class="theme"><span class="sr-only">Tema</span>
            <select [value]="theme()" (change)="theme.set($any($event.target).value)">
              <option value="all">Todos os temas</option>
              @for (t of themes(); track t.id) { <option [value]="t.id" [selected]="t.id === theme()">{{ t.name }}</option> }
            </select>
          </label>
        </div>
        <!-- The total leads the date line; the three results open the list (.wk-tile, styles.css). -->
        <div class="wk-sum">
          <p class="wk-when"><b>{{ sum().total }}</b> {{ sum().total === 1 ? 'lei entrada' : 'leis entradas' }}@if (sum().when) { · {{ sum().when }} }</p>
          <div class="wk-tiles">
            <button type="button" class="wk-tile" (click)="go(sum().pick, 'aprovado')"><b [class.zero]="!sum().ok">{{ sum().ok }}</b><span><i class="approved"></i>{{ sum().ok === 1 ? 'aprovada' : 'aprovadas' }}</span></button>
            <button type="button" class="wk-tile" (click)="go(sum().pick, 'rejeitado')"><b [class.zero]="!sum().no">{{ sum().no }}</b><span><i class="rejected"></i>{{ sum().no === 1 ? 'rejeitada' : 'rejeitadas' }}</span></button>
            <button type="button" class="wk-tile" (click)="go(sum().pick, 'sem')"><b [class.zero]="!sum().none">{{ sum().none }}</b><span><i class="wait"></i>sem votação</span></button>
          </div>
        </div>

        <!-- The site's weekly chart (.wk-*, styles.css): approved at the base, then rejected, then no vote yet. -->
        <div class="wk-chart dates" role="group" [attr.aria-label]="mode() === 'week' ? 'Leis por semana de entrada' : 'Leis por mês de entrada'">
          @for (c of cs; track c.key; let isLast = $last; let i = $index) {
            <div class="wk-col" [class.now]="isLast" [class.mid]="i === half(cs.length)">
              <span class="wk-n">{{ c.total || '' }}</span>
              <div class="wk-stack" [style.height.%]="(100 * c.total) / max()">
                @for (s of c.segs; track s.gen) {
                  @if (s.n) {
                    <button type="button" [class]="'wk-seg ' + segClass[s.gen]" [style.flex-grow]="s.n"
                      [title]="c.long + ': ' + s.n + ' ' + s.label + '. Clica para ver a lista.'"
                      [attr.aria-label]="c.long + ': ' + s.n + ' ' + s.label"
                      (click)="go(c.pick, s.gen)"></button>
                  }
                }
              </div>
              <button type="button" class="wk-day" [title]="c.long" (click)="go(c.pick, 'all')">{{ c.short }}</button>
            </div>
          }
        </div>
        <ul class="wk-legend">
          <li><i class="approved"></i>Aprovadas</li>
          <li><i class="rejected"></i>Rejeitadas</li>
          <li><i class="wait"></i>Sem votação</li>
        </ul>
        <p class="hint">{{ mode() === 'week'
          ? 'Cada barra mostra as leis que entraram nessa semana, e o resultado da primeira votação até hoje. Clica numa barra para ver essas leis na lista abaixo.'
          : 'Cada barra mostra as leis que entraram nesse mês, e o resultado da primeira votação até hoje. Clica numa barra para ver essas leis na lista abaixo.' }}</p>
      </section>
    }
  `,
  styles: `
    /* The same chart as "Esta semana" on /votacoes (.wk-*, styles.css). */
    .months { display: grid; gap: 12px; }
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
export class MonthsComponent {
  readonly file = input.required<ActivityFile>();
  readonly pick = output<MonthPick>();
  readonly mode = signal<Mode>('week');
  /** The middle column, whose date a phone keeps. */
  readonly half = (n: number) => Math.floor((n - 1) / 2);
  readonly modes = [{ key: 'week', label: 'Por semana' }, { key: 'month', label: 'Por mês' }];
  /** Each first-reading result as a segment of the site's chart. */
  readonly segClass: Record<Gen, string> = { aprovado: 'approved', rejeitado: 'rejected', sem: 'wait' };

  private readonly laws = computed(() => Object.values(this.file().initiatives).filter(i => isLaw(i) && i.entrada));
  /** A theme id, 'none' (no committee named) or 'all'. */
  readonly theme = signal('all');
  private inTheme(i: Initiative): boolean {
    return this.theme() === 'all' || (i.themeId ?? 'none') === this.theme();
  }
  /** The themes of at least one law, in the file's order, then "no committee". */
  readonly themes = computed(() => {
    const used = new Set(this.laws().map(i => i.themeId ?? 'none'));
    return [...this.file().themes.filter(t => used.has(t.id)), ...(used.has('none') ? [{ id: 'none', name: NO_THEME }] : [])];
  });

  private col(key: string, short: string, long: string, all: Initiative[], pick: Omit<MonthPick, 'gen'>): Col {
    const x = all.filter(i => this.inTheme(i));
    const ok = x.filter(i => i.genResult === 'Aprovado').length, no = x.filter(i => i.genResult === 'Rejeitado').length;
    return {
      key, short, long, total: x.length, pick,
      // Base to top: approved, rejected, no vote.
      segs: [
        { gen: 'aprovado', label: ok === 1 ? 'aprovada' : 'aprovadas', n: ok },
        { gen: 'rejeitado', label: no === 1 ? 'rejeitada' : 'rejeitadas', n: no },
        { gen: 'sem', label: 'sem votação', n: x.length - ok - no }
      ]
    };
  }

  private readonly byMonth = computed<Col[]>(() => {
    const by = new Map<string, Initiative[]>();
    for (const i of this.laws()) { const m = i.entrada.slice(0, 7); by.set(m, [...(by.get(m) ?? []), i]); }
    return [...by.keys()].sort().map(month => {
      const k = +month.slice(5, 7) - 1;
      return this.col(month, `${MONTHS[k]} ${month.slice(2, 4)}`, `Entradas em ${LONG[k]} de ${month.slice(0, 4)}`, by.get(month)!, { month });
    });
  });

  /** The last WEEKS weeks with entries: 7 days ending on the newest entry, then the 7 before, and so on (empty weeks skipped). */
  private readonly byWeek = computed<Col[]>(() => {
    const dates = this.laws().map(i => i.entrada).sort();
    if (!dates.length) return [];
    const out: Col[] = [];
    for (let to = dates.at(-1)!; out.length < WEEKS && to >= dates[0]; to = shift(to, -7)) {
      const from = shift(to, -6);
      const x = this.laws().filter(i => i.entrada >= from && i.entrada <= to);
      if (x.length) out.unshift(this.col(to, dayShort(to), `Entradas de ${day(from)} a ${day(to)}`, x, { from, to }));
    }
    return out;
  });

  readonly cols = computed(() => {
    const c = this.mode() === 'week' ? this.byWeek() : this.byMonth();
    return c.length ? c : null;
  });

  readonly max = computed(() => Math.max(1, ...(this.cols() ?? []).map(c => c.total)));

  /** The summary line (the dates after the count): the latest week (week view) or every law (month view). */
  readonly sum = computed(() => {
    if (this.mode() === 'week') {
      const last = this.byWeek().at(-1);
      if (last) {
        const age = Math.floor((Date.now() - Date.parse(last.key)) / DAY);
        return {
          when: span(last.pick.from!, last.pick.to!) + (age > 1 ? ` · última há ${age} dias` : ''),
          total: last.total, ok: last.segs[0].n, no: last.segs[1].n, none: last.segs[2].n, pick: last.pick
        };
      }
    }
    const l = this.laws().filter(i => this.inTheme(i)), first = this.byMonth()[0]?.key;
    const ok = l.filter(i => i.genResult === 'Aprovado').length, no = l.filter(i => i.genResult === 'Rejeitado').length;
    return {
      when: first ? `desde ${MONTHS[+first.slice(5, 7) - 1]} ${first.slice(0, 4)}` : '',
      total: l.length, ok, no, none: l.length - ok - no, pick: {}
    };
  });

  /** A click: those laws, with that result (templates cannot spread objects). */
  go(p: Omit<MonthPick, 'gen'>, gen: MonthPick['gen']): void {
    this.pick.emit({ ...p, gen, ...(this.theme() !== 'all' ? { theme: this.theme() } : {}) });
  }

  readonly src = computed<SourceRef>(() => ({
    ...this.file().src.all,
    rule: (this.file().src.all.rule ? this.file().src.all.rule + ' ' : '') +
      'Gráfico: projetos e propostas de lei por data de entrada (por semana: 7 dias até à entrada mais recente do ficheiro, e as semanas anteriores com entradas, até ' + WEEKS + '; ' +
      'por mês: o mês da entrada), e o resultado da votação na generalidade (Aprovado, Rejeitado, ou sem essa votação no ficheiro).'
  }));
}
