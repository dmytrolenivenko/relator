import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { OrdemDoDiaService } from '../../core/data/ordem-do-dia.service';
import { AgendaDay, AgendaItem } from '../../core/models/ordem-do-dia.models';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { partyColor } from '../../core/site/party-colors';

/** Sittings shown, and initiatives per sitting before «mais N». */
const DAYS = 3, ITEMS = 3;

/** One line of a sitting: a heading on its own (a debate, political statements), or an initiative under its point's heading. */
type Line = { kind: 'moment'; text: string } | { kind: 'item'; item: AgendaItem; under: string | null };

const isoToday = (): string => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const at = (iso: string) => new Date(`${iso}T12:00:00`);
const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('pt-PT', o);
const WEEKDAY = fmt({ weekday: 'short' }), MONTH = fmt({ month: 'short' });

/**
 * «A seguir no Parlamento» on the home (plano-cofre-tres-partes.md step 2, owner 29-12-2026): the next plenary sittings from the
 * official agenda (ordem-do-dia.json). Each sitting: its day as a date block, what is debated, and «Votações» when the agenda has
 * a vote point. Every initiative carries its author's tag and opens its page here (or parlamento.pt when the site has none yet).
 * Today onwards only; nothing scheduled = no block.
 */
@Component({
  selector: 'vp-home-agenda',
  standalone: true,
  // No sitting ahead (a recess): the element takes no row in the home's grid either.
  host: { '[style.display]': "days().length ? null : 'none'" },
  imports: [RouterLink, SourceChipComponent],
  template: `
    @if (days().length) {
      <div class="head">
        <h2 id="agenda-title">A seguir no Parlamento</h2>
        <vp-src [items]="receipt()" title="Ordem do dia" />
      </div>
      <ol class="days">
        @for (d of days(); track d.id) {
          <li class="day">
            <div class="date" [attr.aria-label]="long(d)">
              <span class="wd">{{ weekday(d.date) }}</span>
              <b>{{ dayNum(d.date) }}</b>
              <span class="mo">{{ month(d.date) }}</span>
              @if (d.time) { <span class="time">{{ d.time }}</span> }
            </div>
            <div class="what">
              <ul class="lines">
                @for (l of shown(d); track $index) {
                  @if (l.kind === 'moment') {
                    <li class="moment">{{ l.text }}</li>
                  } @else {
                    <li class="item">
                      @if (l.under) { <span class="under">{{ l.under }}</span> }
                      <span class="row">
                        @if (l.item.party) { <span class="ptag"><i [style.background]="tagColor(l.item.party)"></i>{{ author(l.item.party) }}</span> }
                        @if (l.item.page) {
                          <a [routerLink]="['/iniciativa', l.item.bid]">{{ label(l.item) }}</a>
                        } @else {
                          <a [href]="official(l.item.bid)" target="_blank" rel="noopener">{{ label(l.item) }} <span class="ext">· parlamento.pt</span></a>
                        }
                      </span>
                    </li>
                  }
                }
              </ul>
              <div class="foot">
                @if (more(d) > 0) {
                  <button type="button" class="more" [attr.aria-expanded]="open().has(d.id)" (click)="toggle(d.id)">
                    {{ open().has(d.id) ? 'Mostrar menos' : 'Mais ' + more(d) }}
                  </button>
                }
                @if (d.votes) {
                  <span class="votes"><svg viewBox="0 0 16 16" aria-hidden="true"><rect x="2.5" y="2.5" width="11" height="11" rx="2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M5 8.2l2 2 4-4.4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>{{ d.voteWords }}</span>
                }
              </div>
            </div>
          </li>
        }
      </ol>
    }
  `,
  styles: `
    :host { display: grid; gap: 16px; }
    .head { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
    h2 { margin: 0; font-size: clamp(24px, 3vw, 32px); line-height: 1.08; letter-spacing: -.02em; }
    .days { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
    .day { display: grid; grid-template-columns: 56px minmax(0, 1fr); gap: 14px; align-items: start; padding: 14px 0 0; border-top: 2px solid var(--ink); }
    .date { display: grid; justify-items: center; line-height: 1.1; color: var(--muted); font-size: 14px; text-transform: lowercase; }
    .date b { font-size: 30px; line-height: 1; color: var(--ink); letter-spacing: -.02em; }
    .date .time { margin-top: 6px; font-variant-numeric: tabular-nums; color: var(--ink); }
    .what { display: grid; gap: 10px; min-width: 0; }
    .lines { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
    .moment { font-weight: 600; font-size: 15px; line-height: 1.35; }
    .item { display: grid; gap: 3px; }
    .under { font-size: 13px; color: var(--muted); }
    .row { display: flex; align-items: baseline; gap: 8px; min-width: 0; }
    .row .ptag { flex: none; }
    .row a { color: var(--ink); font-size: 15px; line-height: 1.35; text-decoration-color: var(--line-strong); text-underline-offset: 3px;
      display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
    .row a:hover { color: var(--green); }
    .ext { font-size: 13px; color: var(--muted); white-space: nowrap; }
    .foot { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
    .more { font: 600 14px var(--sans); color: var(--green); background: none; border: 0; padding: 4px 0; cursor: pointer; }
    .votes { display: inline-flex; align-items: center; gap: 5px; font-size: 14px; font-weight: 600; color: var(--ink); }
    .votes svg { width: 15px; height: 15px; }
    @media (max-width: 900px) { .days { grid-template-columns: 1fr; gap: 4px; } }
    @media (max-width: 720px) { .more { min-height: 44px; } }
  `
})
export class HomeAgendaComponent {
  private readonly file = toSignal(inject(OrdemDoDiaService).file$);
  readonly color = partyColor;
  readonly open = signal<ReadonlySet<string>>(new Set());

  readonly days = computed<(AgendaDay & { voteWords: string })[]>(() => {
    const today = isoToday();
    return (this.file()?.days ?? []).filter(d => d.date >= today && d.points.length).slice(0, DAYS)
      .map(d => ({ ...d, voteWords: d.points.find(p => /^Vota[çc][õo]es/i.test(p.heading ?? ''))?.heading ?? 'Votações' }));
  });

  readonly receipt = computed<ReceiptItem[]>(() => {
    const f = this.file();
    return f ? [{ label: 'Próximas reuniões plenárias', value: String(this.days().length), src: f.src }] : [];
  });

  /** A sitting as lines: headings without initiatives stand alone (the vote point is the badge instead); initiatives carry their point's heading once. */
  private lines(d: AgendaDay): Line[] {
    const out: Line[] = [];
    for (const p of d.points) {
      if (!p.items.length) { if (p.heading && !/^Vota[çc][õo]es/i.test(p.heading)) out.push({ kind: 'moment', text: p.heading }); continue; }
      p.items.forEach((item, i) => out.push({ kind: 'item', item, under: i === 0 ? p.heading : null }));
    }
    return out;
  }
  shown(d: AgendaDay): Line[] { const all = this.lines(d); return this.open().has(d.id) ? all : all.slice(0, ITEMS); }
  more(d: AgendaDay): number { return Math.max(0, this.lines(d).length - ITEMS); }
  toggle(id: string): void { const s = new Set(this.open()); s.has(id) ? s.delete(id) : s.add(id); this.open.set(s); }

  /** Colour of a joint author («PSD/CDS-PP»): its first party. */
  tagColor(code: string): string { return partyColor(code.split('/')[0]); }
  author(code: string): string { return code === 'GOV' ? 'Governo' : code; }
  label(it: AgendaItem): string { return it.title ?? [it.kind, it.number].filter(Boolean).join(' '); }
  official(bid: string): string { return `https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalheIniciativa.aspx?BID=${bid}`; }
  weekday(iso: string): string { return WEEKDAY.format(at(iso)).replace('.', ''); }
  month(iso: string): string { return MONTH.format(at(iso)).replace('.', ''); }
  dayNum(iso: string): string { return String(Number(iso.slice(8, 10))); }
  long(d: AgendaDay): string { return fmt({ weekday: 'long', day: 'numeric', month: 'long' }).format(at(d.date)) + (d.time ? `, ${d.time}` : ''); }
}
