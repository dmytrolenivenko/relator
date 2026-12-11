import fs from 'node:fs';
export function ed(p, pairs) {
  let s = fs.readFileSync(p, 'utf8'); const crlf = s.includes('\r\n'); s = s.replace(/\r\n/g, '\n');
  for (const [a, b] of pairs) { const n = s.split(a).length - 1; if (n !== 1) { console.error('NO MATCH x' + n + ' in ' + p + ': ' + a.slice(0, 70)); process.exitCode = 1; continue; } s = s.replace(a, () => b); }
  fs.writeFileSync(p, crlf ? s.replace(/\n/g, '\r\n') : s);
}
