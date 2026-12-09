// Screenshots of every game's entry steps (party and theme) for a visual check. Usage: node entry-shots.mjs <outDir> [width]
import fs from 'node:fs';
import path from 'node:path';
import { DIST, browser, serve, wait } from './cdp.mjs';

const out = process.argv[2], w = Number(process.argv[3] ?? 390), mobile = w < 700;
fs.mkdirSync(out, { recursive: true });
const srv = await serve(DIST), b = await browser({ width: w, height: mobile ? 1500 : 1100, mobile, port: 9471 });
const js = s => b.evalJs(s);
const shot = async name => { const r = await b.send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(out, `${name}-${w}.png`), Buffer.from(r.result.data, 'base64')); };
try {
  for (const g of ['funil', 'mini', 'cegas', 'maioria', 'claras', 'duo']) {
    await b.send('Page.navigate', { url: `${srv.origin}/vota-tu` }); await wait(1200); await js('sessionStorage.clear()');
    await b.send('Page.navigate', { url: `${srv.origin}/vota-tu?jogo=${g}` }); await wait(2500);
    if (await js(`!!document.querySelector('button[data-act="en-p"]')`)) {
      await js(`document.querySelectorAll('button[data-act="en-p"]')[1]?.click()`); await wait(900); await shot(`${g}-1-partidos`);
      await js(`document.querySelector('[data-act="en-next"]').click()`); await wait(700);
    }
    for (let k = 0; k < 3; k++) { await js(`(() => { const t = [...document.querySelectorAll('[data-act="en-t"]')].find(x => !x.disabled && x.getAttribute('aria-pressed') !== 'true'); t && t.click(); })()`); await wait(500); }
    await shot(`${g}-2-temas`);
    if (g === 'cegas' || g === 'duo') { await js(`document.querySelector('[data-act="en-next"]').click()`); await wait(700); await shot(`${g}-3-proprio`); }
  }
} finally { await b.close(); srv.close(); }
