import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { PartiesFile, Party, SourceRef } from '../../core/models/party.models';
import { PartiesService } from '../../core/parties.service';
import { BIO_URL, GROUPS_URL, REGISTER_URL } from '../../core/provenance/party-receipts';
import { ReceiptItem, sourceKey } from '../../core/provenance/provenance.service';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { PARTY_COLOR_RULE, partyColor } from '../../core/party-colors';
import { ptDate } from '../votes/vote-receipts';

type Uncounted = NonNullable<PartiesFile['noCurrentStatus']>['deputies'][number];

/** One dot of the hemicycle: where it sits, whose party, and the deputy it links to (when the file names one). */
interface Seat { x: number; y: number; code: string; color: string; id: string | null; name: string | null; }

// Hemicycle geometry, in SVG units (viewBox 520 × 282): 8 arcs around (CX, CY), seats spread along each arc.
const ROWS = 8, CX = 260, CY = 270, R0 = 110, DR = 20, SEAT_R = 7.5;
/** How far from a seat the pointer still picks it (SVG units: about two seats). */
const PICK_DISTANCE = 30;

/** The seats counted, one dot per deputy, by party (parties.json, which is small). */
@Component({
  selector: 'vp-hemicycle',
  standalone: true,
  imports: [RouterLink, SourceChipComponent],
  templateUrl: './hemicycle.component.html',
  styleUrl: './hemicycle.component.css'
})
export class HemicycleComponent {
  private readonly file = toSignal(inject(PartiesService).file$);

  private readonly router = inject(Router);

  /** Party code under the pointer (seat or legend row): its seats stay bright, the others fade. */
  readonly hovered = signal<string | null>(null);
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
  readonly outside = computed(() => this.file()?.parties.filter(p => !p.inParliament) ?? []);

  private readonly sources = computed(() => this.file()?.sources);

  readonly totalSeatsSrc = computed<SourceRef>(() => ({
    source: sourceKey(this.sources(), 'ar-base'), field: 'Deputados[]',
    rule: 'Soma dos deputados com situação atual "Efetivo…" (DepSituacao em vigor na data de geração) de todos os partidos.'
  }));

  /** "Mais 14" = registered − in parliament. Both halves have their own source. */
  readonly othersItems = computed<ReceiptItem[]>(() => {
    const total = this.file()?.parties.length ?? 0;
    const inside = this.inParliament().length;
    return [
      {
        label: 'Partidos registados', value: String(total), verifyUrl: REGISTER_URL,
        src: {
          source: sourceKey(this.sources(), 'tc-registo'), field: 'Partidos registados',
          rule: 'Número de partidos na lista de partidos registados do Tribunal Constitucional (linhas com nome, sigla, símbolo e data).'
        }
      },
      {
        label: 'Na lista do Parlamento', value: String(inside), verifyUrl: GROUPS_URL,
        src: {
          source: sourceKey(this.sources(), 'ar-base'), field: 'GruposParlamentares[]',
          rule: 'Número de siglas na lista GruposParlamentares[] do ficheiro Informação Base da legislatura atual.'
        }
      },
      {
        label: 'Registados fora da lista do Parlamento', value: String(total - inside), verifyUrl: REGISTER_URL,
        src: { source: sourceKey(this.sources(), 'tc-registo'), field: 'Partidos registados', rule: `${total} registados − ${inside} na lista do Parlamento = ${total - inside}.` }
      }
    ];
  });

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

  /** The legend repeats each party's seats; one receipt lists them all, and the deputies not counted. */
  readonly legendItems = computed<ReceiptItem[]>(() => [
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

    const radii = Array.from({ length: ROWS }, (_, i) => R0 + i * DR);
    const sum = radii.reduce((a, b) => a + b, 0);
    const perRow = radii.map(r => Math.round((total * r) / sum));
    perRow[ROWS - 1] += total - perRow.reduce((a, b) => a + b, 0);

    const spots: { t: number; row: number; x: number; y: number }[] = [];
    radii.forEach((r, row) => {
      const n = perRow[row];
      for (let k = 0; k < n; k++) {
        const t = n === 1 ? Math.PI / 2 : Math.PI - (Math.PI * k) / (n - 1);
        spots.push({ t, row, x: CX + r * Math.cos(t), y: CY - r * Math.sin(t) });
      }
    });
    spots.sort((a, b) => b.t - a.t || a.row - b.row);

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
  readonly groupsUrl = GROUPS_URL;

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
