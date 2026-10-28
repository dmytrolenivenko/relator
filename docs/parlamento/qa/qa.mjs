// QA harness for the three explainer parts. Real headless Edge over CDP (no extra dependency; Node 22 global WebSocket).
//   node qa/qa.mjs [part=1|2|3|all] [--only=pacing,rewind,fps] [--samples=24] [--fpsSeconds=20]
// Writes qa/out/report.json and qa/out/fail-*.png for any rewind mismatch. Exit code 1 if anything failed.
// Opens the live parts in web/public/explicador/ (the only copy; this folder keeps the docs and tools).
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { diff } from './pngdiff.mjs';
import { pathToFileURL, fileURLToPath } from 'node:url';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const OUT = HERE + 'out/'; fs.mkdirSync(OUT, { recursive: true });
const EDGE = process.env.EDGE || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const args = process.argv.slice(2);
const opt = (k, d) => (args.find(a => a.startsWith('--' + k + '=')) || '').split('=')[1] ?? d;
const PARTS = { 1: '1-partidos.html', 2: '2-governo.html', 3: '3-lei.html' };
const wanted = (args.find(a => /^[123]$|^all$/.test(a)) || 'all');
const parts = wanted === 'all' ? [1, 2, 3] : [+wanted];
const IDLE_OFF = opt('idle', 'on') === 'off', VP = opt('vp', 'all');
const only = opt('only', 'pacing,rewind,fps').split(',');
const SAMPLES = +opt('samples', 24), FPS_SECONDS = +opt('fpsSeconds', 20);
const VIEWPORTS = [{ name: 'phone', width: 390, height: 760, dpr: 2, mobile: true }, { name: 'desktop', width: 1440, height: 900, dpr: 1, mobile: false }];
const port = +(process.env.CDP_PORT || 9444);
const sleep = ms => new Promise(r => setTimeout(r, ms));

const proc = spawn(EDGE, ['--headless=new', `--remote-debugging-port=${port}`, '--allow-file-access-from-files', '--hide-scrollbars',
  '--user-data-dir=' + process.env.TEMP + '/edge-qa-' + port, 'about:blank'], { stdio: 'ignore' });
let tabs; for (let i = 0; i < 40; i++) { try { tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (tabs.find(t => t.type === 'page')) break; } catch {} await sleep(250); }
const ws = new WebSocket(tabs.find(t => t.type === 'page').webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
let id = 0; const pend = new Map(); let errors = [];
ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); }
  if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
  if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errors.push('console.error ' + d.params.args.map(a => a.value ?? a.description).join(' '));
  if (d.method === 'Network.loadingFailed') errors.push('network ' + (d.params.errorText || '') + ' ' + (d.params.requestId || '')); };
const send = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const js = async expr => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.result?.exceptionDetails) { errors.push('eval: ' + (r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text)); return undefined; } return r.result?.result?.value; };
const shot = async () => (await send('Page.captureScreenshot', { format: 'png' })).result.data;
await send('Runtime.enable'); await send('Page.enable'); await send('Network.enable');

async function open(part, vp, throttle = 1) {
  await send('Emulation.setDeviceMetricsOverride', { width: vp.width, height: vp.height, deviceScaleFactor: vp.dpr, mobile: vp.mobile });
  await send('Emulation.setTouchEmulationEnabled', { enabled: vp.mobile });
  await send('Emulation.setCPUThrottlingRate', { rate: throttle });
  errors = [];
  await send('Page.navigate', { url: pathToFileURL(HERE + '../../../web/public/explicador/' + PARTS[part]).href + (process.env.QS || '') });
  for (let i = 0; i < 60; i++) { await sleep(250); if (await js(`typeof master !== 'undefined' && document.documentElement.classList.contains('ready')`)) break; }
  await sleep(500);
  return await js(`typeof master !== 'undefined'`);
}
// scroll instantly, then wait until the follow-ease and the settle snap have both finished
async function goto(y) {
  await js(`scrollTo(0, ${y})`);
  await sleep(120);
  for (let i = 0; i < 60; i++) { await sleep(100); const d = await js(`Math.abs(TARGET - master.time())`); if (d !== undefined && d < .0006) { await sleep(450); if (await js(`Math.abs(TARGET - master.time())`) < .0006) return; } }
}

const FREEZE_IDLE = `document.querySelectorAll('svg').forEach(s => { s.pauseAnimations && s.pauseAnimations(); s.setCurrentTime && s.setCurrentTime(0); });
  const st = document.createElement('style'); st.textContent = '*{animation:none!important}'; document.head.appendChild(st);`;
// the page un-pauses its ambient motion 250 ms after scrolling stops (engine.js setAmbient), so the rewind pass re-pauses at time 0 right before every screenshot
const REFREEZE = `document.querySelectorAll('svg').forEach(s => { s.pauseAnimations && s.pauseAnimations(); s.setCurrentTime && s.setCurrentTime(0); })`;
const report = { when: new Date().toISOString(), samples: SAMPLES, parts: {} };
let failed = false;
for (const part of parts) {
  const P = report.parts[part] = {};
  for (const vp of VIEWPORTS.filter(v => VP === 'all' || v.name === VP)) {
    const R = P[vp.name] = {};
    const ok = await open(part, vp);
    if (!ok) { R.fatal = 'engine did not start'; failed = true; R.errors = errors.slice(); console.log(`part ${part} ${vp.name}: ENGINE DID NOT START`, errors.slice(0, 3)); continue; }
    R.loadErrors = errors.slice(); if (errors.length) failed = true;
    const maxY = await js(`document.documentElement.scrollHeight - innerHeight`);
    R.scrollPx = maxY; R.masterSeconds = +(await js(`master.duration()`)).toFixed(2);

    if (only.includes('pacing')) {
      const segs = await js(`JSON.stringify(segs.map((s, i) => ({ i, t0: s.t0, dur: s.dur, px: s.sp.offsetHeight })))`).then(JSON.parse);
      const vh = vp.height;
      R.pacing = segs.map(s => ({ seg: s.i, t0: +s.t0.toFixed(2), seconds: +s.dur.toFixed(2), screens: +(s.px / vh).toFixed(2), screensPerSecond: s.dur > 0 ? +(s.px / vh / s.dur).toFixed(2) : null }));
      const sl = R.pacing.filter(s => s.screensPerSecond != null).sort((a, b) => b.screensPerSecond - a.screensPerSecond);
      R.pacingSummary = { totalScreens: +(maxY / vh).toFixed(1), medianScreensPerSecond: sl.length ? sl[Math.floor(sl.length / 2)].screensPerSecond : null, slowest: sl.slice(0, 3) };
    }

    if (only.includes('rewind')) {
      const ys = Array.from({ length: SAMPLES }, (_, k) => Math.round(maxY * (k + .5) / SAMPLES));
      const fwd = [], bwd = [];
      // idle motion (blinks, breathing, swaying lamps, the hint arrow) runs on the wall clock, not on scroll: freeze it so only scroll-driven state is compared
      await js(FREEZE_IDLE);
      await goto(0);
      for (const y of ys) { await goto(y); await js(REFREEZE); fwd.push({ y, t: +(await js(`master.time()`)).toFixed(4), img: await shot() }); }
      await goto(maxY);
      for (const y of [...ys].reverse()) { await goto(y); await js(REFREEZE); bwd.unshift({ y, t: +(await js(`master.time()`)).toFixed(4), img: await shot() }); }
      const bad = [];
      for (let k = 0; k < ys.length; k++) { const d = diff(Buffer.from(fwd[k].img, 'base64'), Buffer.from(bwd[k].img, 'base64')); fwd[k].share = d.share; if (d.share > .0005 || fwd[k].t !== bwd[k].t) bad.push(k); }
      // re-shoot the mismatches so they can be looked at: forward image, then backward image
      for (const k of bad.slice(0, 6)) {
        await goto(0); await goto(ys[k]); fs.writeFileSync(`${OUT}fail-p${part}-${vp.name}-s${k}-fwd.png`, Buffer.from(await shot(), 'base64'));
        await goto(maxY); await goto(ys[k]); fs.writeFileSync(`${OUT}fail-p${part}-${vp.name}-s${k}-bwd.png`, Buffer.from(await shot(), 'base64'));
      }
      R.rewind = { samples: ys.length, mismatches: bad.length, at: bad.map(k => ({ sample: k, y: ys[k], tFwd: fwd[k].t, tBwd: bwd[k].t, changedPixels: +(fwd[k].share * 100).toFixed(3) + '%' })), worstShare: +(Math.max(...fwd.map(f => f.share || 0)) * 100).toFixed(4) + '%' };
      if (bad.length) failed = true;
    }

    if (only.includes('dead')) {
      // dead scroll: steps of a quarter screen; a run of frames that look the same is a stretch where scrolling changes nothing on screen
      await js(FREEZE_IDLE); const step = Math.round(vp.height / 4), runs = []; let prev = null, start = null, last = null;
      for (let y = 0, k = 0; y <= maxY; y += step, k++) {
        await goto(y); await js(REFREEZE); const img = await shot(), t = +(await js('master.time()')).toFixed(2);
        const same = prev && diff(Buffer.from(prev, 'base64'), Buffer.from(img, 'base64')).share < .0005;
        if (same) { if (!start) start = { y: y - step, t: last }; last = t; } else { if (start) runs.push({ fromY: start.y, toY: y - step, screens: +((y - step - start.y) / vp.height).toFixed(2), tFrom: start.t, tTo: last }); start = null; }
        prev = img; last = t; }
      if (start) runs.push({ fromY: start.y, toY: maxY, screens: +((maxY - start.y) / vp.height).toFixed(2), tFrom: start.t, tTo: last });
      R.dead = { stepPx: step, runs: runs.filter(r => r.screens >= .5), totalDeadScreens: +runs.reduce((a, r) => a + r.screens, 0).toFixed(1), ofScreens: +(maxY / vp.height).toFixed(1) };
      console.log('  dead scroll: ' + R.dead.totalDeadScreens + ' of ' + R.dead.ofScreens + ' screens; runs >= 0.5 screen: ' + R.dead.runs.map(r => r.screens + '@' + r.tFrom + 's').join(', '));
    }

    if (only.includes('fps')) {
      R.fps = {};
      for (const throttle of [1, 4]) {
        await open(part, vp, throttle);
        if (IDLE_OFF) await js(FREEZE_IDLE);
        await goto(0);
        const r = await js(`new Promise(res => { const max = document.documentElement.scrollHeight - innerHeight, T = ${FPS_SECONDS * 1000}; const d = []; let last = 0, t0 = 0;
          function f(now) { if (!t0) { t0 = now; last = now; } else { d.push(now - last); last = now; } const p = Math.min(1, (now - t0) / T); scrollTo(0, max * p); if (p < 1) requestAnimationFrame(f); else res(d); }
          requestAnimationFrame(f); })`);
        if (!r) { R.fps['x' + throttle] = { error: 'no data' }; failed = true; continue; }
        const s = [...r].sort((a, b) => a - b), avg = r.reduce((a, b) => a + b, 0) / r.length;
        R.fps['x' + throttle] = { frames: r.length, avgFps: +(1000 / avg).toFixed(1), p95ms: +s[Math.floor(s.length * .95)].toFixed(1), worstMs: +s[s.length - 1].toFixed(1), over33ms: r.filter(x => x > 33.4).length, over50ms: r.filter(x => x > 50).length };
      }
      await open(part, vp, 1);
    }
    console.log(`part ${part} ${vp.name}: ${R.scrollPx}px, ${R.masterSeconds}s` + (R.pacingSummary ? `, median ${R.pacingSummary.medianScreensPerSecond} screens/s` : '') +
      (R.rewind ? `, rewind ${R.rewind.mismatches}/${R.rewind.samples} mismatches` : '') + (R.fps ? `, fps x1 ${R.fps.x1?.avgFps} x4 ${R.fps.x4?.avgFps}` : '') + (R.loadErrors.length ? `, ERRORS ${R.loadErrors.length}` : ''));
  }
}
fs.writeFileSync(OUT + 'report.json', JSON.stringify(report, null, 1));
console.log(failed ? 'FAILED (see qa/out/report.json)' : 'PASSED');
ws.close(); proc.kill(); process.exit(failed ? 1 : 0);
