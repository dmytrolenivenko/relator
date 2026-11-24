import { HttpClient } from '@angular/common/http';
import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, of, take } from 'rxjs';
import { ResumosService } from '../../core/data/resumos.service';
import { VotesService } from '../../core/data/votes.service';
import { VotesFile } from '../../core/models/vote.models';
import { InfoComponent } from '../../core/ui/info.component';
import { partyColor } from '../../core/site/party-colors';
import { pageTitle } from '../../core/site/page-title';
import { THEME_SUBS, committeeCode } from '../../core/site/themes';
import { PickComponent, PickOption } from '../../shared/pick.component';
import { RawAct, isBudget } from '../vota-tu/ideias/ideias-scoring';
import { pontos } from '../vota-tu/pontos';
import {
  BillLite, Entry, HEAT_DAYS, HotRow, OTHER, RULE_ASSUNTOS, RULE_CALOR, RULE_CONTA, RULE_DEFENDEM, TALLY_MIN, TOP_SUBJECTS, Topic, TopicRow, VOTE_LABEL,
  billsByTopic, drawOrder, duel, euActs, heatBoard, leadOf, measuresOf, mergeHot, parseChosen, parsePicked, posOf, search,
  sortDebate, subjectBills, tallyAnswers, topicRows, topicsIn, voteGroups, voteMatch
} from './defendem';

/** A law as the page shows it: number, title, date, its stamp, the EU acts it names, and the parties in three piles. */
interface BillView { id: string; iniId: string; number: string; title: string; date: string; result: string; fate: 'aprovada' | 'rejeitada' | 'curso'; eu: ReturnType<typeof euActs>; groups: { k: 'F' | 'A' | 'C'; label: string; parties: string[] }[] }
interface PartyRow { code: string; name: string; short: string; title: string; url: string; pages: number; n: number }
interface ThemeRow { key: string; label: string; topics: Topic[] }
interface Dataset { parties: PartyRow[]; themes: ThemeRow[]; hot?: HotRow[]; entries: Entry[] }
type Pos = 'F' | 'A' | 'C' | null;

/** How many quotes a search shows before «ver mais». */
const SEARCH_SHOWN = 24;
/** Laws shown before «ver todas»; topics of a face-off before «todos os assuntos». */
const BILLS_SHOWN = 3, DUEL_TOPICS = 6;
/** Topic chips shown before «mais assuntos». */
const CHIPS = 6;
/** Where the reader's «Concordo / Não» answers live: this browser tab only. */
const ANS_KEY = 'relator.defendem.concordo';
/** The grey of a party that does not write on the topic (the explainer's citizen grey, never a party colour). */
const SILENT_FILL = '#D6D0C6';

/**
 * «O que defendem os partidos», in the Vota tu grammar (docs/design.md, «O que defendem», 24 Nov 2026): faces, cards, stamps, one thing at a time.
 * The data is the nine 2025 programmes, word for word with the page (tools/programas/defendem-data.mjs).
 * Without ?tema: the cast (every party's face) and the themes as cards, hottest first (laws that came into Parliament in 180 days).
 * With ?tema: a stage. The topics as chips (?topico); the cast in a row, coloured when the programme writes on the topic, grey when it is silent;
 *   one speech card per party, ‹ 1 de N › through its other quotes; then «E no Parlamento?», each law a card with its stamp and the faces in
 *   three piles. Tapping one face (?quem=X) reads only that party; tapping a second (?quem=X,Y) turns the stage into «Frente a frente».
 * ?p limits the cast (the Percurso links here with its finalists); ?q searches every programme. Old links (?vista=partido&partido=&com=) still land.
 */
@Component({
  selector: 'vp-defendem',
  standalone: true,
  imports: [RouterLink, NgTemplateOutlet, PickComponent, InfoComponent],
  templateUrl: './defendem.component.html',
  styleUrl: './defendem.component.css'
})
export class DefendemComponent {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly san = inject(DomSanitizer);
  private readonly qp = toSignal(this.route.queryParamMap);
  private readonly http = inject(HttpClient);
  private readonly votesSvc = inject(VotesService);
  private readonly resumos = inject(ResumosService);
  readonly data = toSignal(this.http.get<Dataset>('programas/defendem.json').pipe(catchError(() => of(null))), { initialValue: undefined });
  private readonly atos = toSignal(this.http.get<{ acts: RawAct[] }>('data/ideias-atos.json').pipe(catchError(() => of(null))), { initialValue: undefined });
  /** The votes file is shared with the rest of the site (cached by VotesService); fetched once the programmes are in. */
  readonly votesFile = signal<VotesFile | null | undefined>(undefined);

  readonly ruleDefendem = RULE_DEFENDEM;
  readonly ruleAssuntos = RULE_ASSUNTOS;
  readonly ruleCalor = RULE_CALOR;
  readonly ruleConta = RULE_CONTA;
  readonly tallyMin = TALLY_MIN;
  /** «35 leis novas em 6 meses». */
  readonly heatMonths = Math.round(HEAT_DAYS / 30);
  readonly heatDays = HEAT_DAYS;
  readonly topSubjects = TOP_SUBJECTS;
  readonly billsShown = BILLS_SHOWN;
  readonly searchShown = SEARCH_SHOWN;
  readonly lead = leadOf;
  private readonly seed = Math.floor(Math.random() * 1e9);
  /** Everything opened in place, by key (a quote read in full, a list shown whole). */
  readonly open = signal<ReadonlySet<string>>(new Set());
  readonly boardOpen = signal(false);
  readonly moreResults = signal(false);
  /** Which quote a speech card shows, by `topic|party`. */
  private readonly at = signal<Readonly<Record<string, number>>>({});
  private readonly faces = new Map<string, SafeHtml>();

  /* ---------- address ---------- */
  readonly order = computed(() => drawOrder(this.data()?.parties ?? [], this.seed));
  readonly codes = computed(() => this.order().map(p => p.code));
  readonly q = computed(() => this.qp()?.get('q') ?? '');
  /** The cast: `?p=PS,AD` (or the old `?a=&b=`), else all, in this visit's order. */
  readonly chosen = computed(() => {
    const q = this.qp(), all = this.codes();
    const old = [q?.get('a'), q?.get('b')].filter((x): x is string => !!x).join(',');
    return parseChosen(q?.get('p') ?? old, all, all).sort((a, b) => all.indexOf(a) - all.indexOf(b));
  });
  readonly allChosen = computed(() => this.chosen().length === this.codes().length);
  /** The faces tapped: none, one (only that party) or two (Frente a frente). `?quem=X,Y`, or the old `?partido=X&com=Y`. */
  readonly picked = computed(() => {
    const q = this.qp();
    const raw = q?.get('quem') ?? [q?.get('partido'), q?.get('com')].filter(Boolean).join(',');
    return parsePicked(raw, this.chosen());
  });
  readonly one = computed(() => (this.picked().length === 1 ? this.picked()[0] : null));

  /* ---------- themes ---------- */
  private readonly themeOfCommittee = (c: string | null): string | null => THEME_SUBS.find(s => s.committees.includes(committeeCode(c) ?? ''))?.key ?? null;
  private readonly hotRows = computed(() => this.data()?.hot ?? []);
  readonly entriesAll = computed(() => { const d = this.data(); return d ? mergeHot(d.entries, this.hotRows()) : []; });
  readonly allThemes = computed<ThemeRow[]>(() => { const d = this.data(); return d ? [...d.themes, ...this.hotRows().map(h => ({ key: h.key, label: h.label, topics: h.topics }))] : []; });
  /** Every theme with its heat (laws in Parliament in HEAT_DAYS days), hottest first; heat unknown until the bills load, never invented. */
  readonly board = computed(() => {
    const d = this.data(); if (!d) return [];
    const acts = this.atos()?.acts.filter(a => !isBudget(a.title)).map(a => ({ title: a.title, date: a.date, committee: a.committee })) ?? null;
    return heatBoard(d.themes, this.hotRows(), this.entriesAll(), acts, this.themeOfCommittee, new Date());
  });
  /** The theme cards: the top ones, or all; each with a peek at its first three topics (the order of the stage's chips). */
  readonly tiles = computed(() => this.board().filter((_, i) => this.boardOpen() || i < TOP_SUBJECTS).map(s => {
    const t = this.allThemes().find(x => x.key === s.key);
    const peek = t ? sortDebate(topicRows(this.entriesAll(), t.key, t.topics, this.chosen())).filter(r => !r.id.endsWith('.' + OTHER)).slice(0, 3).map(r => r.label).join(' · ') : '';
    return { ...s, peek };
  }));
  readonly theme = computed<ThemeRow | undefined>(() => { const k = this.qp()?.get('tema'); return this.allThemes().find(t => t.key === k); });
  readonly themeOptions = computed<PickOption[]>(() => this.board().map(s => ({ key: s.key, label: s.label, count: s.recent })));
  readonly themeTotal = computed(() => { const t = this.theme(); return t ? this.entriesAll().filter(e => e.t.includes(t.key) && this.chosen().includes(e.p)).length : 0; });

  /* ---------- the stage ---------- */
  readonly debateRows = computed(() => { const t = this.theme(); return t ? sortDebate(topicRows(this.entriesAll(), t.key, t.topics, this.chosen())) : []; });
  /** The topic on the stage: the one chosen (?topico). None chosen = the stage asks first («O que te preocupa?»), except in Frente a frente, which walks every topic. */
  readonly topic = computed<TopicRow | undefined>(() => { const rs = this.debateRows(), k = this.qp()?.get('topico'); return rs.find(r => r.id === k) ?? (this.picked().length === 2 ? rs[0] : undefined); });
  readonly asking = computed(() => !!this.theme() && !this.topic());
  /** The topic chips: the first CHIPS (and the chosen one), or all once opened. */
  readonly chipRows = computed(() => { const rs = this.debateRows(), on = this.topic()?.id; return this.isOpen('chips') ? rs : rs.filter((r, i) => i < CHIPS || r.id === on); });
  /** The cast on the stage: every chosen party, how many quotes it has on the topic, and whether it was tapped. */
  readonly cast = computed(() => { const r = this.topic(); return this.chosen().map(c => ({ c, n: r?.counts[c] ?? 0, on: this.picked().includes(c) })); });
  /** The speech cards: one per party that writes on the topic, each on its current quote; with one party tapped, every quote of it. */
  readonly cards = computed(() => {
    const r = this.topic(), only = this.one(), at = this.at(); if (!r) return [];
    if (only) return (r.quotes[only] ?? []).map((m, i, all) => ({ key: r.id + '|' + only + '|' + i, c: only, m, i, n: all.length, step: false }));
    return r.holders.map(c => { const qs = r.quotes[c], k = r.id + '|' + c, i = Math.min(at[k] ?? 0, qs.length - 1); return { key: r.id + '|' + c, c, m: qs[i], i, n: qs.length, step: true }; });
  });
  readonly silent = computed(() => this.cast().filter(x => !x.n).map(x => x.c));

  /* ---------- votes ---------- */
  private readonly subjectLaws = computed<BillLite[]>(() => {
    const f = this.votesFile(), t = this.theme(); if (!f || !t) return [];
    const hot = this.hotRows().find(h => h.key === t.key);
    const lite: BillLite[] = f.votes.filter(v => v.kind === 'lei').map(v => ({
      id: v.id, iniId: v.iniId, number: v.number, title: v.title.value, authors: v.authors.names, result: (v.finalResult ?? v.result)?.value ?? null,
      date: v.dates.finalGlobal ?? v.dates.generalidade ?? v.dates.entrada, committee: v.theme?.name ?? null, positions: v.vote.positions
    }));
    return subjectBills(lite, { key: t.key, hot: !!hot, acts: hot?.acts, actsNot: hot?.actsNot }, this.themeOfCommittee);
  });
  /** How many voted laws a topic has (its own by title words; null until the votes load). */
  lawCount = (id: string): number | null => (this.votesFile() ? (this.lawsByTopic()[id] ?? []).length : null);
  private readonly lawsByTopic = computed(() => { const t = this.theme(); return t ? billsByTopic(this.subjectLaws(), t.topics, t.key) : {}; });
  private billView(b: BillLite): BillView {
    const r = b.result ?? '';
    return {
      id: b.id, iniId: b.iniId ?? '', number: b.number, title: b.title, date: b.date ? dateLabel(b.date) : '', result: r, eu: euActs(b.title),
      fate: /^Aprov/.test(r) ? 'aprovada' : /^Rejeit/.test(r) ? 'rejeitada' : 'curso',
      groups: voteGroups(b.positions, this.chosen()).map(g => ({ k: g.k, label: VOTE_LABEL[g.k], parties: g.parties }))
    };
  }
  /** The laws of the topic, or of the whole theme when none of its titles has the topic's words. */
  private readonly topicBills = computed(() => {
    const r = this.topic(); if (!r) return { bills: [] as BillLite[], ofTopic: false };
    const mine = this.lawsByTopic()[r.id] ?? [];
    return { bills: mine.length ? mine : this.subjectLaws(), ofTopic: !!mine.length };
  });
  readonly topicLaws = computed(() => { const t = this.topicBills(); return { list: t.bills.map(b => this.billView(b)), ofTopic: t.ofTopic }; });

  /* ---------- Frente a frente: two faces tapped ---------- */
  readonly duel = computed(() => {
    const t = this.theme(), p = this.picked(); if (!t || p.length !== 2) return null;
    const [a, b] = p, rows = topicRows(this.entriesAll(), t.key, t.topics, [a, b]), d = duel(rows, a, b), at = this.at();
    // A sentence shows once: under a later subject a party starts on its first sentence not shown above (a quote can sit in two subjects).
    const shown = new Set<string>();
    const side = (r: TopicRow, c: string) => {
      const qs = r.quotes[c]; if (!qs) return null;
      const k = r.id + '|' + c, first = Math.max(0, qs.findIndex(q => !shown.has(q.i)));
      const i = Math.min(at[k] ?? first, qs.length - 1); shown.add(qs[i].i);
      return { k, i, n: qs.length, m: qs[i] };
    };
    // The subject chosen on the chips comes first; the rest keep the duel's order.
    const cur = this.topic()?.id, ordered = [...d.rows.filter(r => r.id === cur), ...d.rows.filter(r => r.id !== cur)];
    const all = this.isOpen('duel:topics');
    return {
      a, b, na: measuresOf(this.entriesAll(), a, t.key).length, nb: measuresOf(this.entriesAll(), b, t.key).length, both: d.both,
      topics: t.topics.length, more: Math.max(0, ordered.length - DUEL_TOPICS),
      rows: (all ? ordered : ordered.slice(0, DUEL_TOPICS)).map(r => ({ id: r.id, label: r.label, a: side(r, a), b: side(r, b) })),
      neither: d.neither.map(r => r.label)
    };
  });
  readonly duelVotes = computed(() => {
    const p = this.picked(); if (p.length !== 2) return null;
    const m = voteMatch(this.topicBills().bills, p[0], p[1]), all = this.isOpen('duel:votes');
    return { same: m.same, total: m.rows.length, rows: (all ? m.rows : m.rows.slice(0, BILLS_SHOWN + 1)).map(r => ({ a: r.a, b: r.b, same: r.same, v: this.billView(r.bill) })) };
  });
  step(k: string, d: number, n: number): void { this.at.update(a => ({ ...a, [k]: Math.max(0, Math.min(n - 1, (a[k] ?? 0) + d)) })); }

  /* ---------- «Concordo / Não» ---------- */
  /** The reader's answers by quote id (true = agrees). */
  readonly ans = signal<Readonly<Record<string, boolean>>>(loadAns());
  private readonly partyById = computed(() => new Map((this.data()?.entries ?? []).map(e => [e.i, e.p] as const)));
  readonly tally = computed(() => tallyAnswers(this.ans(), id => this.partyById().get(id), this.codes()));
  /**
   * A tap answers (the other button changes it; a second tap on the same one keeps it, so a quick double tap never erases). On a phone the
   * deck then slides on, once every sentence on the slide has an answer (a Frente a frente slide holds two).
   */
  answer(m: Entry, v: boolean, ev: Event): void {
    const had = this.ans()[m.i];
    if (had === v) return;
    this.ans.update(a => ({ ...a, [m.i]: v }));
    try { sessionStorage.setItem(ANS_KEY, JSON.stringify(this.ans())); } catch { /* storage blocked: the answers live for this page only */ }
    if (had !== undefined) return;
    const t = ev.target as HTMLElement | null, deck = t?.closest<HTMLElement>('.play');
    if (!deck || deck.scrollWidth <= deck.clientWidth + 4) return;
    const slides = Array.from(deck.children) as HTMLElement[], slide = slides.find(x => x.contains(t)), next = slide?.nextElementSibling as HTMLElement | null;
    if (slide && next) setTimeout(() => {
      if (slide.querySelectorAll('.yn').length === slide.querySelectorAll('.yn .on').length) deck.scrollTo({ left: next.offsetLeft - slides[0].offsetLeft, behavior: 'smooth' });
    }, 280);
  }
  clearAnswers(): void { this.ans.set({}); try { sessionStorage.removeItem(ANS_KEY); } catch { /* nothing to clear */ } }

  /* ---------- the phone deck: one card at a time ---------- */
  readonly deckAt = signal(0);
  onDeck(ev: Event): void {
    const el = ev.target as HTMLElement, first = el.firstElementChild as HTMLElement | null;
    if (first) this.deckAt.set(Math.round(el.scrollLeft / (first.offsetWidth + 10)));
  }
  deckGo(d: number): void {
    const el = document.querySelector<HTMLElement>('.stage .play'), cards = el ? Array.from(el.children) as HTMLElement[] : [];
    const i = Math.max(0, Math.min(cards.length - 1, this.deckAt() + d));
    if (el && cards[i]) el.scrollTo({ left: cards[i].offsetLeft - cards[0].offsetLeft, behavior: 'smooth' });
  }
  /** The party of the card in view on a phone, lit in the cast. */
  readonly nowParty = computed(() => (this.duel() ? null : this.cards()[this.deckAt()]?.c ?? null));

  /* ---------- plain titles of the laws (resumos.json plainTitle; the official title stays under it) ---------- */
  readonly plain = signal<Readonly<Record<string, string>>>({});
  private readonly asked = new Set<string>();
  private wantTitles(ids: readonly string[]): void {
    for (const id of ids) {
      if (!id || this.asked.has(id)) continue;
      this.asked.add(id);
      this.resumos.for$(id).pipe(take(1)).subscribe(f => {
        const it = f?.items[id], t = it && !it.failed?.length ? it.plainTitle?.trim() : '';
        if (t) this.plain.update(p => ({ ...p, [id]: t }));
      });
    }
  }

  /* ---------- search ---------- */
  readonly results = computed(() => {
    const d = this.data(); if (!d) return [];
    const rank = new Map(this.codes().map((c, i) => [c, i]));
    return search(d.entries, this.q()).sort((a, b) => rank.get(a.p)! - rank.get(b.p)! || a.g - b.g);
  });

  constructor() {
    pageTitle(() => this.theme()?.label ? `${this.theme()!.label} · O que defendem os partidos` : 'O que defendem os partidos');
    // The votes, once the programmes are in: the page reads first, the laws come in under it.
    effect(() => {
      if (!this.data() || this.votesFile() !== undefined) return;
      this.votesFile.set(null);
      this.votesSvc.file$.subscribe({ next: f => this.votesFile.set(f), error: () => this.votesFile.set(null) });
    }, { allowSignalWrites: true });
    // The plain titles of the laws on show, once each, from the small resumos shards.
    effect(() => {
      const ids = [...this.topicLaws().list.slice(0, this.isOpen('bills') ? undefined : BILLS_SHOWN), ...(this.duelVotes()?.rows.map(r => r.v) ?? [])].map(b => b.iniId);
      untracked(() => this.wantTitles(ids));
    }, { allowSignalWrites: true });
    // A new topic or a new pick starts the phone deck at its first card.
    effect(() => { this.topic(); this.picked(); untracked(() => { this.deckAt.set(0); try { document.querySelector('.stage .play')?.scrollTo({ left: 0 }); } catch { /* not in a browser */ } }); }, { allowSignalWrites: true });
  }

  /** A party's face (the explainer's «Pontos»), cached: our own SVG built from numbers and a fixed colour; grey when the party is silent. */
  face(code: string, r = 16, mood: 'smile' | 'grin' | 'open' = 'smile', grey = false): SafeHtml {
    const k = `${code}|${r}|${mood}|${grey}`;
    let f = this.faces.get(k);
    if (!f) {
      const w = Math.ceil(r * 2.7), h = Math.ceil(r * 2.25), i = Math.max(0, this.codes().indexOf(code));
      f = this.san.bypassSecurityTrustHtml(`<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">${pontos({ cx: w / 2, cy: r * 1.12, r, fill: grey ? SILENT_FILL : this.colorOf(code), mouth: mood, blink: 3.4 + (i % 5) * .6, delay: (i * .41) % 2.5 })}</svg>`);
      this.faces.set(k, f);
    }
    return f;
  }
  nameOf = (c: string): string => this.data()?.parties.find(p => p.code === c)?.name ?? c;
  shortOf = (c: string): string => this.data()?.parties.find(p => p.code === c)?.short ?? c;
  colorOf = (c: string): string => partyColor(c);
  themeOf = (k: string): ThemeRow | undefined => this.allThemes().find(t => t.key === k);
  pdf = (c: string, page: number): string => `${this.data()?.parties.find(p => p.code === c)?.url ?? ''}#page=${page}`;
  /** «AD», «AD e PS», «AD, PAN e IL». */
  listOf = (cs: readonly string[]): string => { const n = cs.map(this.shortOf); return n.length < 2 ? n.join('') : n.slice(0, -1).join(', ') + ' e ' + n[n.length - 1]; };
  frases = (n: number): string => `${n} ${n === 1 ? 'frase' : 'frases'}`;
  posLabel = (k: Pos): string => (k ? VOTE_LABEL[k] : 'sem deputados');
  fateLabel = (f: BillView['fate']): string => ({ aprovada: 'Aprovada', rejeitada: 'Rejeitada', curso: 'Em curso' })[f];
  isOpen = (k: string): boolean => this.open().has(k);
  toggle(k: string): void { this.open.update(s => { const n = new Set(s); n.has(k) ? n.delete(k) : n.add(k); return n; }); }

  private go(params: Record<string, string | null>): void {
    this.router.navigate([], { relativeTo: this.route, queryParams: { vista: null, partido: null, com: null, a: null, b: null, ...params }, queryParamsHandling: 'merge', replaceUrl: true });
  }
  private top(): void { try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch { /* not in a browser */ } }
  /** A theme card: onto its stage, from the top. */
  setTheme(k: string): void { if (!k) return; this.open.set(new Set()); this.go({ tema: k, topico: null, q: null }); this.top(); }
  home(): void { this.go({ tema: null, topico: null, quem: null }); this.top(); }
  setTopic(id: string): void { this.go({ topico: id }); }
  /** A face: the first one tapped reads only that party, a second one turns the stage into Frente a frente (replacing the older second); tapped again, it steps out. */
  tap(c: string): void {
    const p = this.picked(), next = p.includes(c) ? p.filter(x => x !== c) : p.length < 2 ? [...p, c] : [p[0], c];
    this.go({ quem: next.join(',') || null });
  }
  allParties(): void { this.go({ p: null, quem: null }); }
  setQuery(v: string): void { this.moreResults.set(false); this.go({ q: v.trim() || null }); }
  /** A party in a search result: its stage on that quote's theme. */
  fromSearch(m: Entry): void { this.go({ tema: m.t[0], topico: topicsIn(m, m.t[0])[0] ?? m.t[0] + '.' + OTHER, quem: m.p, q: null }); this.top(); }
  /** From «O que te preocupa?»: the topic's cards, brought into view. */
  pickTopic(id: string): void { this.setTopic(id); setTimeout(() => { try { document.querySelector('.stage')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch { /* not in a browser */ } }, 80); }
}

/** The answers kept in this browser tab, or none. */
function loadAns(): Record<string, boolean> {
  try { const j = JSON.parse(sessionStorage.getItem(ANS_KEY) ?? '{}'); return j && typeof j === 'object' ? j : {}; } catch { return {}; }
}

/** «2026-07-17» → «17 jul 2026». */
function dateLabel(iso: string): string {
  const [y, m, d] = iso.split('-');
  return `${+d} ${['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'][+m - 1] ?? m} ${y}`;
}
