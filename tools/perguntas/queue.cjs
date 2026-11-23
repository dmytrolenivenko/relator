// Resumable work queue for the mini-percurso questions (docs/ToDo/plano-mini-percurso-perguntas.md, run plan RUN-PLAN-perguntas.md).
// No model calls and no dependencies beyond the repo's: every command here is free. Claude Sonnet writes the question files by hand
// (Write tool), this file prepares the queue, checks the files, moves them, and publishes them.
//
//   node tools/perguntas/queue.cjs prep                      build/refresh status.json: every item the game can ask (safe to re-run any time)
//   node tools/perguntas/queue.cjs status                    counts per wave and card: waiting / done / review / excluded
//   node tools/perguntas/queue.cjs next [--count k] [--card id]   the next k items: source text, group slugs, checklist (changes nothing)
//   node tools/perguntas/queue.cjs check <iniId|--all> [--card id] [--dry]   script checks of plan §5 step 4; writes check.script
//   node tools/perguntas/queue.cjs exclude <iniId> "reason"  an item with no question (plan §3.3 rules 13-14, alcance 0, fallback «excluir»)
//   node tools/perguntas/queue.cjs ingest [--marks file]     move failing files to review/, apply the owner's marks, rebuild grupos.json
//   node tools/perguntas/queue.cjs groups                    warnings of plan §6 (a party voted opposite on two laws of one group; near-equal slugs)
//   node tools/perguntas/queue.cjs coverage [--wave 1|2|all] plan §7: per card, how many groups split each set of 4 parties
//   node tools/perguntas/queue.cjs review [--card x] [--sample n] [--ids a,b] [--all]   writes review.html for the owner
//   node tools/perguntas/queue.cjs publish                   done/ -> web/public/ia/perguntas.json (holds back a changed official text)
//
// State lives in files, never in the chat: done/<iniId>.json (a question that passed), review/<iniId>.json (failed, with a reason),
// excluded.json, grupos.json (rebuilt by ingest), status.json (the list of items, rebuilt by prep), owner-marks.json (the owner's ✓/✗).
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const HERE = __dirname;
const ROOT = path.join(HERE, '..', '..');
const DONE = path.join(HERE, 'done');
const REVIEW = path.join(HERE, 'review');
const P = n => path.join(HERE, n);
const DATA = n => path.join(ROOT, 'web', 'public', 'data', n);
const IA = n => path.join(ROOT, 'web', 'public', 'ia', n);
const BRIEF_VERSION = 'v1';

const readJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8').replace(/^﻿/, '')); } catch { return d; } };
// JSON out, no byte-order mark (fs with a string never adds one).
const writeJson = (f, o, ind = 1) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(o, null, ind) + '\n'); };
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 && i + 1 < process.argv.length && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : d; };
const flag = n => process.argv.includes('--' + n);
const today = () => new Date().toISOString().slice(0, 10);
const words = s => String(s ?? '').trim().split(/\s+/).filter(Boolean).length;

// ---------------------------------------------------------------- the pool (mirror of isPoolLaw in web/.../vota-tu-data.ts)
// Differences on purpose: `kind` is a parameter (wave 2 is «the same rule except the kind»), and a resolution needs no committee theme: 316 of the
// 631 resolutions have none, and the plan's measured 292 (§1, §15 Q3) is without that condition (with it only 133 would be left). See NOTES.md.
const REGIONAL = /\bAçores\b|[Rr]egi(?:ão|ões) [Aa]ut[oó]nomas?|\b(?:da|na|à|de) Madeira\b|\bMadeira-[Cc]ontinente\b|\bcontinuidade territorial\b/;
function isPoolRecord(v, kind) {
  const res = v.result?.value;
  return v.kind === kind && !v.duplicateOf && !!v.vote?.positions && (kind !== 'lei' || !!v.theme?.id) && !!v.dates?.generalidade
    && (res === 'Aprovado' || res === 'Rejeitado') && !REGIONAL.test(v.title.value)
    && (v.authors.kind === 'grupo' || v.authors.kind === 'outro') && v.authors.names.length > 0;
}

/** The committees whose pool laws that match no life card are still looked at (plan «committee fallback»), with the card each most likely is. */
const FALLBACK_THEMES = { '8460': 'casa', '8455': 'saude', '8456': 'salario', '8454': 'filhos' };

/**
 * Every item the game can ask, in order: wave 1 (laws that pass the pool and fit a card, then the committee fallback of each card) then
 * wave 2 (resolutions), card by card, then by committee, then by id. One entry per iniId. Pure: everything comes in as arguments.
 * `playable` mirrors the games' cut (a law with a short card text; never a text too long to summarise).
 */
function buildItems({ votes, resumos, packages, vida, isAbout }) {
  const cardIdx = id => vida.findIndex(c => c.id === id);
  const seen = new Set(), out = [];
  for (const [wave, kind] of [[1, 'lei'], [2, 'recomendacao']]) {
    for (const v of votes) {
      if (!isPoolRecord(v, kind) || seen.has(v.iniId)) continue;
      const r = resumos[v.iniId], pk = packages[v.iniId];
      if (r?.tooLong) continue;
      // the games' cut (isPlayable): a short card text, or a simple title. A resolution has no card text at all (plan §3.6): its summary is enough.
      if (wave === 1 ? !((pk?.cardText || r?.cardText || r?.plainTitle || '').trim()) : !(pk || r?.sentences?.length)) continue;
      const title = v.title.value;
      const cards = vida.filter(c => isAbout(c, title)).map(c => c.id);
      let fallback = null;
      if (!cards.length) {
        if (wave === 1 && FALLBACK_THEMES[v.theme.id]) fallback = FALLBACK_THEMES[v.theme.id]; else continue;
      }
      seen.add(v.iniId);
      out.push({
        iniId: v.iniId, voteId: v.id, wave, kind, cards, fallback, committee: String(v.theme.name ?? '').trim(), themeId: v.theme.id,
        title, date: v.dates.generalidade, res: v.result.value, authors: v.authors.names, authorKind: v.authors.kind,
        pos: v.vote.positions, hasPackage: !!pk, textoSha: r?.sha256 ?? null
      });
    }
  }
  const key = it => [it.wave, cardIdx(it.cards[0] ?? it.fallback), it.fallback ? 1 : 0, Number(it.themeId), Number(it.iniId)];
  out.sort((a, b) => { const ka = key(a), kb = key(b); for (let i = 0; i < ka.length; i++) if (ka[i] !== kb[i]) return ka[i] - kb[i]; return 0; });
  return out;
}

// ---------------------------------------------------------------- the source text of an item (what the writer reads, and what numbers are checked against)
function sourceOf(item, resumos, packages) {
  const pk = packages[item.iniId], r = resumos[item.iniId];
  if (pk) {
    const parts = [['Texto do cartão', pk.cardText], ['Hoje', pk.hoje], ['O que mudaria', (pk.oQueMudaria || []).map(x => '- ' + x).join('\n')],
      ['Quem seria afetado', pk.quemSeriaAfetado], ['Porquê', pk.porque], ['Quando', pk.quando], ['Na prática', pk.naPratica]];
    return { fonte: 'pacote', cardText: pk.cardText ?? '', text: parts.filter(([, t]) => t).map(([h, t]) => `${h}: ${t}`).join('\n') };
  }
  const sents = (r?.sentences || []).map(s => s.text);
  const text = [r?.cardText ? 'Texto do cartão: ' + r.cardText : '', ...sents.map(s => '- ' + s)].filter(Boolean).join('\n');
  return { fonte: 'cardText', cardText: r?.cardText ?? '', text };
}

// ---------------------------------------------------------------- numbers
/** The numbers in a text as strings: «1 200», «350.000» and «350000» are one number; «0,5» is 0.5; a % sign or euro is ignored. */
function numbersIn(text) {
  const t = String(text ?? '').replace(/[   ]/g, ' ');
  const out = [];
  const re = /\d{1,3}(?:[ .]\d{3})+(?:,\d+)?|\d+(?:[.,]\d+)?/g;
  let m;
  while ((m = re.exec(t))) {
    let s = m[0];
    if (/^\d{1,3}(?:[ .]\d{3})+(?:,\d+)?$/.test(s)) s = s.replace(/[ .]/g, '');
    s = s.replace(',', '.');
    const after = t.slice(m.index + m[0].length, m.index + m[0].length + 9);
    out.push({ n: String(Number(s)), mil: /^\s*(mil|milh|mi\b)/i.test(after) });
  }
  return out;
}
/** The numbers of `text` that the `source` does not contain (a «N mil» may be N×1000 in the source and the other way round). */
function numbersMissing(text, source) {
  const have = new Set();
  for (const { n, mil } of numbersIn(source)) {
    have.add(n);
    if (mil) have.add(String(Number(n) * 1000));
    if (Number(n) >= 1000 && Number(n) % 1000 === 0) have.add(String(Number(n) / 1000));
  }
  const miss = [];
  for (const { n, mil } of numbersIn(text)) if (!have.has(n) && !(mil && have.has(String(Number(n) * 1000)))) miss.push(n);
  return [...new Set(miss)];
}

// ---------------------------------------------------------------- the checks (plan §5 step 4)
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const wordRe = w => new RegExp(`(?<![\\p{L}\\p{N}-])${w.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}-])`, 'iu');

/** Party, ministry and speaker names that must not appear (rule 9): codes case-sensitive, words and names case-insensitive. */
function partyMatchers(parties) {
  const codes = new Set(['AD', 'PSD', 'CH', 'PS', 'IL', 'L', 'PCP', 'CDS-PP', 'CDS', 'BE', 'PAN', 'JPP', 'PEV', 'PPM', 'Chega', 'Livre']); // Chega / Livre are case-sensitive: «livre escolha» is fine
  const names = new Set(['Governo', 'Iniciativa Liberal', 'Partido Socialista', 'Bloco de Esquerda', 'Partido Social Democrata', 'Aliança Democrática',
    'Partido Comunista', 'Juntos Pelo Povo', 'Pessoas-Animais-Natureza', 'Os Verdes', 'Primeiro-Ministro', 'primeiro-ministro', 'Presidente da República']);
  for (const p of parties || []) { if (p.code && /^[A-ZÀ-Ý]+(?:-[A-ZÀ-Ý]+)*$/.test(p.code) && p.code.length > 1) codes.add(p.code); if (p.name?.value) names.add(p.name.value); }
  const codeRes = [...codes].map(c => [c, new RegExp(`(?<![\\p{L}\\p{N}-])${c}(?![\\p{L}\\p{N}-])`, 'u')]);
  const nameRes = [...names].filter(n => n.length > 2).map(n => [n, wordRe(n)]);
  return text => [...codeRes.filter(([, re]) => re.test(text)).map(([c]) => c), ...nameRes.filter(([, re]) => re.test(text)).map(([n]) => n)];
}

/**
 * Script checks of one question file. Returns the list of failed rules (empty = ok).
 * ctx: { item (from status.json), source ({text,fonte,cardText}), banned ({legal,procedimento,carregadas}), abbr ({siglas}), findParty (fn), otherQ (Map normalised q -> {id,grupo}) }
 */
function checkQuestion(q, ctx) {
  const bad = [];
  const item = ctx.item || {};
  const has = k => q[k] !== undefined && q[k] !== null;
  // shape
  if (!q || typeof q !== 'object') return ['not an object'];
  if (String(q.iniId) !== String(item.iniId ?? q.iniId)) bad.push('iniId does not match the queue item');
  if (typeof q.iniId !== 'string') bad.push('iniId must be a string');
  if (!['lei', 'recomendacao'].includes(q.tipo)) bad.push('tipo must be lei or recomendacao');
  else if (item.kind && q.tipo !== item.kind) bad.push(`tipo ${q.tipo} but the item is a ${item.kind}`);
  if (typeof q.q !== 'string' || !q.q.trim()) { bad.push('q missing'); return bad; }
  if (q.situacao !== null && q.situacao !== undefined && typeof q.situacao !== 'string') bad.push('situacao must be a string or null');
  if (!Array.isArray(q.palavras) || q.palavras.some(p => !p || typeof p.palavra !== 'string' || typeof p.texto !== 'string')) bad.push('palavras must be a list of { palavra, texto }');
  if (!Number.isInteger(q.alcance) || q.alcance < 1 || q.alcance > 3) bad.push('alcance must be 1, 2 or 3');
  if (typeof q.grupo !== 'string' || !SLUG.test(q.grupo)) bad.push('grupo must be a slug (a-z, 0-9, hyphens)');
  if (typeof q.tema !== 'string' || !q.tema.trim()) bad.push('tema missing');
  if (!q.leituras || typeof q.leituras.sim !== 'string' || !q.leituras.sim.trim() || typeof q.leituras.nao !== 'string' || !q.leituras.nao.trim()) bad.push('leituras.sim / leituras.nao missing');
  if (!['pacote', 'cardText'].includes(q.fonte)) bad.push('fonte must be pacote or cardText');
  else if (ctx.source && q.fonte !== ctx.source.fonte) bad.push(`fonte is ${q.fonte} but the item's source is ${ctx.source.fonte}`);
  if (typeof q.textoSha !== 'string' || !/^[0-9a-f]{64}$/.test(q.textoSha)) bad.push('textoSha must be the 64-hex SHA-256 of the official text');
  else if (item.textoSha && q.textoSha !== item.textoSha) bad.push('textoSha differs from resumos.json');
  if (!q.made || q.made.by !== 'claude-sonnet-5-5' || typeof q.made.brief !== 'string' || typeof q.made.at !== 'string') bad.push('made must be { by: "claude-sonnet-5-5", brief, at }');
  if (!q.check || typeof q.check !== 'object') bad.push('check object missing');
  // fallback / cartao
  if (item.fallback) {
    if (!q.cardFallback || q.cardFallback === 'excluir') bad.push('cardFallback must be a life-card id (to exclude the item use `queue.cjs exclude`)');
  } else if (has('cardFallback')) bad.push('cardFallback only belongs to committee-fallback laws');
  const needsCartao = item.wave === 2 && !item.hasPackage;
  if (needsCartao && !(typeof q.cartao === 'string' && q.cartao.trim())) bad.push('cartao missing (a resolution without a package needs its card text)');
  if (!needsCartao && has('cartao')) bad.push('cartao is only written for resolutions without a package');

  // the wording
  const q1 = q.q.trim(), sit = (q.situacao || '').trim();
  if (words(q1) > 20) bad.push(`q has ${words(q1)} words (max 20)`);
  if (sit && words(sit) > 12) bad.push(`situacao has ${words(sit)} words (max 12)`);
  if (!q1.endsWith('?')) bad.push('q must end with «?»');
  if ((q1.match(/\?/g) || []).length !== 1) bad.push('q must have exactly one «?»');
  if (sit.includes('?')) bad.push('situacao must not be a question');
  if (/^(n[ãa]o)\b/i.test(q1)) bad.push('negative opening («Não deve…?»): ask the positive question, Sim = for');
  const wording = [q1, sit].filter(Boolean).join(' ');
  const gloss = new Set((q.palavras || []).map(p => p.palavra));
  for (const [list, ws] of Object.entries(ctx.banned || {})) {
    if (list.startsWith('_') || list === 'trocar' || !Array.isArray(ws)) continue;
    for (const w of ws) if (wordRe(w).test(wording)) bad.push(`banned word «${w}» (${list})${ctx.banned.trocar?.[w] ? ' → ' + ctx.banned.trocar[w] : ''}`);
  }
  // abbreviations: every ALL-CAPS token (2+ letters) needs a gloss of at most 12 words
  const sig = new Set((wording.match(/(?<![\p{L}\p{N}-])[A-ZÀ-Ý]{2,}(?:-[A-ZÀ-Ý]{2,})?(?![\p{L}\p{N}-])/gu) || []).filter(x => !/^[IVXLC]+$/.test(x)));
  for (const s of sig) {
    const g = (q.palavras || []).find(p => p.palavra === s);
    if (!g) bad.push(`abbreviation «${s}» without an entry in palavras`);
    else if (words(g.texto) > 12) bad.push(`gloss of «${s}» has ${words(g.texto)} words (max 12)`);
  }
  for (const p of q.palavras || []) if (words(p.texto) > 12) bad.push(`gloss of «${p.palavra}» has ${words(p.texto)} words (max 12)`);
  // names
  const names = ctx.findParty ? ctx.findParty(wording) : [];
  if (names.length) bad.push(`party / government names in the wording: ${[...new Set(names)].join(', ')}`);
  // numbers
  if (ctx.source) {
    const src = ctx.source.text + ' ' + (item.title || '');
    const miss = numbersMissing(q1, src);
    if (miss.length) bad.push(`number(s) in q not in the source: ${miss.join(', ')}`);
    if (sit && !/por exemplo/i.test(sit)) {
      const m2 = numbersMissing(sit, src);
      if (m2.length) bad.push(`number(s) in situacao not in the source (mark an example with «por exemplo»): ${m2.join(', ')}`);
    }
  }
  // the card text of a resolution
  if (needsCartao && typeof q.cartao === 'string' && q.cartao.trim()) {
    const c = q.cartao.trim(), n = words(c);
    if (n < 12 || n > 45) bad.push(`cartao has ${n} words (12-45)`);
    if (!/^O Parlamento pediria ao Governo que\b/.test(c)) bad.push('cartao must start «O Parlamento pediria ao Governo que…»');
    for (const [list, ws] of Object.entries(ctx.banned || {})) {
      if (list.startsWith('_') || list === 'trocar' || !Array.isArray(ws)) continue;
      for (const w of ws) if (wordRe(w).test(c)) bad.push(`cartao: banned word «${w}»`);
    }
    const cn = (ctx.findParty ? ctx.findParty(c.replace(/^O Parlamento pediria ao Governo/, 'O Parlamento pediria ao')) : []);
    if (cn.length) bad.push(`cartao: party names: ${[...new Set(cn)].join(', ')}`);
    const miss = numbersMissing(c, (ctx.source?.text ?? '') + ' ' + (item.title || ''));
    if (miss.length) bad.push(`cartao: number(s) not in the source: ${miss.join(', ')}`);
  }
  // duplicates
  const norm = s => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const dup = ctx.otherQ?.get(norm(q1));
  if (dup && dup.id !== String(q.iniId)) bad.push(`same question text as ${dup.id} (grupo ${dup.grupo}): same group, or rephrase`);
  return bad;
}

// ---------------------------------------------------------------- the points of a game (percurso-pontos.ts: proposed +3, for +1, abstain 0, against -1)
const UNITS = ['AD', 'CH', 'PS', 'IL', 'L', 'PCP', 'BE', 'PAN', 'JPP'];
const AD_GROUPS = ['PSD', 'CDS-PP'];
const POS_PTS = { F: 1, A: 0, C: -1 };
/** A party unit's points on one item, or null when not measurable (AD when its two groups voted differently, or a missing vote). */
function unitPoints(item, unit) {
  const groups = unit === 'AD' ? AD_GROUPS : [unit];
  if (groups.some(g => item.authors.includes(g))) return 3;
  const ps = groups.map(g => item.pos[g]).filter(p => p === 'F' || p === 'A' || p === 'C');
  if (!ps.length || new Set(ps).size > 1) return null;
  return POS_PTS[ps[0]];
}
/** Whether an item splits at least one pair among `set` (difference ≥ 2). */
function splits(item, set) {
  const pts = set.map(u => unitPoints(item, u)).filter(x => x !== null);
  if (pts.length < 2) return false;
  return Math.max(...pts) - Math.min(...pts) >= 2;
}
function* combos(arr, k, start = 0, cur = []) {
  if (cur.length === k) { yield cur.slice(); return; }
  for (let i = start; i < arr.length; i++) { cur.push(arr[i]); yield* combos(arr, k, i + 1, cur); cur.pop(); }
}
/**
 * Plan §7. `groups` = Map grupo -> [items of the card with a question]. One group counts once for a set when any of its items splits
 * it (the game picks the item that splits most). Returns { sets: 126 × count }.
 */
function coverageOf(groups) {
  const res = [];
  for (const set of combos(UNITS, 4)) {
    let n = 0;
    for (const items of groups.values()) if (items.some(it => splits(it, set))) n++;
    res.push({ set, n });
  }
  return res;
}
const median = a => { const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

// ---------------------------------------------------------------- groups warnings (plan §6)
function groupWarnings(groups) {
  const out = [];
  for (const [slug, items] of groups) {
    if (items.length < 2) continue;
    for (const u of UNITS) {
      const by = {};
      for (const it of items) { const p = unitPoints(it, u); if (p === null || p === 3) continue; (by[p] ||= []).push(it.iniId); }
      if (by[1] && by[-1]) out.push(`grupo «${slug}»: ${u} votou a favor em ${by[1].join(', ')} e contra em ${by[-1].join(', ')}`);
    }
  }
  const slugs = [...groups.keys()];
  const lev = (a, b) => { const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]); for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length]; };
  for (let i = 0; i < slugs.length; i++) for (let j = i + 1; j < slugs.length; j++) {
    const a = slugs[i], b = slugs[j];
    if (lev(a, b) <= 2 || (Math.min(a.length, b.length) >= 6 && (a.includes(b) || b.includes(a)))) out.push(`slugs parecidos: «${a}» e «${b}»`);
  }
  return out;
}

// ---------------------------------------------------------------- publish (plan §4)
/**
 * The site's file from the questions that passed every check. A question whose official text changed (textoSha differs from resumos.json
 * now) is held back and listed; a new AI package does NOT hold it back (R4).
 */
function buildPublish(questions, items, resumos) {
  const byId = new Map(items.map(i => [i.iniId, i]));
  const out = {}, held = [], skipped = [];
  for (const q of questions) {
    const it = byId.get(q.iniId);
    const ok = v => v === 'ok' || v === 'yes';
    if (!it || q.check?.script !== 'ok' || !ok(q.check?.self) || !ok(q.check?.blind) || (q.check?.owner && q.check.owner !== 'ok')) { skipped.push(q.iniId); continue; }
    const now = resumos[q.iniId]?.sha256;
    if (!now || now !== q.textoSha) { held.push(q.iniId); continue; }
    out[q.iniId] = {
      tipo: q.tipo, q: q.q, situacao: q.situacao ?? null, palavras: q.palavras || [], alcance: q.alcance, grupo: q.grupo, tema: q.tema,
      cards: it.fallback ? [q.cardFallback] : it.cards, wave: it.wave, ...(q.cartao ? { cartao: q.cartao } : {})
    };
  }
  return { out, held, skipped };
}

// ---------------------------------------------------------------- state on disk
function loadQuestions(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter(f => f.endsWith('.json')).map(f => { const j = readJson(path.join(dir, f), null); return j ? { ...j, _file: f } : null; }).filter(Boolean);
}
const loadStatus = () => readJson(P('status.json'), { items: [] });
const loadExcluded = () => readJson(P('excluded.json'), {});
const passes = v => v === 'ok' || v === 'yes';
function stateOf(id, excluded) {
  if (excluded[id]) return 'excluded';
  if (fs.existsSync(path.join(DONE, id + '.json'))) return 'done';
  if (fs.existsSync(path.join(REVIEW, id + '.json'))) return 'review';
  return 'waiting';
}

let _env;
async function env() {
  if (_env) return _env;
  const { importTs } = await import(path.join(ROOT, 'tools', 'test', 'lib', 'ts.mjs').replace(/\\/g, '/').replace(/^([A-Za-z]):/, 'file:///$1:'));
  const vida = await importTs('src/app/features/vota-tu/vida.ts');
  const votes = readJson(DATA('votes.json'), { votes: [] });
  const resumos = readJson(DATA('resumos.json'), { items: {} }).items;
  const packages = readJson(IA('explicacoes.json'), { items: {} }).items || {};
  const parties = readJson(DATA('parties.json'), { parties: [] }).parties;
  _env = { vida: vida.VIDA, isAbout: vida.isAbout, votes, resumos, packages, parties };
  return _env;
}

// ---------------------------------------------------------------- commands
async function prep() {
  const e = await env();
  const items = buildItems({ votes: e.votes.votes, resumos: e.resumos, packages: e.packages, vida: e.vida, isAbout: e.isAbout });
  const old = loadStatus();
  const ids = new Set(items.map(i => i.iniId));
  const gone = (old.items || []).filter(i => !ids.has(i.iniId)).map(i => ({ ...i, gone: true })); // never drop an item that has a file
  const next = { builtAt: new Date().toISOString(), votesGeneratedAt: e.votes.generatedAt, items: [...items, ...gone] };
  writeJson(P('status.json'), next, 0);
  const c = (w, f) => items.filter(i => i.wave === w && (!f || f(i))).length;
  console.log(`prep: wave 1 = ${c(1)} items (${c(1, i => !i.fallback)} by title rule + ${c(1, i => i.fallback)} committee fallback), wave 2 = ${c(2)} resolutions` +
    (gone.length ? `, ${gone.length} no longer in the pool (kept)` : ''));
}

function status() {
  const st = loadStatus(), ex = loadExcluded();
  if (!st.items.length) return console.log('status.json is empty: run `prep` first');
  const rows = {}; let waiting = 0, pend = 0;
  const qs = new Map(loadQuestions(DONE).map(q => [q.iniId, q]));
  for (const it of st.items) {
    if (it.gone && stateOf(it.iniId, ex) === 'waiting') continue;
    const s = stateOf(it.iniId, ex);
    const label = `wave ${it.wave} · ${it.cards[0] ?? it.fallback + ' (fallback)'}`;
    const r = (rows[label] ||= { waiting: 0, done: 0, review: 0, excluded: 0 });
    r[s]++;
    if (s === 'waiting') waiting++;
    if (s === 'done') { const c = qs.get(it.iniId)?.check || {}; if (!passes(c.self) || !passes(c.blind)) pend++; }
  }
  console.log('wave · card'.padEnd(34) + 'waiting  done  review  excluded');
  for (const [k, r] of Object.entries(rows)) console.log(k.padEnd(34) + [r.waiting, r.done, r.review, r.excluded].map(x => String(x).padStart(7)).join(' '));
  const tot = k => Object.values(rows).reduce((n, r) => n + r[k], 0);
  console.log(`total: ${tot('waiting')} waiting, ${tot('done')} done (${pend} still waiting for a self or blind check), ${tot('review')} in review, ${tot('excluded')} excluded`);
  console.log(`${waiting} itens sem pergunta`);
}

const CHECKLIST = `CHECKLIST (brief ${BRIEF_VERSION}): 1 idea · ≤ 20 words · ends «?» · Sim = for the item · no «Não deve…» · A2 words · abbreviations glossed (≤ 12 words) · no party/person names ·
every number is in the source · nothing added · same scope · names only in money/family/school/health · reuse a group slug when it asks the same thing`;

async function next() {
  const e = await env();
  const st = loadStatus(), ex = loadExcluded();
  const k = +arg('count', 1), card = arg('card', null);
  const waiting = st.items.filter(i => !i.gone && stateOf(i.iniId, ex) === 'waiting' && (!card || i.cards.includes(card) || i.fallback === card));
  if (!waiting.length) return console.log('Nothing waiting' + (card ? ' for ' + card : '') + '.');
  const grupos = readJson(P('grupos.json'), {});
  for (const it of waiting.slice(0, k)) {
    const src = sourceOf(it, e.resumos, e.packages);
    console.log(`\n==================== ${it.iniId}  wave ${it.wave}  ${it.kind}  cards: ${it.cards.join(', ') || '(committee fallback, probably ' + it.fallback + ': ' + it.committee + ')'}`);
    console.log(`title: ${it.title}`);
    console.log(`source (${src.fonte}${it.hasPackage ? ', six-section package' : ''}):\n${src.text}`);
    console.log(`textoSha: ${it.textoSha}`);
    console.log(`today: ${today()}  fonte: ${src.fonte}  tipo: ${it.kind}` + (it.wave === 2 && !it.hasPackage ? '   → write `cartao` too' : '') + (it.fallback ? '   → write `cardFallback` (a card id) or `queue.cjs exclude`' : ''));
    const cs = it.cards.length ? it.cards : [it.fallback];
    const slugs = Object.entries(grupos).filter(([, g]) => (g.cards || []).some(c => cs.includes(c)));
    console.log(slugs.length ? 'group slugs of this card (reuse when it asks the same):\n' + slugs.map(([s, g]) => `  ${s} — ${g.q} (${g.items.length})`).join('\n') : 'group slugs of this card: none yet');
  }
  console.log('\n' + CHECKLIST);
  console.log(`(${waiting.length} waiting${card ? ' in ' + card : ''}; showing ${Math.min(k, waiting.length)})`);
}

async function checkCtx() {
  const e = await env();
  const st = loadStatus();
  const byId = new Map(st.items.map(i => [i.iniId, i]));
  const banned = readJson(P('palavras-proibidas.json'), {}), abbr = readJson(P('abreviaturas.json'), {});
  const norm = s => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const otherQ = new Map();
  for (const dir of [DONE, REVIEW]) for (const q of loadQuestions(dir)) otherQ.set(norm(q.q || ''), { id: q.iniId, grupo: q.grupo });
  return { e, byId, banned, abbr, findParty: partyMatchers(e.parties), otherQ };
}

async function check() {
  const target = process.argv[3];
  const dry = flag('dry');
  if (!target) return console.log('usage: check <iniId|--all> [--card id] [--dry]');
  const cx = await checkCtx();
  const card = arg('card', null);
  const files = target === '--all' ? [...loadQuestions(DONE)] : [{ ...(readJson(path.join(DONE, target + '.json'), null) ?? readJson(path.join(REVIEW, target + '.json'), null) ?? {}), _file: target + '.json' }];
  let okN = 0, badN = 0;
  for (const q of files) {
    if (!q.iniId) { console.log(`${q._file}: no such file in done/ or review/`); badN++; continue; }
    const it = cx.byId.get(String(q.iniId));
    if (card && !(it?.cards.includes(card) || it?.fallback === card)) continue;
    if (!it) { console.log(`${q.iniId}: not in status.json (run prep)`); badN++; continue; }
    const src = sourceOf(it, cx.e.resumos, cx.e.packages);
    const bad = checkQuestion(q, { item: it, source: src, banned: cx.banned, abbr: cx.abbr, findParty: cx.findParty, otherQ: cx.otherQ });
    if (bad.length) { badN++; console.log(`${q.iniId}: ${bad.length} problem(s)\n  - ${bad.join('\n  - ')}`); } else { okN++; if (target !== '--all') console.log(`${q.iniId}: ok`); }
    if (!dry) {
      const file = fs.existsSync(path.join(DONE, q.iniId + '.json')) ? path.join(DONE, q.iniId + '.json') : path.join(REVIEW, q.iniId + '.json');
      const { _file, ...clean } = q;
      clean.check = { ...(q.check || {}), script: bad.length ? 'fail: ' + bad.join('; ') : 'ok' };
      writeJson(file, clean, 2);
    }
  }
  if (target === '--all') console.log(`check --all: ${okN} ok, ${badN} with problems`);
}

function exclude() {
  const id = process.argv[3], why = process.argv[4];
  if (!id || !why) return console.log('usage: exclude <iniId> "reason"');
  const ex = loadExcluded(); ex[id] = why; writeJson(P('excluded.json'), ex, 2);
  for (const dir of [DONE, REVIEW]) { const f = path.join(dir, id + '.json'); if (fs.existsSync(f)) fs.unlinkSync(f); }
  console.log(`excluded ${id}: ${why}`);
}

function rebuildGrupos(qsDone, items) {
  const byId = new Map(items.map(i => [i.iniId, i]));
  const g = {};
  for (const q of qsDone) {
    const it = byId.get(q.iniId);
    const e = (g[q.grupo] ||= { q: q.q, cards: [], items: [] });
    for (const c of it ? (it.fallback ? [q.cardFallback ?? it.fallback] : it.cards) : []) if (!e.cards.includes(c)) e.cards.push(c);
    e.items.push(q.iniId);
  }
  return Object.fromEntries(Object.entries(g).sort(([a], [b]) => a.localeCompare(b)));
}

async function ingest() {
  const st = loadStatus(), ex = loadExcluded();
  const cx = await checkCtx();
  const marksFile = arg('marks', P('owner-marks.json'));
  const marks = readJson(marksFile, {});
  let moved = 0, kept = 0, pending = 0, owner = 0;
  fs.mkdirSync(REVIEW, { recursive: true });
  // a rewritten item supersedes its copy in review/
  for (const f of fs.existsSync(REVIEW) ? fs.readdirSync(REVIEW) : []) if (fs.existsSync(path.join(DONE, f))) fs.unlinkSync(path.join(REVIEW, f));
  for (const q of loadQuestions(DONE)) {
    const { _file, ...clean } = q;
    const c = (clean.check ||= {});
    const it = cx.byId.get(String(q.iniId));
    let reason = null;
    if (ex[q.iniId]) { fs.unlinkSync(path.join(DONE, _file)); continue; }
    if (!it) reason = 'not in the queue';
    else {
      const bad = checkQuestion(clean, { item: it, source: sourceOf(it, cx.e.resumos, cx.e.packages), banned: cx.banned, abbr: cx.abbr, findParty: cx.findParty, otherQ: cx.otherQ });
      c.script = bad.length ? 'fail: ' + bad.join('; ') : 'ok';
      if (bad.length) reason = 'script: ' + bad.join('; ');
    }
    const m = marks[q.iniId];
    if (m && m.q === q.q) { // a mark only counts for the wording the owner saw
      c.owner = m.mark === 'ok' ? 'ok' : 'x' + (m.note ? ': ' + m.note : '');
      owner++;
      if (m.mark !== 'ok') reason ||= 'owner ✗' + (m.note ? ': ' + m.note : '');
    }
    if (!reason && c.self && !passes(c.self)) reason = 'self-check: ' + c.self;
    if (!reason && c.blind && !passes(c.blind)) reason = 'blind polarity check: ' + c.blind;
    if (reason) {
      clean.reviewReason = reason; clean.check = c;
      writeJson(path.join(REVIEW, _file), clean, 2); fs.unlinkSync(path.join(DONE, _file)); moved++;
    } else {
      delete clean.reviewReason; writeJson(path.join(DONE, _file), clean, 2); kept++;
      if (!passes(c.self) || !passes(c.blind)) pending++;
    }
  }
  const qsDone = loadQuestions(DONE);
  writeJson(P('grupos.json'), rebuildGrupos(qsDone, st.items), 2);
  const states = st.items.reduce((m, i) => { const s = stateOf(i.iniId, ex); m[s] = (m[s] || 0) + 1; return m; }, {});
  console.log(`ingest: ${kept} in done/ (${pending} waiting for a self or blind check), ${moved} moved to review/, ${owner} owner marks applied; ` +
    `queue: ${states.waiting || 0} waiting, ${states.done || 0} done, ${states.review || 0} review, ${states.excluded || 0} excluded`);
}

function groupsMap(waveFilter, cardFilter) {
  const st = loadStatus();
  const byId = new Map(st.items.map(i => [i.iniId, i]));
  const map = new Map();
  for (const q of loadQuestions(DONE)) {
    const it = byId.get(q.iniId); if (!it) continue;
    if (waveFilter && it.wave !== waveFilter) continue;
    const cards = it.fallback ? [q.cardFallback ?? it.fallback] : it.cards;
    if (cardFilter && !cards.includes(cardFilter)) continue;
    (map.get(q.grupo) || map.set(q.grupo, []).get(q.grupo)).push(it);
  }
  return map;
}
function groups() {
  const warn = groupWarnings(groupsMap(null, null));
  console.log(warn.length ? warn.join('\n') : 'groups: no warnings');
}
function coverage() {
  const w = arg('wave', 'all');
  const waveFilter = w === 'all' ? null : +w;
  const cards = ['casa', 'saude', 'salario', 'impostos', 'pensoes', 'filhos', 'seguranca', 'imigracao'];
  for (const c of cards) {
    const m = groupsMap(waveFilter, c);
    if (!m.size) { console.log(`${c.padEnd(10)} no questions yet`); continue; }
    const cov = coverageOf(m), ns = cov.map(x => x.n);
    const low = cov.filter(x => x.n < 10);
    console.log(`${c.padEnd(10)} groups ${String(m.size).padStart(3)}  sets of 4: min ${Math.min(...ns)}  median ${median(ns)}  max ${Math.max(...ns)}  below 10: ${low.length}/126`);
    if (low.length && low.length <= 12) for (const l of low) console.log(`           ${l.set.join('+')} → ${l.n}`);
    else if (low.length) console.log(`           (e.g. ${low.slice(0, 4).map(l => l.set.join('+') + '→' + l.n).join(' · ')} …)`);
  }
}

// ---------------------------------------------------------------- the owner's review page
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const sha = s => crypto.createHash('sha1').update(s).digest('hex');
async function review() {
  const e = await env();
  const st = loadStatus(), byId = new Map(st.items.map(i => [i.iniId, i]));
  const card = arg('card', null), sample = +arg('sample', 0), ids = arg('ids', null)?.split(',');
  let qs = loadQuestions(DONE).filter(q => byId.has(q.iniId));
  if (card) qs = qs.filter(q => { const it = byId.get(q.iniId); return (it.fallback ? [q.cardFallback ?? it.fallback] : it.cards).includes(card); });
  if (ids) qs = qs.filter(q => ids.includes(q.iniId));
  qs.sort((a, b) => Number(a.iniId) - Number(b.iniId));
  if (sample) qs = qs.map(q => ({ q, k: sha('review-sample' + q.iniId) })).sort((a, b) => a.k.localeCompare(b.k)).slice(0, sample).map(x => x.q);
  const marks = readJson(P('owner-marks.json'), {});
  const data = qs.map(q => {
    const it = byId.get(q.iniId), src = sourceOf(it, e.resumos, e.packages);
    return {
      id: q.iniId, q: q.q, situacao: q.situacao, palavras: q.palavras, grupo: q.grupo, tema: q.tema, alcance: q.alcance, tipo: q.tipo,
      cards: it.fallback ? [q.cardFallback] : it.cards, title: it.title, res: it.res, authors: it.authors, pos: it.pos,
      leituras: q.leituras, card: q.cartao || src.cardText, fonte: src.fonte, check: q.check, mark: marks[q.iniId]?.q === q.q ? marks[q.iniId] : null
    };
  });
  const html = `<!doctype html>
<html lang="pt-PT"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Perguntas · revisão</title>
<style>
:root { --bg:#fff; --band:#F5F7F5; --ink:#1C2621; --muted:#56625B; --line:#DDE2DE; --green:#046A38; --green-soft:#EEF5F0; --red:#9A2B2B; --red-soft:#F7ECEC; --paper:#F6F3EC; --radius:12px; }
@media (prefers-color-scheme: dark) { :root { --bg:#151A17; --band:#1D2420; --ink:#EEF2EF; --muted:#A9B4AD; --line:#34403A; --green:#5DBB84; --green-soft:#1F2D25; --red:#E08A8A; --red-soft:#2E2020; --paper:#262B27; } }
* { box-sizing:border-box; } body { margin:0; background:var(--bg); color:var(--ink); font:17px/1.45 system-ui,-apple-system,'Segoe UI',sans-serif; }
.app { max-width:640px; margin:0 auto; padding:16px 16px 120px; display:grid; gap:18px; } h1 { font-size:24px; margin:0; } p { margin:0; }
.muted { color:var(--muted); } .small { font-size:14px; } .label { font-size:13px; font-weight:700; letter-spacing:.6px; text-transform:uppercase; color:var(--muted); }
.block { border:1.5px solid var(--line); border-radius:var(--radius); padding:14px; display:grid; gap:10px; }
.block.ok { border-color:var(--green); background:var(--green-soft); } .block.x { border-color:var(--red); background:var(--red-soft); }
.q { font-size:21px; line-height:1.3; font-weight:700; } .sit { color:var(--muted); font-size:17px; }
.card { background:var(--paper); border-radius:var(--radius); padding:12px; } .tag { display:inline-block; font-size:12px; font-weight:700; border:1px solid var(--line); border-radius:999px; padding:1px 8px; margin-right:6px; }
.votes { display:flex; flex-wrap:wrap; gap:6px; } .v { font-size:13px; font-weight:700; border-radius:6px; padding:2px 7px; background:var(--band); } .v.F { background:var(--green-soft); color:var(--green); } .v.C { background:var(--red-soft); color:var(--red); } .v.au { outline:2px solid var(--ink); }
.btns { display:flex; gap:8px; flex-wrap:wrap; } button { font:inherit; color:inherit; cursor:pointer; border:1.5px solid var(--line); background:var(--bg); border-radius:var(--radius); padding:8px 16px; font-weight:700; }
button.on.okb { background:var(--green); border-color:var(--green); color:#fff; } button.on.xb { background:var(--red); border-color:var(--red); color:#fff; }
textarea { width:100%; font:inherit; border:1.5px solid var(--line); border-radius:8px; padding:8px; background:var(--bg); color:var(--ink); }
.bar { position:fixed; left:0; right:0; bottom:0; background:var(--bg); border-top:1.5px solid var(--line); padding:10px 16px; display:flex; gap:12px; justify-content:center; align-items:center; }
</style></head><body><div class="app">
<h1>Perguntas · revisão</h1>
<p class="muted">Lê a pergunta como alguém que chegou a Portugal há um ano. <b>✓</b> = «Sim» quer mesmo dizer «sou a favor desta lei», palavras simples, justa para quem é contra. <b>✗</b> = escreve porquê. Depois carrega em «Descarregar marcas» e põe o ficheiro em <code>tools/perguntas/owner-marks.json</code>.</p>
<div id="list"></div></div>
<div class="bar"><span id="count" class="small muted"></span><button id="dl">Descarregar marcas</button></div>
<script>
const RV = ${JSON.stringify(data).replace(/</g, '\\u003c')};
const KEY = 'perguntas-marks';
let marks = {}; try { marks = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch {}
for (const r of RV) if (r.mark && !marks[r.id]) marks[r.id] = r.mark;
const e = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;' }[c]));
const POS = { F:'a favor', C:'contra', A:'abstém-se' };
function draw() {
  document.getElementById('list').innerHTML = RV.map((r, i) => {
    const m = marks[r.id] && marks[r.id].q === r.q ? marks[r.id] : null;
    return '<div class="block ' + (m ? (m.mark === 'ok' ? 'ok' : 'x') : '') + '"><div class="label">' + (i + 1) + '/' + RV.length + ' · ' + e(r.id) + ' · ' + r.cards.map(e).join(', ') + ' · alcance ' + r.alcance + '</div>' +
      (r.situacao ? '<p class="sit">' + e(r.situacao) + '</p>' : '') + '<p class="q">' + e(r.q) + '</p>' +
      (r.palavras.length ? '<p class="small muted">' + r.palavras.map(p => '<b>' + e(p.palavra) + '</b>: ' + e(p.texto)).join(' · ') + '</p>' : '') +
      '<div class="card"><span class="tag">' + (r.tipo === 'recomendacao' ? 'Recomendação' : 'Lei') + '</span><span class="small muted">' + (r.res === 'Aprovado' ? 'aprovada' : 'rejeitada') + '</span><p>' + e(r.card) + '</p></div>' +
      '<p class="small"><b>Sim</b> = quer ' + e(r.leituras.sim) + '<br><b>Não</b> = quer ' + e(r.leituras.nao) + '</p>' +
      '<div class="votes">' + Object.entries(r.pos).map(([p, v]) => '<span class="v ' + (v || '') + (r.authors.includes(p) ? ' au' : '') + '" title="' + (POS[v] || 'sem voto') + '">' + e(p) + ' ' + (v === 'F' ? '✓' : v === 'C' ? '✗' : v === 'A' ? '–' : '?') + '</span>').join('') + '</div>' +
      '<p class="small muted">autor: ' + e(r.authors.join(', ')) + ' · grupo ' + e(r.grupo) + ' · tema ' + e(r.tema) + ' · fonte ' + e(r.fonte) + '</p>' +
      '<div class="btns"><button class="okb ' + (m && m.mark === 'ok' ? 'on' : '') + '" data-i="' + i + '" data-m="ok">✓</button><button class="xb ' + (m && m.mark === 'x' ? 'on' : '') + '" data-i="' + i + '" data-m="x">✗</button></div>' +
      '<textarea rows="2" placeholder="nota (obrigatória no ✗)" data-i="' + i + '">' + e(m ? m.note || '' : '') + '</textarea></div>';
  }).join('');
  const n = Object.values(marks).length;
  document.getElementById('count').textContent = n + ' de ' + RV.length + ' marcadas';
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(marks)); } catch {} }
document.addEventListener('click', ev => { const b = ev.target.closest('button[data-m]'); if (!b) return; const r = RV[+b.dataset.i]; const note = (marks[r.id] || {}).note || ''; marks[r.id] = { mark: b.dataset.m, note, q: r.q }; save(); draw(); });
document.addEventListener('change', ev => { const t = ev.target.closest('textarea[data-i]'); if (!t) return; const r = RV[+t.dataset.i]; marks[r.id] = { ...(marks[r.id] || { mark: 'ok' }), note: t.value, q: r.q }; save(); draw(); });
document.getElementById('dl').onclick = () => { const out = {}; for (const r of RV) if (marks[r.id] && marks[r.id].q === r.q) out[r.id] = marks[r.id]; const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(out, null, 1)], { type: 'application/json' })); a.download = 'owner-marks.json'; a.click(); };
draw();
</script></body></html>`;
  fs.writeFileSync(P('review.html'), html);
  console.log(`review: ${data.length} questions → ${P('review.html')}`);
}

// ---------------------------------------------------------------- publish
function publish() {
  const st = loadStatus();
  const resumos = readJson(DATA('resumos.json'), { items: {} }).items;
  const { out, held, skipped } = buildPublish(loadQuestions(DONE), st.items, resumos);
  const ignored = (() => { try { require('child_process').execFileSync('git', ['check-ignore', '-q', 'web/public/ia/perguntas.json'], { cwd: ROOT, stdio: 'ignore' }); return true; } catch { return false; } })();
  if (!ignored) console.log('WARNING: web/public/ia/ is not git-ignored here; do not commit perguntas.json');
  writeJson(IA('perguntas.json'), { generatedAt: new Date().toISOString(), brief: BRIEF_VERSION, items: out }, 0);
  console.log(`publish: ${Object.keys(out).length} questions → web/public/ia/perguntas.json; ${skipped.length} not published yet (a check is missing or failed)` +
    (held.length ? `; HELD BACK (official text changed or no text): ${held.join(', ')}` : ''));
}

module.exports = { isPoolRecord, buildItems, sourceOf, numbersIn, numbersMissing, checkQuestion, partyMatchers, unitPoints, splits, coverageOf, groupWarnings, buildPublish, rebuildGrupos, UNITS, FALLBACK_THEMES };

if (require.main === module) {
  const cmd = process.argv[2];
  const cmds = { prep, status, next, check, exclude, ingest, groups, coverage, review, publish };
  Promise.resolve((cmds[cmd] || (() => console.log('usage: node tools/perguntas/queue.cjs prep|status|next|check|exclude|ingest|groups|coverage|review|publish')))())
    .catch(err => { console.error(err); process.exit(1); });
}
