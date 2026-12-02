import { Game, Shared } from './vota-tu-shared';
import { CHAPTERS } from './vota-tu-percurso';
import { CITIZEN, pontos } from './pontos';
import { ALL_GAMES, DEFENDEM, GROUPS, PERCURSO, VtGame, VtGroup } from './catalogo';
import { REGISTO_KEY } from '../../core/reader/registo-rules';

/** Is there any answer in this browser's voting record? (The record itself is RegistoService's; this only asks whether it exists.) */
const hasRecord = (): boolean => { try { return !!localStorage.getItem(REGISTO_KEY); } catch { return false; } };

/** «Caso aberto» on its door: three grey suspects (never a party colour here), a «?» over the middle one. */
const QUEM_PIC = `<span class="pic pic-q" aria-hidden="true"><svg viewBox="0 0 300 150" preserveAspectRatio="xMidYMid meet">${pontos({ cx: 78, cy: 88, r: 30, fill: CITIZEN[1], blink: 4.1 })}${pontos({ cx: 150, cy: 84, r: 34, fill: CITIZEN[0], mouth: 'open', blink: 3.7, delay: 1.1 })}${pontos({ cx: 222, cy: 88, r: 30, fill: CITIZEN[1], blink: 5, delay: 2.2 })}<text x="150" y="40">?</text></svg></span>`;

/** «O que defendem» on its door: five grey speakers in a row (never a party colour here), a speech mark over the middle one. */
const DEF_PIC = `<span class="pic pic-def" aria-hidden="true"><svg viewBox="0 0 300 150" preserveAspectRatio="xMidYMid meet">${[46, 98, 150, 202, 254].map((cx, i) => pontos({ cx, cy: 96, r: i === 2 ? 26 : 21, fill: CITIZEN[i % 2], mouth: i === 2 ? 'open' : undefined, blink: 3.6 + i * .7, delay: i * .5 })).join('')}<g transform="translate(150 38)"><rect x="-24" y="-17" width="48" height="30" rx="9" fill="currentColor"/><path d="M-10 13 l4 8 6-8z" fill="currentColor"/><text x="0" y="5" text-anchor="middle">«»</text></g></svg></span>`;

/**
 * The Vota tu page (docs/design.md §13.1, reorganised 28-11-2026 from catalogo.ts): one door per kind of thing, so a reader sees
 * what each is for. «Decidir» is the big one, the 15-minute journey with its acts on a timeline; «Consultar» is «O que defendem»,
 * a tool and not a game (no points, no result); «Jogar» holds the seven games in three groups by what they ask (about you, about
 * the parties, with someone), shortest first in each group; «Perceber» the explainers and «Posso votar?»; then «O que guardaste» (was «O teu espaço»). Round 2 of the testers (28-11-2026): no jump row (it repeated the sections), no heading over the one O que defendem card, and only the first group of games open, the other two behind «Ver mais N jogos».
 */
export function createHub(S: Shared, percurso: () => { timeline(ch: number, done: boolean): string; progress(): { ch: number; started: boolean }; inProgress(): boolean }): Game {
  const { UNITS, UNITS_ALL, unitOf, setField, fieldIsAll, nameOf, esc, list, CAD, toast, render } = S;
  return {
    view(): string {
      const pr = percurso(), { ch, started } = pr.progress(), going = started && pr.inProgress();
      const row = (k: 'funil' | 'cartas' | 'cegas', label: string) => `<div class="cad-row ${CAD[k] ? '' : 'empty'}"><span>${label}</span><span>${CAD[k] ? esc(CAD[k]) : 'ainda não jogaste'}</span></div>`;
      const sets = [CAD.funilP, CAD.cartasP, CAD.cegasP];
      const all3 = sets.every(Array.isArray) ? UNITS_ALL.filter(p => sets.every(l => (l as string[]).some(c => unitOf(c) === p))) : null;
      const pics: Record<string, () => string> = {
        funil: () => S.imanPic(), cartas: () => S.maioriaPic(), quem: () => QUEM_PIC, duo: () => S.twoPic(),
        cegas: () => '<span class="pic pic-b" aria-hidden="true"><span></span><span></span><span class="r"></span><span></span></span>',
        claras: () => '<span class="pic pic-dz" aria-hidden="true"><i class="w">«»</i><i class="a"><b></b></i></span>',
        mini: () => '<span class="pic pic-c" aria-hidden="true"><i></i><i></i><i></i></span>'
      };
      // The question leads (what you get out of it); the name and the minutes are the tag above it.
      const tile = (g: VtGame) => `<button type="button" class="dr-game" data-act="open" data-arg="${g.id}">${pics[g.id]?.() ?? ''}<span class="t"><small>${g.name} · ${g.min} min${g.id === ALL_GAMES[0].id ? ' <em class="dr-start">Começa aqui</em>' : ''}</small><b>${g.ask}</b><span>${g.text}</span></span></button>`;
      const group = (g: VtGroup) => `<div class="dr-grp g-${g.key}"><h3>${g.title} <span>${g.kick}</span></h3><div class="dr-games">${g.games.map(tile).join('')}</div></div>`;
      // «O que guardaste» only once something is: a game result or an answer (testers, round 3: an empty block of folds read as noise).
      // Before that, only the one setting stays, as a single quiet row.
      const saved = Object.keys(CAD).length > 0 || hasRecord();
      const campoRow = `<details class="rule campo" data-keep="campo"><summary>Partidos nos jogos <small>${fieldIsAll() ? 'todos' : `${UNITS.length} de ${UNITS_ALL.length}`}</small></summary><p class="small muted">Todos os jogos contam só os partidos que deixares marcados. Cada candidatura é um só lugar (a AD é a coligação do PSD e do CDS-PP, que no Parlamento votam separados). No mínimo 2.</p><div class="campo-l">${UNITS_ALL.map(u => `<button type="button" class="btn ${UNITS.includes(u) ? 'primary' : ''}" data-act="field" data-arg="${esc(u)}" aria-pressed="${UNITS.includes(u)}">${esc(u)}${S.GROUPS_OF(u).length > 1 ? `<small> ${esc(nameOf(u))}</small>` : ''}</button>`).join('')}</div>${fieldIsAll() ? '' : '<button type="button" class="link" data-act="field-all">Marcar todos</button>'}</details>`;
      const rest_ = `
            <details class="rule cad"><summary>Resultados dos jogos <small>o último de cada jogo</small></summary>${row('funil', 'Linhas vermelhas')}${row('cartas', 'Maioria')}${row('cegas', 'Às cegas')}
              ${all3 ? `<div class="cad-row"><span>Em 3 de 3</span><span>${all3.length ? list(all3) : 'nenhum partido'}</span></div>` : ''}
              <p>Fica só neste aparelho. «Em 3 de 3»: partidos que aparecem no resultado dos três jogos (no Às cegas, o campeão; uma proposta do Governo conta pela candidatura que forma o Governo; o PSD e o CDS-PP contam como AD).</p></details>
            <a class="cad-reg" href="/vota-tu/registo"><span>As tuas respostas <small>todas as leis em que votaste</small></span><span aria-hidden="true">→</span></a>`;
      return `<div class="scr hub doors"><div class="hh"><h1>Vota tu</h1><p class="lede">Leis reais, sem o nome de quem as propôs. Tu votas; no fim vês quem votou como tu.</p></div>
        <section class="dr-big" aria-labelledby="dr-dec"><div class="dr-top"><span class="kick">Decidir · ${PERCURSO.min} min</span><h2 id="dr-dec">${PERCURSO.name}</h2>
          <p>${PERCURSO.text}</p></div>
          ${pr.timeline(going ? ch : 0, false)}
          <button type="button" class="btn primary wide" data-act="open" data-arg="percurso">${going ? `Continuar no ato ${[1, 2, 3, 4, 5, 6, 6, 7, 8][Math.min(ch, 8)]}` : 'Começar o percurso'}</button></section>
        <section class="dr-s" aria-label="${DEFENDEM.name}">
          <a class="dr-tool" href="${DEFENDEM.href}">${DEF_PIC}<span class="t"><small>${DEFENDEM.name} · não é um jogo</small><b>${DEFENDEM.ask}</b><span>${DEFENDEM.text}</span></span><span class="go">Abrir <span aria-hidden="true">→</span></span></a></section>
        <section class="dr-s" aria-labelledby="dr-jog"><div class="dr-sh"><h2 id="dr-jog">Jogos: um jogo, uma pergunta</h2></div>
          ${group(GROUPS[0])}
          <details class="dr-more" data-keep="more"><summary>Ver mais ${GROUPS.slice(1).reduce((n, g) => n + g.games.length, 0)} jogos <small>sobre os partidos e a dois</small></summary>${GROUPS.slice(1).map(group).join('')}</details>
          ${saved ? '' : `<div class="dr-set solo">${campoRow.replace('<summary>Partidos nos jogos <small>', '<summary>Jogar só com alguns partidos? <small>agora: ')}</div>`}</section>
        <section class="dr-s" aria-labelledby="dr-per"><div class="dr-sh"><h2 id="dr-per">Antes de decidir</h2></div><div class="dr-lines">
            <a class="dr-line" href="/explicador/"><span class="pk" aria-hidden="true">?</span><span class="t"><b>Como funciona o Parlamento</b><span>4 histórias curtas · 4 min</span></span><span class="go" aria-hidden="true">→</span></a>
            <a class="dr-line" href="/explicador/4-voto.html"><span class="pk" aria-hidden="true">✓</span><span class="t"><b>Como se vota</b><span>Animação · 2 min</span></span><span class="go" aria-hidden="true">→</span></a>
            <button type="button" class="dr-line" data-act="open" data-arg="primeira"><span class="pk" aria-hidden="true">?</span><span class="t"><b>Posso votar?</b><span>6 perguntas da CNE · 1 min</span></span><span class="go" aria-hidden="true">→</span></button></div></section>
        ${saved ? `<section class="dr-s" aria-labelledby="dr-set"><div class="dr-sh"><span class="kick">Só neste aparelho</span><h2 id="dr-set">O que guardaste</h2></div><div class="dr-set">
            ${campoRow}${rest_}</div></section>` : ''}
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
