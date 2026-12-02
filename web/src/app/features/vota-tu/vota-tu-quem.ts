import { Law } from './vota-tu-data';
import { Arg } from './vota-tu-types';
import { Game, Shared } from './vota-tu-shared';
import { CITIZEN, pontos } from './pontos';
import * as dos from './dossier';
import * as qz from './quem';
import { candOfAuthors, ranAs } from './candidaturas';

/*
 * Game · «Caso aberto · O quadro» (Máscaras Fora plan §11). Turned around, not replaced: the game used to score how well you know the
 * parties; it now measures the distance between WHO YOU THINK writes what you want and WHO DOES. Four suspects, fixed for the whole case
 * and drawn by the day's seed, stand on a detective's board: candidacies, never groups (AD is one suspect, and the Government's bills are
 * its evidence). Nine bills with the author hidden: for each, one tap on a suspect («foi este») and one of two pins, «Queria» / «Não
 * queria», in either order. The card flips, the real author raises both hands and the bill stays pinned in its column, so by the sixth
 * the board is a picture of who writes what. A clue appears only when it removes someone. «Tenho a certeza» doubles a right guess and
 * costs 2 when wrong, twice per case. After the ninth the reader accuses one suspect: «de quem querias mais propostas?» (by share, quem.ts closingOf).
 * Closing sentence: «Querias 5 propostas. Achavas que 4 eram do PS. Eram: 3 do CH, 1 do PS, 1 do L.» (counts only), then the points and
 * the rank as the second line, and the rust «Caso fechado» stamp. Modes: «Rápido» (six rounds of «qual destas três é do partido?») and
 * «A dois» (one hand-over: each solves the nine with nothing revealed, then the board shows both sets and «Querem o mesmo?» comes first).
 * Rules are pure functions in quem.ts (tests: tools/test/vota-tu-quem.test.mjs). Docs: docs/funcionalidades.md (1.45), design.md §13.1.
 */
export function createQuem(S: Shared): Game {
  const { nameOf, colorOf, UNITS, CANDS, GOV_UNIT, ALL, PICKS, shuffled, esc, chips, ruleBox, bar, toast, render, srcOf, whatIsIt, dt, TODAY } = S;

  type Step = 'capa' | 'nomes' | 'play' | 'pass' | 'acusar' | 'quick' | 'fim';
  type Mode = 'caso' | 'rapido' | 'duo';
  type Pi = 0 | 1;
  interface QState {
    step: Step; mode: Mode; theme: string | null; suspects: string[]; ev: qz.Evidence[]; i: number; turn: Pi;
    /** Per player: «querias?» (true = queria) and the guess, by law id; «Tenho a certeza» by law id. */
    W: [Record<string, boolean>, Record<string, boolean>]; G: [Record<string, string>, Record<string, string>]; sure: [Record<string, boolean>, Record<string, boolean>];
    /** What is chosen on the card now, before both halves of the answer are in. */
    cur: { want: boolean | null; guess: string | null }; armed: boolean;
    rev: boolean; justRev: boolean; pinned: string; accused: string | null;
    names: [string, string];
    /** «Rápido». */
    trios: qz.Trio[]; qi: number; qpick: Record<number, string>; qrev: boolean;
    img: string; fx: '' | 'win' | 'lose';
  }
  const fresh = (keep?: QState): QState => ({
    step: 'capa', mode: keep?.mode ?? 'caso', theme: null, suspects: [], ev: [], i: 0, turn: 0, W: [{}, {}], G: [{}, {}], sure: [{}, {}], cur: { want: null, guess: null }, armed: false,
    rev: false, justRev: false, pinned: '', accused: null, names: keep?.names ?? ['', ''], trios: [], qi: 0, qpick: {}, qrev: false, img: '', fx: ''
  });
  let Q = fresh();
  let gameNo = 0;
  let pendingTheme: string | null = null;
  /* ---------- Save (this tab only): a reload keeps the case, as Diz e faz does ---------- */
  const KEY = 'relator.votaTu.quemCase', VERSION = 1;
  let tried = false;
  const lawById = new Map(ALL.map(l => [l.id, l]));
  function save(): void {
    try {
      if (Q.step === 'capa' || Q.step === 'nomes' || Q.step === 'fim') { sessionStorage.removeItem(KEY); return; }
      const { img, fx, ...rest } = Q; void img; void fx;
      sessionStorage.setItem(KEY, JSON.stringify({ v: VERSION, theme: pendingTheme, Q: rest }, (_k, v) => v && typeof v === 'object' && 'iniId' in v && 'pos' in v && typeof v.id === 'string' ? { __law: v.id } : v));
    } catch { /* no storage: the game still runs */ }
  }
  function resume(): void {
    if (tried) return; tried = true;
    try {
      const raw = sessionStorage.getItem(KEY); if (!raw) return;
      let missing = false;
      const s = JSON.parse(raw, (_k, v) => { if (v && typeof v === 'object' && '__law' in v) { const l = lawById.get(v.__law); if (!l) missing = true; return l; } return v; }) as { v: number; theme: string | null; Q: Omit<QState, 'img' | 'fx'> } | null;
      if (!s || s.v !== VERSION || missing || !s.Q || !['play', 'pass', 'acusar', 'quick'].includes(s.Q.step) || !Array.isArray(s.Q.suspects) || !s.Q.suspects.every(c => UNITS.includes(c))) { sessionStorage.removeItem(KEY); return; }
      Q = { ...fresh(), ...s.Q, img: '', fx: '' }; pendingTheme = s.theme;
    } catch { /* unreadable: start from the cover */ }
  }

  const owner = (l: Law): string | null => candOfAuthors(CANDS, l.auth.split(', '));
  const inTheme = (key: string | null) => (l: Law) => !key || S.inPick(key, l);
  const byCache = new Map<string, Map<string, Law[]>>();
  const byFor = (key: string | null): Map<string, Law[]> => {
    const k = key ?? '*';
    if (!byCache.has(k)) {
      const raw = qz.billsByOwner(ALL, owner, inTheme(key)), ok = new Map<string, Law[]>();
      for (const [c, ls] of raw) if (UNITS.includes(c)) ok.set(c, ls);
      byCache.set(k, ok);
    }
    return byCache.get(k)!;
  };
  const RULE_Q = `Propostas de lei que as candidaturas escreveram e levaram a votos nesta legislatura. Os suspeitos (até ${qz.N_SUS}, entre as candidaturas com quem escolheste jogar; bastam ${qz.MIN_SUS}) são candidaturas (a AD, o PSD e o CDS-PP, é um só suspeito) com pelo menos ${qz.MIN_BILLS} propostas no tema, sorteadas pelo dia, e são os mesmos do princípio ao fim. As propostas do Governo contam para a AD, que o forma; ficam de fora o Orçamento do Estado e as que dizem «Governo» no título, porque dariam o autor. Das 9 propostas, até ${qz.PER_SUS} por suspeito com ${qz.N_SUS} (com menos suspeitos, mais por cada um; no «Rápido» com 2, duas opções em vez de três) e no máximo uma que tenha virado lei por candidatura; as que ainda não viste neste aparelho saem primeiro. Em cada uma, escolhes quem a escreveu e se a querias: «querias?» não dá pontos, mas é o que fecha o caso. A pista aparece só quando tira alguém: um suspeito cujos grupos todos votaram contra não pode ser o autor. Acertar vale ${qz.BASE}; «Tenho a certeza» (${qz.SURES} por caso) dobra o que acertas e tira ${qz.SURE_LOSS} se erras (o total nunca fica abaixo de 0). No fim acusas um suspeito: «de quem querias mais propostas?», contando a parte das propostas de cada um que querias (2 de 2 vale mais do que 3 de 4; empatados, vale qualquer um). Uma pista nunca deixa menos de 2 suspeitos. Acusação certa: ${qz.ACCUSE}. O título mede-se contra o máximo sem «Tenho a certeza». Nunca mostramos percentagens: com três propostas por suspeito, só contagens. Os textos são resumos feitos por IA a partir do texto oficial; o autor só aparece depois de responderes. Votos verificados a ${d8()}.`;
  function d8(): string { return S.d.verified ? S.d.verified.split('-').reverse().join('/') : '—'; }

  /* ---------- What this browser has already been dealt (wiped with «O meu registo» › Apagar tudo) ---------- */
  const SEEN_KEY = 'relator.votaTu.quem';
  const loadSeen = (): string[] => { try { const v = JSON.parse(localStorage.getItem(SEEN_KEY) || '[]') as unknown; return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []; } catch { return []; } };
  // Its own list stays (it lasts across visits); the laws also join the one list of every game in this tab (S.SEEN), and the ones those games showed come last here.
  const saveSeen = (ids: string[]): void => { S.markSeen(ids); try { localStorage.setItem(SEEN_KEY, JSON.stringify(qz.remember(loadSeen(), ids))); } catch { /* blocked: every case starts from the newest */ } };

  const duo = (): boolean => Q.mode === 'duo';
  const players = (): Pi[] => duo() ? [0, 1] : [0];
  const ev = (): qz.Evidence => Q.ev[Q.i];
  const cellOf = (code: string) => CANDS.find(c => c.code === code);
  const nm = (pi: Pi): string => esc(Q.names[pi].trim() || `Pessoa ${pi + 1}`);
  const plainName = (pi: Pi): string => Q.names[pi].trim() || `Pessoa ${pi + 1}`;
  const ini = (pi: Pi): string => (Array.from(Q.names[pi].trim())[0] ?? String(pi + 1)).toUpperCase();
  const mark = (pi: Pi): string => ini(0) === ini(1) ? String(pi + 1) : ini(pi);
  const dot = (pi: Pi, size = ''): string => `<span class="duo-dot ${size}" data-qz-dot="${pi}" style="--dg:${CITIZEN[pi]}">${esc(mark(pi))}</span>`;

  const logOf = (pi: Pi): qz.Logged[] => Q.ev.filter(e => Q.G[pi][e.law.id] !== undefined).map(e => ({ law: e.law, who: e.who, want: Q.W[pi][e.law.id] ?? null, guess: Q.G[pi][e.law.id], sure: !!Q.sure[pi][e.law.id] }));
  const surest = (pi: Pi): number => Object.values(Q.sure[pi]).filter(Boolean).length;
  const accusedRight = (pi: Pi): boolean => !duo() && Q.accused !== null && !!qz.accusationOf(qz.closingOf(logOf(pi), Q.suspects), Q.accused)?.right;
  const score = (pi: Pi): number => qz.total(logOf(pi)) + (Q.step === 'fim' && pi === 0 ? qz.accusePoints(accusedRight(0)) : 0);
  const outWord = (l: Law, date = true): string => { const o = dos.outcomeOf(l); return o === 'lei' ? 'Virou lei' : o === 'caiu' ? `Foi chumbada${date && /generalidade/i.test(l.stage) ? ` a ${dt(l.date)}` : ''}` : 'Aprovada na generalidade; ainda não é lei'; };
  const lead = (l: Law): string => esc(S.cardLead(l) ?? l.title);
  const ctxOf = (l: Law, who: string): string => {
    const g = l.auth.split(', ');
    return who === GOV_UNIT && S.GROUPS_OF(who).length > 1 ? (g.includes('Governo') ? 'proposta do Governo' : `projeto do ${g.join(' e do ')}`) : '';
  };
  /** The suspect's line under its name: its groups when it is a coalition, else its name; PCP: «concorreu como CDU», but only once the case is open to it. */
  const subline = (code: string, reveal: boolean): string => { const ra = reveal ? ranAs(cellOf(code)) : null; return `${esc(nameOf(code))}${ra ? `<em class="cq-ran">concorreu como ${esc(ra)}</em>` : ''}`; };

  /* ---------- Pictures ---------- */
  type Mood = '' | 'up' | 'low';
  const face = (p: string, k: number, m: Mood = ''): string => `<svg class="qz-p" viewBox="0 0 64 62" aria-hidden="true">${pontos({
    cx: 32, cy: 32, r: 22, fill: colorOf(p), hands: m === 'up' ? 'up' : m === 'low' ? 'low' : undefined,
    mouth: m === 'up' ? 'grin' : m === 'low' ? 'frown' : 'smile', blink: 3.6 + (k % 4) * .45, delay: (k * .37) % 3
  })}</svg>`;
  /** The case file the two players hand over: the site's paper and hairline, an ink «?» (no manila, no gold). */
  const folderShape = (s = 1): string => `<g transform="scale(${s})"><path d="M-12 -7h8l2 -3h7v3h7v16h-24z" fill="#C9D1CC"/><rect x="-12" y="-5" width="24" height="14" rx="1.6" fill="#F6F3EC" stroke="#C9D1CC" stroke-width=".8"/><text x="0" y="6" text-anchor="middle" font-size="10" font-weight="900" fill="#1C2621">?</text></g>`;

  /* ---------- Start ---------- */
  function start(key: string | null): void {
    const mode = Q.mode, names = Q.names;
    Q = fresh(Q); Q.mode = mode; Q.names = names; Q.theme = key;
    const by = byFor(key), seed = qz.daySeed(TODAY) + (key ? [...key].reduce((n, c) => n + c.charCodeAt(0), 0) : 0), seen = new Set([...loadSeen(), ...S.SEEN]);
    Q.suspects = qz.chooseSuspects(by, UNITS, seed);
    if (Q.suspects.length < qz.MIN_SUS) { Q.step = 'capa'; return; }
    if (mode === 'rapido') {
      const used = new Set<string>();
      for (let k = 0; Q.trios.length < qz.N_QUICK && k < qz.N_QUICK * 2; k++) {
        const t = qz.trioFor(by, Q.suspects, Q.suspects[k % Q.suspects.length], used, seen, seed + k * 31);
        if (t) { Q.trios.push(t); t.options.forEach(l => used.add(l.id)); }
      }
      Q.step = Q.trios.length ? 'quick' : 'capa';
      if (Q.trios.length) { saveSeen([...used]); S.track('start:quem-rapido'); }
      return;
    }
    Q.ev = qz.dealCase(by, Q.suspects, seed + Math.floor(Math.random() * 1e6), seen, GOV_UNIT && Q.suspects.includes(GOV_UNIT) ? GOV_UNIT : null, qz.N_CASE, qz.PER_SUS, S.sameSubject);
    Q.step = Q.ev.length ? 'play' : 'capa';
    if (Q.ev.length) { saveSeen(Q.ev.map(e => e.law.id)); S.track(duo() ? 'start:quem-duo' : 'start:quem'); }
  }

  /* ---------- The board ---------- */
  /**
   * The game's own picture, the way the bracket is Às cegas': the line-up. The four suspects stand against a wall of height marks on a `--band`
   * strip, in their colours and with their names (they are known from the start; the bills' authors are not). Before an answer they are the
   * buttons: the one you point at steps forward. At the answer the author hops with both hands up, a wrong pick sinks with a frown, the rest
   * wait. Under each, one dot per bill of theirs you have seen: filled green = you wanted it, a ring = you did not. In A dois nothing is
   * shown until the end. `tap` says what a tap on a suspect does (guess or accuse).
   */
  function board(o: { pins: boolean; pi?: Pi; tap?: 'cq-guess' | 'cq-accuse'; hl?: string; out?: string[]; final?: boolean }): string {
    const au = o.hl, reveal = !!o.final || Q.rev, pi = o.pi ?? 0, cur = ev(), guessed = au && cur ? Q.G[pi][cur.law.id] : undefined;
    const cols = Q.suspects.map((c, k) => {
      const wrong = !!au && guessed === c && c !== au;
      const mood: Mood = c === au ? 'up' : wrong ? 'low' : '';
      const mine = o.pins ? Q.ev.filter(e => e.who === c && (e.law.id in Q.G[pi])) : [];
      const dots = mine.map(e => { const w = Q.W[pi][e.law.id], right = Q.G[pi][e.law.id] === e.who;
        return `<i class="${w ? 'y' : 'n'} ${Q.pinned === e.law.id ? 'new' : ''}" title="${esc(lead(e.law))} · ${w ? 'querias' : 'não querias'} · ${right ? 'acertaste' : `achavas ${esc(Q.G[pi][e.law.id] ?? '?')}`}"></i>`; }).join('');
      const yes = mine.filter(e => Q.W[pi][e.law.id]).length;
      const gone = o.out?.includes(c), pressed = Q.cur.guess === c;
      const cls = [c === au ? 'au' : '', wrong ? 'no' : '', au && c !== au && !wrong ? 'wait' : '', gone ? 'out' : '', pressed ? 'on' : ''].filter(Boolean).join(' ');
      const inner = `<span class="cq-f">${face(c, k, mood)}</span><b>${esc(c)}</b><small>${subline(c, reveal)}</small>`;
      const head = o.tap ? `<button type="button" class="cq-s" data-act="${o.tap}" data-arg="${esc(c)}" aria-pressed="${pressed}" ${gone ? 'disabled' : ''} aria-label="${o.tap === 'cq-accuse' ? 'Acusar' : 'Foi'} ${esc(c)}">${inner}</button>` : `<div class="cq-s">${inner}</div>`;
      const ev2 = o.pins ? `<span class="cq-ev" aria-label="${mine.length} propostas de ${esc(c)}, ${yes} que querias">${dots}</span>${o.final ? `<small class="cq-evn">${yes} de ${mine.length} querias</small>` : ''}` : '';
      return `<li class="cq-col ${cls}" style="--c:${colorOf(c)};--k:${k}">${head}${ev2}</li>`;
    }).join('');
    const leg = o.pins ? `<p class="cq-leg" aria-hidden="true"><span><i class="y"></i>querias</span><span><i class="n"></i>não querias</span></p>` : '';
    return `<section class="cq-board ${o.tap ? 'tap' : ''}" aria-label="Os suspeitos"><ol class="cq-sus" style="--n:${Q.suspects.length}">${cols}</ol>${leg}</section>`;
  }
  /** The cover's line-up: four grey suspects against the wall, a «?» over them. */
  const coverPic = (): string => `<div class="cq-board cq-cover" aria-hidden="true"><ol class="cq-sus">${[0, 1, 2, 3].map(k => `<li class="cq-col"><div class="cq-s"><span class="cq-f"><svg class="qz-p" viewBox="0 0 64 62">${pontos({ cx: 32, cy: 32, r: 22, fill: CITIZEN[k % 2], mouth: k === 1 ? 'open' : 'smile', blink: 3.6 + k * .5, delay: k * .4 })}</svg></span><b>?</b></div></li>`).join('')}</ol></div>`;

  /* ---------- Screens ---------- */
  function capa(): string {
    const mode = (m: Mode, t: string, sub: string) => `<button type="button" class="${Q.mode === m ? 'on' : ''}" data-act="cq-mode" data-arg="${m}" aria-pressed="${Q.mode === m}">${t} <b>${sub}</b></button>`;
    const tile = (key: string | null, label: string, color: string | null) => {
      const n = qz.dealable(byFor(key)), ok = n >= qz.MIN_SUS && S.fieldReady(2);
      return `<button type="button" class="tile" data-act="cq-theme" data-arg="${esc(key ?? '*')}" ${ok ? '' : 'disabled'}><span class="tname">${color ? `<i class="tsq" style="background:${esc(color)}"></i>` : ''}${esc(label)}</span><small class="n">${ok ? `${n} suspeitos possíveis` : 'poucas propostas'}</small></button>`;
    };
    return `<div class="scr qz cq">${coverPic()}<div class="intro"><h2>Quem escreve o que tu queres?</h2>
      <p>${qz.N_CASE} propostas sem autor, até ${qz.N_SUS} suspeitos. Descobre se quem achas que te representa escreve mesmo o que queres.</p>
      <ol class="cq-how"><li><b>Querias?</b> Lês a proposta e dizes se querias que passasse. Não dá pontos: é o que conta no fim.</li><li><b>Quem a escreveu?</b> Tocas num suspeito. Acertar dá pontos: mostra se sabes quem defende o quê.</li><li><b>A acusação.</b> No fim acusas o suspeito de quem querias mais propostas, e vês quem foi mesmo.</li></ol></div>
      <div class="choice cq-modes" role="group" aria-label="Como jogar"><span class="choice-label">Como jogar:</span>${mode('caso', 'O caso', `${qz.N_CASE} provas`)}${mode('rapido', 'Rápido', `${qz.N_QUICK} rondas`)}${mode('duo', 'A dois', 'um telemóvel')}</div>
      ${S.fieldPicker({ min: 2, note: 'Os suspeitos saem destas: até ' + qz.N_SUS + '.' })}
      <h2 class="vt-ask">O que queres mudar?</h2><p class="choice-label">Escolhe o tema para abrir o caso</p>
      <div class="tiles cq-tiles" role="group" aria-label="Temas">${tile(null, 'Todos os temas', null)}${PICKS.map(t => tile(t.key, t.label, t.color)).join('')}</div>${ruleBox(RULE_Q)}</div>`;
  }
  function nomes(): string {
    const field = (pi: Pi) => `<label class="duo-field">${dot(pi)}<input type="text" data-act-input="q-n${pi + 1}" placeholder="Pessoa ${pi + 1}" value="${esc(Q.names[pi])}" maxlength="12" autocomplete="off" enterkeyhint="done" aria-label="Nome de quem joga em ${pi + 1}.º"></label>`;
    const stage = `<div class="duo-stage"><svg viewBox="0 0 340 170" role="img" aria-label="Dois jogadores">${pontos({ cx: 112, cy: 72, r: 38, fill: CITIZEN[0], blink: 3.9 })}${pontos({ cx: 228, cy: 72, r: 38, fill: CITIZEN[1], blink: 5.1, delay: 1.7 })}<g transform="translate(170 40)"><g class="qz-bob">${folderShape(1.6)}</g></g><text x="112" y="148" data-qz-name="0">${nm(0)}</text><text x="228" y="148" data-qz-name="1">${nm(1)}</text></svg></div>`;
    return `<div class="scr qz"><div class="dec duo-names"><p class="dec-k">Quem escreveu isto? · a dois</p><h2>Quem joga?</h2>${stage}
      <p class="muted small">Um de cada vez, com o outro a olhar para o lado. Os nomes ficam neste ecrã e não são guardados.</p>${field(0)}${field(1)}
      <button class="btn primary wide" data-act="q-go">Abrir o caso</button><button class="link" data-act="q-again">Voltar</button></div></div>`;
  }
  function hud(): string {
    const total = Q.ev.length, pill = !duo() ? `<span class="qz-score" aria-live="polite"><b>${score(0)}</b> pts</span>` : `<span class="qz-score turn">${dot(Q.turn, 'sm')}<b>${nm(Q.turn)}</b></span>`;
    return `<div class="q-top qz-top"><b>Prova ${Math.min(Q.i + 1, total)} de ${total}</b>${S.dots(total, Q.i, Q.rev)}<span class="qz-hud">${pill}</span></div>`;
  }
  function pass(): string {
    const scene = `<svg class="duo-scene" viewBox="0 0 340 190" aria-hidden="true">${pontos({ cx: 96, cy: 88, r: 40, fill: CITIZEN[0], shut: true })}${pontos({ cx: 244, cy: 88, r: 40, fill: CITIZEN[1], mouth: 'grin', wave: true, blink: 4.6, delay: .8 })}<g transform="translate(134 98)"><g class="pp-hand">${folderShape(1.6)}</g></g></svg>`;
    return `<div class="scr qz"><div class="swp duo-pass qz-pass">${scene}<p class="dec-k">As mesmas ${Q.ev.length} provas</p><h2>Passa o telemóvel a ${nm(1)}</h2><p class="muted">${nm(0)} fecha os olhos. As respostas ficam escondidas até ao fim.</p><button class="btn primary" data-act="q-ready">Sou ${nm(1)}</button></div></div>`;
  }
  /** The back of the card: the real author (never before the answer), what became of the bill, how the groups voted, the official title and number. */
  function back(e: qz.Evidence): string {
    const l = e.law, g = Q.G[0][l.id], ok = g === e.who, pts = qz.roundPoints(ok, !!Q.sure[0][l.id]);
    const ra = ranAs(cellOf(e.who));
    return `<div class="fb qz-back" style="--c:${colorOf(e.who)}"><div class="fb-say"><p class="qz-say ${ok ? 'ok' : 'no'}"><b>${ok ? 'Acertaste.' : `Não foi ${esc(g ?? '')}.`}</b> ${pts > 0 ? `+${pts}` : pts < 0 ? `${pts}` : ''}${Q.sure[0][l.id] ? ' <small>com a certeza</small>' : ''}</p></div>
      <p class="qz-who">Escreveu-a <span class="qz-a" style="--c:${colorOf(e.who)}"><i></i><b>${esc(e.who)}</b></span> <span class="muted small">${esc(ctxOf(l, e.who))}${ra ? ` · concorreu como ${esc(ra)}` : ''}</span></p>
      <p><span class="dl-out o-${dos.outcomeOf(l)}">${outWord(l, false)}</span> <span class="small muted">· votada a ${dt(l.date)}</span></p>
      <details class="rule fb-more"><summary>Como votaram</summary>${votesLine(l)}<p class="qz-off">«${esc(l.title.trim())}» <span class="q-num">${esc(l.num)}</span></p>${srcOf(l)}</details></div>`;
  }
  const votesLine = (l: Law): string => {
    const g = (v: 'F' | 'A' | 'C') => S.PARTIES.filter(p => l.pos[p] === v);
    const row = (t: string, ps: string[]) => ps.length ? `<p class="qz-v"><span>${t}</span>${chips(ps)}</p>` : '';
    return row('A favor', g('F')) + row('Abstenção', g('A')) + row('Contra', g('C'));
  };
  /** The evidence card: its short text, never «Proposta de Lei» or the number before the answer (a Proposta is always the Government's). */
  function card(e: qz.Evidence): string {
    const l = e.law, text = S.cardLead(l);
    const head = text ? `<p class="q-plain">${esc(text)}</p><p class="q-by">${S.aiBy(l, text)}</p>${whatIsIt(l)}` : `<div class="q-head ld" aria-busy="true"><span class="q-skel"></span><span class="q-skel s"></span></div>`;
    const front = `<div class="q-theme">${S.themeLabel(l.theme)}</div>${head}<p class="q-date">Iniciativa legislativa · ${dt(l.date)}</p>`;
    return S.cardShell(front, '', { rev: Q.rev, justRev: Q.justRev, back: Q.rev ? back(e) : '', last: Q.i + 1 >= Q.ev.length });
  }
  function play(): string {
    if (Q.step === 'pass') return pass();
    const e = ev(), l = e.law, last = Q.i + 1 >= Q.ev.length, pi = Q.turn;
    const out = !Q.rev ? qz.eliminated(l, Q.suspects, e.who) : [];
    const clue = out.length ? `<p class="clue"><span class="clue-k">Pista</span><span>${out.length === 1 ? `<b>${esc(out[0])}</b> votou contra: não pode ser o autor.` : `<b>${out.map(esc).join(' e ')}</b> votaram contra: não podem ser o autor.`}</span></p>` : '';
    const wantBtn = (w: boolean) => `<button type="button" class="btn ${Q.cur.want === w ? 'on' : ''}" data-act="cq-want" data-arg="${w ? 'y' : 'n'}" aria-pressed="${Q.cur.want === w}">${w ? 'Queria' : 'Não queria'}</button>`;
    const sure = !duo() && Q.cur.guess === null ? `<button type="button" class="joker" data-act="cq-sure" aria-pressed="${Q.armed}" ${!Q.armed && surest(0) >= qz.SURES ? 'disabled' : ''}>Tenho a certeza (×2) <small>${Q.armed ? `errar tira ${qz.SURE_LOSS}` : `${qz.SURES - surest(0)} de ${qz.SURES}`}</small></button>` : '';
    if (Q.rev) {
      const next = `<button class="btn primary wide" data-act="cq-next">${last ? (qz.closingOf(logOf(0), Q.suspects).wanted ? 'Acusar um suspeito' : 'Fechar o caso') : 'Próxima prova'}</button>`;
      return `<div class="scr qz cq swp">${hud()}${card(e)}${board({ pins: !duo(), pi, hl: e.who })}<div class="cq-go">${next}</div>${ruleBox(RULE_Q)}</div>`;
    }
    const ask = `<h2 class="cg-h cq-ask">${duo() ? `${nm(pi)}: ` : ''}Quem escreveu? E querias que passasse?</h2>${Q.i === 0 ? '<p class="cg-hint">Acertar o autor dá pontos. «Queria» não dá pontos: no fim mostra quem escreve o que tu queres.</p>' : ''}`;
    return `<div class="scr qz cq swp">${hud()}${card(e)}${ask}
      ${board({ pins: !duo(), pi, tap: 'cq-guess', out })}
      <div class="cq-pinrow" role="group" aria-label="Querias que passasse?">${wantBtn(true)}${wantBtn(false)}</div>
      ${clue || sure ? `<div class="cq-tools">${clue}${sure}</div>` : ''}${ruleBox(RULE_Q)}</div>`;
  }
  function acusar(): string {
    const c = qz.closingOf(logOf(0), Q.suspects);
    return `<div class="scr qz cq"><div class="q-top qz-top"><b>A acusação</b><span class="qz-hud"><span class="qz-score"><b>${score(0)}</b> pts</span></span></div>
      <div class="cq-head"><p class="cg-k">Querias ${c.wanted} ${c.wanted === 1 ? 'proposta' : 'propostas'}</p><h2 class="cg-h">De quem querias mais propostas?</h2><p class="muted small">Conta a parte das propostas de cada um, não o número. Os números só aparecem depois de acusares. Toca no suspeito que acusas. Acertar vale ${qz.ACCUSE}.</p>${c.wanted >= Q.ev.length ? `<p class="note">Querias todas as propostas: qualquer acusação entre ${chips(Q.suspects)} está certa.</p>` : ''}</div>
      ${board({ pins: false, pi: 0, tap: 'cq-accuse', final: true })}</div>`;
  }
  function quick(): string {
    const t = Q.trios[Q.qi], done = Q.qrev, last = Q.qi + 1 >= Q.trios.length, picked = Q.qpick[Q.qi];
    const opt = (l: Law, n: number) => {
      const right = owner(l) === t.target, cls = !done ? '' : right ? 'right' : l.id === picked ? 'wrong' : 'other', who = owner(l) ?? '';
      return `<article class="dl qz-fo ${cls}" style="--k:${n}"><span class="qz-fn">${String.fromCharCode(65 + n)}</span><p class="q-plain">${lead(l)}</p>
        ${done ? `<p class="qz-fa"><span class="qz-a" style="--c:${colorOf(who)}"><i></i><b>${esc(who)}</b></span> <span class="dl-out o-${dos.outcomeOf(l)}">${outWord(l)}</span>${l.id === picked ? ' <span class="qz-by">a tua escolha</span>' : ''}</p>` : `<button type="button" class="btn" data-act="cq-pick" data-arg="${esc(l.id)}">É esta</button>`}</article>`;
    };
    const okN = quickRight();
    return `<div class="scr qz cq"><div class="q-top qz-top"><b>Ronda ${Q.qi + 1} de ${Q.trios.length}</b>${S.dots(Q.trios.length, Q.qi, done)}<span class="qz-hud"><span class="qz-score"><b>${okN}</b> certas</span></span></div>
      <div class="qz-fh" style="--c:${colorOf(t.target)}">${face(t.target, 0, done ? 'up' : '')}<div><p class="dec-k">Rápido</p><h2 class="qz-fq">Qual destas três é do ${esc(t.target)}?</h2></div></div>
      <p class="muted small">Uma foi escrita por ${esc(S.GROUPS_OF(t.target).length > 1 ? `${t.target} (${S.GROUPS_OF(t.target).join(" e ")})` : nameOf(t.target))}. As outras duas, por outras candidaturas do caso.</p>
      <div class="qz-fin">${t.options.map(opt).join('')}</div>
      ${done ? `<button class="btn primary wide" data-act="cq-next">${last ? 'Fechar o caso' : 'Próxima ronda'}</button>` : ''}${ruleBox(RULE_Q)}</div>`;
  }

  /* ---------- The end ---------- */
  const rankFor = () => qz.rankOf(score(0), qz.maxBase(Q.ev.length, qz.closingOf(logOf(0), Q.suspects).wanted > 0));
  const mixesOf = (pi: Pi): { a: string; g: string; n: number }[] => {
    const m = new Map<string, number>();
    logOf(pi).forEach(x => { if (x.guess && x.guess !== x.who) m.set(`${x.who}|${x.guess}`, (m.get(`${x.who}|${x.guess}`) ?? 0) + 1); });
    return [...m].sort((x, y) => y[1] - x[1]).map(([k, n]) => { const [a, g] = k.split('|'); return { a, g, n }; });
  };
  const quickOk = (k: number): boolean => { const t = Q.trios[k], l = t?.options.find(x => x.id === Q.qpick[k]); return !!t && !!l && owner(l) === t.target; };
  const quickRight = (): number => Q.trios.filter((_, k) => quickOk(k)).length;
  const stampHtml = '<span class="qz-case cq-stamp">Caso fechado</span>';
  const closing = (pi: Pi, label = ''): { sentence: string; acc: string } => {
    const c = qz.closingOf(logOf(pi), Q.suspects), s = qz.sentenceOf(c, Q.ev.length), a = !duo() && Q.accused ? qz.accusationOf(c, Q.accused) : null;
    return { sentence: `${label}<h2 class="cq-sent">${esc(s.head)}${s.truth ? `<br><span>${esc(s.truth)}</span>` : ''}</h2>`, acc: a ? `<p class="cq-acc-line ${a.right ? 'ok' : 'no'}"><b>${a.right ? 'Acertaste.' : 'Quase.'}</b> ${esc(a.line)}${a.right ? ` +${qz.ACCUSE}` : ''}</p>` : '' };
  };
  function fimQuick(): string {
    const n = Q.trios.length, okN = quickRight(), r = qz.rankOf(okN * qz.BASE, n * qz.BASE);
    const rows = Q.trios.map((t, k) => { const w = t.options.find(l => owner(l) === t.target)!, ok = quickOk(k); return `<li class="qz-r" style="--c:${colorOf(t.target)}"><span class="qz-oks"><span class="qz-ok ${ok ? 'y' : 'n'}">${ok ? 'certo' : 'errado'}</span></span><span class="qz-t">${lead(w)}</span><span class="qz-m">${chips([t.target])} <span class="dl-out o-${dos.outcomeOf(w)}">${outWord(w)}</span></span></li>`; }).join('');
    return S.endScreen({ cls: 'cq-end', sentence: `${stampHtml}<h2 class="cq-sent">Acertaste ${okN} de ${n} autores.</h2><p class="muted">${esc(r.title)}. ${esc(r.line)}</p>`, picture: board({ pins: false, final: true }),
      why: `<p class="small">As propostas são as que cada candidatura escreveu e levou a votos; a AD junta as do PSD, do CDS-PP e do Governo. Só contagens: ${n} rondas não chegam para uma percentagem.</p>${verified()}`,
      buttons: endButtons(), more: `<ol class="qz-list">${rows}</ol>${S.notRec}${ruleBox(RULE_Q)}` });
  }
  const verified = (): string => `<p class="small muted cq-ver">Verificado a ${d8()}.</p>`;
  const endButtons = (): string => `<div class="endbtns"><button class="btn primary wide" data-act="q-share">Partilhar o jogo</button><button class="btn wide" data-act="home">Jogar outro jogo</button><button class="btn wide" data-act="q-again">Jogar outra vez</button></div>`;
  function fim(): string {
    if (Q.mode === 'rapido') return fimQuick();
    const rows = Q.ev.map(e => {
      const l = e.law, marks = players().map(pi => { const g = Q.G[pi][l.id], ok = g === e.who; return `<span class="qz-ok ${ok ? 'y' : 'n'}" title="${duo() ? nm(pi) + ': ' : ''}${ok ? 'acertou' : 'disse ' + esc(g ?? '')}">${duo() ? esc(mark(pi)) : ''}${ok ? 'certo' : 'errado'}</span>`; }).join('');
      const w = players().map(pi => Q.W[pi][l.id] === undefined ? '' : `${duo() ? `${nm(pi)}: ` : ''}${Q.W[pi][l.id] ? 'querias' : 'não querias'}`).filter(Boolean).join(' · ');
      return `<li class="qz-r" style="--c:${colorOf(e.who)}"><span class="qz-oks">${marks}</span><span class="qz-t">${lead(l)}</span><span class="qz-m">${chips([e.who])} <small>${esc(ctxOf(l, e.who))}</small> <span class="dl-out o-${dos.outcomeOf(l)}">${outWord(l)}</span>${w ? `<small>${esc(w)}</small>` : ''}<a class="src" href="${esc(l.link)}" target="_blank" rel="noopener">texto ↗</a></span></li>`;
    }).join('');
    const mixes = players().flatMap(pi => mixesOf(pi).slice(0, 3).map(m => `<li>${duo() ? `${dot(pi, 'sm')} <b>${nm(pi)}</b> achou` : 'Achaste'} que era ${S.chip(m.g)} e era ${S.chip(m.a)}${m.n > 1 ? ` (${m.n} vezes)` : ''}.</li>`)).join('');
    const rk = rankFor(), why = `<p class="small">Os suspeitos eram: ${Q.suspects.map(s => `${esc(s)}${S.GROUPS_OF(s).length > 1 ? ` (${S.GROUPS_OF(s).map(esc).join(' e ')})` : ''}`).join(', ')}. As propostas são as que cada candidatura escreveu e levou a votos; as do Governo contam para a AD, que o forma. Só contagens, nunca percentagens.</p>${verified()}`;
    let sentence: string, picture: string;
    if (!duo()) {
      const c = closing(0);
      sentence = `${stampHtml}${c.sentence}${c.acc}<p class="cq-second"><b>${score(0)} pontos</b> · ${esc(rk.title)} · acertaste ${qz.rightCount(logOf(0))} de ${Q.ev.length} autores</p><p class="muted small">${esc(rk.line)}</p>`;
      picture = board({ pins: true, pi: 0, final: true });
    } else {
      const a = qz.agreeOf(Q.ev.map(e => e.law.id), Q.W[0], Q.W[1]);
      const w = (pi: Pi) => `<div class="cq-pl">${dot(pi, 'sm')}<b>${nm(pi)}</b><span>acertou ${qz.rightCount(logOf(pi))} de ${Q.ev.length} autores</span></div>`;
      sentence = `${stampHtml}<h2 class="cq-sent">${a.both ? `Querem o mesmo? Em ${a.same} de ${a.both} propostas, sim.` : 'Não responderam às mesmas propostas.'}</h2><div class="cq-duo">${w(0)}${w(1)}</div>`;
      picture = (['0', '1'] as const).map(k => { const pi = Number(k) as Pi; return `<div class="cq-two"><p class="cq-bk2">${dot(pi, 'sm')} ${nm(pi)}</p>${closing(pi).sentence}${board({ pins: true, pi, final: true })}</div>`; }).join('');
    }
    const more = `${mixes ? `<h3 class="dos-t">Quem ${duo() ? 'confundiram' : 'confundiste'}</h3><ul class="qz-mix">${mixes}</ul>` : ''}<h3 class="dos-t">As ${Q.ev.length} propostas</h3><ol class="qz-list">${rows}</ol>
      <section class="qz-share"><img class="qz-img ${Q.img ? 'in' : ''}" alt="O cartão do caso, para partilhar" ${Q.img ? `src="${Q.img}"` : ''}><p class="small muted">O cartão que vai na partilha. Nunca diz o que querias.<br><button type="button" class="link" data-act="q-dl">Descarregar a imagem</button></p></section>${S.notRec}${ruleBox(RULE_Q)}`;
    return S.endScreen({ cls: 'cq-end', sentence, picture, why, buttons: endButtons(), more });
  }

  /* ---------- The share card ---------- */
  function paintPonto(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, fill: string, m: Mood): void {
    const k = r / 26, INK = '#1C2621', disc = (x: number, y: number, rr: number, c: string) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.fill(); };
    g.fillStyle = 'rgba(28,38,33,.12)'; g.beginPath(); g.ellipse(cx, cy + r, 22 * k, 3.7 * k, 0, 0, Math.PI * 2); g.fill();
    const hand = (x: number, y: number) => { disc(x, y, 6 * k, fill); disc(x, y, 6 * k, 'rgba(28,38,33,.18)'); };
    if (m === 'up') { hand(cx - 1.08 * r, cy - .62 * r); hand(cx + 1.08 * r, cy - .62 * r); } else if (m === 'low') { hand(cx - .78 * r, cy + .72 * r); hand(cx + .78 * r, cy + .72 * r); } else { hand(cx - 1.02 * r, cy + .38 * r); hand(cx + 1.02 * r, cy + .38 * r); }
    disc(cx, cy, r, fill); disc(cx - .38 * r, cy - .44 * r, .2 * r, 'rgba(255,255,255,.25)');
    for (const d of [-1, 1]) disc(cx + d * .56 * r, cy + .18 * r, 3.9 * k, 'rgba(240,143,127,.4)');
    const ey = cy - .1 * r;
    for (const d of [-1, 1]) { const x = cx + d * .3 * r; g.fillStyle = INK; g.beginPath(); g.ellipse(x, ey, 2.9 * k, 3.8 * k, 0, 0, Math.PI * 2); g.fill(); disc(x + .95 * k, ey - 1.3 * k, 1.05 * k, '#FFFFFF'); }
    const my = cy + .26 * r; g.strokeStyle = INK; g.fillStyle = INK; g.lineWidth = 2.1 * k; g.lineCap = 'round'; g.beginPath();
    if (m === 'up') { g.moveTo(cx - 5.8 * k, my - 1.2 * k); g.quadraticCurveTo(cx, my + 8.2 * k, cx + 5.8 * k, my - 1.2 * k); g.closePath(); g.fill(); }
    else if (m === 'low') { g.moveTo(cx - 4 * k, my + 2.6 * k); g.quadraticCurveTo(cx, my - 1.2 * k, cx + 4 * k, my + 2.6 * k); g.stroke(); }
    else { g.moveTo(cx - 4.7 * k, my - .6 * k); g.quadraticCurveTo(cx, my + 3.9 * k, cx + 4.7 * k, my - .6 * k); g.stroke(); }
  }
  /** 1080 × 1350, the seat card's family with the rust stamp. Solo: title, points, one mix-up. A dois: both players and how many proposals they want alike. Never what anyone wanted. */
  function drawCard(): HTMLCanvasElement {
    const W = 1080, H = 1350, X = 96, BG = '#FFF7DD', INK = '#1C2621', MUTED = '#56625B', GREEN = '#046A38', RUST = '#9A4B2B';
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d')!, FONT = `'Schibsted Grotesk', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`;
    const font = (w: number, px: number) => { g.font = `${w} ${px}px ${FONT}`; };
    const fit = (t: string, w: number, px: number, max: number) => { font(w, px); while (g.measureText(t).width > max && px > 30) { px -= 4; font(w, px); } };
    const text = (t: string, x: number, y: number, color: string, align: CanvasTextAlign = 'left') => { g.fillStyle = color; g.textAlign = align; g.fillText(t, x, y); g.textAlign = 'left'; };
    g.fillStyle = BG; g.fillRect(0, 0, W, H); g.textBaseline = 'alphabetic';
    font(700, 28); text('QUEM ESCREVEU ISTO? · VOTA TU, RELATOR.PT', X, 120, MUTED);
    g.save(); g.translate(W - 230, 250); g.rotate(-0.12); g.strokeStyle = RUST; g.lineWidth = 8; g.strokeRect(-170, -58, 340, 116); font(900, 50); text('FECHADO', 0, 18, RUST, 'center'); g.restore();
    let y = 300;
    if (Q.mode === 'rapido') {
      const n = Q.trios.length, okN = quickRight();
      font(700, 32); text('RÁPIDO', X, y - 60, MUTED); font(800, 180); text(String(okN), X, y + 250, GREEN); const pw = g.measureText(String(okN)).width; font(600, 54); text(`de ${n} autores`, X + pw + 24, y + 250, GREEN);
    } else if (!duo()) {
      const rk = rankFor();
      font(700, 32); text('O MEU TÍTULO', X, y - 60, MUTED); fit(rk.title, 800, 92, W - 2 * X - 330); text(rk.title, X, y + 30, INK);
      font(800, 180); text(String(score(0)), X, y + 250, GREEN); const pw = g.measureText(String(score(0))).width; font(600, 54); text('pontos', X + pw + 24, y + 250, GREEN);
      font(500, 40); text(`Acertei ${qz.rightCount(logOf(0))} de ${Q.ev.length} autores`, X, y + 330, INK);
      const mx = mixesOf(0)[0];
      if (mx) {
        font(700, 32); text('CONFUNDI', X, y + 450, MUTED);
        const yy = y + 540; paintPonto(g, X + 46, yy - 14, 40, colorOf(mx.g), 'low'); font(800, 52); text(mx.g, X + 112, yy, INK);
        let x = X + 112 + g.measureText(mx.g).width + 28; font(500, 44); text('com', x, yy, MUTED); x += g.measureText('com').width + 70;
        paintPonto(g, x, yy - 14, 40, colorOf(mx.a), ''); font(800, 52); text(mx.a, x + 66, yy, INK);
      }
    } else {
      const a = qz.agreeOf(Q.ev.map(e => e.law.id), Q.W[0], Q.W[1]);
      font(700, 32); text('A DOIS', X, y - 60, MUTED);
      ([0, 1] as Pi[]).forEach(pi => { const cx = pi === 0 ? 300 : 780; paintPonto(g, cx, y + 200, 76, CITIZEN[pi], ''); fit(plainName(pi), 700, 46, 400); text(plainName(pi), cx, y + 350, INK, 'center'); font(800, 110); text(String(qz.rightCount(logOf(pi))), cx, y + 480, GREEN, 'center'); font(500, 32); text(`de ${Q.ev.length} autores`, cx, y + 530, MUTED, 'center'); });
      if (a.both) { font(700, 40); text(`Querem o mesmo em ${a.same} de ${a.both} propostas`, W / 2, y + 640, INK, 'center'); }
    }
    const sw = (W - 2 * X) / Math.max(1, Q.suspects.length);
    font(700, 28); text('OS SUSPEITOS DESTE CASO', X, 1040, MUTED);
    Q.suspects.forEach((p, k) => { const cx = X + sw * (k + .5); paintPonto(g, cx, 1110, 36, colorOf(p), ''); font(800, 34); text(p, cx, 1190, INK, 'center'); });
    font(400, 30); text('Propostas reais, escritas e levadas a votos no Parlamento.', X, 1262, MUTED);
    font(700, 34); text('relator.pt/vota-tu', W - X, 1310, GREEN, 'right');
    return c;
  }
  let cardPng: Blob | null = null;
  async function prepCard(): Promise<void> {
    const no = gameNo; cardPng = null;
    try { await document.fonts.load(`700 48px "Schibsted Grotesk"`); } catch { /* the fallback font is fine */ }
    if (no !== gameNo || Q.step !== 'fim') return;
    try {
      const c = drawCard(); Q.img = c.toDataURL('image/png');
      const img = S.scr.querySelector<HTMLImageElement>('.qz-img'); if (img) { img.src = Q.img; img.classList.add('in'); }
      c.toBlob(b => { if (no === gameNo) cardPng = b; }, 'image/png');
    } catch { Q.img = ''; }
  }
  const cardBlob = (): Promise<Blob | null> => cardPng ? Promise.resolve(cardPng) : new Promise(res => drawCard().toBlob(b => res(b), 'image/png'));
  function shareText(): string {
    if (Q.mode === 'rapido') return `Quem escreveu isto? · rápido · acertei ${quickRight()} de ${Q.trios.length} autores. Descobre quem escreve o quê:`;
    if (duo()) { const a = qz.agreeOf(Q.ev.map(e => e.law.id), Q.W[0], Q.W[1]); return `Quem escreveu isto? A dois · ${plainName(0)} e ${plainName(1)} querem o mesmo em ${a.same} de ${a.both} propostas. Descobre quem escreve o quê:`; }
    const rk = rankFor(), mx = mixesOf(0)[0];
    return `Quem escreveu isto? · ${rk.title} · ${score(0)} pontos · acertei ${qz.rightCount(logOf(0))} de ${Q.ev.length} autores${mx ? ` · confundi ${mx.a} com ${mx.g}` : ''}. Descobre quem escreve o quê:`;
  }
  async function share(): Promise<void> {
    const url = `${location.origin}/vota-tu?jogo=quem`, text = shareText();
    const toastFor = (t: string) => { S.ui.toast = t; render(false); S.later(() => { S.ui.toast = ''; S.scr.querySelector('.toast')?.remove(); }, 3200); };
    const copy = async () => { try { await navigator.clipboard.writeText(`${text} ${url}`); toastFor('Copiado: o teu caso e a ligação.'); } catch { toastFor('Não deu para partilhar. Descarrega a imagem.'); } };
    try {
      const blob = cardPng ?? await cardBlob(), file = blob ? new File([blob], 'caso-aberto.png', { type: 'image/png' }) : null;
      if (file && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'Quem escreveu isto? · Relator.pt', text: `${text} ${url}` }); return; }
      if (typeof navigator.share === 'function') { await navigator.share({ title: 'Quem escreveu isto? · Relator.pt', text, url }); return; }
      await copy();
    } catch (e) { if ((e as DOMException)?.name !== 'AbortError') await copy(); }
  }
  function download(): void {
    void cardBlob().then(b => { if (!b) return; const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'caso-aberto.png'; document.body.appendChild(a); a.click(); a.remove(); S.later(() => URL.revokeObjectURL(a.href), 1000); });
  }

  /* ---------- Effects (all skipped with prefers-reduced-motion) ---------- */
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  function burst(colors: string[]): void {
    if (still()) return;
    const host = S.scr.querySelector<HTMLElement>('.qz'); if (!host) return;
    const b = document.createElement('div'); b.className = 'qz-burst'; b.setAttribute('aria-hidden', 'true');
    for (let k = 0; k < 30; k++) { const i = document.createElement('i'), a = Math.random() * Math.PI * 2, dd = 120 + Math.random() * 200; i.style.cssText = `--x:${Math.cos(a) * dd}px;--y:${Math.sin(a) * dd - 120}px;--r:${Math.round(Math.random() * 720 - 360)}deg;--c:${colors[k % colors.length]};--t:${(.7 + Math.random() * .6).toFixed(2)}s`; b.appendChild(i); }
    host.appendChild(b); S.later(() => b.remove(), 1500);
  }

  /** Both halves of the answer are in: log it. Alone: the card flips and the bill is pinned in its author's column. In A dois: straight to the next bill, nothing revealed. */
  function complete(): void {
    const e = ev(), id = e.law.id, pi = Q.turn;
    if (Q.cur.want === null || Q.cur.guess === null) return;
    Q.W[pi][id] = Q.cur.want; Q.G[pi][id] = Q.cur.guess; if (!duo() && Q.armed) Q.sure[0][id] = true;
    Q.cur = { want: null, guess: null }; Q.armed = false;
    if (duo()) { nextCard(); return; }
    Q.rev = true; Q.justRev = true; Q.pinned = id; Q.fx = Q.G[0][id] === e.who ? 'win' : 'lose';
  }
  function nextCard(): void {
    Q.rev = false; Q.justRev = false; Q.pinned = ''; Q.i++;
    if (Q.i < Q.ev.length) return;
    if (duo()) {
      if (Q.turn === 0) { Q.turn = 1; Q.i = 0; Q.step = 'pass'; return; }
      Q.step = 'fim'; Q.fx = 'win'; gameNo++; S.track('finish:quem-duo'); return;
    }
    if (qz.closingOf(logOf(0), Q.suspects).wanted > 0) Q.step = 'acusar';
    else { Q.step = 'fim'; Q.fx = 'win'; gameNo++; S.track('finish:quem'); }
  }

  return {
    view(): string {
      resume();
      if (Q.step !== 'fim') S.sigArm('quem');
      const step = Q.step === 'capa' ? 'Escolhe o tema' : Q.step === 'nomes' ? 'A dois' : Q.step === 'play' || Q.step === 'pass' ? `Prova ${Math.min(Q.i + 1, Q.ev.length)} de ${Q.ev.length}` : Q.step === 'acusar' ? 'A acusação' : Q.step === 'quick' ? `Ronda ${Q.qi + 1}` : 'O teu caso';
      const body = Q.step === 'capa' ? capa() : Q.step === 'nomes' ? nomes() : Q.step === 'play' || Q.step === 'pass' ? play() : Q.step === 'acusar' ? acusar() : Q.step === 'quick' ? quick() : `<div class="scr qz cq">${S.sig('quem', 'sig-qa', '<span class="sig-fd"><span class="sig-fd-lid"></span><span class="sig-st">Caso fechado</span></span>')}${fim()}</div>`;
      return bar('Quem escreveu isto?', step) + body + toast();
    },
    act(a: string, arg: Arg): void {
      const before = `${Q.step}${Q.qi}${Q.i}`;
      switch (a) {
        case 'q-n1': case 'q-n2': {
          const pi: Pi = a === 'q-n1' ? 0 : 1; Q.names[pi] = String(arg ?? '').slice(0, 12);
          S.scr.querySelectorAll<SVGTextElement>('[data-qz-name]').forEach(t => { t.textContent = plainName(Number(t.dataset['qzName']) as Pi); });
          S.scr.querySelectorAll<HTMLElement>('[data-qz-dot]').forEach(d => { d.textContent = mark(Number(d.dataset['qzDot']) as Pi); });
          return;
        }
        case 'cq-mode': Q.mode = arg === 'rapido' ? 'rapido' : arg === 'duo' ? 'duo' : 'caso'; break;
        case 'field': case 'field-all': if (Q.step === 'capa' && S.fieldAct(a, arg)) byCache.clear(); break;
        case 'cq-theme': { const key = arg === '*' ? null : String(arg); if (duo()) { pendingTheme = key; Q.step = 'nomes'; } else start(key); break; }
        case 'q-go': start(pendingTheme); break;
        case 'cq-want': if (Q.step === 'play' && !Q.rev) { Q.cur.want = arg === 'y'; complete(); } else return; break;
        case 'cq-guess': if (Q.step === 'play' && !Q.rev) { Q.cur.guess = String(arg); complete(); } else return; break;
        case 'cq-sure': if (Q.step === 'play' && !Q.rev && !duo() && (Q.armed || surest(0) < qz.SURES)) Q.armed = !Q.armed; break;
        case 'q-ready': if (Q.step === 'pass') Q.step = 'play'; break;
        case 'cq-next': if (Q.step === 'quick') { Q.qrev = false; Q.qi++; if (Q.qi >= Q.trios.length) { Q.step = 'fim'; Q.fx = 'win'; gameNo++; S.track('finish:quem-rapido'); } } else nextCard(); break;
        case 'cq-pick': if (Q.step === 'quick' && !Q.qrev) { const id = String(arg); Q.qpick[Q.qi] = id; Q.qrev = true; Q.fx = quickOk(Q.qi) ? 'win' : 'lose'; } break;
        case 'cq-accuse': if (Q.step === 'acusar') { Q.accused = String(arg); Q.step = 'fim'; Q.fx = 'win'; gameNo++; S.track('finish:quem'); } break;
        case 'q-share': S.track('share:quem'); void share(); return;
        case 'q-dl': download(); return;
        case 'q-again': case 'restart': Q = fresh(Q); break;
      }
      save();
      render(before !== `${Q.step}${Q.qi}${Q.i}`);
    },
    after(): void {
      const fx = Q.fx; Q.fx = '';
      if (Q.step === 'fim') { if (!Q.img) void prepCard(); if (fx) burst(['#046A38', '#8FB9A1', '#1C2621']); return; }
      if (Q.step === 'quick') { S.loadPlain(Q.trios[Q.qi].options, () => { if (Q.step === 'quick') render(false); }); return; }
      if (Q.step !== 'play') return;
      S.loadPlain([ev().law, Q.ev[Q.i + 1]?.law], () => { if (Q.step === 'play' && !Q.rev) render(false); });
      if (fx === 'win') { const c = colorOf(ev().who); S.later(() => burst([c, '#046A38']), still() ? 0 : 380); }
      void S.flipIn(Q);
    }
  };
}
