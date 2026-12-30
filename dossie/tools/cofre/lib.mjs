/*
 * Cofre: shared loaders. Reads the official raw files (Iniciativas XV, XVI, XVII; Requerimentos XVII) and Relator's own processed
 * data, and gives every analysis the same shapes. No AI here.
 */
import fs from 'node:fs';
import path from 'node:path';

export const HOME = path.resolve(import.meta.dirname, '../..');
export const SITE = path.resolve(HOME, '..');
export const DATA = path.join(SITE, 'web/public/data');
// COFRE_WORK: the daily data step (tools/cofre.mjs) works on a temporary copy, so the committed analyses are never rewritten on a runner.
export const WORK = process.env.COFRE_WORK ? path.resolve(process.env.COFRE_WORK) : path.join(HOME, '.work/cofre');
export const DOCS = path.join(HOME, 'docs/cofre');
fs.mkdirSync(WORK, { recursive: true }); fs.mkdirSync(DOCS, { recursive: true });

export const readJson = f => JSON.parse(fs.readFileSync(f, 'utf8'));
// In a data run (VP_OUT_DIR = tools/run.mjs's staging folder) the JSON of earlier steps is read from there, so every file cites one version.
const STAGED = process.env.VP_OUT_DIR ? path.resolve(process.env.VP_OUT_DIR) : null;
export const dataPath = f => (STAGED && fs.existsSync(path.join(STAGED, f)) ? path.join(STAGED, f) : path.join(DATA, f));
export const data = f => readJson(dataPath(f));
const rawList = f => { const j = readJson(f); return Array.isArray(j) ? j : Object.values(j)[0]; };
const newest = re => fs.readdirSync(path.join(DATA, 'raw')).filter(f => re.test(f)).map(f => path.join(DATA, 'raw', f))
  .sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0];

export const RAW = {
  XVII: newest(/-IniciativasXVII_json\.txt$/),
  XVI: path.join(HOME, '.work/raw/IniciativasXVI.json'),
  XV: path.join(HOME, '.work/raw/IniciativasXV.json'),
  REQ: newest(/-RequerimentosXVII_json\.txt$/),
};

// XVII units (the candidacies voters choose between). Older legislatures keep their own groups.
export const UNIT = { PSD: 'AD', 'CDS-PP': 'AD', CH: 'CH', PS: 'PS', IL: 'IL', L: 'L', PCP: 'PCP', BE: 'BE', PAN: 'PAN', JPP: 'JPP' };
export const UNITS = ['AD', 'CH', 'PS', 'IL', 'L', 'PCP', 'BE', 'PAN', 'JPP'];
export const SEATS = { AD: 91, CH: 60, PS: 58, IL: 9, L: 6, PCP: 3, BE: 1, PAN: 1, JPP: 1 };

const strip = s => (s || '').replace(/<[^>]+>/g, '').trim();
const POS = { 'a favor': 'F', 'contra': 'C', 'abstenção': 'A', 'abstencao': 'A' };

/** "A Favor: <I>6-PSD</I>, <I> CH</I>, <I> Paulo Moniz (PSD)</I><BR>Contra:<I>PSD</I>…" → { pos: {PSD:'C',CH:'F'}, part: [{party,n,pos}], names: [{name,party,pos}] } */
export function parseDetail(detalhe) {
  const pos = {}, part = [], names = [];
  if (!detalhe) return null;
  for (const block of detalhe.split(/<BR>/i)) {
    const m = block.match(/^\s*([^:<]+):(.*)$/s); if (!m) continue;
    const p = POS[m[1].trim().toLowerCase()]; if (!p) continue;
    for (const raw of m[2].split(/<\/I>/i)) {
      const t = strip(raw).replace(/^,\s*/, '').trim(); if (!t) continue;
      let k;
      if ((k = t.match(/^(\d+)-(.+)$/))) part.push({ party: k[2].trim(), n: +k[1], pos: p });
      else if ((k = t.match(/^(.+?)\s*\(([^)]+)\)$/))) names.push({ name: k[1].trim(), party: k[2].trim(), pos: p });
      else if (/^[A-Z][A-Za-z-]{0,7}$/.test(t)) pos[t] = p; // a group's main position
      else names.push({ name: t, party: null, pos: p }); // non-attached deputy
    }
  }
  return { pos, part, names };
}

const govAuthor = x => (x.IniAutorOutros?.nome || x.IniAutorOutros?.sigla || '').match(/Governo/i);
/** All initiatives of a legislature with their votes. */
export function loadLegislature(leg) {
  const out = [];
  for (const x of rawList(RAW[leg])) {
    const groups = (x.IniAutorGruposParlamentares || []).map(g => g.GP).filter(Boolean);
    const deputies = (x.IniAutorDeputados || []).map(d => ({ name: d.nome, party: d.GP }));
    const authors = groups.length ? groups : govAuthor(x) ? ['Governo'] : [...new Set(deputies.map(d => d.party).filter(Boolean))];
    const votes = [];
    for (const e of x.IniEventos || []) for (const v of e.Votacao || []) {
      const d = parseDetail(v.detalhe);
      votes.push({ id: String(v.id), date: v.data, phase: e.Fase, result: v.resultado, unanimous: !!v.unanime && /unan/i.test(v.unanime), ...(d || { pos: {}, part: [], names: [] }) });
    }
    out.push({ leg, id: String(x.IniId), type: x.IniDescTipo, nr: x.IniNr, title: (x.IniTitulo || '').trim(), authors, deputies,
      entry: x.IniEventos?.[0]?.DataFase, phases: (x.IniEventos || []).map(e => ({ f: e.Fase, d: e.DataFase })), votes,
      replacedBy: x.IniTextoSubst ?? null, amendments: (x.PropostasAlteracao || []).length });
  }
  return out;
}

/** Position of a XVII unit in a vote (AD = PSD's main position). */
export const unitPos = (v, u) => u === 'AD' ? v.pos.PSD : v.pos[u];

// ---------- text ----------
const STOP = new Set('a o as os de da do das dos e em no na nos nas para por com sem um uma uns umas ao aos à às que se ou pelo pela pelos pelas sua seu suas seus lei n.º nº artigo decreto procede alteração altera alterando primeira segunda terceira quarta quinta sexta sétima oitava nona décima regime jurídico aprovado aprova pelo diploma recomenda governo medidas sobre âmbito xvii xvi xv'.split(' '));
export const norm = s => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ');
export const tokens = s => norm(s).split(/\s+/).filter(w => w.length > 2 && !STOP.has(w) && !/^\d+$/.test(w));
export function tfidf(docs) { // docs: array of token arrays → array of Map(term→weight), unit length
  const df = new Map(); for (const d of docs) for (const t of new Set(d)) df.set(t, (df.get(t) || 0) + 1);
  const N = docs.length;
  return docs.map(d => { const tf = new Map(); for (const t of d) tf.set(t, (tf.get(t) || 0) + 1);
    const v = new Map(); let s = 0; for (const [t, n] of tf) { const w = (1 + Math.log(n)) * Math.log(N / df.get(t)); v.set(t, w); s += w * w; }
    s = Math.sqrt(s) || 1; for (const [t, w] of v) v.set(t, w / s); return v; });
}
export const cos = (a, b) => { let s = 0; const [x, y] = a.size < b.size ? [a, b] : [b, a]; for (const [t, w] of x) { const z = y.get(t); if (z) s += w * z; } return s; };

export const pct = (a, b) => b ? Math.round(1000 * a / b) / 10 : null;
export const write = (name, obj) => fs.writeFileSync(path.join(WORK, name), JSON.stringify(obj, null, 1));
export const days = (a, b) => Math.round((new Date(b) - new Date(a)) / 864e5);

// ---------- «A tua vida» tags (the same rules as the games) ----------
import { importTs } from '../../../tools/test/lib/ts.mjs';
const VIDA = await importTs('src/app/features/vota-tu/vida.ts');
export const CARDS = [...VIDA.VIDA.map(v => ({ id: v.id, icon: v.icon, label: v.label })), { id: 'outros', icon: '📁', label: 'Tudo o resto' }];
export const tagsOf = title => { const t = VIDA.tagsOfTitle(title || ''); return t.length ? t : ['outros']; };

// Substantive votes only (not procedural requests).
export const SUBSTANTIVE = /^Votação (na generalidade|final global|Deliberação|global|final)$/;
export const GROUP_SEATS = { XVII: { PSD: 89, CH: 60, PS: 58, IL: 9, L: 6, PCP: 3, 'CDS-PP': 2, BE: 1, PAN: 1, JPP: 1 } };
/** Seat totals per position, using each group's main position and the counted deputies who voted apart. */
export function tally(v, seats) {
  const t = { F: 0, C: 0, A: 0 };
  for (const [g, n] of Object.entries(seats)) {
    const p = v.pos[g]; if (!p) continue;
    // "6-PSD" and the six named PSD deputies are the same people: per position take the larger of the two counts
    let m = n;
    for (const q of ['F', 'C', 'A']) if (q !== p) {
      const k = Math.max(v.part.filter(x => x.party === g && x.pos === q).reduce((s, x) => s + x.n, 0), v.names.filter(x => x.party === g && x.pos === q).length);
      t[q] += k; m -= k;
    }
    t[p] += Math.max(0, m);
  }
  return t;
}
