/* Shared by the three Dinheiro design options: formatting, the options bar, bars that grow in when seen. */
const D = window.D, A = window.A;
const KIND = ['Concurso', 'Consulta prévia', 'Ajuste direto', 'Outro'];
const KCOL = ['#2F6F4F', '#8FB59E', '#B0623C', '#B9C0BB'];
const MON = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const monLabel = k => MON[+k.slice(5) - 1] + ' ' + k.slice(2, 4);
const nm = k => (A && A.names[k]) || k;
const NB = ' ';
const dec = (v, n = 1) => v.toLocaleString('pt-PT', { minimumFractionDigits: n, maximumFractionDigits: n });
const nf = v => Math.round(v).toLocaleString('pt-PT').replace(/ /g, NB);
const eur = e => Math.abs(e) >= 1e9 ? dec(e / 1e9) + ' mil M€' : Math.abs(e) >= 1e6 ? dec(e / 1e6) + ' M€' : Math.abs(e) >= 1e3 ? nf(e / 1e3) + ' mil€' : nf(e) + '€';
const pc = v => v === null || v === undefined ? '—' : (v < 10 && v > 0 ? dec(v) : Math.round(v)) + '%';
const short = n => n.split(/[,:;(]/)[0].trim();
const h = (tag, attrs = {}, ...kids) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === 'class') el.className = v; else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'html') el.innerHTML = v; else if (v !== null && v !== false && v !== undefined) el.setAttribute(k, v);
  }
  for (const kid of kids.flat()) if (kid !== null && kid !== false && kid !== undefined) el.append(kid.nodeType ? kid : document.createTextNode(kid));
  return el;
};
/* Options bar on top of every prototype. */
function optionsBar(current) {
  const names = ['Mapa do dinheiro', 'Fluxo: quem paga, em quê', 'Perguntas (painel)', 'Quem compra a quem', 'Calendário', 'Mapa de Portugal', 'Matriz'];
  const bar = h('nav', { class: 'opts' }, h('b', {}, 'Dinheiro · opções de desenho'),
    names.map((n, i) => h('a', { href: `design-dinheiro-${i + 1}.html`, class: i + 1 === current ? 'on' : '' }, `${i + 1} · ${n}`)));
  document.body.prepend(bar);
}
/* A bar whose width is set after a frame, so it grows (the site's rule: bars rise when seen). */
function grow(root = document) {
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    const el = e.target; io.unobserve(el); requestAnimationFrame(() => { el.style.width = el.dataset.w; el.style.height = el.dataset.hh || ''; });
  }), { rootMargin: '0px 0px -5% 0px' });
  root.querySelectorAll('[data-w]').forEach(el => { if (!el.dataset.seen) { el.dataset.seen = 1; io.observe(el); setTimeout(() => { if (el.dataset.w && el.getBoundingClientRect().top < innerHeight) { io.unobserve(el); el.style.width = el.dataset.w; } }, 60); } });
}
const bar = (p, cls = '') => h('span', { class: 'trk ' + cls }, h('i', { 'data-w': Math.max(1.5, Math.min(100, p)) + '%', style: 'width:0' }));
/* One value against a reference: the dark tick marks the national figure. */
function vs(label, value, ref, text, refText, max) {
  const m = max || Math.max(value, ref || 0) * 1.1 || 1;
  const word = ref === null || ref === undefined ? '' : value > ref * 7 / 6 ? 'acima' : value < ref * 5 / 6 ? 'abaixo' : 'perto';
  return h('div', { class: 'vsrow' },
    h('span', { class: 'vl' }, label),
    h('span', { class: 'vtrk' }, h('i', { 'data-w': (100 * value / m) + '%', style: 'width:0' }), ref != null ? h('u', { style: `left:calc(${100 * ref / m}% - 1px)` }) : null),
    h('b', {}, text), h('small', { class: word }, word ? `${word} · ${refText}` : ''));
}
const hashParams = () => Object.fromEntries(location.hash.slice(1).split('&').filter(Boolean).map(p => p.split('=').map(decodeURIComponent)));
document.addEventListener('DOMContentLoaded', () => { grow(); });
