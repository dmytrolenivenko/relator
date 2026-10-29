/* Shared by design-home-v2-mobile.html and design-home-v2-pc.html: seat counts, three votes, the seat chart and the vote game.
   Vote 1 is the real one on the live home; votes 2 and 3 are made-up examples so "Próxima lei" has somewhere to go. */
const PARTIES = [['PSD', 89], ['CH', 60], ['PS', 58], ['IL', 9], ['L', 6], ['PCP', 3], ['CDS-PP', 2], ['BE', 1], ['PAN', 1], ['JPP', 1]];
const COLOR = { PSD: '#F28C1E', CH: '#1F2A6B', PS: '#E8559A', IL: '#14A6DE', L: '#8CBF3F', PCP: '#D7141A', 'CDS-PP': '#0A6FC2', BE: '#8E1537', PAN: '#0B6E4F', JPP: '#29B3A6' };
const NAME = { PSD: 'Partido Social Democrata', CH: 'Chega', PS: 'Partido Socialista', IL: 'Iniciativa Liberal', L: 'Livre', PCP: 'Partido Comunista Português', 'CDS-PP': 'CDS – Partido Popular', BE: 'Bloco de Esquerda', PAN: 'Pessoas–Animais–Natureza', JPP: 'Juntos pelo Povo' };
const TOTAL = 230;
const VOTES = [
  { date: '21-10-2026', by: 'L', result: 'Rejeitado',
    title: 'Recomenda ao Governo que seja estabelecido um modelo nacional de financiamento dos corpos de bombeiros municipais e detidos por associações humanitárias de bombeiros',
    pos: { PSD: 'C', CH: 'C', PS: 'A', IL: 'F', L: 'F', PCP: 'F', 'CDS-PP': 'C', BE: 'F', PAN: 'F', JPP: 'F' } },
  { date: '17-10-2026', by: 'PS', result: 'Aprovado',
    title: 'Reforça o apoio ao arrendamento para jovens até aos 35 anos (exemplo)',
    pos: { PSD: 'F', CH: 'A', PS: 'F', IL: 'C', L: 'F', PCP: 'F', 'CDS-PP': 'F', BE: 'F', PAN: 'F', JPP: 'F' } },
  { date: '15-10-2026', by: 'IL', result: 'Rejeitado',
    title: 'Reduz a taxa de IRS aplicável ao trabalho suplementar (exemplo)',
    pos: { PSD: 'A', CH: 'F', PS: 'C', IL: 'F', L: 'C', PCP: 'C', 'CDS-PP': 'A', BE: 'C', PAN: 'C', JPP: 'A' } }
];
const ANSWERS = [['F', 'A favor'], ['C', 'Contra'], ['A', 'Abstenção']];
const POS_LABEL = { F: 'A favor', C: 'Contra', A: 'Abstenção' };
const seatsOf = k => PARTIES.find(p => p[0] === k)[1];

/* Same layout as hemicycle.component.ts: rows share the seats by radius, seats filled left to right in the file's party order. */
function seatLayout({ rows = 8, r0 = 110, dr = 20, r = 7.5 } = {}) {
  const R = r0 + (rows - 1) * dr, pad = r + 2, cx = R + pad, cy = R + pad;
  const radii = Array.from({ length: rows }, (_, i) => r0 + i * dr), sum = radii.reduce((a, b) => a + b, 0);
  const per = radii.map(x => Math.round(TOTAL * x / sum));
  per[rows - 1] += TOTAL - per.reduce((a, b) => a + b, 0);
  const spots = [];
  radii.forEach((rad, row) => {
    const n = per[row];
    for (let k = 0; k < n; k++) {
      const t = n === 1 ? Math.PI / 2 : Math.PI - Math.PI * k / (n - 1);
      spots.push({ t, row, x: cx + rad * Math.cos(t), y: cy - rad * Math.sin(t) });
    }
  });
  spots.sort((a, b) => b.t - a.t || a.row - b.row);
  const seats = []; let no = 1;
  for (const [code, n] of PARTIES) for (let j = 0; j < n; j++) {
    const s = spots[seats.length];
    seats.push({ x: +s.x.toFixed(1), y: +s.y.toFixed(1), t: s.t, code, no: no++ });
  }
  return { seats, w: cx * 2, h: cy + pad, cx, cy, r, R, r0 };
}
const circles = L => L.seats.map(s => `<circle cx="${s.x}" cy="${s.y}" r="${L.r}" fill="${COLOR[s.code]}" data-code="${s.code}"/>`).join('');
function hemiSVG(o = {}) {
  const L = seatLayout(o);
  return { L, html: `<svg class="hm" viewBox="0 0 ${L.w} ${L.h}" role="img" aria-label="230 lugares, um ponto por deputado"><g class="seats">${circles(L)}</g></svg>` };
}

/* The chart's behaviour: nearest seat under the pointer is named, legend hover lights a party, an answer greys the rest one by one. */
class Hemi {
  constructor(svg, L, pickEl, root) {
    Object.assign(this, { svg, L, pickEl, root, match: null, hover: null, picked: null });
    this.g = svg.querySelector('g.seats');
    this.c = [...this.g.querySelectorAll('circle[data-code]')];
    svg.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') this.pointAt(e); });
    svg.addEventListener('pointerdown', e => this.pointAt(e));
    svg.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { this.picked = null; this.drawPick(); } });
  }
  pointAt(e) {
    const m = this.g.getScreenCTM(); if (!m) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    let best = null, bd = 900;
    this.L.seats.forEach((s, i) => { const d = (s.x - p.x) ** 2 + (s.y - p.y) ** 2; if (d < bd) { bd = d; best = i; } });
    this.picked = best; this.drawPick();
  }
  drawPick() {
    this.g.querySelector('.grow')?.remove();
    if (!this.pickEl) return;
    if (this.picked == null) { this.pickEl.innerHTML = `<span class="hint">${this.pickEl.dataset.hint || ''}</span>`; return; }
    const s = this.L.seats[this.picked];
    const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    c.setAttribute('class', 'grow'); c.setAttribute('cx', s.x); c.setAttribute('cy', s.y); c.setAttribute('r', this.L.r * 1.7); c.setAttribute('fill', COLOR[s.code]);
    this.g.append(c);
    this.pickEl.innerHTML = `<span class="dot" style="--c:${COLOR[s.code]}"></span><a href="#">Deputado n.º ${s.no}</a><span class="pp">${s.code} · ${seatsOf(s.code)} lugares</span>`;
  }
  setMatch(codes) { this.match = codes; this.apply(true); }
  setHover(code) { this.hover = code; this.apply(false); }
  apply(stagger) {
    const lit = this.hover ? [this.hover] : this.match;
    this.svg.classList.toggle('hl', !!lit);
    const off = [];
    this.c.forEach(c => { const on = !!lit && lit.includes(c.dataset.code); c.classList.toggle('on', on); c.style.transitionDelay = '0ms'; if (stagger && lit && !on) off.push(c); });
    for (let k = off.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [off[k], off[j]] = [off[j], off[k]]; }
    off.forEach((c, k) => c.style.transitionDelay = Math.round(k * 400 / off.length) + 'ms');
    this.root.querySelectorAll('[data-party]').forEach(el => el.classList.toggle('on', !!lit && lit.includes(el.dataset.party)));
  }
}

function makeGame(onChange) {
  const g = {
    i: 0, answer: null,
    get v() { return VOTES[g.i]; },
    same() { return g.answer ? PARTIES.map(p => p[0]).filter(k => g.v.pos[k] === g.answer) : []; },
    seatsSame() { return g.same().reduce((n, k) => n + seatsOf(k), 0); },
    pick(a) { g.answer = a; onChange(); },
    next() { g.answer = null; g.i = (g.i + 1) % VOTES.length; onChange(); }
  };
  return g;
}

const dot = k => `<span class="dot" style="--c:${COLOR[k]}"></span>`;
const chips = codes => codes.map(k => `<span class="chip">${dot(k)}${k}</span>`).join('');
const bigLine = g => g.same().length ? `${g.seatsSame()} deputados votaram como tu.` : 'Nenhum partido votou como tu.';
const answerButtons = () => `<div class="ch" role="group" aria-label="A tua resposta">${ANSWERS.map(([p, l]) => `<button type="button" data-a="${p}">${l}</button>`).join('')}</div>`;
const resultBlock = g => `<div class="out" aria-live="polite"><div><p class="big">${bigLine(g)}</p><p class="sm">Resultado: <b>${g.v.result}</b> · Proposta por ${g.v.by}</p>${g.same().length ? `<p class="with">${chips(g.same())}</p>` : ''}</div><div class="nx"><button type="button" class="b wh" data-next>Próxima lei ›</button><a class="b ghost" href="#">Ver a votação</a></div></div>`;
const meta = g => `<p class="meta"><span>Votada a ${g.v.date}</span><span>${g.i + 1} de ${VOTES.length}</span></p>`;
/* The live card: meta, title, then the answers or the result. */
const stdCard = g => meta(g) + `<p class="t">${g.v.title}</p>` + (g.answer ? resultBlock(g) : answerButtons());

/* Puts an option into root: html(svg) is its markup, every [data-card] gets card(g), after() runs on each change. */
function mountOption(root, { hemi = {}, svg, html, card = stdCard, after }) {
  const H = svg ? svg() : hemiSVG(hemi);
  root.innerHTML = html(H.html);
  const ctl = new Hemi(root.querySelector('svg.hm'), H.L, root.querySelector('[data-pick]'), root);
  const draw = () => { root.querySelectorAll('[data-card]').forEach(el => el.innerHTML = card(g)); after?.(g, root, ctl); };
  const g = makeGame(() => { draw(); ctl.setMatch(g.answer ? g.same() : null); });
  root.addEventListener('click', e => {
    const a = e.target.closest('[data-a]'); if (a) { g.pick(a.dataset.a); return; }
    if (e.target.closest('[data-next]')) { e.preventDefault(); g.next(); return; }
    const p = e.target.closest('[data-party]');
    if (p && matchMedia('(hover: none)').matches) { e.preventDefault(); ctl.setHover(ctl.hover === p.dataset.party ? null : p.dataset.party); }
    if (e.target.closest('a[href="#"]')) e.preventDefault();
  });
  root.addEventListener('mouseover', e => { const p = e.target.closest('[data-party]'); if (p) ctl.setHover(p.dataset.party); });
  root.addEventListener('mouseout', e => { const p = e.target.closest('[data-party]'); if (p && !p.contains(e.relatedTarget)) ctl.setHover(null); });
  draw(); ctl.drawPick();
  return { g, ctl };
}

const WAYS = [
  { name: 'Cartas · 1 min', pre: 'Qual é o ', you: 'teu', post: ' partido?', text: 'Descobre-o carta a carta' },
  { name: 'Funil', pre: 'O que ', you: 'te', post: ' preocupa?', text: 'Do teu problema até ao teu partido' },
  { name: 'Às cegas', pre: 'Quem vota como ', you: 'tu', post: '?', text: 'Escolhe leis sem saber de quem são' }
];
const waysHTML = cls => `<ul class="ways ${cls || ''}">${WAYS.map(w => `<li><a class="way" href="#"><span class="pk"><svg viewBox="0 0 20 20"><path d="M7 4.5v11l9-5.5z" fill="currentColor"/></svg></span><span class="pt"><small>${w.name}</small><b>${w.pre}<em>${w.you}</em>${w.post}</b><span>${w.text}</span></span><span class="arrow">→</span></a></li>`).join('')}</ul>`;
