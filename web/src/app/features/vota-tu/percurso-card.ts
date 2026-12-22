/*
 * The share picture of «O teu percurso» (plan §9.7): the map with the reader in the middle and the three candidacies that stayed, named.
 * 1080 × 1350, in the family of the seat card (seat-card.ts: cream, ink, muted, the site font, the link in green). Never the answers,
 * never the crossed lines, never a score of a candidacy that did not stay. Drawn on a canvas; nothing leaves the browser until the reader shares it.
 */
export interface PercursoCardData {
  /** Every candidacy on the map: its place (angle in degrees, closeness 0..1 where 1 is the closest), whether it stayed, and its colour. */
  dots: { code: string; angle: number; near: number; stayed: boolean; color: string; thin?: boolean }[];
  /** The result sentence, one line (already plain text), e.g. «Fico entre PAN e L». */
  headline: string;
  /** One honest line under it (final round: Mika, Pedro): what the result stands on. */
  sub?: string;
  /** How firm (§13 item 4): how many parts of the game point to the result, of how many measured. Drawn as dots, no words. */
  firm?: { on: number; of: number };
}

const W = 1080, H = 1350, X = 96, BG = '#FFF7DD', INK = '#1C2621', MUTED = '#56625B', GREEN = '#046A38', GREY = '#C2C8C4', RING = '#E7ECE8';
const FONT = `'Schibsted Grotesk', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`;

/** The dot's centre on the card for a closeness 0..1: the closest never sits on top of the reader (same spread as the in-game map: 19..46 %). */
export function dotPoint(cx: number, cy: number, size: number, angleDeg: number, near: number): { x: number; y: number } {
  const r = (19 + (1 - Math.max(0, Math.min(1, near))) * 27) / 100 * size, a = angleDeg * Math.PI / 180;
  return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
}

function ponto(g: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string, glad: boolean): void {
  g.fillStyle = fill; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  g.fillStyle = INK;
  for (const d of [-1, 1]) { g.beginPath(); g.ellipse(x + d * r * .3, y - r * .1, r * .09, r * .12, 0, 0, Math.PI * 2); g.fill(); }
  g.strokeStyle = INK; g.lineWidth = Math.max(2, r * .07); g.lineCap = 'round'; g.beginPath();
  if (glad) { g.moveTo(x - r * .26, y + r * .2); g.quadraticCurveTo(x, y + r * .5, x + r * .26, y + r * .2); } else { g.moveTo(x - r * .2, y + r * .26); g.quadraticCurveTo(x, y + r * .36, x + r * .2, y + r * .26); }
  g.stroke();
}

export function drawPercursoCard(data: PercursoCardData): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  const font = (w: number, px: number) => { g.font = `${w} ${px}px ${FONT}`; };
  const text = (t: string, x: number, y: number, color: string, align: CanvasTextAlign = 'left') => { g.fillStyle = color; g.textAlign = align; g.fillText(t, x, y); g.textAlign = 'left'; };
  g.fillStyle = BG; g.fillRect(0, 0, W, H); g.textBaseline = 'alphabetic';
  font(700, 28); text('O MEU PERCURSO · VOTA TU, RELATOR.PT', X, 120, MUTED);
  // The sentence first: one line at 84 px, or two lines (never under 60 px) when the names are long or three.
  const maxW = W - 2 * X, words = data.headline.split(' ');
  let px = 84, lines = [data.headline]; font(800, px);
  if (g.measureText(data.headline).width > maxW) {
    const two = (): string[] => { let best = [data.headline, '']; let bw = Infinity; for (let k = 1; k < words.length; k++) { const a = words.slice(0, k).join(' '), b = words.slice(k).join(' '), w = Math.max(g.measureText(a).width, g.measureText(b).width); if (w < bw) { bw = w; best = [a, b]; } } return best; };
    lines = two(); while (Math.max(...lines.map(l => g.measureText(l).width)) > maxW && px > 60) { px -= 4; font(800, px); lines = two(); }
  }
  let y = 230; for (const l of lines) { text(l, X, y, INK); y += px * 1.12; }
  y -= px * 1.12;
  // How firm: one dot per part of the game, filled when it points to the result (the dots of the result screen).
  if (data.firm && data.firm.of) { y += 62; for (let k = 0; k < data.firm.of; k++) { g.fillStyle = k < data.firm.on ? GREEN : 'transparent'; g.strokeStyle = GREEN; g.lineWidth = 4; g.beginPath(); g.arc(X + 18 + k * 50, y - 14, 16, 0, Math.PI * 2); g.fill(); g.stroke(); } }
  if (data.sub) { font(500, 38); text(data.sub, X + (data.firm?.of ? data.firm.of * 50 + 18 : 0), y, MUTED); }
  // A two-line headline pushes the map down: it shrinks by as much, so the names never reach the footer (checked at phone size).
  const cx = W / 2, cy = Math.max(760, y + 470), size = 780 - 2 * (cy - 760);
  for (const f of [1, .66, .36]) { g.strokeStyle = RING; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, size / 2 * f, 0, Math.PI * 2); g.stroke(); }
  // The ones that did not stay: small, grey, unnamed. Then the ones that stayed: in their colour, with their name.
  for (const d of data.dots.filter(x => !x.stayed)) { const p = dotPoint(cx, cy, size, d.angle, d.near); ponto(g, p.x, p.y, 26, GREY, false); }
  // The ones that stayed: pushed apart when two (or the reader) would touch (rendered at phone size: JPP's name on PAN's dot), each name outside
  // its dot, on the side away from the reader.
  const st = data.dots.filter(x => x.stayed).map(d => ({ d, ...dotPoint(cx, cy, size, d.angle, d.near) }));
  for (let it = 0; it < 40; it++) {
    for (let i = 0; i < st.length; i++) {
      const p = st[i], r0 = Math.hypot(p.x - cx, p.y - cy) || 1;
      if (r0 < 160) { p.x = cx + (p.x - cx) / r0 * 160; p.y = cy + (p.y - cy) / r0 * 160; }
      for (let j = i + 1; j < st.length; j++) {
        const q = st[j], dx = q.x - p.x, dy = q.y - p.y, dd = Math.hypot(dx, dy) || 1;
        if (dd < 170) { const m = (170 - dd) / 2, ux = dx / dd, uy = dy / dd; p.x -= ux * m; p.y -= uy * m; q.x += ux * m; q.y += uy * m; }
      }
    }
  }
  for (const p of st) {
    const d = p.d, r0 = Math.hypot(p.x - cx, p.y - cy) || 1, ux = (p.x - cx) / r0, uy = (p.y - cy) / r0;
    // «Pouca informação»: a dashed ring round the dot (a sign, as on the result screen's thin tag), the dot paler.
    if (d.thin) { g.save(); g.setLineDash([10, 8]); g.strokeStyle = MUTED; g.lineWidth = 4; g.beginPath(); g.arc(p.x, p.y, 62, 0, Math.PI * 2); g.stroke(); g.restore(); g.globalAlpha = .6; }
    ponto(g, p.x, p.y, 50, d.color, true); g.globalAlpha = 1;
    font(800, 40); text(d.code, p.x + ux * 96, p.y + uy * 90 + 14, INK, 'center');
  }
  ponto(g, cx, cy, 40, '#4A524D', true); font(800, 28); text('TU', cx, cy + 76, MUTED, 'center');
  font(400, 30); text('Propostas e votos reais do Parlamento. Fica só neste telemóvel.', X, 1262, MUTED);
  font(700, 34); text('relator.pt/vota-tu', W - X, 1310, GREEN, 'right');
  return c;
}

/** Opens the share sheet with the picture, or saves it as a file where the browser cannot share files. */
export async function sharePercursoCard(data: PercursoCardData): Promise<'shared' | 'saved' | 'none'> {
  try { await document.fonts.load('700 48px "Schibsted Grotesk"'); } catch { /* the fallback font is fine */ }
  const blob: Blob | null = await new Promise(res => drawPercursoCard(data).toBlob(b => res(b), 'image/png'));
  if (!blob) return 'none';
  const file = new File([blob], 'o-meu-percurso.png', { type: 'image/png' });
  try {
    if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'Vota tu · Relator.pt', text: `${data.headline}. E tu?`, url: `${location.origin}/vota-tu?jogo=percurso` }); return 'shared'; }
  } catch (e) { if (e instanceof DOMException && e.name === 'AbortError') return 'none'; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  return 'saved';
}
