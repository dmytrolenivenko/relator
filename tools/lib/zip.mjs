/**
 * zip.mjs — relator.pt
 *
 * Reads the files inside a .zip (stored or deflated, no zip64), the way IMPIC publishes the Portal BASE
 * contracts on dados.gov.pt. Node's zlib does the inflating; this only walks the zip's own directory.
 * Written here for the same reason as xls.mjs: no third-party code in the data job.
 *
 * Usage: unzip(buffer) → [{ name, data: Buffer }]
 */
import zlib from 'node:zlib';

export function unzip(buf) {
  // End of central directory: the last 0x06054b50 in the final 64 KB (+22 bytes of the record itself).
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('zip: no end of central directory');
  const count = buf.readUInt16LE(eocd + 10), dirOffset = buf.readUInt32LE(eocd + 16);
  if (count === 0xFFFF || dirOffset === 0xFFFFFFFF) throw new Error('zip: zip64 archives are not read here');

  const files = [];
  for (let p = dirOffset, n = 0; n < count; n++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('zip: broken central directory');
    const method = buf.readUInt16LE(p + 10), packed = buf.readUInt32LE(p + 20), size = buf.readUInt32LE(p + 24);
    const nameLen = buf.readUInt16LE(p + 28), extraLen = buf.readUInt16LE(p + 30), commentLen = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const name = buf.subarray(p + 46, p + 46 + nameLen).toString('utf8');
    if (packed === 0xFFFFFFFF || size === 0xFFFFFFFF || local === 0xFFFFFFFF) throw new Error('zip: zip64 entries are not read here');
    if (buf.readUInt32LE(local) !== 0x04034b50) throw new Error(`zip: no local header for ${name}`);
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const raw = buf.subarray(start, start + packed);
    const data = method === 0 ? raw : method === 8 ? zlib.inflateRawSync(raw) : (() => { throw new Error(`zip: compression method ${method} of ${name} is not read here`); })();
    if (data.length !== size) throw new Error(`zip: ${name} is ${data.length} bytes, the directory says ${size}`);
    if (!name.endsWith('/')) files.push({ name, data });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return files;
}
