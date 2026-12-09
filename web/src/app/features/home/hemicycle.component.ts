import { Component, computed, inject, input, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { PartiesFile, Party, SourceRef } from '../../core/models/party.models';
import { PartiesService } from '../../core/data/parties.service';
import { BIO_URL, GROUPS_URL } from '../../core/provenance/party-receipts';
import { ReceiptItem, sourceKey } from '../../core/provenance/provenance.service';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { InfoComponent } from '../../core/ui/info.component';
import { PARTY_COLOR_RULE, partyColor } from '../../core/site/party-colors';
import { ptDate } from '../votes/vote-receipts';
import { CX, CY, R0, SEAT_R, spotsFor } from './hemicycle-geometry';

type Uncounted = NonNullable<PartiesFile['noCurrentStatus']>['deputies'][number];

/** One dot of the hemicycle: where it sits, whose party, and the deputy it links to (when the file names one). */
interface Seat { x: number; y: number; code: string; color: string; id: string | null; name: string | null; }

// Hemicycle geometry (hemicycle-geometry.ts): shared with the seat card drawn on a canvas.
/** How far from a seat the pointer still picks it (SVG units: about two seats). */
const PICK_DISTANCE = 30;
/** When the vote card answers, the seats that did not vote as the reader turn grey one by one over this long. */
const GREY_OUT_MS = 400;

/** The seats counted, one dot per deputy, by party (parties.json, which is small). */
@Component({
  selector: 'vp-hemicycle',
  standalone: true,
  imports: [RouterLink, NgTemplateOutlet, SourceChipComponent, InfoComponent],
  templateUrl: './hemicycle.component.html',
  styleUrl: './hemicycle.component.css'
})
export class HemicycleComponent {
  private readonly file = toSignal(inject(PartiesService).file$);

  private readonly router = inject(Router);

  /** Party code under the pointer (seat or legend row): its seats stay bright, the others fade. */
  readonly hovered = signal<string | null>(null);
  /** Parties to keep lit when nothing is under the pointer (the home's vote card: those that voted as the reader). null = none. */
  readonly match = input<readonly string[] | null>(null);
  /** The home folds the party legend into one «Ver os partidos» line (28-11-2026); the record page keeps it open. */
  readonly foldLegend = input(false);
  /**
   * Per seat, the wait (ms) before it turns grey: the seats that did not match, in random order, spread evenly over
   * GREY_OUT_MS so they go one at a time. All 0 with no answer, so "Próxima" gives every seat its colour back at once.
   */
  readonly delays = computed<number[]>(() => {
    const m = this.match(), seats = this.seats();
    const wait = seats.map(() => 0);
    if (!m) return wait;
    const off = seats.map((_, i) => i).filter(i => !m.includes(seats[i].code));
    for (let k = off.length - 1; k > 0; k--) {
      const j = Math.floor(Math.random() * (k + 1));
      [off[k], off[j]] = [off[j], off[k]];
    }
    off.forEach((seat, k) => wait[seat] = Math.round((k * GREY_OUT_MS) / off.length));
    return wait;
  });
  /**
   * The reader's own seat (the 231st), from their voting record. `code` null = not shown: a grey dot in the middle of the floor,
   * which is all anyone sees until the reader chooses to reveal it. With a code the dot sits on the floor in front of that bench.
   */
  readonly you = input<{ code: string | null; label: string } | null>(null);
  readonly youSeat = computed<{ x: number; y: number } | null>(() => {
    const u = this.you();
    if (!u) return null;
    const mine = u.code ? this.seats().filter(s => s.code === u.code) : [];
    if (!mine.length) return { x: CX, y: CY - 40 };
    const a = mine.reduce((n, s) => n + Math.atan2(s.y - CY, s.x - CX), 0) / mine.length, r = R0 - 24;
    return { x: +(CX + r * Math.cos(a)).toFixed(1), y: +(CY + r * Math.sin(a)).toFixed(1) };
  });
  /** What is lit now: the party under the pointer first, else the matched ones. */
  readonly lit = computed<readonly string[] | null>(() => { const h = this.hovered(); return h ? [h] : this.match(); });
  /** The seat closest to the pointer (or the one tapped): named under the chart, opened on click. */
  readonly picked = signal<Seat | null>(null);
  /** The picked seat as a list of 0 or 1, for the template's re-created "grow" circle. */
  readonly pickedList = computed(() => { const s = this.picked(); return s ? [s] : []; });
  /** The party of the picked seat, for the caption's link. */
  readonly pickedParty = computed(() => {
    const s = this.picked();
    return s ? this.inParliament().find(p => p.code === s.code) ?? null : null;
  });

  readonly data = computed(() => this.file());
  readonly inParliament = computed(() => this.file()?.parties.filter(p => p.inParliament) ?? []);

  private readonly sources = computed(() => this.file()?.sources);

  readonly totalSeatsSrc = computed<SourceRef>(() => ({
    source: sourceKey(this.sources(), 'ar-base'), field: 'Deputados[]',
    rule: 'Soma dos deputados com situação atual "Efetivo…" (DepSituacao em vigor na data de geração) de todos os partidos.'
  }));

  /** Parties with counted seats: a party with 0 gets no dots. */
  private readonly withSeats = computed(() => this.inParliament().filter(p => p.seats.value > 0));

  /** Deputies the file gives no current situation for (N1), by party. Not counted. */
  private readonly uncountedBy = computed(() => {
    const map = new Map<string, Uncounted[]>();
    for (const x of this.file()?.noCurrentStatus?.deputies ?? []) {
      const key = x.party ?? '';
      map.set(key, [...(map.get(key) ?? []), x]);
    }
    return map;
  });

  /** Not counted and with no party in the parliamentary list to show them under (none in the current file). */
  readonly uncountedElsewhere = computed(() => {
    const codes = new Set(this.inParliament().map(p => p.code));
    return [...this.uncountedBy().entries()].filter(([code]) => !codes.has(code)).flatMap(([, list]) => list);
  });

  /** The card's one receipt (docs/design.md §7.8): the total, each party's seats, and the deputies not counted. */
  readonly legendItems = computed<ReceiptItem[]>(() => [
    { label: 'Lugares contados', value: String(this.file()?.totalSeats ?? 0), src: this.totalSeatsSrc(), verifyUrl: GROUPS_URL },
    ...this.inParliament().map(p => ({
      label: `Lugares contados de ${p.code}`, value: String(p.seats.value), src: p.seats.src, verifyUrl: GROUPS_URL
    })),
    ...this.uncountedItems(this.file()?.noCurrentStatus?.deputies ?? [])
  ]);

  /**
   * One dot per counted seat. The spots on all arcs are ordered left to right by angle,
   * then handed out to the parties in the file's order; each party's dots link to its
   * counted deputies in the order the file lists them.
   */
  readonly seats = computed<Seat[]>(() => {
    const parties = this.withSeats();
    const total = parties.reduce((n, p) => n + p.seats.value, 0);
    if (!total) return [];

    const spots = spotsFor(total);

    const out: Seat[] = [];
    for (const p of parties) {
      const color = partyColor(p.code);
      for (let j = 0; j < p.seats.value; j++) {
        const s = spots[out.length];
        const d = p.deputies[j];
        out.push({ x: +s.x.toFixed(1), y: +s.y.toFixed(1), code: p.code, color, id: d?.id ?? null, name: d?.name ?? null });
      }
    }
    return out;
  });

  readonly seatR = SEAT_R;
  readonly color = partyColor;
  readonly colorRule = PARTY_COLOR_RULE;

  uncounted(p: Party): Uncounted[] {
    return this.uncountedBy().get(p.code) ?? [];
  }

  names(list: Uncounted[]): string {
    return list.map(x => x.name).join(', ');
  }

  /** Each deputy not counted, as the file has them. */
  uncountedItems(list: Uncounted[]): ReceiptItem[] {
    const src = this.file()?.noCurrentStatus?.src;
    return src ? list.map(x => ({
      label: `Não contado: ${x.name}`,
      value: `${x.party ?? 'sem partido no ficheiro'} · ${x.district}\nÚltima situação registada: ${x.lastStatus ?? 'a fonte não indica'}, até ${ptDate(x.lastEnd)}`,
      src, verifyUrl: BIO_URL + x.id
    })) : [];
  }

  /**
   * Pointer anywhere over the chart: the closest seat is picked and its party lit, so the reader
   * does not have to hit a 15px dot. Farther than PICK_DISTANCE from every seat (the empty middle
   * of the arc, the corners) picks nothing.
   */
  pointAt(event: PointerEvent): void {
    const svg = event.currentTarget as SVGSVGElement;
    const m = svg.getScreenCTM();
    if (!m) return;
    const pt = new DOMPoint(event.clientX, event.clientY).matrixTransform(m.inverse());
    let best: Seat | null = null, bestD = PICK_DISTANCE * PICK_DISTANCE;
    for (const s of this.seats()) {
      const d = (s.x - pt.x) ** 2 + (s.y - pt.y) ** 2;
      if (d < bestD) { best = s; bestD = d; }
    }
    this.picked.set(best);
    this.hovered.set(best?.code ?? null);
  }

  /** A screen with no hover (a phone): a tap is the only way to light a party, so the legend's names are buttons, not links. */
  /** On a PC the folded legend of the home is simply open (owner, 07-12-2026); phones keep the fold. */
  readonly wide = typeof matchMedia === 'function' && matchMedia('(min-width: 901px)').matches;
  readonly noHover = typeof matchMedia === 'function' && matchMedia('(hover: none)').matches;

  /** Mouse or keyboard over a party in the legend lights its seats; phones ignore it (their tap fires it too, see tapParty). */
  hoverParty(code: string | null): void {
    if (!this.noHover) this.hovered.set(code);
  }

  /** Phone: a tap on a party lights its seats and stays on the home; a second tap lets go. */
  tapParty(code: string): void {
    this.picked.set(null);
    this.hovered.update(h => h === code ? null : code);
  }

  leave(): void {
    this.picked.set(null);
    this.hovered.set(null);
  }

  /** Kind of pointer that pressed last: a tap only picks (dots are small), the caption's link opens. */
  private lastPointer = 'mouse';

  press(event: PointerEvent): void {
    this.lastPointer = event.pointerType;
    this.pointAt(event);
  }

  /** A mouse click opens the picked deputy. */
  open(): void {
    const s = this.picked();
    if (this.lastPointer !== 'touch' && s?.id) this.router.navigate(['/deputado', s.id]);
  }

  /** Leaving the chart by keyboard clears the pick; not after a tap, or the caption's link would vanish under the finger. */
  blurred(): void {
    if (this.lastPointer === 'keyboard') this.leave();
  }

  /** Keyboard: ← → (or ↑ ↓) one seat, Home / End the first / last, Enter opens the picked deputy. */
  onKey(event: KeyboardEvent): void {
    const seats = this.seats();
    if (!seats.length) return;
    if (event.key === 'Enter') {
      const s = this.picked();
      if (s?.id) this.router.navigate(['/deputado', s.id]);
      return;
    }
    const step: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
    const at = this.picked() ? seats.indexOf(this.picked()!) : -1;
    let next: number;
    if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = seats.length - 1;
    else if (step[event.key]) next = at < 0 ? 0 : Math.min(seats.length - 1, Math.max(0, at + step[event.key]));
    else return;
    event.preventDefault();
    this.lastPointer = 'keyboard';
    this.picked.set(seats[next]);
    this.hovered.set(seats[next].code);
  }
}
