import { Game, Shared } from './vota-tu-shared';
import { CHAPTERS } from './vota-tu-percurso';
import { CITIZEN, pontos } from './pontos';

/** «Caso aberto» on its door: three grey suspects (never a party colour here), a «?» over the middle one. */
const QUEM_PIC = `<span class="pic pic-q" aria-hidden="true"><svg viewBox="0 0 300 150" preserveAspectRatio="xMidYMid meet">${pontos({ cx: 78, cy: 88, r: 30, fill: CITIZEN[1], blink: 4.1 })}${pontos({ cx: 150, cy: 84, r: 34, fill: CITIZEN[0], mouth: 'open', blink: 3.7, delay: 1.1 })}${pontos({ cx: 222, cy: 88, r: 30, fill: CITIZEN[1], blink: 5, delay: 2.2 })}<text x="150" y="40">?</text></svg></span>`;

/**
 * The Vota tu page: three doors (docs/design.md §10.1). «Decidir» is the big one, the 15-minute journey with its six acts
 * on a timeline; «Perceber» holds the two explainers and «Posso votar?»; «Jogar» holds the games on their own, A dois, the
 * caderneta and the record. The games' order is drawn at random once per visit, so it is never an editorial choice.
 */
export function createHub(S: Shared, percurso: () => { timeline(ch: number, done: boolean): string; progress(): { ch: number; started: boolean }; inProgress(): boolean }): Game {
  const { UNITS, UNITS_ALL, unitOf, setField, fieldIsAll, nameOf, esc, list, CAD, toast, render } = S;
  const ORDER = S.shuffled([0, 1, 2, 3, 4, 5]);
  return {
    view(): string {
      const pr = percurso(), { ch, started } = pr.progress(), going = started && pr.inProgress();
      const row = (k: 'funil' | 'cartas' | 'cegas', label: string) => `<div class="cad-row ${CAD[k] ? '' : 'empty'}"><span>${label}</span><span>${CAD[k] ? esc(CAD[k]) : 'ainda não jogaste'}</span></div>`;
      const sets = [CAD.funilP, CAD.cartasP, CAD.cegasP];
      const all3 = sets.every(Array.isArray) ? UNITS_ALL.filter(p => sets.every(l => (l as string[]).some(c => unitOf(c) === p))) : null;
      const games = [
        { id: 'funil', pic: S.imanPic(), t: 'Funil', d: 'Quem sobrevive às minhas linhas vermelhas?', m: '4 min' },
        { id: 'cartas', pic: '<span class="pic pic-c" aria-hidden="true"><i></i><i></i><i></i></span>', t: 'Cartas', d: 'Rápido: quem vota como eu?', m: '1 min' },
        { id: 'cegas', pic: '<span class="pic pic-b" aria-hidden="true"><span></span><span></span><span class="r"></span><span></span></span>', t: 'Às cegas', d: 'O que prefiro quando não vejo quem?', m: '5 min' },
        { id: 'quem', pic: QUEM_PIC, t: 'Caso aberto', d: 'Sei quem escreve o que eu quero?', m: '5 min' },
        // «Diz e faz» on real data: a door of this engine (its address /vota-tu/diz-e-faz opens the same page straight into it).
        { id: 'diz', pic: '<span class="pic pic-dz" aria-hidden="true"><i class="w">«»</i><i class="a"><b></b></i></span>', t: 'Diz e faz', d: 'O que escreveram e o que propuseram: quem diz o que eu quero, e quem faz?', m: '4 min' },
        { id: 'mini', pic: '<span class="pic pic-c" aria-hidden="true"><i></i><i></i><i></i></span>', t: 'Questionário', d: '10 perguntas sobre a tua vida: leis reais, Sim ou Não.', m: '3 min' }
      ];
      const tile = (g: { id: string; href?: string; pic: string; t: string; d: string; m: string }) => {
        const inner = `${g.pic}<span class="t"><b>${g.t}</b><span>${g.d}</span><small>${g.m}</small></span>`;
        return g.href ? `<a class="dr-game" href="${g.href}">${inner}</a>` : `<button type="button" class="dr-game" data-act="open" data-arg="${g.id}">${inner}</button>`;
      };
      return `<div class="scr hub doors"><div class="hh"><h1>Vota tu</h1><p class="lede">Leis reais do Parlamento, sem saberes quem as propôs. Tu respondes; os votos registados contam.</p></div>
        <section class="dr-big" aria-labelledby="dr-dec"><div class="dr-top"><span class="kick">Decidir · 15 min</span><h2 id="dr-dec">O teu percurso</h2>
          <p>8 atos, do que queres mudar até ao dia em que votas. Cada um mede-te de outra maneira; as candidaturas só ganham nome a meio.</p></div>
          ${pr.timeline(going ? ch : 0, false)}
          <button type="button" class="btn primary wide" data-act="open" data-arg="percurso">${going ? `Continuar no ato ${[1, 2, 3, 4, 5, 6, 6, 7, 8][Math.min(ch, 8)]}` : 'Começar o percurso'}</button></section>
        <section class="dr-s" aria-labelledby="dr-per"><div class="dr-sh"><span class="kick">Perceber</span><h2 id="dr-per">Antes de decidir</h2></div><div class="dr-lines">
            <a class="dr-line" href="/explicador/"><span class="pk" aria-hidden="true">?</span><span class="t"><b>Como funciona o Parlamento</b><span>4 histórias curtas · 4 min</span></span><span class="go" aria-hidden="true">→</span></a>
            <a class="dr-line" href="/o-que-defendem"><span class="pk" aria-hidden="true">«»</span><span class="t"><b>O que defendem os partidos</b><span>Nove programas lado a lado, tema a tema</span></span><span class="go" aria-hidden="true">→</span></a>
            <a class="dr-line" href="/explicador/4-voto.html"><span class="pk" aria-hidden="true">✓</span><span class="t"><b>Como se vota</b><span>Animação · 2 min</span></span><span class="go" aria-hidden="true">→</span></a>
            <button type="button" class="dr-line" data-act="open" data-arg="primeira"><span class="pk" aria-hidden="true">?</span><span class="t"><b>Posso votar?</b><span>6 perguntas da CNE · 1 min</span></span><span class="go" aria-hidden="true">→</span></button></div></section>
        <section class="dr-s" aria-labelledby="dr-jog"><div class="dr-sh"><span class="kick">Jogar</span><h2 id="dr-jog">Um jogo de cada vez</h2></div>
            <div class="dr-games">${ORDER.map(i => tile(games[i])).join('')}<button type="button" class="dr-game" data-act="open" data-arg="duo">${S.twoPic()}<span class="t"><b>A dois</b><span>Onde nos separamos, e quem está entre nós?</span><small>6 min</small></span></button></div></section>
        <section class="dr-s" aria-labelledby="dr-set"><div class="dr-sh"><span class="kick">Só neste aparelho</span><h2 id="dr-set">O teu espaço</h2></div><div class="dr-set">
            <details class="rule campo" data-keep="campo"><summary>Quem queres comparar? <small>${fieldIsAll() ? 'todos' : `${UNITS.length} de ${UNITS_ALL.length}`}</small></summary><p class="small muted">Todos os jogos contam só os partidos que deixares marcados. Cada candidatura é um só lugar (a AD é a coligação do PSD e do CDS-PP, que no Parlamento votam separados). No mínimo 2.</p><div class="campo-l">${UNITS_ALL.map(u => `<button type="button" class="btn ${UNITS.includes(u) ? 'primary' : ''}" data-act="field" data-arg="${esc(u)}" aria-pressed="${UNITS.includes(u)}">${esc(u)}${S.GROUPS_OF(u).length > 1 ? `<small> ${esc(nameOf(u))}</small>` : ''}</button>`).join('')}</div>${fieldIsAll() ? '' : '<button type="button" class="link" data-act="field-all">Marcar todos</button>'}</details>
            <details class="rule cad"><summary>A tua caderneta</summary>${row('funil', 'Funil')}${row('cartas', 'Cartas')}${row('cegas', 'Às cegas')}
              ${all3 ? `<div class="cad-row"><span>Em 3 de 3</span><span>${all3.length ? list(all3) : 'nenhum partido'}</span></div>` : ''}
              <p>Fica só neste aparelho. «Em 3 de 3»: partidos que aparecem no resultado dos três jogos (no Às cegas, o campeão; uma proposta do Governo conta pela candidatura que forma o Governo; o PSD e o CDS-PP contam como AD).</p></details>
            <a class="cad-reg" href="/vota-tu/registo"><span>O meu registo</span><span aria-hidden="true">→</span></a></div></section>
        <p class="not">Nada aqui é uma recomendação de voto. Os resultados são contagens das tuas respostas, com regras publicadas.</p></div>` + toast();
    },
    act(a: string, arg: unknown): void {
      if (a === 'field-all') setField(null);
      else if (a === 'field') {
        const u = String(arg), on = UNITS.includes(u), next = on ? UNITS.filter(x => x !== u) : [...UNITS, u];
        if (next.length < 2) { S.ui.toast = 'Tem de ficarem pelo menos 2 partidos.'; render(false); return; }
        setField(next);
      }
      render(false);
    },
    after(): void { /* nothing to bind */ }
  };
}
