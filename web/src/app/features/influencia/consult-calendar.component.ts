import { Component, computed, input, output } from '@angular/core';
import { Law } from './laws';
import { committeeColorByName, committeeThemeByName, themeKey } from '../../core/site/themes';
import { daysBetween, ptDate, todayIso } from './influencia.util';

/** Days before today the calendar starts: the consultations that closed lately stay in sight beside the open ones. */
const BACK = 45;

/**
 * The chart of Leis under "Consulta aberta": each public consultation from its first to its last day, today marked, so "can I
 * still answer?" is seen at a glance. Open ones first, closing first; then the ones about to open; then the ones closed in the
 * last BACK days. A bar opens its law in the list (`pick`). Dates are the file's; open or closed by the viewer's own date.
 */
@Component({
  selector: 'vp-consult-calendar',
  standalone: true,
  template: `
    @if (rows().length) {
      <ol class="cal" [style.--today.%]="pos(today)" [attr.aria-label]="'Consultas públicas de ' + ptDate(from) + ' a ' + ptDate(until())">
        <li class="cal-axis" aria-hidden="true"><span></span><span class="cal-scale"><span>{{ ptDate(from) }}</span><span class="cal-hoje">hoje</span><span>{{ ptDate(until()) }}</span></span></li>
        @for (l of rows(); track l.id; let i = $index) {
          <li>
            <button type="button" class="cal-row" [class.open]="l.consultation!.state === 'Aberta'" (click)="pick.emit(l.id)" [title]="l.title">
              <span class="cal-name"><i class="th-dot" [style.background]="color(l)" [title]="theme(l)"></i><b>{{ l.kind }}</b><span>{{ when(l) }}</span></span>
              <span class="cal-track"><i data-grow="x" [style.left.%]="pos(l.consultation!.from)" [style.width.%]="pos(l.consultation!.to) - pos(l.consultation!.from)"></i></span>
            </button>
          </li>
        }
      </ol>
      <p class="th-key">@for (k of key(); track k.label) { <span><i [style.background]="k.color"></i>{{ k.label }}</span> }<span>· o ponto é o tema da comissão</span></p>
    } @else {
      <p class="hint">Nenhuma consulta aberta, a abrir ou terminada nos últimos {{ back }} dias.</p>
    }
  `,
  styles: `
    :host { display: block; }
    .cal { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; }
    .cal > li { display: block; }
    .cal-row, .cal-axis { display: grid; grid-template-columns: minmax(180px, 270px) minmax(0, 1fr); gap: 14px; align-items: center; }
    .cal-row { width: 100%; padding: 5px 4px; font: inherit; text-align: left; background: none; border: 0; border-radius: 4px; cursor: pointer; }
    .cal-row:hover { background: var(--green-soft); }
    .cal-name { display: flex; gap: 6px; font-size: 13px; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .cal-name b { color: var(--ink); font-weight: 600; }
    /* The consultation's committee by its theme (core/site/themes.ts): a dot before the law, named in the key under the calendar. */
    .cal-name { align-items: center; }
    .th-dot { width: 8px; height: 8px; border-radius: 2px; flex: none; }
    .th-key { margin: 8px 0 0; display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; font-size: 11.5px; color: var(--muted); }
    .th-key span { display: inline-flex; align-items: center; gap: 5px; }
    .th-key i { width: 8px; height: 8px; border-radius: 2px; flex: none; }
    .cal-row.open .cal-name span { color: var(--green); font-weight: 600; }
    .cal-track { position: relative; height: 12px; border-radius: 3px; background: var(--band); }
    .cal-track::after { content: ''; position: absolute; top: -5px; bottom: -5px; left: var(--today); width: 2px; background: var(--ink); }
    .cal-track > i { position: absolute; top: 0; bottom: 0; min-width: 3px; border-radius: 3px; background: var(--rest); }
    .cal-row.open .cal-track > i { background: var(--amount-strong); }
    .cal-scale { position: relative; display: flex; justify-content: space-between; font-size: 12px; color: var(--muted); }
    .cal-hoje { position: absolute; left: var(--today); transform: translateX(-50%); font-weight: 600; color: var(--ink); }
    .hint { margin: 0; font-size: 13px; color: var(--muted); }
    @media (max-width: 560px) {
      .cal-row, .cal-axis { grid-template-columns: minmax(0, 1fr); gap: 4px; }
      .cal-axis > span:first-child { display: none; }
    }
  `
})
export class ConsultCalendarComponent {
  readonly laws = input.required<Law[]>();
  /** The committee of each law's consultation (IniId → name, as the file writes it); without one, the law's first committee. */
  readonly committees = input<ReadonlyMap<string, string | null>>(new Map());
  readonly pick = output<string>();
  readonly ptDate = ptDate;
  readonly back = BACK;
  readonly today = todayIso();
  readonly from = (() => { const d = new Date(`${this.today}T12:00:00`); d.setDate(d.getDate() - BACK); return d.toISOString().slice(0, 10); })();

  private static readonly ORDER = { 'Aberta': 0, 'A abrir': 1, 'Terminada': 2 } as const;
  readonly rows = computed(() => this.laws().filter(l => l.consultation?.from && l.consultation.to && l.consultation.to >= this.from)
    .sort((a, b) => ConsultCalendarComponent.ORDER[a.consultation!.state] - ConsultCalendarComponent.ORDER[b.consultation!.state]
      || (a.consultation!.to ?? '').localeCompare(b.consultation!.to ?? '')));
  readonly until = computed(() => this.rows().reduce((m, l) => l.consultation!.to! > m ? l.consultation!.to! : m, this.today));
  private committee(l: Law): string | null { return this.committees().get(l.id) ?? l.committees[0] ?? null; }
  color(l: Law): string { return committeeColorByName(this.committee(l)); }
  theme(l: Law): string { return committeeThemeByName(this.committee(l))?.label ?? 'Sem tema'; }
  readonly key = computed(() => themeKey(this.rows().map(l => committeeThemeByName(this.committee(l)))));
  private readonly span = computed(() => Math.max(1, daysBetween(this.from, this.until())));
  pos(d: string | null): number { return d ? Math.min(100, Math.max(0, 100 * daysBetween(this.from, d < this.from ? this.from : d) / this.span())) : 0; }

  when(l: Law): string {
    const c = l.consultation!;
    if (c.state === 'A abrir') return `abre ${ptDate(c.from)}`;
    if (c.state === 'Terminada') return 'terminou';
    const left = daysBetween(this.today, c.to!);
    return left === 0 ? 'último dia' : `${left} ${left === 1 ? 'dia' : 'dias'}`;
  }
}
