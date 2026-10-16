import { Position } from '../../core/models/vote.models';
import { partyColor } from '../../core/party-colors';
import { Law, POOL_SCOPE, VotaTuData } from './vota-tu-data';

/*
 * "Vota tu": the hub and its three games (Funil, Cartas, Às cegas), as played and signed off by the playtesters.
 * A self-contained widget: it draws HTML strings into one element and handles its own taps and swipes.
 * Every value shown goes through esc(); links are official https addresses only (vota-tu-data.ts).
 */

type Ans = 'F' | 'A' | 'C' | 'skip';
type FinalAns = Ans | 'none' | 0 | 1;
interface Answered { law: Law; a: Ans; double?: boolean }
interface Pair { pair: [Law, Law] }
type FinalItem = Law | Pair;
interface Tb { law: Law; parties: string[]; pct: number | null }
type GameId = 'hub' | 'funil' | 'cartas' | 'cegas';
type Arg = string | number | undefined;
interface Score { s: number; m: number; pct: number | null }

interface Cad { funil?: string; cartas?: string; cegas?: string; funilP?: string[]; cartasP?: string[]; cegasP?: string[] }

const isPair = (x: FinalItem): x is Pair => 'pair' in x;
const lawsOf = (x: FinalItem): Law[] => isPair(x) ? x.pair : [x];
const has = (v: Position | null | undefined): v is 'F' | 'A' | 'C' => v === 'F' || v === 'A' || v === 'C';

export function mountVotaTu(scr: HTMLElement, d: VotaTuData): { destroy(): void; home(): void; open(g: string): void } {
  /* =====================================================================
     Data
     ===================================================================== */
  const PARTIES = d.parties;
  const nameOf = (p: string): string => p === 'Governo' ? 'Governo' : d.names[p] ?? p;
  const colorOf = (p: string): string => partyColor(p);
  const SEATS = d.seats;
  const POS_SHORT: Record<string, string> = { F: 'a favor', A: 'abstenção', C: 'contra', X: 'ausente', M: 'em mais de uma coluna', none: 'não consta' };
  const posKey = (v: Position | null | undefined): string => v ?? 'none';
  const THEMES = d.themes;
  const ALL = d.all;
  const themeOf = (id: string) => THEMES.find(t => t.id === id);
  const byDate = (a: Law, b: Law): number => b.date.localeCompare(a.date) || b.id.localeCompare(a.id);
  const now = new Date();
  const TODAY = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

  /* Round 1 of the Funil is blind: neutral colours, no names, shuffled each game (party colours are recognisable, and red means "contra"). */
  const NEUTRAL = ['#046A38', '#8FB9A1', '#E6C200', '#56625B', '#C9D1CC', '#2C5E47', '#B39A5A', '#0F3D2A', '#6E9C84', '#9AA59F'];
  const shuffled = <T>(a: T[]): T[] => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  const neutralMap = (): Record<string, string> => { const c = shuffled(NEUTRAL); return Object.fromEntries(PARTIES.map((p, i) => [p, c[i % c.length]])); };

  const timers: number[] = [];
  const later = (fn: () => void, ms: number): void => { timers.push(window.setTimeout(fn, ms)); };

  /* =====================================================================
     Shared rules
     ===================================================================== */
  const POOL_RULE = 'Escolha das leis: alternadamente uma rejeitada e uma aprovada na votação na generalidade, no máximo uma por autor enquanto houver autores por usar; primeiro dos teus temas, depois de outros (marcadas); em cada grupo, a mais recente primeiro. ' + POOL_SCOPE;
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
      for (const t of tiers) { pick = list.find(c => !out.includes(c) && ok(c) && t(c)); if (pick) break; }
      if (!pick) break;
      out.push(pick); authors.add(pick.auth);
    }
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
  /** Top 3, plus everyone tied with the 3rd: never cut by seat order. */
  function shortlist(answers: Answered[]): { top: string[]; tied: string[]; pct: number | null } {
    const r = rankOf(answers).filter(x => x.pct !== null);
    if (r.length <= 3) return { top: r.map(x => x.p), tied: [], pct: null };
    const p3 = r[2].pct as number;
    return { top: r.filter(x => (x.pct as number) > p3).map(x => x.p), tied: r.filter(x => x.pct === p3).map(x => x.p), pct: p3 };
  }
  const isTie = (s: { top: string[]; tied: string[] }) => s.top.length + s.tied.length > 3;
  const RULE_SCORE = 'Concordo = a favor, Abstenho-me = abstenção, Discordo = contra. Mesma posição = 2 pontos; abstenção de um dos lados = 1; a favor de um e contra do outro = 0. Percentagem = pontos ÷ máximo. «Não sei» não conta; uma lei em que o partido não tem posição única na linha oficial (ausente, em mais de uma coluna ou não consta) não conta para esse partido. Passam os 3 com maior percentagem; quem empatar com o 3.º passa também (nunca a ordem dos lugares).';
  /** "Disseste concordo a 8 de 10" + each party's own counts in those same laws. */
  function countsLine(answers: Answered[], parties: string[]): string {
    const said = answers.filter(x => x.a !== 'skip');
    if (!said.length) return '';
    const n = said.length, f = said.filter(x => x.a === 'F').length, sc = scoreOf(answers);
    const head = `<p class="ft-said">Disseste <b>concordo a ${f} de ${n}</b> leis.</p>`;
    if (!parties.length) return head;
    // A small table: party, how close to you, and its own votes on those same laws (one row on PC, two lines on a phone).
    const rows = [...parties].sort((a, b) => (sc[b].pct ?? -1) - (sc[a].pct ?? -1)).map(p => {
      const fa = said.filter(x => x.law.pos[p] === 'F').length, co = said.filter(x => x.law.pos[p] === 'C').length, v = sc[p].pct;
      return `<div class="ft-r" style="--pc:${colorOf(p)}"><span class="ft-p"><b>${esc(p)}</b><small>${esc(nameOf(p))}</small></span>
        <span class="ft-m"><span class="ft-bar"><i style="width:${v ?? 0}%"></i></span><b>${v === null ? '—' : v + '%'}</b></span>
        <span class="ft-c"><span>${fa} a favor</span><span>${co} contra</span></span></div>`;
    }).join('');
    return `<div class="ftab">${head}<div class="ft-h"><span>Partido</span><span>Perto de ti</span><span>Votou nestas ${n}</span></div>${rows}</div>`;
  }

  /* =====================================================================
     Shared view helpers
     ===================================================================== */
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
  const srcOf = (law: Law) => `<a class="src" href="${esc(law.link)}" target="_blank" rel="noopener">Ler a iniciativa ↗</a>`;
  const notRec = '<p class="not">Não é uma recomendação de voto. É a contagem das tuas respostas, com as regras publicadas.</p>';
  const dots = (n: number, i: number, rev: boolean) => `<span class="dots">${Array.from({ length: n }, (_, k) => `<i class="${k < i || (k === i && rev) ? 'done' : k === i ? 'now' : ''}"></i>`).join('')}</span>`;
  const ANS_LABEL: Record<string, string> = { F: 'concordo', A: 'abstenho-me', C: 'discordo', skip: 'não sei' };
  const glossBtn = () => d.gloss() ? ' <button class="gl" data-act="gloss" aria-label="O que é a votação na generalidade">?</button>' : '';
  const resultLine = (law: Law) => `${esc(law.num)} · autor: <b>${esc(law.auth)}</b> · <b>${law.res}</b> na generalidade${glossBtn()}`;
  const resWord = (l: Law) => (l.num.startsWith('Proposta') ? { Aprovado: 'aprovada', Rejeitado: 'rejeitada' } : { Aprovado: 'aprovado', Rejeitado: 'rejeitado' })[l.res];
  const ruleBox = (text: string) => `<details class="rule"><summary>Regra</summary><p>${esc(text)}</p></details>`;
  const rankBox = (answers: Answered[], keep: string[], label?: string) => `<details class="rule"><summary>${label || `Ver os ${PARTIES.length}`}</summary><ol class="rank">${rankOf(answers).map(x =>
    `<li class="${keep.includes(x.p) ? '' : 'out'}">${chip(x.p)}<span class="tr"><span style="width:${x.pct ?? 0}%"></span></span><span class="v">${x.pct === null ? '—' : x.pct + '%'}</span></li>`).join('')}</ol></details>`;

  /* Animate between renders: an element starts from its previous inline styles, then moves to the new ones. */
  let prevAnim: Record<string, Record<string, string>> = {};
  function anim(key: string, obj: Record<string, string>): string {
    const from = prevAnim[key] || obj;
    return `style="${Object.entries(from).map(([k, v]) => `${k}:${v}`).join(';')}" data-ak="${key}" data-av='${JSON.stringify(obj)}'`;
  }

  /* The swipe card, shared by the Funil and Cartas. Right = Concordo, left = Discordo, up = Abstenho-me, down = Não sei. */
  function swipeCard(law: Law, o: { rev: boolean; justRev: boolean; back?: string; last?: boolean; x2?: boolean; other?: boolean; secret?: boolean }): string {
    return `<div class="deck ${o.last ? 'last' : ''}"><div class="card ${o.rev && !o.justRev ? 'flip' : ''}">
      <div class="face front"><div class="q-theme">${themeLabel(law.theme)}${o.other ? '<span class="other">De outro tema: dos teus já não havia.</span>' : ''}</div>
        <h2 class="q-title">${esc(law.title)}</h2><p class="q-date">Votada a ${dt(law.date)} · ${o.secret ? 'o autor fica em segredo' : 'o autor só aparece depois'}</p>${srcOf(law)}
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
    return `<div class="fb"><div class="fb-say">${extra || say}</div><p class="fb-meta">${secret ? secretLine(law) : resultLine(law)}</p>${posGrid(law, hl)}${srcOf(law)}</div>`;
  }

  /* Caderneta: each game's last result, kept only in this browser. */
  const CAD_KEY = 'relator.votaTu.caderneta';
  let CAD: Cad = {};
  try { CAD = JSON.parse(localStorage.getItem(CAD_KEY) || '{}') as Cad; } catch { CAD = {}; }
  function saveCad<K extends keyof Cad>(k: K, v: Cad[K]): void { CAD[k] = v; try { localStorage.setItem(CAD_KEY, JSON.stringify(CAD)); } catch { /* blocked: kept for this visit only */ } }

  /* =====================================================================
     Game 1 · Funil
     ===================================================================== */
  type FStep = 'themes' | 'swipe' | 'd1' | 'lines' | 'd2' | 'final' | 'result';
  interface FState {
    step: FStep; themes: string[]; q: Law[]; i: number; ans: Answered[]; rev: boolean; justRev: boolean; tb: Tb | null;
    top: string[]; tiedNote: string; lines: Law[]; marks: Record<string, 'F' | 'C'>; fin: string[]; out: string[];
    fq: FinalItem[]; fans: FinalAns[]; sudden: { at: number; among: string[] } | null; from: 'cartas' | 'cegas' | null; fromNote: string;
    noPairs?: boolean; ranOut?: boolean;
    /** Neutral colour per party for the blind first round; order in which red lines were marked; flash the point after a changed pick. */
    nc: Record<string, string>; mo: string[]; flash?: boolean;
  }
  const RULE_LINES = 'As 8 leis começam pelas que dividiram os teus partidos (uns a favor, outros contra): uma por autor antes de tudo, depois alternando aprovadas e rejeitadas, os teus temas primeiro. Marcas até 3 (até 5 quando entram mais de 4 partidos). Cruza a tua linha quem votou contra o que tem de passar, ou a favor do que não pode passar; abstenção não cruza. Sai quem cruzou alguma linha. Se isso deixar menos de 2, ficam os que cruzaram menos. Ninguém sai por percentagem.';
  const RULE_FINAL = 'Só leis em que os finalistas votaram de forma diferente: primeiro dos teus temas e de autores ainda não usados, sem duas do mesmo tema votadas no mesmo dia. Há dois tipos de confronto. Cartão («Concordas?»): o ponto vai para quem teve mais pontos com a tua resposta. Par («Qual destas preferias que fosse lei?»): o ponto vai para quem votou a favor da que escolheste e não da outra. Só há ponto quando há um único vencedor; senão, é empate nesse confronto. A final começa por um par e alterna com cartões sempre que há duas leis que separem os finalistas assim; senão, só cartões. «Não sei» e «Nenhuma» não gastam confronto. À melhor de 5: acaba quando já ninguém pode apanhar o primeiro. Empate no fim: até 2 confrontos de morte súbita entre os empatados; se continuar, fica empate. Se acabarem as leis que os separam, a final acaba aí e o ecrã diz.';
  const freshF = (): FState => ({ step: 'themes', themes: [], q: [], i: 0, ans: [], rev: false, justRev: false, tb: null, top: [], tiedNote: '', lines: [], marks: {}, fin: [], out: [], fq: [], fans: [], sudden: null, from: null, fromNote: '', nc: neutralMap(), mo: [] });
  let F = freshF();
  const inMine = (l: Law) => !F.themes.length || F.themes.includes(l.theme);
  const usedF = () => new Set([...F.q, ...F.lines, ...F.fq.flatMap(lawsOf)].map(l => l.id));
  const crossedOn = (k: 'F' | 'C' | undefined, law: Law, p: string) => (k === 'F' && law.pos[p] === 'C') || (k === 'C' && law.pos[p] === 'F');
  const marked = () => F.lines.filter(l => F.marks[l.id]);
  const maxLines = () => F.top.length > 4 ? 5 : 3;
  const crosses = (p: string) => marked().filter(l => crossedOn(F.marks[l.id], l, p)).length;
  const supporters = (law: Law, ps: string[]) => ps.filter(p => law.pos[p] === 'F');
  const splits = (l: Law, ps: string[]) => ps.every(p => has(l.pos[p])) && new Set(ps.map(p => l.pos[p])).size > 1;
  /** Who wins one confronto: on a card, whoever had most points with your answer; on a pair, whoever voted for the one you chose and not for the other. */
  function confrontoWinners(item: FinalItem, ans: FinalAns | undefined, ps: string[]): string[] {
    if (ans === undefined || ans === 'skip' || ans === 'none') return [];
    if (isPair(item)) {
      if (ans !== 0 && ans !== 1) return [];
      const chosen = item.pair[ans], other = item.pair[1 - ans], w = supporters(chosen, ps).filter(p => !supporters(other, ps).includes(p));
      return w.length === 1 ? w : [];
    }
    if (typeof ans === 'number') return [];
    const v: [string, number][] = [];
    for (const p of ps) { const x = pts(ans, item.pos[p]); if (x !== null) v.push([p, x]); }
    if (!v.length) return [];
    const max = Math.max(...v.map(([, x]) => x));
    const top = v.filter(([, x]) => x === max).map(([p]) => p);
    return top.length === 1 ? top : [];
  }
  function finalWins(parties: string[]): Record<string, number> {
    const w: Record<string, number> = Object.fromEntries(parties.map(p => [p, 0]));
    F.fans.forEach((a, i) => confrontoWinners(F.fq[i], a, F.fin).forEach(p => { if (p in w) w[p]++; }));
    return w;
  }
  function finalState() {
    const w = finalWins(F.fin), sorted = Object.entries(w).sort((a, b) => b[1] - a[1]);
    const leaders = sorted.filter(([, n]) => n === sorted[0][1]).map(([p]) => p);
    return { w, sorted, leaders, winner: leaders.length === 1 ? leaders[0] : null };
  }
  /** Laws that split these parties: your themes and new authors first (no near-duplicates), newest first. */
  function finalCands(parties: string[]): Law[] {
    const u = usedF(), played = F.fq.flatMap(lawsOf), usedAuth = new Set(played.map(l => l.auth)), twin = (l: Law) => played.some(x => x.theme === l.theme && x.date === l.date);
    const c = ALL.filter(l => !u.has(l.id) && !twin(l) && splits(l, parties));
    const tiers: ((l: Law) => boolean)[] = [l => inMine(l) && !usedAuth.has(l.auth), l => !usedAuth.has(l.auth), l => inMine(l), () => true];
    return [...new Set(tiers.flatMap(f => c.filter(f).sort(byDate)))];
  }
  function nextFinalItem(parties: string[]): FinalItem | null {
    const c = finalCands(parties);
    if (!c.length) return null;
    if (F.fq.length % 2 === 0) {
      for (const x of c) for (const y of c) {
        if (x === y || x.auth === y.auth || (x.theme === y.theme && x.date === y.date)) continue;
        const sx = supporters(x, parties), sy = supporters(y, parties);
        if (sx.some(p => !sy.includes(p)) && sy.some(p => !sx.includes(p))) return { pair: x.date >= y.date ? [x, y] : [y, x] };
      }
    }
    return c[0];
  }
  const realAnswers = () => F.fans.filter(a => a !== 'skip' && a !== 'none').length;
  function finalOver(): boolean {
    const played = realAnswers(), st = finalState();
    if (F.fans.length >= 12) return true;
    if (F.sudden) { F.sudden.among = st.leaders; return !!st.winner || played - F.sudden.at >= 2 || !nextFinalItem(st.leaders); }
    const regular = 5, left = regular - played;
    const lead = st.sorted[0][1], second = st.sorted[1] ? st.sorted[1][1] : 0;
    if (lead - second > left) return true;
    if (played >= regular || !nextFinalItem(F.fin)) {
      if (st.winner) return true;
      if (nextFinalItem(st.leaders)) { F.sudden = { at: played, among: st.leaders }; return false; }
      return true;
    }
    return false;
  }
  function endFinal(ranOut: boolean): void {
    F.step = 'result'; F.ranOut = ranOut;
    const fs = finalState();
    saveCad('funil', fs.winner ? `ficaste com ${fs.winner}` : `final empatada: ${fs.leaders.join(' · ')}`);
    saveCad('funilP', fs.winner ? [fs.winner] : fs.leaders);
  }

  const Funil = {
    stageOf(): number { return ({ themes: 0, swipe: 0, d1: 1, lines: 1, d2: 2, final: 2, result: 3 } as Record<FStep, number>)[F.step]; },
    stepName(): string {
      const first = F.from === 'cartas' ? 'Da tua mão' : F.from === 'cegas' ? 'Das tuas propostas' : 'Cartas';
      return ({ themes: '1 de 4 · O que te preocupa', swipe: `2 de 4 · ${first}`, d1: `2 de 4 · ${first}`, lines: '3 de 4 · Linhas vermelhas', d2: '3 de 4 · Linhas vermelhas', final: '4 de 4 · Final', result: 'Resultado' } as Record<FStep, string>)[F.step];
    },
    /** Three boxes: À espera → No funil → Final. Chips move between them (FLIP in render). Round 1 is blind: neutral colours, no names. */
    funnel(): string {
      const st = this.stageOf(), fs = st >= 2 && F.fin.length ? finalState() : null;
      const winner = F.step === 'result' && fs ? fs.winner : null;
      const last = F.step === 'swipe' && F.rev ? F.ans[F.ans.length - 1] : null;
      const blind = st === 0;
      const box = (p: string): 0 | 1 | 2 => st >= 2 && F.fin.includes(p) ? 2 : st >= 1 && F.top.includes(p) ? 1 : 0;
      const isOut = (p: string) => (st >= 1 && box(p) === 0) || (st >= 2 && box(p) === 1);
      const tok = (p: string) => {
        let cls = isOut(p) ? 'out' : '';
        if (winner === p) cls = 'win'; else if (st === 3 && winner && box(p) === 2) cls = 'lose';
        if (last && last.a !== 'skip' && last.law.pos[p] === last.a) cls += ' pulse';
        if (F.step === 'swipe' && F.tb && F.tb.parties.includes(p)) cls += ' tied';
        const cr = (F.step === 'd2' || (st >= 2 && box(p) === 1)) && F.top.includes(p) ? crosses(p) : 0;
        return `<span class="tok ${p.length > 4 ? 'long' : ''} ${cls}" data-fk="t${esc(p)}" style="--c:${colorOf(p)};--nc:${F.nc[p]}" ${blind ? '' : `title="${esc(nameOf(p))}"`}>
          <b>${blind ? '' : esc(p)}</b>${cr ? `<em class="${F.step === 'd2' ? 'hit' : ''}">×${cr}</em>` : ''}</span>`;
      };
      const col = (k: 0 | 1 | 2, title: string) => {
        const ps = PARTIES.filter(p => box(p) === k), n = ps.filter(p => !isOut(p)).length;
        return `<div class="col ${k === 2 ? 'fin' : ''} ${ps.length ? '' : 'empty'}"><h4><span>${title}</span><b>${k === 0 && st >= 1 ? ps.length : n}</b></h4><div class="cc">${ps.map(tok).join('')}</div></div>`;
      };
      const answered = F.ans.filter(x => x.a !== 'skip').length;
      const cap = ({
        themes: `${PARTIES.length} partidos à espera, ainda sem nome. <b>Escolhe o que te preocupa.</b>`,
        swipe: F.tb ? `<b>Carta de desempate</b> · ${F.tb.parties.length} cores empatadas` : answered >= 1 ? 'Cartas · acendem as cores que votaram como tu. <b>Os nomes aparecem no funil.</b>' : 'Cartas · <b>decidem quem cai no funil</b>',
        d1: `<b>${F.top.length === 3 ? 'Os teus 3' : `Os teus ${F.top.length}`}</b> caíram no funil`,
        lines: 'Linhas vermelhas · <b>quem cruzar sai</b>',
        d2: F.fin.length > 3 ? `<b>Os últimos ${F.fin.length}:</b> ${list(F.fin)}` : `<b>A tua final:</b> ${list(F.fin)}`,
        final: fs ? `Final · ${F.fin.map(p => `<b>${esc(p)} ${fs.w[p]}</b>`).join(' · ')}${F.sudden ? ' · morte súbita' : ''}` : '',
        result: winner ? `<b>Ficaste com ${esc(winner)}</b>` : '<b>Final empatada</b>'
      } as Record<FStep, string>)[F.step];
      // One plain sentence on what this stage is doing, above the boxes.
      const what = ['As tuas respostas decidem quem entra no funil. Ainda não sabes quem é quem.', 'As tuas linhas vermelhas decidem quem chega à final.', 'Na final, à melhor de 5, decides com quem ficas.', 'O teu resultado.'][st];
      return `<div class="funnel"><p class="fhead"><b>O teu funil</b><span>${what}</span></p><div class="stg ${blind ? 'blind' : ''}">${col(0, st === 0 ? 'À espera' : 'Ficaram de fora')}<span class="arr" aria-hidden="true">→</span>${col(1, 'No funil')}<span class="arr" aria-hidden="true">→</span>${col(2, st === 3 ? 'Resultado' : 'Final')}</div><p class="fcap">${cap}</p></div>`;
    },
    themes(): string {
      const q = F.themes.length ? balanced(ALL, 8, l => F.themes.includes(l.theme)) : [];
      const outside = q.filter(l => !F.themes.includes(l.theme)).length;
      return `<div class="intro"><h2>O que te preocupa?</h2>
        <p>Escolhe <b>até 3 temas</b>. Cada tema é uma comissão do Parlamento, o grupo de deputados que trata desse assunto. As tuas 8 cartas são leis reais desses temas.</p></div>
        <div class="tiles" role="group" aria-label="Temas">${THEMES.map(t => {
          const on = F.themes.includes(t.id);
          return `<button type="button" class="tile" data-act="theme" data-arg="${esc(t.id)}" aria-pressed="${on}" ${!on && F.themes.length >= 3 ? 'disabled' : ''}><span class="tname">${esc(shortTheme(t.id))}</span><small class="n">${t.count} leis votadas${on ? ' · escolhido' : ''}</small></button>`;
        }).join('')}</div>
        <div class="ready"><p>${!F.themes.length ? 'Nenhum tema escolhido.' : `<b>8 cartas</b>, metade aprovadas e metade rejeitadas. ${outside ? `Os teus temas dão ${8 - outside}; <b>${outside === 1 ? '1 vem de outro tema' : outside + ' vêm de outros temas'}</b>, marcada${outside === 1 ? '' : 's'}.` : 'Todas dos teus temas.'}`}</p>
          <button class="btn primary wide" data-act="go-swipe" ${F.themes.length ? '' : 'disabled'}>Começar</button></div>`;
    },
    swipe(): string {
      const law = F.q[F.i], a = F.ans[F.i];
      const isTb = F.tb && F.i === F.q.length - 1 && F.tb.law === law;
      const back = F.rev ? backFace(law, a) : '';
      return `<div class="swp">${isTb && F.tb ? `<p class="tb-k">Carta de desempate</p><p class="small muted">Há partidos empatados a ${F.tb.pct}%. Esta lei divide-os. Conta como as outras.</p>` : ''}
        <div class="q-top"><b>${F.i + 1} de ${F.q.length}</b>${dots(F.q.length, F.i, F.rev)}</div>
        ${swipeCard(law, { rev: F.rev, justRev: F.justRev, back, last: F.i + 1 >= F.q.length, other: !inMine(law) })}
        ${F.rev ? `<button class="btn primary wide" data-act="next">${F.i + 1 < F.q.length ? 'Próxima carta' : 'Ver quem caiu no funil'}</button>` : `${swipeButtons()}<div class="ans-row"><button class="link" data-act="ans" data-arg="skip">Não sei</button></div>`}</div>`;
    },
    d1(): string {
      if (!F.top.length) return `<div class="dec"><h2>Nada para contar</h2><p class="muted">Respondeste «não sei» a todas.</p><button class="btn primary" data-act="restart">Recomeçar</button></div>`;
      const sc = scoreOf(F.ans);
      return `<div class="dgrid"><div class="dec"><p class="dec-k">Isto decidiu</p><h2>${F.top.length === 3 ? 'Os teus 3' : `Os teus ${F.top.length}`} caíram no funil</h2>
        ${F.tiedNote ? `<p class="tie">${F.tiedNote}</p>` : ''}
        ${countsLine(F.ans, F.top)}
        <p class="dec-next">Os outros ficam de fora. <b>A seguir:</b> escolhes as tuas linhas vermelhas. Quem as cruzar, sai.</p>
        <button class="btn primary wide" data-act="go-lines">Escolher as linhas vermelhas</button>${rankBox(F.ans, F.top)}${ruleBox(RULE_SCORE + ' ' + POOL_RULE)}</div>
        <div class="rcpt"><div class="rc-h"><b>As tuas cartas</b><span>Relator.pt · ${dt(TODAY)}</span></div><p class="rc-tip">Toca numa carta para a rever.</p>
          ${F.ans.map(x => `<details class="rc-d"><summary class="rc-l"><span>${esc(x.law.title)}</span><span>${ANS_LABEL[x.a]}</span></summary>
            <div class="rc-x"><p class="rc-full">${esc(x.law.title)}</p><p class="fb-meta">${resultLine(x.law)}</p>${posGrid(x.law, F.top)}${srcOf(x.law)}</div></details>`).join('')}
          <div class="rc-tot">${F.top.map(p => `<div class="rc-l"><span>${esc(p)} · ${esc(nameOf(p))}</span><span>${sc[p].pct}%</span></div>`).join('')}</div><div class="rc-f"><span>2 pontos se igual, 1 se abstenção</span></div></div></div>`;
    },
    lines(): string {
      const n = marked().length, max = maxLines(), order = F.mo.filter(id => F.marks[id]);
      return `<div class="dec"><h2 style="font-size:23px">O que é inegociável para ti?</h2>
        <p class="muted small">Marca até ${max} destas leis reais. ${F.fromNote || ''}</p>
        <div class="slots" aria-live="polite">${Array.from({ length: max }, (_, k) => `<span class="slot ${k < n ? 'f' : ''}">${k + 1}</span>`).join('')}<span>${n} de ${max} marcadas</span></div>
        <div class="lgrid">${F.lines.map(l => {
          const m = F.marks[l.id], full = n >= max && !m, side = m === 'F' ? 'must' : m === 'C' ? 'never' : '';
          return `<div class="lc ${m ? 'on ' + side : ''}">${m ? `<span class="rib">Linha vermelha ${order.indexOf(l.id) + 1} · ${m === 'F' ? 'tem de passar' : 'não pode passar'}</span>` : ''}<span class="lth">${themeLabel(l.theme)}${!inMine(l) ? ' · de outro tema' : ''}</span><span class="lt">${esc(l.title)}</span>
            <div class="lc-b"><button class="ob must ${m === 'F' ? 'on' : ''}" data-act="mark" data-arg="${esc(l.id)}|F" aria-pressed="${m === 'F'}" ${full ? 'disabled' : ''}>✓ Tem de passar</button><button class="ob never ${m === 'C' ? 'on' : ''}" data-act="mark" data-arg="${esc(l.id)}|C" aria-pressed="${m === 'C'}" ${full ? 'disabled' : ''}>✕ Não pode passar</button></div></div>`;
        }).join('')}</div>
        <div class="ready"><p><b>${n} de ${max}</b> marcadas.</p><button class="btn primary wide" data-act="go-d2" ${n ? '' : 'disabled'}>Ver quem cruzou</button></div>${ruleBox(RULE_LINES)}</div>`;
    },
    d2(): string {
      // Say exactly what happened: who crossed, who left, and who stayed despite crossing (so the final has at least 2).
      const crossers = F.top.filter(p => crosses(p) > 0), kept = F.fin.filter(p => crosses(p) > 0);
      const head = !crossers.length ? `Ninguém cruzou: vão os ${F.fin.length} à final`
        : F.out.length ? `${list(F.out)} ${F.out.length === 1 ? 'sai' : 'saem'}`
        : `Todos ficam: vão os ${F.fin.length} à final`;
      const why = !crossers.length ? 'Ninguém sai por percentagem.'
        : kept.length ? `${list(kept)} ${kept.length === 1 ? 'cruzou' : 'cruzaram'} ${kept.map(p => crosses(p)).every(n => n === 1) ? '1 linha' : 'linhas'}, mas ${F.out.length ? 'menos do que quem saiu' : 'sem eles ficava menos de 2'}: ${kept.length === 1 ? 'fica' : 'ficam'} para haver final.`
        : '';
      return `<div class="dec"><p class="dec-k">Isto decidiu</p><h2>${head}</h2>
        <div>${marked().map(l => {
          const x = F.top.filter(p => crossedOn(F.marks[l.id], l, p));
          return `<div class="xrow"><span class="lt">${esc(l.title)}</span><span><span class="mk ${F.marks[l.id] === 'F' ? 'must' : 'never'}">${F.marks[l.id] === 'F' ? 'Tem de passar' : 'Não pode passar'}</span> · ${x.length ? `cruzaram: ${chips(x)}` : 'ninguém cruzou'}</span></div>`;
        }).join('')}</div>
        <p class="dec-next">${why} <b>A seguir:</b> ${F.fin.length > 3 ? `os últimos ${F.fin.length}` : 'a final'} entre ${list(F.fin)}, à melhor de 5, só com leis em que votaram de forma diferente.</p>
        <button class="btn primary wide" data-act="go-final">${F.fin.length > 3 ? 'Começar os confrontos' : 'Começar a final'}</button>${ruleBox(RULE_LINES)}</div>`;
    },
    final(): string {
      const item = F.fq[F.i], ans = F.fans[F.i];
      const head = `${F.noPairs && F.i === 0 ? '<p class="small muted">Não há duas leis que separem os teus finalistas lado a lado: a final é só com cartões.</p>' : ''}${F.sudden ? `<p class="tb-k">Morte súbita · ${list(F.sudden.among)}</p>` : ''}<div class="q-top"><b>Confronto ${F.fans.slice(0, F.i).filter(a => a !== 'skip' && a !== 'none').length + 1}</b>${dots(Math.max(5, F.fq.length), F.i, F.rev)}</div>`;
      const got = F.rev ? confrontoWinners(item, ans, F.fin) : [];
      const say = ans === 'skip' ? 'Não sei: não gasta confronto.' : ans === 'none' ? 'Nenhuma: não gasta confronto.' : got.length ? `<span>Ponto para</span>${chips(got)}` : 'Empate neste confronto.';
      if (isPair(item)) {
        // Both laws stay buttons after the reveal: you can switch, and the point moves with you. It counts on "Seguinte".
        const flash = F.flash; F.flash = false;
        const card = (l: Law, k: 0 | 1) => `<button class="prop ${F.rev ? (ans === k ? 'pick' : 'dim') : ''}" data-act="ans" data-arg="${k}" aria-pressed="${F.rev && ans === k}"><span class="pth">${themeLabel(l.theme)}${!inMine(l) ? ' · de outro tema' : ''}</span><span class="pt">${esc(l.title)}</span>
          ${F.rev ? `<span class="fb-meta">${secretLine(l, false)}</span>${finGrid(l, F.fin)}${srcOf(l)}` : ''}</button>`;
        return `${head}${F.rev ? `<div class="fb-say tie ${flash ? 'flash' : ''}">${say}</div>` : ''}<h2 class="cg-h">Qual destas preferias que fosse lei?</h2>
          <div class="duo">${card(item.pair[0], 0)}<div class="ou">ou</div>${card(item.pair[1], 1)}</div>
          ${F.rev ? `<p class="small muted">Podes mudar de escolha até carregares em «Seguinte».</p><div class="ffoot"><button class="link" data-act="ans" data-arg="none">Nenhuma das duas</button><button class="btn primary" data-act="next">Seguinte</button></div>` : '<button class="link" data-act="ans" data-arg="none">Nenhuma das duas</button>'}`;
      }
      const back = F.rev ? backFace(item, { a: ans as Ans }, say, F.fin, true) : '';
      return `<div class="swp">${head}${swipeCard(item, { rev: F.rev, justRev: F.justRev, back, other: !inMine(item), secret: true })}
        ${F.rev ? `<button class="btn primary wide" data-act="next">Seguinte</button>` : `${swipeButtons()}<div class="ans-row"><button class="link" data-act="ans" data-arg="skip">Não sei</button></div>`}</div>`;
    },
    result(): string {
      const fs = finalState(), sc = scoreOf(F.ans);
      const finAns = F.fq.map((item, i) => ({ item, a: F.fans[i] })).filter(x => x.a !== undefined);
      const allAns: Answered[] = [...F.ans, ...finAns.filter(x => !isPair(x.item)).map(x => ({ law: x.item as Law, a: x.a as Ans }))];
      const head = fs.winner ? `<p class="muted">Nas tuas respostas, ficaste mais perto de</p><div class="big-who"><i style="background:${colorOf(fs.winner)}"></i>${esc(fs.winner)}</div>
        <p class="fullname">${esc(nameOf(fs.winner))}</p><p>Ganhou a final: ${F.fin.map(p => `${esc(p)} ${fs.w[p]}`).join(' · ')}.</p>` :
        `<p class="muted">A tua final ficou empatada</p><div class="big-who">${fs.leaders.map(esc).join(' · ')}</div><p class="fullname">${fs.leaders.map(p => esc(nameOf(p))).join(' · ')}</p><p>${!F.fans.length ? `Votaram da mesma forma em todas as ${ALL.length} votações do jogo: não há nenhuma que os separe.` : 'Nem a morte súbita os separou. É um resultado honesto: estás mesmo entre eles.'}</p>`;
      const first = F.from === 'cartas' ? 'Da tua mão' : F.from === 'cegas' ? 'Das tuas propostas' : 'Os teus temas';
      // The report: a header with the winner and the score, then the four steps of the game, each with what decided it.
      const sec = (n: number, t: string, body: string) => `<section class="rp-s"><h3><span class="rp-n">${n}</span>${t}</h3>${body}</section>`;
      const mark = (l: Law) => `<span class="mk ${F.marks[l.id] === 'F' ? 'must' : 'never'}">${F.marks[l.id] === 'F' ? 'Tem de passar' : 'Não pode passar'}</span>`;
      const finLine = (x: { item: FinalItem; a: FinalAns }) => {
        const w = confrontoWinners(x.item, x.a, F.fin);
        const what = isPair(x.item) ? (typeof x.a === 'number' ? `Preferiste: ${esc(x.item.pair[x.a].title)}` : 'Nenhuma das duas') : `${esc(x.item.title)} · <b>${ANS_LABEL[String(x.a)]}</b>`;
        return `<div class="rl"><span class="rl-t">${what}</span><span class="rl-m">${w.length ? `ponto para ${chips(w)}` : x.a === 'skip' || x.a === 'none' ? 'não contou' : 'empate'}</span></div>`;
      };
      const all = `<div class="rep" style="--pc:${fs.winner ? colorOf(fs.winner) : 'var(--green)'}">
        <div class="rep-h"><span class="rep-k">O meu Funil · Relator.pt · ${dt(TODAY)}</span><b>${fs.winner ? `Fiquei com ${esc(fs.winner)}` : 'Final empatada'}</b><span class="rep-sc">Final: ${F.fin.map(p => `${esc(p)} ${fs.w[p]}`).join(' · ')}</span></div>
        ${sec(1, first, F.from ? `<p class="rep-t">${esc(F.fromNote.replace(/<[^>]+>/g, ''))}</p>` : `<div class="rep-tags">${F.themes.map(id => `<span>${esc(shortTheme(id))}</span>`).join('')}</div>`)}
        ${sec(2, 'No funil', `<div class="rep-bars">${F.top.map(p => `<div class="ft-r" style="--pc:${colorOf(p)}"><span class="ft-p"><b>${esc(p)}</b></span><span class="ft-m"><span class="ft-bar"><i style="width:${sc[p].pct ?? 0}%"></i></span><b>${sc[p].pct === null ? '—' : sc[p].pct + '%'}</b></span></div>`).join('')}</div>`)}
        ${sec(3, 'Linhas vermelhas', marked().map(l => { const x = F.top.filter(p => crossedOn(F.marks[l.id], l, p)); return `<div class="rl"><span class="rl-t">${esc(l.title)}</span><span class="rl-m">${mark(l)} · ${x.length ? `cruzaram: ${chips(x)}` : 'ninguém cruzou'}</span></div>`; }).join('') || '<p class="rep-t">Nenhuma marcada.</p>')}
        ${sec(4, 'Final', finAns.map(finLine).join('') || '<p class="rep-t">Sem confrontos.</p>')}
        <p class="rep-f">Cada passo segue as regras publicadas no jogo, com ligação à fonte oficial.</p></div>`;
      const ranOut = F.ranOut ? `<p class="tie">Não há mais leis que separem ${list(F.fin)}: a final acabou aqui.</p>` : '';
      return `<div class="dec">${head}${ranOut}${countsLine(allAns, F.fin)}${all}${notRec}
        <div class="btns"><button class="btn primary" data-act="share">Partilhar o jogo</button><button class="btn" data-act="restart">Outra vez</button></div>
        <button class="btn wide" data-act="open" data-arg="cegas">Agora às cegas: propostas sem nomes</button>${ruleBox(RULE_FINAL)}</div>`;
    },
    view(): string {
      const screens: Record<FStep, () => string> = { themes: () => this.themes(), swipe: () => this.swipe(), d1: () => this.d1(), lines: () => this.lines(), d2: () => this.d2(), final: () => this.final(), result: () => this.result() };
      return bar('Funil', this.stepName()) + this.funnel() + `<div class="scr">${screens[F.step]()}</div>` + toast();
    },
    startLines(note?: string): void {
      const u = usedF(), split = (l: Law) => !u.has(l.id) && F.top.some(p => l.pos[p] === 'F') && F.top.some(p => l.pos[p] === 'C');
      const first = balanced(ALL.filter(split), 8, inMine, null, true);
      F.lines = first.length >= 8 ? first : [...first, ...balanced(ALL.filter(l => !u.has(l.id) && !first.includes(l)), 8 - first.length, inMine, null, true)];
      F.marks = {}; F.mo = []; F.fromNote = note || F.fromNote; F.step = 'lines';
    },
    afterSwipe(): void {
      const s = shortlist(F.ans);
      if (isTie(s) && !F.tb) {
        const u = usedF(), law = balanced(ALL.filter(l => !u.has(l.id) && splits(l, s.tied)), 1, inMine)[0];
        if (law) { F.tb = { law, parties: s.tied, pct: s.pct }; F.q.push(law); F.i = F.q.length - 1; return; }
      }
      const s2 = shortlist(F.ans);
      F.top = [...s2.top, ...s2.tied];
      F.tiedNote = isTie(s2) ? `<b>Empatados a ${s2.pct}%:</b> ${list(s2.tied)}. ${F.tb ? 'Nem a carta de desempate os separou: ' : ''}Entram todos.` : F.tb ? 'A carta de desempate separou-os.' : '';
      F.step = 'd1';
    },
    act(a: string, arg: Arg): void {
      const before = F.step + F.i;
      switch (a) {
        case 'theme': { const id = String(arg), k = F.themes.indexOf(id); if (k >= 0) F.themes.splice(k, 1); else if (F.themes.length < 3) F.themes.push(id); break; }
        case 'go-swipe': F.q = balanced(ALL, 8, l => F.themes.includes(l.theme)); F.ans = []; F.i = 0; F.rev = false; F.tb = null; F.step = 'swipe'; break;
        case 'ans':
          if (F.rev) {
            // A revealed pair in the final can still be switched until "Seguinte".
            const it = F.fq[F.i];
            if (F.step === 'final' && it && isPair(it) && (arg === 0 || arg === 1 || arg === 'none') && F.fans[F.i] !== arg) { F.fans[F.i] = arg as FinalAns; F.flash = true; break; }
            return;
          }
          if (F.step === 'swipe') F.ans[F.i] = { law: F.q[F.i], a: arg as Ans };
          else if (F.step === 'final') F.fans[F.i] = arg as FinalAns;
          F.rev = true; F.justRev = true; break;
        case 'next':
          F.rev = false; F.justRev = false;
          if (F.step === 'swipe') { F.i++; if (F.i >= F.q.length) this.afterSwipe(); }
          else if (F.step === 'final') {
            if (finalOver()) {
              const s = finalState().sorted, left = 5 - realAnswers();
              endFinal(!nextFinalItem(F.sudden ? F.sudden.among : F.fin) && s.length > 1 && !F.sudden && left > 0 && s[0][1] - s[1][1] <= left);
            } else {
              const item = nextFinalItem(F.sudden ? F.sudden.among : F.fin);
              if (item) { F.fq.push(item); F.i++; } else endFinal(true);
            }
          }
          break;
        case 'go-lines': this.startLines(); break;
        case 'mark': {
          const [id, k] = String(arg).split('|') as [string, 'F' | 'C'];
          if (F.marks[id] === k) { delete F.marks[id]; F.mo = F.mo.filter(x => x !== id); }
          else if (F.marks[id] || marked().length < maxLines()) { if (!F.marks[id]) F.mo = [...F.mo.filter(x => x !== id), id]; F.marks[id] = k; }
          break;
        }
        case 'go-d2': {
          const c = F.top.map(p => [p, crosses(p)] as const);
          const levels = [...new Set(c.map(([, n]) => n))].sort((x, y) => x - y);
          let fin: string[] = [];
          for (const lv of levels) { fin = [...fin, ...c.filter(([, n]) => n === lv).map(([p]) => p)]; if (fin.length >= 2) break; }
          F.fin = F.top.filter(p => fin.includes(p)); F.out = F.top.filter(p => !fin.includes(p)); F.step = 'd2';
          break;
        }
        case 'go-final': {
          F.fq = []; F.fans = []; F.sudden = null;
          const item = nextFinalItem(F.fin);
          F.noPairs = !item || !isPair(item);
          if (!item) { F.step = 'result'; break; }
          F.fq.push(item); F.i = 0; F.rev = false; F.step = 'final'; break;
        }
        case 'restart': F = freshF(); prevAnim = {}; break;
      }
      render(before !== F.step + F.i);
    },
    after(): void { if (F.step === 'swipe' || F.step === 'final') { if (!flipIn(F)) bindSwipe(v => this.act('ans', v)); } }
  };

  /* =====================================================================
     Game 2 · Cartas
     ===================================================================== */
  type KStep = 'decks' | 'play' | 'hand';
  interface KState { step: KStep; deck: string | null; cards: Law[]; i: number; ans: Answered[]; rev: boolean; justRev: boolean; dbl: boolean; joker: number; tb: Tb | null }
  const DECKS: { id: string; name: string; cards: () => Law[] }[] = [
    { id: 'recentes', name: 'As mais recentes', cards: () => balanced(ALL, 10, () => true) },
    {
      id: 'temas', name: 'Um de cada tema', cards: () => {
        let a = 0, r = 0;
        return THEMES.slice(0, 10).map(th => {
          const ls = [...th.laws].sort(byDate), want = a < r ? 'Aprovado' : 'Rejeitado';
          const l = ls.find(x => x.res === want) || ls[0]; if (l.res === 'Aprovado') a++; else r++; return l;
        });
      }
    },
    { id: 'divididas', name: 'As mais divididas', cards: () => balanced(ALL.filter(l => { const v = Object.values(l.pos); return Math.min(v.filter(x => x === 'F').length, v.filter(x => x === 'C').length) >= 3; }), 10, () => true) }
  ];
  const RULE_K = 'Baralhos: «As mais recentes» pela regra de escolha; «Um de cada tema», a mais recente de cada uma das 10 comissões com mais leis votadas, alternando aprovadas e rejeitadas; «As mais divididas», só leis com pelo menos 3 partidos a favor e 3 contra, pela regra de escolha. Cada camada de uma pilha é 1 ponto: mesma posição que tu = 2; abstenção de um dos lados = 1; a favor de um e contra do outro = 0. O joker «Conta a dobrar» duplica uma carta, uma vez por baralho. «Não sei» não conta. Mão: as 3 pilhas com maior percentagem. Empate com a 3.ª: uma carta de desempate, uma lei que divide os empatados; se continuarem empatados, entram todos. Sem mão com menos de 5 cartas com concordo ou discordo.';
  const freshK = (): KState => ({ step: 'decks', deck: null, cards: [], i: 0, ans: [], rev: false, justRev: false, dbl: false, joker: 1, tb: null });
  let K = freshK();
  const deckFacts = (cards: Law[]) => { const a = cards.filter(l => l.res === 'Aprovado').length; return `${a} aprovadas · ${cards.length - a} rejeitadas`; };
  const realCount = () => K.ans.filter(x => x.a === 'F' || x.a === 'C').length;

  const Cartas = {
    /** Scoreboard: one column per party, in seat order, growing with its points. "+n" over the parties the last card scored. */
    piles(): string {
      const sc = scoreOf(K.ans), r = rankOf(K.ans), lead = r[0].pct;
      const leaders = lead === null ? [] : r.filter(x => x.pct === lead).map(x => x.p);
      const maxS = Math.max(8, ...PARTIES.map(p => sc[p].s));
      const last = K.step === 'play' && K.rev ? K.ans[K.i] : null;
      const plus = (p: string) => { if (!last || last.a === 'skip') return ''; const v = pts(last.a, last.law.pos[p]); return v ? `<span class="plus">+${v * (last.double ? 2 : 1)}</span>` : ''; };
      return `<div class="piles"><div class="piles-h"><span>Pontos</span><b>${!leaders.length ? 'Desliza a primeira carta' : leaders.length <= 2 ? `À frente: ${leaders.map(esc).join(' e ')}` : `Empate: ${leaders.length} partidos`}</b></div>
        <div class="prow">${PARTIES.map(p => `<div class="pile ${leaders.includes(p) && leaders.length <= 2 ? 'lead' : ''}" title="${esc(nameOf(p))}">${plus(p)}<span class="v">${sc[p].s}</span>
          <div class="pst"><i ${anim('k' + p, { height: Math.round(100 * sc[p].s / maxS) + '%', '--c': colorOf(p) })}></i></div><b>${esc(p)}</b></div>`).join('')}</div>
        <p class="piles-f">Votou como tu: 2 pontos. Abstenção de um dos lados: 1.</p></div>`;
    },
    decks(): string {
      return `<div class="scr"><h2 style="font-size:24px">Escolhe um baralho</h2><p class="muted small">Iniciativas reais, a mesma regra em todos: metade aprovadas, metade rejeitadas, uma por autor quando possível. Direita concordas, esquerda discordas, para cima abstens-te, para baixo não sabes.</p>
        <div class="decks">${DECKS.map(dk => { const c = dk.cards(); return `<button class="dk" data-act="deck" data-arg="${dk.id}"><span class="stack"><i></i><i></i><i><span>${c.length}</span></i></span><b>${dk.name}</b><small class="s">${deckFacts(c)}</small></button>`; }).join('')}</div></div>`;
    },
    play(): string {
      const law = K.cards[K.i], n = K.cards.length, a = K.ans[K.i];
      const isTb = K.tb && K.tb.law === law, deck = DECKS.find(dk => dk.id === K.deck)?.name ?? '';
      return `<div class="scr mesa"><aside class="ml"><span class="mini-deck" aria-hidden="true"><i></i><i></i><i>${n - K.i}</i></span><b>${esc(deck)}</b><span class="small">Carta ${K.i + 1} de ${n}</span><span class="small">Joker: ${K.dbl ? 'usado nesta carta' : K.joker ? '1 por usar' : 'gasto'}</span></aside><div class="mc">${isTb && K.tb ? `<p class="tb-k">Carta de desempate</p><p class="small muted">${list(K.tb.parties)} estavam empatados a ${K.tb.pct}%. Esta lei divide-os. Conta como as outras.</p>` : ''}<div class="q-top"><b>${K.i + 1} de ${n}</b>${dots(n, K.i, K.rev)}</div>
        ${swipeCard(law, { rev: K.rev, justRev: K.justRev, back: K.rev ? backFace(law, a) : '', last: K.i + 1 >= n, x2: K.dbl })}
        ${K.rev ? `<button class="btn primary wide" data-act="next">${K.i + 1 < n ? 'Próxima carta' : 'Ver a tua mão'}</button>` :
          `${swipeButtons()}<div class="ans-row"><button class="link" data-act="ans" data-arg="skip">Não sei</button>
           <button class="joker" data-act="dbl" aria-pressed="${K.dbl}" ${!K.joker && !K.dbl ? 'disabled' : ''}>Joker: conta a dobrar${K.dbl ? ' · usado nesta' : K.joker ? ' · 1' : ' · gasto'}</button></div>`}
        </div><aside class="mr">${this.piles()}</aside></div>`;
    },
    hand(): string {
      const counted = realCount();
      if (counted < 5) return `<div class="scr"><div class="dec"><h2>Ainda não dá para uma mão</h2><p class="dec-next">Só ${counted} cartas com concordo ou discordo. Precisamos de pelo menos 5 para a mão dizer alguma coisa.</p>
        <button class="btn primary wide" data-act="restart">Outro baralho</button>${ruleBox(RULE_K)}</div></div>${this.piles()}`;
      const s = shortlist(K.ans), top = [...s.top, ...s.tied], sc = scoreOf(K.ans), said = K.ans.filter(x => x.a !== 'skip');
      const facts = (p: string) => `${said.filter(x => x.law.pos[p] === 'F').length} a favor · ${said.filter(x => x.law.pos[p] === 'C').length} contra nestas ${said.length}`;
      return `<div class="scr"><div class="dec"><p class="dec-k">Isto decidiu</p><h2 style="font-size:28px">A tua mão</h2>
        <ul class="hand-list">${top.map((p, k) => `<li style="--c:${colorOf(p)};--w:${sc[p].pct ?? 0}%;--k:${k}"><b>${esc(p)}</b><span class="nm">${esc(nameOf(p))}</span><span class="pc2">${sc[p].pct}%</span><span class="hb"><i></i></span><small>${facts(p)}</small></li>`).join('')}</ul>
        ${isTie(s) ? `<p class="tie"><b>Empatados a ${s.pct}%:</b> ${list(s.tied)}. Entram todos.</p>` : ''}
        ${countsLine(K.ans, [])}
        <p class="dec-next">As pilhas mais altas, em percentagem. <b>A seguir:</b> leva esta mão ao Funil e escolhe as tuas linhas vermelhas. Quem as cruzar, sai.</p>
        <button class="btn primary wide" data-act="toFunil">Decidir entre ${list(top)}</button>
        <button class="btn wide" data-act="restart">Outro baralho</button>${rankBox(K.ans, top, 'Todas as pilhas')}${ruleBox(RULE_K + ' ' + POOL_RULE)}</div></div>${this.piles()}`;
    },
    view(): string {
      const step = K.step === 'decks' ? 'Baralhos' : K.step === 'play' ? DECKS.find(dk => dk.id === K.deck)?.name ?? '' : 'A tua mão';
      const body = K.step === 'decks' ? this.decks() : K.step === 'play' ? this.play() : this.hand();
      return bar('Cartas', step) + body + toast();
    },
    act(a: string, arg: Arg): void {
      const before = K.step + K.i;
      switch (a) {
        case 'deck': K.deck = String(arg); K.cards = DECKS.find(dk => dk.id === arg)?.cards() ?? []; K.i = 0; K.ans = []; K.joker = 1; K.dbl = false; K.step = 'play'; break;
        case 'dbl': if (K.rev) return; if (K.dbl) { K.dbl = false; K.joker++; } else if (K.joker) { K.dbl = true; K.joker--; } break;
        case 'ans': if (K.rev) return; K.ans[K.i] = { law: K.cards[K.i], a: arg as Ans, double: K.dbl && arg !== 'skip' }; if (K.dbl && arg === 'skip') K.joker++; K.rev = true; K.justRev = true; break;
        case 'next':
          K.rev = false; K.dbl = false; K.i++;
          if (K.i >= K.cards.length && !K.tb && realCount() >= 5) {
            const s = shortlist(K.ans), u = new Set(K.cards.map(l => l.id));
            const law = isTie(s) ? balanced(ALL.filter(l => !u.has(l.id) && splits(l, s.tied)), 1, () => true)[0] : null;
            if (law) { K.tb = { law, parties: s.tied, pct: s.pct }; K.cards.push(law); break; }
          }
          if (K.i >= K.cards.length) {
            K.step = 'hand';
            const s = shortlist(K.ans);
            if (realCount() >= 5) { saveCad('cartas', `a tua mão: ${[...s.top, ...s.tied].join(' · ')}`); saveCad('cartasP', [...s.top, ...s.tied]); }
          }
          break;
        case 'restart': K = freshK(); prevAnim = {}; break;
        case 'toFunil': {
          const s = shortlist(K.ans);
          F = freshF(); F.from = 'cartas'; F.ans = K.ans.map(x => ({ ...x })); F.q = K.cards.slice(); F.top = [...s.top, ...s.tied];
          Funil.startLines(`Vêm da tua mão: ${list(F.top)}.`);
          go('funil'); return;
        }
      }
      render(before !== K.step + K.i);
    },
    after(): void {
      if (K.step !== 'play') return;
      if (flipIn(K)) return;
      bindSwipe(v => this.act('ans', v));
    }
  };

  /* =====================================================================
     Game 3 · Às cegas
     ===================================================================== */
  type BStep = 'match' | 'out' | 'guess' | 'reveal' | 'empty';
  /** One leg of a match: the law each side shows, and which side you picked (null while it is open). */
  /** k is the pair slot picked (0 = a, 1 = b); flip shows b first, so the side never says which author it is. */
  interface Leg { a: Law; b: Law; k: number | null; flip: boolean }
  /**
   * The bracket is of authors. Rounds: 0 Pré-eliminatória (one law each), 1 Quartos de final, 2 Meias-finais, 3 Final
   * (best of 3: a third leg only at 1-1); win[3][0] is the champion.
   * pre: the 2p authors with fewest deputies, in pairs; direct: the others, straight to the quarter-finals; preSlots: where the p winners land.
   * deck: each author's laws, unseen first (newest first), then the ones seen in earlier games; cur: how many it has dealt.
   * played: every law each author has shown in this game; picked: the ones you chose; legs: the current match so far; champLaw: the law picked in the final's last leg.
   * outRound: the round that just ended, while its losers are being uncovered ('out' step). open: authors uncovered.
   */
  interface BState { step: BStep; authors: string[]; pre: string[]; direct: string[]; preSlots: number[]; round: number; m: number; win: string[][]; legs: Leg[]; deck: Record<string, Law[]>; cur: Record<string, number>; played: Record<string, Law[]>; picked: Record<string, Law[]>; champLaw: Law | null; busy: boolean; flash: number | null; guess: string | null; open: Set<string>; off: number; seen: Set<string>; fresh: [number, number] | null; enter: boolean; outRound: number }
  const AUTHORS = [...PARTIES, 'Governo'];
  const ROUND = ['Pré-eliminatória', 'Quartos de final', 'Meias-finais', 'Final'];
  const DAY = Math.floor(Date.parse(TODAY) / 86400000);
  const RULE_B = `Jogam todos os autores (${PARTIES.length} partidos e o Governo) que ainda tenham uma lei que não viste, só com iniciativas propostas apenas por esse autor (as mais recentes primeiro). Ficam de fora títulos que dizem o autor (ex.: «Autoriza o Governo…»). O quadro tem 8 lugares: os autores a mais jogam primeiro uma pré-eliminatória, e jogam-na os partidos com menos deputados (ficheiro oficial de deputados; nos empates, e nos pares, decide o dia). O Governo não tem deputados próprios e entra direto nos quartos de final. Na pré-eliminatória cada jogo é uma escolha; dos quartos de final em diante é à melhor de 3: cada lado mostra uma iniciativa nova do seu autor, ganha quem chegar a 2, e a terceira só aparece se estiver 1-1. Quando um autor já não tem iniciativas novas, voltam as mais antigas. Cada ronda dá mais uma pista, nunca o autor: na pré-eliminatória e nos quartos de final só o título; nas meias-finais também o resultado na generalidade e quantos partidos votaram a favor; na final também como se dividiram os votos (a favor, abstenção, contra), sem nomes. No fim de cada ronda tira-se a tarja a quem saiu; o campeão fica tapado até ao fim e adivinhas quem é, pelas iniciativas dele que escolheste. «Leva ao Funil»: os 4 autores das meias-finais; o Governo conta por um partido: o que tem mais deputados entre os que votaram a favor da última iniciativa do Governo que viste. ${POOL_SCOPE}`;
  const hashStr = (s: string) => { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h; };
  /** An author's laws for the game: unseen ones first (newest first), then the ones seen before, so a small deck never runs dry. */
  function deckOf(a: string, seen: Set<string>): Law[] {
    const mine = ALL.filter(x => x.solo === a && !/Governo/.test(x.title)).sort(byDate);
    return [...mine.filter(x => !seen.has(x.id)), ...mine.filter(x => seen.has(x.id))];
  }
  /** Quarter-final places the pre-round winners land in, each against a direct entrant. */
  const PRE_SLOTS = [1, 3, 5];
  const freshB = (off = 0, seen = new Set<string>()): BState => {
    const deck: Record<string, Law[]> = {}, cur: Record<string, number> = {}, played: Record<string, Law[]> = {};
    const authors = AUTHORS.filter(a => { deck[a] = deckOf(a, seen); cur[a] = 0; played[a] = []; return deck[a].length > 0 && !seen.has(deck[a][0].id); });
    // p pairs in the pre-round (0 to 3), played by the authors with fewest deputies. Ties and pairings come from the day.
    const mix = (xs: string[], s: number) => xs.slice().sort((x, y) => hashStr(x + s) - hashStr(y + s));
    const p = Math.max(0, Math.min(PRE_SLOTS.length, authors.length - 8));
    const bySeats = mix(authors.filter(a => a !== 'Governo'), DAY + off).sort((x, y) => (SEATS[x] || 0) - (SEATS[y] || 0));
    const pre = mix(bySeats.slice(0, 2 * p), DAY + off + 1), direct = mix(authors.filter(a => !pre.includes(a)), DAY + off + 2);
    return { step: authors.length >= 8 ? 'match' : 'empty', authors, pre, direct, preSlots: PRE_SLOTS.slice(0, p), round: p ? 0 : 1, m: 0,
      win: [[], [], [], []], legs: [], deck, cur, played, picked: Object.fromEntries(authors.map(a => [a, [] as Law[]])), champLaw: null, busy: false, flash: null, guess: null, open: new Set(), off, seen, fresh: null, enter: false, outRound: 0 };
  };
  /** The 8 quarter-final places: direct entrants, plus the pre-round winners (null until their pair is played). */
  function quarters(): (string | null)[] {
    let d = 0;
    return Array.from({ length: 8 }, (_, s) => { const k = B.preSlots.indexOf(s); return k >= 0 ? B.win[0][k] ?? null : B.direct[d++] ?? null; });
  }
  const entrants = (r: number): string[] => r === 0 ? B.pre : r === 1 ? quarters() as string[] : B.win[r - 1];
  const pairNow = (): string[] => entrants(B.round).slice(B.m * 2, B.m * 2 + 2);
  const needNow = (): number => B.round === 0 ? 1 : 2;
  const winsNow = (): number[] => [0, 1].map(s => B.legs.filter(l => l.k === s).length);
  /** Next law from an author's deck (round and round when it runs out); it counts as seen from now on. */
  function draw(a: string): Law {
    const d = B.deck[a], l = d[B.cur[a]++ % d.length];
    B.played[a].push(l); B.seen.add(l.id);
    return l;
  }
  /** Deals the next leg of the current match. */
  function deal(): void { const [x, y] = pairNow(); B.legs.push({ a: draw(x), b: draw(y), k: null, flip: Math.random() < 0.5 }); }
  function startB(off: number, seen: Set<string>): BState { B = freshB(off, seen); if (B.step === 'match') deal(); return B; }
  /** A Governo proposal stands for one party: the one with most deputies among those that voted for it. */
  function govParty(l: Law): string | null { const f = PARTIES.filter(p => l.pos[p] === 'F'); return f.length ? f.reduce((a, b) => (SEATS[b] || 0) > (SEATS[a] || 0) ? b : a) : null; }
  /** The Governo law that stands for it: the champion if it won, else the last one of its you saw. */
  const govLaw = (): Law | null => B.win[3][0] === 'Governo' ? B.champLaw : B.played['Governo']?.[B.played['Governo'].length - 1] ?? null;
  const authorParty = (a: string): string | null => { if (a !== 'Governo') return a; const g = govLaw(); return g ? govParty(g) : null; };
  /** The 4 semi-finalists, champion first. */
  function lastFour(): string[] { const champ = B.win[3][0], fin = B.win[2].find(a => a !== champ) as string; return [champ, fin, ...B.win[1].filter(a => !B.win[2].includes(a))]; }
  /** Parties that go to the Funil: the 4 semi-finalists; the Governo counts as one party (govParty). */
  function semiParties(): string[] { const four = lastFour(); return PARTIES.filter(p => four.some(a => authorParty(a) === p)); }
  let B: BState = freshB();
if (B.step === 'match') deal();

  const Cegas = {
    /** Two drawings of the same bracket: top-down and flat on phones, left-to-right and tall in the PC side panel (CSS shows one). */
    bracket(): string {
      const cls = (r: number, j: number, who: string | null | undefined): string => {
        if (!who) return '';
        const w = B.win[r][Math.floor(j / 2)];
        return w ? (w === who ? 'won' : 'lost') : (B.step === 'match' && B.round === r && B.m === Math.floor(j / 2) ? 'now' : '');
      };
      const wireFrom = (r: number, j: number, who: string | null | undefined, d: string) => {
        const won = !!who && B.win[r][Math.floor(j / 2)] === who, fresh = won && !!B.fresh && B.fresh[0] === r && B.fresh[1] === Math.floor(j / 2);
        return `<path class="${won ? 'won' : ''} ${fresh ? 'fresh' : ''}" pathLength="100" d="${d}"/>`;
      };
      // lv 0..3 = quarter-final places, semi places, final places, champion; pre-round nodes hang off their quarter-final place.
      const draw = (pos: (lv: number, j: number) => [number, number], pre: (i: number) => [number, number], wire: (a: [number, number], b: [number, number]) => string, rad: number) => {
        let lines = '', nodes = '';
        B.pre.forEach((who, i) => {
          const [x, y] = pre(i);
          lines += wireFrom(0, i, who, wire([x, y], pos(0, B.preSlots[Math.floor(i / 2)])));
          nodes += `<circle class="${cls(0, i, who)} pre" cx="${x}" cy="${y}" r="${rad - 1}"/>`;
        });
        const q = quarters();
        for (let lv = 0; lv < 4; lv++) {
          for (let j = 0; j < 8 >> lv; j++) {
            const who = lv === 0 ? q[j] : lv === 3 ? B.win[3][0] : B.win[lv][j], [x, y] = pos(lv, j);
            if (lv < 3) lines += wireFrom(lv + 1, j, who, wire([x, y], pos(lv + 1, Math.floor(j / 2))));
            nodes += `<circle class="${lv === 3 ? (who ? 'champ' : '') : cls(lv + 1, j, who)}" cx="${x}" cy="${y}" r="${lv === 3 ? rad + 2 : rad}"/>`;
          }
        }
        return lines + nodes;
      };
      // Phone: rounds are rows, the champion at the top; the pre-round pairs sit under their quarter-final place.
      const XM = [[20, 60, 100, 140, 180, 220, 260, 300], [40, 120, 200, 280], [80, 240], [160]], YM = [80, 54, 30, 8];
      const preM = (i: number): [number, number] => [XM[0][B.preSlots[Math.floor(i / 2)]] + (i % 2 ? 13 : -13), 108];
      const phone = draw((lv, j) => [XM[lv][j], YM[lv]], preM, ([x, y], [px, py]) => `M${x} ${y} V${(y + py) / 2} H${px} V${py}`, 5.5);
      // PC: rounds are columns, left to right; the pre-round pairs sit left of their quarter-final place.
      const XD = [80, 152, 222, 284], yd = (lv: number, j: number): number => lv === 0 ? 44 + j * 38 : (yd(lv - 1, 2 * j) + yd(lv - 1, 2 * j + 1)) / 2;
      const preD = (i: number): [number, number] => [20, yd(0, B.preSlots[Math.floor(i / 2)]) + (i % 2 ? 11 : -11)];
      const pc = draw((lv, j) => [XD[lv], yd(lv, j)], preD, ([x, y], [px, py]) => `M${x} ${y} H${(x + px) / 2} V${py} H${px}`, 7);
      const heads = [...(B.pre.length ? [['Pré', 20]] : []), ['Quartos', XD[0]], ['Meias', XD[1]], ['Final', XD[2]], ['Campeão', XD[3]]]
        .map(([t, x]) => `<text x="${x}" y="16">${t}</text>`).join('');
      return `<svg class="brk brk-m" viewBox="0 0 320 ${B.pre.length ? 118 : 90}" aria-hidden="true">${phone}</svg><svg class="brk brk-d" viewBox="0 0 312 330" aria-hidden="true">${heads}${pc}</svg>`;
    },
    /** The striped tarja over an author; key names its slide-off animation (never the author: keys land in the DOM). */
    cover(key: string, who: string, shown: boolean): string {
      return `<span class="by">Autor: ${this.tarja(key, who, shown)}</span>`;
    },
    /** Until uncovered the author is not in the page at all, not under the bar nor in an attribute: screen readers,
     *  find-in-page, copy and forced-colours mode would all show it. The name arrives with the render that slides the bar off. */
    tarja(key: string, who: string, shown: boolean): string {
      const inner = shown ? `<span class="who">${chip(who)}</span>` : '';
      return `<span class="redact" ${shown ? '' : 'role="img" aria-label="autor tapado"'}>${inner}<span class="bar" ${anim('rd' + key, { transform: shown ? 'scaleX(0)' : 'scaleX(1)' })}></span></span>`;
    },
    /** One more clue per round, never the author (nor the number, nor "Proposta" vs "Projeto"). */
    clue(l: Law): string {
      if (B.round <= 1) return '';
      const n = (v: Position) => PARTIES.filter(p => l.pos[p] === v).length, f = n('F'), a = n('A'), c = n('C');
      if (B.round === 2) return `<span class="clue"><span class="clue-k">Pista</span><span><b>${secretRes(l)}</b> · ${f} ${f === 1 ? 'partido votou' : 'partidos votaram'} a favor</span></span>`;
      return `<span class="clue"><span class="clue-k">Pistas</span><span><b>${secretRes(l)}</b></span>
        <span class="split" role="img" aria-label="${f} a favor, ${a} abstenção, ${c} contra"><i class="p-F" style="flex:${f}"></i><i class="p-A" style="flex:${a}"></i><i class="p-C" style="flex:${c}"></i></span>
        <small>${f} a favor · ${a} abstenção · ${c} contra · sem nomes</small></span>`;
    },
    match(): string {
      const n = entrants(B.round).length / 2, pair = pairNow(), leg = B.legs[B.legs.length - 1], need = needNow();
      // Best of 3: the same three dots on both cards, grey once a leg is played. They show how far the match is, never who leads.
      const legs = need > 1 ? `<span class="sc" aria-hidden="true">${[0, 1, 2].map(i => `<i class="${B.legs[i]?.k != null ? 'done' : i === B.legs.length - 1 ? 'now' : ''}"></i>`).join('')}</span>` : '';
      const card = (l: Law, k: number) => `<button class="prop ${B.flash === null ? '' : B.flash === k ? 'pick' : 'dim'}" data-act="pick" data-arg="${k}" ${B.busy ? 'disabled' : ''}>
        <span class="pth">${themeLabel(l.theme)}</span><span class="pt">${esc(l.title)}</span>${this.clue(l)}<span class="pfoot">${this.cover(l.id, pair[k], false)}${legs}</span></button>`;
      // One line, same shape every round: three pips for how much you can see, then what that is.
      const lvl = Math.max(1, B.round), fresh = B.round >= 2;
      const what = ['Só o título', 'Só o título', 'o resultado', 'a divisão dos votos'][B.round];
      const pips = [1, 2, 3].map(i => `<i class="${i <= lvl ? 'on' : ''}${fresh && i === lvl ? ' new' : ''}"></i>`).join('');
      const hint = `<span class="pips" aria-hidden="true">${pips}</span><span>${fresh ? '<b>Nova pista:</b> ' : ''}${what}</span>`;
      const bo3 = need > 1 ? ` · ${B.legs.length} de 3` : '';
      return this.frame(`<div style="display:grid;gap:4px"><p class="cg-k" aria-label="${ROUND[B.round]}, jogo ${B.m + 1} de ${n}${bo3 ? ', escolha' + bo3.slice(2) : ''}">${ROUND[B.round]} · ${B.m + 1}/${n}</p><h2 class="cg-h">Qual destas preferias que fosse lei?</h2><p class="cg-hint" aria-label="Pistas: ${lvl} de 3. ${what}.">${hint}</p></div>
        <div class="duo ${B.enter ? 'rise' : ''}">${(leg.flip ? [card(leg.b, 1), card(leg.a, 0)] : [card(leg.a, 0), card(leg.b, 1)]).join('<div class="ou">ou</div>')}</div>`);
    },
    /** One author in a list of the uncovered: the author first (under the tarja until uncovered), their laws folded underneath. */
    authorRow(a: string, open: boolean, btn: boolean): string {
      const ls = [...new Set(B.played[a])], n = `${ls.length} iniciativa${ls.length > 1 ? 's' : ''}`;
      const k = B.authors.indexOf(a), tarja = this.tarja('a' + k, a, open);
      const items = ls.map(l => `<span class="rv-l"><span class="pt">${esc(l.title)}</span>${open ? `<span class="fb-meta">${esc(l.num)} · ${resWord(l)} na generalidade</span>` : ''}</span>`).join('');
      const peel = open ? '' : `<button class="link" data-act="peel" data-arg="${k}">Destapar</button>`;
      return `<details class="rv ag ${btn ? '' : 'out'}" data-keep="ag-${k}"><summary class="ag-h">${tarja}<span class="rs-n">${n}</span></summary><span class="rv-ls">${items}${peel}</span></details>`;
    },
    /** End of a round: the authors that went out lose their tarja now; the next round's new clue is announced. */
    out(): string {
      const r = B.outRound, lost = entrants(r).filter(a => !B.win[r].includes(a));
      const next = ['A partir daqui, melhor de 3.', 'Nova pista: o resultado.', 'Nova pista: a divisão dos votos.', 'Agora: quem é o teu campeão?'][r];
      const go = ['Continuar para os quartos de final', 'Continuar para as meias-finais', 'Continuar para a final', 'Continuar'][r];
      return this.frame(`<div style="display:grid;gap:4px"><p class="cg-k">${ROUND[r]} · fim</p><h2 class="cg-h">${lost.length === 1 ? 'Saiu este autor' : `Saíram estes ${lost.length}`}</h2></div>
        <div class="reach">${lost.map(a => this.authorRow(a, true, false)).join('')}</div>
        <p class="dec-next">${next}</p><button class="btn primary wide" data-act="nextRound">${go}</button>`);
    },
    /** Bracket in a side panel on wide screens, on top on phones. */
    frame(main: string): string {
      return `<div class="scr cg"><div class="cg-side"><p class="cg-k">O teu quadro</p>${this.bracket()}</div><div class="cg-main">${main}</div></div>`;
    },
    /** The champion is an author: shown by every law of theirs you chose (last first), under the tarja. */
    champCard(champ: string, open: boolean, peel: boolean): string {
      const ls = [...new Set(B.picked[champ])].reverse();
      const body = `<span class="ck">O teu campeão</span><span class="ch-ls">${ls.map(l => `<span class="pt">${esc(l.title)}</span>`).join('')}</span>${this.cover('champ', champ, open)}`;
      return peel ? `<button class="champ" data-act="peel" data-arg="${B.authors.indexOf(champ)}">${body}<span class="tap">Toca para destapar</span></button>` : `<div class="champ">${body}</div>`;
    },
    guess(): string {
      const champ = B.win[3][0];
      return this.frame(`${this.champCard(champ, false, false)}
        <h2 class="cg-h">Quem é?</h2>
        <div class="guess">${B.authors.map(a => `<button data-act="guess" data-arg="${esc(a)}"><i style="background:${colorOf(a)}"></i>${esc(a)}</button>`).join('')}</div>
        <button class="link" data-act="guess" data-arg="none">Não faço ideia</button>`);
    },
    reveal(): string {
      const [champ, fin, ...semis] = lastFour(), law = B.champLaw as Law;
      const quarters = entrants(1).filter(a => !B.win[1].includes(a)), preOut = B.pre.filter(a => !B.win[0].includes(a));
      const others = [...preOut, ...quarters, ...semis, fin], allOpen = others.every(a => B.open.has(a)), champOpen = B.open.has(champ);
      const row = (a: string) => this.authorRow(a, B.open.has(a), true);
      const sections: [string, string[]][] = [['Pré-eliminatória', preOut], ['Quartos de final', quarters], ['Meias-finais', semis], ['Final', [fin]]];
      let summary = '';
      if (champOpen) {
        const g = B.guess, right = g === champ;
        const reach: [string, string[]][] = [['Campeão', [champ]], ['Final', [fin]], ['Meias-finais', semis]];
        const sp = semiParties(), gov = lastFour().includes('Governo') ? govLaw() : null;
        const govP = gov ? govParty(gov) : null;
        summary = `<div class="dec appear"><p class="verdict">${g === 'none' || !g ? `Era ${esc(champ)}.` : right ? `Acertaste: era ${esc(champ)}.` : `Achavas ${esc(g)}. Era ${esc(champ)}.`}</p>
          <p class="fullname">${esc(nameOf(champ))}</p>
          <p class="dec-k">Isto decidiu</p>
          <div class="counts">${reach.map(([k, as]) => `<span><b>${k}:</b> ${as.map(esc).join(', ')}</span>`).join('')}</div>
          <p class="dec-next">Na que decidiu a final, como votou cada partido (${resWord(law)}):</p>${posGrid(law)}${srcOf(law)}
          <p class="dec-next"><b>A seguir:</b> no Funil vês como os 4 autores das meias-finais votaram nas tuas linhas vermelhas${sp.length < 2 ? ' (precisas de pelo menos 2 partidos)' : `: ${list(sp)}`}.</p>
          ${gov ? `<p class="small muted">O Governo conta por um partido, como os outros: o que tem mais deputados entre os que votaram a favor ${champ === 'Governo' ? 'da que decidiu a final' : 'da última iniciativa do Governo que viste'}${govP ? ` (${esc(govP)})` : ' (nenhum votou a favor)'}.</p>` : ''}<button class="btn primary wide" data-act="toFunil" ${sp.length < 2 ? 'disabled' : ''}>Leva ao Funil</button>
          <div class="btns"><button class="btn" data-act="again">Outras propostas</button><button class="btn" data-act="share">Partilhar o jogo</button></div>
          ${notRec}${ruleBox(RULE_B)}</div>`;
      }
      return this.frame(`<div class="dec"><h2 class="cg-h">Tira as tarjas</h2><p class="muted small">Da ${preOut.length ? 'pré-eliminatória' : 'primeira ronda'} até ao campeão, que fica para o fim.</p>
          ${!allOpen ? `<button class="link" data-act="peelAll">Destapar os ${others.length} de uma vez</button>` : ''}</div>
        <div class="reach">${sections.map(([k, as]) => this.section(k, as, row)).join('')}</div>
        ${this.champCard(champ, champOpen, allOpen && !champOpen)}
        ${summary}`);
    },
    /** One round of the reveal list: closed until opened (each author can hold up to 10 laws), with how many are still covered. */
    section(k: string, as: string[], row: (a: string) => string): string {
      if (!as.length) return '';
      const left = as.filter(a => !B.open.has(a)).length;
      return `<details class="rsec" data-keep="rs-${esc(k)}"><summary><h3>${k}</h3><span class="rs-n">${left ? `${left} de ${as.length} tapado${left > 1 ? 's' : ''}` : 'todos destapados'}</span></summary>${as.map(row).join('')}</details>`;
    },
    empty(): string { return `<div class="scr"><h2>Já viste todas</h2><p class="muted">Já não há propostas novas de 8 autores diferentes nesta legislatura.</p><button class="btn primary" data-act="restartAll">Recomeçar do início</button></div>`; },
    view(): string {
      const step = B.step === 'match' ? ROUND[B.round] : B.step === 'out' ? `${ROUND[B.outRound]} · quem saiu` : B.step === 'guess' ? 'Palpite' : B.step === 'reveal' ? 'Tarjas' : '';
      const body = B.step === 'match' ? this.match() : B.step === 'out' ? this.out() : B.step === 'guess' ? this.guess() : B.step === 'reveal' ? this.reveal() : this.empty();
      return bar('Às cegas', step) + body + toast();
    },
    act(a: string, arg: Arg): void {
      switch (a) {
        case 'pick': {
          if (B.busy) return;
          // The pick stays lit (and its mark fills), then either the next leg rises in, or the match is won:
          // the bracket line draws to the next round and the next pair rises in. No jump to the top.
          const k = Number(arg), leg = B.legs[B.legs.length - 1], pair = pairNow();
          leg.k = k; B.picked[pair[k]].push(k ? leg.b : leg.a);
          const done = winsNow()[k] >= needNow();
          B.busy = true; B.flash = k;
          if (done) { B.win[B.round][B.m] = pair[k]; B.fresh = [B.round, B.m]; if (B.round === 3) B.champLaw = k ? leg.b : leg.a; }
          render(false);
          later(() => scr.querySelector('.duo')?.classList.add('fade'), 650);
          later(() => {
            B.flash = null; B.busy = false; B.fresh = null;
            if (done) {
              B.m++; B.legs = [];
              const ent = entrants(B.round);
              if (B.m * 2 >= ent.length) {
                // Round over: uncover the ones that went out (they stay open in the final "Tarjas" list too).
                const r = B.round;
                ent.filter(x => !B.win[r].includes(x)).forEach(x => { B.open.add(x); prevAnim['rda' + B.authors.indexOf(x)] ={ transform: 'scaleX(1)' }; });
                B.outRound = r; B.round++; B.m = 0; B.step = 'out'; render(true); return;
              }
            }
            deal(); B.enter = true; render(false); B.enter = false;
          }, 880);
          return;
        }
        case 'nextRound':
          if (B.round === 4) B.step = 'guess'; else { B.step = 'match'; deal(); }
          B.enter = true; render(true); B.enter = false; return;
        case 'guess': B.guess = String(arg); B.step = 'reveal'; render(true); return;
        case 'peel': {
          // The arg is the author's index, not the name: the button sits in the DOM while the author is still covered.
          const who = B.authors[Number(arg)];
          if (who === undefined) break;
          B.open.add(who);
          if (who === B.win[3][0]) { const p = authorParty(who); saveCad('cegas', `campeão: ${who}`); saveCad('cegasP', p ? [p] : []); }
          break;
        }
        case 'peelAll': { const champ = B.win[3][0]; B.authors.forEach(x => { if (x !== champ) B.open.add(x); }); break; }
        case 'again': case 'restart': startB(B.off + 1, B.seen); prevAnim = {}; render(true); return;
        case 'restartAll': startB(0, new Set()); prevAnim = {}; render(true); return;
        case 'toFunil': {
          const parties = semiParties();
          F = freshF(); F.from = 'cegas'; F.top = parties; F.q = [...new Set(B.authors.flatMap(x => B.played[x]))];
          Funil.startLines(`Vêm das tuas meias-finais: ${list(parties)}.`);
          go('funil'); return;
        }
      }
      render(false);
    },
    after(): void { /* nothing to bind */ }
  };

  /* =====================================================================
     Hub
     ===================================================================== */
  /* Hub: one game is featured, drawn at random once per visit, so the order is never an editorial choice. */
  const FEATURED = Math.floor(Math.random() * 3);
  /** "Íman": you are the dot in the middle; three neutral dots drift in, the rest drift away and fade. Neutral colours on purpose: no party is shown as closer. */
  function imanPic(): string {
    const dots = NEUTRAL.map((c, i) => {
      const a = 2 * Math.PI * i / 10 - Math.PI / 2, j = [1, 4, 8].indexOf(i), b = 2 * Math.PI * j / 3 - Math.PI / 2;
      const x0 = 50 + 32 * Math.cos(a), y0 = 50 + 36 * Math.sin(a);
      const x2 = j < 0 ? 50 + 46 * Math.cos(a) : 50 + 11 * Math.cos(b), y2 = j < 0 ? 50 + 48 * Math.sin(a) : 50 + 15 * Math.sin(b);
      return `<i class="${j < 0 ? '' : 'p'}" style="--c:${c};--x0:${x0.toFixed(1)}%;--y0:${y0.toFixed(1)}%;--x2:${x2.toFixed(1)}%;--y2:${y2.toFixed(1)}%;--d:${(i * .06).toFixed(2)}s"></i>`;
    }).join('');
    return `<span class="pic pic-fg" aria-hidden="true"><span class="ring"></span><span class="you"></span>${dots}</span>`;
  }
  const Hub = {
    view(): string {
      const row = (k: 'funil' | 'cartas' | 'cegas', label: string) => `<div class="cad-row ${CAD[k] ? '' : 'empty'}"><span>${label}</span><span>${CAD[k] ? esc(CAD[k]) : 'ainda não jogaste'}</span></div>`;
      const sets = [CAD.funilP, CAD.cartasP, CAD.cegasP];
      const all3 = sets.every(Array.isArray) ? PARTIES.filter(p => sets.every(l => (l as string[]).includes(p))) : null;
      const games = [
        { id: 'funil', pic: imanPic(), t: 'Funil', d: 'Do que te preocupa até um partido.', m: '8 cartas, 3 linhas vermelhas e uma final · 4 min' },
        { id: 'cartas', pic: '<span class="pic pic-c" aria-hidden="true"><i></i><i></i><i></i></span>', t: 'Cartas', d: 'Desliza leis reais. Vê quem fica com as tuas cartas.', m: '10 cartas · 1 min' },
        { id: 'cegas', pic: '<span class="pic pic-b" aria-hidden="true"><span></span><span></span><span class="r"></span><span></span></span>', t: 'Às cegas', d: 'Todos os autores, sem nomes, num quadro de taça. Escolhe. No fim, tiras as tarjas.', m: 'Melhor de 3 · 15 a 20 escolhas · 6 min' }
      ];
      const f = games[FEATURED], rest = games.filter((_, i) => i !== FEATURED);
      return `<div class="scr hub"><div class="hh"><h1>Não sabes em quem votar?</h1><p class="lede">Três jogos com iniciativas reais do Parlamento.</p></div>
        <a class="primer" href="/explicador/"><span class="pk" aria-hidden="true">?</span><span class="t"><b>Antes de jogar: como funciona o Parlamento?</b><span>Três histórias curtas, de desliza e vê: partidos, governo e como nasce uma lei.</span></span><span class="go" aria-hidden="true">→</span></a>
        <div class="gB">
          <button class="feat" data-act="open" data-arg="${f.id}">${f.pic}<span class="t"><span class="kick">Sugestão para ti</span><b>${f.t}</b><span>${f.d}</span><small>${f.m}</small><span class="btn primary">Jogar ${f.t}</span></span></button>
          <div class="side">
            ${rest.map(g => `<button class="door" data-act="open" data-arg="${g.id}">${g.pic}<span class="t"><b>${g.t}</b><span>${g.d}</span><small>${g.m}</small></span></button>`).join('')}
            <div class="cad"><h2>A tua caderneta</h2>${row('funil', 'Funil')}${row('cartas', 'Cartas')}${row('cegas', 'Às cegas')}
              ${all3 ? `<div class="cad-row"><span>Em 3 de 3</span><span>${all3.length ? list(all3) : 'nenhum partido'}</span></div>` : ''}
              <p>Fica só neste aparelho. Não é uma recomendação de voto. «Em 3 de 3»: partidos que aparecem no resultado dos três jogos (no Às cegas, o campeão; uma proposta do Governo conta pelo partido com mais deputados entre os que votaram a favor).</p></div>
          </div>
        </div></div>` + toast();
    },
    act(): void { render(false); },
    after(): void { /* nothing to bind */ }
  };

  /* =====================================================================
     Shell
     ===================================================================== */
  const GAMES: Record<GameId, { view(): string; act(a: string, arg: Arg): void; after(): void }> = { hub: Hub, funil: Funil, cartas: Cartas, cegas: Cegas };
  let G: GameId = 'hub', TOAST = '';
  const bar = (name: string, step: string) => `<div class="sbar"><button class="link" data-act="home">Jogos</button><span class="step">${name}${step ? ' · ' + step : ''}</span><button class="link" data-act="restart">Recomeçar</button></div>`;
  const toast = () => TOAST ? `<div class="toast" role="status">${esc(TOAST)}</div>` : '';
  function render(toTop: boolean): void {
    // FLIP: remember where each [data-fk] element was (relative to the widget), so it can slide to its new place.
    const base0 = scr.getBoundingClientRect(), before = new Map<string, { x: number; y: number }>();
    scr.querySelectorAll<HTMLElement>('[data-fk]').forEach(el => { const r = el.getBoundingClientRect(); before.set(el.dataset['fk'] as string, { x: r.left - base0.left, y: r.top - base0.top }); });
    const wasBlind = !!scr.querySelector('.stg.blind');
    // A <details data-keep> stays open or closed as the reader left it, across re-renders.
    const kept = new Map<string, boolean>();
    scr.querySelectorAll<HTMLDetailsElement>('details[data-keep]').forEach(d => kept.set(d.dataset['keep'] as string, d.open));
    scr.className = 'vt g-' + G;
    scr.innerHTML = GAMES[G].view();
    scr.querySelectorAll<HTMLDetailsElement>('details[data-keep]').forEach(d => { const o = kept.get(d.dataset['keep'] as string); if (o !== undefined) d.open = o; });
    if (before.size && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const base = scr.getBoundingClientRect();
      scr.querySelectorAll<HTMLElement>('[data-fk]').forEach(el => {
        const a = before.get(el.dataset['fk'] as string); if (!a) return;
        const r = el.getBoundingClientRect(), dx = a.x - (r.left - base.left), dy = a.y - (r.top - base.top);
        if (Math.abs(dx) > 1 || Math.abs(dy) > 1) el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 650, easing: 'cubic-bezier(.2,.8,.2,1)' });
      });
    }
    // End of the blind round: the chips flip over one by one and show their real colour and name.
    if (wasBlind && !scr.querySelector('.stg.blind')) scr.querySelectorAll<HTMLElement>('.stg .tok').forEach((el, i) => { el.style.setProperty('--i', String(i)); el.classList.add('rev'); });
    if (toTop) {
      // Back to the top of the game, below the site's sticky header.
      const header = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 0;
      const top = scr.getBoundingClientRect().top;
      if (top < header) window.scrollTo({ top: window.scrollY + top - header });
    }
    requestAnimationFrame(() => requestAnimationFrame(() => {
      scr.querySelectorAll<HTMLElement>('[data-ak]').forEach(el => {
        const o = JSON.parse(el.dataset['av'] || '{}') as Record<string, string>;
        for (const k in o) el.style.setProperty(k, o[k]);
        prevAnim[el.dataset['ak'] as string] = o;
      });
    }));
    GAMES[G].after();
  }
  function go(g: GameId): void { G = g; prevAnim = {}; render(true); }
  function showToast(text: string): void {
    TOAST = text; render(false);
    later(() => { TOAST = ''; scr.querySelector('.toast')?.remove(); }, 3200);
  }
  async function share(): Promise<void> {
    const url = `${location.origin}/vota-tu`;
    try {
      if (typeof navigator.share === 'function') { await navigator.share({ title: 'Vota tu · Relator.pt', url }); return; }
      await navigator.clipboard.writeText(url);
      showToast('Ligação para o jogo copiada.');
    } catch { /* cancelled or blocked: nothing to say */ }
  }
  const onClick = (e: Event): void => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
    if (!b || (b as HTMLButtonElement).disabled) return;
    const a = b.dataset['act'] as string, raw = b.dataset['arg'], arg: Arg = raw !== undefined && /^\d+$/.test(raw) && a !== 'theme' && a !== 'peel' ? Number(raw) : raw;
    if (a === 'home') return go('hub');
    if (a === 'open') return go(arg as GameId);
    if (a === 'gloss') return showToast(`Glossário do Parlamento, «Votação na Generalidade»: «${d.gloss()}»`);
    if (a === 'share') { void share(); return; }
    GAMES[G].act(a, arg);
  };
  scr.addEventListener('click', onClick);
  go('hub');

  return {
    /** Back to the hub (the games keep their state, like the "Jogos" link). */
    home(): void { if (G !== 'hub') go('hub'); },
    /** Straight into one game (the home page's "jogo" link). Unknown names stay on the hub. */
    open(g: string): void { if (g === 'funil' || g === 'cartas' || g === 'cegas') go(g); },
    destroy(): void {
      scr.removeEventListener('click', onClick);
      timers.forEach(t => clearTimeout(t));
      scr.innerHTML = '';
    }
  };
}
