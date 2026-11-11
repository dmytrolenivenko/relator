/**
 * lib/slices.mjs — relator.pt
 *
 * Pure functions behind tools/slices.mjs: small files cut at build time from the big published ones, so a screen that needs one
 * summary, the list of sources or one contract's place does not download megabytes. Nothing here reads or writes a file.
 */

/** Every `sources[]` entry of every file, once per id (same id = same bytes; the earliest `fetchedAt` wins, as in
 *  web/src/app/core/provenance/provenance.service.ts), in id order, plus the party logos shown on the site. */
export function sourcesIndex(files, parties) {
  const byId = new Map();
  for (const f of files) {
    for (const s of Array.isArray(f?.sources) ? f.sources : []) {
      const known = byId.get(s.id);
      if (!known || String(s.fetchedAt ?? '') < String(known.fetchedAt ?? '')) byId.set(s.id, s);
    }
  }
  const sources = [...byId.values()].sort((a, b) => a.id.localeCompare(b.id));
  const logos = (parties?.parties ?? []).filter(p => p.logo).map(p => ({ code: p.code, logo: p.logo }));
  return { sources, logos };
}

/** Shard number of an initiative id. */
export const resumoShard = (id, n = 64) => Number(id) % n;

/**
 * resumos.json cut in `n` files of the same shape, each with only its initiatives' `items` and `noText`, and only the `sources` those
 * (and the file's own `src`) cite by `"source": "<id>"`: every shard used to carry all 2,230 receipts (2.2 MB, 143 MB across the 64 files).
 */
export function resumosShards(file, n = 64) {
  const { items = {}, noText = [], waiting = [], ...meta } = file;
  const out = new Map();
  for (let k = 0; k < n; k++) out.set(k, { ...meta, items: {}, noText: [], waiting: [] });
  for (const [id, v] of Object.entries(items)) out.get(resumoShard(id, n)).items[id] = v;
  for (const id of noText) out.get(resumoShard(id, n)).noText.push(id);
  for (const w of waiting) out.get(resumoShard(typeof w === 'object' ? w.id ?? w.iniId : w, n)).waiting.push(w);
  const { sources = [] } = meta;
  for (const shard of out.values()) {
    const { sources: _all, ...rest } = shard;
    const cited = new Set([...JSON.stringify(rest).matchAll(/"source":"([^"]+)"/g)].map(m => m[1]));
    shard.sources = sources.filter(x => cited.has(x.id));
  }
  return out;
}

/** The two-digit file name of a contract id (its last two digits). */
export const agendaKey = id => String(id).slice(-2).padStart(2, '0');

/** `shards` = [{ slug, rows }] of derived/agenda/<slug>.json (rows start with the contract id): id → slug, in 100 files by the id's last two digits. */
export function agendaLookup(shards) {
  const all = new Map();
  const out = new Map();
  for (let k = 0; k < 100; k++) out.set(String(k).padStart(2, '0'), {});
  for (const { slug, rows } of shards) {
    for (const row of rows) {
      const id = String(row[0]);
      // A contract with places in two districts is in two shards (14555628: aveiro and beja): the first keeps it, the page reads either.
      if (all.has(id)) continue;
      all.set(id, slug);
      out.get(agendaKey(id))[id] = slug;
    }
  }
  return out;
}
