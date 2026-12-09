/**
 * Browser click-through of the game entry shell on the production build (plan docs/ToDo/plano-abertura-jogos.md; not part of `npm test`).
 *   npm --prefix web run build
 *   CHROME="C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" node tools/test/e2e/entry.mjs [game ...]
 * For each game at 390x844 and 1280x900: open /vota-tu?jogo=<game> with a clean tab, check the step bar and the CTA, tap a party and a theme
 * and check the pane node survived (no redraw), take out one party while «Todos» is on, go through the steps to the opening, check the live
 * line and the skip button, skip, and check the game left the entry. Also: no sideways scroll, no console error.
 */
import { DIST, browser, serve, wait } from './cdp.mjs';

const games = process.argv.slice(2).length ? process.argv.slice(2) : ['funil', 'mini', 'cegas', 'maioria', 'claras', 'duo'];
const srv = await serve(DIST);
let failed = 0;
const fail = m => { failed++; console.log('FAIL', m); };
for (const [w, h, mobile] of [[390, 844, true], [1280, 900, false]]) {
  const b = await browser({ width: w, height: h, mobile, port: 9461 + (mobile ? 0 : 1) });
  const js = s => b.evalJs(s);
  const click = sel => js(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e || e.disabled) return false; e.click(); return true; })()`);
  try {
    for (const g of games) {
      const tag = `${g}@${w}`;
      await b.send('Page.navigate', { url: `${srv.origin}/vota-tu` });
      await wait(1500);
      await js('sessionStorage.clear()');
      await b.send('Page.navigate', { url: `${srv.origin}/vota-tu?jogo=${g}` });
      await wait(2800);
      if (!(await js(`!!document.querySelector('.ent-in')`))) { fail(`${tag}: no entry shell`); continue; }
      const steps = await js(`[...document.querySelectorAll('.ent-st b')].map(x => x.textContent).join(' · ')`);
      console.log(`${tag}: ${steps}`);
      if (!/Já!$/.test(steps)) fail(`${tag}: no goal node`);
      let guard = 0;
      while (guard++ < 5 && !(await js(`!!document.querySelector('.ent-stage')`))) {
        if (await js(`!!document.querySelector('button[data-act="en-p"]')`)) {
          await js(`document.querySelector('.ent-pane').dataset.mark = '1'`);
          const before = await js(`document.querySelector('[data-cta]').textContent`);
          await click('button[data-act="en-p"]');
          await wait(300);
          if (!(await js(`document.querySelector('.ent-pane')?.dataset.mark === '1'`))) fail(`${tag}: a party tap redrew the pane`);
          const after = await js(`document.querySelector('[data-cta]').textContent`);
          console.log(`  CTA after taking one party out: «${before}» → «${after}»`);
          await click('button[data-act="en-p"]'); await wait(200);
        }
        if (await js(`!!document.querySelector('[data-act="en-t"]')`)) {
          await js(`document.querySelector('.ent-pane').dataset.mark = '1'`);
          for (let k = 0; k < 3; k++) { await js(`(() => { const t = [...document.querySelectorAll('[data-act="en-t"]')].find(x => !x.disabled && x.getAttribute('aria-pressed') !== 'true'); t && t.click(); })()`); await wait(150); if (!(await js(`document.querySelector('[data-cta]')?.disabled`))) break; }
          await wait(300);
          if (!(await js(`document.querySelector('.ent-pane')?.dataset.mark === '1'`))) fail(`${tag}: a theme tap redrew the pane`);
        }
        if (await js(`document.querySelector('[data-cta]')?.disabled`)) { fail(`${tag}: CTA disabled: ${await js(`document.querySelector('[data-cta]').textContent`)}`); break; }
        await click('[data-act="en-next"]');
        await wait(500);
      }
      if (!(await js(`!!document.querySelector('.ent-stage')`))) { fail(`${tag}: never reached the opening`); continue; }
      const live = await js(`document.querySelector('.ent-live')?.textContent`);
      if (!/A começar/.test(live ?? '')) fail(`${tag}: no live line`);
      await wait(900);
      if (await js(`document.documentElement.scrollWidth > window.innerWidth + 1`)) fail(`${tag}: sideways scroll in the opening`);
      // funil and duo wait the opening out (it must start the game by itself); the others are skipped by a tap
      if (g === 'funil' || g === 'duo') await wait(3300); else { await click('[data-act="en-skip"]'); await wait(900); }
      if (await js(`!!document.querySelector('.ent-in')`)) fail(`${tag}: still on the entry after skip`); else console.log(g === 'funil' || g === 'duo' ? '  opening → game by itself' : '  opening → skip → game');
      if (await js(`document.documentElement.scrollWidth > window.innerWidth + 1`)) fail(`${tag}: sideways scroll in the game`);
    }
    const errs = b.events.filter(e => e.method === 'Runtime.exceptionThrown' || (e.method === 'Log.entryAdded' && e.params.entry.level === 'error') || (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error'));
    for (const e of errs) fail(`console@${w}: ` + JSON.stringify(e.params).slice(0, 240));
  } finally { await b.close(); }
}
srv.close();
console.log(failed ? `${failed} failure(s)` : 'entry: ok');
process.exit(failed ? 1 : 0);
