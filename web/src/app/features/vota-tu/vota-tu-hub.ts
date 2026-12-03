import { Game, Shared } from './vota-tu-shared';
import { actOf } from './vota-tu-percurso';
import { CITIZEN, phoneShape, pontos, pontosMouth } from './pontos';
import { ALL_GAMES, DEFENDEM, PERCURSO, VtGame } from './catalogo';
import { REGISTO_KEY } from '../../core/reader/registo-rules';

/** Is there any answer in this browser's voting record? (The record itself is RegistoService's; this only asks whether it exists.) */
const hasRecord = (): boolean => { try { return !!localStorage.getItem(REGISTO_KEY); } catch { return false; } };

/** «O que defendem» on its door: five grey speakers in a row (never a party colour here), a speech mark over the middle one. */
const DEF_PIC = `<span class="pic pic-def" aria-hidden="true"><svg viewBox="0 0 300 150" preserveAspectRatio="xMidYMid meet">${[46, 98, 150, 202, 254].map((cx, i) => pontos({ cx, cy: 96, r: i === 2 ? 26 : 21, fill: CITIZEN[i % 2], mouth: i === 2 ? 'open' : undefined, blink: 3.6 + i * .7, delay: i * .5 })).join('')}<g transform="translate(150 38)"><rect x="-24" y="-17" width="48" height="30" rx="9" fill="currentColor"/><path d="M-10 13 l4 8 6-8z" fill="currentColor"/><text x="0" y="5" text-anchor="middle">«»</text></g></svg></span>`;

/* The two game tiles drawn here (owner, 3-12-2026, picked from docs/prototipos/miniaturas-jogos). Motion is CSS transitions only
   (vota-tu.component.css, «Hub, third pass»), like the card fan, Às cegas and Faz maioria: the picture opens out while the tile is
   pointed at and folds back when the pointer leaves. Nothing loops. */
const INK = '#1C2621', YEL = '#FFD500', GRN = '#046A38', ODM = '#B9CFC3', LS = '#C9D1CC';
const tick = (x: number, y: number, s = 1, c = '#fff', w = 2.6): string =>
  `<path d="M${x - 5.5 * s} ${y}l${4 * s} ${4 * s} ${7 * s} ${-8 * s}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
const lines = (x: number, y: number, ws: number[]): string => ws.map((w, i) => `<rect x="${x}" y="${y + i * 7}" width="${w}" height="3" rx="1.5" fill="${LS}"/>`).join('');

/**
 * «Dizem e fazem?»: at rest a hand of three cards fanned on the dark table, «diz» in front, «propõe» and «vota» (a ballot with a green ✓)
 * showing behind it. Pointed at, the hand opens into a row in one smooth move; the labels and arrows appear and the ✓ stamp lands.
 * Cards are drawn at their open places and folded into the hand by CSS; «vota» first so «diz» is in front. Each card has a thin
 * edge so overlapping cards read as cards. No bet coin (owner).
 */
const DZ_PIC = (() => {
  const card = (cx: number, face: string, label: string, cls: string) =>
    `<g class="${cls} fb"><rect x="${cx - 20}" y="28" width="40" height="54" rx="5" fill="#fff" stroke="#2C5E47" stroke-width="1.2"/>${face}</g><text class="lb dz-lb ${cls}l" x="${cx}" y="98" fill="${ODM}">${label}</text>`;
  const chev = (x: number, cls: string) => `<path class="dz-ar ${cls}" d="M${x - 3} 51l5 4-5 4" stroke="${YEL}" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  return `<span class="pic pic-dz" aria-hidden="true"><svg viewBox="0 12 200 96" preserveAspectRatio="xMidYMid meet">` +
    card(148, `<rect x="138" y="40" width="20" height="20" rx="2.5" fill="none" stroke="${INK}" stroke-width="2"/>${tick(148, 50, .8, GRN, 2.8)}<rect x="137" y="67" width="22" height="3" rx="1.5" fill="${LS}"/>`, 'vota', 'dz-c3') +
    card(100, `<rect x="88" y="38" width="24" height="4" rx="2" fill="${YEL}"/>${lines(88, 48, [22, 18, 24, 14])}`, 'propõe', 'dz-c2') +
    card(52, `<rect x="38" y="44" width="28" height="18" rx="6" fill="${INK}"/><path d="M43 61l0 7 7-7z" fill="${INK}"/><text x="52" y="57" font-size="11" fill="#fff">«»</text>`, 'diz', 'dz-c1') +
    chev(76, 'dz-r1') + chev(124, 'dz-r2') +
    `<g class="dz-st fb"><circle cx="166" cy="32" r="10" fill="${GRN}" stroke="#fff" stroke-width="2"/>${tick(166, 32, .9)}</g></svg></span>`;
})();

/**
 * «A dois»: at rest two Pontos (citizen greys, never a party colour) side by side, smiling, the one phone between them. Pointed at,
 * they move apart, the smiles open, a ✓ rises over one and a ✕ over the other, and the yellow «≠» lands between them: where you disagree.
 * Each person is drawn once (open mouth) and the smile is laid over it, so nothing cross-fades a whole person (owner: «flickering»).
 */
const DUO_PIC = (() => {
  const person = (o: { cx: number; fill: string; blink: number; delay?: number }, cls: string) => {
    const p = { cy: 78, r: 26, ...o };
    return `<g class="${cls}">${pontos({ ...p, mouth: 'open' })}<g class="du-calm"><circle cx="${p.cx}" cy="85.8" r="6" fill="${p.fill}"/>${pontosMouth({ ...p, mouth: 'smile' })}</g></g>`;
  };
  const bub = (x: number, dot: number, inner: string, cls: string) =>
    `<g class="du-b ${cls} fb"><circle cx="${dot}" cy="44" r="2.2" fill="#fff" stroke="${INK}" stroke-width="1.2"/><circle cx="${x}" cy="28" r="11" fill="#fff" stroke="${INK}" stroke-width="1.8"/>${inner}</g>`;
  return `<span class="pic pic-duo" aria-hidden="true"><svg viewBox="0 12 200 96" preserveAspectRatio="xMidYMid meet">` +
    person({ cx: 48, fill: CITIZEN[0], blink: 3.9 }, 'du-l') + person({ cx: 152, fill: CITIZEN[1], blink: 5.1, delay: 1.7 }, 'du-r') +
    bub(64, 60, tick(64, 28, .75, GRN), 'du-b1') +
    bub(136, 140, `<path d="M132 24L140 32M140 24L132 32" stroke="#8E2A20" stroke-width="2.6" stroke-linecap="round"/>`, 'du-b2') +
    `<g class="du-sign fb"><circle cx="100" cy="46" r="10" fill="${YEL}"/><text x="100" y="51" font-size="15" fill="${INK}">≠</text></g>` +
    `<g transform="translate(100 92)">${phoneShape(1.15)}</g></svg></span>`;
})();

/**
 * The Vota tu page (docs/design.md §13.1, reorganised 28-11-2026 from catalogo.ts): one door per kind of thing, so a reader sees
 * what each is for. «Decidir» is the big one, the 15-minute journey with its acts on a timeline; «Consultar» is «O que defendem»,
 * a tool and not a game (no points, no result); «Jogar» holds the six games in three groups by what they ask (about you, about
 * the parties, with someone), shortest first in each group; «Perceber» the explainers and «Posso votar?»; then «O que guardaste» (was «O teu espaço»). Round 2 of the testers (28-11-2026): no jump row (it repeated the sections), no heading over the one O que defendem card, and only the first group of games open, the other two behind «Ver mais N jogos».
 */
export function createHub(S: Shared, percurso: () => { timeline(ch: number, done: boolean): string; progress(): { ch: number; started: boolean }; inProgress(): boolean }): Game {
  const { UNITS_ALL, unitOf, esc, list, CAD, toast, render } = S;
  return {
    view(): string {
      const pr = percurso(), { ch, started } = pr.progress(), going = started && pr.inProgress();
      const row = (k: 'funil' | 'cartas' | 'cegas', label: string) => `<div class="cad-row ${CAD[k] ? '' : 'empty'}"><span>${label}</span><span>${CAD[k] ? esc(CAD[k]) : 'ainda não jogaste'}</span></div>`;
      const sets = [CAD.funilP, CAD.cartasP, CAD.cegasP];
      const all3 = sets.every(Array.isArray) ? UNITS_ALL.filter(p => sets.every(l => (l as string[]).some(c => unitOf(c) === p))) : null;
      const pics: Record<string, () => string> = {
        funil: () => S.imanPic(true), cartas: () => S.maioriaPic(), duo: () => DUO_PIC,
        cegas: () => '<span class="pic pic-b" aria-hidden="true"><span></span><span></span><span class="r"></span><span></span></span>',
        claras: () => DZ_PIC,
        mini: () => '<span class="pic pic-c" aria-hidden="true"><i></i><i></i><i></i></span>'
      };
      // The question leads (what you get out of it); the name and the minutes are the tag above it.
      const tile = (g: VtGame) => `<button type="button" class="dr-game" data-act="open" data-arg="${g.id}">${pics[g.id]?.() ?? ''}<span class="t"><small>${g.name} · ${g.min} min${g.id === ALL_GAMES[0].id ? ' <em class="dr-start">Começa aqui</em>' : ''}</small><b>${g.ask}</b><span>${g.text}</span></span></button>`;
      // «O que guardaste» only once something is: a game result or an answer (testers, round 3: an empty block of folds read as noise).
      // No party picker here (owner, 3-12-2026): each game asks «Com quem jogas?» on its own first screen.
      const saved = Object.keys(CAD).length > 0 || hasRecord();
      const rest_ = `
            <details class="rule cad"><summary>Resultados dos jogos <small>o último de cada jogo</small></summary>${row('funil', 'Linhas vermelhas')}${row('cartas', 'Faz maioria')}${row('cegas', 'Às cegas')}
              ${all3 ? `<div class="cad-row"><span>Em 3 de 3</span><span>${all3.length ? list(all3) : 'nenhum partido'}</span></div>` : ''}
              <p>Fica só neste aparelho. «Em 3 de 3»: partidos que aparecem no resultado dos três jogos (no Às cegas, o campeão; uma proposta do Governo conta pela candidatura que forma o Governo; o PSD e o CDS-PP contam como AD).</p></details>
            <a class="cad-reg" href="/vota-tu/registo"><span>As tuas respostas <small>todas as leis em que votaste</small></span><span aria-hidden="true">→</span></a>`;
      return `<div class="scr hub doors"><div class="hh"><h1>Vota tu</h1><p class="lede">Leis reais, sem o nome de quem as propôs. Tu votas; no fim vês quem votou como tu.</p></div>
        <section class="dr-big" aria-labelledby="dr-dec"><div class="dr-top"><span class="kick">Decidir · ${PERCURSO.min} min</span><h2 id="dr-dec">${PERCURSO.name}</h2>
          <p>${PERCURSO.text}</p></div>
          ${pr.timeline(going ? ch : 0, false)}
          <button type="button" class="btn primary wide" data-act="open" data-arg="percurso">${going ? (actOf(ch) ? `Continuar no ato ${actOf(ch)}` : 'Continuar') : 'Começar o percurso'}</button></section>
        <section class="dr-s" aria-label="${DEFENDEM.name}">
          <a class="dr-tool" href="${DEFENDEM.href}">${DEF_PIC}<span class="t"><small>${DEFENDEM.name} · não é um jogo</small><b>${DEFENDEM.ask}</b><span>${DEFENDEM.text}</span></span><span class="go">Abrir <span aria-hidden="true">→</span></span></a></section>
        <section class="dr-s" aria-labelledby="dr-jog"><div class="dr-sh"><h2 id="dr-jog">Jogos: um jogo, uma pergunta</h2></div>
          <div class="dr-games">${ALL_GAMES.map(tile).join('')}</div></section>
        <section class="dr-s" aria-labelledby="dr-per"><div class="dr-sh"><h2 id="dr-per">Antes de decidir</h2></div><div class="dr-lines">
            <a class="dr-line" href="/explicador/"><span class="pk" aria-hidden="true">?</span><span class="t"><b>Como funciona o Parlamento</b><span>4 histórias curtas · 4 min</span></span><span class="go" aria-hidden="true">→</span></a>
            <a class="dr-line" href="/explicador/4-voto.html"><span class="pk" aria-hidden="true">✓</span><span class="t"><b>Como se vota</b><span>Animação · 2 min</span></span><span class="go" aria-hidden="true">→</span></a>
            <button type="button" class="dr-line" data-act="open" data-arg="primeira"><span class="pk" aria-hidden="true">?</span><span class="t"><b>Posso votar?</b><span>6 perguntas da CNE · 1 min</span></span><span class="go" aria-hidden="true">→</span></button></div></section>
        ${saved ? `<section class="dr-s" aria-labelledby="dr-set"><div class="dr-sh"><span class="kick">Só neste aparelho</span><h2 id="dr-set">O que guardaste</h2></div><div class="dr-set">
            ${rest_}</div></section>` : ''}
        <p class="not">Nada aqui é uma recomendação de voto. Os resultados são contagens das tuas respostas, com regras publicadas.</p></div>` + toast();
    },
    act(): void { render(false); },
    after(): void { /* nothing to bind */ }
  };
}
