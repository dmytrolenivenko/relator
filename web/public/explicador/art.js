/* "Como funciona o Parlamento" · art library, style "Pontos" (Lumi). Plain script, no modules: works from file://.
   Load order: gsap → <svg> with <defs id="defs"> → art.js → engine.js. Appends <symbol>s to #defs and exposes window.ART.
   Pontos (see STYLE.md): a person is ONE dot with a face, two hand dots and a ground shadow. Who is who comes from props only
   (the PR's sash, the PAR's desk and bell, a minister's portfolio). Buildings and props are soft rounded blocks, 2 tones max
   (+ ink at 10–16% for a shade), dot windows, no outlines, no gradients, no text. Party colour comes in through currentColor.
   Every symbol's viewBox and intended world size is listed in ART.sym; ART.pontos has the person anchors. */
(() => {
  const INK = '#1C2621', WHITE = '#FFFDF8', CHEEK = '#F08F7F', GREEN = '#046A38', RED = '#DA291C', YELLOW = '#FFD500';
  const SH = `fill="${INK}" opacity=".13"`;
  const out = [];
  const sym = (id, vb, body, extra = '') => out.push(`<symbol id="${id}" viewBox="${vb}" overflow="visible"${extra}>${body}</symbol>`);
  const shadow = (cx, cy, rx, ry = 2.8, o = .12) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${INK}" opacity="${o}"/>`;
  const f1 = n => +n.toFixed(2);
  const SPL = 'calcMode="spline" keySplines=".45 0 .55 1;.45 0 .55 1"'; // sine-like in/out for every ambient loop
  const PARTY = ['#9AA06F', '#D9B23A', '#9A78B8', '#4C7DAE', '#B0765A']; // ballot dots, left→right as in engine.js ORDER
  // a fill that can be a plain colour, currentColor, or a CSS var() with a fallback (citizens: --dot)
  const FILL = c => c.startsWith('var(') ? `style="fill:${c}"` : `fill="${c}"`;

  /* ============================================================ THE PONTOS PERSON
     One dot of radius r at (cx, cy) with feet (bottom of the dot) at cy + r. Face proportions are all in r, from the approved
     style A: eyes ±.3r at cy − .1r (ellipses .11r × .145r with a white catch-light), cheeks ±.56r at cy + .18r, mouth at cy + .26r,
     highlight at (−.38r, −.44r) r .2r white 25%, hands r .23r at ±1.02r, cy + .38r (body colour + ink 18%).
     Blink = SMIL on the eye ry (period varies per character); breathing = a 1.4% squash about the feet, never in sync.
     o: { fill, cx, cy, r, blink, begin, hands: [[x, y, front, anim]], mouth, eye: [dx, dy], sash, hair, glasses, back, front, sit, shadow,
          brow: '' | 'sad' | 'up' | 'glad', eyeScale (wow) } */
  const MOUTHS = (m, x, y, r) => {
    const k = r / 26, P = (a, b) => `${f1(x + a * k)} ${f1(y + b * k)}`;
    const st = (d, w = 2.1) => `<path d="${d}" stroke="${INK}" stroke-width="${f1(w * k)}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
    switch (m) {
      case 'grin': return `<path d="M${P(-5.8, -1.2)}Q${P(0, 8.2)} ${P(5.8, -1.2)}Z" fill="${INK}" stroke="${INK}" stroke-width="${f1(1 * k)}" stroke-linejoin="round"/><path d="M${P(-2.8, 2.6)}Q${P(0, 4.6)} ${P(2.8, 2.6)}Q${P(0, 1.2)} ${P(-2.8, 2.6)}Z" fill="#E7776B"/>`;
      case 'open': return `<path d="M${P(-3.8, -.6)}Q${P(0, 6)} ${P(3.8, -.6)}Z" fill="${INK}" stroke="${INK}" stroke-width="${f1(1 * k)}" stroke-linejoin="round"/>`;
      case 'o': return `<ellipse cx="${f1(x)}" cy="${f1(y + 1 * k)}" rx="${f1(2.5 * k)}" ry="${f1(3 * k)}" fill="${INK}"/>`;
      case 'talk': return `<ellipse cx="${f1(x)}" cy="${f1(y + 1 * k)}" rx="${f1(2.7 * k)}" ry="${f1(3 * k)}" fill="${INK}"><animate attributeName="ry" values="${[3, 1.2, 2.6, .9, 2.2, 3].map(v => f1(v * k)).join(';')}" dur="1.1s" repeatCount="indefinite"/></ellipse>`;
      case 'flat': return st(`M${P(-3.4, .8)}H${f1(x + 3.4 * k)}`);
      case 'frown': return st(`M${P(-4, 2.6)}Q${P(0, -1.2)} ${P(4, 2.6)}`);
      case 'hmm': return st(`M${P(-2, 1.4)}Q${P(1.4, .2)} ${P(4.4, 1.8)}`);
      case 'wide': return st(`M${P(-6, -1)}Q${P(0, 5.6)} ${P(6, -1)}`, 2.3);
      default: return st(`M${P(-4.7, -.6)}Q${P(0, 3.9)} ${P(4.7, -.6)}`);
    }
  };
  const blinkA = (attr, open, shut, dur, begin) => `<animate attributeName="${attr}" values="${open};${open};${shut};${open}" keyTimes="0;.93;.965;1" dur="${dur}s" begin="${begin}s" repeatCount="indefinite"/>`;
  function eyes(cx, cy, r, dur, begin, [dx, dy] = [0, 0], glasses = false, dark = false, sc = 1) {
    const k = r / 26, ey = cy - .1 * r + dy * k, rx = f1(2.9 * k * sc), ry = f1(3.8 * k * sc); // sc > 1: the "wow" eyes
    let s = '<g class="look">'; // the engine's glance tweens this group by ±1.2
    for (const d of [-1, 1]) {
      const x = f1(cx + d * .3 * r + dx * k);
      // on a dark dot (the PR's graphite) a soft cream rim keeps the eyes readable at phone size
      if (dark && !glasses) s += `<ellipse cx="${x}" cy="${f1(ey)}" rx="${f1(rx + 1.2 * k)}" ry="${f1(ry + 1.2 * k)}" fill="#FFF3E6" opacity=".42">${blinkA('ry', f1(ry + 1.2 * k), f1(1.2 * k), dur, begin)}</ellipse>`;
      s += `<ellipse cx="${x}" cy="${f1(ey)}" rx="${rx}" ry="${ry}" fill="${INK}">${blinkA('ry', ry, f1(.45 * k), dur, begin)}</ellipse>` +
        `<circle cx="${f1(x + .95 * k)}" cy="${f1(ey - 1.3 * k)}" r="${f1(1.05 * k)}" fill="#fff">${blinkA('opacity', 1, 0, dur, begin)}</circle>`;
    }
    if (glasses) s += `<path d="M${f1(cx - .3 * r - 4.6 * k + dx * k)} ${f1(ey)}a${f1(4.6 * k)} ${f1(4.6 * k)} 0 1 0 ${f1(9.2 * k)} 0a${f1(4.6 * k)} ${f1(4.6 * k)} 0 1 0 ${f1(-9.2 * k)} 0M${f1(cx + .3 * r - 4.6 * k + dx * k)} ${f1(ey)}a${f1(4.6 * k)} ${f1(4.6 * k)} 0 1 0 ${f1(9.2 * k)} 0a${f1(4.6 * k)} ${f1(4.6 * k)} 0 1 0 ${f1(-9.2 * k)} 0M${f1(cx - 3.2 * k + dx * k)} ${f1(ey - .6 * k)}h${f1(6.4 * k)}" fill="none" stroke="${dark ? '#FFF3E6' : INK}" stroke-width="${f1(1.2 * k)}" opacity="${dark ? .7 : .75}"/>`;
    return s + '</g>';
  }
  // the hand dot (body colour + ink 18%): used for every hand, on people and at desks
  const hand = (x, y, c, r = 6) => `<circle cx="${f1(x)}" cy="${f1(y)}" r="${r}" ${FILL(c)}/><circle cx="${f1(x)}" cy="${f1(y)}" r="${r}" fill="${INK}" opacity=".18"/>`;
  // sash: a band across the lower body between two chords of the dot (computed, so it never leaves the circle)
  function band(cx, cy, r, ang, o1, o2, fill) {
    const u = [Math.cos(ang), Math.sin(ang)], n = [-u[1], u[0]], pt = (o, sgn) => { const t = Math.sqrt(r * r - o * o) * sgn; return [cx + n[0] * o + u[0] * t, cy + n[1] * o + u[1] * t]; };
    const [a, b, c, d] = [pt(o1, -1), pt(o1, 1), pt(o2, 1), pt(o2, -1)], F = p => `${f1(p[0])} ${f1(p[1])}`;
    return `<path d="M${F(a)}L${F(b)}A${r} ${r} 0 0 1 ${F(c)}L${F(d)}A${r} ${r} 0 0 1 ${F(a)}Z" fill="${fill}"/>`;
  }
  // the PR's sash: one broad ribbon from the right shoulder to the left hip, steep (58°) so it never reads as a mouth, in
  // three clear stripes (green · a yellow pinstripe · red) so it can't smear into one brown band at 45 px, and a gold medal
  // with a red centre where it meets the hip. Its inner edge stays outside the mouth and the left cheek.
  const SASH = (cx, cy, r) => { const ang = 58 * Math.PI / 180, k = r / 26, i0 = .36 * r; // u runs down-right, n points down-left
    const u = [Math.cos(ang), Math.sin(ang)], n = [-u[1], u[0]], s = [i0, i0 + 5.6 * k, i0 + 7.6 * k, i0 + 13.2 * k];
    const mo = s[1] + 1 * k, t = Math.sqrt(r * r - mo * mo) * .5, mx = cx + n[0] * mo + u[0] * t, my = cy + n[1] * mo + u[1] * t;
    return band(cx, cy, r, ang, s[0], s[1], GREEN) + band(cx, cy, r, ang, s[1], s[2], YELLOW) + band(cx, cy, r, ang, s[2], s[3], RED) +
      `<circle cx="${f1(mx)}" cy="${f1(my)}" r="${f1(5.4 * k)}" fill="${YELLOW}"/><circle cx="${f1(mx)}" cy="${f1(my)}" r="${f1(2.4 * k)}" fill="${RED}"/>`; };
  // brows (emotion only): sad = inner ends up, up = raised arcs (surprise), glad = small high arcs. Above the eyes, ink.
  const BROWS = (m, cx, cy, r, [dx, dy] = [0, 0]) => { if (!m) return ''; const k = r / 26, ey = cy - .1 * r + dy * k;
    return [-1, 1].map(d => { const x = cx + d * .3 * r + dx * k, P = (a, b) => `${f1(x + d * a * k)} ${f1(ey + b * k)}`;
      const p = m === 'sad' ? `M${P(4, -6.4)}L${P(-3.4, -9.6)}` : m === 'up' ? `M${P(-4, -9.6)}Q${P(0, -13.4)} ${P(4, -10.4)}` : `M${P(-3.4, -8.2)}Q${P(0, -10.6)} ${P(3.4, -8.4)}`;
      return `<path d="${p}" stroke="${INK}" stroke-width="${f1(2.2 * k)}" fill="none" stroke-linecap="round"/>`; }).join(''); };
  const HAIR = (cx, cy, r) => `<path d="M${f1(cx - .55 * r)} ${f1(cy - .78 * r)}Q${f1(cx)} ${f1(cy - 1.22 * r)} ${f1(cx + .55 * r)} ${f1(cy - .78 * r)}" fill="none" stroke="#fff" stroke-width="${f1(5.2 * r / 26)}" stroke-linecap="round" opacity=".88"/>`;

  function person(o) {
    const { fill = 'currentColor', dark = false, cx = 32, cy = 81, r = 26, blink = 4.4, begin = 0, hands = 'rest', mouth = 'smile', eye = [0, 0],
      sash = false, hair = false, glasses = false, back = '', front = '', sit = false, ground = true, breathe = true, brow = '', eyeScale = 1 } = o;
    const k = r / 26, rest = [[cx - 1.02 * r, cy + .38 * r], [cx + 1.02 * r, cy + .38 * r]];
    const H = hands === 'rest' ? rest.map(p => [...p, false, '']) : hands.map((h, i) => h ? h : [...rest[i], false, '']);
    const handAt = ([x, y, , anim]) => anim ? `<g>${anim}${hand(x, y, fill, f1(6 * k))}</g>` : hand(x, y, fill, f1(6 * k));
    let body = back + H.filter(h => !h[2]).map(handAt).join('');
    body += `<circle cx="${cx}" cy="${cy}" r="${r}" ${FILL(fill)}/>`;
    body += `<circle cx="${f1(cx - .38 * r)}" cy="${f1(cy - .44 * r)}" r="${f1(.2 * r)}" fill="#fff" opacity=".25"/>`;
    if (sash) body += SASH(cx, cy, r);
    if (hair) body += HAIR(cx, cy, r);
    for (const d of sash ? [1] : [-1, 1]) body += `<circle cx="${f1(cx + d * .56 * r)}" cy="${f1(cy + .18 * r)}" r="${f1(3.9 * k)}" fill="${CHEEK}" opacity=".4"/>`; // the sash covers the left cheek
    body += eyes(cx, cy, r, blink, begin, eye, glasses, dark, eyeScale) + BROWS(brow, cx, cy, r, eye);
    const mo = MOUTHS(mouth, cx + eye[0] * k * .5, cy + .26 * r, r);
    // dark dot: the same mouth, first as a wider cream halo underneath
    body += (dark ? `<g opacity=".5">${mo.replace(/stroke="#1C2621"/g, 'stroke="#FFF3E6"').replace(/fill="#1C2621"/g, 'fill="#FFF3E6"').replace(/stroke-width="([d.]+)"/g, (m, w) => `stroke-width="${f1(+w + 2.2 * k)}"`)}</g>` : '') + mo;
    body += H.filter(h => h[2]).map(handAt).join('') + front;
    const foot = cy + r, bx = f1(cx), by = f1(foot);
    // breathing: a 1.4% squash about the feet; seated = sits 10 lower-down on its seat line and is squashed 7%
    const breath = breathe ? `<animateTransform attributeName="transform" type="scale" values="1 1;1.014 .986;1 1" dur="${f1(blink * .82)}s" begin="${f1(begin)}s" ${SPL} repeatCount="indefinite"/>` : '';
    const inner = `<g transform="translate(${bx} ${by})"><g>${breath}<g transform="translate(${-bx} ${-by})">${body}</g></g></g>`;
    const seat = sit ? `<g transform="translate(${bx} ${f1(foot - 10 * k)}) scale(1.04 .93) translate(${-bx} ${-by})">${inner}</g>` : inner;
    return (ground && !sit ? shadow(cx, foot, f1(22 * k), f1(3.7 * k)) : '') + seat;
  }
  const loopRot = (a, b, cx, cy, dur, begin = 0) => `<animateTransform attributeName="transform" type="rotate" values="${a} ${cx} ${cy};${b} ${cx} ${cy};${a} ${cx} ${cy}" dur="${dur}s" begin="${begin}s" ${SPL} repeatCount="indefinite"/>`;
  const loopMove = (dx, dy, dur, begin = 0) => `<animateTransform attributeName="transform" type="translate" values="0 0;${dx} ${dy};0 0" dur="${dur}s" begin="${begin}s" ${SPL} repeatCount="indefinite"/>`;

  /* ============================================================ SEAT FACES  ids `${mood}${blink}${acc}`
     viewBox -8 -8 16 16, drawn at 12.6 world units (committee tables, chips). The same Pontos dot, r 7.4, in currentColor.
     mood: f happy (smile + cheeks) · s against (frown) · n abstains (flat). blink: a 4.1 s · b 5.3 s. acc: 1 = tiny glasses,
     0/2/3/4 differ only in blink phase and eye spacing (no hair in Pontos). Eyes in <g class="look">. */
  const SFM = { f: 'M-2.2 2.1Q0 3.9 2.2 2.1', s: 'M-1.9 3.3Q0 1.9 1.9 3.3', n: 'M-1.7 2.7H1.7' };
  for (const m of 'fsn') for (const [b, dur] of [['a', 4.1], ['b', 5.3]]) for (let a = 0; a < 5; a++) {
    const ex = [2.2, 2.3, 2.1, 2.4, 2.2][a], beg = (a * .83).toFixed(2);
    let s = `<circle cx="-7.1" cy="2.9" r="1.75" fill="currentColor"/><circle cx="-7.1" cy="2.9" r="1.75" fill="${INK}" opacity=".18"/><circle cx="7.1" cy="2.9" r="1.75" fill="currentColor"/><circle cx="7.1" cy="2.9" r="1.75" fill="${INK}" opacity=".18"/>`;
    s += `<circle r="7.4" fill="currentColor"/><circle cx="-2.8" cy="-3.2" r="1.5" fill="#fff" opacity=".25"/>`;
    if (m === 'f') s += `<circle cx="-4.1" cy="1.3" r="1.15" fill="${CHEEK}" opacity=".45"/><circle cx="4.1" cy="1.3" r="1.15" fill="${CHEEK}" opacity=".45"/>`;
    s += `<g class="look">` + [-1, 1].map(d => `<ellipse cx="${d * ex}" cy="-.8" rx=".85" ry="1.12" fill="${INK}">${blinkA('ry', 1.12, .15, dur, beg)}</ellipse>`).join('') + `</g>`;
    if (a === 1) s += `<path d="M${-ex - 1.5} -.8a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0 -3 0M${ex - 1.5} -.8a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0 -3 0M-.7 -1h1.4" fill="none" stroke="${INK}" stroke-width=".45" opacity=".8"/>`;
    s += `<path d="${SFM[m]}" stroke="${INK}" stroke-width=".7" fill="none" stroke-linecap="round"/>`;
    sym(`${m}${b}${a}`, '-8 -8 16 16', s);
  }

  /* ============================================================ HEMICYCLE DOTS  (the site's home-page look, plain dots)
     viewBox -10 -10 20 20, drawn at 20×20 world units centred on the seat; r 5.625 = 0.375 × the row step.
     dot-f / dot-s: the full dot; dot-n (abstains): a smaller dot. The second circle has NO fill attributes, so it inherits
     `fill` and `fill-opacity` from the <use>: the engine sets fill = vote colour and tweens fill-opacity 0→1. */
  const DOT = r => `<circle r="${r}" fill="currentColor" fill-opacity="1"/><circle r="${r}"/>`;
  sym('dot-f', '-10 -10 20 20', DOT(5.625)); sym('dot-s', '-10 -10 20 20', DOT(5.625)); sym('dot-n', '-10 -10 20 20', DOT(4.2));

  /* ============================================================ CHARACTERS  viewBox 0 0 64 112 (4:7, drawn 40×70 world)
     The dot: centre (32,81), r 26 → top of head y 55, feet y 107. Eyes y 78.4, mouth y 87.8.
     Hands at rest: (5.5, 90.9) and (58.5, 90.9). Badges/bubbles go above y 55 (≈ 32.5 world units above the feet at 70 tall). */
  const CH = '0 0 64 112', C0 = 32, CY = 81, R = 26;
  // the two referees are neutral (never near a party or a vote colour): PR warm graphite, PAR warm stone grey
  const PRC = '#46423E', PARC = '#857B72', CIT = 'var(--dot, #C3BAA8)';
  const HP = { // named hand positions [x, y, inFront, smil]
    wave: [60.6, 62.8, false, loopRot(-8, 10, C0, CY, 1.2)],
    up: [61.4, 66.6, false, ''],
    cheerL: [4.6, 61, false, loopMove(0, -3.4, .8)], cheerR: [59.4, 61, false, loopMove(0, -3.4, .8, .4)],
    point: [67, 76.6, true, ''],
    chin: [44.6, 96.4, true, ''],
    talk: [60.2, 74, false, loopMove(1.2, -3, .9)],
    holdL: [23.6, 99.4, true, ''], holdR: [40.4, 99.4, true, ''],
    voteL: [18.6, 99, true, ''], voteR: [45.4, 99, true, ''],
    caseL: [7.4, 91.6, true, ''], bellR: [59.6, 91, true, ''],
    sadL: [10.4, 101, false, ''], sadR: [53.6, 101, false, ''], // hanging low and in
    wowL: [9.6, 80.6, true, ''], wowR: [54.4, 80.6, true, ''], // at the cheeks
    clapL: [26.8, 101.4, true, loopMove(3.2, -.6, .46)], clapR: [37.2, 101.4, true, loopMove(-3.2, -.6, .46)], // touching on the beat
    vouchR: [39, 98, true, ''] }; // the right hand on the chest: «sob compromisso de honra»
  const FOLDED = `<g transform="rotate(-6 32 99)"><rect x="24.6" y="93.6" width="14.8" height="10.4" rx="2.4" fill="#fff"/><rect x="24.6" y="98.8" width="14.8" height="5.2" rx="2" fill="${INK}" opacity=".08"/><circle cx="35.6" cy="97" r="1.6" fill="#9A78B8"/></g>`;
  const CARD = `<g transform="rotate(-4 32 98)"><rect x="19.6" y="90.4" width="24.8" height="15.6" rx="2.6" fill="#fff"/><circle cx="25.4" cy="98.2" r="2.4" fill="#9A78B8"/><path d="M33.6 95.4l5 5.6M38.6 95.4l-5 5.6" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/></g>`;
  const CASE = `<path d="M3.6 93.4a3.8 3.8 0 0 1 7.6 0" fill="none" stroke="#4A3A2E" stroke-width="1.8"/><rect x="-1.6" y="93.4" width="18" height="13" rx="3.4" fill="#5A4636"/><rect x="-1.6" y="98.6" width="18" height="2" fill="${INK}" opacity=".2"/><circle cx="7.4" cy="99.6" r="1.4" fill="#D9A93A"/>`;
  const SMALLBELL = (x, y) => `<path d="M${x - 5} ${y + 6}a5 5.6 0 0 1 10 0v.8h1.2v2h-12.4v-2h1.2z" fill="#E1B23E"/><path d="M${x + 1} ${y + 1.2}a5 5.6 0 0 1 4 4.8v.8h-2v-.8a5 5.6 0 0 0 -2 -4.8z" ${SH}/><circle cx="${x}" cy="${y + 10.4}" r="1.3" fill="#C9971F"/>`;
  const ch = (id, o) => sym(id, CH, person(o));
  const H2 = (a, b) => [a ? HP[a] : null, b ? HP[b] : null];
  // President of the Republic: neutral graphite + sash + white hair arc. Never party coloured, never near one.
  ch('char-pr', { fill: PRC, dark: true, sash: true, hair: true, blink: 5.1 });
  ch('char-pr-wave', { fill: PRC, dark: true, sash: true, hair: true, blink: 5.1, hands: H2(null, 'wave'), mouth: 'grin' });
  // the PM: the party dot (the engine adds the PM pill). Set style="color:…" on the <use>.
  ch('char-pm', { blink: 4.7, begin: .6, mouth: 'wide' });
  ch('char-pm-wave', { blink: 4.7, begin: .6, hands: H2(null, 'wave'), mouth: 'grin' });
  ch('char-pm-sit', { blink: 4.7, begin: .6, mouth: 'wide', sit: true });
  ch('char-pm-point', { blink: 4.7, begin: .6, hands: H2(null, 'point'), eye: [2, 0], mouth: 'open' });
  // the citizen ("you"): warm grey; recolour with style="--dot:#…"
  ch('char-cit', { fill: CIT, blink: 3.9, begin: .3 });
  ch('char-cit-vote', { fill: CIT, blink: 3.9, begin: .3, hands: H2('voteL', 'voteR'), eye: [0, 2.2], mouth: 'hmm', back: '', front: '' });
  ch('char-cit-think', { fill: CIT, blink: 3.9, begin: .3, hands: H2(null, 'chin'), eye: [-1.6, -2.6], mouth: 'hmm' });
  ch('char-cit-cheer', { fill: CIT, blink: 3.9, begin: .3, hands: H2('cheerL', 'cheerR'), mouth: 'grin' });
  ch('char-cit-fold', { fill: CIT, blink: 3.9, begin: .3, hands: H2('holdL', 'holdR'), mouth: 'smile' });
  ch('char-cit-drop', { fill: CIT, blink: 3.9, begin: .3, hands: H2(null, 'up'), eye: [1.8, -1.4], mouth: 'open' }); // the moment the ballot goes in
  ch('char-cit-vouch', { fill: CIT, blink: 3.9, begin: .3, hands: H2(null, 'vouchR'), mouth: 'smile' }); // a hand on the chest: "I swear it"
  // ministers: party dot; char-min carries the portfolio (the minister's prop)
  ch('char-min', { blink: 5, begin: 1.1, hands: H2('caseL', null), back: '', front: '' });
  ch('char-min-b', { blink: 4.5, begin: 2.2, mouth: 'wide' });
  ch('char-min-sit', { blink: 5, begin: 1.1, sit: true });
  ch('char-min-b-sit', { blink: 4.5, begin: 2.2, mouth: 'wide', sit: true });
  // party leaders: party dot, two temperaments
  ch('char-leader', { blink: 4.9, begin: 1.7 });
  ch('char-leader-b', { blink: 4.1, begin: .9, mouth: 'wide' });
  ch('char-leader-point', { blink: 4.9, begin: 1.7, hands: H2(null, 'point'), eye: [2, 0], mouth: 'open' });
  ch('char-leader-b-talk', { blink: 4.1, begin: .9, hands: H2(null, 'talk'), mouth: 'talk' });
  /* REACTIONS. char-p = the plain party person (a deputy, a leader in a crowd; color = party colour); char-cit = "you".
     Same box, same dot, same feet; only eyes, brows, mouth and hand dots change, so a part can swap the href mid-scene:
     -sad   hands hang low and in, eyes down, brows tilted up in the middle, frown      (lost a seat, the Government falls)
     -wow   hands up at the cheeks (in front), big eyes, raised brows, "o"               (surprise: "com mais um lugar já entrava")
     -clap  hands together in front of the chest, clapping on a .46 s loop, grin        (applause, a result they like)
     -look  eyes hard right and a little up, glad brows, smile; mirror (scale(-1 1)) to look left (everyone turns to the new PM) */
  const REACT = {
    sad: { hands: H2('sadL', 'sadR'), eye: [0, 2.2], brow: 'sad', mouth: 'frown' },
    wow: { hands: H2('wowL', 'wowR'), eye: [0, -.6], eyeScale: 1.28, brow: 'up', mouth: 'o' },
    clap: { hands: H2('clapL', 'clapR'), brow: 'glad', mouth: 'grin' },
    look: { eye: [3.4, -1], brow: 'glad', mouth: 'smile' } };
  const PBASE = { blink: 4.3, begin: .5 }, CBASE = { fill: CIT, blink: 3.9, begin: .3 };
  ch('char-p', PBASE);
  for (const [m, o] of Object.entries(REACT)) { ch('char-p-' + m, { ...PBASE, ...o }); if (m !== 'look') ch('char-cit-' + m, { ...CBASE, ...o }); }
  // the President of the Assembleia standing (head-par uses it): warm stone-grey dot, the Mesa bell in hand
  ch('char-par-head', { fill: PARC, blink: 5.4, begin: 1.4, glasses: true, hands: H2(null, 'bellR') });
  // voters in the queue: three warm neutrals (never party colours), each idle and "holding the folded ballot"
  const VOTERS = { a: { fill: 'var(--dot, #CDBBA3)', blink: 4.4, begin: .2, glasses: true }, b: { fill: 'var(--dot, #B5ADA5)', blink: 5.1, begin: 1.3, mouth: 'wide' }, c: { fill: 'var(--dot, #D2B2A4)', blink: 3.7, begin: 2.1 } };
  for (const [v, o] of Object.entries(VOTERS)) { ch('char-voter-' + v, o); ch('char-voter-' + v + '-hold', { ...o, hands: H2('holdL', 'holdR') }); ch('char-voter-' + v + '-vouch', { ...o, hands: H2(null, 'vouchR') }); }
  // props held in front of the hands are spliced in after the body (front hands are drawn last, so re-add them over the prop)
  const after = (id, extra) => { const i = out.findIndex(s => s.includes(`id="${id}"`)); out[i] = out[i].replace(/<\/symbol>$/, extra + '</symbol>'); };
  const reHands = (c, ...ps) => ps.map(p => hand(p[0], p[1], c)).join('');
  // the prop sits in the breathing group's coordinates: close enough (1.4%) that a static prop reads as held
  after('char-cit-vote', CARD + reHands(CIT, HP.voteL, HP.voteR));
  after('char-cit-fold', FOLDED + reHands(CIT, HP.holdL, HP.holdR));
  for (const [v, o] of Object.entries(VOTERS)) after('char-voter-' + v + '-hold', FOLDED + reHands(o.fill, HP.holdL, HP.holdR));
  after('char-min', CASE + reHands('currentColor', HP.caseL));
  after('char-par-head', SMALLBELL(59.6, 92) + reHands(PARC, HP.bellR));

  /* desk scenes, viewBox 0 0 100 96: a dot seated behind a desk. Dot centre (50,42) r 26 → top of head y 16.
     Desk top surface y 61–67, front panel to y 92. Hands rest on the desk top (y ≈ 62). */
  const deskFront = (wood = '#B98553') => shadow(50, 93, 46, 2.6) +
    `<rect x="5" y="63" width="90" height="29.4" rx="6" fill="${wood}"/><rect x="34" y="71" width="32" height="15" rx="5" fill="${INK}" opacity=".1"/>` +
    `<rect x="1" y="59.6" width="98" height="7" rx="3.5" fill="#D4A16E"/>`;
  const sitter = o => person({ cx: 50, cy: 42, ground: false, ...o });
  const BELL = (x, y) => `<path d="M${x - 6.4} ${y}a6.4 6.8 0 0 1 12.8 0v1.4h1.6v2.4h-16v-2.4h1.6z" fill="#E1B23E"/><path d="M${x + 1} ${y - 6.2}a6.2 6.8 0 0 1 5.4 6.2v1.4h-2.4v-1.4a6.2 6.8 0 0 0 -3 -6.2z" ${SH}/><circle cx="${x}" cy="${y - 7.8}" r="1.9" fill="#C9971F"/>`;
  const PAPER = (x, y, r = -4) => `<g transform="rotate(${r} ${x} ${y})"><rect x="${x - 10}" y="${y - 3.4}" width="20" height="6" rx="1.6" fill="#fff"/><rect x="${x - 6}" y="${y - 1.2}" width="10" height="1.4" rx=".7" fill="#C9D1CC"/></g>`;
  sym('char-par', '0 0 100 96', sitter({ fill: PARC, blink: 5.4, begin: 1.4, glasses: true }) + deskFront() + BELL(19, 57.6) + PAPER(74, 59.4) +
    hand(38, 62, PARC) + hand(62, 62, PARC));
  sym('char-par-bell', '0 0 100 96', sitter({ fill: PARC, blink: 5.4, begin: 1.4, glasses: true, mouth: 'open', eye: [1.6, -1] }) + deskFront() + PAPER(30, 59.4, 3) +
    `<g>${loopRot(-16, 16, 82, 26, .5)}${BELL(82, 41)}${hand(82, 28, PARC)}</g>` +
    `<path d="M94 22l4-3M95.6 30h5M70 22l-4-3" stroke="#C9971F" stroke-width="1.8" stroke-linecap="round"><animate attributeName="opacity" values="1;0;1" dur=".5s" repeatCount="indefinite"/></path>` +
    hand(38, 62, PARC));
  // the President signs: graphite dot, sash, the paper on the desk, the pen hand scribbling
  sym('char-pr-desk', '0 0 100 96', sitter({ fill: PRC, dark: true, sash: true, hair: true, blink: 5.1, eye: [1, 2.6], mouth: 'smile' }) + deskFront('#A9764A') +
    `<g transform="rotate(-3 54 61)"><rect x="38" y="57.4" width="30" height="7.6" rx="1.8" fill="#fff"/><rect x="42" y="59.6" width="16" height="1.4" rx=".7" fill="#C9D1CC"/></g>` +
    `<g>${`<animateTransform attributeName="transform" type="translate" values="0 0;5 -.4;1.5 .2;6 -.3;0 0" dur="1.4s" repeatCount="indefinite"/>`}` +
    `<path d="M58 61.6L62.4 50" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>${hand(60.4, 58, PRC)}</g>` + hand(32, 62, PRC));

  /* ============================================================ BUILDINGS (soft rounded blocks, 2 tones, dot windows) */
  const STONE = '#F3ECDF', STONE2 = '#E4D9C6', GLASS = '#C3CFD7', WOOD = '#D4A16E', WOOD2 = '#B98553';
  const rr = (x, y, w, h, rx, fill, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" ${fill.startsWith('fill') || fill.startsWith('style') ? fill : `fill="${fill}"`}${extra}/>`;
  const dotWin = (x, y, r = 6.5, c = GLASS) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
  // a rounded triangle: a filled path plus a same-colour round-join stroke (rounds the corners, reads as no outline)
  const softTri = (d, c, w = 10) => `<path d="${d}" fill="${c}" stroke="${c}" stroke-width="${w}" stroke-linejoin="round"/>`;

  // São Bento · viewBox 0 0 320 240. Door opening x 148–172, y 160–192 (arched); leaves at (148,160) and (160,160), each 12×32.
  // Flag pole top (160,6). Wings, a columned portico with a pediment, three steps. Stone #F3ECDF / #E4D9C6.
  let ar = shadow(160, 230, 156, 6, .08);
  ar += rr(8, 104, 304, 104, 18, STONE) + rr(8, 104, 304, 12, 6, STONE2);
  for (const x of [26, 48, 70, 250, 272, 294]) ar += dotWin(x, 140) + dotWin(x, 176);
  ar += softTri('M84 90L160 50L236 90Z', STONE2) + `<circle cx="160" cy="74" r="7.5" fill="${STONE}"/>`;
  ar += rr(78, 88, 164, 12, 6, STONE) + rr(84, 96, 152, 104, 12, STONE2);
  for (const x of [98, 119, 140, 180, 201, 222]) ar += rr(x - 5.5, 104, 11, 92, 5.5, STONE);
  ar += `<path d="M148 192V172a12 12 0 0 1 24 0V192Z" fill="${INK}" opacity=".5"/>`; // the opening behind the leaves
  [[72, 194], [58, 202], [44, 210], [30, 218]].forEach(([x, y], i) => ar += rr(x, y, 320 - 2 * x, 10, 5, i % 2 ? STONE : STONE2) + rr(x + 4, y + 7, 312 - 2 * x, 3, 1.5, `fill="${INK}" opacity=".06"`)); // four steps across the front
  ar += `<use href="#prop-flag-pt" x="158.8" y="16.4" width="24" height="33.6"/>`;
  sym('bld-ar', '0 0 320 240', ar);
  const leaf = right => `<path d="${right ? 'M0 32V0A12 12 0 0 1 12 12V32Z' : 'M0 32V12A12 12 0 0 1 12 0V32Z'}" fill="${WOOD2}"/>` +
    rr(right ? 2.4 : 2.6, 14, 7, 15, 2.4, `fill="${INK}" opacity=".14"`) + `<circle cx="${right ? 2 : 10}" cy="21.4" r="1" fill="#E1B23E"/>`;
  sym('bld-ar-door-l', '0 0 12 32', leaf(false)); sym('bld-ar-door-r', '0 0 12 32', leaf(true));

  // Belém · viewBox 0 0 320 200. Main door x 146–174, y 146–190 (arched). Flag pole top (160,14). Stone pink #EED3C9 / #E5BEB2.
  const PINK = '#EED3C9', PINK2 = '#E5BEB2';
  let be = shadow(160, 192, 158, 6, .08);
  be += rr(10, 82, 300, 108, 18, PINK) + rr(10, 82, 300, 10, 5, PINK2);
  for (const x of [34, 60, 86, 234, 260, 286]) be += dotWin(x, 118) + dotWin(x, 158);
  be += rr(112, 48, 96, 142, 22, PINK2) + dotWin(160, 86, 11) + dotWin(134, 124, 6.5) + dotWin(186, 124, 6.5);
  be += `<path d="M146 190V160a14 14 0 0 1 28 0V190Z" fill="#7D9C8B"/><path d="M160 150v40" stroke="${INK}" stroke-width="1.2" opacity=".18"/>`;
  be += `<use href="#prop-shrub" x="6" y="164" width="32" height="25.6"/><use href="#prop-shrub" x="282" y="164" width="32" height="25.6"/>`; // round shrubs either side
  be += `<use href="#prop-flag-pt" x="158.8" y="14" width="24" height="33.6"/>`;
  sym('bld-belem', '0 0 320 200', be);

  // the press · viewBox 0 0 200 170. Flywheel bld-press-wheel (viewBox -30 -30 60 60) centred at (34,100); rollers
  // bld-press-roller (viewBox -12 -12 24 24) centred at (80,96) and (106,96) (where 3-lei puts them); paper comes out of the slot at (122–176, 136) onto the tray.
  const P1 = '#6F8792', P2 = '#4F6570';
  let pr = shadow(100, 164, 94, 5, .12);
  pr += rr(138, 14, 16, 40, 8, P2);
  pr += `<g fill="#fff">` + [[146, 2.4, 0], [150, 2.9, 1.1]].map(([x, d, b]) => `<circle cx="${x}" cy="8" r="4" opacity=".9"><animate attributeName="cy" values="10;-22" dur="${d}s" begin="${b}s" repeatCount="indefinite"/><animate attributeName="r" values="4;11" dur="${d}s" begin="${b}s" repeatCount="indefinite"/><animate attributeName="opacity" values=".9;0" dur="${d}s" begin="${b}s" repeatCount="indefinite"/></circle>`).join('') + `</g>`;
  pr += rr(56, 30, 66, 12, 4, '#fff') + rr(56, 37, 66, 5, 2.5, `fill="${INK}" opacity=".08"`);
  pr += rr(40, 40, 104, 26, 13, P2);
  pr += rr(30, 58, 124, 92, 18, P1);
  pr += rr(60, 74, 66, 44, 14, P2) + rr(60, 92.6, 66, 6.8, 2, '#fff'); // the window the rollers sit in, with the paper running between them
  pr += `<circle cx="142" cy="72" r="3.6" fill="${YELLOW}"><animate attributeName="opacity" values="1;.25;1" dur="1s" repeatCount="indefinite"/></circle>`;
  pr += rr(118, 131, 60, 9, 4.5, P2) + rr(124, 140, 64, 8, 4, '#A9BAC2');
  pr += rr(40, 146, 22, 14, 5, P2) + rr(122, 146, 22, 14, 5, P2);
  sym('bld-press', '0 0 200 170', pr);
  sym('bld-press-wheel', '-30 -30 60 60', `<circle r="24" fill="none" stroke="${P2}" stroke-width="6"/><path d="M0 -22V22M-22 0H22" stroke="${P2}" stroke-width="4" stroke-linecap="round"/><circle r="7" fill="${YELLOW}"/><circle cx="-2" cy="-2" r="2" fill="#fff" opacity=".35"/>`);
  sym('bld-press-roller', '-12 -12 24 24', `<circle r="11" fill="#DCE3E6"/><circle r="3.4" fill="${P2}"/><circle cy="-7.2" r="1.7" fill="${P2}" opacity=".5"/><circle cy="7.2" r="1.7" fill="${P2}" opacity=".5"/>`);

  /* ============================================================ CONSELHO DE MINISTROS · viewBox 0 0 400 300, drawn 1:1 in world units
     A cut-away room (rounded box): back wall y 0–200 with a dado band y 150–200, floor y 200–300 with a rug, the plaque, a clock
     (left), the flag on its stand (left corner), a window (right), five high-backed chairs and the long table in front.
     Sandwich: bld-conselho-back → the seated people → bld-conselho-front (the table). bld-conselho = both, for empty shots.
     Anchors (symbol units = world units at 400×300):
       plaque  x 112–288, y 16–44: engine text "CONSELHO DE MINISTROS" at (200, 34.6), font 11, weight 800, tracking 1
       seats   x 96, 148, 200 (the PM's, taller chair), 252, 304; a char-*-sit at 70 tall goes at ART.attrs(id, x, 209.4, 70):
               seat line y 200 (just behind the table top), mouth ≈ 188.8, head top ≈ 169.8; icons/badges above y 160
       table   top surface y 196–210 (back edge 196), front x 26–374; apron to y 240, legs to y 286
       window  x 312–376, y 44–128 (prop-window) · clock centre (54, 70) r 18 · flag pole foot (12.2, 196) */
  const CW = '#F3ECDF', CW2 = '#E7DCC8', CFL = '#E6D6BC', CHAIR = '#3A6B59';
  const CSEATS = [96, 148, 200, 252, 304];
  let cb = rr(0, 0, 400, 300, 18, CW) + `<rect x="0" y="150" width="400" height="50" fill="${CW2}"/>` + `<rect x="0" y="146" width="400" height="6" rx="3" fill="#FBF7EF"/>`;
  cb += `<path d="M0 200h400v82a18 18 0 0 1 -18 18H18a18 18 0 0 1 -18 -18z" fill="${CFL}"/>` + `<rect x="0" y="198" width="400" height="5" fill="#D3C5AD"/>`;
  cb += rr(112, 19, 176, 28, 8, `fill="${INK}" opacity=".08"`) + rr(112, 16, 176, 28, 8, '#FBF7EF'); // the plaque (engine text on it)
  cb += `<use href="#prop-window" x="312" y="44" width="64" height="84"/><use href="#prop-clock" x="36" y="52" width="36" height="36"/>`;
  cb += rr(4, 192, 17, 8, 4, WOOD2) + `<use href="#prop-flag-pt" x="10" y="140" width="40" height="56"/>`;
  CSEATS.forEach(x => { const top = x === 200 ? 136 : 148; cb += rr(x - 18, top, 36, 210 - top, 15, CHAIR) + rr(x - 13, top + 4, 26, 8, 4, `fill="#fff" opacity=".12"`); });
  let cf = shadow(200, 288, 168, 4.6, .12) + rr(48, 232, 12, 54, 6, WOOD2) + rr(340, 232, 12, 54, 6, WOOD2);
  cf += rr(34, 204, 332, 36, 11, WOOD2) + rr(60, 214, 280, 16, 8, `fill="${INK}" opacity=".08"`) + rr(26, 196, 348, 14, 7, WOOD);
  CSEATS.forEach((x, i) => cf += `<rect x="${x - 9}" y="197.6" width="18" height="4.4" rx="1.6" fill="#fff" transform="rotate(${[-4, 3, 0, -3, 4][i]} ${x} 199.8)"/>`); // a paper at every seat
  for (const x of [122, 278]) cf += rr(x - 2.6, 188.6, 5.2, 9, 2, '#CFE3F2') + rr(x - 2.6, 193.4, 5.2, 4.2, 1.6, '#B5D2E8'); // two water glasses between seats
  sym('bld-conselho-back', '0 0 400 300', cb); sym('bld-conselho-front', '0 0 400 300', cf); sym('bld-conselho', '0 0 400 300', cb + cf);

  /* ============================================================ POLLING STATION (assembleia de voto) · viewBox 0 0 760 360, 1:1 world units
     A school room's back wall for Part 1, scaled to the Pontos dot (32.5 tall): the dado is two dots high, the door four.
     The floor line is the symbol's bottom (y 360): ART.attrs('bld-polling', cx, floorY, 360). The wall runs up past the top
     (to y −300, overflow) so a tall phone never sees its edge; the sides are soft room corners.
     Anchors: banner cloth x 270–490, y 168–202: engine text "ASSEMBLEIA DE VOTO" at (380, 190.5), font 12, white, weight 800, tracking 1.4
              window (prop-window) x 556–644, y 156–272 · notice board x 132–240, y 196–268 · door x 28–102, y 236–360
              dado (sage) y 300–360, its rail top y 294 · pendant lamps at x 200 and 600, shade bottom y 96 (they sway)
              free wall for a clock: around (330, 120) · booth / urn floor spots: anywhere on y 360 between x 260 and 520 */
  const PW = '#F7EEDB', PW2 = '#EFE2C6', DADO = '#DCE5D8', DADO2 = '#C9D6C6';
  let pl = `<rect x="0" y="-300" width="760" height="660" fill="${PW}"/><rect x="0" y="104" width="760" height="7" rx="3.5" fill="${PW2}"/>`; // wall + picture rail
  pl += `<rect x="0" y="-300" width="22" height="660" fill="${INK}" opacity=".04"/><rect x="738" y="-300" width="22" height="660" fill="${INK}" opacity=".04"/>`; // room corners
  pl += `<rect x="0" y="300" width="760" height="60" fill="${DADO}"/>`;
  for (let x = 34; x < 740; x += 76) pl += rr(x, 308, 60, 38, 7, DADO2);
  pl += rr(0, 294, 760, 9, 4.5, '#EEF3EC') + `<rect x="0" y="302" width="760" height="3" fill="${INK}" opacity=".06"/>` + `<rect x="0" y="352" width="760" height="8" fill="${DADO2}"/>`;
  // door (the queue comes in here): wood, a round window, a brass knob; it stands on the floor in front of the dado
  pl += rr(22, 230, 86, 132, 12, WOOD) + rr(28, 236, 74, 124, 9, WOOD2) + dotWin(65, 264, 10, '#CFE3F2') + rr(38, 290, 54, 54, 7, `fill="${INK}" opacity=".08"`) + `<circle cx="91" cy="306" r="3.2" fill="#E1B23E"/>`;
  // notice board (the voters' lists): cork in a wooden frame, three pinned sheets
  pl += rr(132, 196, 108, 72, 9, WOOD2) + rr(138, 202, 96, 60, 6, '#E8CFA3');
  [[148, 208, 28, 36, -3, RED], [184, 206, 28, 42, 2, YELLOW], [218, 214, 11, 20, -4, GREEN]].forEach(([x, y, w, h, a, pin]) => {
    pl += `<g transform="rotate(${a} ${x + w / 2} ${y})">` + rr(x, y, w, h, 2.4, '#fff');
    for (let ly = y + 9; ly < y + h - 4; ly += 6) pl += rr(x + 5, ly, Math.max(1.5, w - 10 - (ly % 4) * 1.6), 2, 1, '#D9DDD8');
    pl += `<circle cx="${x + w / 2}" cy="${y + 3}" r="2.4" fill="${pin}"/></g>`; });
  // the banner area (green cloth on two cords from a hook rail)
  pl += `<path d="M282 170L300 146M478 170L460 146" stroke="#7E5336" stroke-width="2" stroke-linecap="round"/>` + rr(292, 142, 176, 6, 3, WOOD2);
  pl += rr(270, 168, 220, 34, 10, GREEN) + rr(270, 195, 220, 7, 3.5, `fill="${INK}" opacity=".14"`) + `<circle cx="279" cy="172" r="2.2" fill="#D9A93A"/><circle cx="481" cy="172" r="2.2" fill="#D9A93A"/>`;
  // the window (a cloud drifts across it) with a radiator under it on the dado
  pl += `<use href="#prop-window" x="556" y="156" width="88" height="115.5"/>` + rr(566, 312, 68, 32, 8, '#FBF7EF');
  for (let x = 576; x < 628; x += 11) pl += rr(x, 316, 5, 24, 2.5, `fill="${INK}" opacity=".07"`);
  // two pendant lamps, swaying slowly out of phase (ambient life for the waits)
  [[200, 0], [600, 1.7]].forEach(([x, b]) => pl += `<g>${loopRot(-1.1, 1.1, x, -300, 5.6, b)}<path d="M${x} -300V80" stroke="#8B958E" stroke-width="2"/>` +
    `<path d="M${x - 24} 96a24 20 0 0 1 48 0z" fill="${GREEN}"/><path d="M${x - 24} 96a24 20 0 0 1 12 -17.4" fill="#fff" opacity=".18"/><ellipse cx="${x}" cy="97" rx="10" ry="4.6" fill="${YELLOW}"/></g>`);
  sym('bld-polling', '0 0 760 360', pl);

  /* ============================================================ GREENERY: round shrubs and hedges (no slabs), two greens + a highlight
     prop-shrub viewBox 0 0 40 32 (ground y 31) · prop-hedge viewBox 0 0 120 36 (ground y 33): a row of five soft puffs. */
  const puffs = (cs, base, c) => cs.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`).join('') + base(c);
  const shrubC = [[11, 21, 9], [20, 15, 11.5], [29, 21, 9]], shrubB = c => rr(3, 19, 34, 12, 6, c);
  const shrub = puffs(shrubC, shrubB, '#6E9E7A') + `<g transform="translate(0 -2.6)">${puffs(shrubC, shrubB, '#86B592')}</g>` + `<circle cx="15.6" cy="8" r="2.8" fill="#fff" opacity=".25"/>`;
  sym('prop-shrub', '0 0 40 32', shadow(20, 31, 18, 2.2) + `<g>${loopRot(-1.2, 1.2, 20, 31, 5)}${shrub}</g>`);
  const hedgeC = [[14, 18, 12.5], [37, 15.5, 13.5], [60, 17, 13], [83, 15, 13.5], [106, 18, 12.5]], hedgeB = c => rr(2, 17, 116, 16, 8, c);
  sym('prop-hedge', '0 0 120 36', shadow(60, 33.2, 60, 2.6) + puffs(hedgeC, hedgeB, '#6E9E7A') + `<g transform="translate(0 -3)">${puffs(hedgeC, hedgeB, '#86B592')}</g>` +
    hedgeC.map(([x, y, r]) => `<circle cx="${f1(x - .38 * r)}" cy="${f1(y - 3 - .42 * r)}" r="${f1(.2 * r)}" fill="#fff" opacity=".25"/>`).join(''));

  /* ============================================================ PROPS */
  // flag: viewBox 0 0 40 56, pole x 2.2 (bottom 56), cloth 3.2–37.2 × 4–26, green hoist 2/5, the sphere is a yellow ring on the seam.
  // The cloth waves (SMIL path frames); a same-colour round-join stroke softens its corners. Always #046A38 / #DA291C.
  const FX0 = 3.2, FX1 = 37.2, SEAM = 3.2 + 34 * .4, N = 10, PH = 6;
  const wy = (x, k) => 1.7 * Math.sin((x - FX0) / 34 * Math.PI * 1.6 - k / PH * Math.PI * 2) * ((x - FX0) / 34 + .15);
  const strip = (a, b, k) => { const xs = [...Array(N + 1)].map((_, i) => a + (b - a) * i / N);
    return 'M' + xs.map(x => `${x.toFixed(2)} ${(4 + wy(x, k)).toFixed(2)}`).join('L') + 'L' + xs.reverse().map(x => `${x.toFixed(2)} ${(26 + wy(x, k)).toFixed(2)}`).join('L') + 'Z'; };
  const frames = (a, b) => [...Array(PH + 1)].map((_, k) => strip(a, b, k % PH)).join(';');
  const seamY = [...Array(PH + 1)].map((_, k) => `0 ${wy(SEAM, k % PH).toFixed(2)}`).join(';');
  const cloth = (a, b, c) => `<path d="${strip(a, b, 0)}" fill="${c}" stroke="${c}" stroke-width="2" stroke-linejoin="round"><animate attributeName="d" values="${frames(a, b)}" dur="1.8s" repeatCount="indefinite"/></path>`;
  sym('prop-flag-pt', '0 0 40 56', `<path d="M2.2 3.4V55" stroke="#5B6770" stroke-width="2" stroke-linecap="round"/><circle cx="2.2" cy="2.6" r="2" fill="#D9A93A"/>` +
    cloth(SEAM - .3, FX1 - 1, RED) + cloth(FX0 + 1, SEAM, GREEN) +
    `<g><animateTransform attributeName="transform" type="translate" values="${seamY}" dur="1.8s" repeatCount="indefinite"/><circle cx="${SEAM}" cy="15" r="4.4" fill="none" stroke="${YELLOW}" stroke-width="1.9"/><circle cx="${SEAM}" cy="15" r="1.9" fill="#fff"/></g>`);

  // booth: viewBox 0 0 120 150. prop-booth-back (screen) → the citizen → prop-booth-front (side wings + the ledge). Feet on y 146.
  // Sized for a Pontos dot (52 tall here): the citizen's dot spans y ≈ 94–146, eyes ≈ 123. The writing ledge is on the RIGHT,
  // top y 126, x 76–108: the right hand rests on it (≈ 86, 130). (The old table top at y 96 is gone: it hid the whole dot.)
  const back = rr(14, 40, 92, 106, 12, '#D6DFD9') + rr(10, 32, 100, 14, 7, GREEN) + `<circle cx="60" cy="39" r="3" fill="#fff"/>` + rr(14, 46, 92, 4, 2, `fill="${INK}" opacity=".08"`);
  const front = shadow(60, 146, 56, 3) + rr(2, 42, 14, 104, 7, '#BFCEC5') + rr(104, 42, 14, 104, 7, '#BFCEC5') +
    rr(84, 130, 6, 16, 3, WOOD2) + rr(74, 124, 36, 7, 3.5, WOOD) + `<path d="M90 123.4l12-1.4" stroke="#F2C230" stroke-width="2.2" stroke-linecap="round"/>`;
  sym('prop-booth-back', '0 0 120 150', back); sym('prop-booth-front', '0 0 120 150', front); sym('prop-booth', '0 0 120 150', back + front);
  // urn: viewBox 0 0 100 96. prop-urn-back → falling ballots → prop-urn-front (translucent glass). Slot x 34–66 at y 19.5.
  const uback = shadow(50, 92, 44, 3.2) + rr(10, 22, 80, 68, 14, '#D3E2EE');
  const ufront = rr(10, 22, 80, 68, 14, `fill="#EEF4FA" opacity=".55"`) + rr(17, 34, 6, 40, 3, `fill="#fff" opacity=".8"`) +
    rr(36, 50, 28, 16, 5, '#fff') + `<circle cx="50" cy="58" r="3.4" fill="${GREEN}"/>` +
    rr(6, 13, 88, 13, 6.5, '#5E6A73') + rr(34, 17.5, 32, 4, 2, '#2C3439');
  sym('prop-urn-back', '0 0 100 96', uback); sym('prop-urn-front', '0 0 100 96', ufront); sym('prop-urn', '0 0 100 96', uback + ufront);
  // ballot: viewBox 0 0 60 84. Row k (0–4) centred at y 22+13k: party dot at x 12, name bar 19–40, box 44–52 (centre x 48).
  let bal = shadow(30, 83, 26, 1.6, .1) + rr(2, 2, 56, 80, 6, '#fff') + rr(10, 7, 40, 5, 2.5, '#E4E0D6');
  PARTY.forEach((c, k) => { const y = 22 + 13 * k; bal += `<circle cx="12" cy="${y}" r="3.8" fill="${c}"/>` + rr(19, y - 1.6, 18 + (k * 7) % 5, 3.2, 1.6, '#D9DDD8') + rr(44, y - 4, 8, 8, 2, '#E8E3D8'); });
  sym('prop-ballot', '0 0 60 84', bal);
  sym('prop-ballot-fold', '0 0 24 16', rr(1, 1, 22, 14, 3.4, '#fff') + rr(1, 8, 22, 7, 3, `fill="${INK}" opacity=".08"`) + `<circle cx="17" cy="4.8" r="1.8" fill="#9A78B8"/>`);
  sym('prop-paper', '0 0 64 80', shadow(32, 79, 28, 1.6, .1) + `<path d="M8 2h40l14 14v56a6 6 0 0 1 -6 6H8a6 6 0 0 1 -6 -6V8a6 6 0 0 1 6 -6z" fill="#fff"/><path d="M48 2v8a6 6 0 0 0 6 6h8z" fill="${INK}" opacity=".08"/>`);
  // desk: viewBox 0 0 120 56, top surface y 0–8.
  sym('prop-desk', '0 0 120 56', shadow(60, 54, 56, 2.6) + rr(4, 4, 112, 48, 7, WOOD2) + rr(16, 16, 88, 28, 6, `fill="${INK}" opacity=".1"`) + rr(0, 0, 120, 8, 4, WOOD));
  // Council of Ministers table: viewBox 0 0 200 80, a low oval seen from slightly above, top centre (100,40).
  // Seat people (char-*-sit) behind it with their feet near the table's y 40 line: the table hides their lower half.
  let tb = shadow(100, 77, 88, 3.4) + rr(42, 44, 12, 33, 6, WOOD2) + rr(146, 44, 12, 33, 6, WOOD2);
  tb += `<ellipse cx="100" cy="45" rx="96" ry="12" fill="${WOOD2}"/><ellipse cx="100" cy="40" rx="96" ry="12" fill="${WOOD}"/>`;
  for (const [x, y, r] of [[38, 41, -8], [74, 36, 4], [122, 36, -5], [160, 41.4, 7], [98, 45, 2]]) tb += `<rect x="${x - 8}" y="${y - 2.6}" width="16" height="5.2" rx="1.6" fill="#fff" transform="rotate(${r} ${x} ${y})"/>`;
  for (const [x, y] of [[56, 38], [140, 38.6]]) tb += rr(x - 2, y - 6, 4, 6.4, 1.6, '#CFE3F2');
  sym('prop-table', '0 0 200 80', tb);
  // trees: viewBox 0 0 60 80 (round) and 0 0 80 80 (umbrella pine); both sway a little around the trunk base. Trunk #A9825F.
  const sway = (x, y, a = 1.4, d = 4.6) => loopRot(-a, a, x, y, d);
  sym('prop-tree', '0 0 60 80', shadow(30, 77, 17, 2.6) + rr(26.5, 46, 7, 31, 3.5, '#A9825F') + `<g>${sway(30, 77)}<circle cx="30" cy="32" r="23" fill="#86B592"/><circle cx="21.3" cy="21.9" r="4.6" fill="#fff" opacity=".25"/></g>`);
  sym('prop-tree-pine', '0 0 80 80', shadow(40, 77, 20, 2.6) + `<path d="M39 77C38 64 42 50 46 38" stroke="#A9825F" stroke-width="6" stroke-linecap="round" fill="none"/>` +
    `<g>${sway(40, 77, 1, 5.2)}<rect x="8" y="22" width="66" height="18" rx="9" fill="#6E9E7A"/><circle cx="28" cy="23" r="11" fill="#6E9E7A"/><circle cx="50" cy="21" r="12.5" fill="#6E9E7A"/><circle cx="24" cy="18.6" r="3.4" fill="#fff" opacity=".25"/></g>`);
  // bulb: viewBox -20 -20 40 46, glass centre at 0,0. prop-bulb-rays: viewBox -26 -26 52 52, same centre (rotate it).
  sym('prop-bulb', '-20 -20 40 46', `<circle r="16" fill="${YELLOW}" opacity=".22"><animate attributeName="r" values="14;18;14" dur="1.6s" ${SPL} repeatCount="indefinite"/></circle>` +
    `<path d="M-10 0a10 10 0 1 1 20 0c0 4 -2.6 6.2 -4.2 8.6c-1 1.4 -1.2 2.6 -1.2 3.8h-9.2c0 -1.2 -.2 -2.4 -1.2 -3.8C-7.4 6.2 -10 4 -10 0Z" fill="${YELLOW}"/>` +
    `<circle cx="-3.8" cy="-4.4" r="2.4" fill="#fff" opacity=".6"/>` + rr(-5.4, 11.6, 10.8, 9, 3.4, '#8B958E') + rr(-5.4, 14.6, 10.8, 2, 1, `fill="${INK}" opacity=".14"`) + rr(-2.6, 19.6, 5.2, 3.4, 1.7, '#5B6770'));
  sym('prop-bulb-rays', '-26 -26 52 52', `<g stroke="#FFC400" stroke-width="2.6" stroke-linecap="round">` +
    [...Array(8)].map((_, i) => { const a = i * Math.PI / 4, c = Math.cos(a), s = Math.sin(a), r0 = i % 2 ? 18.5 : 17.5, r1 = i % 2 ? 21.5 : 23.5; return `<path d="M${(c * r0).toFixed(2)} ${(s * r0).toFixed(2)}L${(c * r1).toFixed(2)} ${(s * r1).toFixed(2)}"/>`; }).join('') + `</g>`);
  // calendar: viewBox 0 0 48 52; the page area is x 1–47, y 16–48 (month text centred at 24,33). prop-calendar-page (viewBox 0 0 46 32) sits at (1,16).
  sym('prop-calendar', '0 0 48 52', shadow(24, 51, 20, 1.6, .1) + rr(1, 4, 46, 46, 8, '#fff') + `<path d="M1 12a8 8 0 0 1 8 -8h30a8 8 0 0 1 8 8v4H1z" fill="${RED}"/>` +
    rr(11.6, 0, 3.8, 9, 1.9, '#5B6770') + rr(32.6, 0, 3.8, 9, 1.9, '#5B6770'));
  sym('prop-calendar-page', '0 0 46 32', `<path d="M0 0h46v24a8 8 0 0 1 -8 8H8a8 8 0 0 1 -8 -8z" fill="#fff"/>`);
  // Government bench seat: viewBox 0 0 44 56, seat top y 34. Put char-*-sit in front with its bottom on the chair's bottom.
  sym('prop-chair-gov', '0 0 44 56', shadow(22, 54, 20, 2) + rr(7, 44, 5, 10, 2.5, WOOD2) + rr(32, 44, 5, 10, 2.5, WOOD2) + rr(6, 16, 32, 26, 12, '#3A6B59') +
    rr(3, 32, 38, 13, 6.5, '#2F5C4C') + rr(0, 27, 8, 17, 4, WOOD2) + rr(36, 27, 8, 17, 4, WOOD2));
  sym('prop-cloud', '0 0 80 36', `<g fill="#fff" opacity=".92"><rect x="2" y="16" width="76" height="18" rx="9"/><circle cx="28" cy="17" r="13"/><circle cx="50" cy="15" r="10"/></g>`);
  // two more shapes, same 80×36 box: a long flat one (b) and a tall puffy one (c)
  sym('prop-cloud-b', '0 0 80 36', `<g fill="#fff" opacity=".92"><rect x="2" y="22" width="76" height="12" rx="6"/><circle cx="20" cy="23" r="8"/><circle cx="36" cy="19" r="11"/><circle cx="54" cy="22" r="8"/></g>`);
  sym('prop-cloud-c', '0 0 80 36', `<g fill="#fff" opacity=".92"><rect x="10" y="20" width="60" height="14" rx="7"/><circle cx="27" cy="20" r="10"/><circle cx="43" cy="14" r="13"/><circle cx="58" cy="21" r="8"/></g>`);

  // heads for UI chips, phase cards, bubbles: viewBox 15 9 34 34 (centre 32,26): the character's dot, scaled .6 and clipped to it
  for (const id of ['pr', 'pm', 'par', 'cit', 'min', 'min-b', 'leader', 'leader-b'])
    sym('head-' + id, '15 9 34 34', `<clipPath id="hc-${id}"><circle cx="32" cy="26.4" r="16.8"/></clipPath><g clip-path="url(#hc-${id})"><g transform="translate(32 26) scale(.6) translate(-32 -81)"><use href="#char-${id === 'par' ? 'par-head' : id}" width="64" height="112"/></g></g>`);

  // ballot paper, close-up: viewBox 0 0 130 170. Header band y 10–28 (title text is engine text); rows are engine-drawn.
  sym('prop-ballot-sheet', '0 0 130 170', shadow(65, 168, 60, 2.6, .12) + rr(2, 2, 126, 164, 9, '#fff') + rr(10, 10, 110, 18, 6, '#F1EEE6') + rr(10, 33.4, 110, 1.4, .7, '#E4E0D6'));
  // pencil: viewBox 0 0 10 64, the graphite tip at (5,64)
  sym('prop-pencil', '0 0 10 64', rr(1, 0, 8, 10, 3.4, CHEEK) + rr(1, 7.4, 8, 5, 1.2, '#B7BFBA') + rr(1, 12, 8, 38.4, 1.4, '#F2C230') + rr(5.6, 12, 3.4, 38.4, 1.2, `fill="${INK}" opacity=".1"`) +
    `<path d="M1 50h8l-3.2 11.4a.8.8 0 0 1 -1.6 0z" fill="#E8C9A0" stroke="#E8C9A0" stroke-width=".6" stroke-linejoin="round"/><path d="M3.4 57.2h3.2L5 63z" fill="${INK}" stroke="${INK}" stroke-width=".6" stroke-linejoin="round"/>`);
  // the paper roller of the party list (viewBox -40 -6 80 12): the list "unrolls" as this rolls down
  sym('prop-roll', '-40 -6 80 12', rr(-38, -5.4, 76, 10.8, 5.4, '#fff') + rr(-38, 1.4, 76, 4, 2, `fill="${INK}" opacity=".08"`) + rr(-42, -3, 5, 6, 2.5, WOOD2) + rr(37, -3, 5, 6, 2.5, WOOD2));

  // jar for the d'Hondt scene: viewBox 0 0 70 160; liquid (engine) lives in x 10–60, y 24–148. back → liquid → front.
  const jback = shadow(35, 157, 32, 2.8) + rr(4, 16, 62, 140, 18, '#D7E6F2');
  const jfront = rr(4, 16, 62, 140, 18, `fill="#fff" opacity=".16"`) + rr(10, 34, 6, 90, 3, `fill="#fff" opacity=".7"`) + rr(10, 130, 6, 8, 3, `fill="#fff" opacity=".7"`) +
    rr(1, 8, 68, 11, 5.5, '#BCD2E4');
  sym('prop-jar-back', '0 0 70 160', jback); sym('prop-jar-front', '0 0 70 160', jfront);
  sym('prop-jar', '0 0 70 160', jback + `<path d="M10 70h50v60a18 18 0 0 1 -18 18H28a18 18 0 0 1 -18 -18z" fill="#4C7DAE"/><ellipse cx="35" cy="70" rx="25" ry="3.4" fill="#8996A1"/>` + jfront);

  // small icons and props
  sym('icon-globe', '-12 -12 24 24', `<circle r="11" fill="#86BBE0"/><path d="M-8 -5.6a4.6 4 0 0 1 7.4 1.6a3 3 0 0 1 -.6 4.6a3.6 3.6 0 0 1 -4.6 3a4 4 0 0 1 -2.2 -9.2z" fill="#9FD0A2"/><path d="M2.6 -9.4a10 10 0 0 1 7 5.6a3.4 3 0 0 1 -4.2 1.6a2.6 2.6 0 0 1 -2.6 4a3.4 3.4 0 0 1 -.2 -11.2z" fill="#9FD0A2"/><circle cx="3.6" cy="6.4" r="2.6" fill="#9FD0A2"/><circle cx="-4.4" cy="-5.6" r="2.2" fill="#fff" opacity=".25"/>`);
  sym('prop-plane', '-20 -12 40 24', `<path d="M-1 1L-8 9.4h4.6L6.4 1z" fill="#C9D2D6" stroke="#C9D2D6" stroke-width="1.6" stroke-linejoin="round"/>` + rr(-19.6, -3, 33, 6, 3, '#fff') +
    `<path d="M-17 -2L-18.6 -9h4.4l4 7z" fill="${GREEN}" stroke="${GREEN}" stroke-width="1.6" stroke-linejoin="round"/><path d="M-2 -1L-7 -8.6h4.4L5 -1z" fill="#E4E9EB" stroke="#E4E9EB" stroke-width="1.6" stroke-linejoin="round"/>` +
    `<g fill="#86A0B0"><circle cx="-8" cy="-.4" r=".9"/><circle cx="-4.6" cy="-.4" r=".9"/><circle cx="-1.2" cy="-.4" r=".9"/><circle cx="2.2" cy="-.4" r=".9"/></g>`);
  sym('prop-clock', '-14 -14 28 28', `<circle r="14" fill="#5B6770"/><circle r="11.2" fill="${WHITE}"/><g fill="${INK}" opacity=".35"><circle cy="-8.4" r="1.1"/><circle cx="8.4" r="1.1"/><circle cy="8.4" r="1.1"/><circle cx="-8.4" r="1.1"/></g>` +
    `<path d="M0 0V-5.4" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"><animateTransform attributeName="transform" type="rotate" values="0;360" dur="96s" repeatCount="indefinite"/></path>` +
    `<path d="M0 0V-8.4" stroke="${INK}" stroke-width="1.4" stroke-linecap="round"><animateTransform attributeName="transform" type="rotate" values="0;360" dur="8s" repeatCount="indefinite"/></path><circle r="1.8" fill="${RED}"/>`);
  // window: viewBox 0 0 64 84, arched; a cloud drifts across the glass
  sym('prop-window', '0 0 64 84', `<clipPath id="winGlass"><path d="M8 78V30a24 24 0 0 1 48 0V78Z"/></clipPath><path d="M2 82V30a30 30 0 0 1 60 0V82Z" fill="#FBF7EF"/>` +
    `<path d="M8 78V30a24 24 0 0 1 48 0V78Z" fill="#CFE3F2"/><g clip-path="url(#winGlass)"><g><animateTransform attributeName="transform" type="translate" values="-34 0;64 0" dur="14s" repeatCount="indefinite"/>` +
    `<g fill="#fff"><rect x="2" y="26" width="30" height="9" rx="4.5"/><circle cx="13" cy="26" r="6"/><circle cx="22" cy="26.6" r="4.4"/></g></g><g opacity=".55"><path fill="none" stroke="#1C2621" stroke-width="1.1" stroke-linecap="round" d="M-3 0Q-1.2 -1.8 0 0Q1.2 -1.8 3 0"><animate attributeName="d" values="M-3 0Q-1.2 -1.8 0 0Q1.2 -1.8 3 0;M-3 -1.2Q-1.2 0.6 0 0Q1.2 0.6 3 -1.2;M-3 0Q-1.2 -1.8 0 0Q1.2 -1.8 3 0" dur="0.62s" repeatCount="indefinite"/></path><animateMotion path="M-8 22C20 16 44 28 72 20" dur="11s" keyPoints="0;1;1" keyTimes="0;.35;1" calcMode="linear" begin="-1s" repeatCount="indefinite"/></g><g opacity=".55"><path fill="none" stroke="#1C2621" stroke-width="1.1" stroke-linecap="round" d="M-3 0Q-1.2 -1.8 0 0Q1.2 -1.8 3 0"><animate attributeName="d" values="M-3 0Q-1.2 -1.8 0 0Q1.2 -1.8 3 0;M-3 -1.2Q-1.2 0.6 0 0Q1.2 0.6 3 -1.2;M-3 0Q-1.2 -1.8 0 0Q1.2 -1.8 3 0" dur="0.7s" repeatCount="indefinite"/></path><animateMotion path="M-8 27C20 21 44 33 72 25" dur="11s" keyPoints="0;1;1" keyTimes="0;.35;1" calcMode="linear" begin="-1.35s" repeatCount="indefinite"/></g></g>` + rr(30.5, 6, 3, 72, 1.5, '#FBF7EF') + rr(8, 42.5, 48, 3, 1.5, '#FBF7EF') + rr(-1, 77, 66, 7, 3.5, STONE2));
  sym('prop-plant', '0 0 40 64', shadow(20, 63, 13, 2) + `<g>${sway(20, 44, 3, 3.8)}<ellipse cx="11" cy="32" rx="5.4" ry="11" fill="#6E9E7A" transform="rotate(-40 11 32)"/><ellipse cx="29" cy="30" rx="5.4" ry="12" fill="#86B592" transform="rotate(38 29 30)"/>` +
    `<ellipse cx="21" cy="22" rx="5.6" ry="15" fill="#7AAA86" transform="rotate(6 21 22)"/></g>` + `<path d="M8 44h24l-2.4 15a4 4 0 0 1 -4 3.4H14.4a4 4 0 0 1 -4 -3.4z" fill="#C9705A"/>` + rr(6, 40.4, 28, 6.4, 3.2, '#D98B70'));
  sym('prop-banner', '0 0 180 40', `<path d="M6 10L14 0M174 10L166 0" stroke="#7E5336" stroke-width="1.6" stroke-linecap="round"/>` + rr(0, 8, 180, 28, 9, GREEN) + rr(0, 30, 180, 6, 3, `fill="${INK}" opacity=".14"`) +
    `<circle cx="7" cy="11" r="1.8" fill="#D9A93A"/><circle cx="173" cy="11" r="1.8" fill="#D9A93A"/>`);
  sym('prop-table-small', '0 0 80 40', shadow(40, 39, 34, 2.2) + rr(7, 4, 7, 34, 3.5, WOOD2) + rr(66, 4, 7, 34, 3.5, WOOD2) + rr(0, 0, 80, 7, 3.5, WOOD));

  /* ============================================================ A CLOCK THAT SHOWS A NUMBER
     prop-clock (above) has fixed SMIL hands. These three share its viewBox (-14 -14 28 28, centre at the origin) and are stacked in one
     box: face, then prop-clock-hour, then prop-clock-min, each in a <g> rotated about (0,0) (SETS.clock in sets.js does it: set(h)).
     The face carries its own ambient life, a thin red second hand that goes round in 60 s. */
  sym('prop-clock-face', '-14 -14 28 28', `<circle r="14" fill="#5B6770"/><circle r="11.2" fill="${WHITE}"/>` +
    [...Array(12)].map((_, i) => { const a = i * Math.PI / 6, c = Math.cos(a), s = Math.sin(a), q = i % 3 ? 1.1 : 1.7; return `<circle cx="${f1(c * 8.6)}" cy="${f1(s * 8.6)}" r="${q}" fill="${INK}" opacity="${i % 3 ? .28 : .42}"/>`; }).join('') +
    `<path d="M0 0V-9.4" stroke="${RED}" stroke-width=".7" stroke-linecap="round" opacity=".8"><animateTransform attributeName="transform" type="rotate" values="0;360" dur="60s" repeatCount="indefinite"/></path>`);
  sym('prop-clock-hour', '-14 -14 28 28', `<path d="M0 1.2V-5.6" stroke="${INK}" stroke-width="2.3" stroke-linecap="round"/>`);
  sym('prop-clock-min', '-14 -14 28 28', `<path d="M0 1.6V-8.6" stroke="${INK}" stroke-width="1.5" stroke-linecap="round"/>`);

  /* ============================================================ DOCUMENTS (no text: a photo dot and bars): what a person shows at the table
     prop-card-id (a citizen card) and prop-card-licence · viewBox 0 0 40 28, drawn ~26 × 18 next to a dot · prop-card-passport · viewBox 0 0 26 34. */
  const photoDot = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/><circle cx="${f1(x - .38 * r)}" cy="${f1(y - .44 * r)}" r="${f1(.2 * r)}" fill="#fff" opacity=".3"/>`;
  const barsAt = (x, y, ws, c = '#D3D8D4') => ws.map((w, i) => rr(x, y + i * 5.2, w, 2.6, 1.3, c)).join('');
  sym('prop-card-id', '0 0 40 28', shadow(20, 27.2, 17, 1.1, .1) + rr(1, 1, 38, 25, 4, WHITE) + `<path d="M5 1h30a4 4 0 0 1 4 4v3H1V5a4 4 0 0 1 4 -4z" fill="${GREEN}"/>` +
    photoDot(12, 17, 6.2, '#C3BAA8') + barsAt(21.4, 12, [14, 11, 13]));
  sym('prop-card-licence', '0 0 40 28', shadow(20, 27.2, 17, 1.1, .1) + rr(1, 1, 38, 25, 4, '#F2D5DC') + `<path d="M5 1h30a4 4 0 0 1 4 4v3H1V5a4 4 0 0 1 4 -4z" fill="#DDA3B3"/>` +
    photoDot(12, 17, 6.2, '#C3BAA8') + barsAt(21.4, 12, [14, 11, 13], '#fff'));
  sym('prop-card-passport', '0 0 26 34', shadow(13, 33.2, 11, 1.1, .1) + rr(1, 1, 24, 31, 4, '#9B4B4B') + rr(1, 1, 4, 31, 2, `fill="${INK}" opacity=".14"`) +
    `<circle cx="14.5" cy="13" r="6.6" fill="#E1B23E"/><circle cx="14.5" cy="13" r="4.2" fill="#9B4B4B"/><circle cx="14.5" cy="13" r="1.7" fill="#E1B23E"/>` + rr(9, 24, 12, 2.4, 1.2, '#E1B23E'));

  /* ============================================================ THE REGISTER: a card file (prop-cabinet) and one card in it
     prop-card-file · viewBox 0 0 30 38 · a person's card (a face dot, two bars); prop-card-file-ghost is the same card not yet complete
     (pale, hollow bars): fade one over the other. prop-cabinet · viewBox 0 0 70 84 · three drawers and a slot in its top at (14–56, 5–9)
     where a card goes in. */
  const cardFace = (x, y) => photoDot(x, y, 7.4, '#C3BAA8') + `<ellipse cx="${x - 2.7}" cy="${y - .6}" rx=".95" ry="1.25" fill="${INK}"/><ellipse cx="${x + 2.7}" cy="${y - .6}" rx=".95" ry="1.25" fill="${INK}"/>` +
    `<path d="M${x - 2.4} ${y + 2.6}Q${x} ${y + 4.6} ${x + 2.4} ${y + 2.6}" stroke="${INK}" stroke-width=".9" fill="none" stroke-linecap="round"/>`;
  sym('prop-card-file', '0 0 30 38', shadow(15, 37.2, 12, 1, .1) + rr(1, 1, 28, 35, 5, WHITE) + rr(1, 1, 28, 6, 3, GREEN) + cardFace(15, 18) + barsAt(6, 27.6, [18, 12], '#D3D8D4'));
  sym('prop-card-file-ghost', '0 0 30 38', rr(1, 1, 28, 35, 5, `fill="${INK}" opacity=".07"`) + rr(1, 1, 28, 6, 3, `fill="${INK}" opacity=".07"`) +
    `<circle cx="15" cy="18" r="7.4" fill="#fff" opacity=".7"/>` + barsAt(6, 27.6, [18, 12], '#fff'));
  sym('prop-cabinet', '0 0 70 84', shadow(35, 82.4, 32, 2.6, .12) + rr(4, 10, 62, 72, 9, WOOD2) + rr(0, 2, 70, 12, 6, WOOD) + rr(14, 5, 42, 4, 2, `fill="${INK}" opacity=".35"`) +
    [22, 42, 62].map(y => rr(10, y, 50, 16, 5, WOOD) + rr(10, y + 12, 50, 4, 2, `fill="${INK}" opacity=".1"`) + rr(26, y + 3.2, 18, 6, 2, WHITE) + rr(31, y + 10.2, 8, 2.4, 1.2, '#E1B23E')).join(''));

  /* ============================================================ A CAKE AND ITS CANDLES
     prop-cake · viewBox 0 0 64 44 · the candles stand on the ellipse centred (32, 15), rx 21, ry 3.6 (SETS.candles puts them there).
     prop-candle · viewBox 0 0 6 16 · lit (a flickering flame); its stick takes style="--c:…". prop-candle-off is the same unlit: swap the href to light it. */
  sym('prop-cake', '0 0 64 44', shadow(32, 42.6, 29, 2.4, .12) + `<ellipse cx="32" cy="38" rx="30" ry="5" fill="${WHITE}"/><ellipse cx="32" cy="38" rx="30" ry="5" fill="${INK}" opacity=".06"/>` +
    rr(6, 22, 52, 16, 7, '#D9A06A') + rr(6, 16, 52, 12, 6, WHITE) + `<path d="M10 26q0 6 4 6t4 -6M26 27q0 7 4 7t4 -7M44 26q0 5 4 5t4 -5" fill="${WHITE}"/>` +
    `<ellipse cx="32" cy="16" rx="26" ry="5.4" fill="${WHITE}"/><ellipse cx="32" cy="16" rx="26" ry="5.4" fill="${INK}" opacity=".05"/><circle cx="14" cy="14.4" r="2.2" fill="#fff" opacity=".5"/>` +
    [[14, 34], [32, 36], [50, 34]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.6" fill="${RED}"/><circle cx="${x - .8}" cy="${y - .9}" r=".8" fill="#fff" opacity=".6"/>`).join(''));
  const stick = `<rect x="1.2" y="6" width="3.6" height="10" rx="1.8" style="fill:var(--c, #8FBFD8)"/><rect x="1.2" y="9.4" width="3.6" height="1.6" fill="#fff" opacity=".55"/>`;
  sym('prop-candle', '0 0 6 16', stick + `<circle cx="3" cy="3.6" r="3.1" fill="#FFE7A0" opacity=".6"><animate attributeName="opacity" values=".45;.85;.45" dur=".9s" repeatCount="indefinite"/></circle>` +
    `<path d="M3 .4c1.7 1.7 2 3.2 2 4.2a2 2 0 0 1 -4 0c0 -1 .3 -2.5 2 -4.2z" fill="#FFC400"><animateTransform attributeName="transform" type="scale" values="1 1;.92 1.08;1 1" dur=".7s" repeatCount="indefinite"/></path>`);
  sym('prop-candle-off', '0 0 6 16', stick + `<rect x="2.6" y="4.4" width=".8" height="2" rx=".4" fill="${INK}" opacity=".5"/>`);

  /* A MAP PIN · viewBox 0 0 24 34 · the tip at (12, 33) */
  sym('prop-pin', '0 0 24 34', shadow(12, 32.8, 6, 1.4, .14) + `<path d="M12 1a9.6 9.6 0 0 1 9.6 9.6c0 6.6 -9.6 21 -9.6 21S2.4 17.2 2.4 10.6A9.6 9.6 0 0 1 12 1z" fill="${RED}"/>` +
    `<path d="M12 1a9.6 9.6 0 0 1 9.6 9.6c0 6.6 -9.6 21 -9.6 21z" fill="${INK}" opacity=".1"/><circle cx="12" cy="10.6" r="3.8" fill="#fff"/><circle cx="8.4" cy="6.4" r="1.6" fill="#fff" opacity=".35"/>`);

  /* ============================================================ A SCHOOL FRONT (bld-school) · viewBox 0 0 320 200, drawn 400 × 250 (×1.25) so the door fits a 70-tall dot
     Ochre block, a taller entrance with a soft gable, dot windows, a flag. Clock recess: centre (160, 76), radius 22 (SETS.clock goes there).
     Door opening x 132–188, y 122–192 (leaves bld-school-door-l/r, each 28 × 70, hinged on their outer edges at (132,122) and (160,122);
     they swing by scaleX → 0 about their hinge). The floor line is the symbol's bottom (y 200); the steps are in front of the door. */
  const SCH = '#F1DFA8', SCH2 = '#E4CB86';
  let sc = shadow(160, 198, 156, 5, .09) + rr(8, 74, 304, 118, 16, SCH) + rr(8, 74, 304, 10, 5, SCH2);
  for (const x of [34, 62, 90, 230, 258, 286]) sc += dotWin(x, 112, 8) + dotWin(x, 154, 8);
  sc += rr(108, 46, 104, 146, 18, SCH2) + softTri('M102 56L160 20L218 56Z', SCH, 10);
  sc += `<circle cx="160" cy="76" r="26" fill="${INK}" opacity=".1"/><circle cx="160" cy="76" r="24" fill="${SCH}"/>`;
  sc += rr(124, 110, 72, 12, 6, SCH) + rr(132, 122, 56, 70, 6, `fill="${INK}" opacity=".5"`);
  sc += rr(122, 188, 76, 7, 3.5, SCH) + rr(112, 194, 96, 6, 3, SCH2);
  sc += `<use href="#prop-flag-pt" x="158.8" y="-14" width="24" height="33.6"/><use href="#prop-shrub" x="4" y="168" width="34" height="27"/><use href="#prop-shrub" x="282" y="168" width="34" height="27"/>`;
  sym('bld-school', '0 0 320 200', sc);
  const sLeaf = right => rr(0, 0, 28, 70, 3, WOOD2) + rr(4, 6, 20, 20, 8, '#CFE3F2') + rr(4, 31, 20, 33, 3, `fill="${INK}" opacity=".14"`) + `<circle cx="${right ? 3.4 : 24.6}" cy="38" r="1.4" fill="#E1B23E"/>`;
  sym('bld-school-door-l', '0 0 28 70', sLeaf(false)); sym('bld-school-door-r', '0 0 28 70', sLeaf(true));

  /* A POLLING TABLE (assembleia de voto) · viewBox 0 0 200 60 · the top surface y 0–12; members stand behind it (char-p, neutral colour,
     feet on y 12), the green cloth hides their legs. */
  sym('prop-table-polling', '0 0 200 60', shadow(100, 58.4, 92, 2.6, .12) + rr(6, 8, 188, 48, 7, WOOD2) + rr(20, 24, 160, 26, 6, `fill="${INK}" opacity=".1"`) + rr(10, 12, 180, 12, 5, GREEN) +
    rr(10, 18.6, 180, 5, 2.5, `fill="${INK}" opacity=".14"`) + rr(0, 0, 200, 12, 6, WOOD) + [30, 88, 150].map(x => rr(x, 3, 22, 6, 2, '#fff') + rr(x + 4, 4.6, 12, 1.4, .7, '#C9D1CC')).join(''));

  /* ============================================================ MAP OF PORTUGAL
     map-pt = mainland + the Açores and Madeira as insets in the sea; map-pt-main = mainland only (icons).
     Mainland projection (equirectangular at 39.6°N, 1 unit = 1 world unit at scale 1, mainland ≈ 200 × 400):
     x = (lon + 9.6) · 58.6, y = (42.2 − lat) · 76. ART.geo.proj does the same. Flat single tone + one soft offset shadow. */
  const GX = lon => (lon + 9.6) * 58.6, GY = lat => (42.2 - lat) * 76;
  const PT = [[-8.87, 41.87], [-8.65, 42.03], [-8.4, 42.08], [-8.2, 42.15], [-8.08, 41.98], [-7.9, 41.88], [-7.62, 41.86], [-7.42, 41.97], [-7.15, 41.98], [-6.95, 41.95],
    [-6.75, 41.98], [-6.55, 41.94], [-6.5, 41.68], [-6.22, 41.56], [-6.45, 41.32], [-6.68, 41.23], [-6.86, 41.05], [-6.8, 40.86], [-6.83, 40.6], [-6.8, 40.33],
    [-6.93, 40.02], [-7.03, 39.68], [-7.53, 39.66], [-7.32, 39.45], [-7.22, 39.15], [-7.05, 38.88], [-7.27, 38.45], [-7.05, 38.2], [-6.95, 38.0], [-7.28, 37.95],
    [-7.5, 37.6], [-7.42, 37.18], [-7.75, 37.08], [-7.93, 36.97], [-8.2, 37.08], [-8.5, 37.12], [-8.67, 37.08], [-8.95, 37.0], [-8.99, 37.06], [-8.85, 37.3],
    [-8.8, 37.55], [-8.8, 37.9], [-8.88, 38.02], [-8.78, 38.3], [-8.88, 38.5], [-9.2, 38.42], [-9.15, 38.62], [-9.3, 38.7], [-9.49, 38.78], [-9.42, 39.0],
    [-9.33, 39.2], [-9.4, 39.36], [-9.15, 39.48], [-9.07, 39.6], [-8.95, 39.9], [-8.87, 40.15], [-8.8, 40.4], [-8.73, 40.65], [-8.67, 40.95], [-8.68, 41.18],
    [-8.78, 41.45], [-8.85, 41.7]].map(([lo, la]) => [GX(lo), GY(la)]);
  const smooth = pts => { const n = pts.length, P = i => pts[(i + n) % n], f = v => v.toFixed(1); let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
    for (let i = 0; i < n; i++) { const [p0, p1, p2, p3] = [P(i - 1), P(i), P(i + 1), P(i + 2)];
      d += `C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`; } return d + 'Z'; };
  const LAND = '#F3E7CC', MAINLAND = smooth(PT);
  const land = d => `<path d="${d}" fill="${INK}" opacity=".08" transform="translate(1.6 4)"/><path d="${d}" fill="${LAND}" stroke="${LAND}" stroke-width="3" stroke-linejoin="round"/>`;
  // islands: [lon, lat, rx km, ry km, rotation]; drawn about 2× their true size so they read at phone scale
  const isle = (pts, px, py, k) => pts.map(([lo, la, rx, ry, r]) => { const x = px(lo), y = py(la); return `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${(rx * k).toFixed(1)}" ry="${(ry * k).toFixed(1)}" transform="rotate(${r} ${x.toFixed(1)} ${y.toFixed(1)})"/>`; }).join('');
  const AZ = [-150, 140], MA = [-118, 404]; // inset origins
  const azores = isle([[-31.2, 39.45, 8, 6, -10], [-31.1, 39.72, 3.6, 2.6, 0], [-28.7, 38.58, 9, 6.4, 0], [-28.28, 38.46, 22, 7, -12], [-28.0, 38.66, 26, 4, -18],
    [-28.0, 39.06, 5, 3.6, 0], [-27.2, 38.72, 14, 8.4, 0], [-25.5, 37.8, 30, 7.6, -8], [-25.1, 36.98, 7.4, 4.6, 0]], lo => AZ[0] + (lo + 31.4) * 59.6 * .3, la => AZ[1] + (39.85 - la) * 76 * .3, .42);
  const madeira = isle([[-16.95, 32.75, 27, 10, -8], [-16.34, 33.07, 6, 3.6, 0]], lo => MA[0] + (lo + 17.4) * 63.9 * .45, la => MA[1] + (33.3 - la) * 76 * .45, .5);
  const islands = g => `<g fill="${INK}" opacity=".08" transform="translate(1.2 2.6)">${g}</g><g fill="${LAND}">${g}</g>`;
  sym('map-pt', '-160 -40 420 520', land(MAINLAND) + islands(azores) + islands(madeira));
  sym('map-pt-main', '-4 -6 214 414', land(MAINLAND));
  sym('icon-pt', '-60 -10 330 420', `<path d="${MAINLAND}" fill="#8FBF9A" stroke="#8FBF9A" stroke-width="10" stroke-linejoin="round"/><circle cx="${GX(-9.05)}" cy="${GY(38.9)}" r="34" fill="#FFFFFF"/><circle cx="${GX(-8.45)}" cy="${GY(41.2)}" r="28" fill="#FFFFFF"/>`);

  /* ============================================================ THE ROOM (Sala das Sessões), opt-in backdrop for the chamber
     viewBox 0 0 400 340, placed at world (0, 228): its arcs share the hemicycle centre (200, 560) → (200, 332) here. Only a soft apse. */
  {
    const cx = 200, cy = 332;
    const arc = (r0, r1) => `M${cx - r1} ${cy}A${r1} ${r1} 0 0 1 ${cx + r1} ${cy}H${cx + r0}A${r0} ${r0} 0 0 0 ${cx - r0} ${cy}Z`;
    sym('room-sala', '0 0 400 340', `<path d="${arc(0, 300)}" fill="${INK}" opacity=".035"/>`);
  }

  document.getElementById('defs').insertAdjacentHTML('beforeend', out.join(''));

  /* ============================================================ ART: ids, viewBoxes, intended world sizes (stage is 400 wide) */
  const vb = s => s.split(' ').map(Number);
  const S = {};
  const reg = (ids, v, size, note = '', extra = {}) => ids.forEach(id => S[id] = { vb: vb(v), size, note, ...extra });
  const STAND = { head: [32, 55], centre: [32, 81], r: 26, feet: 107, hands: [[5.5, 90.9], [58.5, 90.9]] };
  const handsOf = (a, b) => [(a ? HP[a] : [5.5, 90.9]).slice(0, 2), (b ? HP[b] : [58.5, 90.9]).slice(0, 2)];
  const SIT = { head: [32, 48.6], centre: [32, 72.8], r: 26, feet: 97, hands: [[4.5, 82], [59.5, 82]] }; // squashed .93 about the seat line y 97
  reg(['dot-f', 'dot-s', 'dot-n'], '-10 -10 20 20', [20, 20], 'hemicycle seat: <use> at (x-10, y-10) 20×20; fill + fill-opacity on the <use> = vote tint');
  reg(['char-pr', 'char-pm', 'char-cit', 'char-min-b', 'char-leader', 'char-leader-b', 'char-voter-a', 'char-voter-b', 'char-voter-c'], CH, [40, 70],
    'Pontos dot: top of head y 55 (32.5 world units above the feet at 70 tall), feet y 107', STAND);
  const pose = (ids, a, b) => reg(ids, CH, [40, 70], 'Pontos dot: top of head y 55, feet y 107; hands as listed', { ...STAND, hands: handsOf(a, b) });
  pose(['char-pr-wave', 'char-pm-wave'], null, 'wave'); pose(['char-pm-point', 'char-leader-point'], null, 'point');
  pose(['char-cit-vote'], 'voteL', 'voteR'); pose(['char-cit-think'], null, 'chin'); pose(['char-cit-cheer'], 'cheerL', 'cheerR');
  pose(['char-cit-fold', 'char-voter-a-hold', 'char-voter-b-hold', 'char-voter-c-hold'], 'holdL', 'holdR'); pose(['char-cit-drop'], null, 'up');
  pose(['char-min'], 'caseL', null); pose(['char-leader-b-talk'], null, 'talk'); pose(['char-par-head'], null, 'bellR');
  pose(['char-cit-vouch', 'char-voter-a-vouch', 'char-voter-b-vouch', 'char-voter-c-vouch'], null, 'vouchR');
  reg(['char-pm-sit', 'char-min-sit', 'char-min-b-sit'], CH, [40, 70], 'seated: dot squashed onto the seat line y 97, top of head y 48.6; no ground shadow (the seat has it)', SIT);
  reg(['char-par', 'char-par-bell', 'char-pr-desk'], '0 0 100 96', [70, 67], 'desk top y 60–67; seated dot centre (50,42) r 26, top of head y 16', { head: [50, 16], centre: [50, 42], r: 26 });
  reg(['bld-ar'], '0 0 320 240', [300, 225], 'door x148–172 y160–192; flag pole top (160,16)'); reg(['bld-ar-door-l', 'bld-ar-door-r'], '0 0 12 32', [12, 32], 'in bld-ar units at (148,160)/(160,160); hinge on the outer edge');
  reg(['bld-belem'], '0 0 320 200', [300, 187.5], 'door x146–174 y146–190'); reg(['bld-press'], '0 0 200 170', [170, 144.5]);
  reg(['bld-press-wheel'], '-30 -30 60 60', [60, 60], 'centre at (34,100) of bld-press'); reg(['bld-press-roller'], '-12 -12 24 24', [24, 24], 'centres (80,96),(106,96) of bld-press');
  reg(['prop-booth', 'prop-booth-back', 'prop-booth-front'], '0 0 120 150', [75, 93.75], 'same scale as a 70-tall character (k .625): feet on booth y 146; the dot spans y 94–146; writing ledge top y 124, x 74–110 (right side)');
  reg(['prop-urn', 'prop-urn-back', 'prop-urn-front'], '0 0 100 96', [44, 42.2], 'slot x 34–66 at y 19.5');
  reg(['prop-ballot'], '0 0 60 84', [60, 84], 'rows y 22+13k, box centre x 48'); reg(['prop-ballot-fold'], '0 0 24 16', [16, 10.7]); reg(['prop-paper'], '0 0 64 80', [64, 80]);
  reg(['prop-desk'], '0 0 120 56', [92, 43]); reg(['prop-table'], '0 0 200 80', [220, 88], 'top centre (100,40); seated people behind, feet on that line'); reg(['prop-tree'], '0 0 60 80', [52, 69]); reg(['prop-tree-pine'], '0 0 80 80', [72, 72]);
  reg(['prop-flag-pt'], '0 0 40 56', [24, 33.6]); reg(['prop-bulb'], '-20 -20 40 46', [30, 34.5], 'glass centre = viewBox origin'); reg(['prop-bulb-rays'], '-26 -26 52 52', [39, 39], 'same centre as prop-bulb');
  reg(['prop-calendar'], '0 0 48 52', [48, 52]); reg(['prop-calendar-page'], '0 0 46 32', [46, 32], 'at (1,16) of the calendar'); reg(['prop-chair-gov'], '0 0 44 56', [33, 42], 'seat top y 34'); reg(['prop-cloud'], '0 0 80 36', [80, 36]);
  reg(['prop-ballot-sheet'], '0 0 130 170', [130, 170], 'header band y 10–28 for the title; rows are engine-drawn'); reg(['prop-pencil'], '0 0 10 64', [5, 32], 'tip at (5,64)');
  reg(['prop-roll'], '-40 -6 80 12', [80, 12]); reg(['prop-jar', 'prop-jar-back', 'prop-jar-front'], '0 0 70 160', [64, 146], 'liquid x 10–60, y 24–148');
  reg(['icon-globe'], '-12 -12 24 24', [16, 16]); reg(['prop-plane'], '-20 -12 40 24', [24, 14.4], 'flies towards +x'); reg(['prop-clock'], '-14 -14 28 28', [24, 24]);
  reg(['prop-window'], '0 0 64 84', [48, 63]); reg(['prop-plant'], '0 0 40 64', [26, 41.6]); reg(['prop-banner'], '0 0 180 40', [150, 33], 'cloth y 8–36; engine text on it');
  reg(['prop-table-small'], '0 0 80 40', [52, 26], 'top y 0–7'); reg(['map-pt'], '-160 -40 420 520', [420, 520], 'map units = world units; ART.geo'); reg(['map-pt-main'], '-4 -6 214 414', [107, 207]); reg(['icon-pt'], '-60 -10 330 420', [33, 42], 'phase-card icon');
  reg(['room-sala'], '0 0 400 340', [400, 340], 'at world (0,228) behind the hemicycle');
  // reactions (same box and anchors as char-p / char-cit; only face and hands change)
  reg(['char-p'], CH, [40, 70], 'plain party person (color = party colour): top of head y 55, feet y 107', STAND);
  pose(['char-p-sad', 'char-cit-sad'], 'sadL', 'sadR'); pose(['char-p-wow', 'char-cit-wow'], 'wowL', 'wowR'); pose(['char-p-clap', 'char-cit-clap'], 'clapL', 'clapR');
  reg(['char-p-look'], CH, [40, 70], 'looks right (eyes +3.4); mirror the <use> with scale(-1 1) about its centre to look left', STAND);
  reg(['bld-conselho', 'bld-conselho-back', 'bld-conselho-front'], '0 0 400 300', [400, 300],
    'back → seated people → front (table). char-*-sit at ART.attrs(id, seat x, 209.4, 70); plaque text (200,34.6) font 11',
    { seats: CSEATS, seatBottom: 209.4, seatLine: 200, tableTop: 196, tableFront: [26, 374], plaque: { x: 200, y: 34.6, box: [112, 16, 176, 28] },
      window: [312, 44, 64, 84], clock: [54, 70, 18], flag: [12.2, 196], iconsAbove: 160, floor: 200 });
  reg(['bld-polling'], '0 0 760 360', [760, 360], 'floor line = bottom (y 360); wall runs up to y −300; banner text (380,190.5) font 12 white',
    { floor: 360, banner: { x: 380, y: 190.5, box: [270, 168, 220, 34] }, window: [556, 156, 88, 115.5], board: [132, 196, 108, 72], door: [28, 236, 74, 124],
      dadoTop: 294, lamps: [200, 600], clock: [330, 120], floorSpots: [260, 520] });
  reg(['prop-clock-face', 'prop-clock-hour', 'prop-clock-min'], '-14 -14 28 28', [28, 28], 'stack the three in one box, each hand in a <g> rotated about the origin; SETS.clock(parent, {cx, cy, r}).set(hours) does it');
  reg(['prop-card-id', 'prop-card-licence'], '0 0 40 28', [30, 21], 'a document: photo dot + bars, no text; drawn ~30 × 21 beside a 70-tall dot'); reg(['prop-card-passport'], '0 0 26 34', [20, 26], 'a document, portrait');
  reg(['prop-card-file', 'prop-card-file-ghost'], '0 0 30 38', [30, 38], 'a register card with a face dot; -ghost = the same card not yet complete (fade one over the other)');
  reg(['prop-cabinet'], '0 0 70 84', [70, 84], 'card file: three drawers; slot in the top x 14–56, y 5–9');
  reg(['prop-cake'], '0 0 64 44', [64, 44], 'candle ring: centre (32, 15), rx 21, ry 3.6; SETS.candles(parent, n, {cx, cy})'); reg(['prop-candle', 'prop-candle-off'], '0 0 6 16', [3.2, 8.5], 'stick colour = style="--c:#…"; swap -off → lit to light it');
  reg(['prop-pin'], '0 0 24 34', [14, 19], 'map pin, the tip at (12, 33)');
  reg(['bld-school'], '0 0 320 200', [400, 250], 'drawn ×1.25: door opening x 132–188, y 122–192; clock recess centre (160,76) r 22; floor = symbol bottom (y 200)', { door: [132, 122, 56, 70], clock: [160, 76, 22], floor: 200 });
  reg(['bld-school-door-l', 'bld-school-door-r'], '0 0 28 70', [28, 70], 'at (132,122) / (160,122) of bld-school; hinge on the outer edge: scaleX → 0');
  reg(['prop-table-polling'], '0 0 200 60', [200, 60], 'top y 0–12; members stand behind it, feet on y 12');
  reg(['prop-shrub'], '0 0 40 32', [32, 25.6], 'ground y 31; sways'); reg(['prop-hedge'], '0 0 120 36', [120, 36], 'ground y 33; five round puffs');
  for (const id of ['pr', 'pm', 'par', 'cit', 'min', 'min-b', 'leader', 'leader-b']) S['head-' + id] = { vb: [15, 9, 34, 34], size: [24, 24], note: 'UI chip: the dot fills a circle r 16.8 at (32,26.4)' };
  window.ART = {
    sym: S,
    k: .625, // world units per art unit for characters at their normal 70-unit height; scale props by the same k to keep one world scale
    // Pontos person anchors in the 64×112 character box. In world units at 70 tall: head top 32.5 above the feet, dot centre 16.25 above.
    pontos: { r: 26, centre: [32, 81], headTop: 55, feet: 107, eyeY: 78.4, mouthY: 87.8, hands: { rest: [[5.5, 90.9], [58.5, 90.9]], ...Object.fromEntries(Object.entries(HP).map(([k, v]) => [k, v.slice(0, 2)])) },
      sit: { headTop: 48.6, centre: [32, 72.8], seat: 97 }, desk: { headTop: 16, centre: [50, 42], deskTop: 60 } },
    seat: { vb: [-10, -10, 20, 20], size: 20, r: 5.625, ids: ['dot-f', 'dot-s', 'dot-n'] }, // hemicycle dots
    face: { vb: [-8, -8, 16, 16], moods: 'fsn', blinks: 'ab', acc: [0, 1, 2, 3, 4] }, // small faces (committee, chips)
    // <use> of `id` with height h (world units), centred on cx with its bottom edge on `bottom`. Width follows the viewBox.
    attrs(id, cx, bottom, h) { const [, , w0, h0] = S[id].vb, w = h * w0 / h0; return { href: '#' + id, x: +(cx - w / 2).toFixed(2), y: +(bottom - h).toFixed(2), width: +w.toFixed(2), height: h }; },
    geo: { proj: (lon, lat) => [GX(lon), GY(lat)], note: 'mainland only; the islands in map-pt are insets' },
    color: { ink: INK, muted: '#56625B', line: '#DDE2DE', green: GREEN, red: RED, yellow: YELLOW, yes: '#4E783D', no: '#C0392B', abst: '#C2C8C4',
      pr: PRC, par: PARC, navy: PRC, plum: PARC, citizen: '#C3BAA8' },
  };
})();
