// Screenshot an explainer at given master-timeline times, on phone and/or PC (headless Edge over CDP; Node 22+, no dependencies).
//   node shoot.mjs <page.html> <outDir> <tag> <t1,t2,...> [phone|pc|both] [query]
// Env:
//   PRE  = JS run after load, before any shot: answer the taps so later segments exist, e.g. Relator Part 3:
//          PRE="(() => { $$('#ideas button')[0].click(); deal.ponte='yes'; deal.oliveira='yes'; $('#goVote').onclick(); return 1; })()"
//   EVAL = JS run after the last shot; its result is printed (probe state, sizes...)
//   EDGE = path to msedge.exe (or chrome.exe) if not the default
// Prints the segments as [t0, dur] (phone pass), and any page exceptions. Writes <outDir>/<tag>-<vp>-<t>.png.
// Time → scroll: the engine's own mapping (segs[k].sp spacers), then waits until master.time() has caught up with TARGET.
// Step mode (a part with rest() calls): pass `stops` instead of times to shoot every rest frame as the reader sees it (caption,
// nav pill, end card); explicit times still work. `#N` in [query] opens step N.
// Note: document.elementFromPoint is no use for "what draws this pixel": it hits opacity-0 groups. Bisect by hiding groups instead.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
const [, , page, out, tag, timesArg, which = 'both', qs = ''] = process.argv;
if (!timesArg) { console.log('usage: node shoot.mjs <page.html> <outDir> <tag> <t1,t2,...> [phone|pc|both] [query]'); process.exit(1); }
fs.mkdirSync(out, { recursive: true });
const EDGE = process.env.EDGE || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', port = 9461;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const proc = spawn(EDGE, ['--headless=new', `--remote-debugging-port=${port}`, '--allow-file-access-from-files', '--hide-scrollbars',
  '--user-data-dir=' + (process.env.TEMP || '/tmp') + '/edge-shoot-' + port, 'about:blank'], { stdio: 'ignore' });
let tabs; for (let i = 0; i < 40; i++) { try { tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (tabs.find(t => t.type === 'page')) break; } catch {} await sleep(250); }
const ws = new WebSocket(tabs.find(t => t.type === 'page').webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
let id = 0; const pend = new Map(), errors = [];
ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); }
  if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text); };
const send = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const js = async e => (await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true })).result?.result?.value;
await send('Runtime.enable'); await send('Page.enable');
const VPS = { phone: { width: 390, height: 760, deviceScaleFactor: 1.5, mobile: true }, pc: { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false } };
const times = timesArg === 'stops' ? [] : timesArg.split(',').map(Number);
for (const v of which === 'both' ? ['phone', 'pc'] : [which]) {
  await send('Emulation.setDeviceMetricsOverride', VPS[v]);
  await send('Page.navigate', { url: pathToFileURL(page).href + qs });
  for (let i = 0; i < 60; i++) { await sleep(250); if (await js(`typeof master !== 'undefined' && typeof segs !== 'undefined' && segs.length > 0`)) break; }
  await sleep(1200);
  if (process.env.PRE) { await js(process.env.PRE); await sleep(1500); }
  if (v === 'phone' || which === 'pc') console.log('segments', JSON.stringify(await js(`segs.map(s => [+s.t0.toFixed(2), +s.dur.toFixed(2)])`)));
  // step mode (engine STEPS): `stops` as the times shoots every rest frame; a time on a rest frame is reached through the stepper
  // itself (captions, nav and end card exactly as the reader sees them), any other time by parking the stepper and setting time
  const step = await js(`typeof STEP !== 'undefined' && STEP`);
  const list = timesArg === 'stops' ? (step ? await js(`STOPS.map(s => +s.toFixed(2))`) : []) : times;
  if (timesArg === 'stops') console.log(step ? `stops (${list.length})` : 'not in step mode: no stops', JSON.stringify(list));
  for (const t of list) {
    if (step) { await js(`(() => { const k = STOPS.findIndex(s => Math.abs(s - ${t}) < .006);
      if (k >= 0) { STEP = true; SI = k; master.time(STOPS[k]); } else { STEP = false; TARGET = ${t}; master.time(${t}); } })()`);
      await sleep(900); const img = (await send('Page.captureScreenshot', { format: 'png' })).result.data;
      fs.writeFileSync(`${out}/${tag}-${v}-${String(t).replace('.', '_')}.png`, Buffer.from(img, 'base64')); continue; }
    const y = await js(`(() => { const t = ${t}, vh = innerHeight; for (let k = 0; k < segs.length; k++) { const s = segs[k], last = k === segs.length - 1;
      if (t <= s.t0 + s.dur + 1e-6 || last) { const h = s.sp.offsetHeight - (last ? vh : 0); return s.sp.offsetTop + Math.min(1, (t - s.t0) / s.dur) * h; } } })()`);
    await js(`scrollTo(0, ${y})`); await sleep(150);
    for (let i = 0; i < 80; i++) { await sleep(100); if (await js(`Math.abs(TARGET - master.time())`) < .0006) break; }
    await sleep(700);
    const img = (await send('Page.captureScreenshot', { format: 'png' })).result.data;
    fs.writeFileSync(`${out}/${tag}-${v}-${String(t).replace('.', '_')}.png`, Buffer.from(img, 'base64'));
  }
}
if (process.env.EVAL) console.log('EVAL', JSON.stringify(await js(process.env.EVAL)));
if (errors.length) console.log('ERRORS', errors);
ws.close(); proc.kill();
