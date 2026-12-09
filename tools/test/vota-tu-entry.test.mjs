import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { importTs } from './lib/ts.mjs';

/*
 * The game entry shell (plan docs/ToDo/plano-abertura-jogos.md, F2): the «Todos» tap rule, the CTA words of §3.3, the steps of a spec,
 * and the plain pickers (one button per candidacy and per theme, no NaN / undefined). Real codes, names and colours: web/public/data.
 * The shell's Shared is a hand-written fake that applies the same field rules as the real one (field-pick.ts).
 */
const FP = await importTs('src/app/features/vota-tu/field-pick.ts');
const E = await importTs('src/app/features/vota-tu/vota-tu-entry.ts');
const PK = await importTs('src/app/features/vota-tu/entry-pickers.ts');
const PUB = path.resolve(import.meta.dirname, '../../web/public');
const cands = JSON.parse(fs.readFileSync(path.join(PUB, 'data/candidaturas.json'), 'utf8')).candidaturas;
const UNITS = cands.map(c => c.code);

test('«Todos» on: a tap on a party takes out only that party', () => {
  const r = FP.tapField(UNITS, UNITS, UNITS[2]);
  assert.deepEqual(r.picked, UNITS.filter(u => u !== UNITS[2]));
  assert.equal(r.kind, 'some');
});

test('a tap on a party that is out puts it back; everyone in is «Todos» again', () => {
  const r = FP.tapField(UNITS, UNITS.filter(u => u !== UNITS[0]), UNITS[0]);
  assert.deepEqual(r.picked, UNITS);
  assert.equal(r.kind, 'all');
});

test('the pick falls to a draft at 1, to nobody at 0, and a code outside the list changes nothing', () => {
  assert.equal(FP.tapField(UNITS, [UNITS[0], UNITS[1]], UNITS[0]).kind, 'draft');
  assert.equal(FP.tapField(UNITS, [UNITS[0]], UNITS[0]).kind, 'none');
  assert.deepEqual(FP.tapField(UNITS, [UNITS[0], UNITS[1]], 'XX').picked, [UNITS[0], UNITS[1]]);
  assert.deepEqual(FP.tapField(UNITS, [UNITS[1], UNITS[0]], UNITS[3]).picked, [UNITS[0], UNITS[1], UNITS[3]], 'kept in the site order');
});

const base = { step: 'p', last: false, all: true, picked: UNITS.length, min: 2, themes: 0, state: { needTopic: true, fieldShort: 0, n: 0, need: 8, names: '', noun: ['carta', 'cartas'] } };
const cta = o => E.entryCta({ ...base, ...o, state: { ...base.state, ...(o.state ?? {}) } });

test('CTA, party step: all, enough, short', () => {
  assert.deepEqual(cta({}), { label: 'Jogar com todos', ok: true });
  assert.deepEqual(cta({ all: false, picked: 3 }), { label: 'Seguir com 3 partidos', ok: true });
  assert.deepEqual(cta({ all: false, picked: 1, min: 4 }), { label: 'Escolhe mais 3', ok: false });
  assert.deepEqual(cta({ all: false, picked: 0, min: 2 }), { label: 'Escolhe pelo menos 2', ok: false });
});

test('CTA, theme step: none, picked, too few, last or not', () => {
  assert.deepEqual(cta({ step: 't', last: true }), { label: 'Escolhe pelo menos 1 tema', ok: false });
  assert.deepEqual(cta({ step: 't', last: true, themes: 2, state: { needTopic: false, n: 87 } }), { label: 'Começar · 87 cartas', ok: true });
  assert.deepEqual(cta({ step: 't', last: false, themes: 1, state: { needTopic: false, n: 1 } }).ok, false);
  assert.equal(cta({ step: 't', last: false, themes: 1, state: { needTopic: false, n: 20 } }).label, 'Seguir · 20 cartas');
  assert.equal(cta({ step: 't', last: true, themes: 1, state: { needTopic: false, n: 4, need: 8, names: 'Casa' } }).label, 'Só 4 cartas em Casa · junta outro tema');
  assert.equal(cta({ step: 't', last: true, themes: 0, state: { needTopic: false, n: 30 } }).label, 'Começar com todos os temas');
  assert.equal(cta({ step: 'o', last: true }).label, 'Começar');
  assert.equal(cta({ step: 'o', last: true, ownReady: false }).ok, false);
});

/* A fake Shared for entry(): the same filter of «who is in» as the real one, the life cards as a short fixed list. */
function fakeS({ picked = UNITS, themes = [] } = {}) {
  const S = {
    UNITS_ALL: UNITS, MAX_TEMA: 3, TEMA: { life: [...themes], std: [], byTheme: false },
    fieldPicked: () => [...picked], fieldAllOn: () => picked.length === UNITS.length, fieldReady: min => picked.length === UNITS.length || picked.length >= min,
    temaOn: () => S.TEMA.life.length, nameOf: u => cands.find(c => c.code === u)?.name ?? u, colorOf: () => '#123456', SEATS: Object.fromEntries(UNITS.map(u => [u, 10])),
    themeTiles: () => ['casa', 'saude', 'trabalho', 'impostos'].map(id => ({ act: 'tm-life', key: id, label: id.toUpperCase(), n: 12, k: S.TEMA.life.indexOf(id) })),
    esc: s => String(s), bar: () => '<div class="sbar"></div>', ruleBox: () => '<details class="rule"></details>'
  };
  return S;
}
const spec = (over = {}) => ({ game: 'funil', field: { min: 2 }, topics: { unit: ['carta', 'cartas'] }, status: () => ({ needTopic: false, fieldShort: 0, n: 40, need: 8, names: '', noun: ['carta', 'cartas'] }), start() {}, ...over });
const count = (html, re) => (html.match(re) ?? []).length;

test('steps per spec: Partidos · Temas · Já! with a field, Temas · Já! without', () => {
  const withField = E.entry(fakeS(), spec());
  assert.equal(count(withField, /data-act="en-step"/g), 2);
  assert.ok(withField.includes('<b>Partidos</b>') && withField.includes('<b>Temas</b>') && withField.includes('<b>Já!</b>'));
  const noField = E.entry(fakeS(), spec({ field: false }));
  assert.equal(count(noField, /data-act="en-step"/g), 1);
  assert.ok(!noField.includes('<b>Partidos</b>'));
  const own = E.entry(fakeS(), spec({ own: { label: 'Nomes', view: () => '<p>x</p>' } }));
  assert.equal(count(own, /data-act="en-step"/g), 3);
});

test('the first screen: the party picker has one button per candidacy, the CTA says «Jogar com todos», no NaN or undefined', () => {
  const S = fakeS(), html = E.entry(S, spec());
  assert.equal(count(html, /data-act="en-p"/g), UNITS.length);
  assert.ok(html.includes('Jogar com todos'));
  assert.ok(html.includes('class="ent-all"') && html.includes('data-act="en-all"'));
  assert.ok(!/undefined|NaN|\[object/.test(html));
});

test('D4: a tab that already has a theme pick opens on the last step, the first one done', () => {
  const html = E.entry(fakeS({ themes: ['casa'] }), spec());
  assert.equal(count(html, /data-act="en-tile"/g), 0);
  assert.equal(count(html, /data-act="en-t"/g), 4, 'one tile per theme');
  assert.ok(html.includes('ent-st done'), 'the party step is done');
  assert.ok(html.includes('Começar · 40 cartas'));
  assert.ok(html.includes('data-act="en-back"'));
  assert.ok(!/undefined|NaN|\[object/.test(html));
});

test('a locked candidacy is drawn but cannot be tapped', () => {
  const html = PK.pickerOf('plain').party({ min: 2, all: true, byTheme: false, max: 3, optional: false, unit: ['carta', 'cartas'], tiles: [], count: 8,
    parties: [{ code: 'PS', name: 'Partido Socialista', color: '#111111', on: true }, { code: 'JPP', name: 'Juntos Pelo Povo', color: '#222222', on: false, locked: 'não entra neste jogo' }] });
  assert.equal(count(html, /data-act="en-p"/g), 1);
  assert.ok(/data-p="JPP"[^>]*aria-pressed="false"/.test(html) && /<button[^>]*disabled[^>]*data-p="JPP"/.test(html));
});

test('the slots show the order of the picked themes, only the new one lands', () => {
  const tiles = [{ key: 'a', label: 'A', n: 3, k: 1, disabled: false }, { key: 'b', label: 'B', n: 3, k: 0, disabled: false }, { key: 'c', label: 'C', n: 3, k: -1, disabled: false }];
  const html = PK.pickerOf('plain').slots({ min: 2, all: true, parties: [], byTheme: false, max: 3, optional: false, unit: ['lei', 'leis'], tiles, count: 0 }, 'a');
  assert.equal(count(html, /ent-sl f/g), 2);
  assert.equal(count(html, / new"/g), 1);
  assert.ok(html.indexOf('>B<') < html.indexOf('>A<'), 'B was tapped first');
  assert.ok(html.includes('Opcional'));
});

/* ===== F3: the six openings ===== */
const SC = await importTs('src/app/features/vota-tu/entry-scenes.ts');
const games = ['mini', 'funil', 'cegas', 'cartas', 'claras', 'duo'];
const partiesOf = n => UNITS.slice(0, n).map((code, i) => ({ code, color: `#0${i}${i}${i}${i}${i}` }));

test('every opening renders with 2, 4 and 9 parties and with long names: no NaN, undefined or [object]', () => {
  for (const g of games) for (const n of [2, 4, 9]) {
    const html = SC.opening(g, { parties: partiesOf(n), names: ['A'.repeat(60), 'B<script>'] });
    assert.ok(html.length > 20 && !/undefined|NaN|\[object/.test(html), `${g} ${n}`);
    assert.ok(!html.includes('<script>'), 'names are escaped');
  }
});

test('each opening ends by «Já!» and starts the game within 2.4 s', () => {
  for (const g of games) { assert.ok(SC.OPEN_MS[g] <= 2400, g); assert.ok(SC.opening(g, { parties: partiesOf(4) }).includes('Já!'), g); }
  assert.ok(SC.OPEN_MS_REDUCED <= 300);
});

test('Linhas vermelhas draws one ball per picked party, in that party colour', () => {
  const ps = partiesOf(5), html = SC.opening('funil', { parties: ps });
  assert.equal(count(html, /class="ent-fall"/g), 5);
  for (const p of ps) assert.ok(html.includes(`fill="${p.color}"`));
});

test('Faz maioria uses no party colour and no pick; A dois draws account icons, no faces', () => {
  const html = SC.opening('cartas', { parties: partiesOf(9) });
  assert.ok(!/fill="#[0-9a-f]{3,6}"/i.test(html), 'only tokens');
  const d = SC.opening('duo', { parties: [], names: ['Ana', 'Rui'] });
  assert.equal(count(d, /<svg/g), 2); assert.ok(d.includes('Ana') && d.includes('Rui'));
});

test('reduced motion draws only «Já!»', () => {
  for (const g of games) { const h = SC.opening(g, { parties: partiesOf(4) }, true); assert.ok(h.includes('Já!') && !/<svg/.test(h)); }
});

test('the opening stage: one skip button, one live line; a late timer cannot start the game after a reset', () => {
  let started = 0; const timers = [];
  const S = fakeS(), sp = spec({ start() { started++; } });
  S.later = (fn, ms) => timers.push({ fn, ms });
  S.render = () => {}; S.scr = { querySelector: () => null, querySelectorAll: () => [] }; S.TEMA.life = ['casa'];
  const play = () => { E.entry(S, sp); E.entryTap(S, 'en-next'); };
  play();                                                        // D4 opens on the last step; one tap → opening
  const html = E.entry(S, sp);
  assert.equal(count(html, /data-act="en-skip"/g), 1);
  assert.ok(html.includes('role="status"') && html.includes('A começar'));
  assert.equal(timers.length, 1); assert.ok(timers[0].ms <= 2400);
  E.entryReset(S); timers[0].fn();
  assert.equal(started, 0, 'left the game: the late timer does nothing');
  play(); E.entry(S, sp); E.entryTap(S, 'en-skip');
  assert.equal(started, 1, 'a tap skips straight to the game');
});

/* ===== F4: Linhas vermelhas, O funil + Fitas ===== */
const mkIn = (over = {}) => ({ min: 2, all: true, byTheme: false, max: 3, optional: false, unit: ['carta', 'cartas'], count: 9,
  parties: UNITS.map((code, i) => ({ code, name: code + ' nome', color: `#1${i}2${i}3${i}`, on: true })),
  tiles: ['casa', 'saude', 'salario', 'impostos', 'pensoes', 'filhos', 'seguranca', 'imigracao'].map((key, k) => ({ key, label: key, icon: '<svg/>', n: 10 + k, k: -1, disabled: false })), ...over });

test('O funil: one button per candidacy, every ball at its own pile place, no NaN', () => {
  const html = PK.pickerOf('funil').party(mkIn());
  assert.equal(count(html, /data-act="en-p"/g), UNITS.length);
  const spots = [...html.matchAll(/--ix:(-?\d+)px;--iy:(-?\d+)px/g)].map(m => m[1] + ',' + m[2]);
  assert.equal(new Set(spots).size, Math.min(UNITS.length, 9), 'one slot each');
  assert.ok(!/undefined|NaN|\[object/.test(html));
  assert.ok(html.includes('no funil'));
});

test('O funil: a ball that leaves lets the one above drop in, and nothing else moves', () => {
  const pk = PK.pickerOf('funil'), all = mkIn(), at = html => Object.fromEntries([...html.matchAll(/data-p="([^"]+)" aria-pressed[^>]*--ix:(-?\d+)px;--iy:(-?\d+)px/g)].map(m => [m[1], m[2] + ',' + m[3]]));
  const before = at(pk.party(all));
  const gone = UNITS[0], slot = before[gone];
  const after = at(pk.party(mkIn({ parties: all.parties.map(p => p.code === gone ? { ...p, on: false } : p), count: 8 })));
  const moved = Object.keys(before).filter(c => c !== gone && before[c] !== after[c]);
  assert.ok(moved.length >= 1 && moved.length <= 3, 'only the balls above the hole fall: ' + moved);
  assert.ok(Object.values(after).includes(slot) || moved.length > 0);
});

test('Fitas: one button per theme, the picked ones numbered, the slots follow the tap order', () => {
  const tiles = mkIn().tiles.map((t, i) => i === 2 ? { ...t, k: 0 } : i === 0 ? { ...t, k: 1 } : t);
  const pk = PK.pickerOf('funil'), i = mkIn({ tiles }), html = pk.theme(i, pk.slots(i, 'casa'));
  assert.equal(count(html, /data-act="en-t"/g), 8);
  assert.equal(count(html, /class="ent-tbw f/g), 2);
  assert.equal(count(html, /ent-tbw f new/g), 1);
  assert.ok(html.indexOf('>salario<') < html.indexOf('>casa<'));
  assert.ok(!/undefined|NaN|\[object/.test(html));
});

test('Fitas never use red, and the funnel draws no outline on a ball', () => {
  const css = fs.readFileSync(path.resolve(import.meta.dirname, '../../web/src/app/features/vota-tu/vota-tu-entry.css'), 'utf8');
  const b = css.slice(css.indexOf('Linhas vermelhas: O funil + Fitas'));
  assert.ok(!/var\(--red\)|#DA291C/i.test(b), 'no red in the pickers');
  assert.ok(!/\.ent-fd[^{]*\{[^}]*(border:\s*[1-9]|outline:\s*[1-9]|box-shadow)/.test(b.replace(/:focus-visible[^}]*}/g, '')), 'flat balls');
});

/* ===== F5: Hemiciclo + Cartões da vida (Rápido e simples), Cartas na mão (Faz maioria) ===== */
const seatsIn = (n = 230) => { const base = Math.floor(n / UNITS.length); return UNITS.map((_, i) => (i === 0 ? n - base * (UNITS.length - 1) : base)); };
const mkParties = (n = 230) => UNITS.map((code, i) => ({ code, name: code + ' nome', color: `#2${i}3${i}4${i}`, seats: seatsIn(n)[i], on: true }));

test('Hemiciclo: one seat per deputy, a wedge and a legend button per candidacy, the centre says how many', () => {
  const html = PK.pickerOf('mini').party(mkIn({ parties: mkParties() }));
  assert.equal(count(html, /<circle /g), 230);
  assert.equal(count(html, /class="ent-pg/g), UNITS.length);
  assert.equal(count(html, /class="ent-lg/g), UNITS.length);
  assert.ok(html.includes('230') && html.includes('jogam todos'));
  assert.ok(!/undefined|NaN|\[object/.test(html));
  const some = PK.pickerOf('mini').party(mkIn({ all: false, count: 1, parties: mkParties().map((p, i) => ({ ...p, on: i === 0 })) }));
  assert.ok(some.includes('deputados em jogo'));
});

test('Hemiciclo: the seat delay is capped, so a wave never takes long', () => {
  const html = PK.pickerOf('mini').party(mkIn({ parties: mkParties() }));
  const max = Math.max(...[...html.matchAll(/transition-delay:(\d+)ms/g)].map(m => +m[1]));
  assert.ok(max <= 320);
});

test('Cartões da vida: one card per theme, the count in words, numbered when picked', () => {
  const tiles = mkIn().tiles.map((t, i) => i === 1 ? { ...t, k: 0 } : t), i = mkIn({ tiles }), pk = PK.pickerOf('mini');
  const html = pk.theme(i, pk.slots(i));
  assert.equal(count(html, /data-act="en-t"/g), 8);
  assert.equal(count(html, /class="ent-tc"[^>]*aria-pressed="true"/g), 1);
  assert.ok(html.includes('class="ent-sl f'));
});

test('Cartas na mão: no party step, a fan of cards on the felt that picks the same themes; disabled cards stay solid', () => {
  assert.equal(PK.pickerOf('cartas').party(mkIn()), '');
  const tiles = mkIn().tiles.map((t, k) => ({ ...t, k: k < 3 ? k : -1, disabled: k >= 3 })), i = mkIn({ tiles, optional: true }), pk = PK.pickerOf('cartas');
  const html = pk.theme(i, pk.slots(i));
  assert.equal(count(html, /data-act="en-t"/g), 8);
  assert.ok(html.includes('class="ent-felt"') && html.includes('class="ent-hand"') && html.includes('en-tall'));
  assert.ok(/--r:-?\d+\.\d+deg;--x:-?\d+px;--arc:\d+px/.test(html), 'a circular fan');
  const css = fs.readFileSync(path.resolve(import.meta.dirname, '../../web/src/app/features/vota-tu/vota-tu-entry.css'), 'utf8');
  assert.ok(!/\.ent-(ag|tc|tp):disabled[^{]*\{[^}]*opacity/.test(css), 'D12: disabled cards are solid, not faded');
  const wide = mkIn({ tiles: Array.from({ length: 13 }, (_, k) => ({ key: 'a' + k, label: 'A' + k, icon: '', n: 3, k: -1, disabled: false })) });
  assert.ok(pk.theme(wide, '').includes('ent-hand wrap'), '13 areas wrap instead of a fan');
});

/* ===== F6: Tapado na cor + Envelopes (Às cegas), Capa lisa + Carimbos (Dizem e fazem?) ===== */
test('Tapado na cor: one disc per candidacy with the party colour as data, a «?», no bracket', () => {
  const html = PK.pickerOf('cegas').party(mkIn({ parties: mkParties() }));
  assert.equal(count(html, /data-act="en-p"/g), UNITS.length);
  assert.equal(count(html, /class="q"/g), UNITS.length);
  assert.ok(!/bracket|ent-br/.test(html) && !/undefined|NaN|\[object/.test(html));
});

test('Às cegas: the favourite step offers the chosen parties, one heart badge, optional', () => {
  const html = PK.favPane(mkParties().slice(0, 4), 'PS');
  assert.equal(count(html, /data-act="fav"/g), 4);
  assert.equal(count(html, /aria-pressed="true"/g), 1);
  assert.ok(html.includes('Opcional') && html.includes('class="hrt"'));
});

test('Envelopes: one per theme, a seal that carries the order number, «Todos os temas» switch when optional', () => {
  const tiles = mkIn().tiles.map((t, k) => k === 0 ? { ...t, k: 0 } : t), i = mkIn({ tiles, optional: true }), pk = PK.pickerOf('cegas');
  const html = pk.theme(i, pk.slots(i, 'casa'));
  assert.equal(count(html, /data-act="en-t"/g), 8);
  assert.equal(count(html, /class="seal"/g), 8);
  assert.ok(html.includes('en-tall') && html.includes('ent-es f new'));
});

test('Capa lisa: the JPP is an empty locked slot with its reason, not a button; the others are real buttons', () => {
  const parties = mkParties().map(p => p.code === 'JPP' ? { ...p, on: false, locked: 'não entra neste jogo' } : p), html = PK.pickerOf('claras').party(mkIn({ parties }));
  const jpp = parties.some(p => p.code === 'JPP');
  assert.equal(count(html, /data-act="en-p"/g), UNITS.length - (jpp ? 1 : 0));
  if (jpp) assert.ok(html.includes('sem programa nacional') && !html.includes('data-arg="JPP"'));
  assert.ok(!/shelf-bar|ent-bar/.test(html));
  assert.ok(html.includes(`Todos os ${UNITS.length - (jpp ? 1 : 0)}`));
});

test('Carimbos: one stamp per theme; the sheet shows the picked ones in order; red is never used', () => {
  const tiles = mkIn().tiles.map((t, k) => k === 3 ? { ...t, k: 0 } : t), i = mkIn({ tiles }), pk = PK.pickerOf('claras');
  const html = pk.theme(i, pk.slots(i, 'impostos'));
  assert.equal(count(html, /data-act="en-t"/g), 8);
  assert.equal(count(html, /class="imp new"/g), 1);
  const css = fs.readFileSync(path.resolve(import.meta.dirname, '../../web/src/app/features/vota-tu/vota-tu-entry.css'), 'utf8');
  assert.ok(!/\.ent-(stp|bk|ev|pp)[^{]*\{[^}]*var\(--red\)/.test(css));
});

/* ===== F7: A dois, Discos + Balões + the names step ===== */
test('Discos: two account icons (no faces) at the ends of one line, one flat disc per candidacy', () => {
  const html = PK.pickerOf('duo').party(mkIn({ parties: mkParties() }));
  assert.equal(count(html, /data-act="en-p"/g), UNITS.length);
  assert.equal(count(html, /class="av"/g), 2);
  assert.ok(!/<circle[^>]*r="(6|7)"/.test(html) && !/mouth|eye/.test(html), 'no faces');
  assert.ok(html.includes('partidos em jogo'));
  assert.ok(!/undefined|NaN|\[object/.test(html));
});

test('Balões: one bubble per theme, the slots sit between the two people', () => {
  const tiles = mkIn().tiles.map((t, k) => k === 1 ? { ...t, k: 0 } : t), i = mkIn({ tiles }), pk = PK.pickerOf('duo');
  const html = pk.theme(i, pk.slots(i, 'saude'));
  assert.equal(count(html, /data-act="en-t"/g), 8);
  assert.equal(count(html, /class="av"/g), 2);
  assert.ok(html.includes('falamos de…') && html.includes('bx f new'));
});

test('Nomes: the two inputs reach the game without a redraw (data-act-input) and are escaped', () => {
  const html = PK.namesPane('Ana"<b>', 'Rui');
  assert.equal(count(html, /data-act-input="dm-n[12]"/g), 2);
  assert.ok(!html.includes('<b>') && html.includes('&lt;b&gt;'));
  assert.equal(count(html, /class="av"/g), 2);
});

test('A dois on the shell: Partidos · Temas · Nomes · Já!, and the last step starts the game', () => {
  const html = E.entry(fakeS(), spec({ game: 'duo', own: { label: 'Nomes', view: () => PK.namesPane('', '') } }));
  assert.ok(html.includes('<b>Nomes</b>') && count(html, /data-act="en-step"/g) === 3);
});

/* ===== Review fixes (09-12-2026): the opening ends by itself, a failed start leaves no dead screen, a short field blocks every step ===== */
test('the opening starts the game on its own even though every redraw builds a NEW spec object', () => {
  let started = 0; const timers = [];
  const S = fakeS(); S.later = (fn, ms) => timers.push({ fn, ms }); S.render = () => {}; S.TEMA.life = ['casa'];
  S.scr = { querySelector: () => null, querySelectorAll: () => [] };
  const mk = () => spec({ start() { started++; } });
  E.entry(S, mk()); E.entryTap(S, 'en-next');       // → opening
  E.entry(S, mk());                                   // the game redraws with a fresh spec
  assert.equal(timers.length, 1);
  timers[0].fn();
  assert.equal(started, 1, 'the timer starts the game');
});

test('a game that cannot start (its own guard) leaves the stage: the screen is redrawn, never a dead stage', () => {
  let renders = 0; const timers = [];
  const S = fakeS(); S.later = (fn, ms) => timers.push({ fn, ms }); S.TEMA.life = ['casa'];
  S.render = () => { renders++; };
  S.scr = { querySelector: sel => sel === '.ent-stage' ? {} : null, querySelectorAll: () => [] };   // the stage is still there after start()
  const sp = spec({ start() { /* the game said no */ } });
  E.entry(S, sp); E.entryTap(S, 'en-next');
  const before = renders; timers[0].fn();
  assert.ok(renders > before, 'redrawn');
});

test('a field the game finds too short (a locked party, its own floor) blocks the CTA on every step and the steps', () => {
  const short = { fieldShort: 1, needTopic: false, n: 40, need: 8, names: '', noun: ['proposta', 'propostas'] };
  assert.deepEqual(cta({ all: true, state: short }), { label: 'Escolhe mais 1', ok: false });
  assert.equal(cta({ step: 't', last: true, themes: 2, state: { ...short, needTopic: false } }).ok, false);
  const html = E.entry(fakeS({ themes: ['casa'] }), spec({ status: () => short }));
  assert.ok(!html.includes('ent-st done'), 'the party step is not done, so D4 does not skip it');
  assert.ok(html.includes('Escolhe mais 1'));
});

test('the game\'s own tail shows under the CTA on the last step only', () => {
  const sp = spec({ status: () => ({ needTopic: false, fieldShort: 0, n: 40, need: 8, names: '', noun: ['carta', 'cartas'], tail: 'O Governo está incluído.' }) });
  assert.ok(E.entry(fakeS({ themes: ['casa'] }), sp).includes('O Governo está incluído.'));
  assert.ok(!E.entry(fakeS(), sp).includes('O Governo está incluído.'), 'not on the first step');
});
