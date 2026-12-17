import { VIDA } from './vida';
import { esc } from './entry-pickers';

/*
 * «Os fios»: the world of «O teu percurso» (docs/ToDo/plano-percurso-11.md §4.0, owner 17-12-2026). You in the middle, the life cards around
 * you; picking one draws a thread to it, ending in a knot. The progress is one thread with a knot per act. Pure markup, no state.
 */
const I = (d: string): string => `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d.replace(/<(path|rect|circle)/g, '<$1 pathLength="1"')}</svg>`;
export const LIFE_ICON: Record<string, string> = {
  casa: I('<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>'),
  saude: I('<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 8v8M8 12h8"/>'),
  salario: I('<circle cx="12" cy="12" r="8"/><path d="M15 9.5a3.5 3.5 0 1 0 0 5M7.5 11h6M7.5 13h6"/>'),
  impostos: I('<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>'),
  pensoes: I('<circle cx="12" cy="5" r="2"/><path d="M12 7v7l-3 7M12 14l3 7M9 10h6"/><path d="M17 10v11"/>'),
  filhos: I('<path d="M6 8h12v12H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2M9 13h6"/>'),
  seguranca: I('<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>'),
  imigracao: I('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>')
};

/** Where card `k` of `n` sits: the first half on the left, the rest on the right, one row each (the thread ends at its edge, in %). */
function spot(k: number, n: number): { side: 'l' | 'r'; x: number; y: number } {
  const half = Math.ceil(n / 2), left = k < half, rows = half, row = left ? k : k - half;
  return { side: left ? 'l' : 'r', x: left ? 25 : 75, y: (row + 0.5) / rows * 100 };
}

/**
 * The life cards as a web: `sel` = the picked ids in tap order. Each picked card has a thread from «Tu» and its order number; `act` is the data-act
 * a tap sends, `fresh` the card just picked (its thread draws itself once).
 */
export function fiosWeb(sel: readonly string[], o: { act: string; max: number; fresh?: string }): string {
  const n = VIDA.length;
  const lines = VIDA.map((v, k) => { const i = sel.indexOf(v.id); if (i < 0) return ''; const s = spot(k, n); return `<line class="${o.fresh === v.id ? 'go' : ''}" x1="50%" y1="50%" x2="${s.x}%" y2="${s.y.toFixed(1)}%" pathLength="1"/>`; }).join('');
  const cards = VIDA.map((v, k) => {
    const i = sel.indexOf(v.id), on = i >= 0, s = spot(k, n);
    return `<button type="button" class="lc ${s.side} ${on ? 'on' : ''} ${o.fresh === v.id ? 'go' : ''}" style="grid-row:${s.side === 'l' ? k + 1 : k - Math.ceil(n / 2) + 1}" data-act="${o.act}" data-arg="${v.id}" aria-pressed="${on}" ${!on && sel.length >= o.max ? 'disabled' : ''}>${LIFE_ICON[v.id] ?? ''}<span class="lb">${esc(v.label)}</span>${on ? `<em class="n1">${i + 1}</em>` : ''}</button>`;
  }).join('');
  return `<div class="fios" role="group" aria-label="A tua vida"><svg class="fth" aria-hidden="true">${lines}</svg>${cards}<span class="tu" aria-hidden="true"><b>Tu</b></span></div>`;
}

/** The progress: one thread, a knot per act. `cur` is the act on screen (1-based, 0 = before the first), `labels` the act names (for the screen reader). */
export function knots(cur: number, labels: readonly string[], done = false): string {
  const n = labels.length, fill = done ? 100 : Math.max(0, (cur - 1) / (n - 1) * 100);
  return `<ol class="knots" aria-label="${n} atos" style="--n:${n}"><span class="kfill" style="width:${fill.toFixed(1)}%" aria-hidden="true"></span>${labels.map((t, k) => `<li class="${done || k + 1 < cur ? 'done' : k + 1 === cur ? 'now' : ''}" ${k + 1 === cur && !done ? 'aria-current="step"' : ''}><i></i><span class="kt">${esc(t)}</span></li>`).join('')}</ol>`;
}
