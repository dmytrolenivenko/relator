import { Position } from '../../core/models/vote.models';
import { partyColor } from '../../core/party-colors';
import { THEMES as SITE_THEMES, ThemeFilter, committeeCode, matchesCommittee, readThemeFilter, subColor, subsOf, themeFilterLabel, themeFilterOn } from '../../core/themes';
import { Law, POOL_SCOPE, VotaTuData } from './vota-tu-data';
import { Ans, Answered, Arg, Cad, GameId, Score, has } from './vota-tu-types';

/*
 * What the hub and the three games share: the data, the scoring, the picking rules, the small view helpers (all text
 * goes through esc()), the swipe card, the caderneta kept in this browser, and render/go (supplied by the shell).
 * Created once per mount; each game receives it as `S`.
 */
export function createShared(scr: HTMLElement, d: VotaTuData) {
  const PARTIES = d.parties;
  const nameOf = (p: string): string => p === 'Governo' ? 'Governo' : d.names[p] ?? p;
  const colorOf = (p: string): string => partyColor(p);
  const SEATS = d.seats;
  const POS_SHORT: Record<string, string> = { F: 'a favor', A: 'abstenção', C: 'contra', X: 'ausente', M: 'em mais de uma coluna', none: 'não consta' };
  const posKey = (v: Position | null | undefined): string => v ?? 'none';
  const THEMES = d.themes;
  const ALL = d.all;
  const themeOf = (id: string) => THEMES.find(t => t.id === id);
  /*
   * What the player chooses: the site's six themes, or one sub-theme (docs/design.md §4.4, §6.6), as a pick key: 'social' or
   * 'social:saude'. A law belongs to a pick through its committee (its name in votes.json → code → sub-theme); a law of a
   * committee with no theme belongs to none and only ever comes in as "de outro tema".
   */
  const CODE = new Map(THEMES.map(t => [t.id, committeeCode(t.name)]));
  const pickFilter = (pick: string): ThemeFilter => { const [t, s] = pick.split(':'); return readThemeFilter(t, s ?? null); };
  const inPick = (pick: string, l: Law): boolean => { const f = pickFilter(pick); return themeFilterOn(f) && matchesCommittee(CODE.get(l.theme), f); };
  const inPicks = (picks: string[], l: Law): boolean => picks.some(p => inPick(p, l));
  const pickLabel = (pick: string): string => themeFilterLabel(pickFilter(pick))?.label ?? '';
  const pickColor = (pick: string): string => themeFilterLabel(pickFilter(pick))?.color ?? '';
  /** The six themes, each with its laws in the pool and its sub-themes (only for a theme that has more than one). */
  const PICKS = SITE_THEMES.map(t => ({
    key: t.key as string, label: t.label, color: t.color, count: ALL.filter(l => inPick(t.key, l)).length,
    subs: subsOf(t.key).length > 1 ? subsOf(t.key).map(s => ({ key: `${t.key}:${s.key}`, label: s.label, color: subColor(s), count: ALL.filter(l => inPick(`${t.key}:${s.key}`, l)).length })) : []
  }));
  /** A link's theme (?tema=&sub=, or an old committee: ?tema=<committee id, code or name>, ?comissao=<code>) as a pick key. */
  const pickOf = (tema: string | null, sub: string | null, comissao: string | null): string | null => {
    const f = readThemeFilter(THEMES.find(t => t.id === tema)?.name ?? tema, sub, comissao);
    return f.theme ? f.theme + (f.sub && subsOf(f.theme).length > 1 ? ':' + f.sub : '') : null;
  };
  const byDate = (a: Law, b: Law): number => b.date.localeCompare(a.date) || b.id.localeCompare(a.id);
  const now = new Date();
  const TODAY = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

  /* Round 1 of the Funil is blind: neutral colours, no names, shuffled each game (party colours are recognisable, and red means "contra"). */
  const NEUTRAL = ['#046A38', '#8FB9A1', '#E6C200', '#56625B', '#C9D1CC', '#2C5E47', '#B39A5A', '#0F3D2A', '#6E9C84', '#9AA59F'];
  const shuffled = <T>(a: T[]): T[] => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  const neutralMap = (): Record<string, string> => { const c = shuffled(NEUTRAL); return Object.fromEntries(PARTIES.map((p, i) => [p, c[i % c.length]])); };

  const timers: number[] = [];
  const later = (fn: () => void, ms: number): void => { timers.push(window.setTimeout(fn, ms)); };
  const POOL_RULE = 'Como se escolhem as leis: alternam uma rejeitada e uma aprovada, uma por autor sempre que possível. Primeiro dos teus temas (no Funil, um de cada vez), depois de outros temas, que vêm assinaladas; as mais recentes primeiro. Duas leis do mesmo tema votadas no mesmo dia não aparecem juntas, se houver alternativa. ' + POOL_SCOPE;
  /** Published picking rule: alternate rejected / approved, one law per author while possible, your themes first. */
  function balanced(cands: Law[], n: number, isMine: (l: Law) => boolean, extra?: ((l: Law) => boolean) | null, authorFirst?: boolean): Law[] {
    const out: Law[] = [], authors = new Set<string>(), ok = extra || (() => true);
    const list = [...cands].sort(byDate);
    for (let k = 0; k < n; k++) {
      const want = k % 2 === 0 ? 'Rejeitado' : 'Aprovado';
      const tiers: ((c: Law) => boolean)[] = authorFirst ? [
        c => isMine(c) && c.res === want && !authors.has(c.auth),
        c => c.res === want && !authors.has(c.auth),
        c => isMine(c) && !authors.has(c.auth),
        c => !authors.has(c.auth),
        c => isMine(c) && c.res === want,
        () => true
      ] : [
        c => isMine(c) && c.res === want && !authors.has(c.auth),
        c => isMine(c) && c.res === want,
        c => c.res === want && !authors.has(c.auth),
        c => c.res === want,
        c => isMine(c) && !authors.has(c.auth),
        c => !authors.has(c.auth),
        () => true
      ];
      let pick: Law | undefined;
      const twin = (c: Law) => out.some(o => o.theme === c.theme && o.date === c.date);
      for (const strict of [true, false]) { for (const t of tiers) { pick = list.find(c => !out.includes(c) && ok(c) && (!strict || !twin(c)) && t(c)); if (pick) break; } if (pick) break; }
      if (!pick) break;
      out.push(pick); authors.add(pick.auth);
    }
    return out;
  }
  /** The Funil's 8 cards: your themes take turns (so a run of recent votes on one theme cannot crowd out the others), alternating rejected / approved, no two laws of one committee voted the same day. `themes` are pick keys. */
  function dealCards(themes: string[], n: number): Law[] {
    if (!themes.length) return [];
    const out: Law[] = [], authors = new Set<string>(), list = [...ALL].sort(byDate);
    const mine = (c: Law) => inPicks(themes, c);
    for (let k = 0; k < n; k++) {
      const th = themes[(k + Math.floor(k / themes.length)) % themes.length], want = k % 2 === 0 ? 'Rejeitado' : 'Aprovado';
      const twin = (c: Law) => out.some(o => o.theme === c.theme && o.date === c.date), inTh = (c: Law) => inPick(th, c);
      const tiers: ((c: Law) => boolean)[] = [
        c => inTh(c) && c.res === want && !authors.has(c.auth), c => inTh(c) && !authors.has(c.auth), c => inTh(c) && c.res === want, inTh,
        c => mine(c) && c.res === want && !authors.has(c.auth), c => mine(c) && !authors.has(c.auth), mine
      ];
      let pick: Law | undefined;
      for (const strict of [true, false]) { for (const t of tiers) { pick = list.find(c => !out.includes(c) && (!strict || !twin(c)) && t(c)); if (pick) break; } if (pick) break; }
      if (!pick) break;
      out.push(pick); authors.add(pick.auth);
    }
    if (out.length < n) out.push(...balanced(ALL.filter(l => !out.includes(l)), n - out.length, mine));
    return out;
  }
  const pts = (a: Ans, p: Position | null | undefined): 0 | 1 | 2 | null => a === 'skip' || !has(p) ? null : a === p ? 2 : (a === 'A' || p === 'A') ? 1 : 0;
  function scoreOf(answers: Answered[]): Record<string, Score> {
    const r: Record<string, Score> = {};
    for (const p of PARTIES) {
      let s = 0, m = 0;
      for (const x of answers) { const v = pts(x.a, x.law.pos[p]); if (v === null) continue; const w = x.double ? 2 : 1; s += v * w; m += 2 * w; }
      r[p] = { s, m, pct: m ? Math.round(100 * s / m) : null };
    }
    return r;
  }
  const rankOf = (answers: Answered[]) => { const sc = scoreOf(answers); return PARTIES.map((p, i) => ({ p, i, ...sc[p] })).sort((a, b) => (b.pct ?? -1) - (a.pct ?? -1) || a.i - b.i); };
  /** How many parties fall into the funnel: with only 3 of the 10, the red lines had nobody left to cut. */
  const FUNNEL = 5;
  /** Top 5, plus everyone tied with the 5th: never cut by seat order. */
  function shortlist(answers: Answered[]): { top: string[]; tied: string[]; pct: number | null } {
    const r = rankOf(answers).filter(x => x.pct !== null);
    if (r.length <= FUNNEL) return { top: r.map(x => x.p), tied: [], pct: null };
    const p3 = r[FUNNEL - 1].pct as number;
    return { top: r.filter(x => (x.pct as number) > p3).map(x => x.p), tied: r.filter(x => x.pct === p3).map(x => x.p), pct: p3 };
  }
  const isTie = (s: { top: string[]; tied: string[] }) => s.top.length + s.tied.length > FUNNEL;
  const RULE_SCORE = 'Concordo = a favor, Abstenho-me = abstenção, Discordo = contra. Mesma posição que tu = 2 pontos; abstenção de um dos lados = 1; um a favor e o outro contra = 0. Percentagem = pontos a dividir pelo máximo. «Não sei» não conta, nem as leis em que o partido não tem uma posição clara no registo da votação. Entram no funil os 5 partidos com maior percentagem, mais os empatados com o 5.º; se o empate deixar mais de 5, aparecem até 2 cartas de desempate (leis que dividem os empatados).';
  /** "Disseste concordo a 8 de 10" + each party's own counts in those same laws. */
  function countsLine(answers: Answered[], parties: string[], extra = ''): string {
    const said = answers.filter(x => x.a !== 'skip');
    if (!said.length) return '';
    const n = said.length, f = said.filter(x => x.a === 'F').length, sc = scoreOf(answers);
    const a = said.filter(x => x.a === 'A').length, c = n - f - a, skipped = answers.length - n;
    const head = `<p class="ft-said">Respondeste a <b>${n}</b> cartas: <b>${f}</b> concordo · <b>${a}</b> abstenho-me · <b>${c}</b> discordo${skipped ? ` (${skipped} «não sei» ${skipped === 1 ? 'não conta' : 'não contam'})` : ''}.${esc(extra)}</p>`;
    if (!parties.length) return head;
    // A small table: party, how close to you, and its own votes on those same laws (one row on PC, two lines on a phone).
    const rows = [...parties].sort((a, b) => (sc[b].pct ?? -1) - (sc[a].pct ?? -1)).map(p => {
      const fa = said.filter(x => x.law.pos[p] === 'F').length, ab = said.filter(x => x.law.pos[p] === 'A').length, co = said.filter(x => x.law.pos[p] === 'C').length, v = sc[p].pct;
      return `<div class="ft-r" style="--pc:${colorOf(p)}"><span class="ft-p"><b>${esc(p)}</b><small>${esc(nameOf(p))}</small></span>
        <span class="ft-m"><span class="ft-bar"><i style="width:${v ?? 0}%"></i></span><b>${v === null ? '—' : v + '%'}</b></span>
        <span class="ft-c"><span>${fa} a favor</span><span class="ab">${ab} abst.</span><span>${co} contra</span></span></div>`;
    }).join('');
    return `<div class="ftab">${head}<div class="ft-h"><span>Partido</span><span>Perto de ti</span><span>Votou nestas ${n}</span></div>${rows}</div>`;
  }
  const esc = (s: unknown): string => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
  const MES = ['jan.', 'fev.', 'mar.', 'abr.', 'mai.', 'jun.', 'jul.', 'ago.', 'set.', 'out.', 'nov.', 'dez.'];
  const dt = (iso: string): string => { const [y, m, dd] = iso.split('-'); return `${+dd} ${MES[+m - 1]} ${y}`; };
  const chip = (p: string) => `<span class="chip"><i style="background:${colorOf(p)}"></i>${esc(p)}</span>`;
  const chips = (ps: string[]) => `<span class="chips">${ps.map(chip).join('')}</span>`;
  const list = (ps: string[]) => ps.length <= 1 ? ps.map(esc).join('') : ps.slice(0, -1).map(esc).join(', ') + ' e ' + esc(ps[ps.length - 1]);
  function themeLabel(id: string): string {
    const n = themeOf(id)?.name ?? '', m = n.match(/^(Comissão d[ae]s?) (.*)$/);
    return m ? `<span class="th"><small>${esc(m[1])}</small> ${esc(m[2])}</span>` : esc(n);
  }
  const shortTheme = (id: string) => (themeOf(id)?.name ?? '').replace(/^Comissão d[ae]s? /, '');
  const pc = (law: Law, p: string, dim: boolean) =>
    `<div class="pc ${dim ? 'dim' : ''}"><b>${esc(p)}</b><i class="p-${posKey(law.pos[p])}"></i><span>${POS_SHORT[posKey(law.pos[p])]}</span></div>`;
  const finGrid = (law: Law, ps: string[]) => `<div class="pos">${ps.map(p => pc(law, p, false)).join('')}</div>`;
  const posGrid = (law: Law, hl?: string[]) => `<div class="pos">${PARTIES.map(p => pc(law, p, !!hl && hl.length > 0 && !hl.includes(p))).join('')}</div>`;
  const lawNotes = (l: Law) => { const t = [l.phase, l.note].filter(Boolean).map(x => `<span class="lnote">${esc(x)}</span>`).join(''); return t ? `<details class="lnote-d"><summary>Nota oficial desta votação</summary>${t}</details>` : ''; };
  /** The (up to 3) cards where two parties voted differently, biggest gap in points first: your answer, then each one's official vote. */
  function separating(ans: Answered[], a: string, b: string, open = false): string {
    const rows = ans.filter(x => x.a !== 'skip' && has(x.law.pos[a]) && has(x.law.pos[b]) && x.law.pos[a] !== x.law.pos[b])
      .map(x => ({ x, gap: Math.abs((pts(x.a, x.law.pos[a]) ?? 0) - (pts(x.a, x.law.pos[b]) ?? 0)) })).filter(r => r.gap > 0)
      .sort((p, q) => q.gap - p.gap || byDate(p.x.law, q.x.law)).slice(0, 3);
    if (!rows.length) return '';
    return `<details class="rule more" data-keep="sep" ${open ? 'open' : ''}><summary>O que separa ${esc(a)} de ${esc(b)}</summary>${rows.map(({ x }) => `<div class="rl"><span class="rl-t">«${esc(x.law.title.trim())}» · disseste <b>${ANS_LABEL[x.a]}</b></span>${posLine(x.law, [a, b])}${srcOf(x.law)}</div>`).join('')}</details>`;
  }
  /** Inline official positions: "BE a favor · PAN contra". */
  const posLine = (law: Law, ps: string[]) => `<span class="pl">${ps.map(p => `<span><i class="p-${posKey(law.pos[p])}"></i><b>${esc(p)}</b> ${POS_SHORT[posKey(law.pos[p])]}</span>`).join('')}</span>`;
  /** Plain counts across the games played on this device: how many of the games each party appears in. No ranking, no score. */
  const recap = (): string => {
    const sets = [CAD.funilP, CAD.cartasP, CAD.cegasP].filter(Array.isArray) as string[][];
    if (sets.length < 2) return '';
    const cnt = PARTIES.map(p => [p, sets.filter(l => l.includes(p)).length] as const).filter(([, c]) => c >= 2).sort((x, y) => y[1] - x[1]);
    return cnt.length ? `<p class="note">Nos teus ${sets.length} jogos: ${cnt.map(([p, c]) => `${esc(p)} em ${c}`).join(' · ')}.</p>` : '';
  };
  const srcOf = (law: Law) => `<a class="src" href="${esc(law.link)}" target="_blank" rel="noopener">Ler a iniciativa ↗</a>`;
  const notRec = '<p class="not">Não é uma recomendação de voto. É a contagem das tuas respostas, com as regras publicadas.</p>';
  const dots = (n: number, i: number, rev: boolean) => `<span class="dots">${Array.from({ length: n }, (_, k) => `<i class="${k < i || (k === i && rev) ? 'done' : k === i ? 'now' : ''}"></i>`).join('')}</span>`;
  const ANS_LABEL: Record<string, string> = { F: 'concordo', A: 'abstenho-me', C: 'discordo', skip: 'não sei' };
  const glossBtn = () => d.gloss() ? ' <button class="gl" data-act="gloss" aria-label="O que é a votação na generalidade">?</button>' : '';
  const resultLine = (law: Law) => `${esc(law.num)} · autor: <b>${esc(law.auth)}</b> · <b>${law.res}</b> na generalidade${glossBtn()}`;
  const resWord = (l: Law) => (l.num.startsWith('Proposta') ? { Aprovado: 'aprovada', Rejeitado: 'rejeitada' } : { Aprovado: 'aprovado', Rejeitado: 'rejeitado' })[l.res];
  const ruleBox = (text: string) => {
    const ps = text.split(/(?<=[.;:?]) (?=[A-ZÀ-Ú«])/).map(t => `<p>${esc(t)}</p>`);
    return `<details class="rule"><summary>Regra</summary>${ps.slice(0, 3).join('')}${ps.length > 3 ? `<details class="rule more"><summary>Ver o resto da regra</summary>${ps.slice(3).join('')}</details>` : ''}</details>`;
  };
  const rankBox = (answers: Answered[], keep: string[], label?: string) => `<details class="rule"><summary>${label || `Ver os ${PARTIES.length}`}</summary><ol class="rank">${rankOf(answers).map(x =>
    `<li class="${keep.includes(x.p) ? '' : 'out'}">${chip(x.p)}<span class="tr"><span style="width:${x.pct ?? 0}%"></span></span><span class="v">${x.pct === null ? '—' : x.pct + '%'}</span></li>`).join('')}</ol></details>`;

  /* Animate between renders: an element starts from its previous inline styles, then moves to the new ones. */
  const animState = { prev: {} as Record<string, Record<string, string>> };
  const resetAnim = (): void => { animState.prev = {}; };
  function anim(key: string, obj: Record<string, string>): string {
    const from = animState.prev[key] || obj;
    return `style="${Object.entries(from).map(([k, v]) => `${k}:${v}`).join(';')}" data-ak="${key}" data-av='${JSON.stringify(obj)}'`;
  }

  /** Longer official titles are shown in 3 lines with a tap to read all of it; the wording itself is never shortened. */
  const TITLE_CLAMP = 110;

  /* The swipe card, shared by the Funil and Cartas. Right = Concordo, left = Discordo, up = Abstenho-me, down = Não sei. */
  function swipeCard(law: Law, o: { rev: boolean; justRev: boolean; back?: string; last?: boolean; x2?: boolean; other?: boolean; secret?: boolean }): string {
    return `<div class="deck ${o.last ? 'last' : ''}"><div class="card ${o.rev && !o.justRev ? 'flip' : ''}">
      <div class="face front"><div class="q-theme">${themeLabel(law.theme)}${o.other ? '<span class="other">De outro tema: dos teus já não havia.</span>' : ''}</div>
        <h2 class="q-title ${law.title.length > TITLE_CLAMP ? 'clamp' : ''}">${esc(law.title)}</h2>${law.title.length > TITLE_CLAMP ? '<button type="button" class="link more" data-act="title-more">ver título completo</button>' : ''}<p class="q-date">Votada a ${dt(law.date)} · ${o.secret ? 'o autor fica em segredo' : 'o autor só aparece depois'}</p>${srcOf(law)}
        ${o.x2 ? '<span class="x2">×2</span>' : ''}<span class="stamp st-r">Concordo</span><span class="stamp st-l">Discordo</span><span class="stamp st-u">Abstenho-me</span><span class="stamp st-d">Não sei</span></div>
      <div class="face back">${o.back || ''}</div></div></div>`;
  }
  const swipeButtons = () => `<div class="hint"><span>‹ Discordo</span><span>↑ Abstenho-me · ↓ Não sei</span><span>Concordo ›</span></div>
    <div class="ans"><button class="btn" data-act="ans" data-arg="C">Discordo</button><button class="btn" data-act="ans" data-arg="A">Abstenho-me</button><button class="btn" data-act="ans" data-arg="F">Concordo</button></div>`;
  function bindSwipe(onAnswer: (a: Ans) => void): void {
    const card = scr.querySelector<HTMLElement>('.card');
    if (!card || card.classList.contains('flip')) return;
    let x0 = 0, y0 = 0, drag = false;
    card.addEventListener('pointerdown', e => {
      if ((e.target as HTMLElement).closest('a,button')) return;
      drag = true; x0 = e.clientX; y0 = e.clientY; card.setPointerCapture(e.pointerId); card.style.transition = 'none';
    });
    card.addEventListener('pointermove', e => {
      if (!drag) return;
      const dx = e.clientX - x0, dy = e.clientY - y0, dist = Math.hypot(dx, dy);
      card.style.transform = `translate(${dx}px, ${dy}px) rotate(${dx / 18}deg)`;
      card.dataset['dir'] = dx > 70 ? 'r' : dx < -70 ? 'l' : dy < -70 ? 'u' : dy > 70 ? 'd' : '';
      // The stamp sits on the trailing edge (opposite the way the card moves) and fades in with the distance.
      card.dataset['pv'] = dist < 8 ? '' : Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'r' : 'l') : (dy < 0 ? 'u' : 'd');
      card.style.setProperty('--p', String(Math.min(1, dist / 110)));
    });
    const end = () => {
      if (!drag) return; drag = false; card.style.transition = ''; card.dataset['pv'] = card.dataset['dir'] || '';
      const dir = card.dataset['dir'];
      if (!dir) { card.style.transform = ''; card.style.setProperty('--p', '0'); return; }
      card.style.transform = `translate(${dir === 'r' ? 440 : dir === 'l' ? -440 : 0}px, ${dir === 'u' ? -540 : dir === 'd' ? 540 : 0}px) rotate(${dir === 'r' ? 18 : dir === 'l' ? -18 : 0}deg)`;
      later(() => { card.style.transition = 'none'; card.style.transform = ''; onAnswer(({ r: 'F', l: 'C', u: 'A', d: 'skip' } as Record<string, Ans>)[dir]); }, 230);
    };
    card.addEventListener('pointerup', end); card.addEventListener('pointercancel', end);
  }
  function flipIn(state: { justRev: boolean }): boolean {
    const card = scr.querySelector('.card');
    if (card && state.justRev) { state.justRev = false; requestAnimationFrame(() => requestAnimationFrame(() => card.classList.add('flip'))); return true; }
    return false;
  }
  /** The author stays secret in the Funil's final: no "autor", no number, and not even "Proposta" vs "Projeto" (a Proposta is always the Governo's). */
  const secretRes = (law: Law) => `${law.res === 'Aprovado' ? 'Aprovada' : 'Rejeitada'} na generalidade`;
  const secretLine = (law: Law, gloss = true) => `Iniciativa · <b>${secretRes(law)}</b>${gloss ? glossBtn() : ''} · o autor fica em segredo`;
  function backFace(law: Law, a: { a: Ans; double?: boolean }, extra?: string, hl?: string[], secret?: boolean): string {
    const same = a.a === 'skip' ? [] : PARTIES.filter(p => law.pos[p] === a.a);
    const say = a.a === 'skip' ? 'Não sei: não conta para ninguém.' : same.length ? `<span>Votaram como tu${a.double ? ' (×2)' : ''}:</span>${chips(same)}` : 'Nenhum partido votou como tu.';
    // One glance: who voted like you. The meta line, the full party grid and the source wait behind "Detalhes".
    return `<div class="fb"><div class="fb-say">${extra || say}</div><details class="rule fb-more"><summary>Detalhes</summary><p class="fb-meta">${secret ? secretLine(law) : resultLine(law)}</p>${!secret && law.note ? `<p class="fb-meta">${esc(law.note)}</p>` : ''}${posGrid(law, hl)}${srcOf(law)}</details></div>`;
  }

  /* Caderneta: each game's last result, kept only in this browser. */
  const CAD_KEY = 'relator.votaTu.caderneta';
  let CAD: Cad = {};
  try { CAD = JSON.parse(localStorage.getItem(CAD_KEY) || '{}') as Cad; } catch { CAD = {}; }
  function saveCad<K extends keyof Cad>(k: K, v: Cad[K]): void { CAD[k] = v; try { localStorage.setItem(CAD_KEY, JSON.stringify(CAD)); } catch { /* blocked: kept for this visit only */ } }
  /** One answer to every card: say so, because then the result mostly shows how often each party votes that way. */
  const sameAnswer = (ans: Answered[]): string => {
    const said = ans.filter(x => x.a !== 'skip');
    if (said.length < 4 || new Set(said.map(x => x.a)).size > 1) return '';
    return `<p class="note">Deste a mesma resposta («${ANS_LABEL[said[0].a]}») a todas as cartas: o resultado diz pouco sobre ti.</p>`;
  };
  /** The parties within 5 points of the first: said out loud, so a thin lead never reads as a verdict. */
  const closeNote = (ans: Answered[], ps: string[]): string => {
    const sc = scoreOf(ans), lead = Math.max(...ps.map(p => sc[p].pct ?? -1));
    const near = ps.filter(p => lead - (sc[p].pct ?? -100) <= 5);
    return near.length > 1 ? `<p class="note">${list(near)}: a 5 pontos ou menos do primeiro.</p>` : '';
  };
  const splits = (l: Law, ps: string[]) => ps.every(p => has(l.pos[p])) && new Set(ps.map(p => l.pos[p])).size > 1;

  /* The top bar of a game, and the short message (toast) shown after sharing. */
  const ui = { toast: '' };
  const bar = (name: string, step: string) => `<div class="sbar"><button class="link" data-act="home">Jogos</button><span class="step">${name}${step ? ' · ' + step : ''}</span><button class="link" data-act="restart">Recomeçar</button></div>`;
  const toast = () => ui.toast ? `<div class="toast" role="status">${esc(ui.toast)}</div>` : '';
  /* render and go live in the shell (vota-tu-engine.ts), which fills these in; the games call them through here. */
  const hooks = { render: (_toTop: boolean): void => { /* set by the shell */ }, go: (_g: GameId): void => { /* set by the shell */ } };
  const render = (toTop: boolean): void => hooks.render(toTop);
  const go = (g: GameId): void => hooks.go(g);

  return { PARTIES, nameOf, colorOf, SEATS, POS_SHORT, posKey, THEMES, ALL, themeOf, inPick, inPicks, pickLabel, pickColor, PICKS, pickOf, byDate, now, TODAY, NEUTRAL, shuffled, neutralMap, timers, later, POOL_RULE, balanced, dealCards, pts, scoreOf, rankOf, FUNNEL, shortlist, isTie, RULE_SCORE, countsLine, esc, MES, dt, chip, chips, list, themeLabel, shortTheme, pc, finGrid, posGrid, lawNotes, separating, posLine, recap, srcOf, notRec, dots, ANS_LABEL, glossBtn, resultLine, resWord, ruleBox, rankBox, animState, resetAnim, anim, TITLE_CLAMP, swipeCard, swipeButtons, bindSwipe, flipIn, secretRes, secretLine, backFace, CAD_KEY, CAD, saveCad, sameAnswer, closeNote, splits, ui, bar, toast, hooks, render, go, scr, d };
}

export type Shared = ReturnType<typeof createShared>;
export type Game = { view(): string; act(a: string, arg: Arg): void; after(): void };
