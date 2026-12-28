/* A Cloudflare D1 stand-in for node tests: Node's own SQLite (node:sqlite), in memory, with the real migrations of worker/migrations/
 * applied in order. It speaks the part of D1's API the Worker uses: prepare(sql).bind(...).first() / .all() / .run(), and batch([...])
 * in one transaction. Foreign keys are on, as in D1. */
import fs from 'node:fs';
import path from 'node:path';

const MIGRATIONS = path.resolve(import.meta.dirname, '../../../worker/migrations');

export async function memoryD1() {
  const { DatabaseSync } = await import('node:sqlite');
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON');
  for (const f of fs.readdirSync(MIGRATIONS).filter(f => f.endsWith('.sql')).sort()) db.exec(fs.readFileSync(path.join(MIGRATIONS, f), 'utf8'));

  const statement = (sql, args = []) => ({
    sql, args,
    bind: (...a) => statement(sql, a),
    first: async () => { const r = db.prepare(sql).get(...args); return r ? { ...r } : null; },
    all: async () => ({ results: db.prepare(sql).all(...args).map(r => ({ ...r })), success: true }),
    run: async () => { const r = db.prepare(sql).run(...args); return { success: true, meta: { changes: Number(r.changes) } }; }
  });
  return {
    raw: db,
    prepare: sql => statement(sql),
    batch: async (list) => {
      db.exec('BEGIN');
      try {
        const out = list.map(s => { const r = db.prepare(s.sql).run(...s.args); return { success: true, meta: { changes: Number(r.changes) } }; });
        db.exec('COMMIT');
        return out;
      } catch (e) { db.exec('ROLLBACK'); throw e; }
    },
    /** Every row of a table, for the tests' checks. */
    rows: table => db.prepare(`SELECT * FROM ${table}`).all().map(r => ({ ...r }))
  };
}
