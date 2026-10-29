// Builds design-temas-sub-data.js for the theme mock design-tema-subtemas.html from the real web/public data files.
// Theme → sub-theme → committee ↔ budget area ↔ ministry follow core/themes.ts (copied here: the mocks are plain JS).
// A sub-theme is one committee (or two that share a subject) with the budget area whose COFOG function covers it, if it has its own.
// Run: node docs/design-temas-data.cjs
const fs = require('fs');
const path = require('path');
const D = p => require(path.join(__dirname, '..', 'web', 'public', p));

const THEMES = [
  { key: 'social', label: 'Saúde e social', color: '#9E4C5C', subs: [
    { key: 'saude', label: 'Saúde', committees: ['CS'], area: '07' },
    { key: 'trabalho', label: 'Trabalho e proteção social', committees: ['CTSSI'], area: '10' }] },
  { key: 'educacao', label: 'Educação e cultura', color: '#2F6E8F', subs: [
    { key: 'educacao', label: 'Educação e ciência', committees: ['CEC'], area: '09' },
    { key: 'cultura', label: 'Cultura, comunicação e desporto', committees: ['CCCJD'], area: '08' }] },
  { key: 'economia', label: 'Economia e infraestruturas', color: '#9C7629', subs: [
    { key: 'economia', label: 'Economia', committees: ['CECT'], area: '04' },
    { key: 'habitacao', label: 'Infraestruturas e habitação', committees: ['CIMH'], area: '06' },
    { key: 'agricultura', label: 'Agricultura e pescas', committees: ['CAPes'], area: null }] },
  { key: 'seguranca', label: 'Segurança e justiça', color: '#3D4A61', subs: [
    { key: 'defesa', label: 'Defesa', committees: ['CDN'], area: '02' },
    { key: 'justica', label: 'Justiça, direitos e segurança', committees: ['CACDLG'], area: '03' }] },
  { key: 'ambiente', label: 'Ambiente', color: '#7C8835', subs: [
    { key: 'ambiente', label: 'Ambiente e energia', committees: ['CAEne'], area: '05' }] },
  { key: 'estado', label: 'Estado e finanças', color: '#7B8188', subs: [
    { key: 'financas', label: 'Finanças e administração pública', committees: ['COFAP'], area: '01' },
    { key: 'externos', label: 'Assuntos externos e europeus', committees: ['CNECP', 'CAE'], area: null },
    { key: 'reforma', label: 'Reforma do Estado e poder local', committees: ['CREPL'], area: null }] }
];
const AREA_COLOR = { '07': '#9E4C5C', '10': '#BF8590', '09': '#2F6E8F', '08': '#739AAF', '04': '#9C7629', '06': '#AA915A', '02': '#3D4A61', '03': '#6A7AAE', '05': '#7C8835', '01': '#7B8188' };
const AREA_MINISTRIES = {
  '01': ['Ministério das Finanças'], '02': ['Ministério da Defesa Nacional'], '03': ['Ministério da Administração Interna', 'Ministério da Justiça'],
  '04': ['Ministério da Economia e da Coesão Territorial'], '05': ['Ministério do Ambiente e Energia'], '07': ['Ministério da Saúde'],
  '08': ['Ministério da Cultura, Juventude e Desporto'], '09': ['Ministério da Educação, Ciência e Inovação'], '10': ['Ministério do Trabalho, Solidariedade e Segurança Social']
};
const AREA_SHORT = { '01': 'Serviços gerais', '02': 'Defesa', '03': 'Segurança e justiça', '04': 'Economia', '05': 'Ambiente', '06': 'Habitação', '07': 'Saúde', '08': 'Desporto e cultura', '09': 'Educação', '10': 'Proteção social' };
const TODAY = '2026-10-29';
const fold = s => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const clean = s => (s || '').trim().replace(/\s+/g, ' ');

const votesFile = D('data/votes.json');
const votes = Array.isArray(votesFile) ? votesFile : (votesFile.votes || Object.values(votesFile)[0]);
const inf = D('data/influencia.json');
const budget = D('data/budget.json');
const tut = D('derived/tutelas.json');
const parties = D('data/parties.json');
const seats = Object.fromEntries(parties.parties.filter(p => p.seats && p.seats.value > 0).map(p => [p.code, p.seats.value]));
const nameToCode = new Map(Object.entries(inf.committees).map(([c, n]) => [fold(n), c]));
const codeOfName = n => nameToCode.get(fold(n)) || null;
const b26 = budget.years.find(y => y.year === 2026);
const ministry = name => tut.ministries.find(z => z.region === 'republica' && z.name === name);

/** Every number and list the pages show, for one set of committees and budget areas. */
function slice(committees, areas) {
  const isIn = c => c && committees.includes(c);
  const v = votes.filter(x => isIn(x.theme && x.theme.name ? codeOfName(x.theme.name) : null));
  const laws = v.filter(x => x.kind === 'lei' && x.finalResult && x.finalResult.value === 'Aprovado').sort((a, b) => (b.dates.finalGlobal || '').localeCompare(a.dates.finalGlobal || ''));
  const hearings = [...inf.audicoes, ...inf.audiencias].filter(h => isIn(h.c));
  const opinions = inf.opinions.filter(o => isIn(codeOfName(o.committee)));
  const consultations = inf.consultations.filter(c => isIn(codeOfName(c.committee)));
  const open = consultations.filter(c => c.to >= TODAY).sort((a, b) => a.to.localeCompare(b.to));
  const months = {};
  for (const x of v) { const m = (x.dates.generalidade || '').slice(0, 7); if (!m) continue; months[m] ||= { a: 0, r: 0 }; months[m][x.result.value === 'Aprovado' ? 'a' : 'r']++; }
  const moving = v.filter(x => x.stage && !x.stage.end && x.result.value === 'Aprovado' && !(x.finalResult && x.finalResult.value))
    .sort((a, b) => (b.stage.date || '').localeCompare(a.stage.date || ''));
  const stages = {};
  for (const x of moving) stages[x.stage.label] = (stages[x.stage.label] || 0) + 1;
  const auth = {};
  for (const x of v) for (const n of x.authors.names) { (auth[n] ||= { n: 0, ok: 0 }).n++; if (x.result.value === 'Aprovado') auth[n].ok++; }
  const groups = {};
  for (const h of hearings) groups[h.g] = (groups[h.g] || 0) + 1;
  const mins = areas.flatMap(a => AREA_MINISTRIES[a] || []).map(ministry).filter(Boolean);
  const merge = (key, id) => { const m = new Map(); for (const x of mins.flatMap(z => z[key] || [])) { const o = m.get(x[id]) || { name: x.name, euros: 0, contracts: 0 }; o.euros += x.euros; o.contracts += x.contracts; m.set(x[id], o); } return [...m.values()].sort((a, b) => b.euros - a.euros).slice(0, 3); };
  const ini = id => inf.initiatives[id] || {};
  return {
    counts: { votes: v.length, approved: v.filter(x => x.result.value === 'Aprovado').length, laws: laws.length, moving: moving.length,
      hearings: hearings.length, opinions: opinions.reduce((n, o) => n + o.asked.length, 0), consultations: consultations.length, open: open.length },
    months: Object.entries(months).sort().slice(-12).map(([m, c]) => ({ m, ...c })),
    latest: [...v].sort((a, b) => (b.dates.generalidade || '').localeCompare(a.dates.generalidade || '')).slice(0, 3)
      .map(x => ({ number: x.number, kind: x.kind, date: x.dates.generalidade, result: x.result.value, title: clean(x.title.value) })),
    laws: laws.slice(0, 4).map(x => ({ number: x.number, date: x.dates.finalGlobal, authors: x.authors.names, title: clean(x.title.value), stage: ini(x.iniId).stage?.label || null })),
    moving: { stages: Object.entries(stages).sort((a, b) => b[1] - a[1]), list: moving.slice(0, 3).map(x => ({ number: x.number, title: clean(x.title.value), stage: x.stage.label, step: x.stage.i, of: x.stage.n })) },
    authors: Object.entries(auth).filter(([n]) => seats[n]).sort((a, b) => b[1].n - a[1].n).map(([party, c]) => ({ party, ...c })),
    groups,
    lastHeard: [...hearings].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3).map(h => ({ date: h.date, c: h.c, who: h.who.join(', '), g: h.g })),
    open: open.map(c => ({ to: c.to, from: c.from, committee: codeOfName(c.committee), number: ini(c.ini).number, type: ini(c.ini).type, title: clean(ini(c.ini).title) })),
    areas: areas.map(code => ({ code, name: AREA_SHORT[code], color: AREA_COLOR[code], plan: b26.plan.byArea[code], spent: b26.spent.byArea[code] })),
    ministries: areas.flatMap(code => (AREA_MINISTRIES[code] || []).map(name => { const m = ministry(name); const y = m && m.years.find(z => z.year === 2026);
      return m ? { name, area: code, color: AREA_COLOR[code], euros: y ? y.euros : 0, contracts: y ? y.contracts : 0 } : null; }).filter(Boolean)),
    divisions: merge('divisions', 'division'), bodies: merge('bodies', 'nif'), suppliers: merge('suppliers', 'nif')
  };
}

const out = { today: TODAY, spentUntil: b26.spent.untilMonth, seats, themes: [] };
for (const t of THEMES) {
  const all = slice(t.subs.flatMap(s => s.committees), t.subs.map(s => s.area).filter(Boolean));
  out.themes.push({
    key: t.key, label: t.label, color: t.color, ...all,
    subs: t.subs.map(s => ({ key: s.key, label: s.label, color: s.area ? AREA_COLOR[s.area] : t.color, ownArea: !!s.area,
      committees: s.committees.map(c => ({ code: c, name: inf.committees[c] })), ...slice(s.committees, s.area ? [s.area] : []) }))
  });
}
fs.writeFileSync(path.join(__dirname, 'design-temas-sub-data.js'), 'window.TEMAS = ' + JSON.stringify(out) + ';\n');
for (const t of out.themes) console.log(t.label.padEnd(28), t.subs.map(s => `${s.label}: ${s.counts.votes}v ${s.counts.laws}l ${s.counts.hearings}h`).join(' | '));
