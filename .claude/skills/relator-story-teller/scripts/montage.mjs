// A labelled contact sheet of screenshots: read one image instead of seventeen (headless Edge; Node 22+, no dependencies).
//   node montage.mjs <out.png> <cols> <cellWidthPx> img1.png img2.png ...   (3 columns × 520 px reads well for PC frames, 6 × 260 for phone)
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const [, , out, colsA, cwA, ...imgs] = process.argv, cols = +colsA, cw = +cwA;
const html = `<!doctype html><body style="margin:0;background:#888;font:12px sans-serif"><div style="display:grid;grid-template-columns:repeat(${cols},${cw}px);gap:4px;padding:4px">` +
  imgs.map(i => `<div style="position:relative"><img src="${pathToFileURL(path.resolve(i)).href}" style="width:${cw}px;display:block"><b style="position:absolute;left:2px;top:2px;background:#000;color:#fff;padding:1px 4px">${path.basename(i, '.png')}</b></div>`).join('') + '</div></body>';
const tmp = path.resolve(path.dirname(out), '_montage.html'); fs.writeFileSync(tmp, html);
const EDGE = process.env.EDGE || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', port = 9471;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const proc = spawn(EDGE, ['--headless=new', `--remote-debugging-port=${port}`, '--allow-file-access-from-files', '--user-data-dir=' + (process.env.TEMP || '/tmp') + '/edge-mont', 'about:blank'], { stdio: 'ignore' });
let tabs; for (let i = 0; i < 40; i++) { try { tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (tabs.find(t => t.type === 'page')) break; } catch {} await sleep(250); }
const ws = new WebSocket(tabs.find(t => t.type === 'page').webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
let id = 0; const pend = new Map(); ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } };
const send = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: cols * (cw + 4) + 4, height: 400, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: pathToFileURL(tmp).href }); await sleep(1500);
const h = (await send('Runtime.evaluate', { expression: 'document.body.scrollHeight', returnByValue: true })).result.result.value;
await send('Emulation.setDeviceMetricsOverride', { width: cols * (cw + 4) + 4, height: h, deviceScaleFactor: 1, mobile: false }); await sleep(500);
fs.writeFileSync(out, Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).result.data, 'base64'));
ws.close(); proc.kill();
