/**
 * xls.mjs — relator.pt
 *
 * Reads the first sheet of an old Excel file (.xls: BIFF8 inside an OLE2 compound file) into rows of
 * cell values, the way the Ministry of Finance publishes its budget tables on dados.gov.pt.
 * Written here instead of adding a package: the data job runs with deploy secrets and has no
 * third-party code. It reads only what those tables use (shared strings, numbers, RK numbers,
 * cached formula results) and throws on anything it does not understand, so a change in the
 * Ministry's files stops the run instead of publishing a wrong number.
 *
 * Usage: readSheet(buffer) → { name, rows: (string | number | null)[][] }
 */

const SIG = 'd0cf11e0a1b11ae1';
const END = 0xFFFFFFFE, FREE = 0xFFFFFFFF;

/** The bytes of the "Workbook" stream inside the compound file. */
function workbookStream(buf) {
  if (buf.subarray(0, 8).toString('hex') !== SIG) throw new Error('xls: not an OLE2 compound file');
  const secSize = 1 << buf.readUInt16LE(0x1E), miniSize = 1 << buf.readUInt16LE(0x20);
  const cutoff = buf.readUInt32LE(0x38);
  const sector = n => buf.subarray(512 + n * secSize, 512 + (n + 1) * secSize);

  // FAT sectors: the first 109 are listed in the header, the rest in a chain of DIFAT sectors.
  const fatSectors = [];
  for (let i = 0; i < 109; i++) { const s = buf.readUInt32LE(0x4C + 4 * i); if (s !== FREE) fatSectors.push(s); }
  for (let d = buf.readUInt32LE(0x44), n = buf.readUInt32LE(0x48); n-- > 0 && d !== END && d !== FREE;) {
    const s = sector(d);
    for (let i = 0; i < secSize / 4 - 1; i++) { const x = s.readUInt32LE(4 * i); if (x !== FREE) fatSectors.push(x); }
    d = s.readUInt32LE(secSize - 4);
  }
  const fat = [];
  for (const f of fatSectors) { const s = sector(f); for (let i = 0; i < secSize / 4; i++) fat.push(s.readUInt32LE(4 * i)); }
  const chain = (start, table, read) => {
    const parts = [], seen = new Set();
    for (let s = start; s !== END && s !== FREE; s = table[s]) {
      if (seen.has(s) || s >= table.length) throw new Error('xls: broken sector chain');
      seen.add(s); parts.push(read(s));
    }
    return Buffer.concat(parts);
  };

  const dir = chain(buf.readUInt32LE(0x30), fat, sector);
  const entries = [];
  for (let o = 0; o + 128 <= dir.length; o += 128) {
    const nameLen = dir.readUInt16LE(o + 0x40);
    entries.push({
      name: dir.subarray(o, o + Math.max(0, nameLen - 2)).toString('utf16le'),
      type: dir[o + 0x42], start: dir.readUInt32LE(o + 0x74), size: dir.readUInt32LE(o + 0x78)
    });
  }
  const wb = entries.find(e => e.type === 2 && (e.name === 'Workbook' || e.name === 'Book'));
  if (!wb) throw new Error('xls: no Workbook stream');
  if (wb.size >= cutoff) return chain(wb.start, fat, sector).subarray(0, wb.size);

  // Small streams live in the mini stream (owned by the root entry), indexed by the mini FAT.
  const root = entries.find(e => e.type === 5);
  const mini = chain(root.start, fat, sector);
  const miniFatBytes = chain(buf.readUInt32LE(0x3C), fat, sector);
  const miniFat = Array.from({ length: miniFatBytes.length / 4 }, (_, i) => miniFatBytes.readUInt32LE(4 * i));
  return chain(wb.start, miniFat, s => mini.subarray(s * miniSize, (s + 1) * miniSize)).subarray(0, wb.size);
}

/** BIFF records from `pos` to the next EOF: { type, data, pos }. */
function* records(wb, pos) {
  while (pos + 4 <= wb.length) {
    const type = wb.readUInt16LE(pos), len = wb.readUInt16LE(pos + 2);
    const data = wb.subarray(pos + 4, pos + 4 + len);
    yield { type, data, pos };
    pos += 4 + len;
    if (type === 0x000A) return; // EOF
  }
  throw new Error('xls: no EOF record');
}

/** Shared string table: the SST record and its CONTINUE records, read as one run of segments. */
function readSst(segments) {
  let seg = 0, off = 0;
  const left = () => segments[seg].length - off;
  const next = () => { seg++; off = 0; if (seg >= segments.length) throw new Error('xls: shared strings cut short'); };
  const u8 = () => { if (!left()) next(); return segments[seg][off++]; };
  const u16 = () => u8() | (u8() << 8);
  const u32 = () => (u16() | (u16() << 16)) >>> 0;
  const skip = n => { while (n > 0) { if (!left()) next(); const k = Math.min(n, left()); off += k; n -= k; } };

  skip(4); // total string count
  const count = u32();
  const out = [];
  for (let i = 0; i < count; i++) {
    const cch = u16();
    let flags = u8();
    const runs = flags & 0x08 ? u16() : 0;
    const ext = flags & 0x04 ? u32() : 0;
    let s = '', n = cch;
    while (n > 0) {
      // Characters cut by a CONTINUE record resume with a fresh flags byte (8- or 16-bit from there on).
      if (!left()) { next(); flags = segments[seg][off++]; }
      const wide = flags & 0x01, take = Math.min(n, wide ? Math.floor(left() / 2) : left());
      if (take <= 0) throw new Error('xls: shared string split inside a character');
      const bytes = segments[seg].subarray(off, off + take * (wide ? 2 : 1));
      s += wide ? bytes.toString('utf16le') : bytes.toString('latin1');
      off += bytes.length; n -= take;
    }
    skip(4 * runs + ext);
    out.push(s);
  }
  return out;
}

/** A BIFF8 inline string (LABEL / STRING records): 16-bit length, flags byte, characters. */
function inlineString(data, pos) {
  const cch = data.readUInt16LE(pos), wide = data[pos + 2] & 0x01;
  return wide ? data.subarray(pos + 3, pos + 3 + 2 * cch).toString('utf16le') : data.subarray(pos + 3, pos + 3 + cch).toString('latin1');
}

/** RK: a compressed number (30-bit integer, or the top 30 bits of a double), optionally × 100. */
function rk(v) {
  let x;
  if (v & 0x02) x = v >> 2;
  else { const b = Buffer.alloc(8); b.writeUInt32LE((v & 0xFFFFFFFC) >>> 0, 4); x = b.readDoubleLE(0); }
  return v & 0x01 ? x / 100 : x;
}

export function readSheet(buf) {
  const wb = workbookStream(buf);
  const sheets = [];
  let sst = [], sstParts = null;
  const first = wb.readUInt16LE(0);
  if (first !== 0x0809 || wb.readUInt16LE(4 + 0) !== 0x0600) throw new Error('xls: not a BIFF8 workbook');

  for (const r of records(wb, 0)) {
    if (sstParts && r.type !== 0x003C) { sst = readSst(sstParts); sstParts = null; }
    if (r.type === 0x0085) {
      const nameLen = r.data[6], wide = r.data[7] & 0x01;
      sheets.push({ offset: r.data.readUInt32LE(0), name: wide ? r.data.subarray(8, 8 + 2 * nameLen).toString('utf16le') : r.data.subarray(8, 8 + nameLen).toString('latin1') });
    } else if (r.type === 0x00FC) sstParts = [r.data];
    else if (r.type === 0x003C && sstParts) sstParts.push(r.data);
  }
  if (sstParts) sst = readSst(sstParts);
  if (!sheets.length) throw new Error('xls: no sheet');

  const rows = [];
  const put = (row, col, v) => { (rows[row] ??= [])[col] = v; };
  let pendingFormula = null;
  for (const { type, data } of records(wb, sheets[0].offset)) {
    if (type === 0x00FD) put(data.readUInt16LE(0), data.readUInt16LE(2), sst[data.readUInt32LE(6)] ?? (() => { throw new Error('xls: shared string index out of range'); })());
    else if (type === 0x0203) put(data.readUInt16LE(0), data.readUInt16LE(2), data.readDoubleLE(6));
    else if (type === 0x027E) put(data.readUInt16LE(0), data.readUInt16LE(2), rk(data.readUInt32LE(6)));
    else if (type === 0x00BD) {
      const row = data.readUInt16LE(0), c0 = data.readUInt16LE(2), c1 = data.readUInt16LE(data.length - 2);
      for (let c = c0; c <= c1; c++) put(row, c, rk(data.readUInt32LE(4 + 6 * (c - c0) + 2)));
    } else if (type === 0x0204) put(data.readUInt16LE(0), data.readUInt16LE(2), inlineString(data, 6));
    else if (type === 0x0006) {
      const row = data.readUInt16LE(0), col = data.readUInt16LE(2);
      if (data.readUInt16LE(12) !== 0xFFFF) put(row, col, data.readDoubleLE(6));
      else if (data[6] === 0x00) pendingFormula = { row, col };          // string result: in the next STRING record
      else if (data[6] === 0x03) put(row, col, '');                       // empty string
      else throw new Error(`xls: formula result of a kind not read here (${data[6]}) at row ${row + 1}`);
    } else if (type === 0x0207 && pendingFormula) { put(pendingFormula.row, pendingFormula.col, inlineString(data, 0)); pendingFormula = null; }
    else if (type === 0x0201 || type === 0x0205) { /* BLANK, BOOLERR: nothing these tables need */ }
  }
  return { name: sheets[0].name, rows: Array.from(rows, r => Array.from(r ?? [], v => v ?? null)) };
}
