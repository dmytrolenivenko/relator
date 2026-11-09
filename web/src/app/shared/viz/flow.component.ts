import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, input, output, signal } from '@angular/core';
import { THEME_GREY } from '../../core/themes';
import { RevealDirective } from '../reveal.directive';

/**
 * `color`: the node's own calm tone (its ribbons take it when the page colours ribbons by this side). `passive`: a node that is
 * not a thing to open (the grey "Todos os outros"): never clickable, never lit as a choice.
 */
export interface FlowNode { key: string; label: string; value: number; text: string; sub?: string; color?: string; passive?: boolean }
/** One ribbon between nodes of two neighbouring columns; `tone` 0..1 turns it from the amount colour to brick (how much of it is a warning, e.g. direct awards). */
export interface FlowLink { l: string; r: string; value: number; tone?: number; title?: string; color?: string }
export interface FlowPick { side: 'l' | 'm' | 'r'; key: string }

type Side = FlowPick['side'];
type Placed = FlowNode & { y: number; h: number; side: Side; x: number };

const W = 1100, NODE_W = 14, GAP = 8, MIN_H = 30, SIDE = 320, SIDE_PER = 90;
/** The grey of "Todos os outros", for nodes and their ribbons. */
export const FLOW_REST = THEME_GREY;
const cut = (s: string, n: number): string => s.length > n ? s.slice(0, n - 1) + '…' : s;
/** A ribbon's colour: the page's amount colour (--amount, the section tint; docs/design.md §4.5), turned toward --warn by `t`. */
const tone = (t: number): string => `color-mix(in srgb, var(--amount), var(--warn) ${Math.round(100 * t)}%)`;
/** A band from [a0, a1] at x1 to [b0, b1] at x2, curving at the middle. */
const band = (x1: number, a0: number, a1: number, x2: number, b0: number, b1: number): string => {
  const mx = (x1 + x2) / 2;
  return `M${x1},${a0} C${mx},${a0} ${mx},${b0} ${x2},${b0} L${x2},${b1} C${mx},${b1} ${mx},${a1} ${x1},${a1} Z`;
};

/**
 * Money flowing from the ones who pay (left) to where it goes (right): ribbons as wide as the amount. An optional middle column
 * makes it three steps (a total → who spends it → whom they pay); a middle node's label sits on its right, over a white halo.
 * A click on a node follows it: its ribbons stay, the rest fade, and the page opens the answer in place. The ribbons draw
 * themselves in from left to right the first time the chart scrolls into view (vpReveal), then fade as the lens changes.
 * On a phone the diagram is hidden (it would be a thumbnail) and the page's own list carries the same answer.
 */
@Component({
  selector: 'vp-flow',
  standalone: true,
  hostDirectives: [RevealDirective],
  template: `
    <div class="cap" [class.three]="!!middleNodes().length">
      <span>{{ leftCaption() }}</span>@if (middleNodes().length) { <span>{{ middleCaption() }}</span> }<span>{{ rightCaption() }}</span>
    </div>
    <svg [attr.viewBox]="'0 0 ' + W + ' ' + H()" role="img" [attr.aria-label]="label()" [class.dim]="!!lit() || !!hoverRib()">
      <g class="ribs">
        @for (r of ribbons(); track r.key; let i = $index) {
          <path class="rib" [class.shut]="!r.opens" [class.live]="hoverRib() ? hoverRib() === r.key : r.live" [attr.d]="r.d" [style.fill]="r.color" [style.--i]="i"
                (pointerenter)="hoverRib.set(r.key)" (pointerleave)="hoverRib.set(null)" (click)="ribbonPick(r)"><title>{{ r.title }}</title></path>
        }
      </g>
      <!-- SVG has no z-index: the lit ribbons are drawn again over the rest (fading in and out), so the pointed one is always on top. -->
      <g>
        @for (r of ribbons(); track r.key) {
          <path class="rib-top" [class.shut]="!r.opens" [class.live]="hoverRib() ? hoverRib() === r.key : r.live" [attr.d]="r.d" [style.fill]="r.color"
                (pointerenter)="hoverRib.set(r.key)" (pointerleave)="hoverRib.set(null)" (click)="ribbonPick(r)"><title>{{ r.title }}</title></path>
        }
      </g>
      <!-- The pointed ribbon's thread back to the left (trace): only its own width of the band that feeds it. -->
      @if (trace(); as t) {
        <g class="trace">@for (p of t.paths; track $index) { <path class="rib-trace" [attr.d]="p" [style.fill]="t.color" /> }</g>
      }
      <g>
        @for (n of nodes(); track n.side + n.key) { <ng-container *ngTemplateOutlet="nodeTpl; context: { n: n }" /> }
      </g>
      <ng-template #nodeTpl let-n="n">
        <g class="nd" [class.passive]="n.passive" [attr.tabindex]="n.passive ? null : 0" [class.on]="isOn(n.side, n.key)" [class.live]="isLive(n.side, n.key)"
           [attr.role]="n.passive ? null : 'button'" [attr.aria-label]="n.label + ': ' + n.text"
           (pointerenter)="hover.set({ side: n.side, key: n.key })" (pointerleave)="hover.set(null)" (click)="nodePick(n)" (keydown.enter)="nodePick(n)">
          <rect [attr.x]="n.x" [attr.y]="n.y" [attr.width]="NODE_W" [attr.height]="n.h" rx="2" [style.fill]="n.color ?? null" />
          @if (inline() || n.side === 'm') {
            <!-- One line: the name, then its value in grey. -->
            <text [class.halo]="n.side === 'm'" [attr.x]="tx(n)" [attr.y]="n.y + n.h / 2" [attr.text-anchor]="n.side === 'l' ? 'end' : 'start'" dominant-baseline="middle">{{ shortInline(n.label) }}<tspan class="v" dx="6">{{ n.text }}</tspan></text>
          } @else {
            <text [attr.x]="tx(n)" [attr.y]="n.y + n.h / 2 - 3" [attr.text-anchor]="n.side === 'l' ? 'end' : 'start'" dominant-baseline="middle">{{ short(n.label) }}</text>
            <text class="v" [attr.x]="tx(n)" [attr.y]="n.y + n.h / 2 + 12" [attr.text-anchor]="n.side === 'l' ? 'end' : 'start'">{{ n.text }}@if (n.sub) { · {{ n.sub }} }</text>
          }
        </g>
      </ng-template>
    </svg>
  `,
  imports: [NgTemplateOutlet],
  styles: `
    :host { display: block; min-width: 0; }
    .cap { display: flex; justify-content: space-between; font-size: 12.5px; letter-spacing: .06em; text-transform: uppercase; color: var(--muted); font-weight: 600; padding-bottom: 4px; }
    .cap.three { display: grid; grid-template-columns: 1fr 1fr 1fr; } .cap.three span:nth-child(2) { text-align: center; } .cap.three span:last-child { text-align: right; }
    svg { display: block; width: 100%; height: auto; font-family: var(--sans); }
    /* A ribbon is a filled band exactly as tall as its share at each end, so it meets the bar flush; a hair of white parts two. */
    .rib { cursor: pointer; fill-opacity: .44; stroke: var(--surface); stroke-width: .6; }
    /* Drawn in once, from the payer to the paid, the first time the chart is seen (vpReveal sets rv-pre, then rv-in). */
    :host(.rv-pre) .ribs { clip-path: inset(0 100% 0 0); }
    :host(.rv-in) .ribs { animation: fl-draw 1.1s var(--ease-move) both; }
    @keyframes fl-draw { from { clip-path: inset(0 100% 0 0); } to { clip-path: inset(0 0 0 0); } }
    :host(.rv-pre) .nd { opacity: 0; } :host(.rv-in) .nd { animation: fl-nd .5s ease backwards; } @keyframes fl-nd { from { opacity: 0; } }
    /* A little wait both ways (in and out), like the vertical bars: the colour eases over instead of snapping. */
    .nd { cursor: pointer; transition: opacity .4s ease .09s; outline: none; }
    .nd.passive { cursor: default; }
    /* A ribbon between two passive ends (a company's fan to one with no page) opens nothing: no hand. */
    .rib.shut, .rib-top.shut { cursor: default; }
    .nd rect { fill: var(--amount); transition: fill .35s ease .09s; }
    .nd text { font-size: 13px; font-weight: 600; fill: var(--ink); } .nd text.v, .nd tspan.v { font-weight: 400; font-size: 11.5px; fill: var(--muted); }
    .nd tspan.v { font-size: 12.5px; }
    /* A middle label sits over the ribbons that leave its node: a halo of the page colour keeps it readable. */
    .nd text.halo { paint-order: stroke; stroke: var(--surface); stroke-width: 5px; stroke-linejoin: round; }
    /* A bar is an amount, so lit it takes the highlighted-bar tone (--amount-strong), not the clickable green. */
    .nd:not(.passive):hover rect, .nd:not(.passive):focus-visible rect { fill: var(--amount-strong); }
    .nd:focus-visible text { text-decoration: underline; }
    .nd.on rect { fill: var(--ink); }
    /* A node or a ribbon pointed at: it and what it joins stay, everything else fades. */
    .rib-top { fill-opacity: 0; pointer-events: none; cursor: pointer; stroke: none; transition: fill-opacity .4s ease .09s; }
    /* The white hairlines parting ribbons would show through a lit one as pale streaks: while something is lit, they go. */
    .rib { transition: fill-opacity .4s ease .09s, stroke-opacity .4s ease .09s; } svg.dim .rib { stroke-opacity: 0; }
    svg.dim .rib { fill-opacity: .07; } svg.dim .rib-top.live { fill-opacity: .72; pointer-events: auto; } svg.dim .nd:not(.live) { opacity: .3; }
    /* Lighting up is quick and at once (it follows the pointer); letting go keeps the slow fade above, so it never feels sticky.
       A transition is read from the state being entered: these lit states carry the fast one, the plain states the slow one. */
    svg.dim .rib, svg.dim .rib-top.live, svg.dim .nd:not(.live) { transition-duration: .12s; transition-delay: 0s; }
    .nd:not(.passive):hover rect, .nd:not(.passive):focus-visible rect, .nd.on rect { transition-duration: .12s; transition-delay: 0s; }
    .rib-trace { fill-opacity: .72; pointer-events: none; animation: fl-trace .12s ease both; } @keyframes fl-trace { from { fill-opacity: 0; } }
    @media (max-width: 640px) { :host { display: none; } }
    @media (prefers-reduced-motion: reduce) { :host(.rv-in) .ribs, :host(.rv-in) .nd { animation: none; } }
  `
})
export class FlowComponent {
  readonly W = W; readonly NODE_W = NODE_W;
  readonly leftNodes = input.required<FlowNode[]>({ alias: 'left' });
  /** Optional: a third column between the two (a total → its parts → where each part goes). */
  readonly middleNodes = input<FlowNode[]>([], { alias: 'middle' });
  readonly rightNodes = input.required<FlowNode[]>({ alias: 'right' });
  readonly links = input.required<FlowLink[]>();
  readonly selected = input<FlowPick | null>(null);
  readonly leftCaption = input('Quem paga');
  readonly middleCaption = input('');
  readonly rightCaption = input('Para onde vai');
  readonly label = input('Fluxo do dinheiro');
  readonly height = input(560);
  /** Room for the left labels (one short total needs less than a list of names). */
  readonly leftRoom = input(SIDE);
  /** Name and value on one line (a short list of big names); otherwise the value goes under the name. */
  readonly inline = input(false);
  readonly pick = output<FlowPick>();
  /** The node under the pointer: its ribbons light up as for a click, and let go when the pointer leaves. */
  readonly hover = signal<FlowPick | null>(null);
  readonly lit = computed(() => this.selected() ?? this.hover());
  /** The ribbon under the pointer: only it and its two ends stay lit, whatever node is followed. */
  readonly hoverRib = signal<string | null>(null);

  readonly H = computed(() => this.height());
  short(s: string): string { return cut(s, 44); }
  /** On one line the value takes room too: a shorter cut (the full name is in the hover title and the aria label). */
  shortInline(s: string): string { return cut(s, 32); }

  /** The columns, left to right, each with its side and the x of its bars. */
  /** The left labels' room: what the page asked for, widened to fit the longest one (a rough width per character of the 13 px
   *  name and the 12.5 px value), never past SIDE. A label wider than its room ran off the chart's left edge ("…amento 2026"). */
  private readonly leftX = computed(() => {
    const need = Math.max(0, ...this.leftNodes().map(n => this.inline()
      ? cut(n.label, 32).length * 7.4 + 6 + n.text.length * 7
      : Math.max(cut(n.label, 44).length * 7.4, (n.text + (n.sub ? ' · ' + n.sub : '')).length * 6.4)));
    return Math.min(SIDE, Math.max(this.leftRoom(), Math.ceil(need) + 16));
  });
  private readonly cols = computed(() => {
    const m = this.middleNodes(), xl = this.leftX(), xr = W - SIDE - NODE_W;
    return m.length
      ? [{ side: 'l' as Side, nodes: this.leftNodes(), x: xl }, { side: 'm' as Side, nodes: m, x: Math.round(xl + (xr - xl) * .4) }, { side: 'r' as Side, nodes: this.rightNodes(), x: xr }]
      : [{ side: 'l' as Side, nodes: this.leftNodes(), x: xl }, { side: 'r' as Side, nodes: this.rightNodes(), x: xr }];
  });
  /** The links between each pair of neighbouring columns (a link whose ends are not in two neighbours is left out). */
  private readonly steps = computed(() => this.cols().slice(0, -1).map((c, i) => {
    const a = new Set(c.nodes.map(n => n.key)), b = new Set(this.cols()[i + 1].nodes.map(n => n.key));
    return this.links().filter(k => a.has(k.l) && b.has(k.r));
  }));
  /** A node's size: the larger of what comes in and what goes out (a grey rest may end in the middle). */
  private readonly totals = computed(() => {
    const t = this.cols().map(() => new Map<string, { in: number; out: number }>());
    const at = (i: number, k: string) => t[i].get(k) ?? t[i].set(k, { in: 0, out: 0 }).get(k)!;
    this.steps().forEach((links, i) => { for (const k of links) { at(i, k.l).out += k.value; at(i + 1, k.r).in += k.value; } });
    return t.map(m => new Map([...m].map(([k, v]) => [k, Math.max(v.in, v.out)])));
  });

  private place(nodes: FlowNode[], totals: Map<string, number>, side: Side, x: number): Placed[] {
    const list = nodes.filter(n => (totals.get(n.key) ?? 0) > 0);
    const sum = list.reduce((s, n) => s + totals.get(n.key)!, 0) || 1;
    // A side is only as tall as it needs: at most SIDE_PER a name, centred; one name is a short bar the ribbons fan out from.
    const n = Math.max(1, list.length), room0 = Math.min(this.H(), n * SIDE_PER + GAP * (n - 1));
    const min = Math.min(MIN_H, .55 * room0 / n);
    const room = room0 - GAP * (n - 1) - min * n;
    let y = (this.H() - room0) / 2;
    return list.map(o => { const h = min + room * totals.get(o.key)! / sum; const p = { ...o, y, h, side, x }; y += h + GAP; return p; });
  }
  private readonly placed = computed(() => this.cols().map((c, i) => this.place(c.nodes, this.totals()[i], c.side, c.x)));
  readonly nodes = computed(() => this.placed().flat());

  readonly ribbons = computed(() => {
    const sel = this.lit(), out: { key: string; l: string; r: string; ls: Side; rs: Side; live: boolean; opens: boolean; title: string; d: string; color: string;
      x1: number; x2: number; a0: number; a1: number; b0: number; b1: number }[] = [];
    this.steps().forEach((links, i) => {
      const A = new Map(this.placed()[i].map(n => [n.key, { ...n, o: 0 }])), B = new Map(this.placed()[i + 1].map(n => [n.key, { ...n, o: 0 }]));
      const ta = this.totals()[i], tb = this.totals()[i + 1];
      const ao = [...A.keys()], bo = [...B.keys()];
      const ok = links.filter(k => A.has(k.l) && B.has(k.r));
      // Where each ribbon sits inside its node: on the left in the order of the right nodes, on the right in the order of the left ones.
      const sa = new Map<FlowLink, number>(), sb = new Map<FlowLink, number>();
      for (const k of [...ok].sort((a, b) => bo.indexOf(a.r) - bo.indexOf(b.r))) { const a = A.get(k.l)!; sa.set(k, a.o); a.o += a.h * k.value / ta.get(k.l)!; }
      for (const k of [...ok].sort((a, b) => ao.indexOf(a.l) - ao.indexOf(b.l))) { const b = B.get(k.r)!; sb.set(k, b.o); b.o += b.h * k.value / tb.get(k.r)!; }
      const ls = this.cols()[i].side, rs = this.cols()[i + 1].side;
      for (const k of ok) {
        const a = A.get(k.l)!, b = B.get(k.r)!, x1 = a.x + NODE_W, x2 = b.x;
        const a0 = a.y + sa.get(k)!, a1 = a0 + a.h * k.value / ta.get(k.l)!, b0 = b.y + sb.get(k)!, b1 = b0 + b.h * k.value / tb.get(k.r)!;
        const live = !!sel && ((sel.side === ls && sel.key === k.l) || (sel.side === rs && sel.key === k.r));
        out.push({
          key: ls + k.l + '>' + rs + k.r, l: k.l, r: k.r, ls, rs, live, opens: !!this.ribbonTarget({ l: k.l, r: k.r, ls, rs }), title: k.title ?? `${a.label} → ${b.label}`,
          d: band(x1, a0, a1, x2, b0, b1), x1, x2, a0, a1, b0, b1,
          color: k.color ?? tone(Math.max(0, Math.min(1, k.tone ?? 0)))
        });
      }
    });
    return out;
  });

  /**
   * A ribbon pointed at that leaves a middle node is followed back to the left: where its money came in, as a thread exactly as
   * wide as this ribbon (the slice of the incoming band that lines up with it at the middle bar), not the middle node's whole band.
   */
  readonly trace = computed(() => {
    const h = this.hoverRib();
    if (!h) return null;
    const all = this.ribbons(), r = all.find(x => x.key === h);
    if (!r || r.ls !== 'm') return null;
    const paths: string[] = [], nodes = new Set<string>();
    for (const u of all) {
      if (u.rs !== 'm' || u.r !== r.l) continue;
      const t0 = Math.max(u.b0, r.a0), t1 = Math.min(u.b1, r.a1);
      if (t1 - t0 < .01) continue;
      const k = (u.a1 - u.a0) / (u.b1 - u.b0);
      paths.push(band(u.x1, u.a0 + (t0 - u.b0) * k, u.a0 + (t1 - u.b0) * k, u.x2, t0, t1));
      nodes.add(u.ls + u.l);
    }
    return paths.length ? { color: r.color, paths, nodes } : null;
  });

  /** Where a node's label starts: left of a left bar, right of the others. */
  tx(n: Placed): number { return n.side === 'l' ? n.x - 8 : n.x + NODE_W + 8; }
  nodePick(n: Placed): void { if (!n.passive) this.pick.emit({ side: n.side, key: n.key }); }
  /** What a ribbon opens: with a middle column the thing it flows into, else the one it comes from; whichever end is not passive
   *  when the other is (a company's own fan: its node is passive, so a ribbon opens the counterpart, on either side). Null: neither. */
  private ribbonTarget(r: { l: string; r: string; ls: Side; rs: Side }): FlowPick | null {
    const node = (s: Side, k: string) => this.nodes().find(n => n.side === s && n.key === k);
    const to = node(r.rs, r.r), from = node(r.ls, r.l);
    const toOk = !!to && !to.passive, fromOk = !!from && !from.passive;
    if (toOk && (this.middleNodes().length || !fromOk)) return { side: r.rs, key: r.r };
    return fromOk ? { side: r.ls, key: r.l } : null;
  }
  ribbonPick(r: { l: string; r: string; ls: Side; rs: Side }): void { const t = this.ribbonTarget(r); if (t) this.pick.emit(t); }

  isOn(side: string, key: string): boolean { const s = this.selected(); return !!s && s.side === side && s.key === key; }
  isLive(side: Side, key: string): boolean {
    const h = this.hoverRib();
    if (h) {
      const r = this.ribbons().find(x => x.key === h);
      return !!r && ((side === r.ls && key === r.l) || (side === r.rs && key === r.r) || !!this.trace()?.nodes.has(side + key));
    }
    const s = this.lit();
    if (!s) return false;
    if (s.side === side && s.key === key) return true;
    return this.ribbons().some(r => (r.ls === s.side && r.l === s.key && r.rs === side && r.r === key) || (r.rs === s.side && r.r === s.key && r.ls === side && r.l === key));
  }
}
