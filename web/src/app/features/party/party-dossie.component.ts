import { Component, computed, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { CofreService } from '../../core/data/cofre.service';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { partyColor } from '../../core/site/party-colors';
import { SectionHeadComponent } from '../../shared/ui/section-head.component';

/** A dot on a strip: where one candidacy sits (0–100 %) among all. */
interface Dot { u: string; x: number; me: boolean }

/**
 * «Em 8 perguntas», the public party dossier (plano-cofre-tres-partes.md step 3, owner 29-12-2026: «a plane: fast, simple, elegant»).
 * Eight lines in the same order and template for every party: the question, one sentence, and a strip of dots (every candidacy, this
 * one in its colour and larger). A tap opens the line: every candidacy, one row each, this one marked; «Para que lado puxa?» opens the
 * 9 topics instead. Numbers come from the cofre (cofre.json); lines read partly by AI say so. PSD and CDS-PP show the AD's lines.
 */
@Component({
  selector: 'vp-party-dossie',
  standalone: true,
  imports: [SectionHeadComponent],
  template: `
    @if (view(); as v) {
      <vp-section-head id="dossie-title" title="Em 8 perguntas" [src]="receipts()" [srcTitle]="'O partido em 8 perguntas: ' + v.unit"
        [note]="v.unit !== code() ? 'como ' + v.unit + ' (PSD + CDS-PP)' : null" />
      <p class="legend"><i class="me" [style.background]="color(v.unit)"></i>{{ v.unit }} · <i></i>os outros partidos. Toca numa pergunta para os ver a todos.</p>
      <ol class="lines">
        @for (l of v.lines; track l.line.id) {
          <li class="line" [class.open]="open() === l.line.id">
            <button type="button" class="row" [attr.aria-expanded]="open() === l.line.id" [attr.aria-controls]="'dl-' + l.line.id" (click)="toggle(l.line.id)">
              <span class="q">{{ l.line.q }}@if (l.line.ai) {<span class="ai">com IA</span>}</span>
              <span class="say">{{ l.line.by[v.unit].text }}</span>
              @if (l.dots.length) {
                <span class="strip" aria-hidden="true">
                  <span class="track"></span>
                  @for (d of l.dots; track d.u) { <i [class.me]="d.me" [style.left.%]="d.x" [style.background]="d.me ? color(d.u) : null"></i> }
                </span>
                <span class="ends" aria-hidden="true"><span>{{ l.lo }}</span><span>{{ l.hi }}</span></span>
              }
              <svg class="chev" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>
            </button>
            @if (open() === l.line.id) {
              <div class="od" [id]="'dl-' + l.line.id">
                @if (l.line.note) { <p class="ctx">{{ l.line.note }}</p> }
                @if (l.line.id === 'lado') {
                  <ul class="axes">
                    @for (a of v.axes; track a.axis.id) {
                      <li>
                        <span class="al">{{ a.axis.label }}</span>
                        <span class="strip"><span class="track"></span>
                          @for (d of a.dots; track d.u) { <i [class.me]="d.me" [style.left.%]="d.x" [style.background]="d.me ? color(d.u) : null" [attr.title]="d.u"></i> }
                        </span>
                        <span class="ends"><span>{{ a.axis.a }}</span><span>{{ a.axis.b }}</span></span>
                      </li>
                    }
                  </ul>
                } @else {
                  <ul class="all">
                    @for (u of l.order; track u) {
                      <li [class.me]="u === v.unit"><span class="ptag"><i [style.background]="color(u)"></i>{{ u }}</span><span>{{ l.line.by[u].text }}</span></li>
                    }
                  </ul>
                }
                <p class="rule">{{ l.line.rule }}</p>
              </div>
            }
          </li>
        }
      </ol>
    }
  `,
  styles: `
    :host { display: block; }
    .lines { list-style: none; margin: 0; padding: 0; border-top: 1px solid var(--line); }
    .line { border-bottom: 1px solid var(--line); }
    .row { width: 100%; display: grid; grid-template-columns: minmax(0, 15em) minmax(0, 1fr) minmax(0, 14em) 20px; grid-template-areas: "q say strip chev" "q say ends chev";
      gap: 2px 20px; align-items: center; padding: 12px 4px; background: none; border: 0; text-align: left; font: inherit; color: var(--ink); cursor: pointer; }
    .row:hover .q { color: var(--green); }
    .q { grid-area: q; font-weight: 700; font-size: 15px; }
    .legend { margin: 0 0 8px; font-size: 13px; color: var(--muted); display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
    .legend i { width: 8px; height: 8px; border-radius: 50%; background: var(--line-strong); display: inline-block; }
    .legend i.me { width: 12px; height: 12px; }
    .ctx { margin: 0; font-size: 14px; font-weight: 600; }
    .ai { margin-left: 6px; font-size: 11px; font-weight: 700; letter-spacing: .04em; color: var(--muted); border: 1px solid var(--line-strong); border-radius: 3px; padding: 0 3px; text-decoration: none; vertical-align: 2px; }
    .say { grid-area: say; font-size: 15px; line-height: 1.4; }
    .strip { grid-area: strip; position: relative; height: 14px; display: block; }
    .track { position: absolute; left: 0; right: 0; top: 50%; height: 2px; margin-top: -1px; background: var(--line); border-radius: 1px; }
    .strip i { position: absolute; top: 50%; width: 8px; height: 8px; margin: -4px 0 0 -4px; border-radius: 50%; background: var(--line-strong); }
    .strip i.me { width: 14px; height: 14px; margin: -7px 0 0 -7px; box-shadow: 0 0 0 2px var(--surface, #fff); z-index: 1; }
    .ends { grid-area: ends; display: flex; justify-content: space-between; gap: 8px; font-size: 12px; color: var(--muted); }
    .chev { grid-area: chev; width: 16px; height: 16px; color: var(--muted); transition: transform .2s var(--ease-move, ease); }
    .open .chev { transform: rotate(180deg); }
    .od { padding: 4px 4px 16px; display: grid; gap: 12px; }
    .all { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
    .all li { display: grid; grid-template-columns: 5em minmax(0, 1fr); gap: 10px; align-items: baseline; font-size: 14px; padding: 4px 6px; border-radius: 6px; }
    .all li.me { background: var(--band); font-weight: 600; }
    .axes { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 14px 28px; }
    .axes li { display: grid; gap: 3px; }
    .al { font-size: 13px; font-weight: 600; }
    .rule { margin: 0; font-size: 12px; line-height: 1.5; color: var(--muted); max-width: 70ch; }
    @media (max-width: 720px) {
      .row { grid-template-columns: minmax(0, 1fr) 20px; grid-template-areas: "q chev" "say chev" "strip chev" "ends chev"; gap: 4px 12px; min-height: 44px; }
      .strip { margin-top: 4px; }
    }
    @media (prefers-reduced-motion: reduce) { .chev { transition: none; } }
  `
})
export class PartyDossieComponent {
  /** The party page's code (PSD, CH…); PSD and CDS-PP read as the AD. */
  readonly code = input.required<string>();
  private readonly file = toSignal(inject(CofreService).file$);
  readonly open = signal<string | null>(null);
  readonly color = partyColor;

  readonly view = computed(() => {
    const f = this.file(), unit = f?.unitOf[this.code()];
    if (!f || !unit || !f.units.includes(unit)) return null;
    const lines = f.lines.map(line => {
      const axis = line.id === 'lado' ? f.axes.find(a => a.id === line.by[unit].axis) : undefined;
      const vals = axis ? axis.by : Object.fromEntries(f.units.map(u => [u, line.by[u]?.v ?? null]));
      // The hemicycle's order, never a ranking (tester Jessica, 30-12-2026: a list sorted by value reads as a league table).
      const order = f.units;
      return { line, order, dots: line.by[unit].v === null ? [] : dots(f.units, vals, unit, axis ? 'axis' : line.scale),
        lo: axis ? axis.a : line.lo, hi: axis ? axis.b : line.hi };
    });
    const axes = f.axes.map(a => ({ axis: a, dots: dots(f.units, a.by, unit, 'axis') }));
    return { unit, lines, axes };
  });

  readonly receipts = computed<ReceiptItem[]>(() => {
    const v = this.view();
    return v ? v.lines.map(l => ({ label: l.line.q, value: l.line.by[v.unit].text, src: l.line.src })) : [];
  });

  toggle(id: string): void { this.open.set(this.open() === id ? null : id); }
}

/** Positions on a strip: a topic runs from −1 to +1; a log line by log(1 + v); any other from the lowest to the highest value. */
function dots(units: string[], vals: Record<string, number | null>, me: string, scale?: 'log' | 'axis'): Dot[] {
  const f = (v: number) => (scale === 'log' ? Math.log1p(Math.max(0, v)) : v);
  const have = units.filter(u => vals[u] !== null && vals[u] !== undefined);
  const xs = have.map(u => f(vals[u]!));
  const lo = scale === 'axis' ? -1 : Math.min(...xs), hi = scale === 'axis' ? 1 : Math.max(...xs);
  const span = hi - lo || 1;
  return have.map(u => ({ u, x: Math.round(((f(vals[u]!) - lo) / span) * 1000) / 10, me: u === me }))
    .sort((a, b) => Number(a.me) - Number(b.me));
}
