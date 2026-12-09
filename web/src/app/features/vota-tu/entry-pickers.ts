/*
 * The pickers of the game entry (plan docs/ToDo/plano-abertura-jogos.md §3.2, §4.1). PURE: no imports, plain data in, HTML strings out.
 * A picker is the game's own way of drawing «Com quem jogas?», «O que queres mudar?» and the three slots. It never holds state: the shell
 * (vota-tu-entry.ts) reads and writes `fieldPicked` / `TEMA` and passes the result in as a `PickIn`.
 * F2 has the plain default (today's chips and tiles); F4–F7 add one entry per game under its id.
 * Every item is a real <button> with `aria-pressed`; party colours come in as data (the app's S.colorOf), never typed here.
 */
export interface PartyIn { code: string; name: string; color: string; /** Seats in the 2025 chamber (S.SEATS; AD = PSD + CDS-PP). */ seats?: number; on: boolean; /** The reason this candidacy cannot play here (Dizem e fazem?: the JPP). */ locked?: string }
export interface TileIn { key: string; label: string; /** The tile's line icon (entry-icons `iconSvg`), already built markup. */ icon?: string; n: number; /** Tap position, 0-based; -1 = not picked. */ k: number; disabled: boolean }
export interface SlotIn { /** The picked theme's label, or null for an empty slot. */ label: string | null }
export interface PickIn {
  min: number;
  /** «Todos» is on. */
  all: boolean;
  parties: PartyIn[];
  /** The themes' mode: the areas of the Parliament (true) or the life cards (false). */
  byTheme: boolean;
  /** Up to this many themes (3). */
  max: number;
  /** A game that can start with no theme (then every theme plays). */
  optional: boolean;
  unit: [string, string];
  tiles: TileIn[];
  /** How many candidacies are in (the count under the picker). */
  count: number;
}
/** What just went in, for a landing animation (never on a deselect, §3.2 rule 8). */
export interface Fresh { party?: string | null; theme?: string | null; all?: boolean }
export interface Picker {
  /** Patches the picker's own parts in place after a tap (the funnel's balls and count, the tapes). */
  paint?(root: ParentNode, i: PickIn, fresh: Fresh): void;
  party(i: PickIn): string;
  /** `slots` = the three slots' markup (`slots()`), drawn between the mode switch and the tiles. */
  theme(i: PickIn, slots: string): string;
  /** The three slots; `fresh` = the key of the theme that has just gone in (only that slot gets the landing class). */
  slots(i: PickIn, fresh?: string | null): string;
}

import { seatSpots } from './hemicycle';

export const esc = (s: string): string => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string));
const SLOT_LABEL = ['O mais importante', 'Opcional', 'Opcional'];

/** «Todos os N» as a switch (on = everyone). */
const allSwitch = (act: string, on: boolean, label: string): string =>
  `<button type="button" class="ent-all" data-act="${act}" aria-pressed="${on}"><span class="ent-tg" aria-hidden="true"></span>${esc(label)}</button>`;

const modeSwitch = (byTheme: boolean): string => `<div class="ent-mode" role="group" aria-label="Que temas">`
  + `<button type="button" data-act="en-mode" data-arg="life" aria-pressed="${!byTheme}">A tua vida</button>`
  + `<button type="button" data-act="en-mode" data-arg="std" aria-pressed="${byTheme}">Temas do Parlamento</button></div>`;

/** Today's look: the party chips and the theme tiles of the old entry, with the new switch and slots. */
const PLAIN: Picker = {
  party: i => allSwitch('en-all', i.all, `Todos os ${i.parties.filter(p => !p.locked).length}`)
    + `<div class="choice ent-chips" role="group" aria-label="Com quem jogas">${i.parties.map(p => p.locked
      ? `<button type="button" disabled data-p="${esc(p.code)}" aria-pressed="false" aria-label="${esc(p.name)}: ${esc(p.locked)}"><i style="background:${p.color};border-radius:50%"></i>${esc(p.code)}</button>`
      : `<button type="button" class="${p.on ? 'on' : ''}" data-act="en-p" data-arg="${esc(p.code)}" data-p="${esc(p.code)}" aria-pressed="${p.on}" aria-label="${esc(p.name)}"><i style="background:${p.color};border-radius:50%"></i>${esc(p.code)}</button>`).join('')}</div>`
    + `<p class="ent-n small muted"><b data-count>${i.count}</b> ${i.count === 1 ? 'candidatura em jogo' : 'candidaturas em jogo'}</p>`,
  theme: (i, slots) => `${modeSwitch(i.byTheme)}${i.optional ? allSwitch('en-tall', !i.tiles.some(t => t.k >= 0), 'Todos os temas') : ''}${slots}`
    + `<div class="tiles ent-tiles${i.byTheme ? '' : ' vida'}" role="group" aria-label="Temas">${i.tiles.map(t =>
      `<button type="button" class="tile ent-tile${t.n ? '' : ' zero'}" data-act="en-t" data-arg="${esc(t.key)}" data-t="${esc(t.key)}" aria-pressed="${t.k >= 0}" aria-label="${esc(t.label)}, ${t.n} ${t.n === 1 ? i.unit[0] : i.unit[1]}" ${t.disabled ? 'disabled' : ''}>`
      + `<span class="tname"><em class="tnum" ${t.k >= 0 ? '' : 'hidden'}>${t.k >= 0 ? t.k + 1 : ''}</em>${esc(t.label)}</span><small class="n" aria-hidden="true">${t.n}</small></button>`).join('')}</div>`
    + (i.tiles.some(t => !t.n) ? `<p class="small muted">Os temas com 0 estão desligados: não têm ${i.unit[1]} neste jogo.</p>` : ''),
  slots: (i, fresh) => {
    const picked = i.tiles.filter(t => t.k >= 0).sort((a, b) => a.k - b.k);
    return `<div class="ent-slots" data-slots role="list" aria-label="A ordem dos teus temas">${[0, 1, 2].map(n => { const t = picked[n];
      return t ? `<div class="ent-sl f${fresh === t.key ? ' new' : ''}" role="listitem"><span class="k">${n + 1}</span><span>${esc(t.label)}</span></div>`
        : `<div class="ent-sl" role="listitem"><span class="k">${n + 1}</span><span>${SLOT_LABEL[n]}</span></div>`; }).join('')}</div>`;
  }
};

/* ===== Linhas vermelhas (B): O funil + Fitas. Spec: plan §3.2 «B», prototype round 3 option B with the glass of funil-vidro-2026-12-09-2.html F. ===== */
/** The glass: ONE closed path, stroked 8 px, centre line. Recompute FSLOT's clearances if it changes (plan §3.2). */
const FCONE = 'M28 116H312Q324 116 315.8 124.8L211 238Q196 254 196 272V306Q196 316 186 316H154Q144 316 144 306V272Q144 254 129 238L24.2 124.8Q16 116 28 116Z';
/** The pile, bottom first, centre first: rows of 1 · 3 · 5 balls 42 px apart, inside the inner face of the glass. */
const FSLOT: readonly (readonly [number, number])[] = [[0, 240], [0, 198], [-42, 198], [42, 198], [0, 156], [-42, 156], [42, 156], [-84, 156], [84, 156]];
const FROW = (k: number): number => k < 1 ? 0 : k < 4 ? 1 : 2;
const fnPos = (i: number): [number, number] => i < 5 ? [(i - 2) * 56, 0] : [(i - 6.5) * 56, 52];
/** party → slot. Stable: a ball already inside keeps its place when another comes in, so nothing slides across the funnel. */
const FS = new Map<string, number>();
function fSync(on: ReadonlySet<string>, order: readonly string[]): void {
  for (const c of [...FS.keys()]) if (!on.has(c)) FS.delete(c);
  const at = new Map<number, string>(); FS.forEach((k, c) => at.set(k, c));
  for (let moved = true; moved;) {
    moved = false;
    for (let k = 0; k < FSLOT.length; k++) {
      if (at.has(k)) continue;
      const up = FSLOT.map((_, j) => j).filter(j => FROW(j) === FROW(k) + 1 && at.has(j) && Math.abs(FSLOT[j][0] - FSLOT[k][0]) <= 42)
        .sort((p, q) => Math.abs(FSLOT[p][0] - FSLOT[k][0]) - Math.abs(FSLOT[q][0] - FSLOT[k][0]));
      if (up.length) { const j = up[0], c = at.get(j) as string; at.set(k, c); FS.set(c, k); at.delete(j); moved = true; }
    }
  }
  for (const c of order) if (on.has(c) && !FS.has(c)) { let k = 0; while (at.has(k)) k++; if (k < FSLOT.length) { FS.set(c, k); at.set(k, c); } }
}
const fSlot = (c: string): [number, number] => { const k = FS.get(c) ?? 0; return [FSLOT[k][0], FSLOT[k][1] - 28]; };
const onSet = (i: PickIn): Set<string> => new Set(i.parties.filter(p => p.on).map(p => p.code));
const fnCount = (i: PickIn): string => `<b>${i.count}</b> <span>no funil</span>`;
const GLASS = '<linearGradient id="fgb" gradientUnits="userSpaceOnUse" x1="0" y1="100" x2="0" y2="320">' + ([[.064, .24], [.227, .10], [.409, .035], [.573, .06], [.691, .20], [.873, .11], [.973, .20]] as const).map(([o, a]) => `<stop offset="${o}" stop-color="#7EA899" stop-opacity="${a}"/>`).join('') + '</linearGradient>';
const TAPE_ROT = [-3, 2, -1.5, 3, -2, 1.5, -2.5, 2];

const FUNIL: Picker = {
  party(i) {
    fSync(onSet(i), i.parties.map(p => p.code));
    const balls = i.parties.map((p, n) => { const [x, y] = fnPos(n), [ix, iy] = fSlot(p.code);
      return `<button type="button" class="ent-fd${p.on ? ' on' : ''}" data-act="en-p" data-arg="${esc(p.code)}" data-p="${esc(p.code)}" aria-pressed="${p.on}" aria-label="${esc(p.name)}" style="--i:${n};--c:${p.color};--ox:${x}px;--oy:${y}px;--ix:${ix}px;--iy:${iy}px"><span class="d">${esc(p.code)}</span></button>`; }).join('');
    return allSwitch('en-all', i.all, `Todos os ${i.parties.length}`)
      + `<p class="ent-hint">Toca nos partidos que queres pôr no funil. Toca num que está lá dentro para o tirar.</p>`
      + `<div class="ent-fn" data-fn><svg viewBox="0 0 340 352" aria-hidden="true"><defs>${GLASS}</defs><path d="${FCONE}" fill="none" stroke="url(#fgb)" stroke-width="8" stroke-linejoin="round" stroke-linecap="round"/></svg>${balls}<div class="ent-fcnt" data-fcnt>${fnCount(i)}</div></div>`;
  },
  paint(root, i, fresh) {
    fSync(onSet(i), i.parties.map(p => p.code));
    root.querySelectorAll<HTMLElement>('.ent-fd').forEach(el => { const [x, y] = fSlot(el.dataset['p'] as string); el.style.setProperty('--ix', x + 'px'); el.style.setProperty('--iy', y + 'px'); });
    const c = root.querySelector('[data-fcnt]'); if (c) c.innerHTML = fnCount(i);
    const fn = root.querySelector('[data-fn]'); if (fn) fn.classList.toggle('all', !!fresh.all);
    if (fresh.party) { const el = root.querySelector<HTMLElement>(`.ent-fd[data-p="${fresh.party}"]`); if (el) { el.classList.remove('hop'); void el.offsetWidth; el.classList.add('hop'); } }
    if (fresh.theme) { const el = root.querySelector<HTMLElement>(`.ent-tp[data-t="${fresh.theme}"]`); if (el) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); } }
  },
  theme: (i, slots) => `${modeSwitch(i.byTheme)}${slots}<div class="ent-tpl" role="group" aria-label="Temas">${i.tiles.map((t, n) =>
    `<span class="ent-tpw" style="--r:${TAPE_ROT[n % TAPE_ROT.length]}deg"><button type="button" class="ent-tp" data-act="en-t" data-arg="${esc(t.key)}" data-t="${esc(t.key)}" aria-pressed="${t.k >= 0}" aria-label="${esc(t.label)}, ${t.n} ${t.n === 1 ? i.unit[0] : i.unit[1]}" ${t.disabled ? 'disabled' : ''}>`
    + `<span class="ic">${t.icon ?? ''}</span><span class="nm">${esc(t.label)}<small>${t.n} ${t.n === 1 ? i.unit[0] : i.unit[1]}</small></span><em class="tnum" ${t.k >= 0 ? '' : 'hidden'}>${t.k >= 0 ? t.k + 1 : ''}</em></button></span>`).join('')}</div>`,
  slots: (i, fresh) => {
    const picked = i.tiles.filter(t => t.k >= 0).sort((a, b) => a.k - b.k);
    return `<div class="ent-ts" data-slots role="list" aria-label="A ordem dos teus temas"><svg viewBox="0 0 340 150" preserveAspectRatio="none" aria-hidden="true"><ellipse cx="170" cy="75" rx="166" ry="68" fill="var(--band)"/><ellipse cx="170" cy="80" rx="134" ry="48" fill="var(--band-2)"/></svg>${[0, 1, 2].map(n => { const t = picked[n];
      return t ? `<div class="ent-tbw f${fresh === t.key ? ' new' : ''}" role="listitem"><div class="ent-tb"><span class="k">${n + 1}</span><span class="ic">${t.icon ?? ''}</span><span>${esc(t.label)}</span></div></div>`
        : `<div class="ent-tbw" role="listitem"><div class="ent-tb"><span class="k">${n + 1}</span><span>${SLOT_LABEL[n]}</span></div></div>`; }).join('')}</div>`;
  }
};

/* ===== Rápido e simples (A): Hemiciclo + Cartões da vida. Spec: plan §3.2 «A». The real seat geometry of hemicycle.ts, a wedge per candidacy. ===== */
const hemiTotal = (i: PickIn): number => i.parties.reduce((t, p) => t + (p.seats ?? 0), 0);
const hemiCentre = (i: PickIn): string => { const on = i.parties.filter(p => p.on).reduce((t, p) => t + (p.seats ?? 0), 0);
  return `<tspan class="hn" x="260" dy="0">${i.all ? hemiTotal(i) : on}</tspan><tspan class="hl" x="260" dy="22">${i.all ? 'deputados · jogam todos' : i.count ? 'deputados em jogo' : 'toca num partido'}</tspan>`; };
const cardTiles = (i: PickIn, cls: string, inner: (t: TileIn) => string, style?: (t: TileIn, n: number) => string): string =>
  i.tiles.map((t, n) => `<button type="button" class="${cls}" data-act="en-t" data-arg="${esc(t.key)}" data-t="${esc(t.key)}" aria-pressed="${t.k >= 0}" aria-label="${esc(t.label)}, ${t.n} ${t.n === 1 ? i.unit[0] : i.unit[1]}" ${t.disabled ? 'disabled' : ''}${style ? ` style="${style(t, n)}"` : ''}>`
    + `<em class="tnum" ${t.k >= 0 ? '' : 'hidden'}>${t.k >= 0 ? t.k + 1 : ''}</em>${inner(t)}</button>`).join('');
const iconSlots = (i: PickIn, fresh?: string | null): string => {
  const picked = i.tiles.filter(t => t.k >= 0).sort((a, b) => a.k - b.k);
  return `<div class="ent-slots" data-slots role="list" aria-label="A ordem dos teus temas">${[0, 1, 2].map(n => { const t = picked[n];
    return t ? `<div class="ent-sl f${fresh === t.key ? ' new' : ''}" role="listitem"><span class="k">${n + 1}</span><span class="ic">${t.icon ?? ''}</span><span>${esc(t.label)}</span></div>`
      : `<div class="ent-sl" role="listitem"><span class="k">${n + 1}</span><span>${SLOT_LABEL[n]}</span></div>`; }).join('')}</div>`;
};
const HEMI: Picker = {
  party(i) {
    const spots = seatSpots(hemiTotal(i)); let at = 0;
    const wedges = i.parties.map(p => { const mine = spots.slice(at, at += p.seats ?? 0);
      return `<g class="ent-pg${p.on ? ' on' : ''}" data-act="en-p" data-arg="${esc(p.code)}" data-p="${esc(p.code)}" style="--c:${p.color}" aria-hidden="true">${mine.map((s, k) => `<circle cx="${s.x.toFixed(1)}" cy="${s.y.toFixed(1)}" r="7.5" style="transition-delay:${Math.min(k * 4, 320)}ms"/>`).join('')}</g>`; }).join('');
    return allSwitch('en-all', i.all, `Todos os ${i.parties.length}`)
      + `<div class="ent-hemi"><svg viewBox="0 0 520 282" role="img" aria-label="Hemiciclo com ${hemiTotal(i)} lugares: um bloco por candidatura">${wedges}<text data-hc x="260" y="232" text-anchor="middle">${hemiCentre(i)}</text></svg>`
      + `<div class="ent-legend" role="group" aria-label="Com quem jogas">${i.parties.map(p => `<button type="button" class="ent-lg${p.on ? ' on' : ''}" data-act="en-p" data-arg="${esc(p.code)}" data-p="${esc(p.code)}" aria-pressed="${p.on}" aria-label="${esc(p.name)}, ${p.seats ?? 0} deputados" style="--c:${p.color}"><i></i>${esc(p.code)}<small>${p.seats ?? 0}</small></button>`).join('')}</div></div>`;
  },
  paint(root, i) { const hc = root.querySelector('[data-hc]'); if (hc) hc.innerHTML = hemiCentre(i); },
  theme: (i, slots) => `${modeSwitch(i.byTheme)}${slots}<div class="ent-tl" role="group" aria-label="Temas">${cardTiles(i, 'ent-tc', t => `<span class="ic">${t.icon ?? ''}</span><span class="nm">${esc(t.label)}</span><small>${t.n} ${t.n === 1 ? i.unit[0] : i.unit[1]}</small>`)}</div>`,
  slots: iconSlots
};

/* ===== Faz maioria (D): Cartas na mão on the dark felt, a true circular fan. No party step (a majority counts seats). ===== */
const FAN_R = 420, FAN_STEP = 8.5, FAN_MAX = 8;
const CARTAS: Picker = {
  party: () => '',
  theme(i, slots) {
    const n = i.tiles.length, fan = n <= FAN_MAX;
    const cards = cardTiles(i, 'ent-ag', t => `<span class="ic">${t.icon ?? ''}</span><span>${esc(t.label)}</span><small>${t.n} ${t.n === 1 ? i.unit[0] : i.unit[1]}</small>`,
      (_t, k) => { const a = (k - (n - 1) / 2) * FAN_STEP, rad = a * Math.PI / 180;
        return fan ? `--r:${a.toFixed(1)}deg;--x:${Math.round(FAN_R * Math.sin(rad))}px;--arc:${Math.round(FAN_R * (1 - Math.cos(rad)))}px;z-index:${k}` : `z-index:${k}`; });
    return `${modeSwitch(i.byTheme)}${i.optional ? allSwitch('en-tall', !i.tiles.some(t => t.k >= 0), 'Todos os temas') : ''}<div class="ent-felt">${slots}<div class="ent-hand${fan ? '' : ' wrap'}" role="group" aria-label="Temas">${cards}</div></div>`;
  },
  slots: iconSlots
};

/* ===== Às cegas (C): «Tapado na cor» discs + Envelopes. Dizem e fazem? (E): «Capa lisa» shelf + Carimbos. Spec: plan §3.2 «C» and «E». ===== */
const HEART = '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M12 20s-8-4.6-8-10.2A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.8C20 15.4 12 20 12 20Z"/></svg>';
const TICK_B = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7"/></svg>';
const disc = (extra: string): string => `<span class="dc"><svg viewBox="0 0 60 60" aria-hidden="true"><circle class="ring" cx="30" cy="30" r="28.5"/><circle class="core" cx="30" cy="30" r="28"/>${extra}</svg>`;
const MASKS: Picker = {
  party: i => allSwitch('en-all', i.all, `Todos os ${i.parties.length}`)
    + `<p class="ent-hint">Quem fica tapado joga às cegas.</p><div class="ent-grid9" role="group" aria-label="Com quem jogas">${i.parties.map(p =>
      `<button type="button" class="ent-pp${p.on ? ' on' : ''}" data-act="en-p" data-arg="${esc(p.code)}" data-p="${esc(p.code)}" aria-pressed="${p.on}" aria-label="${esc(p.name)}" style="--c:${p.color}">${disc('<text class="q" x="30" y="37.5" text-anchor="middle">?</text>')}</span><b>${esc(p.code)}</b><small>${p.seats ?? 0} dep.</small></button>`).join('')}</div>`,
  paint(root, _i, fresh) { if (fresh.party) { const el = root.querySelector<HTMLElement>(`.ent-pp[data-p="${fresh.party}"]`); if (el) { el.classList.remove('hop'); void el.offsetWidth; el.classList.add('hop'); } }
  },
  theme: (i, slots) => `${modeSwitch(i.byTheme)}${i.optional ? allSwitch('en-tall', !i.tiles.some(t => t.k >= 0), 'Todos os temas') : ''}${slots}<div class="ent-evg" role="group" aria-label="Temas">${i.tiles.map(t =>
    `<button type="button" class="ent-ev" data-act="en-t" data-arg="${esc(t.key)}" data-t="${esc(t.key)}" aria-pressed="${t.k >= 0}" aria-label="${esc(t.label)}, ${t.n} ${t.n === 1 ? i.unit[0] : i.unit[1]}" ${t.disabled ? 'disabled' : ''}>`
    + `<span class="env"><span class="lt"></span><span class="bdy"><span class="ic">${t.icon ?? ''}</span>${esc(t.label)}<small>${t.n} ${t.n === 1 ? i.unit[0] : i.unit[1]}</small></span><span class="fl"></span><span class="seal">${t.k >= 0 ? t.k + 1 : ''}</span></span></button>`).join('')}</div>`,
  slots: (i, fresh) => { const picked = i.tiles.filter(t => t.k >= 0).sort((a, b) => a.k - b.k);
    return `<div class="ent-esl" data-slots role="list" aria-label="A ordem dos teus temas">${[0, 1, 2].map(n => { const t = picked[n];
      return t ? `<div class="ent-es f${fresh === t.key ? ' new' : ''}" role="listitem"><span class="k">${n + 1}</span><span>${esc(t.label)}</span></div>` : `<div class="ent-es" role="listitem"><span class="k">${n + 1}</span><span>${SLOT_LABEL[n]}</span></div>`; }).join('')}</div>`; }
};
/** Às cegas' own step «Favorito»: the same discs, optional, a heart on the chosen one. Its taps are the game's (`fav`). */
export function favPane(parties: readonly PartyIn[], fav: string | null): string {
  return `<h2 class="ent-s" tabindex="-1">De que partido gostas mais?</h2><p class="ent-hint">Opcional. No fim vês se as ideias que escolheste eram dele.</p><div class="ent-grid9 ent-fav" role="group" aria-label="O teu partido preferido">${parties.map(p =>
    `<button type="button" class="ent-pp ent-fvp" data-act="fav" data-arg="${esc(p.code)}" aria-pressed="${fav === p.code}" aria-label="${esc(p.name)}" style="--c:${p.color}">${disc('')}<span class="hrt">${HEART}</span></span><b>${esc(p.code)}</b></button>`).join('')}</div>`;
}

const STAMP_ROT = [-3, 1.5, -1.5];
const shelfRow = (i: PickIn, from: number, to: number): string => `<div class="ent-sr">${i.parties.slice(from, to).map(p => p.locked
  ? `<div class="ent-cell lock"><button type="button" class="ent-empty" disabled aria-pressed="false" aria-label="${esc(p.name)}: sem programa nacional">${esc(p.code)}</button><span class="nop">sem programa nacional</span></div>`
  : `<div class="ent-cell"><button type="button" class="ent-bk${p.on ? ' on' : ''}" data-act="en-p" data-arg="${esc(p.code)}" data-p="${esc(p.code)}" aria-pressed="${p.on}" aria-label="${esc(p.name)}: programa eleitoral 2025" style="--c:${p.color}">${esc(p.code)}<span class="tk">${TICK_B}</span></button></div>`).join('')}</div>`;
const STAMPS: Picker = {
  party: i => allSwitch('en-all', i.all, `Todos os ${i.parties.filter(p => !p.locked).length}`)
    + `<p class="ent-hint">Os livros que tiras da estante entram no jogo.</p><div class="ent-shelf">${shelfRow(i, 0, 5)}${shelfRow(i, 5, i.parties.length)}</div>`,
  theme: (i, slots) => `${modeSwitch(i.byTheme)}${slots}<div class="ent-desk"><div class="ent-stl" role="group" aria-label="Temas">${i.tiles.map(t =>
    `<button type="button" class="ent-stp" data-act="en-t" data-arg="${esc(t.key)}" data-t="${esc(t.key)}" aria-pressed="${t.k >= 0}" aria-label="${esc(t.label)}, ${t.n} ${t.n === 1 ? i.unit[0] : i.unit[1]}" ${t.disabled ? 'disabled' : ''}>`
    + `<em class="tnum" ${t.k >= 0 ? '' : 'hidden'}>${t.k >= 0 ? t.k + 1 : ''}</em><span class="tool"><span class="kn"></span><span class="ne"></span></span><span class="base"><span class="ic">${t.icon ?? ''}</span>${esc(t.label)}<small>${t.n} ${t.n === 1 ? i.unit[0] : i.unit[1]}</small></span></button>`).join('')}</div></div>`,
  slots: (i, fresh) => { const picked = i.tiles.filter(t => t.k >= 0).sort((a, b) => a.k - b.k);
    return `<div class="ent-sheet" data-slots role="list" aria-label="A ordem dos teus temas">${[0, 1, 2].map(n => { const t = picked[n];
      return `<div class="ent-sr2" role="listitem"><span class="k">${n + 1}</span>${t ? `<span class="imp${fresh === t.key ? ' new' : ''}" style="--r:${STAMP_ROT[n]}deg"><span class="ic">${t.icon ?? ''}</span>${esc(t.label)}</span>` : `<span>${SLOT_LABEL[n]}</span>`}</div>`; }).join('')}</div>`; }
};

/* ===== A dois (F): «Discos» on one line between two people + Balões. Spec: plan §3.2 «F». The people are the plain account icon, no face. ===== */
const USER = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="8" r="4.2"/><path d="M3.5 21c0-4.4 3.8-7.4 8.5-7.4s8.5 3 8.5 7.4Z"/></svg>';
const person = (cls: string, name: string): string => `<div class="ent-per ${cls}"><span class="av">${USER}</span><span>${esc(name)}</span></div>`;
const duoCount = (i: PickIn): string => `<b class="n" data-count>${i.count}</b>${i.count === 1 ? 'partido em jogo' : 'partidos em jogo'}`;
/** A dois' own step «Nomes»: the two inputs keep the focus (the engine sends each keystroke to the game, which does not redraw). */
export function namesPane(n1: string, n2: string): string {
  const f = (k: 1 | 2, v: string): string => `<label><span class="ent-pgl"><span class="av">${USER}</span></span><input type="text" data-act-input="dm-n${k}" placeholder="Pessoa ${k}" value="${esc(v)}" maxlength="12" autocomplete="off" enterkeyhint="done" aria-label="Nome de quem joga em ${k}.º"></label>`;
  return `<h2 class="ent-s" tabindex="-1">Quem joga?</h2><p class="ent-hint">Os nomes ficam neste ecrã e não são guardados.</p><div class="ent-duo-in">${f(1, n1)}${f(2, n2)}</div>`;
}
const BUBBLE = (i: PickIn, n: number): string => `--bd:${(n * 0.7).toFixed(1)}s`;
const DUO: Picker = {
  party: i => allSwitch('en-all', i.all, `Todos os ${i.parties.length}`)
    + `<p class="ent-hint">Põe de pé quem quer jogar.</p><div class="ent-dl">${person('a', 'Pessoa 1')}<div class="ent-row" role="group" aria-label="Com quem jogam">${i.parties.map(p =>
      `<button type="button" class="ent-pd${p.on ? ' on' : ''}" data-act="en-p" data-arg="${esc(p.code)}" data-p="${esc(p.code)}" aria-pressed="${p.on}" aria-label="${esc(p.name)}" style="--c:${p.color}"><span class="dk">${esc(p.code)}</span></button>`).join('')}</div>${person('b', 'Pessoa 2')}</div>`
    + `<p class="ent-foot"><span class="cnt">${duoCount(i)}</span></p>`,
  paint(root, i, fresh) {
    const c = root.querySelector('.ent-foot .cnt'); if (c) c.innerHTML = duoCount(i);
    if (fresh.party) { const el = root.querySelector<HTMLElement>(`.ent-pd[data-p="${fresh.party}"]`); if (el) { el.classList.remove('hop'); void el.offsetWidth; el.classList.add('hop'); } }
  },
  theme: (i, slots) => `${modeSwitch(i.byTheme)}${slots}<div class="ent-bbs" role="group" aria-label="Temas">${i.tiles.map((t, n) =>
    `<button type="button" class="ent-bb" data-act="en-t" data-arg="${esc(t.key)}" data-t="${esc(t.key)}" aria-pressed="${t.k >= 0}" aria-label="${esc(t.label)}, ${t.n} ${t.n === 1 ? i.unit[0] : i.unit[1]}" ${t.disabled ? 'disabled' : ''} style="${BUBBLE(i, n)}">`
    + `<em class="tnum" ${t.k >= 0 ? '' : 'hidden'}>${t.k >= 0 ? t.k + 1 : ''}</em><span class="fl2"><span class="ic">${t.icon ?? ''}</span><span>${esc(t.label)}<small>${t.n} ${t.n === 1 ? i.unit[0] : i.unit[1]}</small></span></span></button>`).join('')}</div>`,
  slots: (i, fresh) => { const picked = i.tiles.filter(t => t.k >= 0).sort((a, b) => a.k - b.k);
    return `<div class="ent-bsl" data-slots role="list" aria-label="A ordem dos teus temas"><span class="ft a"><span class="av">${USER}</span></span><div class="mid"><small>falamos de…</small>${[0, 1, 2].map(n => { const t = picked[n];
      return t ? `<div class="bx f${fresh === t.key ? ' new' : ''}" role="listitem"><span class="k">${n + 1}</span><span>${esc(t.label)}</span></div>` : `<div class="bx" role="listitem"><span class="k">${n + 1}</span><span>${SLOT_LABEL[n]}</span></div>`; }).join('')}</div><span class="ft b"><span class="av">${USER}</span></span></div>`; }
};

/** One entry per game id; `default` is the plain one for any game that has none. */
export const PICKERS: Record<string, Picker> = { default: PLAIN, funil: FUNIL, mini: HEMI, cartas: CARTAS, cegas: MASKS, claras: STAMPS, duo: DUO };
export const pickerOf = (game: string): Picker => PICKERS[game] ?? PICKERS['default'];
