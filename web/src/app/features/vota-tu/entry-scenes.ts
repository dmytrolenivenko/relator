/*
 * The six openings of the game entry (plan docs/ToDo/plano-abertura-jogos.md §3.5): 3 · 2 · 1 in each game's own dress, then «Já!».
 * PURE: no imports; the shell passes plain data. Everything drawn here is aria-hidden (the shell adds one live line) and pure CSS after one render.
 * Hard rules: nothing ranks or hints. The only party colours are the parties the reader picked, all treated the same; Faz maioria has no pick, so its
 * seats are the site's greens and greys. A2 (D14): the two people are the plain grey account icon, no faces.
 */
export interface SceneIn {
  /** The picked candidacies, in the site's order (their colours come from the app's colorOf). */
  parties: { code: string; color: string }[];
  /** A dois: the two typed names ('' = the default «Pessoa 1» / «Pessoa 2»). */
  names?: [string, string];
}

export const BEAT = 520;
const GO = 3 * BEAT;
/** When the game starts, per game (ms after the opening begins). Every one is ≤ 2.4 s (§3.3). */
export const OPEN_MS: Record<string, number> = { mini: 2300, funil: 2400, cegas: 2300, cartas: 2300, claras: 2300, duo: 2400 };
/** With reduced motion the opening is a 300 ms «Já!» (§3.4). */
export const OPEN_MS_REDUCED = 300;

const esc = (s: string): string => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string));
const num = (n: number): string => (Math.round(n * 10) / 10).toString();
const USER = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="8" r="4.2"/><path d="M3.5 21c0-4.4 3.8-7.4 8.5-7.4s8.5 3 8.5 7.4Z"/></svg>';
const ja = (d: number): string => `<p class="ent-ja" style="--d:${d}ms">Já!</p>`;
const digits3 = (cls: string, y: number, x = 170): string => [3, 2, 1].map((d, i) => `<text class="${cls}" x="${x}" y="${y}" style="--d:${i * BEAT}ms">${d}</text>`).join('');

function mini(): string {
  const cards = [3, 2, 1].map((n, i) => `<i class="ent-fcard" style="--d:${i * BEAT}ms">${n}</i>`).join('');
  const deck = Array.from({ length: 10 }, (_, k) => `<i style="--k:${k};--r:${-40 + k * 8.9}deg">${k === 9 ? '<b><span>Sim</span><span>Não</span></b>' : ''}</i>`).join('');
  return `<div class="ent-mini">${cards}<div class="ent-deck">${deck}</div></div>${ja(GO + 300)}`;
}

function funil(i: SceneIn): string {
  const n = Math.max(1, i.parties.length), step = Math.min(70, Math.floor(280 / n)), cut = GO + n * step + 60;
  const balls = i.parties.map((p, k) => { const cx = 170 + (k - (n - 1) / 2) * Math.min(24, 300 / n), dy = 118 + (k % 3) * 6;
    return `<circle class="ent-fall" cx="${num(cx)}" cy="18" r="9" fill="${p.color}" style="--i:${k * 40}ms;--dx:${num(170 - cx)}px;--dy:${dy}px;--d:${GO + k * step}ms"/>`; }).join('');
  return `<svg class="ent-sc" viewBox="0 0 340 170" aria-hidden="true"><path d="M70 70H270L196 118V152H144V118Z" fill="#fff" stroke="var(--line-strong)" stroke-width="2" stroke-linejoin="round"/>${digits3('ent-dg', 58)}${balls}<line class="ent-cut" x1="58" y1="96" x2="282" y2="96" stroke="var(--red)" stroke-width="4" stroke-linecap="round" style="--d:${cut}ms"/></svg>${ja(cut + 80)}`;
}

function cegas(): string {
  const ys = Array.from({ length: 8 }, (_, k) => 14 + k * 17), lv: number[][] = [ys], xs = [26, 92, 158, 224];
  while (lv[lv.length - 1].length > 1) { const a = lv[lv.length - 1], b: number[] = []; for (let k = 0; k < a.length; k += 2) b.push((a[k] + a[k + 1]) / 2); lv.push(b); }
  let paths = '';
  lv.slice(0, -1).forEach((a, L) => a.forEach((y, k) => { const ny = lv[L + 1][k >> 1], x2 = L === 2 ? 252 : xs[L + 1] - 8;
    paths += `<path class="ent-br" d="M${xs[L] + 8} ${y}H${xs[L] + 33}V${num(ny)}H${x2}" fill="none" stroke="var(--line-strong)" stroke-width="2" stroke-linejoin="round" style="--d:${L * BEAT + 80}ms"/>`; }));
  const masks = ys.map((y, k) => `<g class="ent-pp" style="--d:${k * 40}ms"><circle cx="${xs[0]}" cy="${y}" r="8" fill="var(--rest)"/><text x="${xs[0]}" y="${y + 4}" font-size="12" font-weight="800" fill="#fff" text-anchor="middle">?</text></g>`).join('');
  const cy = lv[3][0];
  return `<svg class="ent-sc" viewBox="0 0 310 150" aria-hidden="true">${paths}${masks}${[3, 2, 1].map((d, k) => `<text class="ent-dg" x="276" y="${num(cy + 15)}" style="--d:${k * BEAT}ms">${d}</text>`).join('')}<g class="ent-champ" style="--d:${GO}ms"><circle cx="276" cy="${num(cy)}" r="20" fill="#fff" stroke="var(--ink)" stroke-width="2" stroke-dasharray="5 4"/><text x="276" y="${num(cy + 7)}" font-size="20" font-weight="800" fill="var(--ink)" text-anchor="middle">?</text></g></svg>${ja(GO + 200)}`;
}

/** Faz maioria: the chamber fills a third per beat, in neutral green; the dashed line at 116 on «Já!». Pure geometry, 4 rings of 12 / 16 / 20 / 24 seats. */
function cartas(): string {
  const seats: { a: number; x: number; y: number }[] = [];
  ([[46, 12], [62, 16], [78, 20], [94, 24]] as const).forEach(([r, n]) => { for (let k = 0; k < n; k++) { const a = Math.PI - (k / (n - 1)) * Math.PI; seats.push({ a, x: 150 + r * Math.cos(a), y: 128 - r * Math.sin(a) }); } });
  seats.sort((p, q) => q.a - p.a);
  const third = seats.length / 3;
  const dots = seats.map((s, k) => `<circle class="ent-seat" cx="${num(s.x)}" cy="${num(s.y)}" r="4.6" fill="var(--green-2)" style="--d:${Math.floor(k / third) * BEAT + (k % third) * 14}ms"/>`).join('');
  return `<svg class="ent-sc" viewBox="0 0 300 150" aria-hidden="true">${dots}${digits3('ent-dg', 122, 150)}<line class="ent-seat" x1="150" y1="22" x2="150" y2="132" stroke="var(--ink)" stroke-width="1.5" stroke-dasharray="3 3" style="--d:${GO}ms"/><text class="ent-seat" x="150" y="148" font-size="13" font-weight="800" fill="var(--ink)" text-anchor="middle" style="--d:${GO + 120}ms">116</text></svg>${ja(GO + 220)}`;
}

function claras(): string {
  return `<div class="ent-stamps">${([['DIZ', 3], ['PROPÕE', 2], ['VOTA', 1]] as const).map(([w, n], k) => `<span class="ent-stamp" style="--d:${k * BEAT}ms"><b>${w}</b><small>${n}</small></span>`).join('')}</div>${ja(GO)}`;
}

function duo(i: SceneIn): string {
  const [a, b] = i.names ?? ['', ''];
  return `<div class="ent-duo"><div class="ent-cdn">${[3, 2, 1].map((n, k) => `<span style="--d:${k * BEAT}ms">${n}</span>`).join('')}</div><span class="ent-ph" style="--d:${GO}ms"></span><div class="ent-pair"><span class="ent-fa l">${USER}</span><span class="ent-fa r">${USER}</span></div><div class="ent-nms" style="--d:${GO + 100}ms"><span>${esc(a || 'Pessoa 1')}</span><span>${esc(b || 'Pessoa 2')}</span></div></div>${ja(GO + 150)}`;
}

/** The opening's markup for a game (inside the stage); reduced motion draws only «Já!». */
export function opening(game: string, i: SceneIn, reduced = false): string {
  if (reduced) return '<p class="ent-ja ent-ja-solo">Já!</p>';
  switch (game) {
    case 'mini': return mini();
    case 'funil': return funil(i);
    case 'cegas': return cegas();
    case 'cartas': return cartas();
    case 'claras': return claras();
    case 'duo': return duo(i);
    default: return `<p class="ent-ja ent-ja-solo">Já!</p>`;
  }
}
