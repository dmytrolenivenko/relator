/* ================================================================ local symbols (p3-*), Pontos: fills only, soft corners, ink shades */
const INK = '#1C2621', PAPER = '#FFFDF8', NAVY = '#46423E', LIMB = `fill="${INK}" opacity=".22"`; // NAVY: the President's graphite (art.js PRC)
$('#defs').insertAdjacentHTML('beforeend', `
  <symbol id="p3-mini" viewBox="-11 -13 22 28" overflow="visible">
    <ellipse cy="13.8" rx="7" ry="1.4" fill="${INK}" opacity=".13"/>
    ${[-1, 1].map(d => `<ellipse cx="${d * 3.8}" cy="11.6" rx="2.7" ry="1.8" fill="${PAPER}"/><ellipse cx="${d * 3.8}" cy="11.6" rx="2.7" ry="1.8" ${LIMB}/><circle cx="${d * 9.4}" cy="2.8" r="2.5" fill="${PAPER}"/><circle cx="${d * 9.4}" cy="2.8" r="2.5" ${LIMB}/>`).join('')}
    <path d="M-6.4 -11H4L8 -7V7.6A1.6 1.6 0 0 1 6.4 9.2H-6.4A1.6 1.6 0 0 1 -8 7.6V-9.4A1.6 1.6 0 0 1 -6.4 -11Z" fill="${PAPER}"/>
    <path d="M-8 7.4H8v.2A1.6 1.6 0 0 1 6.4 9.2H-6.4A1.6 1.6 0 0 1 -8 7.6Z" fill="${INK}" opacity=".08"/><path d="M4 -11L8 -7H5A1 1 0 0 1 4 -8Z" fill="#E4E2D8"/>
    <path d="M-2.6 -6v1.6M2.6 -6v1.6" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/><path d="M-2 -1.6Q0 .6 2 -1.6" stroke="${INK}" stroke-width="1" fill="none" stroke-linecap="round"/>
    <path d="M-4.6 -1.6h0M4.6 -1.6h0" stroke="#F08F7F" stroke-width="2" stroke-linecap="round" opacity=".5"/><path d="M-5 2.6h10M-5 5.2h7" stroke="#D3D8D4" stroke-width="1.3" stroke-linecap="round"/></symbol>
  <symbol id="p3-stamper" viewBox="-16 -46 32 46" overflow="visible">
    <circle cy="-38" r="6.6" fill="#B98553"/><circle cx="-2" cy="-40" r="2.2" fill="#fff" opacity=".35"/><rect x="-3.4" y="-33" width="6.8" height="19" rx="2" fill="#8A5A3B"/>
    <rect x="-13" y="-15" width="26" height="10" rx="3" fill="#5B6770"/><path d="M4 -15h6a3 3 0 0 1 3 3v4a3 3 0 0 1 -3 3H4Z" fill="${INK}" opacity=".15"/><rect x="-14" y="-6" width="28" height="6" rx="1.6" fill="#046A38"/></symbol>
  <!-- the President's pen hand, the exact geometry and timing of the one inside char-pr-desk (art.js): drawn again only while the
       bill lies on the desk, so the hand and pen read on top of the paper instead of disappearing under it -->
  <symbol id="p3-prPen" viewBox="0 0 100 96" overflow="visible"><g><animateTransform attributeName="transform" type="translate" values="0 0;5 -.4;1.5 .2;6 -.3;0 0" dur="1.4s" repeatCount="indefinite"/>
    <path d="M58 61.6L62.4 50" stroke="${INK}" stroke-width="2" stroke-linecap="round"/><circle cx="60.4" cy="58" r="6" fill="${NAVY}"/><circle cx="60.4" cy="58" r="6" fill="${INK}" opacity=".18"/></g></symbol>
  <!-- a decreto-lei: a blue-grey sheet with a seal (the Government's paper, distinct from the cream bill) · viewBox 0 0 40 50 -->
  <symbol id="p3-decree" viewBox="0 0 40 50" overflow="visible"><rect x="2.4" y="2.4" width="34" height="46" rx="3" fill="${INK}" opacity=".12"/>
    <path d="M4 1h24l9 9v35a3 3 0 0 1 -3 3H4a3 3 0 0 1 -3 -3V4a3 3 0 0 1 3 -3z" fill="#EEF3F7"/><path d="M28 1l9 9h-6a3 3 0 0 1 -3 -3z" fill="#C9D4DC"/>
    <rect x="6" y="7" width="17" height="4" rx="2" fill="#5B6770"/><path d="M6 17h25M6 22.5h21M6 28h24M6 33.5h14" stroke="#C3CFD7" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M27.5 41l-2.6 7.6l3.6 -1.6l2 3.2l1.4 -8M31.5 41l2.6 7.6l-3.6 -1.6" fill="#046A38"/><circle cx="29.5" cy="39.5" r="5.4" fill="#FFD500"/><circle cx="29.5" cy="39.5" r="3" fill="#E1B23E"/></symbol>
  <!-- the 20 000 signatures: a stack of sheets, blue scribbles on top · viewBox 0 0 40 46 -->
  <symbol id="p3-stack" viewBox="0 0 40 46" overflow="visible"><ellipse cx="20" cy="44.6" rx="19" ry="2" fill="${INK}" opacity=".12"/>
    ${[0, 1, 2, 3, 4].map(k => `<rect x="${3 + (k % 2) * 2}" y="${30 - k * 6}" width="32" height="14" rx="2.4" fill="${k % 2 ? '#F4F1E8' : PAPER}" transform="rotate(${k % 2 ? 3 : -2} 20 ${36 - k * 6})"/><rect x="${3 + (k % 2) * 2}" y="${40 - k * 6}" width="32" height="4" rx="2" fill="${INK}" opacity=".06" transform="rotate(${k % 2 ? 3 : -2} 20 ${36 - k * 6})"/>`).join('')}
    <rect x="4" y="0" width="32" height="20" rx="2.6" fill="${PAPER}"/><path d="M8 7c2 -3 3 2 5 0s2 -3 4 0M8 14c2 -3 3 2 5 0s3 -3 5 1M22 8c2 -3 3 2 5 0s3 -2 4 .6M22 15c1.6 -3 3 2 5 0" fill="none" stroke="#0A3D8F" stroke-width="1.2" stroke-linecap="round"/></symbol>
  <symbol id="p3-newsMini" viewBox="0 0 34 42" overflow="visible"><rect x="2.4" y="2.4" width="30" height="39" rx="2" fill="${INK}" opacity=".1"/><rect x="1" y="1" width="30" height="39" rx="2" fill="${PAPER}"/>
    <rect x="5" y="5" width="22" height="3.4" rx="1" fill="${INK}"/><path d="M5 11h22" stroke="${INK}" stroke-width=".8"/><rect x="8" y="14" width="16" height="3" rx="1" fill="#046A38"/>
    <path d="M5 21h22M5 25h18M5 29h21M5 33h14" stroke="#C9D1CC" stroke-width="1.8" stroke-linecap="round"/></symbol>
  <symbol id="p3-commMini" viewBox="0 0 100 64" overflow="visible">
    ${[22, 50, 78].map(x => `<rect x="${x - 12}" y="0" width="24" height="36" rx="8" fill="#3D6B58"/>`).join('')}
    ${[[22, 'oliveira'], [50, 'moinho'], [78, 'farol']].map(([x, id]) => `<use href="#char-p" x="${x - 12.6}" y="3" width="25.2" height="44" style="color:${PARTIES[id].color}"/>`).join('')}
    <ellipse cx="50" cy="62" rx="46" ry="2" fill="${INK}" opacity=".12"/><rect x="0" y="34" width="100" height="5" rx="2" fill="#D4A16E"/><path d="M3 39h94v21H3z" fill="#B98553"/><path d="M3 39h94v2H3z" fill="${INK}" opacity=".13"/>
    <path d="M44 30.6l12 -1.4l1 3.6l-12 1.4z" fill="${PAPER}"/></symbol>`);

/* ================================================================ parts, data */
// the coda (decretos-lei) comes after the Diário: the hero's own story ends first
setup({ n: 3, name: 'Uma lei', phases: [['Como se vota', '#EDF5EE', 'char-par'], ['A ideia', '#FFF7DD', 'prop-bulb'], ['Generalidade', '#EDF5EE', 'p3-mini'], ['Especialidade', '#F6F0E4', 'p3-commMini'],
  ['Votação final global', '#EDF5EE', 'char-par-bell'], ['Belém', '#FBEDEB', 'bld-belem'], ['Diário da República', '#F2F2EC', 'p3-newsMini'], ['Decretos-lei', '#F1ECF8', 'p3-decree']] });
buildChamber();
const N_SEGS = 11; endWhen = () => segs.length >= N_SEGS;
const LAW = 'Constituição da República Portuguesa, parlamento.pt · Diário da República';
const RAR = 'Regimento da Assembleia da República n.º 1/2020 (republicado em 2023), parlamento.pt';
Object.assign(FACTS, {
  juntos: ['Regimento da Assembleia da República, art. 94.º n.º 1 a) e n.º 3: em regra vota-se por levantados e sentados, e o resultado regista-se pelos grupos parlamentares. Constituição, art. 155.º n.º 1: cada deputado vota livremente.', RAR + ' · ' + CRP],
  p116: ['Constituição, art. 116.º n.º 2: a Assembleia só delibera com a maioria dos deputados presente. N.º 3: as deliberações são tomadas à pluralidade de votos; as abstenções não contam. A maioria absoluta (116) só é exigida nos casos previstos, por exemplo a moção de censura (art. 195.º) e a confirmação de uma lei vetada (art. 136.º n.º 2).', CRP],
  propor: ['Constituição, art. 167.º: podem propor leis os deputados, os grupos parlamentares, o Governo, as assembleias legislativas dos Açores e da Madeira (em matérias das regiões) e grupos de cidadãos eleitores. Lei n.º 17/2003, art. 6.º, alterada pela Lei Orgânica n.º 1/2016: são precisos 20 000 cidadãos eleitores.', LAW],
  votacoes: ['Constituição, art. 168.º: um projeto ou proposta de lei tem votação na generalidade, votação na especialidade (que pode ser feita em comissão) e votação final global.', CRP],
  vfg: ['Projetos e propostas de lei com a fase «Votação final global» na XVII legislatura: 130. Com votação registada: 129, todas de aprovação (no outro, a votação ainda não está registada).', XVII],
  tc: ['Constituição, art. 278.º n.º 1 e 3: o Presidente da República pode pedir ao Tribunal Constitucional, nos 8 dias depois de receber a lei, que verifique se respeita a Constituição. Art. 279.º n.º 1: se o Tribunal disser que não respeita, o Presidente tem de vetar.', CRP],
  veto2: ['Constituição, art. 136.º n.º 1 e 2: o Presidente tem 20 dias para promulgar ou vetar; se a Assembleia confirmar a lei por maioria absoluta (116 deputados), tem de a promulgar. N.º 3: em certas matérias (por exemplo, leis orgânicas) são precisos dois terços dos deputados presentes.', CRP],
  decreto: ['Constituição, art. 198.º: o Governo faz decretos-lei. Art. 136.º n.º 4: o Presidente tem 40 dias para os promulgar ou vetar; se vetar, comunica-o ao Governo, e não há confirmação possível.', CRP],
  aprecia: ['Constituição, art. 169.º: a pedido de 10 deputados, a Assembleia aprecia um decreto-lei do Governo, para o alterar ou para fazer cessar a sua vigência.', CRP],
});

// drawn icons for the idea buttons (viewBox 0 0 40 40, same flat language as art.js)
const ICON = {
  recreio: (() => { // a football: centre pentagon, five edge patches clipped by the ball, seams between them
    const pent = (cx, cy, r, a0) => '<path d="M' + [0, 1, 2, 3, 4].map(k => { const a = a0 + k * 2 * Math.PI / 5; return `${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`; }).join('L') + 'Z"/>';
    const at = (r, a) => [20 + r * Math.cos(a), 19 + r * Math.sin(a)], A = k => -Math.PI / 2 + k * 2 * Math.PI / 5;
    let s = `<clipPath id="p3ballC"><circle cx="20" cy="19" r="14.6"/></clipPath><ellipse cx="20" cy="36.6" rx="11" ry="2" fill="${INK}" opacity=".13"/>` +
      `<circle cx="20" cy="19" r="15" fill="#D5DBD7"/><circle cx="19.3" cy="18.3" r="14.3" fill="#FFFFFF"/><g clip-path="url(#p3ballC)" fill="#2B3A41">${pent(20, 19, 5.4, A(0))}`;
    for (let k = 0; k < 5; k++) { const [x, y] = at(16.6, A(k)); s += pent(x, y, 5.6, A(k) + Math.PI); }
    s += `</g><g stroke="#2B3A41" stroke-width="1.4" stroke-linecap="round">` + [0, 1, 2, 3, 4].map(k => { const [x0, y0] = at(5.4, A(k)), [x1, y1] = at(11, A(k)); return `<path d="M${x0.toFixed(2)} ${y0.toFixed(2)}L${x1.toFixed(2)} ${y1.toFixed(2)}"/>`; }).join('') + `</g>`;
    return s + `<path d="M30.6 8.4A15 15 0 0 1 20 34A15 15 0 0 0 30.6 8.4Z" fill="${INK}" opacity=".1"/><path d="M9.6 13a11 11 0 0 1 5 -5.4" stroke="#fff" stroke-width="2" stroke-linecap="round" fill="none" opacity=".9"/>`; })(),
  arvore: `<ellipse cx="20" cy="36.6" rx="12" ry="2" fill="${INK}" opacity=".13"/><path d="M18 22h4v14.4h-4z" fill="#8A6448"/><circle cx="20" cy="16" r="12.6" fill="#86B592"/>
    <path d="M29.4 7.6A12.6 12.6 0 0 1 11 25.4A12.6 12.6 0 0 0 29.4 7.6Z" fill="${INK}" opacity=".1"/><circle cx="15.4" cy="11.6" r="5" fill="#A2C9AC"/>
    <path d="M29 35.6c0-3 1.4-4.6 3.4-5.2M32.4 30.4c1.6-.2 2.6.6 3 1.8c-1.6.6-2.6.2-3-1.8zM29 33c-.8-1.8-2.2-2.4-3.4-2c.4 1.6 1.8 2.2 3.4 2z" stroke="#6E9E7A" stroke-width="1.2" fill="#86B592" stroke-linecap="round"/>`,
  nata: `<ellipse cx="20" cy="35" rx="15" ry="2.4" fill="${INK}" opacity=".13"/><path d="M5 20Q5.6 33 20 33Q34.4 33 35 20Z" fill="#C4843A"/>
    <path d="M9 26l1 4.4M14 28.4l.6 4M20 29.2v4M26 28.4l-.6 4M31 26l-1 4.4" stroke="#A86A2C" stroke-width="1.3" stroke-linecap="round"/>
    <ellipse cx="20" cy="20" rx="15" ry="8.6" fill="#E0A458"/><ellipse cx="20" cy="20.4" rx="11.4" ry="6.2" fill="#F6D06A"/>
    <circle cx="16" cy="18.8" r="2.3" fill="#8A4F22"/><circle cx="23.6" cy="21.4" r="1.7" fill="#8A4F22"/><circle cx="21.4" cy="17.4" r="1" fill="#A8642E"/><path d="M10 17.6a11 6 0 0 1 6 -3.2" stroke="#fff" stroke-width="1.4" stroke-linecap="round" fill="none" opacity=".6"/>`,
  // two copper coins, the small one in front
  moedas: `<ellipse cx="20" cy="36.4" rx="15" ry="2.2" fill="${INK}" opacity=".13"/>
    <circle cx="25" cy="16.6" r="11.6" fill="#A8642E"/><circle cx="25" cy="16.6" r="9" fill="#C9844A"/><text x="25" y="20.8" text-anchor="middle" font-size="11.5" font-weight="800" fill="#8A4F22" font-family="system-ui,sans-serif">2</text>
    <circle cx="14" cy="24" r="10" fill="#A8642E"/><circle cx="14" cy="24" r="7.6" fill="#D29257"/><text x="14" y="27.8" text-anchor="middle" font-size="10.5" font-weight="800" fill="#8A4F22" font-family="system-ui,sans-serif">1</text>
    <path d="M8.4 19.4a7 7 0 0 1 4 -3" stroke="#fff" stroke-width="1.4" stroke-linecap="round" fill="none" opacity=".55"/>` };
/* The four ideas. Each is three phrases, and each phrase is one artigo (the especialidade votes them one by one).
   The answers follow one rule, so no party is "the yes party" or "the no party": across the four ideas every other party says
   no exactly once, abstains exactly once and asks for a change twice. Each answer carries a short, reasonable reason.
   { i, to }: helps if phrase i becomes `to` · { no }: votes não, with its reason · { abs }: abstains, with its reason. */
const IDEAS = {
  recreio: { short: 'Recreio de 30 minutos', p: ['Recreio de 30 minutos', 'em todas as escolas,', 'todos os dias.'],
    ans: { ponte: { i: 1, to: 'nas escolas básicas,' }, oliveira: { i: 0, to: 'Recreio de 20 minutos' },
      farol: { no: 'Cada escola deve decidir os seus horários.' }, sobreiro: { abs: 'Gostamos, mas há escolas sem espaço.' } } },
  arvore: { short: 'Uma árvore por cada bebé', p: ['Plantar uma árvore', 'por cada bebé que nasce,', 'na sua terra.'],
    ans: { oliveira: { i: 0, to: 'Plantar uma árvore nativa' }, sobreiro: { i: 2, to: 'num terreno público.' },
      ponte: { no: 'Fica caro, e o dinheiro faz falta noutras coisas.' }, farol: { abs: 'Boa ideia, mas quem cuida das árvores?' } } },
  nata: { short: 'Pastel de nata, doce nacional', p: ['O pastel de nata', 'é o doce nacional', 'e tem feriado.'],
    ans: { farol: { i: 2, to: 'e tem um dia só dele.' }, sobreiro: { i: 1, to: 'é um doce nacional' },
      oliveira: { no: 'Cada região tem o seu doce. Escolher um não é justo.' }, ponte: { abs: 'Não é assunto para uma lei.' } } },
  moedas: { short: 'Fim das moedas de 1 e 2 cêntimos', p: ['Acabar com as moedas', 'de 1 e 2 cêntimos', 'já este ano.'],
    ans: { farol: { i: 2, to: 'daqui a dois anos.' }, ponte: { i: 0, to: 'Deixar de fabricar as moedas' },
      sobreiro: { no: 'Temos medo que os preços subam.' }, oliveira: { abs: 'Primeiro queremos ouvir as lojas.' } } },
};
// a face for each party in the help panel (art head chips, dot in the party colour)
const HEAD = { farol: 'head-leader-b', ponte: 'head-min-b', oliveira: 'head-leader', sobreiro: 'head-min', moinho: 'head-min' };
const chip = (id, cls = '') => `<svg class="${cls}" viewBox="15 9 34 34" style="background:${PARTIES[id].color}40"><use href="#${HEAD[id]}" x="15" y="9" width="34" height="34" style="color:${PARTIES[id].color}"/></svg>`;
// party-coloured text on a light ground: the colour darkened 25% (STYLE.md: 3:1)
const dark = (c, k = .75) => '#' + [1, 3, 5].map(i => Math.round(parseInt(c.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');

/* ================================================================ stage geometry */
const HOME = { x: 8, y: -127.6, s: .96 }, HELP = { x: 8, y: -95.6, s: .96 }; // the whole 230 with a margin, framed under the captions
Object.assign(cam, HOME);
const SPOT = { x: 118, y: 646 }, MID = { x: 200, y: 528 }, BULB = { x: you.x, y: you.y - 22 };
const vb = (x, y, c = HOME) => ({ x: c.x + x * c.s, y: c.y + y * c.s }); // world → stage units for a camera
/* The cameras (Parts 1 and 2's grammar): a few framings, one per place, each holding its whole scene, and the camera only moves
   between places. Nothing is framed so close that the room around it reads as fragments cut by the screen's edge. */
// your Moinho seat: the whole wedge, the face low in it (the other parties dim around it)
const THREAD = focus(you.x, you.y - 30, 1.9, 400);
// the well: the hemicycle (dimmed), the bill in the middle, the Mesa below; the top row stays under the caption band
const WELL = focus(190, 540, 1.35, 430), BORN = WELL, MESA = WELL;
// "who can propose": a floor below the chamber. First the row alone, then the pass-rate board over it (one pull-back, straight up)
const LINE_Y = 1090, RATE_Y = 760, LINECAM = focus(200, LINE_Y - 30, 1.6, 430), RATECAM = focus(200, 942, 1.25, 420);
const TWO = focus(125, 612, 1.7, 470); // the bill and the forecast tally: close enough for the sad beat, the room around it as texture
// especialidade: the committee room, next door to the chamber (left); COMM_L is the bill's spot in the room's own units
const COMM_L = { x: 200, y: 372 }, COMM = { x: COMM_L.x - 920, y: COMM_L.y + 240 }, COMMCAM = focus(-720, 530, 1.75, 385);
// Belém: outside, a push into the door's light, then the office itself (life size at OX) and a pull back to see all of it
const EXT = focus(620, 529, 1.25, 390), DOORPUSH = focus(620, 536, 8, 420), OX = 1800;
const OFFICE = focus(OX + 200, 400, .9, 420), OFFICE_IN = focus(OX + 300, 470, 1.6, 420), DOOROUT = focus(620, 536, 3.2, 420);
const PRESSCAM = focus(1080, 480, 1.4, 410); // the press (945–1155) and the Diário beside it (1077–1212) in one frame, both inside a phone's 937–1223
// coda: the Conselho de Ministros (art.js bld-conselho, 1:1) at world (420, 700); Belém's door above it; the chamber far left
const GX0 = 420, GY0 = 700, GOVCAM = focus(610, 860, 1.25, 430);
const DECCAM = focus(640, 505, 1.5, 440), CALLCAM = focus(200, 530, 1, 450);
const RU = (x, y) => ({ x: OX + x, y }), S_IN = 1.1; // Belém's office: room units → world (1:1, shifted to OX)
const lab = (s, x, y, fs, parent, extra = {}) => txt(s, { x, y, 'text-anchor': 'middle', 'font-size': fs, 'font-weight': 800, fill: '#56625B', ...extra }, parent);

/* ================================================================ 1 · "116 is not needed for a law": part 1's counter, struck softly (in the well) */
const L116 = el('g', { opacity: 0, transform: 'translate(200 528)' }, $('#p3over')), L116i = el('g', {}, L116);
lab('116', 0, 0, 34, L116i, { fill: INK }); lab('MAIORIA ABSOLUTA', 0, 17, 10.5, L116i, { 'letter-spacing': 1.2 });
const L116x = el('path', { d: 'M-34 -11H34', stroke: INK, 'stroke-width': 3.4, 'stroke-linecap': 'round', opacity: .6 }, L116);
gsap.set(L116x, { strokeDasharray: 70, strokeDashoffset: 70 });

/* ================================================================ 2 · the thread: João's face on your Moinho seat, then yours */
const MO = PARTIES.moinho.color;
const TH = (() => { const g = el('g', { transform: `translate(${you.x} ${you.y})` }, $('#p3over'));
  const pill = (s, fill, col) => { const o = el('g', { opacity: 0, transform: 'translate(0 -16)' }, g), i = el('g', {}, o), w = s.length * 4.6 + 9;
    el('path', { d: 'M-2.4 3.4L0 6.4L2.4 3.4Z', fill }, i); el('rect', { x: -w / 2, y: -5.4, width: w, height: 9.6, rx: 4.8, fill }, i);
    txt(s, { y: 1.9, 'text-anchor': 'middle', 'font-size': 6.4, 'font-weight': 800, fill: col, 'letter-spacing': .4 }, i); return { o, i }; };
  const face = id => { const o = el('g', { opacity: 0 }, g), i = el('g', {}, o); el('use', { href: '#' + id, x: -11, y: -11, width: 22, height: 22, style: `color:${MO}` }, i); return { o, i }; };
  const r = { joao: face('fb2'), me: face('fa3'), tJ: pill('JOÃO', MO, '#fff'), tU: pill('TU', INK, '#FFD500') };
  gsap.set([r.joao.i, r.me.i, r.tJ.i, r.tU.i], { smoothOrigin: false, transformOrigin: '50% 100%' }); return r; })();

/* ================================================================ 3 · who can propose a law (world, below the Mesa; seen through LINECAM)
   Four proposers on one floor; each pops in, then a little bill pops over its head. Identity from props only:
   a deputy (party dot), the regional assemblies (standing on an island), citizens (the signature stack and the 20 000 counter),
   the Government (a minister's portfolio). Above them, the pass-rate board (part 2's grid, moved here). */
const WHO = (() => {
  const g = $('#p3line'), out = [], X = [125, 175, 225, 275]; // packed so LINECAM can come close (s 1.95) on a phone
  el('ellipse', { cx: 200, cy: LINE_Y + 2, rx: 112, ry: 10, fill: '#F1E6C8' }, g);
  const slot = (x, draw, name, sub) => { const o = el('g', { opacity: 0 }, g), i = el('g', {}, o); draw(i);
    const m = el('g', { opacity: 0 }, o); el('use', { href: '#p3-mini', x: x - 14, y: LINE_Y - 98, width: 28, height: 35.6 }, m);
    lab(name, x, LINE_Y + 22, 9, o, { fill: INK }); if (sub) lab(sub, x, LINE_Y + 32.5, 9, o, { fill: INK });
    out.push({ o, i, m }); };
  slot(X[0], i => el('use', { ...ART.attrs('char-p', X[0], LINE_Y, 66), style: `color:${MO}` }, i), 'Deputados');
  slot(X[1], i => { el('ellipse', { cx: X[1], cy: LINE_Y + 1, rx: 24, ry: 4.6, fill: '#BFD8E6' }, i); el('path', { d: `M${X[1] - 19} ${LINE_Y + 1}q3.6 -8.4 19 -8.4q15.4 0 19 8.4z`, fill: '#86B592' }, i);
    el('path', { d: `M${X[1] - 19} ${LINE_Y + 1}h38q-1 -2.6 -3 -4h-32q-2 1.4 -3 4z`, fill: INK, opacity: .1 }, i);
    el('use', { ...ART.attrs('char-p', X[1], LINE_Y - 6, 62), style: 'color:#7FA6B8' }, i); }, 'Açores', 'e Madeira');
  slot(X[2], i => { el('use', { ...ART.attrs('char-voter-a', X[2] - 19, LINE_Y, 46), style: '--dot:#CDBBA3' }, i); el('use', { ...ART.attrs('char-voter-c', X[2] + 19, LINE_Y, 46) }, i);
    el('use', { href: '#p3-stack', x: X[2] - 8, y: LINE_Y - 19, width: 16, height: 18.4 }, i); }, 'Cidadãos'); // two people with the pile between them: it used to sit over both and read as one creature
  slot(X[3], i => el('use', { ...ART.attrs('char-min', X[3], LINE_Y, 66), style: `color:${PARTIES.farol.color}` }, i), 'Governo');
  // the counter rides over the citizens instead of a little bill
  const cnt = lab('0', X[2], LINE_Y - 70, 16, out[2].o, { fill: '#046A38', id: 'p3cnt', opacity: 0 });
  lab('assinaturas', X[2], LINE_Y - 58, 9, out[2].o, { fill: '#046A38', id: 'p3cntL', opacity: 0 });
  return { slots: out, X, cnt };
})();
// one square per bill, 29 to a row in both grids (part 2's board): 73 make three short rows, 493 make seventeen
// drawn in its old units (top y 646), placed over the row at 80%: board and row fit one frame (RATECAM)
const RATE = (() => { const y0 = 646, g = el('g', { opacity: 0 }, el('g', { transform: `translate(200 ${RATE_Y}) scale(.8) translate(-200 -646)` }, $('#p3line'))), i = el('g', {}, g);
  el('rect', { x: 44, y: y0 + 5, width: 312, height: 262, rx: 16, fill: INK, opacity: .08 }, i);
  el('path', { d: `M120 ${y0}L200 ${y0 - 30}L280 ${y0}`, fill: 'none', stroke: INK, 'stroke-opacity': .25, 'stroke-width': 2, 'stroke-linejoin': 'round' }, i); // hung on a cord from a nail
  el('circle', { cx: 200, cy: y0 - 30, r: 4, fill: '#8A5A3B' }, i); el('rect', { x: 44, y: y0, width: 312, height: 262, rx: 16, fill: PAPER }, i);
  const head = (s, n, y) => { lab(s, 64, y, 12, i, { 'text-anchor': 'start', fill: INK }); return lab(n, 336, y, 12, i, { 'text-anchor': 'end', fill: '#046A38', opacity: 0 }); };
  const waffle = (n, y) => [...Array(n)].map((_, k) => el('rect', { x: 67.4 + (k % 29) * 9.2, y: y + Math.floor(k / 29) * 9.2, width: 7.6, height: 7.6, rx: 2, fill: '#DDE3DF' }, i));
  const nA = head('Propostas do Governo', '70 em 73', y0 + 26), A = waffle(73, y0 + 36);
  const nB = head('Projetos dos deputados', '119 em 493', y0 + 92), B = waffle(493, y0 + 102);
  gsap.set([...A, ...B], { scale: 0, transformOrigin: '50% 50%' });
  return { g, i, A, B, nA, nB }; })();

/* ================================================================ 4 · the forecast: a hollow ring on every seat, a hollow tally beside the bill */
const FC = { f: 0, c: 0 };
const RING = SEAT.map(s => el('circle', { cx: s.x.toFixed(1), cy: s.y.toFixed(1), r: 5.4, fill: 'none', 'stroke-width': 1.8, stroke: s.party === 'moinho' ? GREEN : RED, opacity: 0 }, $('#p3over')));
gsap.set(RING, { scale: 0, transformOrigin: '50% 50%' });
// the forecast's count: the help score row's hollow sibling (hollow like the forecast rings), the same size, centred under the Mesa
const FCT = (() => { const g = el('g', { opacity: 0 }, $('#p3over')), mk = (x, col, w) => { const o = el('g', { transform: `translate(${x} 722)` }, g), i = el('g', {}, o);
    el('rect', { x: -w / 2, y: -11, width: w, height: 22, rx: 11, fill: '#fff', stroke: col, 'stroke-width': 1.8 }, i);
    const t = txt('0', { x: 5, y: 4.4, 'text-anchor': 'middle', 'font-size': 12.5, 'font-weight': 800, fill: col }, i);
    el('circle', { cx: -w / 2 + 11, cy: 0, r: 3.8, fill: col }, i); return { i, t }; }; // a filled dot, as on the vote pills (a ring read as a zero: "024")
  return { g, f: mk(171, GREEN, 52), c: mk(229, RED, 56) }; })();

/* ================================================================ 6 · the committee room (its own units; #p3room puts it next door, left of the chamber) */
const DEPX = [124, 162, 200, 238, 276], ARTX = [128, 200, 272];
const COMMR = (() => {
  const r = $('#p3room'), at = (id, x, y, w, h, extra = {}) => el('use', { href: '#' + id, x, y, width: w, height: h, ...extra }, r);
  // its walls end at local x 480 (world -440): from the chamber, even a desktop's wide view stops short of it
  el('rect', { x: -900, y: -400, width: 1380, height: 746, fill: '#F6F0E4' }, r);
  el('rect', { x: -900, y: 346, width: 1380, height: 700, fill: '#EADFCB' }, r); el('rect', { x: -900, y: 343, width: 1380, height: 5, fill: '#E0D2B8' }, r);
  el('rect', { x: -900, y: 238, width: 1380, height: 4, fill: '#FBF7EF' }, r);
  // the doorway to the chamber's hall: a deep jamb, the hall's light beyond it
  el('rect', { x: 452, y: 112, width: 28, height: 236, rx: 4, fill: INK, opacity: .1 }, r); el('rect', { x: 446, y: 104, width: 40, height: 14, rx: 5, fill: INK, opacity: .12 }, r);
  at('prop-window', 98, 160, 40, 52.5);
  const ck = el('g', { transform: 'translate(172 186)' }, r); // 172 / 214: between the two windows a phone sees (x 104, 296) // a clock whose hands race while the months go by
  el('circle', { r: 14, fill: '#5B6770' }, ck); el('circle', { r: 11.4, fill: PAPER }, ck);
  el('path', { d: 'M0 -9.4v2.4M9.4 0H7M0 9.4V7M-9.4 0H-7', stroke: INK, 'stroke-width': 1.4, 'stroke-linecap': 'round', opacity: .5 }, ck);
  el('path', { id: 'p3clkH', d: 'M0 0V-5.4', stroke: INK, 'stroke-width': 2, 'stroke-linecap': 'round' }, ck);
  el('path', { id: 'p3clkM', d: 'M0 0V-8.6', stroke: INK, 'stroke-width': 1.3, 'stroke-linecap': 'round' }, ck); el('circle', { r: 1.6, fill: '#DA291C' }, ck);
  at('prop-calendar', 214, 166, 36, 39);
  const pg = el('g', { id: 'p3calPage' }, r); el('use', { href: '#prop-calendar-page', x: 214.75, y: 178, width: 34.5, height: 24 }, pg);
  txt('jan', { id: 'p3calM', x: 232, y: 195, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 800, fill: INK }, pg);
  // five deputies, one per party, in high-backed chairs (char-p: the plain party person; allies switch to -clap when they vote)
  ORDER.forEach((_, k) => { const x = DEPX[k]; el('rect', { x: x - 16, y: 232, width: 32, height: 66, rx: 11, fill: '#3D6B58' }, r); el('rect', { x: x + 6, y: 232, width: 10, height: 66, rx: 5, fill: INK, opacity: .14 }, r); });
  const dep = {}; ORDER.forEach((id, k) => { const x = DEPX[k], w = 60 * 64 / 112;
    dep[id] = el('use', { href: '#char-p', class: 'p3dep', x: x - w / 2, y: 238.6, width: w, height: 60, style: `color:${PARTIES[id].color}` }, r); });
  // the table: top, lip, front panel (hides the bodies), name tents in the party colours, and each party's weight in the room
  el('ellipse', { cx: 200, cy: 349, rx: 118, ry: 4, fill: INK, opacity: .1 }, r);
  el('rect', { x: 94, y: 296, width: 212, height: 50, fill: '#B98553' }, r); el('rect', { x: 94, y: 300, width: 212, height: 3, fill: INK, opacity: .14 }, r);
  el('rect', { x: 88, y: 292, width: 224, height: 9, rx: 3, fill: '#D9AA78' }, r); el('rect', { x: 88, y: 299, width: 224, height: 2, fill: INK, opacity: .1 }, r);
  ORDER.forEach((id, k) => { const x = DEPX[k]; el('path', { d: `M${x - 7} 300l2.4 -7.4h9.2l2.4 7.4z`, fill: PARTIES[id].color }, r); });
  const wts = ORDER.map((id, k) => { const o = el('g', { transform: `translate(${DEPX[k]} 326)` }, r), i = el('g', { opacity: 0 }, o);
    el('rect', { x: -15, y: -10, width: 30, height: 16, rx: 8, fill: '#FBF3E6' }, i); lab(PARTIES[id].seats, 0, 2.6, 10, i, { fill: INK }); return i; });
  // three article cards over the table: ART. n.º, the phrase (two lines), a strike, the agreed phrase, the vote tick
  const cards = ARTX.map((x, k) => { const o = el('g', { transform: `translate(${x} 226)` }, r), c = el('g', { opacity: 0 }, o);
    el('rect', { x: -34, y: -18, width: 68, height: 40, rx: 5, fill: INK, opacity: .08, transform: 'translate(1.2 1.6)' }, c);
    el('rect', { x: -34, y: -18, width: 68, height: 40, rx: 5, fill: PAPER }, c);
    lab(`ART. ${k + 1}.º`, -24, -8.6, 6.4, c, { 'text-anchor': 'start', 'letter-spacing': .5 });
    const old = el('g', { 'font-family': 'Schibsted Grotesk,system-ui,sans-serif', 'font-weight': 700, 'text-anchor': 'middle', fill: INK }, c), neu = el('g', { 'font-family': 'Schibsted Grotesk,system-ui,sans-serif', 'font-weight': 700, 'text-anchor': 'middle', fill: '#046A38', opacity: 0 }, c);
    const strike = el('g', {}, c), t = el('g', { transform: 'translate(25 -10.6)' }, c), ti = el('g', {}, t);
    el('circle', { r: 5, fill: GREEN }, ti); el('path', { d: 'M-2.3 0l1.6 1.7l3 -3.3', stroke: '#fff', 'stroke-width': 1.4, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, ti);
    return { o, c, old, neu, strike, tick: ti }; });
  gsap.set(cards.map(c => c.tick), { scale: 0, transformOrigin: '50% 50%' });
  return { dep, wts, cards };
})();
// two lines of a phrase on a card (≤ 14 characters a line), centred under the card's label
function cardText(g, s) { g.innerHTML = ''; const L = wrapText(s, 14).slice(0, 2), fs = 7.4; L.forEach((l, i) => txt(l, { x: 0, y: (L.length === 1 ? 7 : 2.6) + i * 9, 'font-size': fs }, g)); return L; }

const CLASSIC = /[?&]classic=1/.test(location.search);
const ROAD1 = 'M118 685C150 715 300 725 380 670S540 572 620 556', ROAD2 = 'M620 556C650 566 700 574 780 576S900 574 935 562'; // the two roads (the street set draws them too)
/* ================================================================ Belém outside, the roads, the press */
(() => {
  const g = $('#p3ext');
  el('path', { id: 'p3road1', d: ROAD1, fill: 'none', stroke: CLASSIC ? INK : '#046A38', 'stroke-opacity': CLASSIC ? .07 : .4, 'stroke-width': CLASSIC ? 16 : 4, 'stroke-linecap': 'round' }, g);
  el('path', { id: 'p3road2', d: ROAD2, fill: 'none', stroke: CLASSIC ? INK : '#046A38', 'stroke-opacity': CLASSIC ? .07 : .4, 'stroke-width': CLASSIC ? 14 : 4, 'stroke-linecap': 'round' }, g);
  // sky life over Belém and the press: clouds drifting (ambient SMIL, never scrubbed)
  [[500, 352, 46, 23], [700, 372, 34, 31], [930, 300, 44, 27], [1130, 330, 36, 35], [600, 304, 40, 29], [1030, 382, 42, 25]].forEach(([x, y, w, d], k) => { const c = el('g', { class: 'p3cloud' }, g); // moved into the far layer by the SETS block
    el('animateTransform', { attributeName: 'transform', type: 'translate', values: '-14 0;14 0;-14 0', dur: d + 's', calcMode: 'spline', keySplines: '.45 0 .55 1;.45 0 .55 1', repeatCount: 'indefinite' }, c);
    el('use', { href: '#' + ['prop-cloud', 'prop-cloud-b', 'prop-cloud-c'][k % 3], x: x - w / 2, y, width: w, height: w * .45 }, c); });
  const b = el('g', { id: 'p3belG' }, g);
  // the palace stands on the street itself (no pink island under it); its own shrubs flank it, the two trees stand in front of its corners
  el('use', ART.attrs('bld-belem', 620, 560, 187.5), b);
  el('use', ART.attrs('prop-tree-pine', 450, 562, 66), b); el('use', ART.attrs('prop-tree', 792, 564, 56), b);
  // the door open: exactly the door's arch, a deep warm doorway (white read as a hole in the façade, the façade's pink as no door at
  // all), with a little of the office's light lying on its threshold
  const dg = el('g', { id: 'p3doorGlow', opacity: 0 }, b);
  el('path', { d: 'M606.88 550.63V522.5a13.13 13.13 0 0 1 26.25 0V550.63Z', fill: '#9C6656' }, dg);
  el('path', { d: 'M609.5 550.63L611.5 538H628.5L630.5 550.63Z', fill: '#F1D3C8', opacity: .55 }, dg);
  SETS.placeName(b, 'PALÁCIO DE BELÉM', 620, 598, { id: 'p3belLab' });
  const p = $('#p3pressG');
  el('ellipse', { cx: 1050, cy: 566, rx: 150, ry: 16, fill: '#E4E2D8' }, p);
  const bd = el('g', { id: 'p3pressBody' }, p);
  el('use', ART.attrs('bld-press', 1050, 560, 170), bd);
  el('use', { id: 'p3wheel', href: '#bld-press-wheel', x: 954, y: 460, width: 60, height: 60 }, bd);       // centre (34,100) of the press
  el('use', { id: 'p3roll1', href: '#bld-press-roller', x: 1018, y: 474, width: 24, height: 24 }, bd);    // (80,96)
  el('use', { id: 'p3roll2', href: '#bld-press-roller', x: 1044, y: 474, width: 24, height: 24 }, bd);    // (106,96)
  el('path', { id: 'p3sheet', d: 'M1074 524h40v6h-40z', fill: PAPER, opacity: 0 }, p);
  SETS.placeName(p, 'IMPRENSA NACIONAL', 1050, 600, { id: 'p3pressLab' });
})();

/* ================================================================ coda · decretos-lei. The Conselho de Ministros (art.js, shared with part 2) below Belém:
   back wall → seated Government (the PM in the middle chair) → the table; one minister stands with the decree. Then at Belém's
   door the same decree, bigger, for the 40 days and the final veto; then one is called into the chamber. */
const GMIN = { x: GX0 + 322, y: GY0 + 294 }; // the standing minister's feet (room x 322, on the floor in front of the table's right end)
(() => {
  const g = $('#p3gov'), F = PARTIES.farol.color;
  el('use', { href: '#bld-conselho-back', x: GX0, y: GY0, width: 400, height: 300 }, g);
  [[96, 'char-min-sit'], [148, 'char-min-b-sit'], [200, 'char-pm-sit'], [252, 'char-min-sit']].forEach(([x, id]) =>
    el('use', { ...ART.attrs(id, GX0 + x, GY0 + 209.4, 70), class: 'p3gsit', style: `color:${F}` }, g));
  el('use', { href: '#bld-conselho-front', x: GX0, y: GY0, width: 400, height: 300 }, g);
  txt('CONSELHO DE MINISTROS', { x: GX0 + 200, y: GY0 + 34.6, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 800, fill: INK, 'letter-spacing': 1 }, g);
  const m = el('g', { id: 'p3gmin' }, el('g', { transform: `translate(${GMIN.x} ${GMIN.y})` }, g)), mi = el('g', { id: 'p3gminIn' }, m); // GSAP owns p3gmin's x
  el('use', { ...ART.attrs('char-min', 0, 0, 66), style: `color:${F}` }, mi);
  el('use', { id: 'p3gdcr', href: '#p3-decree', x: -36, y: -50, width: 28, height: 35, opacity: 0 }, mi); // over the hand on its left side: held, not floating
})();
(() => {
  const g = $('#p3dec');
  const w = el('g', { transform: 'translate(684 560)' }, g), m = el('g', { id: 'p3minW' }, w);
  el('use', { id: 'p3minU', ...ART.attrs('char-min', 0, 0, 60), style: `color:${PARTIES.farol.color}` }, m);
  const d = el('g', { id: 'p3dcr', transform: 'translate(-40 -52)' }, m); // held in front of the minister's left hand, big enough to read on a phone
  el('use', { href: '#p3-decree', x: 0, y: 0, width: 28, height: 35 }, d);
  const st = el('g', { id: 'p3dstamp', opacity: 0, transform: 'translate(14 19) rotate(-12)' }, d), sti = el('g', { id: 'p3dstampIn' }, st);
  el('rect', { x: -19, y: -8, width: 38, height: 16, rx: 3.5, fill: 'rgba(255,255,255,.94)', stroke: RED, 'stroke-width': 2 }, sti);
  txt('VETO', { y: 4.4, 'text-anchor': 'middle', 'font-size': 11.5, 'font-weight': 800, fill: RED, 'letter-spacing': 1 }, sti);
  // 40 days, on a calendar beside the door
  const cal = el('g', { id: 'p3cal40', opacity: 0, transform: 'translate(596 470)' }, g);
  el('use', { href: '#prop-calendar', x: -20, y: -22, width: 40, height: 43.3 }, cal);
  txt('40', { x: 0, y: 8.6, 'text-anchor': 'middle', 'font-size': 16, 'font-weight': 800, fill: INK }, cal);
  txt('dias', { x: 0, y: 17.4, 'text-anchor': 'middle', 'font-size': 7.6, 'font-weight': 800, fill: '#56625B' }, cal);
})();
// "a Assembleia pode chamar um decreto-lei": a decree that flies into the chamber's well, a pencil changes it, then a soft cross ends it
const CALL = (() => { const o = el('g', { opacity: 0, transform: 'translate(200 516) scale(1.25)' }, $('#p3over')), i = el('g', {}, o);
  el('use', { href: '#p3-decree', x: -24, y: -30, width: 48, height: 60 }, i);
  const fix = el('path', { d: 'M-15 -4.6h22', stroke: '#046A38', 'stroke-width': 2.6, 'stroke-linecap': 'round' }, i);
  const pen = el('g', { opacity: 0 }, o); el('use', { href: '#prop-pencil', x: -3, y: -36, width: 6, height: 36 }, pen);
  gsap.set(fix, { strokeDasharray: 23, strokeDashoffset: 23 }); return { o, i, fix, pen }; })();
/* ================================================================ Belém's office (room units = world - (OX, 0): life size, seen whole at OFFICE) */
(() => {
  const g = $('#p3inside');
  /* inside Belém's office, wall to wall (room units). No cut-open palace around it: the block, its narrow panes and the dark rim read as
     inside and outside at once. The room's wall, dado and floorboards run across a desktop's view, and every window is the same window
     (curtains on a rod, sky only), the calendar on the wall between the two the phone sees. */
  const room = el('g', { id: 'p3officeRoom' }, g);
  el('rect', { x: -700, y: -400, width: 1800, height: 830, fill: '#F8E4DE' }, room);
  el('rect', { x: -700, y: 430, width: 1800, height: 130, fill: '#F0CFC6' }, room); el('rect', { x: -700, y: 426, width: 1800, height: 8, fill: '#FBF7EF' }, room);
  el('rect', { x: -700, y: 556, width: 1800, height: 700, fill: '#D9AE8A' }, room);
  for (const y of [596, 630]) el('rect', { x: -700, y, width: 1800, height: 3, fill: INK, opacity: .06 }, room);
  const win = cx => { el('path', { d: `M${cx - 72} 150h22v246h-22zM${cx + 50} 150h22v246h-22z`, fill: '#C9705A' }, g);
    el('path', { d: `M${cx - 58} 150h8v246h-8zM${cx + 64} 150h8v246h-8z`, fill: INK, opacity: .12 }, g);
    el('use', { href: '#prop-window', x: cx - 50, y: 152, width: 100, height: 131.25 }, g);
    el('rect', { x: cx - 84, y: 140, width: 168, height: 12, rx: 6, fill: '#B98553' }, g); };
  [-330, -150, 85, 327, 560, 740].forEach(win); // 85 and 327 in a phone's view, the calendar between them (x 158–242)
  el('use', { href: '#prop-flag-pt', x: 8, y: 400, width: 114, height: 160 }, g);
  const cal = el('g', { id: 'p3cal20', opacity: 0 }, el('g', { transform: 'translate(122 0)' }, g));
  el('use', { href: '#prop-calendar', x: 36, y: 186, width: 84, height: 91 }, cal);
  txt('20', { id: 'p3day', x: 78, y: 250, 'text-anchor': 'middle', 'font-size': 32, 'font-weight': 800, fill: INK }, cal);
  [20, 19, 18].forEach(n => { const p = el('g', { class: 'p3tear', opacity: 0 }, cal); el('rect', { x: 38, y: 214, width: 80, height: 56, rx: 5, fill: '#FFFFFF' }, p);
    el('rect', { x: 38, y: 214, width: 80, height: 3, fill: INK, opacity: .08 }, p); txt(n, { x: 78, y: 250, 'text-anchor': 'middle', 'font-size': 32, 'font-weight': 800, fill: INK }, p); });
  txt('dias', { x: 78, y: 268, 'text-anchor': 'middle', 'font-size': 13, 'font-weight': 800, fill: '#56625B' }, cal);
  el('use', { href: '#char-pr-desk', x: 50, y: 312, width: 300, height: 288 }, g);
  // the President's thought bubble (what he *could* do): first the Tribunal Constitucional's scales, then a veto
  const bb = el('g', { id: 'p3bub' }, g);
  const t1 = el('circle', { class: 'p3trail', cx: 252, cy: 350, r: 6, fill: '#fff' }, bb), t2 = el('circle', { class: 'p3trail', cx: 268, cy: 324, r: 9.5, fill: '#fff' }, bb);
  const box = el('g', { id: 'p3bubBox' }, bb);
  el('rect', { x: 250, y: 168, width: 140, height: 136, rx: 34, fill: INK, opacity: .08, transform: 'translate(3 4)' }, box);
  el('rect', { x: 250, y: 168, width: 140, height: 136, rx: 34, fill: '#fff' }, box);
  const tc = el('g', { id: 'p3bubTC' }, box);
  el('ellipse', { cx: 320, cy: 262, rx: 26, ry: 3, fill: INK, opacity: .1 }, tc);
  el('rect', { x: 306, y: 254, width: 28, height: 8, rx: 4, fill: '#B98553' }, tc); el('rect', { x: 317, y: 196, width: 6, height: 60, rx: 3, fill: '#8A5A3B' }, tc);
  const beam = el('g', { id: 'p3beam' }, tc);
  el('rect', { x: 286, y: 194, width: 68, height: 6, rx: 3, fill: '#5B6770' }, beam); el('circle', { cx: 320, cy: 193, r: 5, fill: '#E1B23E' }, beam);
  for (const x of [292, 348]) { el('path', { d: `M${x} 199L${x - 9} 226M${x} 199L${x + 9} 226`, stroke: '#5B6770', 'stroke-width': 1.4, 'stroke-linecap': 'round' }, beam);
    el('path', { d: `M${x - 13} 225h26a13 9 0 0 1 -26 0z`, fill: '#E1B23E' }, beam); }
  txt('TRIBUNAL', { x: 320, y: 280, 'text-anchor': 'middle', 'font-size': 11.5, 'font-weight': 800, fill: INK, 'letter-spacing': .8 }, tc);
  txt('CONSTITUCIONAL', { x: 320, y: 293, 'text-anchor': 'middle', 'font-size': 11.5, 'font-weight': 800, fill: INK, 'letter-spacing': .4 }, tc);
  const vt = el('g', { id: 'p3bubVeto', opacity: 0 }, box), vti = el('g', { id: 'p3bubVetoIn' }, vt);
  el('rect', { x: 276, y: 196, width: 88, height: 36, rx: 18, fill: RED }, vti);
  txt('VETO', { x: 320, y: 221, 'text-anchor': 'middle', 'font-size': 20, 'font-weight': 800, fill: '#fff', 'letter-spacing': 1.6 }, vti);
  const ins = el('g', { id: 'p3bub116', opacity: 0 }, box);
  el('rect', { id: 'p3bub116r', x: 268, y: 220, width: 44, height: 24, rx: 12, fill: INK }, ins); txt('116', { x: 290, y: 237, 'text-anchor': 'middle', 'font-size': 15, 'font-weight': 800, fill: '#fff' }, ins);
  txt('ou 2/3', { x: 342, y: 237, 'text-anchor': 'middle', 'font-size': 15, 'font-weight': 800, fill: '#56625B' }, ins);
  // the pen comes back: it lies under the row, ready to sign. An outer group places it, GSAP only turns the inner one (a GSAP
  // svgOrigin on a group that also carries its own translate is taken in the parent's units: the pen ended up outside the bubble)
  const pen = el('g', { id: 'p3bubPen', opacity: 0, transform: 'translate(320 270)' }, box), penIn = el('g', { id: 'p3bubPenIn' }, pen);
  el('use', { href: '#prop-pencil', x: -5, y: -32, width: 10, height: 64 }, penIn); gsap.set(penIn, { transformOrigin: '50% 50%', scale: 0 });
  gsap.set([t1, t2], { scale: 0, transformOrigin: '50% 50%' }); gsap.set(box, { scale: 0, transformOrigin: '20% 100%' });
})();

/* ================================================================ committee pencils, confetti */
const PENS = [0, 1].map(() => { const o = el('g', {}, $('#p3pens')), i = el('g', { opacity: 0 }, o); el('use', { href: '#prop-pencil', x: -2.6, y: -16.6, width: 5.2, height: 16.6 }, i); return { o, i }; });
// confetti from the bill standing on the Diário: a low, wide fountain (it peaks below the caption band) that falls past the paper
const CONF = [...Array(70)].map((_, i) => ({ r: el('rect', { x: -2, y: -3.4, width: 4, height: 6.8, rx: 1, fill: ['#046A38', '#DA291C', '#FFD500', '#D9B23A', '#4C7DAE', '#9A78B8'][i % 6], opacity: 0 }, $('#confetti')),
  a: -Math.PI * (.12 + .76 * rnd()), v: 90 + rnd() * 110, spin: (rnd() - .5) * 900, fl: 3 + rnd() * 5 }));
const CONF_AT = { x: 1020, y: 330 };
// each piece settles on the press's pavement (step 31 rests with them lying there): its ground y is spread by index, not by rnd(),
// so the story's seeded sequence is unchanged; lt = the t at which it lands (y(t) = y0 + sin(a)·v·t + 360t² reaches the ground)
CONF.forEach((p, i) => { const sv = Math.sin(p.a) * p.v, gy = 568 + (i * 37) % 29 - CONF_AT.y;
  p.lt = (-sv + Math.sqrt(sv * sv + 1440 * gy)) / 720; const c = Math.cos(p.lt * p.fl * 6); p.sx = (c < 0 ? -1 : 1) * Math.max(.55, Math.abs(c)); });
const CONF_T = Math.max(...CONF.map(p => p.lt)) + .02; // the CF tween runs to here (≈ 1.2), at the fountain's own speed

/* ================================================================ SETS (Part 2's language): a light pool; the chamber's hall (its floor runs
   down under the proposers' row); the committee room's and Belém office's window light; Lisbon behind Belém and the Imprensa Nacional;
   the Conselho's building around its room. Ink and white at low opacity, so each set takes its phase's colour. Ambient loops are SMIL
   (the engine pauses them while the page scrolls). ?classic=1 leaves every set out, to compare. */
if (!CLASSIC) {
  // the shared sets (sets.js): the hall, the arched window, Lisbon, the lamps, the calçada, the Conselho's room
  const { loop } = SETS, lamp = SETS.lamp, srnd = SETS.rng(13); // its own seed: the story's rnd() stays as it was
  SETS.defs(); SETS.pool();
  $('#defs').insertAdjacentHTML('beforeend', `
    <linearGradient id="p3fadeX" gradientUnits="userSpaceOnUse" x1="430" y1="0" x2="560" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff"/></linearGradient>
    <mask id="p3farMask" maskUnits="userSpaceOnUse" x="300" y="0" width="3700" height="800"><rect x="300" y="0" width="3700" height="800" fill="url(#p3fadeX)"/></mask>`);

  /* the chamber's hall (sets.js: the same room in every part). Its floor runs on down to y 1300: the proposers' row (LINE_Y) and the
     pass-rate board stand on it, with a rug under the row. It shows with the chamber, and only while the camera is over it (centre
     x < ~420): the road to Belém leaves it behind, and it never shows behind Belém or the press. */
  const H = SETS.hall($('#world'), $('#chamber'), { id: 'p3hall', floorH: 900, floorTo: 1300,
    rugs: [[200, 676, 150, 30, 128, 22], [200, LINE_Y + 4, 150, 22, 130, 15, .045]] });
  /* the floor below the chamber, where the proposers stand ("who can propose"): a gallery wall behind them, like the Assembleia's
     Sala dos Passos Perdidos. The hall's arched windows (the pass-rate board hangs on the wall between them), pilasters, a skirting.
     It shows only while the camera is down on this floor (its centre below y ~760): from the chamber's framings it would be a band of
     window tops under the Mesa. */
  const LOB = el('g', { opacity: 0 }, H), WY = LINE_Y - 50; // the wall's foot, just behind the row
  let lb = `<rect x="-900" y="${RATE_Y - 46}" width="2200" height="${WY - RATE_Y + 46}" fill="${INK}" opacity=".035"/>` +
    `<rect x="-900" y="${RATE_Y - 54}" width="2200" height="12" fill="${INK}" opacity=".06"/><rect x="-900" y="${RATE_Y - 42}" width="2200" height="4" fill="#fff" opacity=".5"/>` +
    `<rect x="-900" y="${WY - 6}" width="2200" height="8" fill="${INK}" opacity=".07"/>`;
  const GW = []; // window centres; right behind the board (x 200): a pilaster, no window
  for (let x = -700; x <= 1100; x += 150) {
    if (x === 200) { lb += `<rect x="${x - 12}" y="${RATE_Y - 38}" width="24" height="${WY - RATE_Y + 32}" rx="4" fill="${INK}" opacity=".035"/>`; continue; }
    GW.push(x); lb += `<rect x="${x + 63}" y="${RATE_Y - 38}" width="24" height="${WY - RATE_Y + 32}" rx="4" fill="${INK}" opacity=".035"/>`;
  }
  LOB.innerHTML = lb; SETS.arches(LOB, GW, 24, RATE_Y + 16, WY - 34);
  onTick(() => { const ch = +gsap.getProperty('#chamber', 'opacity') || 0, cx = (200 - cam.x) / cam.s, near = Math.min(1, Math.max(0, 1 - (cx - 300) / 160));
    H.setAttribute('opacity', (ch * near).toFixed(3));
    const cy = (380 - cam.y) / cam.s; LOB.setAttribute('opacity', Math.min(1, Math.max(0, (cy - 760) / 140)).toFixed(3)); });

  /* the committee room (room = world units, inside the iris). Three tall arched windows (x −120 and 40 on the left, 360 on the right;
     a phone at #19–21 sees x 86–314, PC −120–520) throw shafts down to the right onto the floor (y 346+): the one at 40 lands in front
     of the table, in a phone's view. Dust drifts in the light, the lower wall is panelled, the clock and calendar hang from a rail,
     a rug lies under the table. Darker structure + bright glass + light on the floor (no white wash over the room). */
  const CR = el('g', {}); $('#p3room').insertBefore(CR, $('#p3room').children[4]);
  $('#p3room').querySelector('use[href="#prop-window"]')?.remove(); // the small window: replaced by the tall ones
  const CW = [-80, 104, 296], WT = 128, WB = 272; // 104 and 296 sit inside a phone's x 86–314: the windows read there too
  let panel = `<rect x="-900" y="252" width="1380" height="91" fill="${INK}" opacity=".035"/><rect x="-900" y="250" width="1380" height="4" fill="${INK}" opacity=".07"/>`;
  for (let x = -880; x < 480; x += 44) panel += `<rect x="${x}" y="262" width="34" height="72" rx="4" fill="#fff" opacity=".22"/>`;
  // the hall's arched window (sets.js), with the outside through it (sky, clouds, a flock); then the cornice, the rug, the light, the rail
  CR.innerHTML = panel; SETS.arches(CR, CW, 23, WT - 2, WB, { pause: 6 });
  CR.insertAdjacentHTML('beforeend',
    `<path d="M-900 120H480" stroke="${INK}" stroke-opacity=".07" stroke-width="10"/><path d="M-900 113H480" stroke="#fff" stroke-opacity=".6" stroke-width="3"/>` +
    // the rug under the table, then the light on the floor and over it
    `<rect x="70" y="338" width="260" height="44" rx="10" fill="#A4574A" opacity=".1"/><rect x="80" y="344" width="240" height="32" rx="7" fill="none" stroke="#A4574A" stroke-opacity=".12" stroke-width="2"/>` +
    `<ellipse cx="200" cy="250" rx="190" ry="110" fill="url(#set-lamp)" opacity=".28">${loop('opacity', '.2;.34;.2', 6.4)}</ellipse>` +
    // the rail the clock and the calendar hang from (they are drawn after this group, on their cords)
    `<rect x="146" y="146" width="114" height="6" rx="3" fill="#B98553"/><circle cx="152" cy="149" r="2.6" fill="#8A5A3B"/><circle cx="254" cy="149" r="2.6" fill="#8A5A3B"/>` +
    `<path d="M172 152V172M232 152V166" stroke="${INK}" stroke-opacity=".35" stroke-width="1.2"/>`);
  // Belém's office: no set of its own (a rug, window beams or floor patches read as a glitch under the desk: the user)

  /* Lisbon behind Belém and the Imprensa Nacional and Belém's office (first in #p3ext, behind the roads): a haze on the horizon, far hills with roofs,
     the 25 de Abril bridge between the two buildings, nearer hills, birds. Masked in from x 430, so it never stands behind the
     chamber. Ground line y 562 (Belém x 470–770, the press 950–1150). */
  const FAR = el('g', { mask: 'url(#p3farMask)' }); $('#p3ext').insertBefore(FAR, $('#p3ext').firstChild);
  const f = SETS.far({ x0: -400, x1: 4000, ground: 564, inset: 20, rnd: srnd, hills: [[530, 34, 1.7, .035], [552, 20, 4.4, .05]], bridge: { x: 827, deck: 514, s: .9 },
    birds: [[400, 1600, 330, 36, -4, 1.2], [400, 1600, 344, 36, -4.7, 1], [400, 1600, 322, 36, -5.3, .9], [400, 1600, 380, 49, -22, 1.1]] });
  // no parallax: the far layer stays put (a camera-driven background read as broken); its life is the birds and the clouds
  FAR.innerHTML = `<g id="p3farIn">${f}</g>`; const FARIN = $('#p3farIn');
  FARIN.append(...$$('.p3cloud')); // the clouds belong to the sky, behind the street
  /* the street, from the chamber's door to Belém and on to the press (after Lisbon, before the trail): the ground of the city in
     front of the hills, the calçada portuguesa's waves in the square before Belém, the road itself as a lane (kerb, pale surface) the
     green trail draws along. Faded in from x ~180 so it rises out of the chamber's floor; it leaves before the Conselho shows below. */
  $('#defs').insertAdjacentHTML('beforeend',
    '<linearGradient id="p3stFade" gradientUnits="userSpaceOnUse" x1="170" y1="0" x2="330" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff"/></linearGradient>' +
    '<mask id="p3stMask" maskUnits="userSpaceOnUse" x="0" y="300" width="1700" height="700"><rect x="0" y="300" width="1700" height="700" fill="url(#p3stFade)"/></mask>' +
    '<radialGradient id="p3sqFade" gradientUnits="userSpaceOnUse" cx="640" cy="640" r="260" gradientTransform="translate(640 640) scale(1 .42) translate(-640 -640)"><stop offset="0" stop-color="#fff"/><stop offset=".75" stop-color="#fff" stop-opacity=".7"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>' +
    '<mask id="p3sqMask" maskUnits="userSpaceOnUse" x="300" y="540" width="700" height="240"><rect x="300" y="540" width="700" height="240" fill="url(#p3sqFade)"/></mask>');
  const ST = el('g', { id: 'p3street', mask: 'url(#p3stMask)' }); $('#p3ext').insertBefore(ST, $('#p3road1'));
  let st = `<rect x="0" y="551" width="1600" height="271" fill="${INK}" opacity=".028"/><rect x="0" y="549" width="1600" height="4" fill="${INK}" opacity=".05"/>`; // top at Belém's base (550.6)
  // calçada: rows of waves in ink, the classic Lisbon square, fading out at the square's edge
  const wv = SETS.calcada(380, 900, 588, 780);
  st += `<g mask="url(#p3sqMask)">${wv}</g>`;
  // the lane: a kerb, a pale surface, a faint dashed middle; the trail (#p3road1/2) draws over it
  for (const [d, w] of [[ROAD1, 16], [ROAD2, 14]]) st += `<path d="${d}" transform="translate(0 2.5)" fill="none" stroke="${INK}" stroke-opacity=".1" stroke-width="${w + 8}" stroke-linecap="round"/>` +
    `<path d="${d}" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="${w + 4}" stroke-linecap="round"/>` +
    `<path d="${d}" fill="none" stroke="${INK}" stroke-opacity=".12" stroke-width="1.4" stroke-dasharray="5 9" stroke-linecap="round"/>`;
  ST.innerHTML = st;
  // Belém's own level for the coda (#33–34): the street there leaves with #p3street (it runs down where the Conselho stands), so this
  // strip brings back only Belém's ground, kerb and calçada, y 560–644, above the Conselho's cornice (648). Its lamps are #p3belG's own.
  const BS = el('g', { id: 'p3belSt', opacity: 0 }); $('#p3ext').insertBefore(BS, $('#p3belG'));
  const bw = SETS.calcada(380, 900, 588, 636);
  BS.innerHTML = `<rect x="200" y="551" width="1000" height="93" fill="${INK}" opacity=".03"/><rect x="200" y="549" width="1000" height="4" fill="${INK}" opacity=".05"/>` +
    `<g mask="url(#p3sqMask)">${bw}</g><rect x="200" y="640" width="1000" height="5" rx="2" fill="${INK}" opacity=".09"/>`;
  // along the way (after the trail, before Belém): trees behind the road, lamps on its near side. None in front of the walker's feet.
  const AL = el('g', { id: 'p3along' }); $('#p3ext').insertBefore(AL, $('#p3belG'));
  AL.innerHTML = [[352, 650, 52, 'prop-tree'], [426, 606, 44, 'prop-tree-pine'], [830, 556, 40, 'prop-tree'], [880, 557, 30, 'prop-shrub']]
      .map(([x, y, h, id]) => { const a = ART.attrs(id, x, y, h); return `<use href="${a.href}" x="${a.x}" y="${a.y}" width="${a.width}" height="${a.height}"/>`; }).join('') +
    lamp(292, 742, .4) + lamp(484, 664, 1.3) + lamp(915, 612, 2.1); // clear of the tree at 792 and the one behind the road at 830
  // two lamp posts on Belém's wings, in front of the palace (in #p3belG: they leave with it), and one on the press's pavement
  const LB = el('g', {}); $('#p3belG').insertBefore(LB, $('#p3belLab')); LB.innerHTML = lamp(522, 568, 0) + lamp(740, 568, 1.7); // on the wings: the minister stands at the door with his decree (x 644–704)
  const LP = el('g', {}); $('#p3pressG').insertBefore(LP, $('#p3pressBody')); LP.innerHTML = lamp(930, 572, .9) + lamp(1240, 572, 2.4); // 1240: clear of the Diário (it stands at 1077–1212)

  /* the Conselho's building around its room (a cutaway: pediment, roof, wings with windows), first thing in #p3gov. Room: GX0/GY0 + 400×300. */
  const GV = el('g', {}); $('#p3gov').insertBefore(GV, $('#p3gov').firstChild); const CX = GX0, CY = GY0;
  // no pediment: Belém stands right above it (a roof here poked up under the palace's label); the block starts below Belém's label
  let g = `<rect x="${CX - 150}" y="${CY - 40}" width="700" height="410" rx="16" fill="${INK}" opacity=".04"/>` +
    `<rect x="${CX - 166}" y="${CY - 52}" width="732" height="20" rx="8" fill="${INK}" opacity=".07"/>` +
    `<rect x="${CX - 150}" y="${CY + 296}" width="700" height="12" rx="4" fill="${INK}" opacity=".06"/>`;
  [-120, -60, 460, 520].forEach(dx => { const x = CX + dx;
    g += `<path d="M${x - 18} ${CY + 150}V${CY + 30}a18 18 0 0 1 36 0V${CY + 150}z" fill="#fff" opacity=".55"/>` +
      `<path d="M${x} ${CY + 12}V${CY + 150}M${x - 18} ${CY + 80}H${x + 18}" stroke="${INK}" stroke-opacity=".08" stroke-width="2.4"/>` +
      `<path d="M${x - 18} ${CY + 270}V${CY + 200}a18 18 0 0 1 36 0V${CY + 270}z" fill="#fff" opacity=".55"/>` +
      `<path d="M${x} ${CY + 182}V${CY + 270}" stroke="${INK}" stroke-opacity=".08" stroke-width="2.4"/>`; });
  [-150, -10, 412, 532].forEach(dx => g += `<rect x="${CX + dx}" y="${CY - 32}" width="18" height="328" rx="4" fill="#fff" opacity=".3"/>`);
  GV.innerHTML = g;
  // inside: the room's wall, rail, dado and floor run on across a desktop's view (x 120–1100), with two more of its windows either side;
  // it starts under Belém's street strip (y 650, a cornice there) and fades in as the camera comes down to the Conselho, out as it goes back up
  const GI = el('g', { opacity: 0 }); $('#p3gov').insertBefore(GI, GV.nextSibling);
  GI.innerHTML = SETS.conselhoInside({ cx: CX, cy: CY, x0: 120, x1: 1100, top: 650, band: true, windows: [-250, -110, 470, 610] });
  onTick(() => { const cy = (430 - cam.y) / cam.s; GI.setAttribute('opacity', Math.min(1, Math.max(0, (cy - 660) / 150)).toFixed(3)); });

  // the Conselho room's light: none (a sun patch on the wall and a glow pool read as a reflection and a stain)
}

/* ================================================================ proxies: the hero, its live reactions, the board's iris, confetti, the board walker */
const pp = { x: 200, y: 505, s: 0, r: 0, leg: 0, hop: 0, sq: 1, aL: 0, aR: 0, ex: 0, ey: 0, o: 1, tap: 0 };
const LIVE = { hop: 0, r: 0 }, BIR = { r: 0 }, NW = { h: 0 }, CF = { t: 0 }, MH = { t: 0, hop: 0 }, CNT = { n: 0 };
const P = Object.fromEntries(['paperPos', 'pbody', 'pshadow', 'legL', 'legR', 'armL', 'armR', 'peyes', 'ptextWrap', 'plines'].map(id => [id, $('#' + id)]));
const fmt = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
onTick(() => {
  const hop = pp.hop + LIVE.hop, sw = Math.sin(pp.leg * Math.PI * 2), bob = -Math.abs(sw) * 1.8, sq = pp.sq, sx = 1 + (1 - sq) * .45;
  P.paperPos.setAttribute('transform', `translate(${pp.x} ${pp.y}) scale(${pp.s})`); P.paperPos.setAttribute('opacity', pp.o);
  P.pbody.setAttribute('transform', `translate(0 ${-hop + bob}) rotate(${pp.r + LIVE.r} 0 54) translate(0 54) scale(${sx} ${sq}) translate(0 -54)`);
  const k = Math.max(.35, 1 - hop / 90); P.pshadow.setAttribute('transform', `translate(0 54) scale(${k}) translate(0 -54)`); P.pshadow.setAttribute('opacity', .14 * k);
  // feet shuffle about the hips (a foot dot swings forward and lifts), hands swing about the shoulders
  P.legL.setAttribute('transform', `rotate(${sw * 20} -10 36)`); P.legR.setAttribute('transform', `rotate(${-sw * 20 + pp.tap} 10 36)`);
  P.armL.setAttribute('transform', `rotate(${pp.aL - sw * 16} -27 2)`); P.armR.setAttribute('transform', `rotate(${-pp.aR - sw * 16} 27 2)`);
  P.peyes.setAttribute('transform', `translate(${pp.ex} ${pp.ey})`);
  // the bill always shows grey lines, never its words: in close-ups the phrase crowded the sheet under the face (the user's call,
  // 2026-10-19). The words are read where they belong: the committee's article cards and the Diário da República.
  P.ptextWrap.setAttribute('opacity', 0); P.plines.setAttribute('opacity', 1);
  $('#p3boardC').setAttribute('r', BIR.r);
  $('#p3newsR').setAttribute('height', NW.h + 4); $('#p3roll').setAttribute('transform', `translate(0 ${NW.h})`);
  WHO.cnt.textContent = fmt(CNT.n); FCT.f.t.textContent = Math.round(FC.f); FCT.c.t.textContent = Math.round(FC.c);
  CONF.forEach(p => { const t = CF.t; if (t <= 0) { p.r.setAttribute('opacity', 0); return; } p.r.setAttribute('opacity', 1);
    const u = Math.min(t, p.lt), down = t >= p.lt; // landed: it stops where it hit and lies flat (squashed), no more flutter
    p.r.setAttribute('transform', `translate(${CONF_AT.x + Math.cos(p.a) * p.v * u * 1.3} ${CONF_AT.y + Math.sin(p.a) * p.v * u + 360 * u * u}) rotate(${p.spin * u}) scale(${down ? p.sx : Math.cos(u * p.fl * 6)} ${down ? .45 : 1})`); });
  if (BOARD) BOARD.tick();
});

/* ================================================================ hero helpers (all tweens on proxies or attributes: scrub-safe) */
const MOOD = { // mouth (same command structure so they morph), brows
  smile: ['M-6.5 -16.5Q0 -11 6.5 -16.5Q0 -11 -6.5 -16.5Z', 'M-12 -33.5Q-8 -35.5 -4 -33.5', 'M4 -33.5Q8 -35.5 12 -33.5'],
  grin: ['M-7.5 -17.5Q0 -17 7.5 -17.5Q0 -7 -7.5 -17.5Z', 'M-12 -35.5Q-8 -38.5 -4 -36', 'M4 -36Q8 -38.5 12 -35.5'],
  sad: ['M-5.5 -12.5Q0 -17 5.5 -12.5Q0 -17 -5.5 -12.5Z', 'M-12 -32.5Q-8 -33.5 -4.5 -36', 'M4.5 -36Q8 -33.5 12 -32.5'],
  flat: ['M-5 -14.5Q0 -15 5 -14.5Q0 -15 -5 -14.5Z', 'M-12 -34Q-8 -35 -4 -35', 'M4 -35Q8 -35 12 -34'],
  wow: ['M-3.6 -15Q0 -20.5 3.6 -15Q0 -9.5 -3.6 -15Z', 'M-12 -36Q-8 -39 -4 -36.5', 'M4 -36.5Q8 -39 12 -36'] };
const mood = (tl, m, at, d = .25) => tl.to('#mouth', { attr: { d: MOOD[m][0] }, duration: d, ease: 'power2.out' }, at)
  .to('#browL', { attr: { d: MOOD[m][1] }, duration: d }, at).to('#browR', { attr: { d: MOOD[m][2] }, duration: d }, at);
const eyes = (tl, ex, ey, at, d = .3) => tl.to(pp, { ex, ey, duration: d, ease: 'power2.inOut' }, at);
const dart = (tl, at, d = 2.2) => tl.to(pp, { keyframes: { ex: [-1.8, 1.8, -1.3, 1.6, 0], easeEach: 'sine.inOut' }, duration: d }, at);
const arms = (tl, aL, aR, at, d = .3, ease = 'back.out(2)') => tl.to(pp, { aL, aR, duration: d, ease }, at);
const walk = (tl, at, d) => tl.to(pp, { leg: '+=' + Math.max(1, Math.round(d * 2.4)), duration: d, ease: 'none' }, at);
const walkTo = (tl, p, at, d, extra = {}) => { tl.to(pp, { x: p.x, y: p.y, ...extra, duration: d, ease: 'power2.inOut' }, at); walk(tl, at, d); };
// a jump on an arc: anticipation squash, stretch on take-off, an arc in `hop`, landing squash + overshoot (land = false skips the landing)
function hopTo(tl, p, at, d = .7, h = 30, land = true) {
  tl.to(pp, { sq: .8, duration: .12, ease: 'power2.in' }, at - .12).to(pp, { sq: 1.06, duration: .16, ease: 'power2.out' }, at)
    .to(pp, { ...p, duration: d, ease: 'power1.inOut' }, at)
    .to(pp, { hop: h, duration: d / 2, ease: 'power1.out' }, at).to(pp, { hop: 0, duration: d / 2, ease: 'power2.in' }, at + d / 2);
  if (land) tl.to(pp, { sq: .9, duration: .1, ease: 'power2.out' }, at + d).to(pp, { sq: 1, duration: .35, ease: 'back.out(2)' }, at + d + .1);
}
const bounce = (tl, at, h = 16, d = .36) => tl.to(pp, { hop: h, duration: d / 2, ease: 'power1.out' }, at).to(pp, { hop: 0, duration: d / 2, ease: 'power2.in' }, at + d / 2);
const wave = (tl, at, d = 1.2) => { arms(tl, 0, 110, at); tl.to(pp, { keyframes: { aR: [80, 112, 80, 112], easeEach: 'sine.inOut' }, duration: d }, at + .3); arms(tl, 0, 0, at + .3 + d, .35, 'power2.inOut'); };
// walk along a road path, feet on the road, scale easing from s0 to s1 (perspective: farther = smaller)
function walkPath(tl, path, at, d, s0, s1, n = 30) { const L = path.getTotalLength(), kf = [];
  for (let i = 1; i <= n; i++) { const q = path.getPointAtLength(L * i / n), s = s0 + (s1 - s0) * i / n; kf.push({ x: q.x, y: q.y - 54 * s, s, duration: d / n, ease: 'none' }); }
  tl.to(pp, { keyframes: kf }, at); walk(tl, at, d); }
// a camera kick toward the stamp (from the HOME framing), then back
function punch(tl, at, x = 200, y = 495, k = 1.05) { const p = vb(x, y), s = HOME.s * k;
  tl.to(cam, { x: p.x - x * s, y: p.y - y * s, s, duration: .16, ease: 'power2.out' }, at).to(cam, { ...HOME, duration: .6, ease: 'power2.inOut' }, at + .16); }
// a celebration jump in place: crouch, up with arms high, land, overshoot
function cheer(tl, at, h = 28) { tl.to(pp, { sq: .8, duration: .15, ease: 'power2.in' }, at - .15).to(pp, { sq: 1.06, duration: .15, ease: 'power2.out' }, at);
  arms(tl, 108, 108, at); bounce(tl, at, h, .56); tl.to(pp, { sq: .9, duration: .1 }, at + .56).to(pp, { sq: 1, duration: .35, ease: 'back.out(2)' }, at + .66); }
// pop: anything appearing (STYLE.md §7). Scale from the bottom centre unless told otherwise.
const pop = (tl, t, at, d = .5, ease = 'back.out(2.4)', origin = '50% 100%') => tl.fromTo(t, { scale: 0, opacity: 0, transformOrigin: origin }, { scale: 1, opacity: 1, duration: d, ease, immediateRender: false }, at);
const fr = (tl, t, a, b, at) => tl.fromTo(t, a, { ...b, immediateRender: false }, at);
// a party's dots stand up together (the "levantados e sentados" vote): one hop with a tiny ripple through the wedge
const standUp = (tl, ids, at, h = 5) => tl.to(ids.flatMap(seatsBy).map(s => s.f), { keyframes: [{ y: -h, duration: .18, ease: 'power1.out' }, { y: 0, duration: .22, ease: 'power2.in' }], stagger: { amount: .14, from: 'center' } }, at);
// the tally proxy T is shared by every vote: a later vote's fromTo resets it on rewind, so after each vote hold its count over a range
const p3holdT = (tl, colorOf, from, to) => { const f = SEAT.filter(s => colorOf(s) === GREEN).length, c = SEAT.filter(s => colorOf(s) === RED).length;
  tl.fromTo(T, { f, c }, { f, c, duration: to - from, ease: 'none', immediateRender: false }, from); };
// k = vh of scroll per unit of time: at 20, a 3.6-unit caption stays on screen for ~72vh
const K = 20;
// step mode: every segment also rests on its own last frame
const seg = (build, k = K, extra = 0) => { const i = addSeg(100, tl => { build(tl); rest(tl, tl.duration() - .02); }); segs[i].sp.style.setProperty('--h', Math.round(segs[i].dur * k + extra) + 'vh'); return i; };
const heroVb = () => vb(SPOT.x, SPOT.y);
const dimSeats = (tl, at, o = .22, d = .5) => tl.to(SEAT.map(s => s.f), { opacity: o, duration: d }, at);
$('#p3bulbPos').setAttribute('transform', `translate(${BULB.x} ${BULB.y})`);
gsap.set('#sign', { strokeDasharray: 40, strokeDashoffset: 40 });
['#p3road1', '#p3road2'].forEach(r => { const L = $(r).getTotalLength(); gsap.set(r, { strokeDasharray: L, strokeDashoffset: L }); });
gsap.set('#p3beam', { svgOrigin: '320 197' });
gsap.set('#p3minW', { x: 420 }); gsap.set('#p3dcr', { opacity: 0 }); // the minister starts off to the right (past a desktop's edge at DECCAM: at +150 he stood in view on PC), the decree not yet shown
function setLines(g, lines, y0, dy, fs) { g.innerHTML = ''; lines.forEach((l, i) => txt(l, { y: y0 + i * dy, 'font-size': fs }, g)); }
function heroText(g, text) { const lines = wrapText(text, text.length > 50 ? 20 : 17), dy = Math.min(8, 33 / lines.length), long = Math.max(...lines.map(l => l.length));
  setLines(g, lines, -1 + (lines.length < 4 ? 4 : 0), dy, Math.min(6.6, dy * .86, 56 / (long * .48))); }
// after a tap: a seamless jump to the start of segment k (it maps to the same frame), then a 600 ms glide to its local time t,
// so the tap visibly starts the next beat instead of landing on a frame identical to the one under the panel
function glide(k, t) { const s = segs[k];
  // segments built after a tap come in partly played (addSeg's timeline runs on real time until it is added to the master), so
  // their first tweens leak onto the screen: one pass back to 0 and forward again puts every element in its proper state
  const now = master.time(); master.time(0, true); master.time(now, true);
  // step mode: the tap plays on into the new segment's first step (toSeg learns the appended stops)
  if (STEP) { toSeg(k); return; }
  scrollTo(0, s.sp.offsetTop + 2); onScroll();
  const h = s.sp.offsetHeight - (k === segs.length - 1 ? innerHeight : 0), y1 = s.sp.offsetTop + Math.min(.95, t / s.dur) * h;
  if (reduce) { scrollTo(0, y1); onScroll(); return; }
  const o = { y: scrollY }; gsap.to(o, { y: y1, duration: .6, ease: 'power2.inOut', onUpdate: () => scrollTo(0, o.y) }); }

/* ---------------- 1 · how a vote works: the demo vote, 116 is not needed, parties vote together */
seg(tl => {
  introOut(tl);
  const a = phase(tl, 0, .6) + .6;
  // like parts 1 and 2, the opening is the title alone: the seats are in place (no pop to catch half way) but the room fades in after the intro leaves
  chamberShown(); gsap.set('#chamber', { opacity: 0 }); tl.to('#chamber', { opacity: 1, duration: .6, ease: 'power1.out' }, .5);
  cap(tl, 'Para decidir, os deputados <span class="g">votam</span>.<small>Verde: sim. Vermelho: não.</small>', a, 3.2);
  const shuffled = [...SEAT].sort(() => rnd() - .5), demo = new Map(shuffled.map((s, i) => [s, i < 100 ? GREEN : i < 190 ? RED : GREY])), abst = shuffled.slice(190).map(s => s.f);
  vote(tl, s => demo.get(s), a + .6, 2.6); const b = a + 9.2; p3holdT(tl, s => demo.get(s), a + 3.2, b + 4.2);
  rest(tl, a + 3.35); // step: the room has voted
  cap(tl, '<span class="g">100</span> sim. <span class="r">90</span> não.<small>Os 40 cinzentos abstiveram-se: nem sim, nem não. Há mais verdes do que vermelhos?</small>', a + 3.4, 2.6);
  tl.to('#tF', { scale: 1.3, transformOrigin: '50% 60%', duration: .25, ease: 'back.out(3)', yoyo: true, repeat: 1 }, a + 4.1);
  rest(tl, a + 4.95); // step: the question (more greens than reds?) before the answer
  bigStamp(tl, 'PASSA!', '#046A38', a + 5, 3.4); punch(tl, a + 5.15); rest(tl, a + 8.35); // step: PASSA! (it fades at a + 8.4)
  cap(tl, 'Passa!<small>Quem se abstém não conta. <button class="fonte" data-f="passa">fonte</button></small>', a + 6.2, 2.8);
  tl.fromTo(abst, { scale: 1 }, { scale: 1.6, duration: .2, ease: 'power2.out', yoyo: true, repeat: 1, stagger: { amount: .7, from: 'center' }, immediateRender: false }, a + 6.7);
  // 116 is not needed: part 1's counter slides into the well over the 100 : 90, and a soft ink line crosses it out
  cap(tl, 'Para uma lei, <span class="k">não é preciso 116</span>.<small>Basta haver mais sins do que nãos, com a maioria dos deputados na sala. <button class="fonte" data-f="p116">fonte</button></small>', b, 4);
  fr(tl, L116, { opacity: 0 }, { opacity: 1, duration: .3 }, b + .4); fr(tl, L116i, { x: 34 }, { x: 0, duration: .55, ease: 'back.out(1.8)' }, b + .4);
  fr(tl, L116x, { strokeDashoffset: 70 }, { strokeDashoffset: 0, duration: .35, ease: 'none' }, b + 1.5);
  fr(tl, L116i, { opacity: 1 }, { opacity: .45, duration: .3 }, b + 1.85);
  tl.fromTo('#tallyG', { scale: 1 }, { scale: 1.08, transformOrigin: '50% 50%', duration: .2, ease: 'power2.out', yoyo: true, repeat: 1, immediateRender: false }, b + 2.4);
  // parties vote together: back to the party colours, then each wedge stands up as one, left to right
  const c = b + 4.6; rest(tl, c - .35); // step: 116 crossed out
  tl.to(L116, { opacity: 0, duration: .3, ease: 'power2.in' }, c - .3); cardsDown(tl, c - .3);
  cap(tl, 'Quase sempre, os deputados de cada partido <span class="k">votam juntos</span>.<small>Vota-se de pé ou sentado. <button class="fonte" data-f="juntos">fonte</button></small>', c, 3.8);
  ORDER.forEach((id, k) => standUp(tl, [id], c + .6 + k * .5));
  standUp(tl, ORDER, c + 3.4, 3);
  tl.to({}, { duration: .2 }, c + 4);
});
/* ---------------- 2 · the thread: your Moinho seat, then you get an idea */
seg(tl => {
  const a = phase(tl, 1, 0, vb(you.x, you.y));
  tl.to('#labels', { opacity: 0, duration: .5 }, .2);
  camTo(tl, THREAD, .2, 2); focusParties(tl, ['moinho'], .6, .6);
  // João sits there now (part 1's ending): his face on the seat, his name over it
  cap(tl, 'Lembras-te da Inês e do João, do <span class="k">Moinho</span>?', a, 2.8);
  fr(tl, you.f, { opacity: 1 }, { opacity: 0, duration: .1 }, a + .3); tl.set(TH.joao.o, { opacity: 1 }, a + .3); pop(tl, TH.joao.i, a + .3, .45, 'back.out(2.4)');
  tl.set(TH.tJ.o, { opacity: 1 }, a + .7); pop(tl, TH.tJ.i, a + .7, .4);
  tl.to(TH.joao.i, { keyframes: [{ scaleY: .88, duration: .12, ease: 'power2.in' }, { y: -5, scaleY: 1.04, duration: .18, ease: 'power1.out' }, { y: 0, scaleY: 1, duration: .2, ease: 'power2.in' }] }, a + 1.6);
  // …now the seat is yours: the face squashes and comes back as yours, the name becomes TU
  const y = a + 3; rest(tl, y - .05); // step: João in the Moinho seat
  cap(tl, 'Agora imagina que o lugar é <span class="k">teu</span>.', y, 3);
  tl.to(TH.joao.i, { scale: .1, duration: .15, ease: 'power2.in' }, y + .3).set(TH.joao.o, { opacity: 0 }, y + .45).set(TH.me.o, { opacity: 1 }, y + .45);
  fr(tl, TH.me.i, { scale: .1 }, { scale: 1, duration: .45, ease: 'back.out(2.4)' }, y + .45);
  tl.to(TH.tJ.i, { scale: 0, duration: .2, ease: 'power2.in' }, y + .3).set(TH.tJ.o, { opacity: 0 }, y + .5).set(TH.tU.o, { opacity: 1 }, y + .5); pop(tl, TH.tU.i, y + .5, .45);
  tl.to(halo, { opacity: 1, duration: .4 }, y + .7);
  // aha: the TU tag steps aside, the bulb flickers on over your seat, the rays turn
  const i = y + 3.1; rest(tl, i - .25); // step: the seat is yours, TU over it
  tl.to(TH.tU.i, { scale: 0, duration: .25, ease: 'power2.in' }, i - .2);
  tl.fromTo('#p3bulb', { opacity: 0, scale: .4, transformOrigin: '50% 100%' }, { keyframes: { opacity: [0, 1, .3, 1, .6, 1] }, scale: 1, duration: .55, ease: 'back.out(2.4)', immediateRender: false }, i)
    // the rays turn about the glass centre (svgOrigin 0 0 = #p3bulb's origin, as art.js draws them), never about a bbox
    // percentage: it was lost and they swung round the use's corner, ending off to the bulb's lower left
    .fromTo('#p3rays', { scale: 0, rotation: 0, svgOrigin: '0 0' }, { scale: 1, duration: .45, ease: 'back.out(2.4)', immediateRender: false }, i + .4)
    .fromTo('#p3rays', { rotation: 0 }, { rotation: 60, svgOrigin: '0 0', duration: 2, ease: 'none', immediateRender: false }, i + .4);
  fr(tl, TH.me.i, { y: 0 }, { keyframes: [{ y: -6, duration: .2, ease: 'power1.out' }, { y: 0, duration: .22, ease: 'power2.in' }] }, i + .1);
  cap(tl, 'Tens uma <span class="g">ideia</span>!', i + .2, 0).id = 'cIdea';
  tl.to({}, { duration: .4 }, i + 2);
}, K, 40);

/* ---------------- TAP 1 · the idea */
let IDEA;
$('#ideas').innerHTML = Object.entries(IDEAS).map(([k, v]) => `<button class="tile" data-k="${k}"><span class="tdisc"><svg viewBox="0 0 40 40" aria-hidden="true">${ICON[k]}</svg></span><span>${v.short}</span></button>`).join('');
$$('#ideas button').forEach(b => b.onclick = () => { if (IDEA) return; IDEA = b.dataset.k; b.classList.add('picked'); // the tile pops, then the panel goes
  setTimeout(() => { closeGate(false); buildAfterIdea(); }, 300); });
openGate($('#gIdea'), 22, 0); // PC: no lift (the bulb is high, the panel low; lifted, the bulb ran into the top edge)

const textOf = (k, take = {}) => IDEAS[k].p.map((s, i) => take[i] || s).join(' ');
function buildAfterIdea() {
  heroText($('#ptext'), textOf(IDEA)); IDEAS[IDEA].p.forEach((s, k) => cardText(COMMR.cards[k].old, s)); const SEG3 = segs.length;
  /* ---------------- 3 · the bill is born; who can propose one; the Mesa admits it */
  seg(tl => {
    tl.to('#cIdea', { opacity: 0, duration: .3 }, 0).to(halo, { opacity: 0, duration: .3 }, 0);
    tl.to(TH.me.o, { opacity: 0, duration: .2 }, .5).fromTo(you.f, { opacity: 0 }, { opacity: 1, duration: .2, immediateRender: false }, .5);
    tl.to('#p3bulb', { keyframes: { rotation: [-10, 10, -10, 10, 0], easeEach: 'sine.inOut' }, transformOrigin: '50% 100%', duration: .5 }, .1)
      .to('#p3bulb', { scale: 1.6, opacity: 0, duration: .3, ease: 'power2.in' }, .6);
    tl.set(pp, { x: BULB.x, y: BULB.y, s: 0, r: -25 }, .7).to(pp, { s: .72, r: 0, duration: .5, ease: 'back.out(2.4)' }, .75);
    mood(tl, 'grin', .8);
    // the seats step back (one focal point: the bill), the camera keeps the top row under the caption band
    dimSeats(tl, 1.1, .3, .8); camTo(tl, BORN, .9, 1.8);
    hopTo(tl, { x: 200, y: 505 }, 1.5, .9, 34);
    cap(tl, 'A tua ideia vira um <span class="g">projeto de lei</span>.', 1, 2.6);
    wave(tl, 2.5, 1); mood(tl, 'smile', 3.9);
    // who can propose: the camera drops to a row on the floor below the Mesa; the first proposer pops during the move
    rest(tl, 3.55); // step: the bill, waving
    tl.to('#p3line', { opacity: 1, duration: .01 }, 3.6).to('#mesa', { opacity: 0, duration: .4 }, 3.8); camTo(tl, LINECAM, 3.6, 1.8);
    cap(tl, 'Quem pode propor uma lei?<small>Os deputados, as assembleias dos Açores e da Madeira, e os cidadãos: basta juntarem 20 000 assinaturas. <button class="fonte" data-f="propor">fonte</button></small>', 4.2, 4);
    WHO.slots.slice(0, 3).forEach((w, k) => { const t = 4.4 + k * .6; pop(tl, w.o, t, .5, 'back.out(1.8)'); if (k < 2) pop(tl, w.m, t + .35, .4); });
    fr(tl, ['#p3cnt', '#p3cntL'], { opacity: 0 }, { opacity: 1, duration: .3 }, 6.0); fr(tl, CNT, { n: 0 }, { n: 20000, duration: 1.2, ease: 'none' }, 6.0);
    fr(tl, '#p3cnt', { scale: 1 }, { scale: 1.25, transformOrigin: '50% 70%', duration: .2, ease: 'back.out(3)', yoyo: true, repeat: 1 }, 7.2);
    tl.to(['#p3cnt', '#p3cntL'], { opacity: 0, y: -6, duration: .3, ease: 'power2.in' }, 7.6); pop(tl, WHO.slots[2].m, 7.9, .4); // the count bows out, then its bill pops (one thing at a time)
    tl.to(WHO.slots.slice(0, 3).map(w => w.m), { y: -3, duration: .3, ease: 'sine.inOut', yoyo: true, repeat: 1, stagger: .2 }, 7.4);
    // …and the Government, whose bills nearly always pass: the camera pulls back, part 2's board rises over the row
    const g = 8.6, gov = WHO.slots[3]; rest(tl, g - .05); // step: deputies, the islands, 20 000 citizens
    cap(tl, '…e o <span class="k">Governo</span>.<small>As propostas do Governo quase sempre passam: 70 em 73. <button class="fonte" data-f="propostas">fonte</button></small>', g, 3.8);
    pop(tl, gov.o, g + .2, .5, 'back.out(1.8)'); pop(tl, gov.m, g + .55, .4);
    camTo(tl, RATECAM, g + .9, 1.4);
    tl.set(RATE.g, { opacity: 1 }, g + 1.3); fr(tl, RATE.i, { y: 40, opacity: 0 }, { y: 0, opacity: 1, duration: .55, ease: 'back.out(1.8)' }, g + 1.3);
    fr(tl, RATE.A, { scale: 0 }, { scale: 1, duration: .25, ease: 'back.out(2.4)', stagger: { amount: .4 } }, g + 1.7);
    fr(tl, RATE.A.slice(0, 70), { attr: { fill: '#DDE3DF' } }, { attr: { fill: GREEN }, duration: .1, ease: 'none', stagger: { amount: 1 } }, g + 2.2);
    pop(tl, RATE.nA, g + 3.2, .4, 'back.out(2.4)', '100% 50%');
    // deputies' projects: far more of them, and 1 in 4 passes
    const d = g + 4.2; rest(tl, d - .05); // step: the Government, 70 of 73
    cap(tl, 'Dos projetos dos deputados, só <span class="g">1 em cada 4</span> passa a 1.ª votação.<small><button class="fonte" data-f="propostas">fonte</button></small>', d, 3.8);
    fr(tl, RATE.B, { scale: 0 }, { scale: 1, duration: .2, ease: 'back.out(2.4)', stagger: { amount: .8 } }, d + .2);
    fr(tl, RATE.B.slice(0, 119), { attr: { fill: '#DDE3DF' } }, { attr: { fill: GREEN }, duration: .1, ease: 'none', stagger: { amount: 1.2 } }, d + 1.1);
    pop(tl, RATE.nB, d + 2.3, .4, 'back.out(2.4)', '100% 50%');
    fr(tl, RATE.B.slice(119), { opacity: 1 }, { opacity: .45, duration: .5 }, d + 2.6);
    tl.to(WHO.slots[0].m, { keyframes: { rotation: [-8, 6, -4, 0], easeEach: 'sine.inOut' }, transformOrigin: '50% 100%', duration: .8 }, d + 2.6);
    // back up to the Mesa: the bill has walked to its spot meanwhile; the seats stay dim, the Mesa is the focus
    const m = d + 4; rest(tl, m - .5); // step: 1 in 4
    tl.to(RATE.i, { opacity: 0, y: 20, duration: .35, ease: 'power2.in' }, m - .45); // gone before the pan: it would cross the Mesa
    walkTo(tl, SPOT, m - .45, 1.4); // after the rest: walking under the "1 em 4" board, a rest caught it mid-stride
    camTo(tl, MESA, m, 2.2); // the same framing the bill was born in: the whole room, dimmed, around the bill and the Mesa
    tl.to('#p3line', { opacity: 0, duration: .3 }, m + 1).to('#mesa', { opacity: 1, duration: .4 }, m + 1.2);
    look(tl, 0, 1.2, m + 1.2, 1);
    cap(tl, 'Primeiro, a <span class="k">Mesa</span> aceita-o.<small>A Mesa é o Presidente da Assembleia e a equipa que o ajuda a dirigir as reuniões.</small>', m + .4, 4.2);
    eyes(tl, 1.6, -.6, m + 1.6);
    tl.to('#par', { y: -6, duration: .15, yoyo: true, repeat: 3 }, m + 2);
    // the rubber stamp swings in from the Mesa on an arc, thumps, lifts away
    $('#p3stamper').setAttribute('transform', `translate(${SPOT.x} ${SPOT.y + 6.5}) scale(1.45)`);
    const S = m + 2.9; // the thump
    tl.fromTo('#p3stIn', { x: 60, y: -80, rotation: 30, opacity: 0 }, { x: 0, y: -24, rotation: 0, opacity: 1, duration: .5, ease: 'power1.out', immediateRender: false }, S - .69)
      .to('#p3stIn', { y: 0, duration: .14, ease: 'power2.in' }, S - .14).to('#p3stIn', { x: 40, y: -50, rotation: -20, opacity: 0, duration: .4, ease: 'power2.in' }, S + .21);
    tl.to(pp, { hop: -2.5, duration: .07 }, S).to(pp, { hop: 0, duration: .35, ease: 'back.out(2)' }, S + .07) // the thump nudges the paper down: no squash
      .fromTo('#pstamp', { opacity: 0 }, { opacity: 1, duration: .05, immediateRender: false }, S);
    mood(tl, 'wow', S, .1); mood(tl, 'grin', S + .5); eyes(tl, 0, 0, S + .4); bounce(tl, S + .6, 12, .34);
    tl.to({}, { duration: .3 }, S + 1.2);
  });
  /* ---------------- 4 · generalidade: count your support first */
  seg(tl => {
    const a = phase(tl, 2, 0, heroVb());
    // under the title card: the stamp fades, the camera pulls back to the whole room, the seats come back
    tl.to('#pstamp', { opacity: 0, duration: .3 }, .1);
    camTo(tl, HOME, .1, 1.6); unfocus(tl, .3, .8); look(tl, 0, 0, .3, .8);
    mood(tl, 'flat', .5); eyes(tl, 0, -1.6, .5);
    cap(tl, '1.ª votação: <span class="g">na generalidade</span>.<small>Vota-se a ideia. <button class="fonte" data-f="votacoes">fonte</button></small>', a, 2.8);
    tl.to('#par', { y: -6, duration: .15, yoyo: true, repeat: 3 }, a + .6); dart(tl, a + .4, 1.8); tl.to('#labels', { opacity: 1, duration: .4 }, a + .2);
    // the forecast: every seat gets a hollow ring (yours first, then outward), a hollow tally counts beside the bill
    rest(tl, a + 2.95); // step: generalidade, the Mesa rings
    const h = a + 3, near = [...SEAT.keys()].sort((p, q) => Math.hypot(SEAT[p].x - you.x, SEAT[p].y - you.y) - Math.hypot(SEAT[q].x - you.x, SEAT[q].y - you.y));
    cap(tl, 'Antes de ir a votos, <span class="k">contas apoios</span>.<small>Só o Moinho: 24 sim, 206 não. Assim, a tua ideia morria.</small>', h, 5);
    tl.to(SEAT.map(s => s.f), { opacity: .3, duration: .4 }, h + .2).to('#labels', { opacity: 0, duration: .3 }, h + .2).to('#mesa', { opacity: 0, duration: .4 }, h + 1.6);
    tl.fromTo(near.map(i => RING[i]), { scale: 0, opacity: 0 }, { scale: 1, opacity: 1, duration: .3, ease: 'back.out(2.4)', stagger: { amount: 1.4 }, immediateRender: false }, h + .3);
    fr(tl, FCT.g, { opacity: 0 }, { opacity: 1, duration: .2 }, h + .5); pop(tl, [FCT.f.i, FCT.c.i], h + .5, .45, 'back.out(2.4)', '50% 50%');
    fr(tl, FC, { f: 0, c: 0 }, { f: 24, c: 206, duration: 1.4, ease: 'none' }, h + .5);
    eyes(tl, -1.4, .4, h + .8); eyes(tl, 1.6, .4, h + 1.6);
    // the bill reads its own count and wilts, in the whole room (the camera holds still from the title card to the help panel)
    mood(tl, 'sad', h + 2.6, .4); tl.to(pp, { sq: .9, duration: .6, ease: 'power2.out' }, h + 2.6); arms(tl, -8, -8, h + 2.6, .6, 'power2.out'); eyes(tl, -1, 1.4, h + 2.6);
    tl.fromTo('#ptear', { y: 0, opacity: 0 }, { keyframes: { y: [0, 4, 9, 14], opacity: [0, 1, 1, 0] }, duration: 1.6, immediateRender: false }, h + 3.1);
    // help: back to the room in its party colours (no forecast while you ask), the bill walks to the middle and calls out
    const p = h + 5.4; rest(tl, p - .05); // step: 24 against 206, the bill wilts
    tl.to(RING, { opacity: 0, duration: .4 }, p).to(FCT.g, { opacity: 0, duration: .3 }, p).to(SEAT.map(s => s.f), { opacity: 1, duration: .5 }, p + .2);
    tl.to('#mesa', { opacity: 1, duration: .4 }, p + .6).to('#labels', { opacity: 1, duration: .4 }, p + .4); // the parties' names: what you tap
    tl.to(pp, { sq: 1, duration: .4, ease: 'back.out(2)' }, p); arms(tl, 0, 0, p); mood(tl, 'smile', p + .1); eyes(tl, 0, -1, p + .1);
    walkTo(tl, MID, p + .2, 1.6);
    cap(tl, 'Precisas de <span class="k">ajuda</span>.<small>Toca num partido para lhe pedires o voto.</small>', p + .2, 0).id = 'cHelp';
    arms(tl, 38, 38, p + 1.9, .35); eyes(tl, -1.8, -1.2, p + 1.9); eyes(tl, 1.8, -1.2, p + 2.5);
    tl.to({}, { duration: .3 }, p + 2.9);
  }, K, 40);
  glide(SEG3, 1.5); openGate($('#gHelp'), 0, 0); renderHelp(); // no lift: the panel is short, the hemicycle you tap stays where it is
}

/* ---------------- TAP 2 · asking for help, in the hemicycle itself (live, outside the timeline). No panel:
   · every other party wears a badge on its wedge: a white "?" in its colour with a ring pulsing out of it (tap me). Its seats are
     tap targets too, and the waiting parties breathe a little;
   · a party's reply is a speech bubble at its badge (#askBub); the badge becomes ✓ / – / ✗ and the wedge takes that colour
     (green: with you, grey: abstains, red: against). Your Moinho is green: the room is the score;
   · a small score row under the Mesa's name counts sins and nãos live, and its last pill says "Faltam N"; with enough sins it
     turns green and becomes the way forward: "Ir a votos →".
   All of it lives only while the gate is up (HELP_ON): stepping back, or the vote after it, gets the room back exactly as it was. */
const deal = {}, LIVE_TW = [];
function score() { let f = 24, c = 0, a = 0; for (const id of OTHERS) deal[id] === 'yes' ? f += PARTIES[id].seats : deal[id] === 'abs' ? a += PARTIES[id].seats : c += PARTIES[id].seats; return { f, c, a }; }
const ANS_COL = { yes: GREEN, abs: GREY, no: RED };
const HIT = el('g', { id: 'p3hit', opacity: 0, style: 'pointer-events:none;cursor:pointer' }, $('#world'));
SEAT.forEach(s => { if (OTHERS.includes(s.party)) el('circle', { cx: s.x.toFixed(1), cy: s.y.toFixed(1), r: 8.6, fill: '#000', 'fill-opacity': 0, 'data-id': s.party }, HIT); });
// the badges: on each wedge's middle (the mean of its seats), drawn over the dots
// the badge marks as strokes (round caps; a zero-length segment is a dot): ? not asked, … thinking, ✓ yes, – abstains, ✕ no
const MARK = { ask: 'M-3.6 -3.4a3.8 3.8 0 1 1 5.4 3.4c-1.3 .7 -1.8 1.4 -1.8 2.8M0 6.6h0', wait: 'M-5 0h0M0 0h0M5 0h0',
  yes: 'M-5 .4l3.4 3.6l6.8 -7.4', no: 'M-4.4 -4.4l8.8 8.8M4.4 -4.4l-8.8 8.8', abs: 'M-5 0h10' };
const BADGE = Object.fromEntries(OTHERS.map((id, k) => { const ss = seatsBy(id), x = ss.reduce((t, s) => t + s.x, 0) / ss.length, y = ss.reduce((t, s) => t + s.y, 0) / ss.length;
  const g = el('g', { transform: `translate(${x.toFixed(1)} ${y.toFixed(1)})`, 'data-id': id }, HIT), gi = el('g', {}, g), col = PARTIES[id].color; // gi: the hover pop scales this, never the translate
  const ring = el('circle', { r: 13, fill: 'none', stroke: '#fff', 'stroke-width': 2.4 }, gi);
  el('animate', { attributeName: 'r', values: '13;24;24', keyTimes: '0;.7;1', dur: '1.8s', begin: `${-k * .45}s`, repeatCount: 'indefinite' }, ring);
  el('animate', { attributeName: 'opacity', values: '.9;0;0', keyTimes: '0;.7;1', dur: '1.8s', begin: `${-k * .45}s`, repeatCount: 'indefinite' }, ring);
  el('circle', { r: 14.5, fill: INK, opacity: .14, cy: 1.6 }, gi);
  const disc = el('circle', { r: 13.5, fill: '#fff', stroke: col, 'stroke-width': 2.6 }, gi);
  const mark = el('path', { d: MARK.ask, fill: 'none', stroke: dark(col), 'stroke-width': 2.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, gi); // drawn, not a font glyph
  return [id, { x, y, g, gi, ring, disc, mark }]; }));
// the score, small and centred under the Mesa's name: sins, nãos, and Faltam N, which becomes the way forward ("Ir a votos →").
// Its own row (the vote tally is twice this size and sits under the seats, crowding the bill)
const SC = (() => { const y = 722, row = el('g', {}, HIT), pill = (x, w, fill) => { const g = el('g', { transform: `translate(${x} ${y})` }, row);
    const r = el('rect', { x: -w / 2, y: -11, width: w, height: 22, rx: 11, fill }, g); return { g, r }; };
  const F = pill(120, 52, '#2E8540'), C = pill(178, 56, '#C0392B'), G = pill(272, 124, INK); // the way forward: wide enough for "Faltam 183 sins"
  for (const [p, w] of [[F, 52], [C, 56]]) el('circle', { cx: -w / 2 + 10, cy: 0, r: 3.4, fill: '#fff', opacity: .9 }, p.g);
  const t = (p, dx) => txt('', { x: dx, y: 4.4, 'text-anchor': 'middle', 'font-size': 12.5, 'font-weight': 800, fill: '#fff' }, p.g);
  return { f: t(F, 5), c: t(C, 5), go: t(G, 0), G }; })();
const GO = { g: SC.G.g, r: SC.G.r, t: SC.go };
const HELP_ON = () => gateShown && gate === $('#gHelp');
let helpWas = false, asking = null; const PAINT = new Map(); // seat → its own fill / face / tint before the tap painted it
function paintHelp(on) {
  for (const id of ['moinho', ...OTHERS]) { const col = id === 'moinho' ? GREEN : deal[id] ? ANS_COL[deal[id]] : null;
    seatsBy(id).forEach(s => { if (!PAINT.has(s)) PAINT.set(s, [s.cr.getAttribute('fill'), s.f.getAttribute('href'), s.f.getAttribute('fill-opacity')]);
      const [fill, href, op] = PAINT.get(s);
      if (on && col) { s.cr.setAttribute('fill', col); s.f.setAttribute('href', sym(moodOf(col), s)); s.f.setAttribute('fill-opacity', 1); }
      else { s.cr.setAttribute('fill', fill); s.f.setAttribute('href', href); s.f.setAttribute('fill-opacity', op); } }); }
  if (!on) PAINT.clear(); }
HIT.addEventListener('click', e => { if (!HELP_ON() || HELPED) return; const t = e.target.closest('[data-id], [data-go]');
  if (!t) return hideBub(); if (t.hasAttribute('data-go')) return goVote();
  const id = t.getAttribute('data-id'); if (id === bubFor) return hideBub(); ask(id); }); // the same party again: close its bubble
// a tap anywhere outside the bubble closes it (taps on the parties are handled above)
// composedPath, not target.closest: a reply button rewrites the bubble in its own handler, so by the time the click reaches here the
// button is detached, closest() finds no #askBub, and the bubble was "closed" under itself (its class cleared: the tail fell inline)
addEventListener('click', e => { if (bubFor && !e.composedPath().some(n => n.id === 'askBub' || n.id === 'p3hit')) hideBub(); });
GO.g.setAttribute('data-go', '');
// hover, on a mouse: the party under the pointer pops its badge (a spring), tilts its mark and lifts its whole wedge; the go pill lifts
const HOV = Object.fromEntries(OTHERS.map(id => [id, { v: 0 }])); let hovId = null;
gsap.set([...Object.values(BADGE).map(B => B.gi), GO.g.firstChild], { transformOrigin: '50% 50%' });
function hover(id) { if (id === hovId) return; const was = hovId; hovId = id;
  if (was && BADGE[was]) { gsap.to(BADGE[was].gi, { scale: 1, duration: .3, ease: 'power2.out' }); gsap.to(BADGE[was].mark, { rotation: 0, svgOrigin: '0 0', duration: .3 }); gsap.to(HOV[was], { v: 0, duration: .3, ease: 'power2.out' }); }
  if (was === 'go') gsap.to(GO.g.firstChild, { scale: 1, duration: .25, ease: 'power2.out' });
  if (id && BADGE[id]) { gsap.fromTo(BADGE[id].gi, { scale: 1 }, { scale: 1.22, duration: .45, ease: 'back.out(3.2)' });
    gsap.fromTo(BADGE[id].mark, { rotation: 0 }, { keyframes: [{ rotation: -14, duration: .12 }, { rotation: 9, duration: .12 }, { rotation: 0, duration: .2, ease: 'power2.out' }], svgOrigin: '0 0' });
    gsap.to(HOV[id], { v: 1, duration: .35, ease: 'back.out(2)' }); }
  if (id === 'go' && GO.g.style.cursor === 'pointer') gsap.fromTo(GO.g.firstChild, { scale: 1 }, { scale: 1.1, duration: .35, ease: 'back.out(3)' }); }
if (matchMedia('(hover: hover)').matches) {
  HIT.addEventListener('pointerover', e => { if (!HELP_ON() || HELPED) return hover(null); const t = e.target.closest('[data-id], [data-go]');
    hover(t ? (t.hasAttribute('data-go') ? 'go' : t.getAttribute('data-id')) : null); });
  HIT.addEventListener('pointerleave', () => hover(null)); }
onTick(() => { const on = HELP_ON(); HIT.style.pointerEvents = on ? 'all' : 'none';
  if (on !== helpWas) { helpWas = on; paintHelp(on); gsap.to(HIT, { opacity: on ? 1 : 0, duration: .35 });
    if (on) renderHelp(); else { hover(null); gsap.set(SEAT.map(s => s.f), { scale: 1 }); hideBub(); } }
  if (!on) return;
  const t = performance.now() / 1000; // a slow wave through the waiting parties, each a beat after the last
  OTHERS.forEach((id, k) => { const w = deal[id] || id === asking ? 0 : .5 - .5 * Math.cos(Math.max(0, (t * .9 - k * .32) % 2.2 - .2) * Math.PI);
    gsap.set(wedgeFs(id), { scale: 1 + .08 * w + .16 * HOV[id].v }); }); });
// a badge shows where the party stands: ? (not asked), … (thinking about your change), ✓ / – / ✗ (its answer)
function badge(id) { const B = BADGE[id], d = deal[id], col = d ? ANS_COL[d] : '#fff';
  B.disc.setAttribute('fill', col); B.disc.setAttribute('stroke', d ? '#fff' : PARTIES[id].color);
  B.mark.setAttribute('d', MARK[d || (id === asking ? 'wait' : 'ask')]);
  B.mark.setAttribute('stroke', d ? '#fff' : dark(PARTIES[id].color)); B.mark.setAttribute('stroke-width', id === asking && !d ? 3.6 : 2.8); B.ring.setAttribute('visibility', d || id === asking ? 'hidden' : 'visible'); }
function renderHelp() {
  const { f, c } = score(), need = c - f + 1; SC.f.textContent = f; SC.c.textContent = c;
  // "sins": a bare "Faltam 183" did not say 183 of what
  GO.t.textContent = need > 0 ? `Faltam ${need} sins` : 'Ir a votos →'; GO.r.setAttribute('fill', need > 0 ? INK : '#046A38'); GO.g.style.cursor = need > 0 ? 'default' : 'pointer';
  if (need <= 0 && !GO.ok) { GO.ok = true; LIVE_TW.push(gsap.fromTo(GO.g, { scale: 1 }, { scale: 1.15, transformOrigin: '50% 50%', duration: .2, yoyo: true, repeat: 3, ease: 'power2.out' })); }
  OTHERS.forEach(badge); if (helpWas) paintHelp(true);
}
const wedgeFs = id => seatsBy(id).map(s => s.f);
// the reply bubble, at the badge: above it if there is room under the caption, else below; the tail points at the badge
const BUB = $('#askBub');
function placeBub(id) { const r = BADGE[id].disc.getBoundingClientRect(), cx = r.left + r.width / 2, w = BUB.offsetWidth, h = BUB.offsetHeight;
  const capB = PCQ.matches ? 12 : Math.max(0, ...[...document.querySelectorAll('.cap')].filter(c => +getComputedStyle(c).opacity > .5).map(c => c.getBoundingClientRect().bottom));
  const x = Math.min(innerWidth - w - 12, Math.max(12, cx - w / 2)), up = r.top - h - 14 >= capB + 8, y = up ? r.top - h - 14 : r.bottom + 14;
  BUB.className = 'on ' + (up ? 'up' : 'dn'); BUB.style.setProperty('--tx', Math.min(w - 18, Math.max(18, cx - x)) + 'px');
  gsap.set(BUB, { x, y }); gsap.fromTo(BUB, { opacity: 0, scale: .85, transformOrigin: `${cx - x}px ${up ? h : 0}px` }, { opacity: 1, scale: 1, duration: .3, ease: 'back.out(2)' }); }
// closing a change offer unanswered puts that party back to "?" (ask it again later)
let bubFor = null;
function hideBub() { if (+gsap.getProperty(BUB, 'opacity') > 0) gsap.to(BUB, { opacity: 0, duration: .2 }); BUB.className = ''; bubFor = null;
  if (asking) { asking = null; renderHelp(); } }
function say(id, html) { BUB.innerHTML = html; bubFor = id; placeBub(id); }
// the wedge you tapped answers: its dots hop once (y, not scale: the breathing owns the scale)
// the reply tiles' marks: the badges' own strokes, on the cream disc
const TICON = Object.fromEntries([['yes', '#2E8540'], ['no', '#C0392B']].map(([k, c]) => [k, `<span class="tdisc"><svg viewBox="-10 -10 20 20" aria-hidden="true"><path d="${MARK[k]}" fill="none" stroke="${c}" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg></span>`]));
const hopWedge = id => LIVE_TW.push(gsap.fromTo(wedgeFs(id), { y: 0 }, { keyframes: [{ y: -5, duration: .16, ease: 'power1.out' }, { y: 0, duration: .2, ease: 'power2.in' }], stagger: { amount: .25, from: 'center' } }));
function ask(id) {
  const a = IDEAS[IDEA].ans[id], p = PARTIES[id], who = `<span class="hd">${chip(id, 'who')}<span style="color:${dark(p.color)}">${p.name}</span></span>`;
  hopWedge(id);
  if (deal[id]) { say(id, `${who}` + (deal[id] === 'yes' ? '«Combinado, votamos contigo!»' : deal[id] === 'abs' ? `«Abstemo-nos. ${a.abs}»` : `«Não. ${a.no}»`)); return; }
  if (a.no) { deal[id] = 'no'; asking = null; say(id, `${who}«Não. ${a.no}»`);
    LIVE_TW.push(gsap.fromTo(LIVE, { r: 0 }, { keyframes: { r: [-6, 5, -3, 0] }, duration: .5 })); renderHelp(); return; }
  if (a.abs) { deal[id] = 'abs'; asking = null; say(id, `${who}«Abstemo-nos. ${a.abs}»<span class="note">Quem se abstém não conta: há menos nãos.</span>`); renderHelp(); return; }
  asking = id; renderHelp();
  say(id, `${who}«Ajudamos, se mudares:<span class="ch"><del>${IDEAS[IDEA].p[a.i]}</del><ins>→ ${a.to}»</ins></span><div class="row"><button class="tile sm" data-r="0">${TICON.no}Não</button><button class="tile sm ok" data-r="1">${TICON.yes}Combinado!</button></div>`);
  BUB.querySelectorAll('[data-r]').forEach(x => x.onclick = () => { asking = null;
    if (x.dataset.r === '1') { deal[id] = 'yes'; say(id, `${who}«Combinado!»`); hopWedge(id);
      LIVE_TW.push(gsap.fromTo(LIVE, { hop: 0 }, { hop: 16, duration: .18, ease: 'power1.out', yoyo: true, repeat: 1 }));
      if (score().f > score().c) LIVE_TW.push(gsap.to('#mouth', { attr: { d: MOOD.grin[0] }, duration: .3 }));
    } else say(id, `Sem acordo com ${p.name}. Toca noutro partido.`);
    renderHelp(); });
}
// only with more sins than nãos (the pill only says "Ir a votos" then, but a call from script must not slip past)
let HELPED = false;
function goVote() { const { f, c } = score(); if (HELPED || f <= c) return; HELPED = true; hideBub(); closeGate(false); buildAfterHelp(); }

/* ---------------- after the help */
function buildAfterHelp() {
  const ans = IDEAS[IDEA].ans, allies = OTHERS.filter(k => deal[k] === 'yes'), absts = OTHERS.filter(k => deal[k] === 'abs');
  const take = Object.fromEntries(allies.map(id => [ans[id].i, ans[id].to])), text = textOf(IDEA, take);
  heroText($('#pnew'), text); setLines($('#newsText'), wrapText(text, 24), 88, 15.5, 11.5);
  allies.forEach(id => cardText(COMMR.cards[ans[id].i].neu, ans[id].to));
  const finalColor = s => s.party === 'moinho' || deal[s.party] === 'yes' ? GREEN : deal[s.party] === 'abs' ? GREY : RED;
  const allyDots = allies.flatMap(seatsBy).map(s => s.f), nSim = SEAT.filter(s => finalColor(s) === GREEN).length, nNao = SEAT.filter(s => finalColor(s) === RED).length;
  // the taps animated the room and the face live, outside the timeline: put them back (only the taps' own tweens: killTweensOf
  // would also kill the timeline's), so the timeline owns every frame again
  LIVE_TW.forEach(t => t.kill()); Object.assign(LIVE, { hop: 0, r: 0 }); gsap.set(SEAT.map(s => s.f), { scale: 1 }); // a pulse killed mid-way would freeze its seats at ×1.45
  $('#mouth').setAttribute('d', MOOD.smile[0]);
  // the personal end card
  const name = ids => ids.map(a => PARTIES[a].name).join(' e ');
  $('#mine').innerHTML = `A tua ideia passou: <b style="color:var(--f)">${nSim}</b> sim, <b style="color:var(--c)">${nNao}</b> não.`; // short: the card is a hand-off to Vota Tu, not a report
  const SEG5 = segs.length;
  /* ---------------- 5 · the real generalidade vote */
  seg(tl => {
    tl.to('#cHelp', { opacity: 0, duration: .3 }, 0); mood(tl, 'grin', .02, .2);
    arms(tl, 0, 0, .1); walkTo(tl, SPOT, .2, 1.4); eyes(tl, 0, -1.4, 1.6); tl.to(halo, { opacity: 1, duration: .4 }, .4);
    cap(tl, 'Agora, a votação <span class="g">a sério</span>.<small>Na generalidade, com os teus aliados.</small>', .5, 3.4); mood(tl, 'flat', .9);
    vote(tl, finalColor, 1.4, 2.6); dart(tl, 1.6); p3holdT(tl, finalColor, 4, 7.4);
    rest(tl, 3.98); // step: your vote, counted (the cheer and the stamp are the next action)
    mood(tl, 'grin', 4); cheer(tl, 4.1);
    bigStamp(tl, 'PASSA!', '#046A38', 4.15, 0); punch(tl, 4.3); // stays: the scene rests on it; the committee scene clears it
    cap(tl, 'Passou a <span class="g">1.ª votação</span>!<small>Com a ajuda de ' + name(allies) + '.' + (absts.length ? ' Abstenção: ' + name(absts) + '.' : '') + '</small>', 4.4, 3);
    tl.fromTo(allyDots, { scale: 1 }, { scale: 1.5, duration: .22, ease: 'power2.out', yoyo: true, repeat: 1, stagger: { amount: .9, from: 'center' }, immediateRender: false }, 5.1);
    standUp(tl, ['moinho', ...allies], 5.2, 5);
    eyes(tl, 0, -1.8, 5.1); bounce(tl, 5.7, 12); arms(tl, 0, 0, 6.3, .4, 'power2.inOut'); mood(tl, 'smile', 6.6);
  });
  /* ---------------- 6 · especialidade: the bill walks out of the chamber into the committee room next door; the camera pans with it */
  const C = COMMR, xs = Object.fromEntries(ORDER.map((id, k) => [id, DEPX[k]]));
  seg(tl => {
    const a = phase(tl, 3, 0, heroVb());
    // the vote clears first (it used to at the end of the last scene: a step that was only exits): PASSA!, the colours, the halo
    fr(tl, '#bigStamp', { opacity: 1 }, { opacity: 0, duration: .3 }, .05); cardsDown(tl, .05); fr(tl, halo, { opacity: 1 }, { opacity: 0, duration: .3 }, .05);
    tl.to('#labels', { opacity: 0, duration: .4 }, .2);
    // a lean into the walk, the walk along the floor (under the hemicycle, through the doorway), a settle at the table
    tl.to(pp, { r: -5, duration: .2, ease: 'power2.out' }, .25).to(pp, { r: 0, duration: .35, ease: 'back.out(2)' }, 2.85);
    walkTo(tl, COMM, .25, 2.6, { s: .7 }); camTo(tl, COMMCAM, .2, 2.7); eyes(tl, -1.8, 0, .25); eyes(tl, 0, -1.8, 2.7);
    tl.fromTo('.p3dep', { y: 0 }, { y: -4, duration: .2, yoyo: true, repeat: 1, stagger: .12, ease: 'power2.out', immediateRender: false }, 2.7); // they look up as it comes in
    // each artigo on a card; each party's weight in the room on the table front
    cap(tl, '2.ª votação: <span class="g">artigo a artigo</span>.<small>Chama-se especialidade. Numa comissão, cada partido vota com o peso que tem na Assembleia.</small>', a, 5.2);
    C.cards.forEach((c, k) => pop(tl, c.c, a + 1.3 + k * .35, .45, 'back.out(2.4)', '50% 50%')); // after the pan has landed
    eyes(tl, -1.8, -1.8, a + 1.4); eyes(tl, 1.8, -1.8, a + 2.1); eyes(tl, 0, -1.8, a + 2.8);
    C.wts.forEach((w, k) => pop(tl, w, a + 2.9 + k * .22, .4, 'back.out(2.4)', '50% 50%'));
    // the agreed changes: each ally's pencil flies to its card, strikes the old phrase, the agreed one appears
    const e = a + 5.4; rest(tl, e - .05); // step: the three artigos, each party's weight
    cap(tl, 'Muda o que combinaste com os aliados.<small>Pode demorar meses.</small>', e, 6.4);
    allies.forEach((id, k) => { const { o, i } = PENS[k], card = C.cards[ans[id].i], cx = ARTX[ans[id].i], x0 = xs[id], y0 = 262, t = e + .4 + k * 1.3;
      o.setAttribute('transform', `translate(${x0} ${y0})`); const dx = cx - 28 - x0, dy = 226 + 6 - y0;
      // strike lines under the old phrase (built now: the card text is final)
      const L = wrapText(IDEAS[IDEA].p[ans[id].i], 14).slice(0, 2), lines = L.map((l, j) => { const w = l.length * 3.5 + 2, y = (L.length === 1 ? 7 : 2.6) + j * 9 - 2.6;
        const p = el('path', { d: `M${-w / 2} ${y}h${w}`, stroke: INK, 'stroke-width': 1.3, 'stroke-linecap': 'round' }, card.strike); gsap.set(p, { strokeDasharray: w, strokeDashoffset: w }); return p; });
      tl.fromTo(i, { x: 0, y: 0, rotation: 0, opacity: 0 }, { x: dx * .5, y: dy - 26, rotation: dx > 0 ? 20 : -20, opacity: 1, duration: .35, ease: 'power1.out', immediateRender: false }, t)
        .to(i, { x: dx, y: dy, duration: .25, ease: 'power2.in' }, t + .35)
        .to(i, { keyframes: { x: [dx + 18, dx + 34, dx + 50], y: [dy, dy + 1, dy], easeEach: 'sine.inOut' }, duration: .6 }, t + .6)
        .to(i, { x: 0, y: 0, rotation: 0, opacity: 0, duration: .45, ease: 'power2.in' }, t + 1.3);
      lines.forEach((p, j) => fr(tl, p, { strokeDashoffset: +p.getAttribute('stroke-dasharray') }, { strokeDashoffset: 0, duration: .3, ease: 'none' }, t + .6 + j * .25));
      tl.to([card.old, card.strike], { opacity: 0, duration: .2, ease: 'power2.in' }, t + 1.15);
      fr(tl, card.neu, { opacity: 0, scale: .5, transformOrigin: '50% 50%' }, { opacity: 1, scale: 1, duration: .4, ease: 'back.out(2.4)' }, t + 1.35);
      tl.set(C.dep[id], { attr: { href: '#char-p-look' } }, t).set(C.dep[id], { attr: { href: '#char-p' } }, t + 1.6); });
    mood(tl, 'wow', e + .5); mood(tl, 'grin', e + 2.4); eyes(tl, 0, -2, e + .5);
    // article by article: the room votes each card (yours and your allies clap, the others sit), its tick pops; the months go by
    // two steps: the agreed edits (rest when the last pencil has gone, e + .85 + n × 1.3), then the votes and the months
    const v = e + .9 + allies.length * 1.3, yesIds = ['moinho', ...allies]; rest(tl, v - .03);
    yesIds.forEach(id => tl.set(C.dep[id], { attr: { href: '#char-p-clap' } }, v));
    C.cards.forEach((c, k) => { const t = v + .2 + k * .6; tl.fromTo(yesIds.map(id => C.dep[id]), { y: 0 }, { y: -5, duration: .15, yoyo: true, repeat: 1, ease: 'power2.out', immediateRender: false }, t);
      fr(tl, c.tick, { scale: 0 }, { scale: 1, duration: .35, ease: 'back.out(2.4)' }, t + .25); });
    yesIds.forEach(id => tl.set(C.dep[id], { attr: { href: '#char-p' } }, v + 2.2));
    ['fev', 'mar', 'abr', 'mai', 'jun'].forEach((mo, i) => { const t = v + .1 + i * .42;
      tl.to('#p3calPage', { scaleY: 0, transformOrigin: '50% 0%', duration: .17, ease: 'power2.in' }, t).set('#p3calM', { textContent: mo }, t + .17).to('#p3calPage', { scaleY: 1, duration: .19, ease: 'back.out(2)' }, t + .19); });
    tl.to('#p3clkM', { rotation: 1440, transformOrigin: '50% 100%', duration: 2.2, ease: 'none' }, v).to('#p3clkH', { rotation: 120, transformOrigin: '50% 100%', duration: 2.2, ease: 'none' }, v);
    tl.to(pp, { keyframes: { tap: [0, -22, 0, -22, 0, -22, 0], easeEach: 'sine.inOut' }, duration: 1.8 }, v + .1);
    // the cards fly into the bill: its text becomes the agreed text (a snap at the landing, with a squash)
    const f = v + 2.4;
    C.cards.forEach((c, k) => tl.to(c.c, { x: COMM_L.x - ARTX[k], y: COMM_L.y - 226, scale: .15, opacity: 0, duration: .5, ease: 'power2.in' }, f + k * .1));
    tl.set('#ptext', { opacity: 0 }, f + .7).set('#pnew', { opacity: 1 }, f + .7);
    tl.to(pp, { sq: .86, duration: .08 }, f + .7).to(pp, { sq: 1, duration: .35, ease: 'back.out(2)' }, f + .78);
    mood(tl, 'grin', f + .7, .15); eyes(tl, 0, 0, f + .7); bounce(tl, f + 1, 10, .32);
    tl.to({}, { duration: .3 }, f + 1.4);
  });
  /* ---------------- 7 · votação final global */
  seg(tl => {
    const a = phase(tl, 4, 0, vb(COMM.x, COMM.y, COMMCAM)); // the wipe grows from the bill, in the committee room
    // under the title card: back through the doorway to its spot by the Mesa, the camera pans back with it to the whole room
    tl.to(pp, { r: 5, duration: .2, ease: 'power2.out' }, .1).to(pp, { r: 0, duration: .35, ease: 'back.out(2)' }, 2.5);
    walkTo(tl, SPOT, .1, 2.4, { s: .72 }); camTo(tl, HOME, .05, 2.5); tl.to('#labels', { opacity: 1, duration: .5 }, 1.9);
    mood(tl, 'flat', 1.5); eyes(tl, 0, -1.6, 1.5); tl.to(halo, { opacity: 1, duration: .4 }, 1.4);
    cap(tl, '3.ª votação: a <span class="g">votação final global</span>.<small>Sim ou não à lei inteira.</small>', a, 3);
    vote(tl, finalColor, a + .6, 1.8, true); dart(tl, a + .7, 1.6); p3holdT(tl, finalColor, a + 2.4, a + 7);
    rest(tl, a + 2.6); // step: the final vote counted; PASSA, the cheers and "129 de 130" are the next
    bigStamp(tl, 'PASSA!', '#046A38', a + 2.65, 1.6); punch(tl, a + 2.8); // short: the close-up comes after it
    // close: the cheer, at a size you can see
    mood(tl, 'grin', a + 2.9); cheer(tl, a + 3.1); cheer(tl, a + 5, 22);
    cap(tl, '129 de 130 <span class="g">passaram</span>.<small>Na votação final global, quase nenhuma lei cai. <button class="fonte" data-f="vfg">fonte</button></small>', a + 3.2, 3.4);
    bounce(tl, a + 5.8, 10); arms(tl, 0, 0, a + 6.2, .4, 'power2.inOut'); mood(tl, 'smile', a + 6.3);
    cardsDown(tl, a + 6.6); tl.to(halo, { opacity: 0, duration: .3 }, a + 6.6);
    tl.to({}, { duration: .2 }, a + 7.2);
  });
  /* ---------------- 8 · Belém: along the road, into the light of the door (Part 1's São Bento entrance), the office, onto the desk */
  seg(tl => {
    const a = phase(tl, 5, 0, heroVb());
    eyes(tl, -1.4, -1.4, 0); wave(tl, .05, .5); // a goodbye to the room, then off
    tl.to('#p3ext', { opacity: 1, duration: .5 }, 0).to('#p3road1', { strokeDashoffset: 0, duration: 1.4, ease: 'none' }, .1);
    tl.to('#labels', { opacity: 0, duration: .5 }, .6); fr(tl, '#mesa', { opacity: 1 }, { opacity: 0, duration: .5 }, .5); // the street runs out past the Mesa's name
    walkPath(tl, $('#p3road1'), .7, 2.8, .72, .3); camTo(tl, EXT, .8, 2.7);
    fr(tl, '#chamber', { opacity: 1 }, { opacity: 0, duration: .8 }, 1.4); // a desktop's wide view would keep half the hemicycle beside Belém
    cap(tl, 'Agora vai a <span class="g">Belém</span>.<small>O Presidente tem 20 dias para decidir. Os dias vão passando.</small>', a, 6); // the rest frame shows the calendar mid-countdown (17): the caption says so
    rest(tl, 3.48); // step: the bill at Belém's door (its walk and the camera end at 3.5)
    // it goes in, the door opens onto light, the camera pushes into that light; under the light, cut to the office (it is far off in
    // the world, life size) and pull back until the whole room is in view
    tl.to(pp, { o: 0, duration: .3 }, 3.5).to('#p3belLab', { opacity: 0, duration: .3 }, 3.5); // the label would blow up in the push
    fr(tl, '#p3doorGlow', { opacity: 0 }, { opacity: 1, duration: .5, ease: 'power1.out' }, 3.55);
    camTo(tl, DOORPUSH, 3.6, 1.1, 'power2.in');
    tl.set('#p3flash', { attr: { fill: '#F1D3C8' } }, 4.25); // in: the office's own warm light, not white
    fr(tl, '#p3flash', { opacity: 0 }, { opacity: 1, duration: .4, ease: 'power1.in' }, 4.3);
    // the cut is the pull-back's own start (a fromTo: a .to() after a set can record the push's values instead, and fly back from it)
    fr(tl, '#p3inside', { opacity: 0 }, { opacity: 1, duration: .01 }, 4.69);
    fr(tl, '#p3flash', { opacity: 1 }, { opacity: 0, duration: .55, ease: 'power1.out' }, 4.72);
    fr(tl, cam, { ...OFFICE_IN }, { ...OFFICE, duration: 1.7, ease: 'power2.out' }, 4.71);
    const enter = RU(430, 620.6), floor = RU(336, 620.6), desk = RU(296, 438.6), lie = RU(222, 438.6);
    tl.set(pp, { x: enter.x, y: enter.y, s: S_IN, sq: 1, hop: 0, r: 0, ex: -1.6, ey: 0, o: 1 }, 4.7);
    walkTo(tl, floor, 4.8, .8); hopTo(tl, desk, 5.8, .7, 46); eyes(tl, -1.8, -.8, 6.55);
    pop(tl, '#p3cal20', 5.6, .5, 'back.out(2.4)', '50% 0%');
    tl.to('#p3cal20', { keyframes: { rotation: [7, -5, 3, 0], easeEach: 'sine.inOut' }, transformOrigin: '50% 0%', duration: 1 }, 6.1)
      .to('#p3day', { scale: 1.25, transformOrigin: '50% 60%', duration: .2, ease: 'back.out(3)', yoyo: true, repeat: 1 }, 6.4);
    $$('.p3tear').forEach((p, k) => { const t = 6.8 + k * .4; tl.set('#p3day', { textContent: 19 - k }, t)
      .fromTo(p, { opacity: 1, x: 0, y: 0, rotation: 0, transformOrigin: '20% 0%' }, { x: k % 2 ? -26 : 30, y: 210, rotation: k % 2 ? -38 : 44, duration: .75, ease: 'power2.in', immediateRender: false }, t)
      .to(p, { opacity: 0, duration: .15 }, t + .62); });
    // what he could do: a thought bubble. First the Tribunal Constitucional (the scales weigh), then a veto.
    const tc = a + 7; rest(tl, tc - .25); // step: on the desk, 20 days, three pages torn (the last lands at 8.35)
    tl.to('#p3cal20', { opacity: 0, duration: .3, ease: 'power2.in' }, tc - .2);
    cap(tl, 'Nos primeiros <span class="k">8 dias</span>, pode pedir ao Tribunal Constitucional.<small>Se os juízes disserem que não respeita a Constituição, tem de vetar. <button class="fonte" data-f="tc">fonte</button></small>', tc, 4);
    eyes(tl, 1.8, -2, tc + .4);
    tl.fromTo('.p3trail', { scale: 0 }, { scale: 1, duration: .3, ease: 'back.out(2.4)', stagger: .15, immediateRender: false }, tc + .5);
    pop(tl, '#p3bubBox', tc + .8, .5, 'back.out(1.8)', '20% 100%');
    tl.to('#p3beam', { keyframes: { rotation: [-9, 7, -4, 2, 0], easeEach: 'sine.inOut' }, duration: 2 }, tc + 1.3);
    // the veto: a stamp (a small lift first), then 116 who insist: the pill turns green, the pen comes back
    const v = tc + 4.4; rest(tl, v - .05); // step: the Tribunal Constitucional's scales
    cap(tl, 'Ou pode <span class="k">vetar</span>.<small>Vetar é recusar assinar. Se 116 deputados insistirem, tem de assinar. Algumas leis precisam de 2/3. <button class="fonte" data-f="veto2">fonte</button></small>', v, 4.8);
    tl.to('#p3bubTC', { opacity: 0, scale: .8, transformOrigin: '50% 50%', duration: .3, ease: 'power2.in' }, v + .1);
    tl.set('#p3bubVeto', { opacity: 1 }, v + .5);
    fr(tl, '#p3bubVetoIn', { scale: 2.4, rotation: -14, opacity: 0, svgOrigin: '320 214' }, { scale: 1, rotation: -6, opacity: 1, svgOrigin: '320 214', duration: .45, ease: 'back.out(2)' }, v + .5);
    mood(tl, 'wow', v + .6, .12); mood(tl, 'flat', v + 1.2); eyes(tl, 1.4, -2, v + .6);
    // VETO stays: it shrinks up to the top of the bubble so "116 ou 2/3" fits under it (the rest shows all three)
    fr(tl, '#p3bubVetoIn', { scale: 1, rotation: -6, y: 0, svgOrigin: '320 214' }, { scale: .6, rotation: -4, y: -20, svgOrigin: '320 214', duration: .4, ease: 'power2.inOut' }, v + 1.3);
    pop(tl, '#p3bub116', v + 1.7, .45, 'back.out(2.4)', '50% 50%');
    tl.to('#p3bub116r', { attr: { fill: '#2E8540' }, duration: .15 }, v + 2.5)
      .fromTo('#p3bub116', { scale: 1 }, { scale: 1.15, transformOrigin: '30% 50%', duration: .18, ease: 'power2.out', yoyo: true, repeat: 1, immediateRender: false }, v + 2.5);
    tl.set('#p3bubPen', { opacity: 1 }, v + 3.1); fr(tl, '#p3bubPenIn', { scale: 0, rotation: 140 }, { scale: .8, rotation: 78, transformOrigin: '50% 50%', duration: .45, ease: 'back.out(2.4)' }, v + 3.1);
    mood(tl, 'smile', v + 3.1);
    rest(tl, v + 4.25); // step: VETO (small), 116 ou 2/3 under it (116 green), the pen back under them
    tl.to(['#p3bubBox', '.p3trail'], { scale: 0, duration: .35, ease: 'power2.in', stagger: { each: .08, from: 'end' } }, v + 4.3);
    // he signs: the bill lies down on his paper (the pen hand is drawn again above it), then springs up signed
    const s = v + 4.6;
    eyes(tl, -1.6, .6, s);
    tl.to(pp, { sq: .2, duration: .45, ease: 'power2.inOut' }, s).to(pp, { x: lie.x, duration: .5, ease: 'power2.inOut' }, s + .45);
    tl.fromTo('#p3insideTop', { opacity: 0 }, { opacity: 1, duration: .15, immediateRender: false }, s + .5).to('#p3insideTop', { opacity: 0, duration: .15 }, s + 2.3);
    tl.fromTo('#sign', { strokeDashoffset: 40 }, { strokeDashoffset: 0, duration: 1.2, ease: 'none', immediateRender: false }, s + .95);
    cap(tl, 'Assinou!<small>Diz-se que o Presidente <b>promulgou</b> a lei.</small>', s + .9, 3);
    // it springs up already hopping aside, so it never stands in front of the President's face
    hopTo(tl, RU(304, 438.6), s + 2.45, .6, 26); mood(tl, 'wow', s + 2.3, .15); mood(tl, 'grin', s + 2.9); eyes(tl, 0, 0, s + 2.5);
    arms(tl, 108, 108, s + 3.2); bounce(tl, s + 3.3, 18, .4); arms(tl, 0, 0, s + 3.9, .4, 'power2.inOut');
    tl.to({}, { duration: .1 }, s + 4.1);
  });
  /* ---------------- 9 · out of Belém, to the Imprensa Nacional: the bill goes through the press and comes out as law */
  seg(tl => {
    const a = phase(tl, 6, 0, { x: 200, y: 420 });
    // the way in, backwards: it hops off the desk, the camera eases in (OFFICE_IN, where the way in landed) under the office's warm light, cut to Belém's door
    // (still lit) and pull back to the street as the bill steps out of it
    hopTo(tl, RU(330, 620.6), .1, .6, 40); eyes(tl, 1.4, -2, .7); tl.to(pp, { o: 0, duration: .25 }, 1.4);
    tl.set('#p3flash', { attr: { fill: '#F1D3C8' } }, .7); // out: the same warm light as the way in (never through the window)
    camTo(tl, OFFICE_IN, .75, 1, 'power2.in'); fr(tl, '#p3flash', { opacity: 0 }, { opacity: 1, duration: .35, ease: 'power1.in' }, 1.4);
    fr(tl, '#p3inside', { opacity: 1 }, { opacity: 0, duration: .01 }, 1.74);
    fr(tl, '#p3flash', { opacity: 1 }, { opacity: 0, duration: .5, ease: 'power1.out' }, 1.77); fr(tl, cam, { ...DOOROUT }, { ...EXT, duration: 1.1, ease: 'power2.out' }, 1.76);
    fr(tl, '#p3belLab', { opacity: 0 }, { opacity: 1, duration: .3 }, 2.2); fr(tl, '#p3doorGlow', { opacity: 1 }, { opacity: 0, duration: .8 }, 2.1);
    // out of the door, in front of it, in its own paper colour; then along the second road
    const door = { x: 620, y: 556 - 54 * .3 };
    tl.set(pp, { x: door.x, y: door.y, s: .3, sq: 1, hop: 0, r: 0, ex: 1.8, ey: 0 }, 1.75).to(pp, { o: 1, duration: .25 }, 1.8);
    tl.to('#p3road1', { opacity: 0, duration: .3 }, 1.8).to('#p3road2', { strokeDashoffset: 0, duration: 1.2, ease: 'none' }, 1.9);
    walkPath(tl, $('#p3road2'), 2.3, 2.6, .3, .5); camTo(tl, PRESSCAM, 2.9, 2); // after the pull-back has landed: two tweens on the camera at once fight
    tl.to('#p3belG', { opacity: 0, duration: .5 }, 4.2); // Belém has done its part: gone before the Diário appears
    cap(tl, 'Por fim, o <span class="g">Diário da República</span>.<small>Uma lei só vale depois de publicada.</small>', a, 4.8);
    // into the hopper
    const h = 5.1; rest(tl, 4.89); // step: down the second road to the press (walk and camera end at 4.9)
    eyes(tl, .8, -1.8, h - .2); hopTo(tl, { x: 1041, y: 392 }, h, .7, 46, false); mood(tl, 'wow', h + .4);
    tl.to(pp, { sq: 0, y: 404, duration: .3, ease: 'power2.in' }, h + .75).to(pp, { o: 0, duration: .05 }, h + 1.05);
    // the press runs: flywheel, rollers, a shudder
    tl.to('#p3wheel', { rotation: 720, transformOrigin: '50% 50%', duration: 2.2, ease: 'power2.inOut' }, h + .9)
      .to('#p3roll1, #p3roll2', { rotation: -1080, transformOrigin: '50% 50%', duration: 2.2, ease: 'power2.inOut' }, h + .9)
      .to('#p3pressBody', { keyframes: { x: [-1.2, 1.2, -1, 1, -1.2, 1.2, -.8, .8, 0], y: [.6, 0, .6, 0, .6, 0, .4, 0, 0] }, duration: 2 }, h + 1);
    tl.fromTo('#p3sheet', { x: 0, opacity: 0 }, { x: 30, opacity: 1, duration: .5, ease: 'power2.out', immediateRender: false }, h + 1.6);
    // the printed sheet flies up as a roll and unrolls into the Diário
    const n = h + 2.2;
    tl.to('#p3sheet', { opacity: 0, duration: .1 }, n + .05).fromTo('#p3news', { opacity: 0 }, { opacity: 1, duration: .1, immediateRender: false }, n)
      .fromTo('#p3newsMove', { x: -30, y: 134, scale: .15, rotation: 8 }, { x: 0, y: 0, scale: .75, rotation: 0, duration: .7, ease: 'power2.inOut', immediateRender: false }, n)
      .fromTo(NW, { h: 0 }, { h: 224, duration: 1.3, ease: 'power2.inOut', immediateRender: false }, n + .7).to('#p3pressLab', { opacity: 0, duration: .3 }, n + .5);
    // the bill comes out at the press's front and steps left, onto the pavement beside its own newspaper (never over it), and celebrates there
    tl.set(pp, { x: 1040, y: 566 - 54 * .2, sq: 1, s: .2, r: 0 }, n + 1.4).to(pp, { o: 1, duration: .08 }, n + 1.45)
      .to(pp, { x: 1000, y: 566 - 54 * .5, s: .5, duration: .45, ease: 'back.out(2)' }, n + 1.45);
    mood(tl, 'grin', n + 1.6); eyes(tl, 1.8, -1, n + 1.7); rest(tl, n + 2.05); // step: the press ran, the Diário unrolled, the bill out beside it
    cap(tl, 'Agora é <span class="g">lei</span>!<small>Toda a gente tem de a cumprir.</small>', n + 2.1, 3.6);
    tl.fromTo(CF, { t: 0 }, { t: CONF_T, duration: 2.6 * CONF_T, ease: 'none', immediateRender: false }, n + 2.4); // ends with every piece on the pavement
    cheer(tl, n + 2.5, 26); bounce(tl, n + 3.3, 14); arms(tl, 0, 0, n + 4.2, .4, 'power2.inOut'); eyes(tl, 0, -1, n + 2.5);
    tl.to({}, { duration: .2 }, Math.max(n + 5.1, n + 2.4 + 2.6 * CONF_T));
  });
  /* ---------------- 10 · coda: decretos-lei. Down to the Conselho de Ministros below Belém; up to Belém's door; back to the chamber */
  seg(tl => {
    const a = phase(tl, 7, 0, { x: 200, y: 420 });
    tl.to('#p3gov', { opacity: 1, duration: .01 }, .05).to('#p3dec', { opacity: 1, duration: .01 }, .05);
    fr(tl, '#confetti', { opacity: 1 }, { opacity: 0, duration: .3 }, .05); // step 31's confetti, lying on the pavement, goes as the coda starts
    wave(tl, .1, .6); camTo(tl, GOVCAM, .2, 2.4); // one travel down and back along the street, no pull out to a wide view
    if (!CLASSIC) fr(tl, ['#p3street', '#p3along'], { opacity: 1 }, { opacity: 0, duration: .7 }, .4); // the street's ground lies where the Conselho stands below
    cap(tl, 'Muitas regras são feitas pelo próprio <span class="k">Governo</span>: os decretos-lei.<small><button class="fonte" data-f="decreto">fonte</button></small>', a, 4.2);
    tl.fromTo('.p3gsit', { y: 0 }, { y: -4, duration: .18, yoyo: true, repeat: 1, stagger: .14, ease: 'power2.out', immediateRender: false }, a + .9);
    pop(tl, '#p3gdcr', a + 1.2, .5, 'back.out(1.8)', '50% 100%');
    tl.fromTo('#p3gminIn', { scaleY: 1 }, { scaleY: .92, transformOrigin: '50% 100%', duration: .12, ease: 'power2.out', immediateRender: false }, a + 1.2).to('#p3gminIn', { scaleY: 1, duration: .35, ease: 'back.out(2)' }, a + 1.32);
    tl.fromTo('#p3gdcr', { rotation: 0 }, { keyframes: { rotation: [-6, 5, -3, 0], easeEach: 'sine.inOut' }, transformOrigin: '50% 100%', duration: .9, immediateRender: false }, a + 2);
    // "também vão a Belém": the minister walks off with it, Belém comes back, the camera tilts up to its door
    const b = a + 4.4; rest(tl, b - .05); // step: the Conselho, a decree on the table
    cap(tl, 'Também vão a Belém.<small>Aqui, o Presidente tem 40 dias.</small>', b, 3.6);
    tl.to('#p3gmin', { x: 70, duration: .7, ease: 'power2.in' }, b).to('#p3gminIn', { keyframes: { y: [-3, 0, -3, 0] }, duration: .7, ease: 'none' }, b);
    fr(tl, '#p3belG', { opacity: 0 }, { opacity: 1, duration: .4 }, b + .1); camTo(tl, DECCAM, b + .2, 1.8);
    // Belém's level comes back with it (ground, calçada, its lamps), the old green trail goes, and the Conselho fades once the camera has
    // climbed past it (its cornice peeked in at the bottom of a PC screen)
    if (!CLASSIC) fr(tl, '#p3belSt', { opacity: 0 }, { opacity: 1, duration: .5 }, b + .2);
    fr(tl, '#p3road2', { opacity: 1 }, { opacity: 0, duration: .4 }, b + .1);
    fr(tl, '#p3gov', { opacity: 1 }, { opacity: 0, duration: .6 }, b + 1.1);
    tl.set('#p3dcr', { opacity: 1 }, b + .21); // the minister arrives with it in hand
    tl.fromTo('#p3minW', { x: 420 }, { x: 0, duration: 1.6, ease: 'power2.inOut', immediateRender: false }, b + .6)
      .to('#p3minW', { keyframes: { y: [-3, 0, -3, 0, -3, 0, -3, 0] }, duration: 1.6, ease: 'none' }, b + .6);
    pop(tl, '#p3cal40', b + 2.2, .5, 'back.out(2.4)', '50% 0%');
    tl.to('#p3cal40', { keyframes: { rotation: [7, -5, 3, 0], easeEach: 'sine.inOut' }, transformOrigin: '50% 0%', duration: 1 }, b + 2.7);
    // the final veto: the minister holds the decree up to the door (it grows, so it reads without a push in), VETO thumps on it;
    // he wilts, then takes it back the way he came
    const v = b + 3.8; rest(tl, v - .05); // step: at Belém's door, 40 days
    cap(tl, 'Se ele vetar, o Governo <span class="k">não pode insistir</span>.<small>Pode mudar o texto, ou levá-lo à Assembleia. <button class="fonte" data-f="decreto">fonte</button></small>', v, 4.4);
    tl.to('#p3cal40', { opacity: 0, duration: .3, ease: 'power2.in' }, v).to('#p3belLab', { opacity: 0, duration: .3 }, v);
    // its resting place is translate(-40 -52): every tween of its y starts from there (a lift from y 0 dropped it to his feet)
    fr(tl, '#p3dcr', { x: -40, y: -52, scale: 1 }, { x: -46, y: -64, scale: 1.5, transformOrigin: '50% 100%', duration: .5, ease: 'back.out(2)' }, v + .2);
    tl.fromTo('#p3dcr', { y: -64 }, { y: -68, duration: .15, ease: 'power2.out', immediateRender: false }, v + .9); // the anticipation lift
    tl.fromTo('#p3dstamp', { opacity: 0 }, { opacity: 1, duration: .1, immediateRender: false }, v + 1.1)
      .fromTo('#p3dstampIn', { scale: 2.6, rotation: -16, transformOrigin: '50% 50%' }, { scale: 1, rotation: 0, duration: .4, ease: 'back.out(2)', immediateRender: false }, v + 1.1)
      .to('#p3dcr', { y: -64, duration: .12, ease: 'power2.in' }, v + 1.1)
      .to('#p3minW', { scaleY: .92, transformOrigin: '50% 100%', duration: .1, ease: 'power2.out' }, v + 1.45).to('#p3minW', { scaleY: 1, duration: .35, ease: 'back.out(2)' }, v + 1.55);
    tl.set('#p3minU', { attr: { href: '#char-p-sad' } }, v + 1.5);
    rest(tl, v + 3.15); // step: VETO on the decree, the minister wilted
    tl.to('#p3minW', { x: 420, duration: 1.2, ease: 'power2.in' }, v + 3.2).set('#p3minU', { attr: { href: '#char-min' } }, v + 4.4); // all the way out of a desktop's view
    // the Assembleia can call a decreto-lei in: the camera goes back to the chamber, a decree lands in the well; a pencil changes it
    const c = v + 4.6;
    cap(tl, 'E a Assembleia pode chamar um decreto-lei para o <span class="k">mudar</span> ou para acabar com ele.<small><button class="fonte" data-f="aprecia">fonte</button></small>', c, 4.4);
    camTo(tl, CALLCAM, c - .2, 2); tl.to(['#p3dec', '#p3belG'], { opacity: 0, duration: .4 }, c + .8); // the wide PC view would still show them
    fr(tl, '#p3ext', { opacity: 1 }, { opacity: 0, duration: .4 }, c + .8); // Lisbon (the bridge, a cloud) showed through the hall's windows
    fr(tl, '#chamber', { opacity: 0 }, { opacity: 1, duration: .6 }, c + .5); fr(tl, '#mesa', { opacity: 0 }, { opacity: 1, duration: .5 }, c + .7); // they left when the bill went to Belém
    fr(tl, CALL.o, { opacity: 0 }, { opacity: 1, duration: .2, ease: 'none' }, c + 1.5); // it comes in on its flight, not switched on mid-air
    fr(tl, CALL.i, { y: -140, x: 60, rotation: 25, scale: .5 }, { keyframes: [{ y: -170, x: 30, rotation: 10, scale: .8, duration: .35, ease: 'power1.out' }, { y: 0, x: 0, rotation: 0, scale: 1, duration: .45, ease: 'power2.in' }] }, c + 1.5);
    tl.to(CALL.i, { scaleY: .9, transformOrigin: '50% 100%', duration: .1 }, c + 2.3).to(CALL.i, { scaleY: 1, duration: .35, ease: 'back.out(2)' }, c + 2.4);
    tl.to('#par', { y: -6, duration: .15, yoyo: true, repeat: 3 }, c + 2.3);
    tl.set(CALL.pen, { opacity: 1 }, c + 2.8); fr(tl, CALL.pen, { x: 40, y: -40, rotation: 30 }, { x: -8, y: -6, rotation: 20, duration: .4, ease: 'power2.inOut' }, c + 2.8);
    tl.to(CALL.pen, { x: 14, duration: .5, ease: 'sine.inOut' }, c + 3.2); fr(tl, CALL.fix, { strokeDashoffset: 23 }, { strokeDashoffset: 0, duration: .5, ease: 'none' }, c + 3.2);
    tl.to(CALL.pen, { x: 50, y: -40, opacity: 0, duration: .35, ease: 'power2.in' }, c + 3.8);
    tl.to({}, { duration: .3 }, c + 4.4);
  });
  /* ---------------- 11 · the journey in one picture (stage units, over the world) */
  buildBoard();
  seg(tl => {
    tl.fromTo(BIR, { r: 0 }, { r: 900, duration: 1.3, ease: 'power2.inOut', immediateRender: false }, 0);
    cap(tl, 'É assim que nasce uma <span class="g">lei</span>.<small>Uma ideia, três votações, o Presidente e o Diário da República.</small>', .6, 0);
    BOARD.build(tl, .7);
  }, K, 60);
  glide(SEG5, 1.2);
}

/* ================================================================ the closing board: a road down the left, one stop per row */
let BOARD = null;
function buildBoard() {
  // six rows 46 apart: on a phone the personal end card covers the stage below ~400, so the last stop must sit above it (at 62 apart
  // stops 5 and 6 were under the card); on a desktop the card is in the left column, so the board sits lower, in the middle
  const R0 = PCQ.matches ? 236 : 166, R = [0, 1, 2, 3, 4, 5].map(k => R0 + k * 46), RX = 44, IX = 124, K_IC = .8;
  const g = $('#p3board');
  const d = R.slice(1).reduce((s, y, i) => s + ` C${RX - 14} ${R[i] + 22} ${RX + 14} ${y - 22} ${RX} ${y}`, `M${RX} ${R[0]}`);
  SETS.boardPaper(g, d, { cy: R0 + 115, classic: CLASSIC }); // the printed map every part ends on (sets.js)
  const road = el('path', { d, fill: 'none', stroke: '#046A38', 'stroke-width': 4.5, 'stroke-linecap': 'round' }, g), L = road.getTotalLength();
  road.setAttribute('stroke-dasharray', L); road.setAttribute('stroke-dashoffset', L);
  const NAMES = ['A tua ideia', 'Generalidade', 'Especialidade', 'Votação final global', 'Presidente', 'Diário da República'];
  const st = R.map((y, i) => {
    // icon: the tween's group (it pops); inside it, the drawing at 80% about its own centre (a GSAP scale would overwrite the 80%)
    const s = el('g', { opacity: 0 }, g), icon0 = el('g', {}, s), icon = el('g', { transform: `translate(${IX} ${y}) scale(${K_IC}) translate(${-IX} ${-y})` }, icon0);
    el('circle', { cx: IX, cy: y, r: 27, fill: '#E4E2D8' }, icon); // a disc behind each icon: the pale stone buildings read on the paper ground
    if (i === 0) { el('use', { href: '#prop-bulb-rays', x: IX - 18, y: y - 22, width: 36, height: 36 }, icon); el('use', { href: '#prop-bulb', x: IX - 13, y: y - 17, width: 26, height: 30 }, icon); }
    if (i === 1) el('use', ART.attrs('bld-ar', IX, y + 18, 40), icon);
    if (i === 2) el('use', { href: '#p3-commMini', x: IX - 25, y: y - 16, width: 50, height: 32 }, icon);
    if (i === 3) el('use', { href: '#char-par-bell', x: IX - 22, y: y - 22, width: 44, height: 42 }, icon);
    if (i === 4) el('use', ART.attrs('bld-belem', IX, y + 18, 40), icon);
    if (i === 5) el('use', { href: '#p3-newsMini', x: IX - 13, y: y - 17, width: 26, height: 32 }, icon);
    const t = txt(NAMES[i], { x: 160, y: y + 5.5, 'font-size': 15, 'font-weight': 800, fill: INK }, s);
    const ring = el('circle', { cx: RX, cy: y, r: 12, fill: 'none', stroke: '#046A38', 'stroke-width': 2, opacity: 0 }, g); // lights with the stop
    const dot = el('circle', { cx: RX, cy: y, r: 12, fill: '#DCDAD0' }, g), n = txt(i + 1, { x: RX, y: y + 4.2, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 800, fill: '#8A948E' }, g);
    gsap.set(dot, { svgOrigin: `${RX} ${y}` });
    return { s, icon: icon0, t, dot, n, ring }; });
  // the payoff: when the bill reaches the Diário, the last stop bursts (paper confetti in the law's colours) and a LEI stamp lands
  const BURST = [...Array(16)].map((_, k) => { const a = -Math.PI * (.08 + .84 * k / 15), v = 46 + (k % 4) * 12;
    const r = el('rect', { x: -2, y: -3.4, width: 4, height: 6.8, rx: 1, fill: ['#046A38', '#DA291C', '#FFD500', '#4C7DAE'][k % 4], opacity: 0 }, g);
    return { r, dx: Math.cos(a) * v, dy: Math.sin(a) * v, rot: (k % 2 ? 1 : -1) * (160 + k * 20) }; });
  const LEI = el('g', { opacity: 0, transform: `translate(364 ${R[5] - 2})` }, g), LEIi = el('g', {}, LEI);
  el('rect', { x: -28, y: -13, width: 56, height: 26, rx: 5, fill: 'rgba(255,255,255,.94)', stroke: '#046A38', 'stroke-width': 2.6 }, LEIi);
  txt('LEI', { y: 6.4, 'text-anchor': 'middle', 'font-size': 18, 'font-weight': 800, fill: '#046A38', 'letter-spacing': 2 }, LEIi);
  gsap.set(LEIi, { svgOrigin: '0 0' });
  // the little hero walking the road (it bobs with the distance travelled; its foot dots are in p3-mini)
  const m = el('g', {}, g), mi = el('g', {}, m);
  el('use', { href: '#p3-mini', x: -11, y: -27, width: 22, height: 28 }, mi);
  mi.insertAdjacentHTML('beforeend', '<animateTransform attributeName="transform" type="scale" additive="sum" values="1 1;.975 1.035;1 1" dur="2.6s" calcMode="spline" keySplines=".45 0 .55 1;.45 0 .55 1" repeatCount="indefinite"/>'); // the walker breathes (added to the hop/bob tick writes)
  BOARD = {
    tick() { const q = road.getPointAtLength(MH.t * L), b = Math.abs(Math.sin(MH.t * L / 6)) * 2.2;
      m.setAttribute('transform', `translate(${q.x + 30} ${q.y + 8})`); mi.setAttribute('transform', `translate(0 ${-MH.hop - b})`); road.setAttribute('stroke-dashoffset', L * (1 - MH.t)); },
    build(tl, t0) {
      const n = R.length - 1;
      // the whole map fades in faint (so every frame is a complete picture), then each stop lights up as the hero reaches it
      tl.fromTo(st.map(x => x.s), { opacity: 0, y: 10 }, { opacity: .32, y: 0, duration: .4, ease: 'power2.out', stagger: .1, immediateRender: false }, t0);
      st.forEach((x, i) => { const t = t0 + .8 + i * .95;
        if (i) tl.fromTo(MH, { t: (i - 1) / n }, { t: i / n, duration: .8, ease: 'power2.inOut', immediateRender: false }, t - .85);
        tl.to(x.s, { opacity: 1, duration: .25 }, t).fromTo(x.icon, { scale: .8, transformOrigin: '50% 100%' }, { scale: 1, duration: .5, ease: 'back.out(2.4)', immediateRender: false }, t)
          .fromTo(x.t, { x: -10 }, { x: 0, duration: .4, ease: 'back.out(2)', immediateRender: false }, t)
          .to(x.dot, { attr: { fill: '#046A38' }, duration: .2 }, t).to(x.n, { attr: { fill: '#FFFFFF' }, duration: .2 }, t)
          .fromTo(x.dot, { scale: .7 }, { scale: 1, duration: .4, ease: 'back.out(3)', immediateRender: false }, t)
          .fromTo(x.ring, { attr: { r: 12 }, opacity: .6 }, { attr: { r: 28 }, opacity: 0, duration: .55, ease: 'power2.out', immediateRender: false }, t); });
      const end = t0 + .8 + n * .95 + .4, bx = IX, by = R[5] - 6;
      rest(tl, end - .05); // step: the road walked, six stops lit; the burst, the LEI stamp and your end card are the last
      tl.to(MH, { hop: 12, duration: .18, ease: 'power1.out', yoyo: true, repeat: 3 }, end);
      // the burst from the Diário's icon (a fountain that falls back past it), then the LEI stamp: a lift, a slam, the board dips
      BURST.forEach((p, k) => { const at = end + .05 + (k % 5) * .03;
        tl.fromTo(p.r, { opacity: 0 }, { opacity: 1, duration: .08, ease: 'none', immediateRender: false }, at)
          .fromTo(p.r, { x: bx, rotation: 0 }, { x: bx + p.dx * 1.6, rotation: p.rot, duration: 1.1, ease: 'power1.out', immediateRender: false }, at)
          .fromTo(p.r, { y: by }, { y: by + p.dy, duration: .45, ease: 'power2.out', immediateRender: false }, at).fromTo(p.r, { y: by + p.dy }, { y: by + p.dy + 46, duration: .65, ease: 'power2.in', immediateRender: false }, at + .45)
          .fromTo(p.r, { opacity: 1 }, { opacity: 0, duration: .3, ease: 'none', immediateRender: false }, at + .85); });
      const s = end + .7;
      tl.fromTo(LEI, { opacity: 0 }, { opacity: 1, duration: .12, immediateRender: false }, s)
        .fromTo(LEIi, { scale: 3, rotation: -22 }, { scale: 1, rotation: -8, duration: .5, ease: 'back.out(2)', immediateRender: false }, s)
        .fromTo(g, { y: 0 }, { y: 3, duration: .06, ease: 'power2.out', immediateRender: false }, s + .16).fromTo(g, { y: 3 }, { y: 0, duration: .45, ease: 'elastic.out(1,.35)', immediateRender: false }, s + .22);
      tl.to({}, { duration: .9 }, end + 1.6); } };
}
start();
