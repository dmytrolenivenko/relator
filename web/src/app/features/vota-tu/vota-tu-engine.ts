import { VotaTuData } from './vota-tu-data';
import { Arg, GameId } from './vota-tu-types';
import { Game, createShared } from './vota-tu-shared';
import { createFunil, } from './vota-tu-funil';
import { createCartas } from './vota-tu-cartas';
import { createCegas } from './vota-tu-cegas';
import { createHub } from './vota-tu-hub';

/*
 * "Vota tu": the hub and its three games (Funil, Cartas, Às cegas), as played and signed off by the playtesters.
 * A self-contained widget: it draws HTML strings into one element and handles its own taps and swipes.
 * Every value shown goes through esc(); links are official https addresses only (vota-tu-data.ts).
 * This file is only the shell (render, navigation, clicks); each game lives in its own vota-tu-<game>.ts.
 */
export function mountVotaTu(scr: HTMLElement, d: VotaTuData): { destroy(): void; home(): void; open(g: string): void; theme(tema: string | null, sub: string | null, comissao: string | null): boolean } {
  const S = createShared(scr, d);
  const { later, timers, animState, resetAnim } = S;
  const funil = createFunil(S);
  // Created in the order the sections used to run, so the random draws (colours, the featured game) stay in the same order.
  const cartas = createCartas(S, funil), cegas = createCegas(S, funil), hub = createHub(S);
  const GAMES: Record<GameId, Game> = { hub, funil, cartas, cegas };
  let G: GameId = 'hub';
  function render(toTop: boolean): void {
    // FLIP: remember where each [data-fk] element was (relative to the widget), so it can slide to its new place.
    const base0 = scr.getBoundingClientRect(), before = new Map<string, { x: number; y: number }>();
    scr.querySelectorAll<HTMLElement>('[data-fk]').forEach(el => { const r = el.getBoundingClientRect(); before.set(el.dataset['fk'] as string, { x: r.left - base0.left, y: r.top - base0.top }); });
    const wasBlind = !!scr.querySelector('.stg.blind');
    // A <details data-keep> stays open or closed as the reader left it, across re-renders.
    const kept = new Map<string, boolean>();
    scr.querySelectorAll<HTMLDetailsElement>('details[data-keep]').forEach(d => kept.set(d.dataset['keep'] as string, d.open));
    scr.className = 'vt g-' + G;
    scr.innerHTML = GAMES[G].view();
    scr.querySelectorAll<HTMLDetailsElement>('details[data-keep]').forEach(d => { const o = kept.get(d.dataset['keep'] as string); if (o !== undefined) d.open = o; });
    if (before.size && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const base = scr.getBoundingClientRect();
      scr.querySelectorAll<HTMLElement>('[data-fk]').forEach(el => {
        const a = before.get(el.dataset['fk'] as string); if (!a) return;
        const r = el.getBoundingClientRect(), dx = a.x - (r.left - base.left), dy = a.y - (r.top - base.top);
        if (Math.abs(dx) > 1 || Math.abs(dy) > 1) el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 650, easing: 'cubic-bezier(.2,.8,.2,1)' });
      });
    }
    // End of the blind round: the chips flip over one by one and show their real colour and name.
    if (wasBlind && !scr.querySelector('.stg.blind')) scr.querySelectorAll<HTMLElement>('.stg .tok').forEach((el, i) => { el.style.setProperty('--i', String(i)); el.classList.add('rev'); });
    if (toTop) {
      // Back to the top of the game, below the site's sticky header.
      const header = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 0;
      const top = scr.getBoundingClientRect().top;
      if (top < header) window.scrollTo({ top: window.scrollY + top - header });
    }
    requestAnimationFrame(() => requestAnimationFrame(() => {
      scr.querySelectorAll<HTMLElement>('[data-ak]').forEach(el => {
        const o = JSON.parse(el.dataset['av'] || '{}') as Record<string, string>;
        for (const k in o) el.style.setProperty(k, o[k]);
        animState.prev[el.dataset['ak'] as string] = o;
      });
    }));
    GAMES[G].after();
  }
  function go(g: GameId): void { G = g; resetAnim(); render(true); }
  function showToast(text: string): void {
    S.ui.toast = text; render(false);
    later(() => { S.ui.toast = ''; scr.querySelector('.toast')?.remove(); }, 3200);
  }
  async function share(): Promise<void> {
    const url = `${location.origin}/vota-tu`;
    try {
      if (typeof navigator.share === 'function') { await navigator.share({ title: 'Vota tu · Relator.pt', url }); return; }
      await navigator.clipboard.writeText(url);
      showToast('Ligação para o jogo copiada.');
    } catch { /* cancelled or blocked: nothing to say */ }
  }
  const onClick = (e: Event): void => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
    if (!b || (b as HTMLButtonElement).disabled) return;
    const a = b.dataset['act'] as string, raw = b.dataset['arg'], arg: Arg = raw !== undefined && /^\d+$/.test(raw) && a !== 'theme' && a !== 'peel' ? Number(raw) : raw;
    if (a === 'home') return go('hub');
    if (a === 'open') return go(arg as GameId);
    if (a === 'gloss') return showToast(`Glossário do Parlamento, «Votação na Generalidade»: «${d.gloss()}»`);
    if (a === 'share') { void share(); return; }
    if (a === 'title-more') {
      const t = b.parentElement?.querySelector('.q-title, .lt');
      const open = t?.classList.toggle('clamp') === false;
      b.textContent = open ? 'encolher título' : 'ver título completo';
      return;
    }
    GAMES[G].act(a, arg);
  };
  S.hooks.render = render; S.hooks.go = go;
  scr.addEventListener('click', onClick);
  go('hub');

  return {
    /** Back to the hub (the games keep their state, like the "Jogos" link). */
    home(): void { if (G !== 'hub') go('hub'); },
    /** Straight into one game (the home page's "jogo" link). Unknown names stay on the hub. */
    open(g: string): void { if (g === 'funil' || g === 'cartas' || g === 'cegas') go(g); },
    /**
     * A link with a theme (?tema=social&sub=saude, or an old committee: ?tema=<committee id or name>, ?comissao=<code>): the
     * Funil, that theme chosen. A value that names no theme is ignored. Returns whether it opened.
     */
    theme(tema: string | null, sub: string | null, comissao: string | null): boolean {
      const pick = S.pickOf(tema, sub, comissao);
      if (!pick) return false;
      funil.preset(pick); go('funil');
      return true;
    },
    destroy(): void {
      scr.removeEventListener('click', onClick);
      timers.forEach(t => clearTimeout(t));
      scr.innerHTML = '';
    }
  };
}
