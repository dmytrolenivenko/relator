/**
 * pdf-text.mjs — relator.pt
 *
 * The text of a PDF whose pages are plain Flate-compressed content streams with simple (one byte per
 * letter, Windows-1252) fonts, as the CNE's «Esclarecimentos» are. No dependency: Node's zlib inflates
 * every stream, and the text-showing operators (Tj, TJ, ', ") are read in file order. A new line starts
 * where the text matrix moves down (Tm / Td / TD / T*). Anything else a reader would need (images,
 * columns, other encodings) is not handled: a file that yields no text at all throws, so the step
 * stops instead of publishing from an empty read.
 */
import zlib from 'node:zlib';

const CP1252 = new TextDecoder('windows-1252');

/** The bytes of a PDF literal string «(…)», escapes resolved, as Windows-1252 text. */
function literal(s) {
  const out = [];
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c !== 92) { out.push(c); continue; } // not a backslash
    const n = s[++i];
    if (n >= '0' && n <= '7') { let v = n; while (v.length < 3 && s[i + 1] >= '0' && s[i + 1] <= '7') v += s[++i]; out.push(parseInt(v, 8) & 255); }
    else if (n === 'n') out.push(10); else if (n === 'r') out.push(13); else if (n === 't') out.push(9);
    else if (n === 'b') out.push(8); else if (n === 'f') out.push(12);
    else if (n === '\n' || n === '\r') { if (n === '\r' && s[i + 1] === '\n') i++; } // a line continuation
    else out.push(n.charCodeAt(0));
  }
  return CP1252.decode(Uint8Array.from(out));
}

/** Every «(…)» string and every kerning number of one TJ array, in order. */
function tjArray(body) {
  let text = '';
  const re = /\(((?:\\.|[^\\)])*)\)|(-?\d+(?:\.\d+)?)/gs;
  for (const m of body.matchAll(re)) {
    if (m[1] !== undefined) text += literal(m[1]);
    else if (Number(m[2]) < -200 && !text.endsWith(' ')) text += ' '; // a gap as wide as a space
  }
  return text;
}

/** One decoded content stream → lines of text. */
function streamLines(content) {
  const lines = [];
  let cur = '', y = null;
  const flush = () => { if (cur.trim()) lines.push(cur.replace(/\s+/g, ' ').trim()); cur = ''; };
  const tok = /(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+Tm|(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+T[dD]|T\*|\[((?:\\.|[^\]\\])*)\]\s*TJ|\(((?:\\.|[^\\)])*)\)\s*(?:Tj|'|")|\bBT\b|\bET\b/gs;
  for (const m of content.matchAll(tok)) {
    if (m[6] !== undefined) { const ny = Number(m[6]); if (y === null || Math.abs(ny - y) > 1) flush(); y = ny; }
    else if (m[8] !== undefined) { if (Math.abs(Number(m[8])) > 1) { flush(); y = null; } }
    else if (m[0] === 'T*') { flush(); y = null; }
    else if (m[9] !== undefined) cur += tjArray(m[9]);
    else if (m[10] !== undefined) cur += literal(m[10]);
    else if (m[0] === 'ET') { flush(); y = null; }
  }
  flush();
  return lines;
}

/** The text of the whole file, one line per text line, streams in file order. */
export function pdfText(buf) {
  const s = buf.toString('latin1'), lines = [];
  for (const m of s.matchAll(/stream\r?\n/g)) {
    const a = m.index + m[0].length, b = s.indexOf('endstream', a);
    if (b < 0) continue;
    let content;
    for (const cut of [0, 1, 2]) { try { content = zlib.inflateSync(buf.subarray(a, b - cut)).toString('latin1'); break; } catch { /* not Flate, or the end bytes */ } }
    if (!content || !/\bBT\b/.test(content)) continue;
    lines.push(...streamLines(content));
  }
  if (!lines.length) throw new Error('PDF: no text could be read (a different encoding, or not a PDF).');
  return lines.join('\n');
}
