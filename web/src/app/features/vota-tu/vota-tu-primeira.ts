import { Arg } from './vota-tu-types';
import { Game, Shared } from './vota-tu-shared';
import { CNE_FAQ_FALLBACK, Lane, PrimeiraCard, ROUND, drawRound, scoreRound, splitAnswer, startLane, stepUp, unscoredOf } from './primeira';

type Said = 'sim' | 'nao';
interface PState { load: 'idle' | 'loading' | 'ready' | 'missing'; pool: PrimeiraCard[]; round: PrimeiraCard[]; i: number; said: Said[]; rev: boolean; justRev: boolean; step: 'play' | 'end'; lane: Lane }

/*
 * «Posso votar?»: six swipe cards, each one official CNE question word for word. Right = Sim, left = Não (there is no up or down).
 * After the swipe the card turns to the official answer, word for word, and you move up one place in the queue to the ballot box: a right
 * answer takes a step, a wrong one does not (nobody is sent back, nothing is lost). «Sabias N de 6.» at the end.
 * Only cards whose answer does not depend on the case are drawn (isScored in primeira.ts); the others wait after the round, in «Para ler».
 * Not a party game: no ranking, nothing stored (not in the caderneta), nothing sent but its own events. It reads primeira-vez.json
 * (tools/primeira-vez.mjs) the first time it opens; with no file it says so and links the CNE, and never shows a question of ours.
 * The cards, the answers and the verdicts all come from the file; this module writes none of them.
 */
export function createPrimeira(S: Shared): Game & { enter(): void } {
  const { esc, dt, dots, shuffled, cardShell, bindSwipe, flipIn, bar, toast, render, resetAnim, scr, track, later } = S;

  const fresh = (): PState => ({ load: 'idle', pool: [], round: [], i: 0, said: [], rev: false, justRev: false, step: 'play', lane: startLane() });
  let P = fresh();
  const word = (v: Said): string => v === 'sim' ? 'Sim' : 'Não';
  const deal = (): void => { P = { ...fresh(), load: 'ready', pool: P.pool, round: drawRound(P.pool, shuffled) }; };
  const paras = (t: string): string => t.split('\n').filter(Boolean).map(l => `<p>${esc(l)}</p>`).join('');
  /**
   * The CNE's answer, word for word: the first sentence in bold and the rest below it. A bare «Sim.» or «Não.» says nothing alone, so a
   * short rest is shown whole; a long one waits behind a fold. Splitting never drops or changes a word (primeira.ts, tested).
   */
  const answerOf = (c: PrimeiraCard, keep: string): string => {
    const { head, rest } = splitAnswer(c.a), whole = head.length <= 5 && rest.length <= 400;
    return `<p class="pv-head"><b>A CNE responde: ${esc(head)}</b></p>${whole ? paras(rest) : rest ? `<details class="rule" data-keep="${keep}"><summary>Ler a resposta toda</summary>${paras(rest)}</details>` : ''}`;
  };
  const sourceOf = (c: PrimeiraCard): string => `<a class="src" href="${esc(c.url)}" target="_blank" rel="noopener">Ver na página das perguntas frequentes da CNE ↗</a>`;
  const right = (k: number): boolean => P.said[k] === P.round[k].verdict;
  const nRight = (): number => scoreRound(P.round, P.said);

  /** The queue: you are the green dot. Each dot is a [data-fk] element, so the engine slides it to its new place when the order changes. */
  const fila = (): string => `<div class="fila" role="img" aria-label="${nRight()} de ${ROUND} lugares avançados na fila">
    ${P.lane.order.map(d => `<i class="pdot ${d === 'me' ? 'me' : ''} ${d === 'me' && P.lane.urn ? 'in' : ''}" data-fk="pv-${d}"></i>`).join('')}<span class="urn" aria-hidden="true"></span></div>`;

  const Primeira = {
    /** The game was opened: fetch the official questions once (not with the rest of the data). */
    enter(): void {
      if (P.load === 'ready' || P.load === 'loading') return;
      P.load = 'loading';
      S.d.primeira().catch(() => null).then(pool => {
        if (pool?.length) { P.pool = pool; deal(); } else P.load = 'missing';
        // Still on this game? The reader may have gone back to the hub while the file came in.
        if (scr.classList.contains('g-primeira')) render(false);
      });
    },
    play(): string {
      const c = P.round[P.i], ok = P.rev && right(P.i);
      // Plain words, no verdict boxes in red or green; the colour is only on the small stamp the card wears while it is swiped.
      const back = P.rev ? `<div class="fb"><p class="fb-say" role="status"><b>${ok ? 'Certo.' : 'Errado.'}</b></p>${answerOf(c, 'pn-' + esc(c.id))}
        <details class="rule"><summary>Fonte</summary><p class="fb-meta">Pergunta e resposta da Comissão Nacional de Eleições, palavra por palavra. Verificado a ${dt(c.verified)}.</p>${sourceOf(c)}</details></div>` : '';
      const front = `<div class="q-theme">Pergunta da CNE</div>
        <h2 class="q-title" tabindex="-1">${esc(c.q)}</h2><p class="q-date">Sim ou não? A resposta oficial vem a seguir.</p>`;
      return `<div class="scr"><div class="q-top"><b>${P.i + 1} de ${ROUND}</b>${dots(ROUND, P.i, P.rev)}</div>${fila()}
        ${cardShell(front, '<span class="stamp st-r">Sim</span><span class="stamp st-l">Não</span>', { rev: P.rev, justRev: P.justRev, back, last: P.i + 1 >= ROUND })}
        ${P.rev ? `<button class="btn primary wide" data-act="next" disabled>${P.i + 1 < ROUND ? 'Seguinte' : 'Ver o resultado'}</button>`
          : '<div class="hint"><span>Esquerda: Não</span><span>Direita: Sim</span></div><div class="ans two"><button class="btn" data-act="ans" data-arg="C">Não</button><button class="btn" data-act="ans" data-arg="F">Sim</button></div>'}</div>`;
    },
    end(): string {
      const n = nRight(), miss = ROUND - n;
      const rows = P.round.map((c, k) => `<details class="rule" data-keep="pv-${esc(c.id)}"${right(k) ? '' : ' open'}><summary>${esc(c.q)}</summary>
          <p class="fb-meta">Disseste <b>${word(P.said[k])}</b> · ${right(k) ? 'certo' : 'errado'}.</p>${answerOf(c, 'pa-' + esc(c.id))}${sourceOf(c)}</details>`).join('');
      const read = unscoredOf(P.pool).map(c => `<details class="rule" data-keep="pr-${esc(c.id)}"><summary>${esc(c.q)}</summary>${answerOf(c, 'pq-' + esc(c.id))}${sourceOf(c)}</details>`).join('');
      const title = n === ROUND ? 'Chegaste à urna.' : n >= 4 ? 'Quase na urna.' : n >= 2 ? 'Ficaste a meio da fila.' : 'A fila ainda é longa.';
      return `<div class="scr"><div class="dec"><p class="dec-k">Posso votar?</p>${fila()}<h2 style="font-size:28px" tabindex="-1">Sabias ${n} de ${ROUND}.</h2>
        <p class="pv-sub">${title}</p>
        <div class="sqs" role="img" aria-label="${P.round.map((_, k) => right(k) ? 'certo' : 'errado').join(', ')}">${P.round.map((_, k) => `<i class="${right(k) ? 'ok' : 'no'}"></i>`).join('')}</div>
        <div class="endbtns"><button class="btn primary wide" data-act="share">Partilhar o jogo</button><button class="btn wide" data-act="home">Jogar outro jogo</button><button class="btn wide" data-act="restart">Jogar outra vez</button></div>
        <p class="cert">As perguntas e as respostas são da Comissão Nacional de Eleições, palavra por palavra.</p>
        <details class="rule pv-all" data-keep="pv-all"${miss ? ' open' : ''}><summary>As respostas da CNE${miss ? ` (${miss} ${miss === 1 ? 'errada' : 'erradas'})` : ''}</summary><div class="pv-rows">${rows}</div></details>
        ${read ? `<details class="rule pv-all" data-keep="pv-read"><summary>Para ler: depende do caso</summary><p class="fb-meta">Sem pontos.</p><div class="pv-rows">${read}</div></details>` : ''}</div></div>`;
    },
    view(): string {
      if (P.load !== 'ready') {
        const body = P.load === 'missing'
          ? `<div class="scr"><div class="dec"><p class="note">As perguntas oficiais não estão disponíveis agora.</p><a class="src" href="${esc(CNE_FAQ_FALLBACK)}" target="_blank" rel="noopener">Perguntas frequentes da CNE ↗</a></div></div>`
          : '<div class="scr"><p class="muted">A carregar…</p></div>';
        return bar('Posso votar?', '') + body + toast();
      }
      return bar('Posso votar?', P.step === 'end' ? 'Resultado' : `${P.i + 1} de ${ROUND}`) + (P.step === 'end' ? this.end() : this.play()) + toast();
    },
    act(a: string, arg: Arg): void {
      const before = P.load + P.step + P.i;
      switch (a) {
        case 'ans':
          if (P.load !== 'ready' || P.step !== 'play' || P.rev) return;
          P.said[P.i] = arg === 'F' ? 'sim' : 'nao'; P.rev = true; P.justRev = true;
          if (right(P.i)) P.lane = stepUp(P.lane);
          break;
        case 'next':
          if (P.load !== 'ready' || !P.rev) return;
          P.rev = false; P.i++;
          if (P.i >= ROUND) { P.step = 'end'; track('finish:primeira'); }
          break;
        case 'restart':
          if (P.load === 'ready') deal(); else { P = fresh(); this.enter(); }
          resetAnim(); break;
      }
      render(before !== P.load + P.step + P.i);
    },
    after(): void {
      stopKeys();
      if (P.load !== 'ready') return;
      if (P.step === 'end') { scr.querySelector<HTMLElement>('.dec h2')?.focus({ preventScroll: true }); return; }
      if (P.rev) {
        // The button wakes after a moment: a double tap on Sim or Não must not skip the official answer that has just turned up under it.
        const next = scr.querySelector<HTMLButtonElement>('[data-act="next"]');
        later(() => { if (next?.isConnected) { next.disabled = false; next.focus({ preventScroll: true }); } }, 450);
      } else scr.querySelector<HTMLElement>('.q-title')?.focus({ preventScroll: true });
      if (flipIn(P)) return;
      bindSwipe(v => this.act('ans', v));
      // Keyboard: ← is Não, → is Sim (the buttons are the same two answers).
      keys = (e: KeyboardEvent) => {
        if (!scr.isConnected || !scr.classList.contains('g-primeira')) return stopKeys();
        if (e.key === 'ArrowRight') this.act('ans', 'F'); else if (e.key === 'ArrowLeft') this.act('ans', 'C');
      };
      document.addEventListener('keydown', keys);
    }
  };
  let keys: ((e: KeyboardEvent) => void) | null = null;
  function stopKeys(): void { if (keys) { document.removeEventListener('keydown', keys); keys = null; } }

  return Primeira;
}
