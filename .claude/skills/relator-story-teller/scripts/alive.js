// Every rest frame must have something moving when the reader stops (craft.md: "one quiet ambient loop visible").
// Use as shoot.mjs's EVAL (it runs in the page after the shots; answer the taps with PRE first so the appended steps exist):
//   EVAL="$(cat scripts/alive.js)" node scripts/shoot.mjs page.html out x 0 phone      (then again with pc)
// Prints "all >= 2", or the steps ("12:1") with fewer than 2 ambient loops (SMIL animate / animateTransform / animateMotion) that are
// on screen and not hidden by a faded ancestor. It does not see what lies under an opaque panel: read the frames as well.
(async () => { const raf = () => new Promise(r => requestAnimationFrame(() => r())); const out = [];
  const vis = el => { for (let e = el.parentElement; e && e.tagName !== 'svg'; e = e.parentElement) { const cs = getComputedStyle(e);
      if (+cs.opacity < .05 || cs.display === 'none' || e.getAttribute('visibility') === 'hidden') return false; } return true; };
  for (let k = 1; k < STOPS.length; k++) { STEP = true; SI = k; master.time(STOPS[k]); await raf(); await raf();
    let n = 0; for (const a of document.querySelectorAll('#svg animate, #svg animateTransform, #svg animateMotion')) { const t = a.parentElement; if (!vis(t) && !vis(a)) continue;
      const r = t.getBoundingClientRect(); if (r.width + r.height < 1 || r.right < 0 || r.bottom < 0 || r.left > innerWidth || r.top > innerHeight) continue; n++; }
    out.push(n); }
  return out.map((n, i) => (i + 1) + ':' + n).filter(s => +s.split(':')[1] < 2).join(' ') || 'all >= 2'; })()
