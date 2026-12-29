/*
 * Factos interessantes: every number on docs/factos/factos.html comes from here.
 * Input: .work/factos/c<year>.ndjson (tools/factos/extrai.sh), ../relator/web/public/data (deputies, governo, iniciativas, modcontrats).
 * Output: .work/factos/dados.json
 */
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '../..');
const W = path.join(ROOT, '.work/factos');
const D = path.join(ROOT, '../relator/web/public/data');
const RAW = path.join(D, 'raw');
const YEARS = [2022, 2023, 2024, 2025, 2026];
const norm = s => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const newest = re => fs.readdirSync(RAW).filter(f => re.test(f)).map(f => [f, fs.statSync(path.join(RAW, f)).mtimeMs]).sort((a, b) => b[1] - a[1])[0][0];
const v = o => (o && o.value != null ? o.value : null);
const AD = /Ajuste Direto Regime Geral/i;
const link = id => `https://www.base.gov.pt/Base4/pt/detalhe/?type=contratos&id=${id}`;
const row = c => ({ id: c.id, link: link(c.id), pub: c.pub, p: Math.round(c.p || 0), proc: c.proc, buyer: c.b[0]?.[1] || '', winner: c.w.map(w => w[1]).join(' / '), obj: c.obj });

// ---------- load contracts
const all = [];
for (const y of YEARS) {
  const rl = readline.createInterface({ input: fs.createReadStream(path.join(W, `c${y}.ndjson`)) });
  for await (const l of rl) { const r = JSON.parse(l); if (r.w.length && r.b.length) all.push(r); }
}
const byId = new Map(all.map(c => [c.id, c]));
const out = { geradoEm: new Date().toISOString(), contratos: all.length, anos: YEARS };

// NIFs used for many different names are placeholders (individuals without NIF, etc.): leave them out of pair counts
const nifNames = new Map();
for (const c of all) for (const [nif, nm] of c.w) { if (!nifNames.has(nif)) nifNames.set(nif, new Set()); const s = nifNames.get(nif); if (s.size < 5) s.add(norm(nm).split(" ").slice(0, 2).join(" ")); }
const placeholder = nif => !nif || (nifNames.get(nif)?.size || 0) >= 4;

// ---------- 1. people: MPs and ministers
const deps = JSON.parse(fs.readFileSync(path.join(D, 'deputies.json'), 'utf8')).deputies;
const gov = JSON.parse(fs.readFileSync(path.join(D, 'governo.json'), 'utf8'));
const people = [
  ...deps.map(x => ({ kind: 'deputado', name: v(x.name), full: v(x.bio?.fullName), party: v(x.party), dist: v(x.district), prof: v(x.bio?.profession), cur: v(x.bio?.currentRoles) || [], past: v(x.bio?.pastRoles) || [] })),
  ...gov.ministries.map(m => ({ kind: 'ministro', name: m.name, full: m.name, party: null, post: m.post })),
];
const full = new Map(); for (const p of people) { const f = norm(p.full || p.name); if (f.split(' ').length >= 3) full.set(f, p); }
const nameHits = {};
for (const c of all) for (const [nif, nm] of c.w) {
  const n = norm(nm); if (!n) continue;
  for (const [f, p] of full) if (n === f || (n.startsWith(f + ' ') && /unipessoal|lda|sociedade|advogad/.test(n))) {
    (nameHits[p.name] ??= { who: p.name, kind: p.kind, party: p.party, dist: p.dist, prof: p.prof, full: p.full, rows: [] }).rows.push({ ...row(c), nif });
  }
}
out.nomes = Object.values(nameHits).map(h => ({ ...h, n: h.rows.length, total: h.rows.reduce((a, r) => a + r.p, 0), rows: h.rows.sort((a, b) => a.pub < b.pub ? -1 : 1) }));

// organisations MPs say they manage (currentRoles with gerente/administrador/sócio and a company name)
// Read by hand from every MP's currentRoles: only one MP declares managing companies ("Gerente da ..."). The lines that name
// them are kept so the claim is checkable; the company names are matched against contract winners.
const mgrLines = people.filter(p => p.kind === 'deputado').flatMap(p => p.cur.join('\n').split(/\n(?=\S)|;/).map(s => s.replace(/\s+/g, ' ').trim()).filter(s => /^gerente/i.test(s)).map(s => ({ mp: p.name, party: p.party, line: s })));
out.gerentes = mgrLines;
const ORG = [['Maurício Marques', 'CFL Serviços - Unipessoal, Lda', /^cfl servicos/], ['Maurício Marques', 'Neves Jesus & Fonseca Antunes, Lda.', /^neves jesus .*fonseca antunes/]];
const orgs = ORG.map(([mp, org, re]) => { const rows = all.filter(c => c.w.some(([, nm]) => re.test(norm(nm)))).map(row).sort((a, b) => a.pub < b.pub ? -1 : 1); return { mp, org, rows, total: rows.reduce((a, r) => a + r.p, 0) }; });
out.empresasDeputados = orgs;
out.mauricio = people.find(p => p.name === 'Maurício Marques');

// party advisers paid as freelancers by town halls ("apoio ao gabinete da vereação")
const PARTY = [['CH', /chega/], ['PS', /\bps\b|partido socialista/], ['PSD', /\bpsd\b|social democrata/], ['BE', /bloco de esquerda|\bbe\b/], ['L', /\blivre\b/], ['CDU', /\bcdu\b|\bpcp\b/], ['IL', /iniciativa liberal|\bil\b/], ['CDS', /\bcds\b/], ['PAN', /\bpan\b/]];
const avencas = all.filter(c => /^(Munic|C[âa]mara)/i.test(c.b[0][1]) && /verea[çc][ãa]o|vereador|grupo municipal/i.test(c.obj) && /aven[çc]a|assessor|apoio|secretariado/i.test(c.obj));
const avP = {}; for (const c of avencas) { const o = norm(c.obj); const k = (PARTY.find(([, re]) => re.test(o)) || ['sem partido no texto'])[0]; avP[k] ??= { n: 0, s: 0 }; avP[k].n++; avP[k].s += c.p || 0; }
out.avencas = { n: avencas.length, total: Math.round(avencas.reduce((a, c) => a + (c.p || 0), 0)), porPartido: avP, exemplos: avencas.filter(c => /chega|livre|\bps\b|psd|bloco|cdu|iniciativa liberal/i.test(c.obj)).slice(0, 12).map(row) };

// ---------- 2. contracts
// threshold histogram (direct awards, €500 bins)
const hist = {}; for (const c of all) { if (!AD.test(c.proc)) continue; const b = Math.floor((c.p || 0) / 500) * 500; if (b >= 15000 && b <= 31000) hist[b] = (hist[b] || 0) + 1; }
out.limiar = Object.entries(hist).map(([k, n]) => ({ de: +k, n })).sort((a, b) => a.de - b.de);
// top buyers in the 19,500-19,999 band
const band = {}; for (const c of all) if (AD.test(c.proc) && c.p >= 19500 && c.p < 20000) { const k = c.b[0][1]; band[k] = (band[k] || 0) + 1; }
out.limiarCompradores = Object.entries(band).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([buyer, n]) => ({ buyer, n }));
// repeated direct awards to the same company (real NIF only)
const pair = {};
for (const c of all) { if (!AD.test(c.proc) || placeholder(c.w[0][0])) continue; const k = c.b[0][0] + '>' + c.w[0][0]; (pair[k] ??= { buyer: c.b[0][1], winner: c.w[0][1], n: 0, total: 0, rows: [] }); pair[k].n++; pair[k].total += c.p || 0; pair[k].rows.push(row(c)); }
const pairs = Object.values(pair).filter(x => x.total < 5e8);
const pick = re => pairs.filter(x => re.test(x.buyer + '>' + x.winner)).map(x => ({ ...x, rows: x.rows.sort((a, b) => a.pub < b.pub ? -1 : 1) }));
out.gondomar = pick(/Munic[ií]pio de Gondomar>.*(rede ambiente|eurest)/i);
out.dentsu = pick(/Turismo de Portugal.*>(dentsu|luiz gomes)/i);
out.paresTop = pairs.sort((a, b) => b.total - a.total).slice(0, 15).map(x => ({ buyer: x.buyer, winner: x.winner, n: x.n, total: Math.round(x.total), exemplo: x.rows[0] }));
// single-bid open tenders >= €5M
const single = all.filter(c => /Concurso público/i.test(c.proc) && c.np === 1 && c.p >= 5e6 && c.p < 5e8).sort((a, b) => b.p - a.p);
out.umaProposta = { n: single.length, total: Math.round(single.reduce((a, c) => a + c.p, 0)), top: single.slice(0, 15).map(row) };
// price growth after signing (modification files), plausible ratios only (1.5x to 20x; above that is usually a decimal error)
const mods = new Map();
for (const f of fs.readdirSync(RAW).filter(f => /modcontrats\d{4}\.json$/.test(f))) for (const m of JSON.parse(fs.readFileSync(path.join(RAW, f), 'utf8'))) mods.set(m.idcontrato + '|' + m.modifContratoData + '|' + m.modifContratoPrecoAlterado, m);
const byC = {}; for (const m of mods.values()) (byC[m.idcontrato] ??= []).push(m);
const grow = [];
for (const [id, ms] of Object.entries(byC)) { const c = byId.get(id); if (!c || !(c.p >= 1e6)) continue; const np = Math.max(...ms.map(m => m.modifContratoPrecoAlterado || 0)); const r = np / c.p;
  if (r >= 1.5 && r <= 20) grow.push({ ...row(c), novo: Math.round(np), x: +r.toFixed(2), porque: [...new Set(ms.map(m => m.modifContratoFundamento).filter(Boolean))].join(' · ') }); }
out.derrapagens = grow.sort((a, b) => (b.novo - b.p) - (a.novo - a.p)).slice(0, 15);
// municipal + parish direct awards by month
const m = {}; for (const c of all) { if (!/^(Munic|Freguesia|Uni[ãa]o das Freguesias|C[âa]mara)/i.test(c.b[0][1]) || !/Ajuste Direto/i.test(c.proc)) continue; const k = (c.pub || '').slice(0, 7); if (k < '2023-01') continue; m[k] ??= { n: 0, s: 0 }; m[k].n++; m[k].s += c.p || 0; }
out.autarquiasMes = Object.entries(m).sort().map(([mes, x]) => ({ mes, n: x.n, total: Math.round(x.s) }));

// ---------- 3. laws: fastest from entry to final vote (XVII)
const ini = JSON.parse(fs.readFileSync(path.join(RAW, newest(/IniciativasXVII_json\.txt$/)), 'utf8'));
const laws = [];
for (const x of ini) { if (!/^(P|J)$/.test(x.IniTipo)) continue; const ev = x.IniEventos || []; const e = ev.find(e => e.Fase === 'Entrada'), f = ev.find(e => /Votação final global/i.test(e.Fase)); if (!e || !f) continue;
  const vt = (f.Votacao || [])[0] || {}; laws.push({ id: x.IniId, tipo: x.IniDescTipo, nr: x.IniNr, titulo: x.IniTitulo, autores: (x.IniAutorGruposParlamentares || []).map(g => g.GP).join(', ') || x.IniAutorOutros?.nome || '',
    entrada: e.DataFase, final: f.DataFase, dias: Math.round((new Date(f.DataFase) - new Date(e.DataFase)) / 864e5), unanime: vt.unanime === 'unanime', votos: (vt.detalhe || '').replace(/<[^>]+>/g, '').trim(),
    link: `https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalheIniciativa.aspx?BID=${x.IniId}` }); }
out.leisRapidas = laws.sort((a, b) => a.dias - b.dias).slice(0, 12);
out.nLeis = laws.length;
const l642 = ini.find(x => x.IniNr === '642' && x.IniTipo === 'J');
out.iva = { id: l642.IniId, autores: (l642.IniAutorDeputados || []).map(d => d.nome), fases: l642.IniEventos.map(e => ({ data: e.DataFase, fase: e.Fase, unanime: (e.Votacao || []).some(v => v.unanime === 'unanime') })),
  autoresPerfil: (l642.IniAutorDeputados || []).map(d => { const p = people.find(p => p.name === d.nome); return { nome: d.nome, prof: p?.prof || '', dist: p?.dist || '' }; }) };

fs.writeFileSync(path.join(W, 'dados.json'), JSON.stringify(out, null, 1));
console.log('ok', out.contratos, 'contratos ·', out.nomes.length, 'nomes ·', orgs.length, 'empresas de deputados ·', out.avencas.n, 'avenças ·', out.umaProposta.n, 'uma proposta');
for (const o of orgs) console.log('  empresa', o.mp, '|', o.org, '|', o.rows.length, o.total);
console.log('  avenças por partido', JSON.stringify(avP));
