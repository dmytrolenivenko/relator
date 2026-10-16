// Minimal PNG decoder + diff (8-bit, non-interlaced RGB/RGBA, which is what Chrome's screenshots are). No dependency.
import zlib from 'node:zlib';
export function decode(buf) {
  let p = 8, w, h, ct, idat = [];
  while (p < buf.length) { const len = buf.readUInt32BE(p), type = buf.toString('ascii', p + 4, p + 8), d = buf.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); ct = d[9]; if (d[8] !== 8 || d[12] !== 0) throw new Error('unsupported png'); }
    if (type === 'IDAT') idat.push(d); p += 12 + len; }
  const bpp = ct === 6 ? 4 : ct === 2 ? 3 : 0; if (!bpp) throw new Error('unsupported colour type ' + ct);
  const raw = zlib.inflateSync(Buffer.concat(idat)), stride = w * bpp, out = Buffer.alloc(h * stride);
  for (let y = 0; y < h; y++) { const f = raw[y * (stride + 1)], src = y * (stride + 1) + 1, dst = y * stride;
    for (let x = 0; x < stride; x++) { const a = x >= bpp ? out[dst + x - bpp] : 0, b = y ? out[dst - stride + x] : 0, c = x >= bpp && y ? out[dst - stride + x - bpp] : 0, v = raw[src + x];
      out[dst + x] = (f === 0 ? v : f === 1 ? v + a : f === 2 ? v + b : f === 3 ? v + ((a + b) >> 1) : v + (() => { const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c); return pa <= pb && pa <= pc ? a : pb <= pc ? b : c; })()) & 255; } }
  return { w, h, bpp, data: out };
}
// share of pixels whose largest channel difference exceeds `tol` (default 12/255: above antialiasing noise, below any real change)
export function diff(a, b, tol = 12) {
  const A = decode(a), B = decode(b); if (A.w !== B.w || A.h !== B.h) return { share: 1, pixels: A.w * A.h, size: true };
  let n = 0; for (let i = 0; i < A.data.length; i += A.bpp) { let m = 0; for (let c = 0; c < 3; c++) m = Math.max(m, Math.abs(A.data[i + c] - B.data[i + c])); if (m > tol) n++; }
  return { share: n / (A.w * A.h), pixels: n };
}
