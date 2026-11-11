import { Game, Shared } from './vota-tu-shared';

/* The hub: the three games and the caderneta (each game's last result, kept only in this browser). */
export function createHub(S: Shared): Game {
  const { PARTIES, NEUTRAL, esc, list, CAD, toast, render } = S;

  /* Hub: one game is featured, drawn at random once per visit, so the order is never an editorial choice. */
  const FEATURED = Math.floor(Math.random() * 3);
  /** "Íman": you are the dot in the middle; three neutral dots drift in, the rest drift away and fade. Neutral colours on purpose: no party is shown as closer. */
  function imanPic(): string {
    const dots = NEUTRAL.map((c, i) => {
      const a = 2 * Math.PI * i / 10 - Math.PI / 2, j = [1, 4, 8].indexOf(i), b = 2 * Math.PI * j / 3 - Math.PI / 2;
      const x0 = 50 + 32 * Math.cos(a), y0 = 50 + 36 * Math.sin(a);
      const x2 = j < 0 ? 50 + 46 * Math.cos(a) : 50 + 11 * Math.cos(b), y2 = j < 0 ? 50 + 48 * Math.sin(a) : 50 + 15 * Math.sin(b);
      return `<i class="${j < 0 ? '' : 'p'}" style="--c:${c};--x0:${x0.toFixed(1)}%;--y0:${y0.toFixed(1)}%;--x2:${x2.toFixed(1)}%;--y2:${y2.toFixed(1)}%;--d:${(i * .06).toFixed(2)}s"></i>`;
    }).join('');
    return `<span class="pic pic-fg" aria-hidden="true"><span class="ring"></span><span class="you"></span>${dots}</span>`;
  }
  const Hub = {
    view(): string {
      const row = (k: 'funil' | 'cartas' | 'cegas', label: string) => `<div class="cad-row ${CAD[k] ? '' : 'empty'}"><span>${label}</span><span>${CAD[k] ? esc(CAD[k]) : 'ainda não jogaste'}</span></div>`;
      const sets = [CAD.funilP, CAD.cartasP, CAD.cegasP];
      const all3 = sets.every(Array.isArray) ? PARTIES.filter(p => sets.every(l => (l as string[]).includes(p))) : null;
      const games = [
        { id: 'funil', pic: imanPic(), t: 'Funil', d: 'Do que te preocupa até um partido.', m: '8 cartas, linhas vermelhas e, se preciso, uma final · 4 min' },
        { id: 'cartas', pic: '<span class="pic pic-c" aria-hidden="true"><i></i><i></i><i></i></span>', t: 'Cartas', d: 'Desliza leis reais. Vê quem fica com as tuas cartas.', m: '10 cartas · 1 min' },
        { id: 'cegas', pic: '<span class="pic pic-b" aria-hidden="true"><span></span><span></span><span class="r"></span><span></span></span>', t: 'Às cegas', d: 'Todos os autores, sem nomes, num quadro de taça. Escolhe. No fim, tiras as tarjas.', m: 'Quadro de taça · 13 a 16 escolhas · 5 min' }
      ];
      const f = games[FEATURED], rest = games.filter((_, i) => i !== FEATURED);
      return `<div class="scr hub"><div class="hh"><h1>Não sabes em quem votar?</h1><p class="lede">Três jogos com iniciativas reais do Parlamento.</p></div>
        <a class="primer" href="/explicador/"><span class="pk" aria-hidden="true">?</span><span class="t"><b>Antes de jogar: como funciona o Parlamento?</b><span>Quatro histórias curtas, de desliza e vê: partidos, governo, como nasce uma lei e como se vota.</span></span><span class="go" aria-hidden="true">→</span></a>
        <button type="button" class="primer" data-act="open" data-arg="primeira"><span class="pk" aria-hidden="true">?</span><span class="t"><b>Primeira vez a votar? Testa: posso votar?</b><span>Seis perguntas da Comissão Nacional de Eleições, com as respostas oficiais.</span></span><span class="go" aria-hidden="true">→</span></button>
        ${S.hooks.journeyOn() ? '<p class="resume"><button type="button" class="link" data-act="resume">Continuar o teu percurso →</button></p>' : ''}
        <div class="gB">
          <button class="feat" data-act="open" data-arg="${f.id}">${f.pic}<span class="t"><span class="kick">Para começar</span><b>${f.t}</b><span>${f.d}</span><small>${f.m}</small><span class="btn primary">Jogar ${f.t}</span></span></button>
          <div class="side">
            ${rest.map(g => `<button class="door" data-act="open" data-arg="${g.id}">${g.pic}<span class="t"><b>${g.t}</b><span>${g.d}</span><small>${g.m}</small></span></button>`).join('')}
            <div class="cad"><h2>A tua caderneta</h2>${row('funil', 'Funil')}${row('cartas', 'Cartas')}${row('cegas', 'Às cegas')}
              ${all3 ? `<div class="cad-row"><span>Em 3 de 3</span><span>${all3.length ? list(all3) : 'nenhum partido'}</span></div>` : ''}
              <p>Fica só neste aparelho. Não é uma recomendação de voto. «Em 3 de 3»: partidos que aparecem no resultado dos três jogos (no Às cegas, o campeão; uma proposta do Governo conta pelo partido com mais deputados entre os que votaram a favor).</p></div>
            <a class="cad-reg" href="/vota-tu/registo">O meu registo →</a>
          </div>
        </div></div>` + toast();
    },
    act(): void { render(false); },
    after(): void { /* nothing to bind */ }
  };

  return Hub;
}
