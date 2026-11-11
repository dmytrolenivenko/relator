import { CX, CY, R0, SEAT_R, VIEW_H, VIEW_W, spotsFor } from '../home/hemicycle-geometry';

/** What the seat card shows. Colours are the parties' own (party-colors.ts); `you` is the reader's dot. */
export interface SeatCardData {
  /** One entry per party with seats, in the file's order: the home chart's order. */
  parties: { code: string; seats: number; color: string }[];
  /** The party the reader sits beside, or null while the seat is undecided. */
  code: string | null;
  pct: number | null;
  /** Laws the seat rests on. */
  n: number;
}

const W = 1080, H = 1920, INK = '#1C2621', MUTED = '#56625B', BG = '#FFF7DD', GREEN = '#046A38', GREY = '#C2C8C4';
const FONT = `'Schibsted Grotesk', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`;

/** The dot of the reader: the mean angle of the party's seats, on the floor in front of their bench (as the home chart draws it). */
export function youPoint(data: SeatCardData): { x: number; y: number } {
  const total = data.parties.reduce((n, p) => n + p.seats, 0), spots = spotsFor(total);
  if (!data.code) return { x: CX, y: CY - 40 };
  let at = 0; const mine: number[] = [];
  for (const p of data.parties) { for (let k = 0; k < p.seats; k++) { if (p.code === data.code && spots[at]) mine.push(Math.atan2(spots[at].y - CY, spots[at].x - CX)); at++; } }
  if (!mine.length) return { x: CX, y: CY - 40 };
  const a = mine.reduce((s, v) => s + v, 0) / mine.length, r = R0 - 24;
  return { x: CX + r * Math.cos(a), y: CY + r * Math.sin(a) };
}

/** The wrapped lines of `text` that fit `max` pixels at the context's current font. */
function wrap(ctx: CanvasRenderingContext2D, text: string, max: number): string[] {
  const out: string[] = []; let line = '';
  for (const word of text.split(' ')) {
    const next = line ? line + ' ' + word : word;
    if (line && ctx.measureText(next).width > max) { out.push(line); line = word; } else line = next;
  }
  if (line) out.push(line);
  return out;
}

/**
 * A 1080×1920 PNG of the reader's seat: the hemicycle in the parties' colours with the reader's outlined dot, and three plain
 * lines. Drawn with the canvas API only, from the same geometry as the home chart. Resolves null when there is no canvas.
 * No ranking, no per-law answers, nothing that identifies the reader.
 */
export async function renderSeatCard(data: SeatCardData): Promise<Blob | null> {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  try { await document.fonts.load(`700 48px "Schibsted Grotesk"`); } catch { /* the fallback font is fine */ }

  ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = MUTED; ctx.font = `700 28px ${FONT}`;
  ctx.fillText('O MEU LUGAR · VOTA TU, RELATOR.PT', 96, 120);

  // The chart: the viewBox scaled to the card width, with the page margin.
  const scale = (W - 2 * 60) / VIEW_W, ox = 60, oy = 300;
  const px = (x: number) => ox + x * scale, py = (y: number) => oy + y * scale;
  const total = data.parties.reduce((n, p) => n + p.seats, 0), spots = spotsFor(total);
  let at = 0;
  for (const p of data.parties) {
    ctx.fillStyle = p.color;
    for (let k = 0; k < p.seats; k++, at++) {
      const s = spots[at]; if (!s) break;
      ctx.beginPath(); ctx.arc(px(s.x), py(s.y), SEAT_R * scale, 0, Math.PI * 2); ctx.fill();
    }
  }
  const you = youPoint(data), yx = px(you.x), yy = py(you.y);
  ctx.beginPath(); ctx.arc(yx, yy, SEAT_R * 1.3 * scale, 0, Math.PI * 2);
  ctx.fillStyle = data.code ? (data.parties.find(p => p.code === data.code)?.color ?? GREY) : GREY; ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
  ctx.fillStyle = INK; ctx.font = `700 26px ${FONT}`; ctx.textAlign = 'center';
  ctx.fillText('tu', yx, yy + SEAT_R * 1.3 * scale + 40); ctx.textAlign = 'left';

  // The sentence.
  let y = py(VIEW_H) + 150;
  ctx.fillStyle = INK; ctx.font = `800 76px ${FONT}`;
  const head = data.code ? `O meu lugar: ao lado de ${data.code}` : 'O meu lugar ainda está por decidir';
  for (const l of wrap(ctx, head, W - 192)) { ctx.fillText(l, 96, y); y += 88; }
  y += 16; ctx.font = `500 46px ${FONT}`; ctx.fillStyle = MUTED;
  const sub = data.code && data.pct !== null ? `${data.pct}% de votos iguais em ${data.n} leis` : `${data.n} ${data.n === 1 ? 'lei' : 'leis'}`;
  for (const l of wrap(ctx, sub, W - 192)) { ctx.fillText(l, 96, y); y += 60; }

  ctx.font = `400 30px ${FONT}`; ctx.fillStyle = MUTED;
  let by = 1700;
  for (const l of wrap(ctx, 'Não é uma recomendação de voto. São os votos.', W - 192)) { ctx.fillText(l, 96, by); by += 40; }
  ctx.font = `700 34px ${FONT}`; ctx.fillStyle = GREEN; ctx.textAlign = 'right';
  ctx.fillText('relator.pt/vota-tu', W - 96, 1830); ctx.textAlign = 'left';

  return new Promise(resolve => canvas.toBlob(b => resolve(b), 'image/png'));
}

/** Shares the card with the system sheet, or downloads it; the link carries no state. Never throws. */
export async function shareSeatCard(data: SeatCardData): Promise<'shared' | 'saved' | 'none'> {
  const blob = await renderSeatCard(data);
  if (!blob) return 'none';
  const file = new File([blob], 'o-meu-lugar.png', { type: 'image/png' });
  try {
    if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: 'Vota tu · Relator.pt', url: `${location.origin}/vota-tu` });
      return 'shared';
    }
  } catch (e) {
    // The reader closed the sheet: nothing to do. Any other refusal (a browser that wants a fresher tap) falls back to saving the file.
    if (e instanceof DOMException && e.name === 'AbortError') return 'none';
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file); a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  return 'saved';
}
