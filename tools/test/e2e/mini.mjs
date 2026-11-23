/**
 * Browser play-through of «Questionário · 10 perguntas» on the production build (not part of `npm test`: needs a browser and a build).
 *   npm --prefix web run build
 *   CHROME="C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" node tools/test/e2e/mini.mjs [card ...]
 * For each card (default: casa saude imigracao) at 390x844: open /vota-tu?jogo=mini, pick the card, start, answer ten questions (Sim, Não,
 * Sim, …), read the points line and the card after each answer, then the result. Fails on a console error, on a question over 20 words, on a
 * missing card, or when the game does not reach the result.
 */
import fs from 'node:fs';
import path from 'node:path';
import { DIST, ROOT, browser, serve, wait } from './cdp.mjs';

const cards = process.argv.slice(2).length ? process.argv.slice(2) : ['casa', 'saude', 'imigracao'];
const label = { casa: 'Casa', saude: 'Saúde', salario: 'Trabalho e custo de vida', impostos: 'Impostos', pensoes: 'Reforma e idosos', filhos: 'Filhos e escola', seguranca: 'Segurança e justiça', imigracao: 'Imigração' };
const srv = await serve(DIST), b = await browser({ width: 390, height: 844, mobile: true, port: 9447 });
let failed = 0;
const fail = m => { failed++; console.log('FAIL', m); };
const click = sel => b.evalJs(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e || e.disabled) return false; e.click(); return true; })()`);
const text = sel => b.evalJs(`document.querySelector(${JSON.stringify(sel)})?.innerText ?? null`);
try {
  for (const card of cards) {
    await b.send('Page.navigate', { url: `${srv.origin}/vota-tu?jogo=mini` });
    await wait(2500);
    const picked = await b.evalJs(`(() => { const t = [...document.querySelectorAll('.vt .tile')].find(x => x.innerText.includes(${JSON.stringify(label[card])})); if (!t) return false; t.click(); return true; })()`);
    if (!picked) { fail(`${card}: tile not found`); continue; }
    await wait(400);
    console.log(`${card}: ${await text('.mini-count')}`);
    if (!(await click('[data-act="go"]'))) { fail(`${card}: Começar disabled`); continue; }
    for (let i = 0; i < 10; i++) {
      await wait(250);
      const q = await text('.mini-q');
      if (!q) { fail(`${card}: no question at ${i + 1}`); break; }
      if (q.split(/\s+/).length > 20) fail(`${card}: question over 20 words: ${q}`);
      await click(`[data-act="ans"][data-arg="${i % 2 ? 'C' : 'F'}"]`);
      await wait(900);
      const pts = await text('.mini-pts'), head = await text('.q-head');
      if (!pts) fail(`${card}: no points line after ${q}`);
      if (!head) fail(`${card}: no card after ${q}`);
      if (i === 0) console.log(`  1. ${q}\n     ${pts?.replace(/\n/g, ' · ')}\n     ${head?.slice(0, 140).replace(/\n/g, ' ')}`);
      if (!(await click('[data-act="next"]'))) { fail(`${card}: no next at ${i + 1}`); break; }
    }
    await wait(500);
    const end = await text('.endscr');
    if (!end || !/isto decidiu/i.test(end)) fail(`${card}: no result screen`); else console.log(`  result: ${end.split('\n').filter(Boolean).slice(0, 3).join(' | ')}`);
    const shot = await b.send('Page.captureScreenshot', { format: 'png' });
    const dir = path.join(ROOT, 'tools', 'perguntas', 'shots'); fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, `${card}-result.png`), Buffer.from(shot.result.data, 'base64'));
  }
  const errs = b.events.filter(e => e.method === 'Runtime.exceptionThrown' || (e.method === 'Log.entryAdded' && e.params.entry.level === 'error') || (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error'));
  for (const e of errs) fail('console: ' + JSON.stringify(e.params).slice(0, 200));
} finally { await b.close(); srv.close(); }
console.log(failed ? `${failed} failure(s)` : 'mini: ok');
process.exit(failed ? 1 : 0);
