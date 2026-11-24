// Shared pieces of the «Às claras» prototype. Real data only (data.js, from build.mjs); quotes are never changed.
const D = window.DATA;
const U = new URL(location.href);
const P = Object.fromEntries(D.parties.map(p => [p.code, p]));
const TH = Object.fromEntries(D.themes.map(t => [t.key, t]));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = n => n.toLocaleString('pt-PT');
const plural = (n, one, many) => `${nf(n)} ${n === 1 ? one : many}`;

// Party order is drawn at random per visit (the site never orders parties editorially); ?s= keeps it.
const SEED = Number(U.searchParams.get('s')) || Math.floor(Math.random() * 1e9);
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function shuffle(xs, seed = SEED) { const r = rng(seed), out = [...xs]; for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; } return out; }
const ORDER = shuffle(D.parties.map(p => p.code));

/** The site's «Pontos» face (features/vota-tu/pontos.ts port). */
function face(code, r = 10, { mood = 'smile' } = {}) {
  const w = Math.ceil(r * 2.7), h = Math.ceil(r * 2.25), cx = w / 2, cy = r * 1.12, k = r / 26, f = n => Math.round(n * 100) / 100, INK = '#1C2621';
  const fill = P[code]?.color ?? '#8B958E', ey = cy - .1 * r, my = cy + .26 * r, Q = (a, b) => `${f(cx + a * k)} ${f(my + b * k)}`;
  const hand = x => `<circle cx="${f(x)}" cy="${f(cy + .38 * r)}" r="${f(6 * k)}" fill="${fill}"/><circle cx="${f(x)}" cy="${f(cy + .38 * r)}" r="${f(6 * k)}" fill="${INK}" opacity=".18"/>`;
  let s = `<ellipse cx="${cx}" cy="${f(cy + r)}" rx="${f(22 * k)}" ry="${f(3.7 * k)}" fill="${INK}" opacity=".12"/>` + hand(cx - 1.02 * r) + hand(cx + 1.02 * r);
  s += `<circle cx="${cx}" cy="${f(cy)}" r="${r}" fill="${fill}"/><circle cx="${f(cx - .38 * r)}" cy="${f(cy - .44 * r)}" r="${f(.2 * r)}" fill="#fff" opacity=".25"/>`;
  for (const d of [-1, 1]) s += `<ellipse cx="${f(cx + d * .3 * r)}" cy="${f(ey)}" rx="${f(2.9 * k)}" ry="${f(3.8 * k)}" fill="${INK}"/>`;
  s += mood === 'grin'
    ? `<path d="M${Q(-5.8, -1.2)}Q${Q(0, 8.2)} ${Q(5.8, -1.2)}Z" fill="${INK}"/>`
    : `<path d="M${Q(-4.7, -.6)}Q${Q(0, 3.9)} ${Q(4.7, -.6)}" stroke="${INK}" stroke-width="${f(2.1 * k)}" fill="none" stroke-linecap="round"/>`;
  return `<span class="f"><svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">${s}</svg></span>`;
}

const OUT = { lei: 'Virou lei', aprovada: 'Aprovada', rejeitada: 'Rejeitada', curso: 'Em curso' };
const stamp = (o, land = false, cls = '') => `<span class="stamp ${o} ${land ? 'land' : ''} ${cls}">${OUT[o]}</span>`;
/** What kind of proposal: a law changes the law; a recomendação asks the Government to act and binds no one. */
const KIND = { lei: 'Lei', rec: 'Recomendação ao Governo' };
// A title that already says «Recomenda ao Governo…» gets the short tag, so the card does not say it twice (the title is never changed).
const kindTag = b => `<span class="kind ${b.k}">${b.k === 'rec' && /^Recomenda/i.test(b.t) ? 'Recomendação' : KIND[b.k]}</span>`;
const pg = (code, g) => `<a class="pg" href="${esc(P[code].url)}#page=${g}" target="_blank" rel="noopener">pág. ${g}</a>`;
const billLink = b => `https://relator.pt/votacao/${b.id}`;
const authorsOf = b => b.gov ? 'Governo' : b.by.length ? b.by.map(c => P[c].short).join(', ') : b.ax ?? 'outros';
const nLei = n => plural(n, 'lei', 'leis'), nRec = n => plural(n, 'recomendação', 'recomendações');

/** Everything one party did on one card. VOTA counts only the OTHER parties' proposals (on its own it nearly always votes for). */
function facts(tk, code) {
  const t = TH[tk], q = t.quotes[code];
  const prop = t.bills.filter(b => b.by.includes(code));
  const leis = prop.filter(b => b.k === 'lei'), recs = prop.filter(b => b.k === 'rec');
  const others = t.bills.filter(b => !b.by.includes(code) && b.pos[code]);
  const by = k => others.filter(b => b.pos[code] === k);
  const n = (xs, o) => xs.filter(b => b.r === o).length;
  return { code, q, prop, leis, recs, lei: n(leis, 'lei'), aprov: n(recs, 'aprovada'), others, F: by('F'), C: by('C'), A: by('A') };
}

/** One plain, checkable sentence about the gap between words and acts. Counts only: no verdict. */
function gapLine(x, tk) {
  const L = TH[tk].label;
  if (x.q.n && !x.prop.length) return `Escreve ${plural(x.q.n, 'frase', 'frases')} sobre ${L}. Não propôs nenhuma lei nem recomendação.`;
  if (x.q.n && !x.leis.length) return `Escreve ${plural(x.q.n, 'frase', 'frases')} sobre ${L}. Nenhuma lei: só ${nRec(x.recs.length)} ao Governo.`;
  if (!x.q.n && x.prop.length) return `O programa não fala de ${L}. Propôs ${x.leis.length ? nLei(x.leis.length) : nRec(x.recs.length)}.`;
  return '';
}

function vbar(x) {
  const T = x.others.length || 1, w = n => (100 * n / T).toFixed(1) + '%';
  return `<div class="vbar" role="img" aria-label="A favor ${x.F.length}, abstenção ${x.A.length}, contra ${x.C.length}"><i class="F" style="width:${w(x.F.length)}"></i><i class="A" style="width:${w(x.A.length)}"></i><i class="C" style="width:${w(x.C.length)}"></i></div>
    <div class="vleg"><span class="F">A favor <b>${x.F.length}</b></span><span>Abstenção <b>${x.A.length}</b></span><span class="C">Contra <b>${x.C.length}</b></span></div>`;
}
const billLi = (b, right) => `<li><a href="${billLink(b)}" target="_blank" rel="noopener">${esc(b.t)}<br><small>${KIND[b.k]} · ${esc(b.n)} · de ${esc(authorsOf(b))}</small></a>${right}</li>`;

/** The answer card for one party: DIZ · PROPÕE · VOTA, everything else one tap away. */
function ficha(tk, code, { open = false } = {}) {
  const x = facts(tk, code), p = P[code], q0 = x.q.list[0], gap = gapLine(x, tk);
  const diz = x.q.n ? `<span class="num">${plural(x.q.n, 'frase', 'frases')} <small>no programa</small></span><span><span class="quote">${esc(q0.q)}</span> ${pg(code, q0.g)}</span>` : `<span class="none">Não escreve sobre isto</span>`;
  const counts = [x.leis.length ? nLei(x.leis.length) : '', x.recs.length ? nRec(x.recs.length) : ''].filter(Boolean).join(' · ');
  const won = [x.lei ? `${stamp('lei')} <b>${x.lei}</b>` : '', x.aprov ? `${stamp('aprovada')} <b>${x.aprov}</b> <small class="muted">recomendações</small>` : ''].filter(Boolean).join(' ');
  const prop = x.prop.length ? `<span class="num">${counts}</span><span class="stamps">${won || '<small class="muted">nenhuma aprovada</small>'}</span>` : `<span class="none">Nada</span>`;
  const vota = x.others.length ? `<span class="num">${x.others.length} <small>propostas dos outros</small></span>${vbar(x)}` : `<span class="none">Sem votos</span>`;
  const list = (bs, k) => bs.length ? `<ul class="bl">${bs.map(b => billLi(b, k === 'prop' ? stamp(b.r) : '')).join('')}</ul>` : `<p class="small muted">Nenhuma.</p>`;
  return `<article class="fi" style="--pc:${p.color}">
    <div class="fi-h">${face(code, 12)}<span class="nm">${esc(p.short)}</span></div>
    <div class="fi-r"><span class="k">Diz</span><span class="v">${diz}</span></div>
    <div class="fi-r"><span class="k">Propõe</span><span class="v">${prop}</span></div>
    <div class="fi-r"><span class="k">Vota</span><span class="v">${vota}</span></div>
    ${gap ? `<p class="gap">${esc(gap)}</p>` : ''}
    <details class="more" ${open ? 'open' : ''}><summary>Ver tudo</summary><div class="in">
      <div><h4>Escreveu</h4><ul class="ql">${x.q.list.map(e => `<li><span class="quote" style="font-size:14px;font-weight:400">${esc(e.q)}</span> ${pg(code, e.g)}</li>`).join('') || '<li class="muted">Nada.</li>'}${x.q.n > x.q.list.length ? `<li class="small muted">e mais ${x.q.n - x.q.list.length} no programa</li>` : ''}</ul></div>
      <div><h4>Propôs</h4>${list(x.prop, 'prop')}</div>
      <div><h4 style="color:var(--pos-f)">Votou a favor</h4>${list(x.F)}</div>
      <div><h4 style="color:var(--pos-c)">Votou contra</h4>${list(x.C)}</div>
    </div></details>
  </article>`;
}

/** The whole answer for a card: a few counted facts on top, then every party's card (random order). */
function board(tk, title = 'A resposta') {
  const t = TH[tk], xs = ORDER.map(c => facts(tk, c));
  const noLaw = xs.filter(x => x.q.n && !x.leis.length).map(x => P[x.code].short);
  const L = t.bills.filter(b => b.k === 'lei'), R = t.bills.filter(b => b.k === 'rec');
  const passed = L.filter(b => b.r === 'lei').length;
  return `<section class="board-h"><span class="kick" style="color:var(--yellow)">${esc(title)}</span><h2>${t.icon} ${esc(t.label)}: o que dizem, propõem e votam</h2>
      <p>${nLei(L.length)} (${passed} ${passed === 1 ? 'aprovada' : 'aprovadas'}) e ${nRec(R.length)} ao Governo, nesta legislatura. Programas de 2025, palavra por palavra.</p>
      ${noLaw.length ? `<ul class="facts"><li>Escrevem sobre isto e não propuseram nenhuma lei: <b>${esc(noLaw.join(', '))}</b></li></ul>` : ''}</section>
    <div class="board">${ORDER.map(c => ficha(tk, c)).join('')}</div>
    <p class="fine">Diz: o programa eleitoral de 2025. Propõe: projetos e propostas de lei, e recomendações ao Governo (projetos de resolução), desta legislatura; as do Governo contam pela AD. Vota: votos registados nas propostas dos outros partidos. Os temas são os cartões do Vota tu. Não diz se cumpriram o programa.</p>`;
}

/** Cover with the eight life cards. */
function cover({ title, q, how, sub }) {
  return `<div class="cover"><span class="kick" style="color:var(--yellow)">Vota tu</span><h1>${esc(title)}</h1><p class="q">${esc(q)}</p>
    <div class="lanes"><div class="lane"><b>Diz</b><span>o programa</span></div><div class="lane"><b>Propõe</b><span>leis e recomendações</span></div><div class="lane"><b>Vota</b><span>a favor e contra</span></div></div>
    <p class="how">${how}</p>
    <p class="small" style="color:var(--on-deep-muted)">${esc(sub ?? 'O que pesa na tua vida?')}</p>
    <div class="tiles">${D.themes.map(t => `<button type="button" class="tile" data-theme="${t.key}"><b>${t.icon} ${esc(t.label)}</b><span>${t.bills.length} propostas votadas</span></button>`).join('')}</div></div>`;
}

function protoBar() { return '<nav class="proto"><span>Protótipo</span><a class="on">Às claras</a></nav>'; }
const dots = (n, k) => `<span class="dots">${Array.from({ length: n }, (_, i) => `<i class="${i < k ? 'done' : i === k ? 'now' : ''}"></i>`).join('')}</span>`;
const toTop = () => window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
