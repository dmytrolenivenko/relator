import { VotaTuData } from './vota-tu-data';
import { Arg, FollowSink, GameId, RegistoSink } from './vota-tu-types';
import { Game, createShared } from './vota-tu-shared';
import { createFunil, } from './vota-tu-funil';
import { createMaioria } from './vota-tu-maioria';
import { createCegas } from './vota-tu-cegas';
import { createHub } from './vota-tu-hub';
import { createPrimeira } from './vota-tu-primeira';
import { createPercurso } from './vota-tu-percurso';
import { createDois } from './vota-tu-dois';
import { createClaras } from './vota-tu-claras';
import { createMini } from './vota-tu-mini';
import { entryBack, entryReset, entryTap } from './vota-tu-entry';

/*
 * "Vota tu": the hub and its games (Funil, Maioria, Às cegas, …), as played and signed off by the playtesters.
 * A self-contained widget: it draws HTML strings into one element and handles its own taps and swipes.
 * Every value shown goes through esc(); links are official https addresses only (vota-tu-data.ts).
 * This file is only the shell (render, navigation, clicks); each game lives in its own vota-tu-<game>.ts.
 */
export function mountVotaTu(scr: HTMLElement, d: VotaTuData, track?: (g: string) => void, registo?: RegistoSink, follows?: FollowSink): { destroy(): void; home(): void; open(g: string): void; theme(tema: string | null, sub: string | null, comissao: string | null): boolean } {
  const S = createShared(scr, d, track, registo, follows);
  const { later, timers, animState, resetAnim } = S;
  const funil = createFunil(S);
  // Created in the order the sections used to run, so the random draws (colours, the featured game) stay in the same order.
  // «Maioria» took Cartas' place (and its id, so ?jogo=cartas and the caderneta still land on it).
  const cartas = createMaioria(S, funil), cegas = createCegas(S, funil), hub = createHub(S, () => percurso);
  // «Posso votar?» and the journey are created after the others, so the games' random draws do not move.
  const primeira = createPrimeira(S);
  const percurso = createPercurso(S);
  // «A dois · A mesa» after it, same reason.
  const dois = createDois(S);
  // «Às claras» (it replaced «Diz e faz» in the same place) after them, same reason.
  const claras = createClaras(S);
  // «Questionário · 10 perguntas» last of all, for the same reason.
  const mini = createMini(S);
  const GAMES: Record<GameId, Game> = { hub, funil, cartas, cegas, primeira, percurso, dois, claras, mini };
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
    S.ui.shareText = '';
    scr.innerHTML = GAMES[G].view() + sheetHtml();
    // An explained word (jargon.ts) is underlined once per screen: the same word in three sentences was three underlines.
    { const seen = new Set<string>(); scr.querySelectorAll<HTMLElement>('abbr.jg').forEach(el => { const k = (el.textContent ?? '').toLowerCase(); if (seen.has(k)) el.replaceWith(el.textContent ?? ''); else seen.add(k); }); }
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
    // A reload goes on where the game was (F2.5), and the browser's Back has one step to walk back to (F2.4).
    if (G !== 'hub') { GAMES[G].save?.(); armBack(); }
    if (S.ui.sheet) scr.querySelector<HTMLElement>('.vt-sheet .btn.primary')?.focus({ preventScroll: true });
  }
  /* ---- Browser Back (plan docs/ToDo/plano-jogos-7-8.md F2.4). One history entry («the trap») sits on top while a game is on screen; Back takes it, and
     the game walks one step back (Temas → Partidos → the list, an opening is cancelled), asks «Sair do jogo?» once an answer exists, or leaves to the hub.
     Then the trap goes back on. On the hub there is none, so Back leaves the page as before. ---- */
  let trap = false, skipPop = 0;
  const armBack = (): void => { if (!trap && typeof history !== 'undefined') { try { history.pushState({ vt: 1 }, ''); trap = true; } catch { /* no history */ } } };
  const dropTrap = (): void => { if (trap) { trap = false; skipPop++; try { history.back(); } catch { skipPop--; } } };
  const sheetHtml = (): string => { const s = S.ui.sheet; return s ? `<div class="vt-sheet" role="alertdialog" aria-modal="true" aria-labelledby="vt-sheet-t"><div class="vt-sheet-b"><h2 id="vt-sheet-t">${S.esc(s.title)}</h2><p>${S.esc(s.text)}</p><button type="button" class="btn primary wide" data-act="sheet-ok">${S.esc(s.ok)}</button><button type="button" class="btn wide" data-act="sheet-no">${S.esc(s.no)}</button></div></div>` : ''; };
  const ask = (title: string, text: string, ok: string, no: string, run: () => void): void => { S.ui.sheet = { title, text, ok, no, run }; render(false); };
  const onPop = (e: PopStateEvent): void => {
    if (skipPop > 0) { skipPop--; return; }
    // Forward onto the trap entry again: the trap is back, nothing to walk.
    if ((e.state as { vt?: number } | null)?.vt) { trap = true; return; }
    trap = false;
    if (S.ui.sheet) { S.ui.sheet = null; render(false); return; }
    if (G === 'hub') return;
    const where = entryBack(S);
    if (where === 'step') return;
    if (where === 'hub') { go('hub'); return; }
    // A result screen: Back goes to the list of games and keeps the result saved; it used to restart the game and lose it (playtest 14-12-2026).
    if (GAMES[G].ended?.()) { go('hub'); return; }
    const n = GAMES[G].played?.();
    if (n === undefined) { go('hub'); return; }
    if (n > 0) { ask('Sair do jogo?', 'O progresso fica guardado.', 'Sair do jogo', 'Continuar a jogar', () => go('hub')); return; }
    GAMES[G].act('restart', undefined);
  };
  window.addEventListener('popstate', onPop);
  const onKey = (e: KeyboardEvent): void => { if (e.key === 'Escape' && S.ui.sheet) { S.ui.sheet = null; render(false); } };
  document.addEventListener('keydown', onKey);
  function go(g: GameId): void {
    // Funil sends its own starts (it is also entered by hand-over from the other two, which must not count twice).
    if ((g === 'cartas' || g === 'cegas' || g === 'primeira') && G !== g) S.track('start:' + g);
    // «Posso votar?» fetches its questions here, the first time it opens (not with the rest of the data).
    if (g === 'primeira') primeira.enter();
    entryReset(S); G = g; resetAnim();
    if (g === 'hub') { S.clearLive(); S.ui.sheet = null; dropTrap(); }
    render(true); }
  function showToast(text: string): void {
    S.ui.toast = text; render(false);
    // Some end screens do not draw the toast themselves: make sure the message is on screen whatever the game.
    if (!scr.querySelector('.toast')) { const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = text; scr.appendChild(t); }
    later(() => { S.ui.toast = ''; scr.querySelector('.toast')?.remove(); }, 3200);
  }
  async function share(): Promise<void> {
    const url = `${location.origin}/vota-tu`;
    try {
      const text = S.ui.shareText;
      if (typeof navigator.share === 'function') { await navigator.share({ title: 'Vota tu · Relator.pt', ...(text ? { text } : {}), url }); return; }
      await navigator.clipboard.writeText(text ? `${text} ${url}` : url);
      showToast('Ligação para o jogo copiada.');
    } catch (e) {
      // Cancelled in the system sheet: nothing to say. Blocked (no clipboard, no sheet): say it, and show the link to copy by hand.
      if ((e as { name?: string })?.name === 'AbortError') return;
      showToast(`Não consegui copiar. A ligação: ${url}`);
    }
  }
  /** The hub's Funil door (and ?jogo=funil) is the plain Funil: a journey in progress is not continued as if it were one. */
  function openFunil(): void {
    if (funil.isJourney()) funil.restartPlain(); else if (funil.fresh()) S.track('start:funil');
    go('funil');
  }
  /** A door of the page (or ?jogo=): the journey goes on where it was, A dois starts at its names, the rest open as they are. Unknown names stay put. */
  function openGame(g: string): void {
    // A game left half-way goes on where it was (its save, kept for this tab); a fresh one takes nothing.
    const key = g === 'duo' ? 'dois' : g === 'maioria' ? 'cartas' : g === 'diz' ? 'claras' : g === 'quem' ? 'cegas' : g;
    if (key in GAMES && key !== 'hub') GAMES[key as GameId].resume?.();
    if (g === 'funil') openFunil();
    else if (g === 'percurso') { percurso.enter(); go('percurso'); }
    // «diz» = the old «Diz e faz» links (?jogo=diz): «Às claras» took its place.
    else if (g === 'claras' || g === 'diz') { claras.enter(); go('claras'); }
    else if (g === 'mini') { mini.enter(); go('mini'); }
    else if (g === 'duo' || g === 'dois') go('dois');
    else if (g === 'maioria') go('cartas');
    // «quem» = the old «Caso aberto» / «Quem escreveu isto?» links: that game was retired (03-12-2026) and Às cegas answers the same question.
    else if (g === 'quem') go('cegas');
    else if (g === 'hub' || g === 'cartas' || g === 'cegas' || g === 'primeira') go(g);
  }
  let confirmed = false;
  const onClick = (e: Event): void => {
    // A tap on an explained word (jargon.ts) only shows its line: it never answers the card or picks the sentence it sits in.
    if ((e.target as HTMLElement).closest('.jg')) return;
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
    if (!b || (b as HTMLButtonElement).disabled) return;
    const a = b.dataset['act'] as string, raw = b.dataset['arg'], arg: Arg = raw !== undefined && /^\d+$/.test(raw) && a !== 'theme' && a !== 'peel' ? Number(raw) : raw;
    // "Jogos" / "Vota tu" / "Jogar outro jogo": the hub, from wherever you are. The header button restarts the journey instead.
    if (a === 'home') return go('hub');
    // «‹ Jogos» (top bar) and «Todos os jogos» (end screen): the hub, scrolled to its list of games (owner 10-12-2026).
    if (a === 'games') { go('hub'); const to = (): void => S.scr.querySelector('#dr-jog')?.scrollIntoView({ block: 'start' }); if (typeof requestAnimationFrame === 'function') requestAnimationFrame(to); else to(); return; }
    if (a === 'sheet-no') { S.ui.sheet = null; render(false); return; }
    if (a === 'sheet-ok') { const run = S.ui.sheet?.run; S.ui.sheet = null; render(false); run?.(); return; }
    if (a === 'resume') return go('funil');
    if (a === 'open') { openGame(String(arg)); return; }
    if (a === 'gloss') return showToast(`Glossário do Parlamento, «Votação na Generalidade»: «${d.gloss()}»`);
    if (a === 'share') { S.track('share:' + (G === 'funil' ? funil.gameName() : G)); void share(); return; }
    // «Seguir estes partidos» on any result (S.followEnd): the browser's list only; not counted (a followed party is an opinion).
    if (a === 'follow-parties') { const said = S.followAct(String(arg ?? '')); if (said) showToast(said); return; }
    if (a === 'title-more') {
      const t = b.parentElement?.querySelector('.q-title, .lt, h3');
      const open = t?.classList.toggle('clamp') === false;
      b.textContent = open ? 'encolher título' : 'ver título completo';
      return;
    }
    // «Recomeçar» in the top bar asks first once there are answers to lose (F2.6); the end screens have none (played = 0).
    if (a === 'restart' && (GAMES[G].played?.() ?? 0) > 0 && !S.ui.sheet && !confirmed) { ask('Recomeçar o jogo?', 'Perdes as respostas até agora.', 'Recomeçar', 'Continuar a jogar', () => { confirmed = true; try { onClick(e); } finally { confirmed = false; } }); return; }
    // The same on a result screen, for the top bar's «Recomeçar» only (playtest 14-12-2026: one tap next to «Jogos» lost a result). «Jogar outra vez» at the end does not ask.
    if (a === 'restart' && GAMES[G].ended?.() && b.closest('.sbar') && !S.ui.sheet && !confirmed) { ask('Recomeçar o jogo?', 'O teu resultado sai do ecrã.', 'Recomeçar', 'Ficar no resultado', () => { confirmed = true; try { onClick(e); } finally { confirmed = false; } }); return; }
    if (a === 'restart' && !(G === 'funil' && funil.atDoor())) S.track('again:' + (G === 'funil' ? funil.gameName() : G));
    if (entryTap(S, a, arg)) return;
    GAMES[G].act(a, arg);
  };
  S.hooks.render = render; S.hooks.go = go;
  // «O que é isto?» opened: the summary is fetched then (toggle does not bubble, so it is caught on the way down).
  const onToggle = (e: Event): void => { const t = e.target; if (t instanceof HTMLDetailsElement && t.open) { if (t.classList.contains('what')) S.openWhat(t); else if (t.classList.contains('dep')) S.loadDeps(); } };
  // A <select data-act-change="…"> (the district): its value goes to the game like a tap's argument.
  const onChange = (e: Event): void => { const el = e.target; if (el instanceof HTMLSelectElement && el.dataset['actChange']) GAMES[G].act(el.dataset['actChange'], el.value); };
  // An <input data-act-input="…"> (the A dois names): each keystroke goes to the game, which does not re-draw (that would drop the focus).
  const onInput = (e: Event): void => { const el = e.target; if (el instanceof HTMLInputElement && el.dataset['actInput']) GAMES[G].act(el.dataset['actInput'], el.value); };
  scr.addEventListener('click', onClick);
  scr.addEventListener('input', onInput);
  scr.addEventListener('toggle', onToggle, true);
  scr.addEventListener('change', onChange);
  const live = S.liveGame();
  go('hub');
  // A reload while a game was on screen opens that game again, where it was (F2.5).
  if (live && live !== 'hub') openGame(live);
  S.hooks.journeyOn = () => percurso.inProgress();

  return {
    /** The header's "Vota tu!" link while the page is open: back to the three doors; every game and the journey keep their state. */
    home(): void { if (G !== 'hub') go('hub'); },
    /** Straight into one door (?jogo=percurso|funil|cartas (= maioria)|cegas|primeira|quem (opens Às cegas)|duo|claras|mini). Unknown names stay on the doors. */
    open(g: string): void { openGame(g); },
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
      scr.removeEventListener('toggle', onToggle, true);
      scr.removeEventListener('change', onChange);
      scr.removeEventListener('input', onInput);
      window.removeEventListener('popstate', onPop);
      document.removeEventListener('keydown', onKey);
      timers.forEach(t => clearTimeout(t));
      scr.innerHTML = '';
    }
  };
}
