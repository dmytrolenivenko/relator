import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { DeputiesService } from '../../core/data/deputies.service';
import { PartiesService } from '../../core/data/parties.service';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { FollowService } from '../../core/reader/follow.service';
import { partyColor } from '../../core/site/party-colors';

/** The reader's district, on this device only (like the follow list): never sent, never in track(). */
const KEY = 'relator.distrito.v1';

/** One dot of the district's small arch. */
interface Dot { x: number; y: number; color: string; name: string }

/**
 * «Quem te representa?» on the home (plano-cofre-tres-partes.md step 1a, owner 29-12-2026: testers' first ask, «what did my
 * district's deputies do»). One picker; the district's deputies as a small arch in the hemicycle's order and colours, then one line per
 * party with the names (each opens /deputado/:id), then «Seguir» for all of them (kind `deputado`, the email alerts' consent rules).
 * Counted like the hemicycle: deputies whose current situation is «Efetivo…» (deputies.json).
 */
@Component({
  selector: 'vp-home-distrito',
  standalone: true,
  imports: [RouterLink, SourceChipComponent],
  template: `
    <div class="head">
      <h2 id="distrito-title">Quem te representa?</h2>
      <label class="pick">Onde votas
        <select [value]="district() ?? ''" (change)="choose($any($event.target).value)">
          <option value="" disabled [selected]="!chosen()">Escolher</option>
          @for (d of districts(); track d) { <option [value]="d" [selected]="d === district()">{{ d }}</option> }
        </select>
      </label>
    </div>
    @if (chosen(); as dist) {
      <div class="body">
        <svg class="arch" [attr.viewBox]="arch().box" role="img" [attr.aria-label]="mine().length + ' deputados em funções por ' + dist">
          @for (d of arch().dots; track $index) { <circle [attr.cx]="d.x" [attr.cy]="d.y" r="7.5" [attr.fill]="d.color"><title>{{ d.name }}</title></circle> }
        </svg>
        <div class="who">
          <p class="count" role="status"><b>{{ mine().length }}</b> {{ mine().length === 1 ? 'deputado em funções' : 'deputados em funções' }} por {{ dist }}
            <vp-src [items]="receipt()" title="Deputados do círculo" /></p>
          <ul class="parties">
            @for (g of groups(); track g.code) {
              <li><span class="ptag"><i [style.background]="color(g.code)"></i>{{ g.code }} · {{ g.people.length }}</span>
                @for (p of g.people; track p.id; let last = $last) { <a [routerLink]="['/deputado', p.id]">{{ p.name }}</a>@if (!last) {<span class="sep">, </span>} }
              </li>
            }
          </ul>
          <button type="button" class="follow-btn" [attr.aria-pressed]="allFollowed()" (click)="followAll()">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>
            {{ allFollowed() ? 'A seguir' : 'Seguir' }} {{ mine().length === 1 ? 'este deputado' : 'os ' + mine().length }}
          </button>
        </div>
      </div>
    }
  `,
  styles: `
    :host { display: grid; gap: 20px; }
    .head { display: flex; flex-wrap: wrap; align-items: end; justify-content: space-between; gap: 12px 24px; }
    h2 { margin: 0; font-size: clamp(24px, 3vw, 32px); line-height: 1.08; letter-spacing: -.02em; }
    .pick { display: grid; gap: 4px; font-size: 14px; color: var(--muted); }
    .pick select { min-width: 220px; font-size: 16px; }
    .body { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 3fr); gap: 28px; align-items: center; }
    .arch { width: 100%; max-width: 420px; height: auto; justify-self: center; }
    .arch circle { animation: rise .45s var(--ease-move, ease) both; }
    @keyframes rise { from { opacity: 0; transform: translateY(6px); } }
    .who { display: grid; gap: 12px; justify-items: start; }
    .count { margin: 0; font-size: 15px; color: var(--muted); display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
    .count b { font-size: 22px; color: var(--ink); }
    .parties { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; font-size: 15px; line-height: 1.5; }
    .parties .ptag { margin-right: 8px; }
    .parties a { color: var(--ink); text-decoration-color: var(--line-strong); text-underline-offset: 3px; }
    .parties a:hover { color: var(--green); }
    .sep { color: var(--muted); }
    @media (max-width: 720px) {
      .body { grid-template-columns: 1fr; gap: 16px; }
      .pick, .pick select { width: 100%; }
      .follow-btn { min-height: 44px; }
    }
    @media (prefers-reduced-motion: reduce) { .arch circle { animation: none; } }
  `
})
export class HomeDistritoComponent {
  private readonly deputies = toSignal(inject(DeputiesService).file$);
  private readonly parties = toSignal(inject(PartiesService).file$);
  private readonly follow = inject(FollowService);

  readonly color = partyColor;
  readonly district = signal<string | null>(this.read());

  /** Counted deputies (current situation «Efetivo…»), as the hemicycle counts them. */
  private readonly counted = computed(() => (this.deputies()?.deputies ?? []).filter(d => /^Efetivo/.test(d.status.value ?? '')));
  readonly districts = computed(() => [...new Set(this.counted().map(d => d.district.value).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt')));

  /** The parties in the hemicycle's order (parties.json), so the small arch reads like the big one. */
  private readonly order = computed(() => (this.parties()?.parties ?? []).filter(p => p.inParliament).map(p => p.code));
  /** The saved district, only while it is one of the list's (else the picker shows «Escolher»). */
  readonly chosen = computed(() => { const d = this.district(); return d && this.districts().includes(d) ? d : null; });
  readonly mine = computed(() => {
    const o = this.order(), rank = (c: string) => { const i = o.indexOf(c); return i < 0 ? o.length : i; };
    return this.counted().filter(d => d.district.value === this.district())
      .map(d => ({ id: d.id, name: d.name.value, code: d.party.value }))
      .sort((a, b) => rank(a.code) - rank(b.code) || a.name.localeCompare(b.name, 'pt'));
  });
  readonly groups = computed(() => {
    const out: { code: string; people: { id: string; name: string }[] }[] = [];
    for (const d of this.mine()) {
      const g = out.at(-1)?.code === d.code ? out.at(-1)! : (out.push({ code: d.code, people: [] }), out.at(-1)!);
      g.people.push({ id: d.id, name: d.name });
    }
    return out;
  });

  /** A small arch: 1 to 4 rows (≤ 10 seats a row on the inside), seats left to right in party order, like the hemicycle. */
  readonly arch = computed(() => {
    const list = this.mine(), n = list.length;
    const rows = Math.max(1, Math.min(4, Math.ceil(n / 10))), R0 = 70, DR = 20;
    const radii = Array.from({ length: rows }, (_, i) => R0 + i * DR), sum = radii.reduce((a, b) => a + b, 0);
    const per = radii.map(r => Math.round((n * r) / sum));
    per[rows - 1] += n - per.reduce((a, b) => a + b, 0);
    const R = radii[rows - 1], CX = R + 10, CY = R + 10;
    const spots: { x: number; y: number; t: number; row: number }[] = [];
    radii.forEach((r, row) => {
      for (let k = 0; k < per[row]; k++) {
        const t = per[row] === 1 ? Math.PI / 2 : Math.PI - (Math.PI * k) / (per[row] - 1);
        spots.push({ x: CX + r * Math.cos(t), y: CY - r * Math.sin(t), t, row });
      }
    });
    spots.sort((a, b) => b.t - a.t || a.row - b.row);
    const dots: Dot[] = spots.map((s, i) => ({ x: +s.x.toFixed(1), y: +s.y.toFixed(1), color: partyColor(list[i].code), name: `${list[i].name} · ${list[i].code}` }));
    return { box: `0 0 ${2 * CX} ${CY + 12}`, dots };
  });

  /** The one receipt: the count and where it comes from (the deputies' official district field). */
  readonly receipt = computed<ReceiptItem[]>(() => {
    const first = this.counted().find(d => d.district.value === this.district());
    return first ? [{ label: `Deputados em funções por ${this.district()}`, value: String(this.mine().length), src: first.district.src }] : [];
  });

  readonly allFollowed = computed(() => this.mine().length > 0 && this.mine().every(d => this.follow.has('deputado', d.id)));

  choose(d: string): void {
    this.district.set(d || null);
    try { if (d) localStorage.setItem(KEY, d); } catch { /* private mode: the choice lasts this visit */ }
  }

  /** All of them on; when all are already followed, all off. */
  followAll(): void {
    const list = this.mine();
    if (this.allFollowed()) for (const d of list) this.follow.flip('deputado', d.id, d.name);
    else this.follow.addAll(list.map(d => ({ kind: 'deputado' as const, ref: d.id, name: d.name })));
  }

  private read(): string | null {
    try { return localStorage.getItem(KEY); } catch { return null; }
  }
}
