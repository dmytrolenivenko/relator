import test from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import { completeSessions, sessionsIn, archiveDay, archiveKey, withAllSessions, SEED } from '../lib/iniciativas-sessoes.mjs';

const ini = (IniId, IniSel, title = `t${IniId}`) => ({ IniId, IniSel, IniTitulo: title });
const FULL = [ini(1, '1'), ini(2, '1'), ini(3, '2', 'old title')];
const CUT = [ini(3, '2', 'new title'), ini(4, '2')];

test('a cut file gets the sessions it lacks from the kept copy, the fresh file wins for the ids it has', () => {
  const { list, filled, added } = completeSessions(CUT, FULL);
  assert.deepEqual(filled, ['1']);
  assert.equal(added, 2);
  assert.deepEqual(list.map(x => x.IniId).sort(), [1, 2, 3, 4]);
  assert.equal(list.find(x => x.IniId === 3).IniTitulo, 'new title');
});

test('a full file is left as it is, and so is a file with no kept copy', () => {
  assert.deepEqual(completeSessions(FULL, FULL), { list: FULL, filled: [], added: 0 });
  assert.deepEqual(completeSessions(CUT, null), { list: CUT, filled: [], added: 0 });
  // A new session (3) the copy has not seen yet is not a cut.
  const next = [...FULL, ini(5, '3')];
  assert.equal(completeSessions(next, FULL).filled.length, 0);
});

test('sessions and keys', () => {
  assert.deepEqual(sessionsIn([ini(1, '2'), ini(2, '10'), ini(3, '1')]), ['1', '2', '10']);
  const key = archiveKey('XVII', '2026-12-23', '8f4c15956340abcdef');
  assert.equal(key, SEED.XVII);
  assert.equal(archiveDay(key), '2026-12-23');
});

test('withAllSessions: a cut download is completed from the copy the published receipt names, with a note', async () => {
  const key = 'fontes/ar-iniciativas/XVII/2026-12-27-aaaaaaaaaaaa.json.gz';
  const download = async url => { assert.ok(url.endsWith(key)); return zlib.gzipSync(Buffer.from(JSON.stringify(FULL))); };
  const { buf, meta } = await withAllSessions(Buffer.from(JSON.stringify(CUT)), { legislature: 'XVII', previous: { archive: key }, download });
  assert.equal(JSON.parse(buf).length, 4);
  assert.equal(meta.mergedFrom.archive, key);
  assert.deepEqual(meta.mergedFrom.sessions, ['1']);
  assert.match(meta.note, /2 iniciativas da 1\.ª sessão/);
});

test('withAllSessions: a full download is kept unchanged and names the copy (no R2 secrets: the known one carries on)', async () => {
  const key = 'fontes/ar-iniciativas/XVII/2026-12-27-aaaaaaaaaaaa.json.gz';
  delete process.env.VP_R2_ACCESS_KEY_ID; delete process.env.VP_R2_SECRET_ACCESS_KEY;
  const raw = Buffer.from(JSON.stringify(FULL));
  const download = async () => zlib.gzipSync(raw);
  const { buf, meta } = await withAllSessions(raw, { legislature: 'XVII', previous: { mergedFrom: { archive: key } }, download, today: '2026-12-28' });
  assert.equal(buf, raw);
  assert.deepEqual(meta, { archive: key });
});
