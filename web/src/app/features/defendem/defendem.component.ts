import { HttpClient } from '@angular/common/http';
import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, of, take } from 'rxjs';
import { PartiesService } from '../../core/data/parties.service';
import { ResumosService } from '../../core/data/resumos.service';
import { ExplicacoesService } from '../../core/data/explicacoes.service';
import { VotesService } from '../../core/data/votes.service';
import { VotesFile } from '../../core/models/vote.models';
import { InfoComponent } from '../../core/ui/info.component';
import { partyColor } from '../../core/site/party-colors';
import { pageTitle } from '../../core/site/page-title';
import { THEME_SUBS, committeeCode } from '../../core/site/themes';
import { RawAct, isBudget } from '../vota-tu/ideias/ideias-scoring';
import { nf } from '../../core/format';
import { pontos } from '../vota-tu/pontos';
import { VIDA, isAbout } from '../vota-tu/vida';
import { MoreComponent } from '../../shared/ui/more.component';
import { TabsComponent, VpTab } from '../../shared/ui/tabs.component';
import {
  BillLite, Entry, HEAT_DAYS, HotRow, OTHER, RULE_ASSUNTOS, RULE_CALOR, RULE_DEFENDEM, TALLY_MIN, TOP_SUBJECTS, Topic, TopicRow, VOTE_LABEL,
  billsByTopic, euActs, heatBoard, leadOf, mergeHot, moreIn, parseChosen, parsePicked, searchTiers, shownEntries,
  seatOrder, sortDebate, subjectBills, tallyAnswers, topicRows, topicRowsOf, topicsIn, voteGroups, voteMatch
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
const BILLS_SHOWN = 3;
/** Where the reader's «Concordo / Não» answers live: this browser tab only. */
const ANS_KEY = 'relator.defendem.concordo';
/** The grey of a party that does not write on the topic (the explainer's citizen grey, never a party colour). */
const SILENT_FILL = '#D6D0C6';

/**
 * «O que defendem os partidos», in the Vota tu grammar (docs/design.md, «O que defendem», 24 Nov 2026): faces, cards, stamps, one thing at a time.
 * The data is the nine 2025 programmes, word for word with the page (tools/programas/defendem-data.mjs).
 * Without ?tema: «O que queres mudar?», the games' switch: «A tua vida» (the eight life cards, ?tema=vida-<id>) or «Temas do Parlamento»
 *   (?temas=parlamento: the heat board, hottest first, laws that came into Parliament in 180 days).
 * With ?tema: a stage. The topic in a dropdown (?topico); «Com quem comparas?» (?p, 1 or more): one party reads all its sentences, two are
 *   «Frente a frente», three or more get one card each. Answering a card brings up that party's next sentence and its result (agreed with how
 *   many, and how it voted on the topic's laws); then «E como votaram?», one line per party, the law cards behind a button. No laws, no section.
 * ?q searches every programme. Old links (?vista=partido&partido=&com=, ?quem=) still land.
 */
@Component({
  selector: 'vp-defendem',
  standalone: true,
  imports: [MoreComponent, TabsComponent, RouterLink, NgTemplateOutlet, InfoComponent],
  templateUrl: './defendem.component.html',
  styleUrl: './defendem.component.css'
})
export class DefendemComponent {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly san = inject(DomSanitizer);
  protected readonly nf = nf;
  private readonly qp = toSignal(this.route.queryParamMap);
  private readonly http = inject(HttpClient);
  private readonly votesSvc = inject(VotesService);
  private readonly resumos = inject(ResumosService);
  /** Seats in Parliament now, by group: the party order, biggest first. */
  private readonly seats = toSignal(inject(PartiesService).file$.pipe(catchError(() => of(null))), { initialValue: undefined });
  readonly data = toSignal(this.http.get<Dataset>('programas/defendem.json').pipe(catchError(() => of(null))), { initialValue: undefined });
  private readonly atos = toSignal(this.http.get<{ acts: RawAct[] }>('data/ideias-atos.json').pipe(catchError(() => of(null))), { initialValue: undefined });
  /** The votes file is shared with the rest of the site (cached by VotesService); fetched once the programmes are in. */
  readonly votesFile = signal<VotesFile | null | undefined>(undefined);

  readonly ruleDefendem = RULE_DEFENDEM;
  readonly ruleAssuntos = RULE_ASSUNTOS;
  readonly ruleCalor = RULE_CALOR;
  readonly tallyMin = TALLY_MIN;
  /** «35 leis novas em 6 meses». */
  readonly heatMonths = Math.round(HEAT_DAYS / 30);
  readonly heatDays = HEAT_DAYS;
  readonly topSubjects = TOP_SUBJECTS;
  readonly billsShown = BILLS_SHOWN;
  readonly searchShown = SEARCH_SHOWN;
  readonly lead = leadOf;
  /** Everything opened in place, by key (a quote read in full, a list shown whole). */
  readonly open = signal<ReadonlySet<string>>(new Set());
  readonly boardOpen = signal(false);
  readonly moreResults = signal(false);
  private readonly faces = new Map<string, SafeHtml>();

  /* ---------- address ---------- */
  readonly order = computed(() => seatOrder(this.data()?.parties ?? [], Object.fromEntries((this.seats()?.parties ?? []).map(p => [p.code, p.seats?.value ?? 0]))));
  readonly codes = computed(() => this.order().map(p => p.code));
  readonly q = computed(() => this.qp()?.get('q') ?? '');
  /** The cast: `?p=PS,AD` (or the old `?a=&b=`), else all, biggest party first. */
  readonly chosen = computed(() => {
    const q = this.qp(), all = this.codes();
    const old = [q?.get('a'), q?.get('b')].filter((x): x is string => !!x).join(',') || q?.get('quem') || [q?.get('partido'), q?.get('com')].filter(Boolean).join(',');
    return parseChosen(q?.get('p') ?? old, all, all, 1).sort((a, b) => all.indexOf(a) - all.indexOf(b));
  });
  readonly allChosen = computed(() => this.chosen().length === this.codes().length);
  /**
   * «Com quem comparas?» (2026-12-02, the games' chips; it replaced tapping faces): one party chosen reads only that one, two put them
   * «Frente a frente», three or more (or all) deal one card each.
   */
  readonly picked = computed(() => (this.allChosen() || this.chosen().length > 2 ? [] : parsePicked(this.chosen().join(','), this.chosen())));

  /* ---------- themes ---------- */
  private readonly themeOfCommittee = (c: string | null): string | null => THEME_SUBS.find(s => s.committees.includes(committeeCode(c) ?? ''))?.key ?? null;
  private readonly hotRows = computed(() => this.data()?.hot ?? []);
  /** «Principais» (default) or «Todas» (`?todas=1`): the curated sentences or the whole programmes (docs/frases-curadoria-2026-12-18.md). */
  readonly every = computed(() => this.qp()?.get('todas') === '1');
  private readonly entriesEvery = computed(() => { const d = this.data(); return d ? mergeHot(d.entries, this.hotRows()) : []; });
  readonly entriesAll = computed(() => shownEntries(this.entriesEvery(), this.every()));
  /**
   * «A tua vida» (2026-12-02, the games' eight life cards, vida.ts): each card is a theme of its own, `vida-<id>`, made of its programme topics
   * (which may sit in several themes) and the laws its title rule tags. The door shows these first; «Temas do Parlamento» is the heat board.
   */
  readonly lifeThemes = computed<ThemeRow[]>(() => {
    const d = this.data(); if (!d) return [];
    const all = [...d.themes, ...this.hotRows()].flatMap(t => t.topics);
    return VIDA.map(v => ({ key: 'vida-' + v.id, label: v.label, topics: v.topics.map(id => all.find(t => t.id === id)).filter((t): t is Topic => !!t) }));
  });
  isLife = (k: string | undefined): boolean => !!k && k.startsWith('vida-');
  private readonly rowsOf = (t: ThemeRow, parties: readonly string[], all: readonly Entry[] = this.entriesAll()): TopicRow[] => this.isLife(t.key) ? topicRowsOf(all, t.topics, parties) : topicRows(all, t.key, t.topics, parties);
  readonly byLife = computed(() => this.qp()?.get('temas') !== 'parlamento');
  /** The life cards on the door: each with its first topics and how many sentences the chosen parties wrote on them. */
  readonly lifeTiles = computed(() => this.lifeThemes().map(t => {
    const ids = new Set(t.topics.map(x => x.id));
    return { key: t.key, label: t.label, peek: t.topics.slice(0, 3).map(x => x.label).join(' · '), quotes: this.entriesAll().filter(e => this.chosen().includes(e.p) && (e.a ?? []).some(a => ids.has(a))).length };
  }));
  readonly allThemes = computed<ThemeRow[]>(() => { const d = this.data(); return d ? [...d.themes, ...this.hotRows().map(h => ({ key: h.key, label: h.label, topics: h.topics })), ...this.lifeThemes()] : []; });
  /** Every theme with its heat (laws in Parliament in HEAT_DAYS days), hottest first; heat unknown until the bills load, never invented. */
  readonly board = computed(() => {
    const d = this.data(); if (!d) return [];
    const acts = this.atos()?.acts.filter(a => !isBudget(a.title)).map(a => ({ title: a.title, date: a.date, committee: a.committee })) ?? null;
    return heatBoard(d.themes, this.hotRows(), this.entriesAll(), acts, this.themeOfCommittee, new Date());
  });
  /** The theme cards: the top ones, or all; each with a peek at its first three topics (the order of the stage's chips). */
  readonly tiles = computed(() => this.board().filter((_, i) => this.boardOpen() || i < TOP_SUBJECTS).map(s => {
    const t = this.allThemes().find(x => x.key === s.key);
    const peek = t ? sortDebate(this.rowsOf(t, this.chosen())).filter(r => !r.id.endsWith('.' + OTHER)).slice(0, 3).map(r => r.label).join(' · ') : '';
    return { ...s, peek };
  }));
  readonly theme = computed<ThemeRow | undefined>(() => { const k = this.qp()?.get('tema'); return this.allThemes().find(t => t.key === k); });

  /* ---------- the stage ---------- */
  /** The topics with something to read from the chosen parties, as tabs over the stage. */
  readonly topicTabs = computed<VpTab[]>(() => this.debateRows().map(x => ({ key: x.id, label: x.label })));
  readonly debateRows = computed(() => { const t = this.theme(); return t ? sortDebate(this.rowsOf(t, this.chosen())).filter(r => r.holders.length) : []; });
  /** The topic on the stage: the one chosen (?topico), else the first tab (owner, 2026-12-02: the topic is the title, no screen that asks first). */
  readonly topic = computed<TopicRow | undefined>(() => { const rs = this.debateRows(), k = this.qp()?.get('topico'); return rs.find(r => r.id === k) ?? rs[0]; });
  readonly silent = computed(() => { const r = this.topic(); return r ? this.chosen().filter(c => !r.counts[c]) : []; });
  /** How many more sentences «Todas» shows on this topic for the chosen parties (0 = the switch is not shown, unless «Todas» is on). */
  private readonly fullTopic = computed(() => {
    const t = this.theme(), r = this.topic(); if (!t || !r || this.every()) return undefined;
    return this.rowsOf(t, this.chosen(), this.entriesEvery()).find(x => x.id === r.id);
  });
  readonly moreHere = computed(() => { const r = this.topic(); return r ? moreIn(this.fullTopic(), r, this.chosen()) : 0; });
  /** How many sentences a party wrote on the topic in all («8 de 14»): a short list is the programme's, not the filter's. */
  fullCount = (c: string): number => this.fullTopic()?.counts[c] ?? 0;
  /** Sentences the reader passed over with «Saltar esta» (this visit only): they come back after the rest. */
  readonly skipped = signal<ReadonlySet<string>>(new Set());
  /**
   * One block per party that writes on the topic (owner's pick, 2026-12-02, «uma de cada vez»): its sentence now (the first not answered and
   * not skipped; then the skipped ones), where it is in the list, and the ones answered. A party never moves: the order is the visit's draw.
   */
  readonly blocks = computed(() => {
    const r = this.topic(), ans = this.ans(), sk = this.skipped(); if (!r) return [];
    return this.chosen().filter(c => r.quotes[c]?.length).map(c => {
      // The party's lead on this topic (k, docs/frases-curadoria-2026-12-18.md) first; then by note (n), the best first; then the programme's order.
      const qs = [...r.quotes[c]].sort((a, b) => Number(!!b.k?.includes(r.id)) - Number(!!a.k?.includes(r.id)) || (b.n ?? -99) - (a.n ?? -99) || a.g - b.g), cur = qs.find(q => !(q.i in ans) && !sk.has(q.i)) ?? qs.find(q => !(q.i in ans)) ?? null;
      return { c, qs, cur, k: cur ? qs.indexOf(cur) : -1, done: qs.filter(q => q.i in ans) };
    });
  });
  skip(m: Entry): void { this.skipped.update(s => new Set([...s, m.i])); }

  /* ---------- votes ---------- */
  private readonly subjectLaws = computed<BillLite[]>(() => {
    const f = this.votesFile(), t = this.theme(); if (!f || !t) return [];
    const hot = this.hotRows().find(h => h.key === t.key), card = this.isLife(t.key) ? VIDA.find(v => 'vida-' + v.id === t.key) : undefined;
    const lite: BillLite[] = f.votes.filter(v => v.kind === 'lei').map(v => ({
      id: v.id, iniId: v.iniId, number: v.number, title: v.title.value, authors: v.authors.names, result: (v.finalResult ?? v.result)?.value ?? null,
      date: v.dates.finalGlobal ?? v.dates.generalidade ?? v.dates.entrada, committee: v.theme?.name ?? null, positions: v.vote.positions
    }));
    if (card) { const seen = new Set<string>(); return lite.filter(b => b.positions && Object.keys(b.positions).length && isAbout(card, b.title) && !seen.has(b.number + '|' + b.title) && !!seen.add(b.number + '|' + b.title)).sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '')); }
    return subjectBills(lite, { key: t.key, hot: !!hot, acts: hot?.acts, actsNot: hot?.actsNot }, this.themeOfCommittee);
  });
  private readonly lawsByTopic = computed(() => { const t = this.theme(); return t ? billsByTopic(this.subjectLaws(), t.topics, t.key) : {}; });
  private billView(b: BillLite): BillView {
    const r = b.result ?? '';
    return {
      id: b.id, iniId: b.iniId ?? '', number: b.number, title: b.title, date: b.date ? dateLabel(b.date) : '', result: r, eu: euActs(b.title),
      fate: /^Aprov/.test(r) ? 'aprovada' : /^Rejeit/.test(r) ? 'rejeitada' : 'curso',
      groups: voteGroups(b.positions, this.chosen()).map(g => ({ k: g.k, label: VOTE_LABEL[g.k], parties: g.parties }))
    };
  }
  /** The laws of the topic, by its own words only: a topic with none has no laws section (it used to borrow the whole theme's). */
  private readonly topicBills = computed(() => { const r = this.topic(); return { bills: r ? this.lawsByTopic()[r.id] ?? [] : [] as BillLite[] }; });
  readonly topicLaws = computed(() => ({ list: this.topicBills().bills.map(b => this.billView(b)) }));
  /**
   * Per party on the stage: what the reader answered on its sentences of this topic, and how it voted on the topic's laws (proposed by anyone).
   * The block's result under its sentence, and the lines of «As N leis» (owner, 2026-12-02: a «Concordo» has to lead to a result).
   */
  /** Your answers on the topic, by party: agreed, answered, and how many sentences it wrote (owner 2026-12-02: the result is about YOUR answers, not votes on laws nobody can see). */
  readonly partyRes = computed(() => {
    const r = this.topic(), ans = this.ans(), out: Record<string, { agree: number; said: number; n: number }> = {};
    if (!r) return out;
    for (const c of this.chosen()) {
      const qs = r.quotes[c] ?? [], said = qs.filter(q => q.i in ans);
      out[c] = { agree: said.filter(q => ans[q.i]).length, said: said.length, n: qs.length };
    }
    return out;
  });
  /** The bars under the stage: every chosen party that wrote on the topic, once you answered anything there. */
  readonly resRows = computed(() => { const pr = this.partyRes(); return this.chosen().filter(c => pr[c]?.n).map(c => ({ c, ...pr[c] })); });
  readonly resAny = computed(() => this.resRows().some(x => x.said));
  /** Two parties chosen: did they vote the same on the topic's laws. */
  readonly duelVotes = computed(() => {
    const p = this.picked(); if (p.length !== 2) return null;
    const m = voteMatch(this.topicBills().bills, p[0], p[1]), all = this.isOpen('duel:votes');
    return { same: m.same, total: m.rows.length, rows: (all ? m.rows : m.rows.slice(0, BILLS_SHOWN + 1)).map(r => ({ a: r.a, b: r.b, same: r.same, v: this.billView(r.bill) })) };
  });

  /* ---------- «Concordo / Não» ---------- */
  /** The reader's answers by quote id (true = agrees). */
  readonly ans = signal<Readonly<Record<string, boolean>>>(loadAns());
  private readonly partyById = computed(() => new Map((this.data()?.entries ?? []).map(e => [e.i, e.p] as const)));
  readonly tally = computed(() => tallyAnswers(this.ans(), id => this.partyById().get(id), this.codes()));
  /** A tap answers (the other button changes it; the same one again keeps it, so a quick double tap never erases); the party's next sentence comes in. */
  answer(m: Entry, v: boolean): void {
    if (this.ans()[m.i] === v) return;
    this.ans.update(a => ({ ...a, [m.i]: v }));
    try { sessionStorage.setItem(ANS_KEY, JSON.stringify(this.ans())); } catch { /* storage blocked: the answers live for this page only */ }
  }
  clearAnswers(): void { this.ans.set({}); this.skipped.set(new Set()); try { sessionStorage.removeItem(ANS_KEY); } catch { /* nothing to clear */ } }

  /* ---------- simple titles of the laws (the official title stays under it) ---------- */
  /** The simple title from the law's explanation package (ia/titulos.json, the file the list rows read); resumos.json `plainTitle` only for
   *  a law with no package yet, so the page keeps its titles once the old ones leave resumos.json. */
  private readonly pkgTitles = toSignal(inject(ExplicacoesService).titles$, { initialValue: {} as Record<string, string> });
  private readonly oldPlain = signal<Readonly<Record<string, string>>>({});
  readonly plain = computed<Readonly<Record<string, string>>>(() => ({ ...this.oldPlain(), ...this.pkgTitles() }));
  private readonly asked = new Set<string>();
  private wantTitles(ids: readonly string[]): void {
    for (const id of ids) {
      if (!id || this.asked.has(id) || this.pkgTitles()[id]) continue;
      this.asked.add(id);
      this.resumos.for$(id).pipe(take(1)).subscribe(f => {
        const it = f?.items[id], t = it && !it.failed?.length ? it.plainTitle?.trim() : '';
        if (t) this.oldPlain.update(p => ({ ...p, [id]: t }));
      });
    }
  }

  /* ---------- search ---------- */
  /**
   * The search (playtest 2026-12-18): in the sentences on show («Principais», or «Todas» when on), grouped by party in the visit's order;
   * first the sentences that use the words themselves, then, on request, those that only use a word of the same family (SYNONYMS).
   */
  private readonly found = computed(() => {
    const q = this.q(), rank = new Map(this.codes().map((c, i) => [c, i])); if (!q || !this.data()) return { exact: [], near: [] };
    const by = (a: Entry, b: Entry) => rank.get(a.p)! - rank.get(b.p)! || a.g - b.g, r = searchTiers(this.entriesAll(), q);
    return { exact: r.exact.sort(by), near: r.near.sort(by) };
  });
  readonly nearOn = signal(false);
  readonly results = computed(() => (this.nearOn() || !this.found().exact.length ? [...this.found().exact, ...this.found().near] : this.found().exact));
  readonly exactCount = computed(() => this.found().exact.length);
  readonly nearCount = computed(() => this.found().near.length);
  /** How many more sentences «Todas» would find (0 when it is on). */
  readonly searchMore = computed(() => {
    const q = this.q(); if (!q || this.every() || !this.data()) return 0;
    const r = searchTiers(this.entriesEvery(), q);
    return r.exact.length + (this.nearOn() || !this.found().exact.length ? r.near.length : 0) - this.results().length;
  });

  constructor() {
    pageTitle(() => this.theme()?.label ? `${this.theme()!.label} · O que defendem os partidos` : 'O que defendem os partidos');
    // The votes, once the programmes are in: the page reads first, the laws come in under it.
    effect(() => {
      if (!this.data() || this.votesFile() !== undefined) return;
      this.votesFile.set(null);
      this.votesSvc.file$.subscribe({ next: f => this.votesFile.set(f), error: () => this.votesFile.set(null) });
    }, { allowSignalWrites: true });
    // The old plain titles of the laws on show that have no package, once each, from the small resumos shards.
    effect(() => {
      const ids = [...this.topicLaws().list.slice(0, this.isOpen('bills') ? undefined : BILLS_SHOWN), ...(this.duelVotes()?.rows.map(r => r.v) ?? [])].map(b => b.iniId);
      untracked(() => this.wantTitles(ids));
    }, { allowSignalWrites: true });
  }

  /** A party's dot, cached: a flat disc in its colour (never a face, owner 10-12-2026: no smiles); grey when the party is silent. `mood` is kept for the callers and draws nothing. */
  face(code: string, r = 16, mood: 'smile' | 'grin' | 'open' = 'smile', grey = false): SafeHtml {
    const k = `${code}|${r}|${mood}|${grey}`;
    let f = this.faces.get(k);
    if (!f) {
      const w = Math.ceil(r * 2.7), h = Math.ceil(r * 2.25);
      f = this.san.bypassSecurityTrustHtml(`<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">${pontos({ cx: w / 2, cy: r * 1.12, r, fill: grey ? SILENT_FILL : this.colorOf(code), icon: false })}</svg>`);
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
  /** A topic inside a sentence: «Rendas e arrendamento» → «rendas e arrendamento» (an acronym such as SNS stays). */
  lower = (s: string): string => s.replace(/^(\p{Lu})(?=\p{Ll})/u, c => c.toLowerCase());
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
  allParties(): void { this.go({ p: null, quem: null }); }
  /** «Com quem comparas?»: «Todos» or one more party; the last one taken out goes back to all. */
  pickParty(c: string): void {
    const cur = this.allChosen() ? [] : this.chosen(), next = cur.includes(c) ? cur.filter(x => x !== c) : [...cur, c];
    this.go({ p: next.length && next.length < this.codes().length ? next.join(',') : null, quem: null });
  }
  setLife(on: boolean): void { this.go({ temas: on ? null : 'parlamento' }); }
  setEvery(on: boolean): void { this.go({ todas: on ? '1' : null }); }
  setQuery(v: string): void { this.moreResults.set(false); this.nearOn.set(false); this.go({ q: v.trim() || null }); }
  /** A party in a search result: its stage on that quote's theme. */
  fromSearch(m: Entry): void { this.go({ tema: m.t[0], topico: topicsIn(m, m.t[0])[0] ?? m.t[0] + '.' + OTHER, quem: m.p, q: null, ...(m.c || this.every() ? {} : { todas: '1' }) }); this.top(); }
  /** From «O que te preocupa?»: the topic's cards, brought into view. */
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
