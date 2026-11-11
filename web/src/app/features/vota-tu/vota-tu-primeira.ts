import { Arg } from './vota-tu-types';
import { Game, Shared } from './vota-tu-shared';
import { CNE_FAQ_FALLBACK, PrimeiraCard, ROUND, drawRound, scoreRound } from './primeira';

type Said = 'sim' | 'nao';
interface PState { load: 'idle' | 'loading' | 'ready' | 'missing'; pool: PrimeiraCard[]; round: PrimeiraCard[]; i: number; said: Said[]; rev: boolean; justRev: boolean; step: 'play' | 'end' }

/*
 * «Posso votar?»: six swipe cards, each one official CNE question word for word. Right = Sim, left = Não (there is no up or down).
 * After the swipe the card turns to the official answer, word for word. «Sabias N de 6.» at the end.
 * Not a party game: no ranking, nothing stored (not in the caderneta), nothing sent but its own events. It reads primeira-vez.json
 * (tools/primeira-vez.mjs) the first time it opens; with no file it says so and links the CNE, and never shows a question of ours.
 * The cards, the answers and the verdicts all come from the file; this module writes none of them.
 */
export function createPrimeira(S: Shared): Game & { enter(): void } {
  const { esc, dt, dots, shuffled, cardShell, bindSwipe, flipIn, bar, toast, render, resetAnim, scr, track } = S;

  const fresh = (): PState => ({ load: 'idle', pool: [], round: [], i: 0, said: [], rev: false, justRev: false, step: 'play' });
  let P = fresh();
  const word = (v: Said): string => v === 'sim' ? 'Sim' : 'Não';
  const deal = (): void => { P = { ...fresh(), load: 'ready', pool: P.pool, round: drawRound(P.pool, shuffled) }; };
  /** The CNE's answer, word for word: one paragraph per line of the page. */
  const answerOf = (c: PrimeiraCard): string => c.a.split('\n').map(l => `<p>${esc(l)}</p>`).join('');
  const sourceOf = (c: PrimeiraCard): string => `<a class="src" href="${esc(c.url)}" target="_blank" rel="noopener">Ver na página da CNE ↗</a>`;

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
      const c = P.round[P.i], said = P.said[P.i], right = said === c.verdict;
      // Plain words, no verdict boxes in red or green; the colour is only on the small stamp the card wears while it is swiped.
      const back = P.rev ? `<div class="fb"><p class="fb-say"><b>${right ? 'Certo.' : `Afinal, ${c.verdict === 'sim' ? 'sim' : 'não'}.`}</b> <span>A CNE responde:</span></p>${answerOf(c)}
        <details class="rule"><summary>Fonte</summary><p class="fb-meta">Pergunta e resposta da Comissão Nacional de Eleições, palavra por palavra. Verificado a ${dt(c.verified)}.</p>${sourceOf(c)}</details></div>` : '';
      const front = `<div class="q-theme">Pergunta da CNE</div>
        <h2 class="q-title">${esc(c.q)}</h2><p class="q-date">Sim ou não? A resposta oficial vem a seguir.</p>`;
      return `<div class="scr"><div class="q-top"><b>${P.i + 1} de ${ROUND}</b>${dots(ROUND, P.i, P.rev)}</div>
        ${cardShell(front, '<span class="stamp st-r">Sim</span><span class="stamp st-l">Não</span>', { rev: P.rev, justRev: P.justRev, back, last: P.i + 1 >= ROUND })}
        ${P.rev ? `<button class="btn primary wide" data-act="next">${P.i + 1 < ROUND ? 'Seguinte →' : 'Ver o resultado'}</button>`
          : '<div class="hint"><span>‹ Não</span><span>Sim ›</span></div><div class="ans two"><button class="btn" data-act="ans" data-arg="C">Não</button><button class="btn" data-act="ans" data-arg="F">Sim</button></div>'}</div>`;
    },
    end(): string {
      const rows = P.round.map((c, k) => {
        const said = P.said[k], right = said === c.verdict;
        return `<details class="rule" data-keep="pv-${esc(c.id)}"><summary>${esc(c.q)}</summary>
          <p class="fb-meta">Disseste <b>${word(said)}</b> · ${right ? 'certo' : `afinal, ${word(c.verdict).toLowerCase()}`}. A CNE responde:</p>${answerOf(c)}${sourceOf(c)}</details>`;
      }).join('');
      return `<div class="scr"><div class="dec"><p class="dec-k">Posso votar?</p><h2 style="font-size:28px">Sabias ${scoreRound(P.round, P.said)} de ${ROUND}.</h2>
        <p class="cert">As perguntas e as respostas são da Comissão Nacional de Eleições, palavra por palavra.</p>
        <div class="pv-rows">${rows}</div>
        <div class="endbtns"><button class="btn primary wide" data-act="share">Partilhar o jogo</button><button class="btn wide" data-act="home">Jogar outro jogo</button><button class="btn wide" data-act="restart">De novo</button></div></div></div>`;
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
          P.said[P.i] = arg === 'F' ? 'sim' : 'nao'; P.rev = true; P.justRev = true; break;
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
      if (P.load !== 'ready' || P.step !== 'play') return;
      if (flipIn(P)) return;
      bindSwipe(v => this.act('ans', v), true);
    }
  };

  return Primeira;
}
